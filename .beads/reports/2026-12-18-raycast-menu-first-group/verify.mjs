import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstIntervals, trialSchedule } from './first.mjs'
import { sources, instrument } from './probe.mjs'
import { measureGaps } from '../2026-12-18-raycast-menu-after-update/post.mjs'

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const hash = path => sha(readFileSync(path))
const dir = import.meta.dirname
const modes = [9,10,10,9, 9,10,10,9, 9,10,10,9, 9,10,10,9, 11,11,11,11]
const revision = '8d9bf6d44bda59311a1a973e36553e3ee78cdbcc'
assert.equal(hash(join(dir, '../2026-12-18-raycast-menu-after-update/post.mjs')),
  '06e34a989de21341d1163da3ea3ca8ec0a32627b9145d9eee1353a39b3cd490e')
const span = pair => pair[1] - pair[0]
const sum = values => values.reduce((a, b) => a + b, 0)
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' ≠ ' + b)

function timing(r) {
  const measures = firstIntervals(r)
  const { all, full, crossing, later, settling } = measureGaps(r)
  const { publication, validation, groups, samples, finishProfile } = r
  assert.equal(publication.end, groups.at(-1).end)
  assert.ok(samples.at(-1) > publication.end && finishProfile.end <= validation.end)
  assert.ok(validation.end <= publication.start && publication.start <= groups[0].start)
  assert.equal(r.maxThroughFixedWindowMs, Math.max(r.maxThroughFirstTickMs, r.window.maxPostPublicationGap.durationMs))
  assert.ok(r.window.windowElapsedMs >= 500 && r.settling.windowElapsedMs >= 1000)
  const start = all[0] + publication.end, end = all[1] + publication.end
  const contains = interval => start <= interval.start && end >= interval.end
  const groupGaps = groups.map(g => {
    const index = samples.findIndex(t => t > g.start)
    assert.ok(index > 0 && samples[index] >= g.end)
    return samples[index] - samples[index-1]
  })
  near(groupGaps[0], measures.drawGap)
  const data = {
    mode: r.requested, ...measures,
    firstNativeMs: sum(r.buttons.slice(0,8).map(b => b.updateMs)),
    toFinishStart: finishProfile.start - r.restoreStart,
    toFirstAfterCheck: r.firstButton - finishProfile.end,
    toLastAfterCheck: publication.end - finishProfile.end,
    throughLast: publication.end - r.restoreStart,
    restore: r.wallMs, validationCpu: r.finishCpu, publicationCpu: publication.cpuMs,
    updateCpu: groups[0].cpuMs, publish: publication.ms,
    cpu: validation.cpuMs + publication.cpuMs + r.window.windowCpuMs + r.settling.windowCpuMs,
    peak: span(all), fixed: r.maxThroughFixedWindowMs, halfSecond: r.window.maxPostPublicationGap.durationMs,
    crossing: span(crossing), later: span(later), settling: span(settling), tail: span(full),
    peakCoversValidation: contains(finishProfile), peakCoversFirstEight: contains(groups[0]),
    peakCrossesLast: all[0] <= 0 && all[1] > 0,
    largestLaterGroup: Math.max(...groupGaps.slice(1)), groupGaps,
    peakGroups: groups.flatMap((g,i) => contains(g) ? [i+1] : []),
    peakRangeMs: all,
  }
  if (r.requested === 11) {
    data.parts = finishProfile.parts
    data.opens = finishProfile.opens
    data.unique = finishProfile.uniqueDirectories
  }
  return data
}


