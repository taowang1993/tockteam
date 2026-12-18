import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { measureGaps, samplesInGap } from './post.mjs'

const json = path => JSON.parse(readFileSync(path, 'utf8'))
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const order = [8, 9, 9, 8] // TypeScript, native, native, TypeScript
const controls = [8, 9]
const builds = [
  ['099348e7b7957756520d8c49b429f446499520fc', 'e92ecb64d8780753a1612030e7defb572a3c2d308e1b619c8481f8fd863c8c09',
    'b5e4870c135afa7ae29433043528c96da44d41a056d6f09ee355966d3659b4e4'],
  ['8fe39d43b0d9021e8c99f4e1a81c1b7c9d5dab99', 'd630265b463ca793d32e103dafd9ecc6c2162e30e862485980f0c8ab12fd2706',
    'a0bdd588086dede03155166355e93bf6f06276b7ef17f9939e0bc01aea110065'],
]
const span = pair => pair[1] - pair[0]
const longer = (a, b) => span(a) >= span(b) ? a : b

function timing(r) {
  const { crossing, later, settling, full, all } = measureGaps(r)
  const live = longer(crossing, later)
  const original = r.window.maxPostPublicationGap
  const firstGroupInPeak = all[0] + r.publication.end < r.finishProfile.end &&
    all[1] + r.publication.end >= r.groups[0].end
  assert.equal(r.publication.end, r.groups.at(-1).end)
  assert.ok(r.samples.at(-1) > r.publication.end)
  assert.equal(r.window.windowElapsedMs, r.stamps.at(-1)[0])
  assert.equal(r.settling.windowElapsedMs, r.settlingStamps.at(-1)[0])
  assert.ok(r.window.windowElapsedMs >= 500 && r.settling.windowElapsedMs >= 1000)
  assert.equal(r.maxThroughFixedWindowMs, Math.max(r.maxThroughFirstTickMs, original.durationMs))
  return {
    mode: r.requested, finish: r.finishProfile.end - r.finishProfile.start, restore: r.wallMs,
    original: [original.startMs, original.endMs],
    crossing, later, live, settling, full, all, firstGroupInPeak,
    postCpu: r.window.windowCpuMs + r.settling.windowCpuMs,
    cpu: r.validation.cpuMs + r.publication.cpuMs + r.window.windowCpuMs + r.settling.windowCpuMs,
  }
}

// Work categories are exclusive. A frame underneath a button draw can also
// be part of a snapshot or a scene connection. The flags below overlap.
function summarizeSamples(stream, origin, pair) {
  const rows = samplesInGap(stream, origin, pair)
  const counts = {}
  for (const [, , flags] of rows) counts[flags.work] = (counts[flags.work] ?? 0) + 1
  const count = key => rows.filter(([, , flags]) => flags[key]).length
  return {
    samples: rows.length, counts,
    statusOrCommit: rows.filter(([, , flags]) => flags.status || flags.commit).length,
    status: count('status'), scene: count('scene'),
    replica: count('replica'), bridge: count('bridge'), file: count('file'), gc: count('gc'),
  }
}

