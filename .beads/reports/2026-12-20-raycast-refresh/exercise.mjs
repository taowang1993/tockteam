// Check the production scheduler with a real clock and inert memory-only installs.
// From the checkout, use Node 24 --expose-gc <this file> smoke or overnight.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { setTimeout as wait, setImmediate as turn } from 'node:timers/promises'
import { createHash, randomUUID } from 'node:crypto'
const load = name => import(pathToFileURL(process.cwd() + '/src/user-raycast-' + name + '.ts').href)
const {UserRaycastMenuRefreshScheduler} = await load('menu-refresh-scheduler')
const {UserRaycastCommandLaunchError} = await load('launch')
const {userRaycastRefreshInterval} = await load('refresh-policy')
const mode = process.argv[2]
assert.ok(['smoke','overnight'].includes(mode) && global.gc)
const full = mode === 'overnight'
const start = Date.now()
const elapsed = () => Date.now() - start
const log = (event, data) => console.log(JSON.stringify({ event, ms: elapsed(), ...data }))
const hour = 3600000, minute = 60000
const duration = full ? 8 * hour + 3 * minute : 14500
const activeTimers = new Set(), failures = [], stats = { callbacks: 0, peak: 0, arms: 0, discoveries: 0, retired: 0, edits: 0, blockedChecks: 0, cancelled: 0, settled: 0, timeouts: 0, failed: 0, recovered: 0, starts: 0, stops: 0 }
let inFlight = 0, blocked = false, cancelling = false, active = true, readyToStop
const stopped = Promise.withResolvers()
function check(ok, why) {
  if (!ok) { failures.push(why); log('violation', {why}); throw Error(why) }
}
const mounts = Array.from({ length: 64 }, (_, index) => {
  const id = 'fixture-' + index, command = 'menu-' + index
  const digest = createHash('sha256').update(id).digest('hex')
  const period = index >= 60 ? ['1h','2h','4h','8h'][index-60] : index < 4 ? ['10s','15s','20s','30s'][index] : ['4m','5m','10m'][index%3]
  const interval = userRaycastRefreshInterval(period, 'menu-bar')
  const launch = { launchType: 'userInitiated', arguments: { name: id }, launchContext: { revision: 0 } }
  const item = { index, id, period, interval, enabled: true, hits: 0, jobs: 0, record: { command, digest, launch, refresh: { lastRun: start, failures: 0 } },
    job: { command: 'job-' + index, digest, launch, lastRun: start, enabled:true, revision: randomUUID(), failures: 0 } }
  const install = {
    item,
    sameInstallation: other => other === install,
    menuRecords: () => item.enabled ? [item.record] : [],
    prepareCommandLaunch: () => ({ candidate: { mode: 'menu-bar', extensionId: id }, interval }),
    updateMenuRefresh: (name, sum, args, refresh) => {
      check(item.enabled && name === command && digest === sum && args === item.record.launch, 'stale menu write')
      item.record = { ...item.record, refresh }
    },
    noViewRefreshRecords: () => index < 4 ? [{record: item.job, interval: minute}] : [],
    beginNoViewRefresh: (name, sum, revision, now) => {
      check(name === item.job.command && sum === digest && revision === item.job.revision, 'stale background start')
      item.job = {...item.job, revision:randomUUID(), lastRun: now}
      return item.job
    },
    finishNoViewRefresh: (name, sum, revision, failed) => {
      check(name === item.job.command && sum === digest && revision === item.job.revision, 'stale background finish')
      const {lastError, ...retained} = item.job
      item.job = { ...retained, revision: randomUUID(), failures: failed ? Math.min(16,item.job.failures + 1) : 0,
        ...(failed ? {lastError:'Synthetic background refresh failed'} : {}) }
      return true
    }
  }
  item.install = install
  return item
})
function aBatch({ id, enabled, install, record, job, index }) {
  return [...(enabled ? [{ id, install, saved: record }] : []), ...(index < 4 ? [{ id, install, saved: job, kind: 'no-view' }] : [])]
}
const commands = only => only ? aBatch(only.item) : (function*() {
  stats.discoveries++
  try { for (const item of mounts) yield aBatch(item) }
  finally { stats.retired++ }
})()
function timer(fn, ms) {
  check(activeTimers.size === 0 && ms >= 1, 'extra timer')
  stats.arms++
  const token = setTimeout(() => {
    check(activeTimers.delete(token), 'retired timer')
    fn()
  }, ms)
  activeTimers.add(token)
  return token
}
const clear = token => { check(activeTimers.delete(token), 'missing timer'); clearTimeout(token) }
async function abortOnly(signal) {
  if (!signal.aborted) await new Promise(resolve => signal.addEventListener('abort',resolve,{ once:true }))
  stats.cancelled++
  throw new UserRaycastCommandLaunchError('cancelled')
}
async function run(install, saved, signal, begin) {
  const { item } = install, menu = saved.command.startsWith('menu-')
  const history = menu ? saved.refresh : saved
  const gap = Date.now() - history.lastRun
  stats.peak = Math.max(++inFlight, stats.peak)
  try {
    check(inFlight === 1 && active && !blocked && !signal.aborted, 'overlap or blocked dispatch')
    check(menu ? item.enabled && item.record.launch === saved.launch : saved.revision === item.job.revision, 'obsolete input')
    const minGap = (menu ? item.interval : minute) * (2 ** history.failures)
    check(gap >= minGap, 'early dispatch for ' + saved.command + ' after ' + gap + ' ms, minimum ' + minGap)
    if (history.failures) log('retry', {command:saved.command, gap, minGap})
    stats.callbacks++
    if (menu) item.hits++
    else item.jobs++
    begin()
    stats.starts++
    if (cancelling) {
      readyToStop()
      await abortOnly(signal)
    }
    if (menu && item.index === 0 && item.hits === 1) {
      stats.failed++
      throw Error('Synthetic failure')
    }
    if (menu && item.index === 1 && item.hits === 1) {
      item.enabled = false
      await scheduler.sync()
      check(signal.aborted, 'disable failed to cancel')
      await abortOnly(signal)
    }
    if (menu && item.index === 2 && item.hits === 1) {
      item.record = { ...item.record, launch: { ...saved.launch, launchContext:{ revision:1 } } }
      stats.edits++
      await scheduler.sync()
      check(signal.aborted, 'edit failed to cancel')
      await abortOnly(signal)
    }
    if (!menu && item.index === 3 && item.jobs === 1) {
      const t = Date.now()
      try { await abortOnly(signal) }
      finally {
        const delay = Date.now() - t
        check(delay >= 54950, 'background deadline fired early')
        log('deadline', {delay})
      }
    }
    await turn()
    if (signal.aborted) await abortOnly(signal)
    if (history.failures) stats.recovered++
    if (menu && item.index >= 60) log('long', {index:item.index, period:item.period, gap, count:item.hits})
  } finally {
    stats.settled++
    inFlight--
  }
}
const scheduler = new UserRaycastMenuRefreshScheduler({
  commands, run, runNoView:run, blocked:() => { if (blocked) stats.blockedChecks++; return blocked },
  setTimer:timer, clearTimer:clear, onError:error => {
    if (error.message === 'Synthetic failure') return
    if (error.message === 'The background refresh timed out.') { stats.timeouts++; return }
    failures.push(error.message)
    log('unexpected', {message:error.message})
  }
})
function sample(tag) {
  global.gc()
  const {rss, heapUsed} = process.memoryUsage()
  log(tag, {stats, heapUsed, rss, timers:activeTimers.size, inFlight, missed:mounts.filter(m=>!m.hits).length, jobs:mounts.slice(0,4).map(m=>m.jobs)})
}
log('start', {mode, start, duration, node:process.versions.node})
try {
  await scheduler.sync()
  sample('initial')
  let step = 0, nextSample = minute, nextPause = 30 * minute, nextRestart = 90 * minute
  while (elapsed() < duration) {
    await wait(Math.min(full ? 10000 : 500, Math.max(1, duration - elapsed())))
    check(!failures.length, 'reported error')
    if (mounts[1].enabled === false && !inFlight) {
      mounts[1].enabled = true
      await scheduler.sync()
    }
    if (full && elapsed() >= nextPause && !inFlight) {
      nextPause += 30 * minute
      blocked = true
      const before = stats.callbacks
      await wait(12500)
      check(stats.callbacks === before, 'background ran through foreground block')
      blocked = false
      log('unblocked', {before})
    }
    if (full && elapsed() >= nextRestart && !inFlight) {
      nextRestart += 90 * minute
      const replaced = scheduler.sync()
      await scheduler.stop()
      await replaced
      stats.stops++
      check(inFlight === 0 && activeTimers.size === 0 && stats.retired === stats.discoveries, 'restart leaked work')
      await scheduler.sync()
      log('restart',{count:stats.stops})
    }
    if (elapsed() >= nextSample) {
      sample('sample')
      step++
      nextSample = step <= 3 ? (step + 1) * minute : (step - 3) * 15 * minute + 4 * minute
    }
  }
  while (inFlight) await wait(20)
  const final = mounts[4]
  final.record = { ...final.record, refresh:{ lastRun: Date.now() - final.interval - 2000, failures:0 } }
  readyToStop = () => stopped.resolve()
  cancelling = true
  await scheduler.sync()
  await stopped.promise
} finally {
  active = false
  await scheduler.stop()
  await turn()
  sample('stopped')
}
assert.deepEqual(failures, [])
assert.equal(activeTimers.size + inFlight, 0)
assert.equal(stats.peak,1)
assert.equal(stats.discoveries, stats.retired)
assert.equal(stats.settled, stats.callbacks)
assert.equal(stats.starts, stats.callbacks)
assert.equal(stats.failed,1)
assert.equal(stats.cancelled, full ? 4 : 1)
if (full) {
  assert.equal(stats.edits,1)
  assert.equal(stats.stops,5)
  assert.equal(stats.recovered,2)
  assert.equal(stats.timeouts,1)
  assert.ok(stats.blockedChecks && mounts.every(m=>m.hits > 0))
  assert.ok(mounts.slice(0,4).every(m => m.jobs > 0))
  assert.equal(mounts[63].hits,1)
}
log('pass',{hits:mounts.map(m=>m.hits), stats})
