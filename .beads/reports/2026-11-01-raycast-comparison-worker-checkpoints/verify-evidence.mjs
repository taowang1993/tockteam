import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
assert.equal(process.argv.length, 2)
assert.deepEqual(process.execArgv, [])
const head = 'cf4fe3d8d1415ae799ee4997ddc93283288b0bea'
const product = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const ledger = '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257'
const runtime = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const primary = '30fc71800fde45428d819fdca46c6032661315284911584365e31592cf7972ee'
const oldModule = 'cb420fbfa76dfc8948372a3218b6e1ff7575fafb02c02811bb61f5e6727a0665'
const minimal = '7a209fb8d274ee8f19d08fa3c6001be76d242d94f9f1858760773f83fbaeeb8f'
const strict = '7d7d904bf936647939ad5cba3f110347fbe41a9a1e23cc63f4562e4abd97a2c7'
const boundary = '2e8ccfbd67941e31ebe1321209f4ef3adbf84a8a7b2303683a731508a2d8fcf2'
const definitions = [
  ['cycle-01-red', oldModule, 'e223cef78d3a3a5bb32d0611595eae0d47af2184ba8c9d02b773c6d31258598a', 1, 0, 1],
  ['cycle-01-red-02', oldModule, primary, 1, 0, 1],
  ['cycle-01-green', minimal, primary, 1, 1, 0],
  ['cycle-02-red', minimal, primary, 15, 2, 13],
  ['cycle-02-green', strict, primary, 15, 15, 0],
].map(([label, moduleSha, primarySha, tests, pass, fail], index) => ({
  name: 'saved-menu-comparison-checkpoints-' + label + '.noindex', moduleSha, primarySha, tests, pass, fail, expanded: index >= 3,
}))
const common = ['saved-menu-comparison-assessment.mjs', 'saved-menu-comparison-checkpoints.mjs', 'saved-menu-comparison-checkpoints.test.mjs',
  'saved-menu-snapshot-custody-prepare.mjs', 'saved-menu-snapshot-progress.mjs', 'saved-menu-worker-progress.mjs']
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
  const sources = [...common, definition.expanded ? 'freeze-saved-menu-comparison-checkpoints-boundaries-proof.mjs' : 'freeze-saved-menu-comparison-checkpoints-proof.mjs',
    ...(definition.expanded ? ['saved-menu-comparison-checkpoints-boundaries.test.mjs'] : [])].sort()
  definition.sources = sources
  definition.files = [...sources, 'frozen.json', 'SHA256SUMS', ...apiNames].sort()
  const path = join(root, 'proof', definition.name)
  pins.set(path, directory(path))
  for (const name of definition.files) allowed.add('proof/' + definition.name + '/' + name)
}
assert.equal(allowed.size, 69)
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
assert.equal(evidence.schemaVersion, 1); assert.equal(evidence.kind, 'saved-menu-comparison-checkpoint-evidence')
assert.equal(evidence.sourceHead, head); assert.equal(evidence.productSourceCommit, product)
assert.equal(evidence.ledgerSha256, ledger); assert.equal(evidence.fullGoalComplete, false)
assert.ok(Array.isArray(evidence.artifacts)); assert.equal(evidence.artifacts.length, 67)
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
  assert.equal(frozen.sourceHead, head); assert.equal(frozen.productSourceCommit, product)
  assert.equal(frozen.fullGoalComplete, false); assert.equal(frozen.executionStateAtFreeze, 'Not yet invoked')
  for (const key of ['workerProcessCreated', 'fixtureCreated', 'actualNativeAddonLoaded', 'hostResourcesRead', 'benchmarkClockRead', 'performanceMeasured', 'requirementAuditComplete']) assert.equal(frozen[key], false)
  assert.equal(frozen.runtime.sha256, runtime)
  assert.equal(typeof frozen.proofRoot.path, 'string'); assert.equal(basename(frozen.proofRoot.path), definition.name)
  assert.ok(Array.isArray(frozen.sources)); assert.equal(frozen.sources.length, definition.expanded ? 8 : 7)
  assert.deepEqual(frozen.sources.map(row => row.name).sort(), definition.sources)
  for (const source of frozen.sources) {
    exact(source, ['name', 'originalPath', 'bytes', 'sha256', 'originalIdentity', 'copyIdentity'])
    assert.ok(definition.sources.includes(source.name)); savedIdentity(source.originalIdentity); savedIdentity(source.copyIdentity)
    const entry = artifacts.get(prefix + source.name)
    assert.equal(entry.sha256, source.sha256); assert.equal(entry.bytes, source.bytes)
    assert.deepEqual(entry.sourceIdentity, source.copyIdentity)
  }
  const sourceSha = name => frozen.sources.find(row => row.name === name).sha256
  assert.equal(sourceSha('saved-menu-comparison-checkpoints.mjs'), definition.moduleSha)
  assert.equal(sourceSha('saved-menu-comparison-checkpoints.test.mjs'), definition.primarySha)
  if (definition.expanded) assert.equal(sourceSha('saved-menu-comparison-checkpoints-boundaries.test.mjs'), boundary)
  assert.equal(frozen.invocation.executable, frozen.runtime.path)
  const selectors = ['saved-menu-comparison-checkpoints.test.mjs', ...(definition.expanded ? ['saved-menu-comparison-checkpoints-boundaries.test.mjs'] : [])]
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
  if (index === 0) { assert.match(execution.output, /TypeError: Invalid checkpoint fields/u); assert.doesNotMatch(execution.output, /Missing expected exception/u) }
  if (index === 1) assert.match(execution.output, /AssertionError \[ERR_ASSERTION\]: Missing expected exception \(TypeError\)/u)
  tests += definition.tests; passed += definition.pass; failed += definition.fail
}
assert.equal(artifacts.get('review.md').sha256, '8accd103ffa0229cb61a2a7d69a977ff8ef896a5f0a078f388e501b0d1468d7e')
assert.equal(artifacts.get('contract-review.md').sha256, '502fba51d6be9d6df132687783264b62bdbb9ddc673bc71a2b853a567e3f5845')
assert.equal(tests, 33); assert.equal(passed, 18); assert.equal(failed, 15)
for (const [relative, file] of cache) assert.deepEqual(identity(lstatSync(join(root, relative), { bigint: true })), file.identity)
membership()
process.stdout.write(JSON.stringify({ archiveFilesVerified: 69, proofFilesVerified: 62, originalApiReturnsRead: 15, testExecutions: 5,
  tests, passed, failed, genuineBehaviourRedCount: 2, fixtureSetupFailureCount: 1, producerCodeEvaluated: false,
  originAuthenticationEstablished: false, currentSourceCustodyEstablished: false, cleanupAuthorityEstablished: false,
  performanceMeasured: false, fullGoalComplete: false }) + '\n')
