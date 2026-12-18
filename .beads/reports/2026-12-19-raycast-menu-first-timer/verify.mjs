import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { firstIntervals, trialSchedule } from './first.mjs'
import { compare } from './compare.mjs'
import { measureGaps } from '../2026-12-18-raycast-menu-after-update/post.mjs'

const read = file => JSON.parse(readFileSync(file, 'utf8'))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const hash = path => sha(readFileSync(path))
const dir = import.meta.dirname
const modes = [9,12,10,12,10,9,10,9,12,10,12,9,12,9,10,9,10,12,12,10,9,9,12,10,10,9,12,9,10,12,10,12,9,12,9,10]
const revision = '4cc9293a288c8534850badd070b55b696ec4d321'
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
  return data
}


function verifyRun(root) {
  const jsonFile = key => read(join(root, key + '.json'))
  const planHash = '86f400146460340a37f86529224878f095861272fa891592367d7342ac0ad2a8'
  const measureHash = 'd2c3dbc780ab74bf37aa2d5c8e95780d3b1f9cec90bf8b841479273a2ee7b674'
  const plan = jsonFile('../plan'), code = jsonFile('../measure'), target = jsonFile('../target')
  assert.equal(hash(join(root, '../plan.json')), planHash)
  assert.equal(hash(join(root, '../measure.json')), measureHash)
  for (const [file, pin] of Object.entries({ ...plan.receipt, ...code })) {
    assert.equal(hash(join(root, '..', file)), pin)
  }
  for (const file of ['first.mjs', 'first.test.mjs']) assert.equal(hash(join(dir, file)), code[file])
  const logs = ['compile', 'focused', 'package', 'copy', 'isolate', 'scale-checks', 'preflight',
    'measurement', 'signature-after']
  logs.push('first-checks', 'memory', 'sign-memory', 'verify-memory')
  for (const [name, count] of [['focused',139], ['scale-checks',6], ['first-checks',8]]) {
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
  assert.deepEqual(target.profiled, [])
  const screen = jsonFile('preflight').screen
  assert.ok(!screen.screen.mirrored && screen.display.id !== screen.primaryId)
  const pids = []
  const rows = modes.map((mode, index) => {
    const i = index + 1
    const scene = jsonFile('native-' + i), trial = jsonFile('trial-' + i), launch = jsonFile('spawn-' + i)
    const module = jsonFile('compiler-' + mode)
    assert.equal(scene.moduleSha256, module.proof.sha256)
    assert.equal(scene.sha256, pkg.bridge.sha256)
    const touched = mode !== 9 ? ['user-raycast-desktop-menus.ts'] : []
    assert.deepEqual(Object.keys(module.altered).sort(), [...touched].sort())
    assert.equal(module.count, mode)
    assert.deepEqual(module.inputs, jsonFile('compiler-9').inputs)
    for (const name of touched) {
      const text = readFileSync(join(dir, '../../../src', name), 'utf8')
      assert.equal(sha(text), module.inputs['src/' + name])
      assert.equal(sha(trialSchedule(text, mode === 12 ? 1 : 8)), module.altered[name])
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
    assert.deepEqual(r.walkCounts, { before: 129, finish: 257, deferred: mode === 9 ? 280 : 320 })
    assert.deepEqual(Object.keys(r.finishProfile.parts), ['other'])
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


function summarize(rows) {
  assert.deepEqual(rows.map(r => r.mode), modes)
  for (const row of rows) {
    assert.ok(row.breaksBeforeFirst >= 0 && Number.isSafeInteger(row.breaksBeforeFirst))
    if (row.mode === 9) assert.equal(row.breaksBeforeFirst, 0)
    if (!row.breaksBeforeFirst) {
      near(row.validationGap, row.drawGap)
      near(row.validationGap, row.before + row.finish + row.preparation + row.draw + row.remainder)
    }
    near(row.firstButtonMs, row.toFinishStart + row.finish + row.toFirstAfterCheck)
    near(row.throughLast, row.toFinishStart + row.finish + row.toLastAfterCheck)
    assert.ok(row.firstButtonMs <= row.firstEightMs && row.firstEightMs <= row.throughLast)
    assert.equal(row.groupGaps.length, 8)
    near(row.groupGaps[0], row.drawGap)
    near(row.largestLaterGroup, Math.max(...row.groupGaps.slice(1)))
    near(row.peak, span(row.peakRangeMs))
    assert.ok(row.peak + 0.001 >= Math.max(row.tail, row.drawGap, row.validationGap))
  }
  const fields = ['validationGap','drawGap','firstButtonMs','firstEightMs','toFirstAfterCheck',
    'toLastAfterCheck','preparation','finish','draw','restore','cpu','peak','largestLaterGroup','tail']
  const profiles = [9,12,10].map(mode => {
    const set = rows.filter(r => r.mode === mode)
    const count = k => set.filter(r => r[k]).length
    return { mode, callbacks: count('breaksBeforeFirst'), peakInValidation: count('peakCoversValidation'),
      peakAtFirst: count('peakCoversFirstEight'), peakAtLast: count('peakCrossesLast'),
      worst: Math.max(...set.map(r => r.peak)), over100ms: set.filter(r => r.peak > 100).length }
  })
  return { profiles, oneVsCurrent: compare(rows,9,12,fields), eightVsCurrent: compare(rows,9,10,fields),
    oneVsEight: compare(rows,10,12,fields) }
}

const file = join(dir, 'result.json')
const root = process.argv[2]
if (root) {
  const rows = verifyRun(root)
  summarize(rows)
  if (existsSync(file)) assert.deepEqual(rows,read(file))
  console.log(JSON.stringify(rows,null,2))
} else console.log(JSON.stringify(summarize(read(file)),null,2))