function profile(root, i, scene, gaps) {
  const read = key => json(join(root, key + '-' + i + '.json'))
  const rec = read('recorder')
  assert.ok(rec.retired && rec.verifiedTarget && rec.noPrompt && rec.targetPid === scene.pid)
  assert.deepEqual(rec.terminal, { code: 0, signal: null })
  const { verified, trial, windows } = read('phases')
  assert.ok(verified && trial === i)
  const r = scene.result
  const durations = { Publish: r.publication.ms, Tail: r.window.windowElapsedMs, Later: r.settling.windowElapsedMs }
  const origin = windows.Publish.validation.endNs
  let previousEnd, maxError = 0
  const stream = []
  for (const [name, elapsed] of Object.entries(durations)) {
    const group = windows[name]
    const { validation: v, selected, signatures } = group
    const log = join(root, 'decode-' + i + '-' + name)
    assert.equal(hash(log + '.log'), json(log + '.end.json').log)
    assert.deepEqual(group, json(log + '.log'))
    assert.equal(v.signpostName, 'TockSavedMenu' + name)
    assert.equal(v.uniqueMatchingRows, 2)
    assert.ok([v.beginPid, v.endPid, selected.processPid].every(pid => pid === scene.pid))
    assert.equal(v.mainTid, windows.Publish.validation.mainTid)
    assert.equal(v.mainTid, selected.mainTid)
    assert.equal(selected.state, 'Running')
    assert.equal(selected.selectedSampleCount, group.stream.length)
    assert.equal(group.stream.filter(([, , id]) => signatures[id].status || signatures[id].commit).length,
      group.groups.statusItemOrCommit.samples)
    if (previousEnd) assert.ok(v.beginNs >= previousEnd && v.beginNs - previousEnd < 5e6)
    previousEnd = v.endNs
    maxError = Math.max(maxError, Math.abs((v.endNs - v.beginNs) / 1e6 - elapsed))
    for (const [ns, weight, id] of group.stream) {
      assert.ok(signatures[id] && ns >= 0 && v.beginNs + ns < v.endNs && weight > 0)
      stream.push([v.beginNs + ns, weight, signatures[id]])
    }
  }
  assert.ok(maxError <= 5)
  assert.equal(r.walkTimes.length, r.walkCounts.deferred)
  const walks = r.walkTimes.map(([start, end]) => {
    assert.ok(start <= end)
    return end - r.publication.end
  })
  if (walks.length) assert.ok(Math.max(...walks) < r.groups.at(-1).start - r.publication.end)
  const select = pair => summarizeSamples(stream, origin, pair)
  const [start, end] = gaps.original
  const post = [0, (previousEnd - origin) / 1e6]
  return {
    maxError, lastWalk: walks.length ? Math.max(...walks) : null,
    original: select(gaps.original), crossing: select(gaps.crossing), later: select(gaps.later),
    full: select(gaps.full), post: select(post),
    interior: end - start > 10 ? select([start + 5, end - 5]) : null,
  }
}

