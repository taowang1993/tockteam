import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
assert.equal(process.argv.length, 2)
assert.deepEqual(process.execArgv, [])
const product = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const ledger = '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257'
const runtime = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const primary = '789e716cc1924b16aecf87ae5dcc996f1793af8d3e9efb1a0508e9fd2fb44513'
const workerBoundaries = '2191393193f079df9bc5ef0f7bd455da3e4b4a1c695a107783d7ea0ec7214138'
const workerBoundFunctions = '6419d72bde0b2152e6afa9be0348c0c96eb04345f4e6c95ef493e4251448a7a1'
const codecPrimary = '30fc71800fde45428d819fdca46c6032661315284911584365e31592cf7972ee'
const codecBoundaries = '2e8ccfbd67941e31ebe1321209f4ef3adbf84a8a7b2303683a731508a2d8fcf2'
const codecRed = '7d7d904bf936647939ad5cba3f110347fbe41a9a1e23cc63f4562e4abd97a2c7'
const codecGreen = '37265a5af14aa763675d17a79496ef7dff7bd3d2a2c65089776d19953b3b6ff5'
const workerHashes = [
  '69a3d11f36eaefe24c35dcd0a37653736225a1acffacf6bd3f61c2a18d3a11ab',
  '879022b2217336f7127617b4636448f6914e79aaadfc533aaf8697f2a03040b8',
  '879022b2217336f7127617b4636448f6914e79aaadfc533aaf8697f2a03040b8',
  '84ac9462848ea725e760bd18b731bba9f72e3a88f36b1a2ff5d1682ae9d655e1',
  '84ac9462848ea725e760bd18b731bba9f72e3a88f36b1a2ff5d1682ae9d655e1',
  '450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a',
]
const baseSources = ['saved-menu-comparison-worker.mjs', 'saved-menu-worker-progress.mjs', 'saved-menu-comparison-assessment.mjs', 'saved-menu-comparison-worker.test.mjs', 'saved-menu-comparison-checkpoints.mjs', 'saved-menu-comparison-dispatch.mjs', 'saved-menu-snapshot-progress.mjs', 'saved-menu-snapshot-custody-prepare.mjs']
const roots = [
  { label: 'cycle-01-red', sourceHead: 'cf4fe3d8d1415ae799ee4997ddc93283288b0bea', tests: 1, pass: 0, fail: 1, codec: codecRed, worker: workerHashes[0], sources: [...baseSources, 'freeze-saved-menu-comparison-worker-proof.mjs'], selectors: ['saved-menu-comparison-worker.test.mjs'] },
  { label: 'cycle-01-green', sourceHead: 'cf4fe3d8d1415ae799ee4997ddc93283288b0bea', tests: 1, pass: 1, fail: 0, codec: codecRed, worker: workerHashes[1], sources: [...baseSources, 'freeze-saved-menu-comparison-worker-proof.mjs'], selectors: ['saved-menu-comparison-worker.test.mjs'] },
  { label: 'cycle-02-red', sourceHead: '5734107bb9915377b949d2e9eb6c3ddba84cc8eb', tests: 27, pass: 21, fail: 6, codec: codecRed, worker: workerHashes[2], sources: [...baseSources, 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs', 'freeze-saved-menu-comparison-worker-boundaries-proof.mjs'], selectors: ['saved-menu-comparison-worker.test.mjs', 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs'] },
  { label: 'cycle-02-green', sourceHead: '5734107bb9915377b949d2e9eb6c3ddba84cc8eb', tests: 27, pass: 27, fail: 0, codec: codecGreen, worker: workerHashes[3], sources: [...baseSources, 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs', 'freeze-saved-menu-comparison-worker-boundaries-proof.mjs'], selectors: ['saved-menu-comparison-worker.test.mjs', 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs'] },
  { label: 'cycle-03-red', sourceHead: '5734107bb9915377b949d2e9eb6c3ddba84cc8eb', tests: 29, pass: 28, fail: 1, codec: codecGreen, worker: workerHashes[4], sources: [...baseSources, 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-worker-bound-functions.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs', 'freeze-saved-menu-comparison-worker-bound-functions-proof.mjs'], selectors: ['saved-menu-comparison-worker.test.mjs', 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-worker-bound-functions.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs'] },
  { label: 'cycle-03-green', sourceHead: '5734107bb9915377b949d2e9eb6c3ddba84cc8eb', tests: 29, pass: 29, fail: 0, codec: codecGreen, worker: workerHashes[5], sources: [...baseSources, 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-worker-bound-functions.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs', 'freeze-saved-menu-comparison-worker-bound-functions-proof.mjs'], selectors: ['saved-menu-comparison-worker.test.mjs', 'saved-menu-comparison-worker-boundaries.test.mjs', 'saved-menu-comparison-worker-bound-functions.test.mjs', 'saved-menu-comparison-checkpoints.test.mjs', 'saved-menu-comparison-checkpoints-boundaries.test.mjs'] },
]
const sourcePins = root => ({
  'saved-menu-comparison-worker.mjs': root.worker,
  'saved-menu-worker-progress.mjs': '0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5',
  'saved-menu-comparison-assessment.mjs': 'd3cab0b7ed13af4ecfd43f17f1ebf32b5e330311d9610ee62f2a86d1d21fe57f',
  'saved-menu-comparison-worker.test.mjs': primary,
  'saved-menu-comparison-checkpoints.mjs': root.codec,
  'saved-menu-comparison-dispatch.mjs': 'af2fe5f0f9320bfdd65acc7a1a3ee38aadcd9bfa19dc5a4710e416802debbcbd',
  'saved-menu-snapshot-progress.mjs': '8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e',
  'saved-menu-snapshot-custody-prepare.mjs': 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b',
  ...(root.selectors.length >= 4 ? { 'saved-menu-comparison-worker-boundaries.test.mjs': workerBoundaries, 'saved-menu-comparison-checkpoints.test.mjs': codecPrimary, 'saved-menu-comparison-checkpoints-boundaries.test.mjs': codecBoundaries } : {}),
  ...(root.selectors.length === 5 ? { 'saved-menu-comparison-worker-bound-functions.test.mjs': workerBoundFunctions } : {}),
  [root.selectors.length === 5 ? 'freeze-saved-menu-comparison-worker-bound-functions-proof.mjs' : root.selectors.length === 4 ? 'freeze-saved-menu-comparison-worker-boundaries-proof.mjs' : 'freeze-saved-menu-comparison-worker-proof.mjs']:
    root.selectors.length === 5 ? '0e985ae2110327c59007fbd442078983c93a61028cc8aae1b323b06bd15230dd' : root.selectors.length === 4 ? '624f971d576cb6e26b1ff84c2666f7c8eb9970672991f76ee57e914ae3d3ffdb' : '95d0b0467f4111f92f3cab85ce88a0fef662caa2796d39f8f7b259576f1216c2',
})
const definitions = roots.map(row => ({ ...row, name: 'saved-menu-comparison-worker-' + row.label + '.noindex', sources: row.sources.sort(), sourcePins: sourcePins(row) }))
const top = ['report.md', 'review.md', 'contract-review.md', 'operations.json', 'verify-evidence.mjs', 'evidence.json', 'SHA256SUMS']
const apiNames = ['freeze-exec-result.json', 'external-preflight-exec-result.json', 'exec-result.json']
const identityFields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const identity = stat => Object.fromEntries(identityFields.map(key => [key, String(stat[key])]))
const exact = (value, keys) => {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value))
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort())
}
function savedIdentity(value) {
  exact(value, identityFields)
  for (const field of identityFields) { assert.equal(typeof value[field], 'string'); assert.match(value[field], /^(?:0|[1-9][0-9]{0,29})$/u) }
}
function directory(path) {
  assert.equal(realpathSync(path), path)
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, BigInt(process.getuid())); assert.equal(stat.mode & 0o022n, 0n)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const pins = new Map([[root, directory(root)]])
pins.set(join(root, 'proof'), directory(join(root, 'proof')))
const allowed = new Set(top)
for (const definition of definitions) {
  definition.files = [...definition.sources, 'frozen.json', 'SHA256SUMS', ...apiNames].sort()
  const path = join(root, 'proof', definition.name)
  pins.set(path, directory(path))
  for (const name of definition.files) allowed.add('proof/' + definition.name + '/' + name)
}
assert.equal(allowed.size, 105)
function guardDirectories() { for (const [path, pin] of pins) assert.deepEqual(directory(path), pin) }
function membership() {
  guardDirectories()
  assert.deepEqual(readdirSync(root).sort(), [...top, 'proof'].sort())
  assert.deepEqual(readdirSync(join(root, 'proof')).sort(), definitions.map(row => row.name).sort())
  for (const definition of definitions) assert.deepEqual(readdirSync(join(root, 'proof', definition.name)).sort(), definition.files)
}
membership()
const cache = new Map()
let totalBytes = 0
function read(relative) {
  assert.ok(allowed.has(relative), 'Only fixed archive members may be opened')
  if (cache.has(relative)) return cache.get(relative)
  guardDirectories()
  const path = join(root, relative), before = lstatSync(path, { bigint: true })
  assert.equal(realpathSync(path), path)
  assert.ok(before.isFile() && !before.isSymbolicLink())
  assert.equal(before.uid, BigInt(process.getuid())); assert.equal(before.mode & 0o022n, 0n)
  assert.ok(before.size >= 0n && before.size <= 65536n)
  totalBytes += Number(before.size); assert.ok(totalBytes <= 4 * 1024 * 1024)
  const expected = identity(before), fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  let content
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), expected)
    const buffer = Buffer.alloc(Number(before.size) + 1)
    let offset = 0
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, null)
      if (count === 0) break
      offset += count
    }
    assert.equal(offset, Number(before.size)); content = buffer.subarray(0, offset)
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), expected)
    assert.deepEqual(identity(lstatSync(path, { bigint: true })), expected)
    assert.equal(realpathSync(path), path); guardDirectories()
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Archive read and close failed', { cause: errors[0] })
  const selected = { content, bytes: content.length, sha256: sha(content), identity: expected }
  cache.set(relative, selected); return selected
}
const json = relative => JSON.parse(read(relative).content.toString('utf8'))
const evidence = json('evidence.json')
exact(evidence, ['schemaVersion', 'kind', 'sourceHead', 'productSourceCommit', 'ledgerSha256', 'artifacts', 'fullGoalComplete'])
assert.equal(evidence.schemaVersion, 1); assert.equal(evidence.kind, 'saved-menu-comparison-worker-evidence')
assert.equal(evidence.sourceHead, '5734107bb9915377b949d2e9eb6c3ddba84cc8eb'); assert.equal(evidence.productSourceCommit, product)
assert.equal(evidence.ledgerSha256, ledger); assert.equal(evidence.fullGoalComplete, false)
assert.ok(Array.isArray(evidence.artifacts)); assert.equal(evidence.artifacts.length, 103)
const artifacts = new Map()
for (const entry of evidence.artifacts) {
  exact(entry, ['path', 'bytes', 'sha256', 'sourceIdentity'])
  assert.ok(allowed.has(entry.path) && !['evidence.json', 'SHA256SUMS'].includes(entry.path) && !artifacts.has(entry.path))
  assert.ok(Number.isSafeInteger(entry.bytes) && entry.bytes >= 0 && entry.bytes <= 65536)
  assert.equal(typeof entry.sha256, 'string'); assert.match(entry.sha256, /^[a-f0-9]{64}$/u)
  savedIdentity(entry.sourceIdentity)
  const file = read(entry.path)
  assert.equal(file.bytes, entry.bytes); assert.equal(file.sha256, entry.sha256)
  artifacts.set(entry.path, entry)
}
assert.deepEqual([...artifacts.keys()], [...allowed].filter(name => !['evidence.json', 'SHA256SUMS'].includes(name)).sort())
function checksums(relative, names, prefix = '') {
  const expected = [...names].sort().map(name => read(prefix + name).sha256 + '  ' + name).join('\n') + '\n'
  assert.equal(read(relative).content.toString('utf8'), expected)
}
checksums('SHA256SUMS', [...artifacts.keys(), 'evidence.json'])
let tests = 0, passed = 0, failed = 0
for (let index = 0; index < definitions.length; index++) {
  const definition = definitions[index], prefix = 'proof/' + definition.name + '/'
  const frozen = json(prefix + 'frozen.json')
  assert.equal(frozen.sourceHead, definition.sourceHead); assert.equal(frozen.productSourceCommit, product); assert.equal(frozen.ledger.sha256, ledger)
  assert.equal(frozen.fullGoalComplete, false); assert.equal(frozen.executionStateAtFreeze, 'Not yet invoked')
  for (const key of ['workerProcessCreated', 'fixtureCreated', 'actualNativeAddonLoaded', 'hostResourcesRead', 'benchmarkClockRead', 'performanceMeasured', 'requirementAuditComplete']) assert.equal(frozen[key], false)
  assert.equal(frozen.runtime.sha256, runtime)
  assert.equal(typeof frozen.proofRoot.path, 'string'); assert.equal(basename(frozen.proofRoot.path), definition.name)
  assert.ok(Array.isArray(frozen.sources)); assert.equal(frozen.sources.length, definition.sources.length)
  assert.deepEqual(frozen.sources.map(row => row.name).sort(), definition.sources)
  for (const source of frozen.sources) {
    exact(source, ['name', 'originalPath', 'bytes', 'sha256', 'originalIdentity', 'copyIdentity'])
    assert.ok(definition.sources.includes(source.name)); savedIdentity(source.originalIdentity); savedIdentity(source.copyIdentity)
    const entry = artifacts.get(prefix + source.name)
    assert.equal(entry.sha256, source.sha256); assert.equal(entry.bytes, source.bytes)
    assert.deepEqual(entry.sourceIdentity, source.copyIdentity)
  }
  const sourceSha = name => frozen.sources.find(row => row.name === name).sha256
  for (const [name, expectedSha] of Object.entries(definition.sourcePins)) assert.equal(sourceSha(name), expectedSha)
  assert.equal(frozen.invocation.executable, frozen.runtime.path)
  const selectors = definition.selectors
  // Saved paths are compared as text; they are never opened.
  assert.deepEqual(frozen.invocation.args, ['--test', '--test-concurrency=4', ...selectors.map(name => join(frozen.proofRoot.path, name))])
  const returns = apiNames.map(name => json(prefix + name))
  for (const value of returns) {
    assert.ok(value && typeof value === 'object' && !Array.isArray(value))
    assert.equal(Object.hasOwn(value, 'session_id'), false); assert.ok(Number.isSafeInteger(value.exit_code))
    assert.equal(typeof value.chunk_id, 'string'); assert.ok(value.chunk_id.length > 0 && value.chunk_id.length <= 128)
    assert.equal(typeof value.output, 'string')
    assert.equal(/Warning:|unhandledRejection|asynchronous activity/iu.test(value.output), false)
  }
  const [freeze, external, execution] = returns
  assert.equal(freeze.exit_code, 0); assert.equal(external.exit_code, 0)
  const freezeOutput = JSON.parse(freeze.output)
  assert.equal(freezeOutput.root, frozen.proofRoot.path); assert.equal(freezeOutput.sourceFiles, frozen.sources.length)
  assert.equal(freezeOutput.frozenBytes, read(prefix + 'frozen.json').bytes)
  assert.equal(freezeOutput.frozenSha256, read(prefix + 'frozen.json').sha256); assert.equal(freezeOutput.testsInvoked, false)
  const internalNames = [...definition.sources, 'frozen.json'].sort()
  assert.equal(external.output, internalNames.map(name => name + ': OK').join('\n') + '\n')
  checksums(prefix + 'SHA256SUMS', internalNames, prefix)
  assert.equal(execution.exit_code, definition.fail ? 1 : 0)
  for (const [key, value] of Object.entries({ tests: definition.tests, pass: definition.pass, fail: definition.fail, cancelled: 0, skipped: 0, todo: 0 })) {
    assert.match(execution.output, new RegExp('^ℹ ' + key + ' ' + value + '$', 'mu'))
  }
  if (index === 0) assert.match(execution.output, /Missing expected rejection/u)
  if (index === 2) assert.match(execution.output, /safe null-prototype inputs and reordered row fields produce canonical copied metadata/u)
  if (index === 4) assert.match(execution.output, /Missing expected rejection \(TypeError\)/u)
  tests += definition.tests; passed += definition.pass; failed += definition.fail
}
assert.equal(artifacts.get('review.md').sha256, 'c6c42442733a7f482355a5db83874a71d3929c633a0b2ef564087cc66c2f4213')
assert.equal(artifacts.get('contract-review.md').sha256, 'aba9e39e292b47e844083d03e0ec0601f538a3a0984cd594e37802170b94ed9a')
assert.equal(tests, 114); assert.equal(passed, 106); assert.equal(failed, 8)
for (const [relative, file] of cache) assert.deepEqual(identity(lstatSync(join(root, relative), { bigint: true })), file.identity)
membership()
process.stdout.write(JSON.stringify({ archiveFilesVerified: 105, proofFilesVerified: 98, originalApiReturnsRead: 18, testExecutions: 6,
  tests, passed, failed, genuineBehaviourRedCount: 3, fixtureSetupFailureCount: 0, producerCodeEvaluated: false,
  originAuthenticationEstablished: false, currentSourceCustodyEstablished: false, cleanupAuthorityEstablished: false,
  performanceMeasured: false, fullGoalComplete: false }) + '\n')
