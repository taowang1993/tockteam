// Offline synthetic refresh check. No extension modules, real menus or external effects.
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { UserRaycastInstall } from '../../../src/user-raycast-install.ts'
import { UserRaycastMenuRefreshScheduler } from '../../../src/user-raycast-menu-refresh-scheduler.ts'
import { setImmediate as tick, setTimeout as delay } from 'node:timers/promises'

const live = process.argv[2] === 'elapsed'
assert(
  process.argv.length === 2 || (live && process.argv.length === 3),
  'Use elapsed for the wall-clock run or omit it for the simulation.',
)
const root = mkdtempSync(join(tmpdir(), 'tockteam-refresh-'))
try {
  const profile = join(root, 'fixture-profile'),
    source = join(root, 'refresh-fixture'),
    marker = join(root, 'imported')
  assert(!existsSync(profile) && !existsSync(source) && !existsSync(marker))
  mkdirSync(source)
  const commands = [
    ['retry', 'no-view', '7m'],
    ['brief', 'menu-bar', '13m'],
    ['toggled', 'no-view', '9m'],
    ['manual', 'menu-bar', '1m'],
    ['slow-menu', 'menu-bar', '8h'],
    ['slow-command', 'no-view', '8h'],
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
      const fire = () => {
        assert(armed.delete(token))
        fired++
        fn()
      }
      armed.set(token, { at, fire, handle: live ? setTimeout(fire, ms) : undefined })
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
  const scheduler = create(install)
  try {
    await scheduler.sync()
    note('armed', { live })
    await advance(60)
    assert.equal(count('toggled'), 0)
    install.setNoViewRefresh('toggled', digest, true)
    await scheduler.sync()
    await advance(120)
    const before = count('toggled')
    assert(before > 0)
    install.setNoViewRefresh('toggled', digest, false)
    await scheduler.sync()
    note('untoggled', { before })
    await advance(180)
    blocked = true
    const held = events.length
    await advance(181)
    assert.equal(events.length, held)
    blocked = false
    await scheduler.sync()
    note('unblocked')
    for (const n of [240, 300, 360, 420, 479]) {
      await advance(n)
      assert.equal(count('toggled'), before)
      assert.equal(count('manual'), 0)
      assert.equal(count('slow-command') + count('slow-menu'), 0)
      assert(!existsSync(marker))
      await scheduler.sync()
      note('checkpoint', { minutes: n, events: events.length })
    }
    await advance(481)
    assert.equal(count('slow-menu'), 1)
    assert.equal(count('slow-command'), 1)
    assert(events.filter((e) => e.command.startsWith('slow-')).every((e) => e.at >= 480 * minute))
    assert.equal(count('toggled'), before)
    assert.equal(count('manual'), 0)
    assert.deepEqual([...errors].sort(), ['planned brief', 'planned retry', 'planned retry'])
    for (const [cmd, period] of [
      ['retry', 7],
      ['brief', 13],
      ['toggled', 9],
    ]) {
      const runs = events.filter((e) => e.command === cmd)
      assert(runs.length >= 3)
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
