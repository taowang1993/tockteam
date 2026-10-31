import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

// Config contract (all input entries are { path, bytes, sha256 }):
// {
//   version: 1, workRoot, ownerRoot,
//   expected: { currentHead, sourceHead, executionHead, nodeSha256, inputs, dist, distFiles, stage, electron },
//   fields: { inputs, dist, stage, node, electron },
//   snapshots: { before: pin, after: pin }, sharedStage: { path, bytes, sha256 }, stagedNode: pin,
//   packageJson: pin, packageEvidence: pin,
//   packageFields: { inputs, node },
//   packageTrueFields: [four JSON pointers], packageFalseFields: [two JSON pointers],
//   phases: { before/package/after: { launched: pin, result: pin, actorRows: JSON pointer } },
//   resultPolicy: { trueFields: exactly 8 JSON pointers, emptyArrayFields: exactly 5,
//                   absentSecurityFields: nonempty JSON pointers },
//   files: { [required receipt filename plus explicitly selected extra evidence]: pin },
//   outputs: { archive, receipt, stdout }
// }
// Output paths must be distinct, absent, and direct children of workRoot. Inputs are
// never discovered or recursively enumerated. This file only consumes explicit pins.

const maxBytes = 128 * 1024 * 1024
const requiredFiles = [
  'owner.json', 'before-launched.json', 'before-result.json', 'before.log',
  'package-launched.json', 'package-result.json', 'package.log',
  'after-launched.json', 'after-result.json', 'after.log',
  'package-admission.json', 'package-creator-command.json',
  'package-creator.stdout', 'package-creator.stderr',
  'package-signature-command.json', 'package-signature.stdout',
  'package-signature.stderr', 'package.npmrc', 'package-global.npmrc',
]

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const parse = bytes => JSON.parse(bytes.toString('utf8'))
const jsonBytes = value => Buffer.from(`${JSON.stringify(value)}\n`)
const own = (object, key) => Object.prototype.hasOwnProperty.call(object, key)

function readRegular(file, label) {
  const before = lstatSync(file)
  assert.equal(before.isSymbolicLink(), false, `${label} must not be a symlink`)
  assert.equal(before.isFile(), true, `${label} must be a regular file`)
  assert(before.size <= maxBytes, `${label} exceeds the 128 MiB limit`)
  const fd = openSync(file, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, before.dev, `${label} changed before open`)
    assert.equal(opened.ino, before.ino, `${label} changed before open`)
    const bytes = readFileSync(fd)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev, `${label} changed while reading`)
    assert.equal(after.ino, opened.ino, `${label} changed while reading`)
    assert.equal(after.size, opened.size, `${label} size changed while reading`)
    return bytes
  } finally { closeSync(fd) }
}

function readPin(pin, label) {
  assert(pin && typeof pin.path === 'string' && path.isAbsolute(pin.path), `${label} needs an absolute path`)
  assert(Number.isSafeInteger(pin.bytes) && pin.bytes >= 0 && pin.bytes <= maxBytes, `${label} has an invalid byte pin`)
  assert.match(pin.sha256, /^[0-9a-f]{64}$/u, `${label} has an invalid SHA-256 pin`)
  const bytes = readRegular(pin.path, label)
  assert.equal(bytes.length, pin.bytes, `${label} byte count changed`)
  assert.equal(sha(bytes), pin.sha256, `${label} SHA-256 changed`)
  return { bytes, pin: { path: pin.path, bytes: bytes.length, sha256: sha(bytes) } }
}

function atPath(value, pointer, label) {
  assert.equal(typeof pointer, 'string', `${label} must be a JSON pointer string`)
  assert(pointer.startsWith('/'), `${label} must use a non-root JSON pointer`)
  return pointer.slice(1).split('/').map(part => part.replaceAll('~1', '/').replaceAll('~0', '~'))
    .reduce((current, key) => {
      assert(current !== null && typeof current === 'object' && own(current, key), `${label} missing ${pointer}`)
      return current[key]
    }, value)
}