function verifyRun(root, batch) {
  const read = key => json(join(root, key + '.json'))
  const [revision, planHash, measureHash] = builds[batch]
  const plan = read('../plan'), code = read('../measure'), target = read('../target')
  assert.equal(hash(join(root, '../plan.json')), planHash)
  assert.equal(hash(join(root, '../measure.json')), measureHash)
  for (const [file, pin] of Object.entries({ ...plan.receipt, ...code })) {
    assert.equal(hash(join(root, '..', file)), pin)
  }
  if (batch) {
    const marker = read('marker-build')
    assert.ok(marker.signed && marker.source === code['trace-marker.cc'])
    assert.equal(marker.sha256, 'a8d3bdf954ff1c66750939d923ac0c036ed7f3f65e48b75d0121bc244b293877')
    for (const file of ['post.mjs', 'post.test.mjs']) assert.equal(hash(join(import.meta.dirname, file)), code[file])
  }
  const logs = ['compile', 'focused', 'package', 'copy', 'isolate', 'scale-checks', 'preflight',
    'measurement', 'signature-after']
  if (batch) logs.push('post-checks', 'compile-marker', 'sign-marker', 'check-marker')
  for (const log of logs) {
    const end = read(log + '.end')
    assert.ok(end.retired && end.code === 0 && hash(join(root, log + '.log')) === end.log, log)
  }
  const receipt = read('measurement'), pkg = read('verified-package'), install = read('verified')
  assert.deepEqual(receipt.fixture, { files: 25415, directories: 329, bytes: 3292041188, symlinks: 0 })
  assert.ok(receipt.allNormalExits && install.detached && pkg.signatureVerified && pkg.adHoc && pkg.homePreserved)
  assert.ok([pkg, target, plan, receipt].every(v => v.revision === revision))
  assert.equal(hash(join(root, 'built.json')), 'a9076dc012f694d62499056b99e83e0538fd90d8ca178156928303130269350a')
  assert.equal(pkg.archive.sha256, '04d0c834fe8a979d8f884d549c4938cae9857dc3bcc59b3d4cd1cdda959e74d1')
  assert.equal(pkg.bridge.sha256, 'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e')
  const modes = Array.from({ length: batch ? 5 : 4 }, () => order).flat()
  assert.deepEqual(target.order, modes)
  assert.equal(receipt.runs, modes.length)
  assert.deepEqual(target.profiled ?? [], batch ? [17, 18, 19, 20] : [])
  const screen = read('preflight').screen
  assert.ok(!screen.screen.mirrored && screen.display.id !== screen.primaryId)
  const pids = []
  const rows = modes.map((mode, index) => {
    const i = index + 1
    const scene = read('native-' + i), trial = read('trial-' + i), launch = read('spawn-' + i)
    const module = read((i > 16 ? 'profile-' : '') + 'compiler-' + mode)
    assert.equal(scene.moduleSha256, module.proof.sha256)
    assert.equal(scene.sha256, pkg.bridge.sha256)
    assert.deepEqual(module.altered, {})
    assert.equal(launch.firstArg, '--use-mock-keychain')
    assert.equal(launch.pid, scene.pid)
    assert.equal(trial.pid, scene.pid)
    pids.push(scene.pid)
    assert.ok(scene.succeeded && scene.appProfileHadNoInstallationMarkers && trial.complete && trial.retired)
    assert.ok(trial.homePreserved && !trial.extensionChildObserved && !trial.mainFault)
    assert.deepEqual(trial.exit, { code: 0, signal: null })
    assert.deepEqual(trial.screen, screen)
    assert.equal(trial.before.focusedWindowCount + trial.after.focusedWindowCount, 0)
    const { windows } = read('placement-' + i)
    assert.ok(windows.length && windows.every(w => w.closed && !w.focusable && !w.visibleBeforePlacement &&
      w.displayId === screen.display.id && w.firstShow.displayId === w.displayId))
    const r = scene.result
    assert.ok(r.restored && r.requested === mode && r.count === 64 && r.groups.length === 8)
    assert.ok(r.groups.every((g, j) => g.size === 8 && g.first === j * 8))
    assert.ok(r.resources.every(x => x.passed) && Object.values(r.callbacks).every(n => n === 0))
    assert.deepEqual(r.buttons.map(b => [b.title, b.wireSha256]), Object.entries(target.wires))
    assert.ok(r.buttons.length === 64 && r.buttons.every(b => b.native &&
      b.nativeUpdates === 1 && b.nativeCloses === 1 && b.closeAttempts === 1))
    assert.deepEqual(r.walkCounts, mode === 9 ? { before: 129, finish: 257, deferred: 280 }
      : { before: 0, finish: 0, deferred: 0 })
    const gaps = timing(r)
    if (i > 16) {
      assert.equal(module.marker.sha256, read('marker-build').sha256)
      gaps.profile = profile(root, i, scene, gaps)
    } else assert.ok(!r.walkTimes && !module.marker && !existsSync(join(root, 'recorder-' + i + '.json')))
    return gaps
  })
  assert.deepEqual(read('retired').normal, pids)
  assert.equal(new Set(pids).size, modes.length)
  const roster = receipt.ownedRootReceipt
  const removed = read('removed')
  assert.equal(Buffer.byteLength(join(roster.path, 'catalog')), 227)
  assert.equal(join(roster.path, 'catalog').split('/').length - 1, 13)
  assert.ok(removed.rootRemoved && removed.appRemoved && removed.profileAbsent && removed.verifiedIdle)
  assert.ok(roster.cleanup.removed && roster.cleanup.verifiedContents && roster.cleanup.verifiedIdentity)
  assert.ok(read('cleanup').handlersUnchanged)
  for (const path of [read('profile').path, join(root, 'tmp'), install.app, pkg.app, roster.path]) {
    assert.ok(!existsSync(path))
  }
  return rows
}

