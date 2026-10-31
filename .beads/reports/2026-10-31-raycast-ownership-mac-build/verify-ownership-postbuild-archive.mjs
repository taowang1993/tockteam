import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const report = '.beads/reports/2026-10-31-raycast-ownership-mac-build'
const root = join(repo, report), MAX = 128 * 1024 * 1024
const HEAD = 'f71f447db6f397723c7f97917be4acb942a5b53f'
const NODE = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const SHARED = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const SHARED_SHA = 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4'
const PRIOR = '.beads/reports/2026-10-31-raycast-controls-mac-build'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
assert.equal(realpathSync(repo), repo)
function read(base, path) {
  assert.ok(typeof path === 'string' && path && !isAbsolute(path) && !path.includes('\\') && !path.includes('\0'))
  const parts = path.split('/')
  assert.ok(parts.every(part => part && part !== '.' && part !== '..'))
  let current = base
  for (const [index, part] of parts.entries()) {
    current = join(current, part)
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, path)
    assert.equal(index === parts.length - 1 ? stat.isFile() : stat.isDirectory(), true, path)
    assert.ok(stat.size <= MAX, path)
  }
  return readFileSync(current)
}
const json = (base, path) => JSON.parse(read(base, path))
const decode = bytes => JSON.parse(gunzipSync(bytes, { maxOutputLength: MAX }))
const proof = json(root, 'proof.json')
assert.equal(proof.head, HEAD)
assert.deepEqual(proof.counts, { inputs: 3109, distEntries: 225, distFiles: 207, stageEntries: 292383, observedActors: 17 })
const names = new Set()
for (const row of proof.artifacts) {
  assert.equal(names.has(row.path), false, row.path); names.add(row.path)
  const bytes = read(root, row.path)
  assert.equal(bytes.length, row.bytes, row.path)
  assert.equal(hash(bytes), row.sha256, row.path)
}
function list(path = '') {
  return readdirSync(join(root, path), { withFileTypes: true }).flatMap(entry => {
    assert.equal(entry.isSymbolicLink(), false)
    const child = path ? `${path}/${entry.name}` : entry.name
    if (entry.isDirectory()) return list(child)
    assert.equal(entry.isFile(), true); return [child]
  })
}
assert.deepEqual(list().sort(), [...names, 'proof.json'].sort(), 'Every saved report artifact must be pinned')
assert.deepEqual(read(repo, `${report}.md`), read(root, 'report.md'))
const sharedBytes = read(repo, SHARED)
assert.equal(hash(sharedBytes), SHARED_SHA)
const shared = decode(sharedBytes)
assert.equal(shared.head, '2a431c53bad265363fb6fae7272794ead3a17e41')
assert.equal(shared.stage.length, 292383)
const priorBytes = read(repo, `${PRIOR}/inventories.json.gz`)
assert.equal(hash(priorBytes), '992fb4005098f7355bd28a728d959eb9ccac11b67788f5a2360cd081335c2a7f')
const prior = decode(priorBytes)
assert.equal(prior.sharedStage.path, SHARED); assert.equal(prior.sharedStage.sha256, SHARED_SHA)
const oldPin = prior.snapshots.after
const oldRaw = Buffer.from(oldPin.prefix + JSON.stringify(shared.stage) + oldPin.suffix)
assert.equal(oldRaw.length, 82921839)
assert.equal(hash(oldRaw), '805026e6b70267a251a9ee29e931fa9d2cf81130756c31ce90187058ce591017')
assert.equal(oldRaw.length, oldPin.bytes); assert.equal(hash(oldRaw), oldPin.sha256)
assert.equal(hash(gzipSync(oldRaw, { level: 9 })), 'c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970')
const old = JSON.parse(oldRaw)
assert.equal(old.head, '39545c7a5fa0a2851e38d406a67412a398f9b65d')
const packed = decode(read(root, 'inventories.json.gz'))
assert.equal(packed.version, 1)
assert.equal(packed.sharedStage.path, SHARED); assert.equal(packed.sharedStage.sha256, SHARED_SHA)
const snapshots = {}
for (const phase of ['before', 'after']) {
  const pin = packed.snapshots[phase], raw = Buffer.from(pin.prefix + JSON.stringify(shared.stage) + pin.suffix)
  assert.ok(raw.length <= MAX)
  assert.equal(raw.length, pin.bytes); assert.equal(hash(raw), pin.sha256)
  assert.deepEqual({ bytes: raw.length, sha256: hash(raw) }, proof.inventories[phase])
  const value = JSON.parse(raw)
  assert.equal(value.head, HEAD); assert.equal(value.inputs.length, 3109)
  assert.equal(value.dist.length, 225); assert.equal(value.stage.length, 292383)
  assert.equal(value.node.sha256, NODE)
  snapshots[phase] = value
}
const { before, after } = snapshots
assert.deepEqual(before.dist, old.dist, 'Exact prior compiled inventory must be independently reconstructed')
assert.deepEqual(before.stage, old.stage); assert.deepEqual(before.node, old.node)
assert.deepEqual(before.stage, shared.stage); assert.deepEqual(after.stage, shared.stage)
assert.deepEqual(before.inputs, after.inputs); assert.deepEqual(before.node, after.node)
assert.equal(before.archive.sha256, 'c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970')
assert.deepEqual(after.changedStage, []); assert.deepEqual(after.removedStage, [])
const build = json(root, 'build.json'), admission = json(root, 'build-admission.json')
assert.equal(build.head, HEAD); assert.equal(build.stageUnchanged, true)
assert.deepEqual(build.inputs, before.inputs); assert.deepEqual(build.dist, after.dist); assert.deepEqual(build.node, before.node)
assert.equal(admission.head, HEAD); assert.equal(admission.before.sha256, packed.snapshots.before.sha256)
const owner = json(root, 'owner.json'); assert.equal(owner.head, HEAD)
let actors = 0
for (const [phase, count] of [['before', 1], ['build', 15], ['after', 1]]) {
  const result = json(root, `${phase}-result.json`), launched = json(root, `${phase}-launched.json`)
  assert.equal(result.phase, phase)
  for (const key of ['checkPassed', 'childClosed', 'processCleanupPassed', 'cleanupPassed', 'terminalInspectionPassed', 'homePreserved', 'finalCensusPassed']) assert.equal(result[key], true, `${phase}:${key}`)
  assert.deepEqual(result.terminal, { code: 0, signal: null })
  for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches', 'failures']) assert.deepEqual(result[key], [], `${phase}:${key}`)
  assert.equal(result.tmpCleanup.removed, true); assert.equal(result.securityAgent, undefined)
  assert.equal(result.owner.head, HEAD); assert.equal(result.observed.length, count)
  assert.ok(result.observed.every(row => row.uid === owner.uid && row.birth && Number.isSafeInteger(row.pid)))
  const rootActor = result.observed.find(row => row.pid === launched.pid)
  assert.ok(rootActor); assert.equal(rootActor.birth, launched.birth); assert.equal(rootActor.uid, launched.uid)
  actors += count
}
assert.equal(actors, 17)
for (const tool of proof.tools) {
  const bytes = read(repo, tool.archivePath)
  assert.equal(hash(bytes), tool.sha256)
  const entries = before.inputs.filter(row => row.path === tool.inputLabel)
  assert.equal(entries.length, 1); assert.equal(entries[0].sha256, tool.sha256); assert.equal(entries[0].bytes, bytes.length)
}
const oldOutputs = new Map(before.dist.map(row => [row.path, row])), newOutputs = new Map(after.dist.map(row => [row.path, row]))
assert.equal(before.dist.filter(row => !newOutputs.has(row.path)).length, 0)
assert.equal(after.dist.filter(row => !oldOutputs.has(row.path)).length, 0)
const changed = after.dist.filter(row => JSON.stringify(row) !== JSON.stringify(oldOutputs.get(row.path))).map(row => row.path).sort()
assert.deepEqual(changed, ['dist/main.js', 'dist/main.js.map', 'dist/plugins/trusted-raycast/runtime.js', 'dist/plugins/trusted-raycast/runtime.js.map'].sort())
assert.equal(after.dist.filter(row => row.sha256).length, 207)
const priorStaticBytes = read(repo, `${PRIOR}/static-admission.json`)
assert.equal(hash(priorStaticBytes), 'fd04048a0e7495547f5ff612853dfa51da72d11bae4c47ed54dafb4c81021361')
const statics = json(root, 'static-admission.json'), previousStatics = JSON.parse(priorStaticBytes)
assert.equal(statics.head, HEAD); assert.equal(statics.allPassed, true); assert.equal(statics.admitted.length, 3)
assert.deepEqual(statics.admitted.map(row => row.extensionId).sort(), ['can-i-use', 'google-translate', 'kaomoji-search'])
const directories = { 'google-translate': 'trusted-raycast', 'kaomoji-search': 'trusted-raycast-kaomoji', 'can-i-use': 'trusted-raycast-can-i-use' }
for (const bundle of statics.admitted) {
  assert.equal(bundle.staticAdmissionPassed, true); assert.equal(bundle.extensionCodeExecuted, false)
  assert.equal(bundle.unchangedSincePriorBuild, true); assert.equal(bundle.pins.length, 5)
  const previous = previousStatics.admitted.find(row => row.extensionId === bundle.extensionId)
  assert.ok(previous); assert.deepEqual(bundle.identity, previous.identity)
  const directory = `dist/${directories[bundle.extensionId]}`
  assert.deepEqual(bundle.pins.map(row => row.path).sort(), ['artifact.tar', 'build.json', 'child.mjs', 'resolution.mjs', `${bundle.extensionId}.png`].map(name => `${directory}/${name}`).sort())
  for (const pin of bundle.pins) {
    const a = oldOutputs.get(pin.path), b = newOutputs.get(pin.path), p = previous.pins.find(row => row.path === pin.path)
    assert.ok(a && b && p)
    for (const entry of [a, b, p]) { assert.equal(entry.bytes, pin.bytes); assert.equal(entry.sha256, pin.sha256) }
  }
}
assert.equal(proof.requirementEnvelope.fullGoalComplete, false)
assert.equal(proof.requirementEnvelope.requirementAuditComplete, false)
console.log(JSON.stringify({ passed: true, artifacts: names.size, inputPins: 3109, distEntries: 225, stageEntries: 292383, changedOutputs: changed, observedActors: actors, staticBundles: 3, fixedBundlePins: 15, readsSavedEvidenceOnly: true }, null, 2))