function requireConfig(config) {
  assert.equal(config.version, 1)
  assert(path.isAbsolute(config.workRoot) && path.isAbsolute(config.ownerRoot))
  assert.deepEqual(Object.keys(config.expected).sort(), ['currentHead', 'dist', 'distFiles', 'electron', 'executionHead', 'inputs', 'nodeSha256', 'sourceHead', 'stage'].sort())
  assert.match(config.expected.currentHead, /^[0-9a-f]{40}$/u)
  assert.equal(config.expected.sourceHead, 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f')
  assert.equal(config.expected.executionHead, '58487e51e68ecf62b6018b7b33633049b0b52874')
  assert.equal(config.expected.nodeSha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
  assert.deepEqual({ inputs: config.expected.inputs, dist: config.expected.dist, distFiles: config.expected.distFiles, stage: config.expected.stage, electron: config.expected.electron },
    { inputs: 3123, dist: 225, distFiles: 207, stage: 292383, electron: 586 })
  assert.match(config.expected.sourceHead, /^[0-9a-f]{40}$/u)
  assert.match(config.expected.executionHead, /^[0-9a-f]{40}$/u)
  assert.match(config.expected.nodeSha256, /^[0-9a-f]{64}$/u)
  for (const key of ['inputs', 'dist', 'distFiles', 'stage', 'electron']) assert(Number.isSafeInteger(config.expected[key]) && config.expected[key] >= 0)
  for (const key of ['inputs', 'dist', 'stage', 'node', 'electron']) assert.equal(typeof config.fields[key], 'string')
  assert.deepEqual(Object.keys(config.snapshots).sort(), ['after', 'before'])
  assert.deepEqual(Object.keys(config.phases).sort(), ['after', 'before', 'package'])
  assert.equal(config.resultPolicy.trueFields.length, 8, 'result policy must name exactly eight successful flags')
  assert.equal(new Set(config.resultPolicy.trueFields).size, 8)
  assert.equal(config.resultPolicy.emptyArrayFields.length, 5, 'result policy must name exactly five empty arrays')
  assert.equal(new Set(config.resultPolicy.emptyArrayFields).size, 5)
  assert(config.resultPolicy.absentSecurityFields.length > 0, 'result policy must name absent security fields')
  assert.deepEqual(Object.keys(config.outputs).sort(), ['archive', 'receipt', 'stdout'])
  for (const name of requiredFiles) assert(own(config.files, name), `missing required evidence file ${name}`)
  assert.equal(new Set(Object.keys(config.files)).size, Object.keys(config.files).length)
  assert.equal(config.packageTrueFields.length, 4, 'package evidence must name the four required true flags')
  assert.equal(config.packageFalseFields.length, 2, 'package evidence must name the two non-launch flags')
  const trueNames = config.packageTrueFields.map(pointer => pointer.split('/').at(-1)).sort()
  assert.deepEqual(trueNames, ['admissionPassed', 'electronInputUnchanged', 'sharedDistUnchanged', 'sharedStageUnchanged'].sort())
  assert.deepEqual(config.packageFalseFields.map(pointer => pointer.split('/').at(-1)).sort(), ['installed', 'launched'].sort())
}

function validateOutput(pathname, workRoot, label) {
  assert(path.isAbsolute(pathname), `${label} must be absolute`)
  assert.equal(path.dirname(pathname), path.resolve(workRoot), `${label} must be a direct child of workRoot`)
  assert.throws(() => lstatSync(pathname), error => error?.code === 'ENOENT', `${label} already exists`)
  const parent = lstatSync(workRoot)
  assert.equal(parent.isSymbolicLink(), false, 'workRoot must not be a symlink')
  assert.equal(parent.isDirectory(), true, 'workRoot must be a directory')
}

function encode(raw) { return { encoding: 'base64', data: raw.toString('base64'), bytes: raw.length, sha256: sha(raw) } }
function validatePhaseResult(result, policy, phase) {
  assert.deepEqual(atPath(result, '/terminal', `${phase} terminal`), { code: 0, signal: null })
  assert.deepEqual(atPath(result, '/childTerminal', `${phase} child terminal`), { code: 0, signal: null })
  assert.equal(atPath(result, '/homePreserved', `${phase} HOME state`), true)
  for (const pointer of policy.trueFields) assert.equal(atPath(result, pointer, `${phase} success`), true, `${phase} ${pointer}`)
  for (const pointer of policy.emptyArrayFields) assert.deepEqual(atPath(result, pointer, `${phase} empty result`), [], `${phase} ${pointer}`)
  for (const pointer of policy.absentSecurityFields) {
    const parts = pointer.slice(1).split('/').map(part => part.replaceAll('~1', '/').replaceAll('~0', '~'))
    let current = result
    let absent = false
    for (const key of parts) {
      if (current === null || typeof current !== 'object' || !own(current, key)) { absent = true; break }
      current = current[key]
    }
    assert.equal(absent, true, `${phase} security field must be absent: ${pointer}`)
  }
  assert.equal(atPath(result, '/tmpCleanup/removed', `${phase} temp cleanup`), true)
}

const configPath = process.argv[2]
assert(configPath && path.isAbsolute(configPath), 'Pass the absolute Root-authored config JSON path')
const configRaw = readRegular(configPath, 'packer config')
const config = parse(configRaw)
requireConfig(config)
const configSha = sha(configRaw)

const outputPaths = Object.entries(config.outputs).map(([key, value]) => [key, value])
assert.equal(new Set(outputPaths.map(([, value]) => value)).size, outputPaths.length, 'output paths must be distinct')
for (const [key, value] of outputPaths) validateOutput(value, config.workRoot, `${key} output`)

const scriptPath = new URL(import.meta.url).pathname
const scriptBefore = readRegular(scriptPath, 'packer source')
const shared = readPin(config.sharedStage, 'pinned shared-stage archive')
assert.equal(config.sharedStage.sha256, 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4')
assert(config.sharedStage.path.endsWith('.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'))
const sharedValue = parse(gunzipSync(shared.bytes, { maxOutputLength: maxBytes }))
assert(Array.isArray(sharedValue.stage), 'pinned shared stage has no stage array')
assert.equal(sharedValue.stage.length, config.expected.stage)
const stagedNode = readPin(config.stagedNode, 'staged Node executable')
assert.equal(sha(stagedNode.bytes), config.expected.nodeSha256)
const sharedText = JSON.stringify(sharedValue.stage)

const snapshotPins = {}
const snapshotValues = {}
for (const phase of ['before', 'after']) {
  const read = readPin(config.snapshots[phase], `${phase} snapshot`)
  const value = parse(read.bytes)
  assert.equal(value.phase, phase)
  assert.equal(value.head, config.expected.currentHead)
  assert.equal(value.sourceBuildHead, config.expected.executionHead)
  const inputs = atPath(value, config.fields.inputs, `${phase} inputs`)
  const dist = atPath(value, config.fields.dist, `${phase} dist`)
  const stage = atPath(value, config.fields.stage, `${phase} stage`)
  const node = atPath(value, config.fields.node, `${phase} node`)
  const electron = atPath(value, config.fields.electron, `${phase} electron`)
  assert(Array.isArray(inputs)); assert.equal(inputs.length, config.expected.inputs)
  assert(Array.isArray(dist)); assert.equal(dist.length, config.expected.dist)
  assert.equal(dist.filter(entry => !entry.directory).length, config.expected.distFiles)
  assert(Array.isArray(stage)); assert.equal(stage.length, config.expected.stage)
  assert(Array.isArray(electron)); assert.equal(electron.length, config.expected.electron)
  assert.equal(atPath(node, '/sha256', `${phase} staged Node SHA`), config.expected.nodeSha256)
  assert.deepEqual(stage, sharedValue.stage, `${phase} stage differs from pinned shared stage`)
  snapshotPins[phase] = read.pin
  snapshotValues[phase] = { raw: read.bytes, value }
}
for (const field of ['inputs', 'dist', 'stage', 'node', 'electron']) {
  assert.deepEqual(atPath(snapshotValues.before.value, config.fields[field], `before ${field}`),
    atPath(snapshotValues.after.value, config.fields[field], `after ${field}`), `before/after ${field} changed`)
}

const packageJson = readPin(config.packageJson, 'packaged package.json')
parse(packageJson.bytes)
const packageEvidencePin = readPin(config.packageEvidence, 'package evidence')
const packageEvidence = parse(packageEvidencePin.bytes)
assert.equal(packageEvidence.head, config.expected.currentHead)
assert.equal(packageEvidence.sourceBuildHead, config.expected.executionHead)
for (const field of ['inputs', 'node']) {
  assert.deepEqual(atPath(packageEvidence, config.packageFields[field], `package ${field}`),
    atPath(snapshotValues.before.value, config.fields[field], `before ${field}`), `package ${field} differs from before`)
}
for (const pointer of config.packageTrueFields) assert.equal(atPath(packageEvidence, pointer, 'package admission flag'), true, `package evidence ${pointer}`)
for (const pointer of config.packageFalseFields) assert.equal(atPath(packageEvidence, pointer, 'package non-launch flag'), false, `package evidence ${pointer}`)
const admission = parse(readPin(config.files['package-admission.json'], 'package admission receipt').bytes)
assert.equal(admission.head, config.expected.currentHead)
assert(own(admission, 'admittedAt'), 'package admission receipt must include admittedAt')
assert.equal(typeof admission.admittedAt, 'string'); assert(admission.admittedAt.length > 0)
assert.deepEqual(admission.before, {
  path: config.snapshots.before.path,
  bytes: config.snapshots.before.bytes,
  sha256: config.snapshots.before.sha256,
  mode: admission.before?.mode,
})
assert(Number.isSafeInteger(admission.before.mode) && admission.before.mode > 0)

const files = {}
const phaseResultValues = {}
let observedActorRows = 0
for (const name of requiredFiles) {
  const pin = readPin(config.files[name], `receipt ${name}`)
  files[name] = encode(pin.bytes)
}
for (const name of Object.keys(config.files).filter(name => !requiredFiles.includes(name)).sort()) {
  const pin = readPin(config.files[name], `additional pinned evidence ${name}`)
  files[name] = encode(pin.bytes)
}
assert.equal(files['package.npmrc'].bytes, 0, 'package.npmrc must be empty')
assert.equal(files['package-global.npmrc'].bytes, 0, 'package-global.npmrc must be empty')
for (const phase of ['before', 'package', 'after']) {
  const resultRaw = readPin(config.phases[phase].result, `${phase} result`)
  const launchedRaw = readPin(config.phases[phase].launched, `${phase} launch receipt`)
  assert.equal(sha(resultRaw.bytes), files[`${phase}-result.json`].sha256, `${phase} result receipt pin mismatch`)
  assert.equal(sha(launchedRaw.bytes), files[`${phase}-launched.json`].sha256, `${phase} launch receipt pin mismatch`)
  const result = parse(resultRaw.bytes)
  const launched = parse(launchedRaw.bytes)
  assert.equal(result.phase, phase)
  validatePhaseResult(result, config.resultPolicy, phase)
  assert.equal(launched.phase, phase, `${phase} launch receipt phase`)
  assert(Number.isSafeInteger(launched.pid) && launched.pid > 0, `${phase} launch PID`)
  assert(Number.isSafeInteger(launched.group) && launched.group === launched.pid, `${phase} launch group`)
  assert.equal(typeof launched.node, 'string'); assert(launched.node.length > 0)
  assert.equal(launched.node, config.stagedNode.path)
  assert.equal(typeof launched.birth, 'string'); assert(launched.birth.length > 0)
  assert.equal(result.rootPid, launched.pid, `${phase} result root PID`)
  assert.equal(launched.homePreserved, true, `${phase} launch HOME state`)
  assert.equal(result.owner.head, config.expected.currentHead, `${phase} owner HEAD`)
  const actorRows = atPath(result, config.phases[phase].actorRows, `${phase} actor rows`)
  assert(Array.isArray(actorRows), `${phase} actor rows must be an array`)
  const capturedRootRows = actorRows.filter(row => row?.pid === launched.pid)
  assert(capturedRootRows.length > 0, `${phase} actor census must include its launched root`)
  assert(capturedRootRows.every(row => row.birth === launched.birth), `${phase} captured root birth must match its launch receipt`)
  observedActorRows += actorRows.length
  phaseResultValues[phase] = { result: encode(resultRaw.bytes), launched: encode(launchedRaw.bytes) }
}
assert.equal(snapshotValues.after.value.launched, false)
assert.equal(snapshotValues.after.value.installed, false)
assert.equal(snapshotValues.after.value.packageBundleUnchanged, true)
assert.equal(snapshotValues.after.value.packageReceipt?.sha256, packageEvidencePin.pin.sha256)

const packedSnapshots = {}
for (const phase of ['before', 'after']) {
  const raw = snapshotValues[phase].raw
  const rawText = raw.toString('utf8')
  const offset = rawText.indexOf(sharedText)
  assert(offset >= 0, `${phase} snapshot lacks the exact shared stage JSON`)
  assert.equal(rawText.indexOf(sharedText, offset + 1), -1, `${phase} snapshot contains shared stage more than once`)
  const prefix = rawText.slice(0, offset), suffix = rawText.slice(offset + sharedText.length)
  const reconstructed = Buffer.from(prefix + sharedText + suffix)
  assert.deepEqual(reconstructed, raw, `${phase} snapshot split does not round-trip`)
  packedSnapshots[phase] = { encoding: 'shared-stage-split', prefix, suffix, bytes: raw.length, sha256: sha(raw) }
}

const pack = {
  version: 1,
  provenance: { config: { path: configPath, bytes: configRaw.length, sha256: configSha }, ownerRoot: config.ownerRoot,
    currentHead: config.expected.currentHead, sourceHead: config.expected.sourceHead, executionHead: config.expected.currentHead, sourceBuildHead: config.expected.executionHead,
    sharedStage: { path: config.sharedStage.path, bytes: shared.bytes.length, sha256: sha(shared.bytes) },
    stagedNode: { path: config.stagedNode.path, bytes: stagedNode.bytes.length, sha256: sha(stagedNode.bytes) },
    packageJson: { bytes: packageJson.bytes.length, sha256: sha(packageJson.bytes) } },
  snapshots: packedSnapshots,
  packageJson: encode(packageJson.bytes),
  packageEvidence: encode(packageEvidencePin.bytes),
  phaseEvidence: phaseResultValues,
  files,
  counts: { inputs: config.expected.inputs, distEntries: config.expected.dist, distFiles: config.expected.distFiles,
    stageEntries: config.expected.stage, electronEntries: config.expected.electron, observedActorRows },
  scope: { packageAdmissionPassed: true, sharedDistUnchanged: true, sharedStageUnchanged: true,
    electronInputUnchanged: true, appLaunched: false, installed: false, nativeAcceptance: false,
    visualAcceptance: false, fullAcceptance: false },
}

const archiveRaw = jsonBytes(pack)
assert(archiveRaw.length <= maxBytes)
const archive = gzipSync(archiveRaw, { level: 9 })
assert(archive.length <= maxBytes)
const restored = parse(gunzipSync(archive, { maxOutputLength: maxBytes }))
assert.deepEqual(restored, pack)
for (const phase of ['before', 'after']) {
  const pin = restored.snapshots[phase]
  const roundTrip = Buffer.from(pin.prefix + sharedText + pin.suffix)
  assert.equal(roundTrip.length, pin.bytes); assert.equal(sha(roundTrip), pin.sha256)
  assert.deepEqual(roundTrip, snapshotValues[phase].raw)
}
for (const [name, pin] of Object.entries(restored.files)) {
  const raw = Buffer.from(pin.data, 'base64')
  assert.equal(raw.length, pin.bytes); assert.equal(sha(raw), pin.sha256, `receipt roundtrip ${name}`)
}
for (const [label, pin] of [['package.json', restored.packageJson], ['package evidence', restored.packageEvidence]]) {
  const raw = Buffer.from(pin.data, 'base64')
  assert.equal(raw.length, pin.bytes); assert.equal(sha(raw), pin.sha256, `${label} roundtrip`)
}
for (const phase of ['before', 'package', 'after']) for (const item of ['result', 'launched']) {
  const pin = restored.phaseEvidence[phase][item], raw = Buffer.from(pin.data, 'base64')
  assert.equal(raw.length, pin.bytes); assert.equal(sha(raw), pin.sha256, `${phase} ${item} roundtrip`)
}

// Re-read every pinned input before opening any output. This avoids publishing a pack
// from mixed snapshots if an owned evidence file changes during collection.
const inputPins = [
  ['config', { path: configPath, bytes: configRaw.length, sha256: configSha }],
  ['shared stage', config.sharedStage], ['staged Node', config.stagedNode], ['before snapshot', config.snapshots.before], ['after snapshot', config.snapshots.after],
  ['package.json', config.packageJson], ['package evidence', config.packageEvidence],
  ...Object.entries(config.files).map(([name, pin]) => [`receipt ${name}`, pin]),
  ...Object.entries(config.phases).flatMap(([phase, data]) => [[`${phase} result`, data.result], [`${phase} launch receipt`, data.launched]]),
]
for (const [label, pin] of inputPins) readPin(pin, `${label} reread`)
const scriptAfter = readRegular(scriptPath, 'packer source after')
assert.deepEqual(scriptAfter, scriptBefore, 'packer source changed during collection')

const receipt = {
  packer: { path: scriptPath, bytes: scriptBefore.length, sha256: sha(scriptBefore), afterSha256: sha(scriptAfter) },
  config: { path: configPath, bytes: configRaw.length, sha256: configSha },
  inputs: Object.fromEntries(inputPins.map(([label, pin]) => [label, { path: pin.path, bytes: pin.bytes, sha256: pin.sha256 }])),
  outputs: { archive: { path: config.outputs.archive, rawBytes: archiveRaw.length, gzipBytes: archive.length, sha256: sha(archive), mode: '0600' },
    receipt: { path: config.outputs.receipt, mode: '0600' }, stdout: { path: config.outputs.stdout, mode: '0600' } },
  counts: pack.counts, scope: pack.scope,
}
const receiptRaw = jsonBytes(receipt)
const stdoutRaw = Buffer.from(`${JSON.stringify(receipt)}\n`)
for (const [key, bytes] of [['archive', archive], ['receipt', receiptRaw], ['stdout', stdoutRaw]]) {
  const target = config.outputs[key]
  const fd = openSync(target, 'wx', 0o600)
  try { writeFileSync(fd, bytes) } finally { closeSync(fd) }
}
process.stdout.write(`${JSON.stringify(receipt)}\n`)
