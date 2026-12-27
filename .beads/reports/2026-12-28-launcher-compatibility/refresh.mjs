// Offline synthetic refresh check. No extension modules, real menus or external effects.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { UserRaycastInstall } from '../../../src/user-raycast-install.ts'
import { UserRaycastMenuRefreshScheduler } from '../../../src/user-raycast-menu-refresh-scheduler.ts'
import { setImmediate as tick, setTimeout as delay } from 'node:timers/promises'

const args = process.argv.slice(2)
const timing = args[0] === 'timing'
if (timing) args.shift()
const live = args[0] === 'elapsed'
assert(args.length === Number(live), 'Usage: node refresh.mjs [timing] [elapsed]')
const periods = timing ? { retry: 2, brief: 1, toggled: 1 } : { retry: 7, brief: 13, toggled: 9 }
const slow = timing ? '30m' : '8h'
const root = mkdtempSync(join(tmpdir(), 'tockteam-refresh-'))
try {
  const profile = join(root, 'fixture-profile'),
    source = join(root, 'refresh-fixture'),
    marker = join(root, 'imported')
  assert(!existsSync(profile) && !existsSync(source) && !existsSync(marker))
  mkdirSync(source)
  const commands = [
    ['retry', 'no-view', periods.retry + 'm'],
    ['brief', 'menu-bar', periods.brief + 'm'],
    ['toggled', 'no-view', periods.toggled + 'm'],
    ['manual', 'menu-bar', '1m'],
    ['slow-menu', 'menu-bar', slow],
    ['slow-command', 'no-view', slow],
  ].map(([name, mode, interval]) => ({ name, mode, interval, title: 'Sample ' + name }))
  const name = 'elapsed-refresh'
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name, title: 'Elapsed Refresh', commands }))
  writeFileSync(join(source, 'icon.png'), readFileSync(new URL('../../../assets/icon.png', import.meta.url)))
  for (const c of commands)
    writeFileSync(
      join(source, c.name + '.js'),
      "require('node:fs').writeFileSync(" + JSON.stringify(marker) + ",'unexpected')",
    )
  const install = new UserRaycastInstall(profile)
  const { digest } = install.prepare(source, 'brief')
  install.approve(digest)
  install.enable()
  assert.deepEqual(install.menuRecords(), [])
  assert.deepEqual(install.noViewRefreshRecords(), [])
  install.activateMenu('brief', {}, digest)
  install.activateMenu('slow-menu', {}, digest)
  install.setNoViewRefresh('retry', digest, true)
  install.setNoViewRefresh('slow-command', digest, true)
  const events = [],
    errors = [],
    armed = new Map()
  const minute = 60_000
  const start = Date.now()
  let simulated = start,
    active = 0,
    peak = 0,
    peakTimers = 0,
    fired = 0,
    early = 0,
    late = 0,
    heldWakes = 0,
    blocked = false
  const now = () => (live ? Date.now() : simulated)
  const elapsed = () => now() - start
  function note(stage, extra = {}) {
    console.log(JSON.stringify({ stage, elapsed: elapsed(), ...extra }))
  }
  const clock = {
    now,
    setTimer(fn, ms) {
      assert(ms >= 1)
      const token = {},
        at = now() + ms
      // Perturb the callback only. Leave the scheduler's deadline and clock untouched.
      let shift = 0
      if (timing && ms > 5000) {
        if (early < 7) shift = -550
        else if (!late) shift = 2100
      }
      const fire = () => {
        assert(armed.delete(token))
        if (shift < 0) early++
        if (shift > 0) late++
        if (blocked) heldWakes++
        fired++
        if (timing) note('wake', { due: at - start, shift, blocked, skew: now() - at })
        fn()
      }
      armed.set(token, { at: at + shift, fire, handle: live ? setTimeout(fire, ms + shift) : undefined })
      peakTimers = Math.max(peakTimers, armed.size)
      return token
    },
    clearTimer(token) {
      const timer = armed.get(token)
      assert(timer)
      if (live) clearTimeout(timer.handle)
      armed.delete(token)
    },
  }
  async function advance(minutes) {
    const until = start + minutes * minute
    if (live) {
      while (now() < until) await delay(Math.min(60_000, Math.max(1, until - now())))
    } else {
      while (armed.size) {
        const timer = [...armed.values()].sort((a, b) => a.at - b.at)[0]
        if (timer.at > until) break
        simulated = timer.at
        timer.fire()
        for (let n = 0; n < 12; n++) await tick()
        assert(fired < 300, 'unexpected timer loop')
      }
      simulated = until
    }
    for (let n = 0; n < 10; n++) await tick()
  }
  const count = (command) => events.filter((x) => x.command === command).length
  function create(owner) {
    const run = async (target, saved, signal, started) => {
      assert(target.sameInstallation(owner))
      assert.equal(saved.digest, digest)
      assert(!blocked && !signal.aborted)
      peak = Math.max(++active, peak)
      try {
        started()
        const command = saved.command
        const idx = count(command)
        const fail = (command === 'retry' && idx < 2) || (command === 'brief' && idx === 1)
        const event = { command, at: elapsed(), fail }
        events.push(event)
        note('start', event)
        await tick()
        if (fail) throw new Error('planned ' + command)
      } finally {
        active--
      }
    }
    return new UserRaycastMenuRefreshScheduler({
      ...clock,
      blocked: () => blocked,
      run,
      runNoView: run,
      onError: (e) => {
        errors.push(e.message)
        note('failure', { reason: e.message })
      },
      commands: function* (only) {
        if (only && !owner.sameInstallation(only)) return
        yield [
          ...owner.menuRecords().map((saved) => ({ install: owner, id: name, saved })),
          ...owner
            .noViewRefreshRecords()
            .map(({ record }) => ({ install: owner, id: name, kind: 'no-view', saved: record })),
        ]
      },
    })
  }
  async function hold(from, until) {
    await advance(from)
    blocked = true
    const held = events.length
    await advance(until)
    assert.equal(events.length, held)
    blocked = false
    if (!timing) await scheduler.sync()
    note('unblocked', { heldWakes })
  }

  const scheduler = create(install)
  try {
    await scheduler.sync()
    note('armed', { live })
    if (timing) await hold(3.75, 4.25)
    const enableAt = timing ? 7.5 : 60
    await advance(enableAt)
    assert.equal(count('toggled'), 0)
    install.setNoViewRefresh('toggled', digest, true)
    await scheduler.sync()
    await advance(timing ? 15.5 : 120)
    const before = count('toggled')
    assert(before > 0)
    install.setNoViewRefresh('toggled', digest, false)
    await scheduler.sync()
    note('untoggled', { before })
    if (!timing) await hold(180, 181)
    for (const n of timing ? [29.75] : [240, 300, 360, 420, 479]) {
      await advance(n)
      assert.equal(count('toggled'), before)
      assert.equal(count('manual'), 0)
      assert.equal(count('slow-command') + count('slow-menu'), 0)
      assert(!existsSync(marker))
      if (!timing) await scheduler.sync()
      note('checkpoint', { minutes: n, events: events.length })
    }
    await advance(timing ? 31.5 : 481)
    if (timing) {
      assert.equal(early, 7)
      assert.equal(late, 1)
      assert(heldWakes > 0)
    }
    assert.equal(count('slow-menu'), 1)
    assert.equal(count('slow-command'), 1)
    assert(events.filter((e) => e.command.startsWith('slow-')).every((e) => e.at >= (timing ? 30 : 480) * minute))
    assert.equal(count('toggled'), before)
    assert.equal(count('manual'), 0)
    assert.deepEqual([...errors].sort(), ['planned brief', 'planned retry', 'planned retry'])
    for (const [cmd, period] of Object.entries(periods)) {
      const runs = events.filter((e) => e.command === cmd)
      assert(runs.length >= 3)
      assert(runs[0].at >= (period + (cmd === 'toggled' ? enableAt : 0)) * minute)
      let failures = 0
      for (let i = 1; i < runs.length; i++) {
        failures = runs[i - 1].fail ? failures + 1 : 0
        assert(runs[i].at - runs[i - 1].at >= period * minute * 2 ** failures - 50, 'early retry ' + cmd)
      }
    }
  } finally {
    await scheduler.stop()
  }
  assert.equal(armed.size, 0)
  assert.equal(active, 0)
  const cold = new UserRaycastInstall(profile)
  assert.deepEqual(
    cold
      .menuRecords()
      .map((s) => s.command)
      .sort(),
    ['brief', 'slow-menu'],
  )
  assert.deepEqual(
    cold
      .noViewRefreshRecords()
      .map((s) => s.record.command)
      .sort(),
    ['retry', 'slow-command'],
  )
  for (const state of [
    ...cold.menuRecords().map((s) => s.refresh),
    ...cold.noViewRefreshRecords().map((s) => s.record),
  ]) {
    assert(state.lastRun > start && state.failures === 0)
  }
  const resumed = create(cold)
  try {
    await resumed.sync()
    assert.equal(armed.size, 1)
    assert([...armed.values()][0].at > now())
    cold.deactivateMenu('brief', digest)
    cold.deactivateMenu('slow-menu', digest)
    cold.setNoViewRefresh('retry', digest, false)
    cold.setNoViewRefresh('slow-command', digest, false)
    await resumed.sync()
    assert.equal(armed.size, 0)
  } finally {
    await resumed.stop()
  }
  assert(!existsSync(marker))
  assert.equal(peak, 1)
  assert.equal(peakTimers, 1)
  note('passed', {
    fired,
    peak,
    peakTimers,
    active,
    armed: armed.size,
    counts: Object.fromEntries(commands.map((c) => [c.name, count(c.name)])),
  })
} finally {
  rmSync(root, { recursive: true, force: true })
  assert(!existsSync(root))
}