function median(values) {
  const a = [...values].sort((a, b) => a - b)
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2
}

// Differences are within neighboring launches. Positive means longer with native checks.
function compare(rows) {
  const pairs = []
  for (let i = 0; i < rows.length; i += 2) {
    const pair = rows.slice(i, i + 2).sort((a, b) => a.mode - b.mode)
    assert.deepEqual(pair.map(row => row.mode), controls)
    pairs.push(pair)
  }
  const fields = ['finish', 'restore', 'original', 'crossing', 'later', 'live', 'settling', 'full', 'all', 'postCpu', 'cpu']
  const results = {}
  for (const key of fields) {
    const value = row => Array.isArray(row[key]) ? span(row[key]) : row[key]
    const deltas = pairs.map(([before, after]) => value(after) - value(before))
    assert.ok(deltas.every(Number.isFinite))
    results[key] = {
      typeScript: median(pairs.map(pair => value(pair[0]))),
      native: median(pairs.map(pair => value(pair[1]))),
      change: median(deltas), longer: deltas.filter(d => d > 0).length,
      shorter: deltas.filter(d => d < 0).length, pairs: deltas.length,
    }
  }
  return results
}

const runPaths = process.argv.slice(2)
const data = json(join(import.meta.dirname, 'result.json'))
if (runPaths.length) {
  assert.equal(runPaths.length, 2)
  assert.deepEqual(runPaths.map(verifyRun), data)
}
const [previous, current] = data
assert.equal(previous.length, 16)
assert.equal(current.length, 20)
const timingRows = current.slice(0, 16)
const profiled = current.slice(16)
for (const series of [previous, current]) {
  for (const [i, r] of series.entries()) {
    assert.equal(r.mode, order[i % 4])
    assert.equal('profile' in r, i >= 16)
    assert.ok(r.crossing[0] <= 0 && r.crossing[1] > 0 && r.later[0] >= r.crossing[1])
    assert.deepEqual(r.live, longer(r.crossing, r.later))
    assert.deepEqual(r.full, longer(r.live, r.settling))
    assert.ok(span(r.all) >= span(r.full))
  }
}
const allTimings = [...previous, ...timingRows]
const earlier = compare(previous)
assert.equal(earlier.original.change.toFixed(2), '16.21')
const total = keys => Object.fromEntries(keys.map(key => {
  const rows = profiled.map(r => r.profile[key])
  const sum = field => rows.reduce((n, s) => n + s[field], 0)
  const work = {}
  for (const row of rows) {
    assert.equal(Object.values(row.counts).reduce((a, b) => a + b, 0), row.samples)
    for (const [name, count] of Object.entries(row.counts)) work[name] = (work[name] ?? 0) + count
  }
  return [key, {
    samples: sum('samples'), work, statusOrCommit: sum('statusOrCommit'),
    status: sum('status'), scene: sum('scene'), replica: sum('replica'),
    bridge: sum('bridge'), file: sum('file'), gc: sum('gc'),
  }]
}))
console.log(JSON.stringify({
  earlier, repeat: compare(timingRows), combined: compare(allTimings),
  firstGroupInPeak: allTimings.filter(r => r.firstGroupInPeak).length,
  spanningFinalUpdate: allTimings.filter(r => r.all[0] < 0 && r.all[1] > 0).length,
  traces: total(['original', 'interior', 'crossing', 'later', 'full', 'post']),
  maxAlignmentErrorMs: Math.max(...profiled.map(r => r.profile.maxError)),
  lastWalkMs: profiled.map(r => r.profile.lastWalk),
}, null, 2))