function verifyRun(root) {
  const jsonFile = key => read(join(root, key + '.json'))
  const planHash = '56ffe4acfae6929470241a24838d0fbbeee3ce7771ff5516fbdf7f086cb96fc2'
  const measureHash = 'f2fbfb965bac462729cc927325300779cc659d7dc0feaa26b0799da25ae1f110'
  const plan = jsonFile('../plan'), code = jsonFile('../measure'), target = jsonFile('../target')
  assert.equal(hash(join(root, '../plan.json')), planHash)
  assert.equal(hash(join(root, '../measure.json')), measureHash)
  for (const [file, pin] of Object.entries({ ...plan.receipt, ...code })) {
    assert.equal(hash(join(root, '..', file)), pin)
  }
  for (const file of ['first.mjs', 'first.test.mjs']) assert.equal(hash(join(dir, file)), code[file])
  const scale = readFileSync(join(root, '../scale.mjs'), 'utf8')
  assert.equal(readFileSync(join(dir, 'probe.mjs'), 'utf8'), scale.slice(scale.indexOf('// Diagnostic only.')))
  const logs = ['compile', 'focused', 'package', 'copy', 'isolate', 'scale-checks', 'preflight',
    'measurement', 'signature-after']
  logs.push('first-checks', 'memory', 'sign-memory', 'verify-memory')
  for (const [name, count] of [['focused',139], ['scale-checks',6], ['first-checks',6]]) {
    const tap = readFileSync(join(root, name + '.log'), 'utf8').split('\n')
    assert.ok(['pass ' + count, 'fail 0', 'skipped 0', 'cancelled 0'].every(key => tap.includes('# ' + key)))
  }
  for (const log of logs) {
    const end = jsonFile(log + '.end')
    assert.ok(end.retired && end.code === 0 && hash(join(root, log + '.log')) === end.log, log)
  }
  const receipt = jsonFile('measurement'), pkg = jsonFile('verified-package'), install = jsonFile('verified')
  assert.deepEqual(receipt.fixture, { files: 25415, directories: 329, bytes: 3292041188, symlinks: 0 })
  assert.ok(receipt.allNormalExits && install.detached && pkg.signatureVerified && pkg.adHoc && pkg.homePreserved)
  assert.ok([pkg, target, plan, receipt].every(v => v.revision === revision))
  assert.equal(hash(join(root, 'built.json')), 'a9076dc012f694d62499056b99e83e0538fd90d8ca178156928303130269350a')
  assert.equal(pkg.archive.sha256, '04d0c834fe8a979d8f884d549c4938cae9857dc3bcc59b3d4cd1cdda959e74d1')
  assert.equal(pkg.bridge.sha256, 'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e')
  assert.deepEqual(target.order, modes)
  assert.equal(receipt.runs, modes.length)
  assert.deepEqual(target.profiled, [17, 18, 19, 20])
  const screen = jsonFile('preflight').screen
  assert.ok(!screen.screen.mirrored && screen.display.id !== screen.primaryId)
  const pids = []
  const rows = modes.map((mode, index) => {
    const i = index + 1
    const scene = jsonFile('native-' + i), trial = jsonFile('trial-' + i), launch = jsonFile('spawn-' + i)
    const module = jsonFile('compiler-' + mode)
    assert.equal(scene.moduleSha256, module.proof.sha256)
    assert.equal(scene.sha256, pkg.bridge.sha256)
    const touched = mode === 11 ? sources : mode === 10 ? ['user-raycast-desktop-menus.ts'] : []
    assert.deepEqual(Object.keys(module.altered).sort(), [...touched].sort())
    assert.equal(module.count, mode)
    assert.deepEqual(module.inputs, jsonFile('compiler-9').inputs)
    for (const name of touched) {
      const text = readFileSync(join(dir, '../../../src', name), 'utf8')
      assert.equal(sha(text), module.inputs['src/' + name])
      assert.equal(sha(mode === 10 ? trialSchedule(text) : instrument(name, text)), module.altered[name])
    }
    assert.equal(launch.firstArg, '--use-mock-keychain')
    assert.equal(launch.pid, scene.pid)
    assert.equal(trial.pid, scene.pid)
    pids.push(scene.pid)
    assert.ok(scene.succeeded && scene.appProfileHadNoInstallationMarkers && trial.complete && trial.retired)
    assert.ok(trial.homePreserved && !trial.extensionChildObserved && !trial.mainFault)
    assert.deepEqual(trial.exit, { code: 0, signal: null })
    assert.deepEqual(trial.screen, screen)
    assert.equal(trial.before.focusedWindowCount + trial.after.focusedWindowCount, 0)
    const { windows } = jsonFile('placement-' + i)
    assert.ok(windows.length && windows.every(w => w.closed && !w.focusable && !w.visibleBeforePlacement &&
      w.displayId === screen.display.id && w.firstShow.displayId === w.displayId))
    const r = scene.result
    assert.ok(r.restored && r.requested === mode && r.count === 64 && r.groups.length === 8)
    assert.ok(r.groups.every((g, j) => g.size === 8 && g.first === j * 8))
    assert.ok(r.resources.every(x => x.passed) && Object.values(r.callbacks).every(n => n === 0))
    assert.deepEqual(r.buttons.map(b => [b.title, b.wireSha256]), Object.entries(target.wires))
    assert.ok(r.buttons.length === 64 && r.buttons.every(b => b.native &&
      b.nativeUpdates === 1 && b.nativeCloses === 1 && b.closeAttempts === 1))
    assert.ok(r.controllerSameTurn && !r.sameTurn && !r.lifecycle.length)
    assert.equal(r.discovery.length, 8)
    assert.ok(r.discovery.every(x => x.jobs === 8 && x.verified === 8))
    for (const key of ['reads', 'joins', 'revisions']) assert.equal(r.validation[key].length, 8)
    assert.deepEqual(r.walkCounts, { before: 129, finish: 257, deferred: mode === 10 ? 320 : 280 })
    assert.equal(receipt.results[index].mode, mode)
    assert.equal(receipt.results[index].wallMs, r.wallMs)
    return timing(r)
  })
  assert.deepEqual(jsonFile('retired').normal, pids)
  assert.equal(new Set(pids).size, modes.length)
  const roster = receipt.ownedRootReceipt
  const removed = jsonFile('removed')
  assert.equal(Buffer.byteLength(join(roster.path, 'catalog')), 227)
  assert.equal(join(roster.path, 'catalog').split('/').length - 1, 13)
  assert.ok(removed.rootRemoved && removed.appRemoved && removed.profileAbsent && removed.verifiedIdle)
  assert.ok(roster.cleanup.removed && roster.cleanup.verifiedContents && roster.cleanup.verifiedIdentity)
  assert.ok(jsonFile('cleanup').handlersUnchanged)
  for (const path of [jsonFile('profile').path, join(root, 'tmp'), install.app, pkg.app, roster.path]) {
    assert.ok(!existsSync(path))
  }
  return rows
}


// Reuse the native profiles and equal-byte path experiment. Never pool them
// with the new launches. Profile offsets are relative to the Publish marker.
function samples(root, trial) {
  const files = ['phases', 'native'].map(k => join(root, k + '-' + trial + '.json'))
  const pins = trial === 18
    ? ['e743e08d72f77c88bbc2bc01966e13997a9a280b17680f888361b83fc73f634b', '50a112793d574f2ae52926d3f539f90d7d6d49ec380e25b7750161e8f3c4bb8d']
    : ['6095f56b4f21d9749cbf02a72e2ae287e6433f865ebd8bccc427b5644f7601b4', '3ba06ce0749207b6c833795e2904d9509b7397fb6cc16450e561db3e4f36bd3c']
  assert.deepEqual(files.map(hash), pins)
  const [profile, scene] = files.map(read)
  assert.ok(profile.verified && profile.trial === trial && scene.result.requested === 9)
  const { prelude, stream, preceding, signatures, validation: marker, selected } = profile.windows.Publish
  const { publication, finishProfile, groups } = scene.result
  assert.equal(scene.pid, selected.processPid)
  assert.equal(marker.mainTid, selected.mainTid)
  assert.equal(selected.state, 'Running')
  assert.ok(Math.abs((marker.endNs - marker.beginNs) / 1e6 - publication.ms) < 0.05)
  // The walk helper and its nested open can occur on the same stack.
  const walks = new Set(preceding.filter(([name]) => name.includes('::walkDirectory(')).flatMap(([, times]) => times))
  const select = (rows, interval, trim) => {
    const start = (interval.start - publication.start + trim) * 1e6
    const end = (interval.end - publication.start - trim) * 1e6
    const inside = rows.filter(([t]) => start <= t && t < end)
    const count = predicate => inside.filter(([t, , id]) => predicate(t, signatures[id])).length
    return { samples: inside.length, walk: count(t => walks.has(t)), graphics: count((_, s) => s.status || s.commit) }
  }
  return { trial, validation: select(prelude, finishProfile, 0), drawing: select(stream, groups[0], 0),
    interiorValidation: select(prelude, finishProfile, 1), interiorDrawing: select(stream, groups[0], 1) }
}

function depthExperiment() {
  const file = join(dir, '../2026-12-18-raycast-menu-directory-walk/result.json')
  assert.equal(hash(file), 'ee58400e1447c3edbd328b1088c983d45af619defbd38f144f78670e9178c942')
  const { records, levels, lengths } = read(file).depth
  assert.deepEqual(lengths, [227, 227])
  return levels.map(depth => {
    const times = records.filter(r => r.native && r.count === 64 && r.depth === depth).map(r => r.ms)
    assert.equal(times.length, 8)
    return { depth, ms: median(times) }
  })
}


function median(values) {
  assert.ok(values.length && values.every(Number.isFinite))
  const a = [...values].sort((a, b) => a - b)
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2
}

// Differences are within neighboring launches. Positive means longer with the extra break.
function compare(rows) {
  const pairs = []
  for (let i = 0; i < rows.length; i += 2) {
    const pair = rows.slice(i, i + 2).sort((a, b) => a.mode - b.mode)
    assert.deepEqual(pair.map(row => row.mode), [9, 10])
    pairs.push(pair)
  }
  const fields = Object.keys(rows[0]).filter(key => key !== 'mode' && typeof rows[0][key] === 'number')
  const results = {}
  for (const key of fields) {
    const value = row => row[key]
    const deltas = pairs.map(([before, after]) => value(after) - value(before))
    assert.ok(deltas.every(Number.isFinite))
    results[key] = {
      current: median(pairs.map(pair => value(pair[0]))),
      trial: median(pairs.map(pair => value(pair[1]))),
      change: median(deltas), longer: deltas.filter(d => d > 0).length,
      shorter: deltas.filter(d => d < 0).length, pairs: deltas.length,
    }
  }
  return results
}


function costs(row) {
  const { parts, opens, unique } = row
  const fields = {
    nativeWalk: ['nativeWalk'], realpath: ['realpath'], identities: ['leaf', 'memberIdentity', 'baseIdentity'],
    revision: ['native'], memberFiles: ['baseFile', 'memberFile'], stateFile: ['stateFile'],
    trust: ['trust'], selection: ['selection'], bundleDirectories: ['bundleDirectories'],
  }
  for (const key of ['leaf', 'realpath', 'nativeWalk']) assert.equal(parts[key].calls, 257)
  assert.equal(parts.native.calls, 8)
  for (const key of ['before', 'after', 'stateFile', 'memberIdentity', 'memberPath', 'memberFile']) {
    assert.equal(parts[key].calls, 64)
  }
  for (const key of ['baseIdentity', 'basePath', 'baseFile']) assert.equal(parts[key].calls, 65)
  assert.equal(opens, 386)
  assert.equal(unique, 129)
  assert.equal(opens, sum(Object.values(parts).map(p => p.opens)))
  assert.ok(unique <= opens && unique > 0)
  near(sum(Object.values(parts).map(p => p.ms)), row.finish)
  const values = Object.fromEntries(Object.entries(fields).map(([name, keys]) =>
    [name, sum(keys.map(k => parts[k].ms))]))
  const other = row.finish - sum(Object.values(values))
  assert.ok(other >= 0)
  const folder = values.nativeWalk + values.realpath + values.identities
  const fileAndRevision = values.revision + values.memberFiles + values.stateFile + values.trust + values.selection
  return { ...values, fileAndRevision, other, folder, folderPercent: 100 * folder / row.finish, finish: row.finish }
}

function summarize({ rows, earlierProfiles }) {
  assert.deepEqual(rows.map(r => r.mode), modes)
  assert.deepEqual(earlierProfiles.map(r => r.trial), [18,19])
  const paired = rows.slice(0,16), profiles = rows.slice(16).map(costs)
  for (const r of rows) {
    if (!r.breaksBeforeFirst) {
      near(r.validationGap, r.drawGap)
      near(r.before + r.finish + r.preparation + r.draw + r.remainder, r.validationGap)
    }
    if (r.mode !== 10) assert.equal(r.breaksBeforeFirst, 0)
    near(r.firstButtonMs, r.toFinishStart + r.finish + r.toFirstAfterCheck)
    near(r.throughLast, r.toFinishStart + r.finish + r.toLastAfterCheck)
    near(r.peak, span(r.peakRangeMs))
    assert.equal(r.groupGaps.length, 8)
    near(r.groupGaps[0], r.drawGap)
    near(r.largestLaterGroup, Math.max(...r.groupGaps.slice(1)))
    assert.equal(r.peakCoversFirstEight, r.peakGroups.includes(1))
    assert.ok(r.draw >= r.firstNativeMs && r.firstButtonMs <= r.firstEightMs && r.firstEightMs <= r.restore)
    assert.ok(r.peak >= r.tail && r.peak + 0.001 >= Math.max(r.drawGap, r.validationGap))
    near(r.tail, Math.max(r.later, r.crossing, r.settling))
  }
  const peaks = [9,10].map(mode => {
    const set = paired.filter(r => r.mode === mode)
    const count = key => set.filter(r => r[key]).length
    return { mode, separate: count('breaksBeforeFirst'), validation: count('peakCoversValidation'),
      firstEight: count('peakCoversFirstEight'), final: count('peakCrossesLast'), largest: Math.max(...set.map(r => r.peak)) }
  })
  const diagnostics = Object.fromEntries(Object.keys(profiles[0]).map(k => [k, median(profiles.map(p => p[k]))]))
  const pairedSummary = compare(paired)
  // The first control launch overlapped a tracker read. Keep it in the main analysis.
  const withoutFirstPair = compare(paired.slice(2))
  const orderSummary = starts => compare(paired.filter((_,i) => paired[i - i % 2].mode === starts))
  const currentFirst = orderSummary(9), trialFirst = orderSummary(10)
  const sensitivity = {}
  for (const k of ['validationGap', 'peak', 'restore', 'firstButtonMs', 'toFirstAfterCheck', 'cpu']) {
    sensitivity[k] = {
      omitFirst: withoutFirstPair[k].change, currentFirst: currentFirst[k].change, trialFirst: trialFirst[k].change,
    }
  }
  return { paired: pairedSummary, peaks, sensitivity, diagnostics, depth: depthExperiment(), earlierProfiles }
}

const [root, earlier] = process.argv.slice(2)
const file = join(dir, 'result.json')
if (root) {
  assert.ok(earlier)
  const data = { rows: verifyRun(root), earlierProfiles: [18,19].map(i => samples(earlier, i)) }
  summarize(data)
  if (existsSync(file)) assert.deepEqual(data, read(file))
  console.log(JSON.stringify(data, null, 2))
} else console.log(JSON.stringify(summarize(read(file)), null, 2))
