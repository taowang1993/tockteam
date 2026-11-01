import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'

assert.equal(process.argv.length, 3)
const root = process.argv[2]
assert.ok(isAbsolute(root) && resolve(root) === root && realpathSync(root) === root)
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function directory(path) {
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  assert.equal(realpathSync(path), path)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const rootPin = directory(root)
const guard = () => assert.deepEqual(directory(root), rootPin)
function read(name) {
  assert.ok(typeof name === 'string' && name.split('/').every(part => /^[A-Za-z0-9_.-]+$/u.test(part) && part !== '.' && part !== '..'))
  guard()
  const path = join(root, name), parents = []
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    parents.push([parent, directory(parent)])
    if (parent === root) break
    assert.ok(parent.startsWith(root + '/'))
  }
  const before = lstatSync(path, { bigint: true }), identity = full(before)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0 && before.size <= 65536n)
  assert.equal(realpathSync(path), path)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK), errors = []
  let bytes
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(Number(before.size) + 1); let total = 0
    while (total < buffer.length) { const count = readSync(fd, buffer, total, buffer.length - total, null); if (!count) break; total += count }
    assert.equal(total, Number(before.size)); bytes = buffer.subarray(0, total)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(path, { bigint: true })), identity)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Saved file verification failed')
  for (const [parent, original] of parents) assert.deepEqual(directory(parent), original)
  guard()
  return { name, bytes: bytes.length, sha256: hash(bytes), content: bytes }
}
const metadata = read('evidence.json'), evidence = JSON.parse(metadata.content)
assert.equal(evidence.schemaVersion, 1); assert.equal(evidence.purpose, 'guarded-comparison-pure-evidence')
assert.equal(evidence.sourceHead, '3e580d6a8f11fc86a9a1c3ead427ece9eaba312f')
assert.equal(evidence.fullGoalComplete, false); assert.equal(evidence.performanceMeasured, false)
assert.equal(evidence.actualHostResourcesRead, false); assert.equal(evidence.nativeAddonLoaded, false)
const rows = evidence.artifacts
assert.ok(Array.isArray(rows) && rows.length > 47 && rows.length <= 128)
const names = rows.map(row => row.name)
assert.equal(new Set(names).size, names.length)
const byName = new Map()
for (const row of rows) {
  const actual = read(row.name)
  assert.equal(actual.bytes, row.bytes); assert.equal(actual.sha256, row.sha256)
  byName.set(row.name, actual)
}
function members(path, prefix = '') {
  const original = directory(path), result = []
  for (const name of readdirSync(path).sort()) {
    const selected = join(path, name), stat = lstatSync(selected)
    assert.ok(!stat.isSymbolicLink())
    if (stat.isDirectory()) result.push(...members(selected, prefix + name + '/'))
    else { assert.ok(stat.isFile()); result.push(prefix + name) }
  }
  assert.deepEqual(directory(path), original); return result
}
assert.deepEqual(members(root).sort(), [...names, 'evidence.json', 'SHA256SUMS'].sort())
const sums = read('SHA256SUMS').content.toString('utf8')
assert.equal(sums, [...rows, { name: 'evidence.json', bytes: metadata.bytes, sha256: metadata.sha256 }].map(row => row.sha256 + '  ' + row.name).join('\n') + '\n')
const inputs = JSON.parse(byName.get('native-returns.json').content)
const auditTool = JSON.parse(byName.get('audit-return.json').content)
assert.equal(auditTool.exit_code, 0); assert.equal(auditTool.session_id, undefined)
const audit = JSON.parse(auditTool.output)
assert.equal(audit.proofLeaves, 47); assert.equal(audit.originalApiJoins, 18)
assert.equal(audit.tests, 33); assert.equal(audit.pass, 31); assert.equal(audit.fail, 2)
assert.equal(audit.finalTests, 15); assert.equal(audit.finalPass, 15); assert.equal(audit.finalFail, 0)
assert.equal(inputs.runs.length, 6)
let proofCount = 0, joins = 0
for (const run of inputs.runs) {
  assert.equal(run.freeze.exit_code, 0); assert.equal(run.external.exit_code, 0); assert.equal(run.execution.exit_code, run.expected.exit)
  const original = JSON.parse(run.freeze.output), prefix = 'proof/' + run.kind + '/'
  const frozenFile = byName.get(prefix + 'frozen.json'); assert.ok(frozenFile)
  assert.equal(frozenFile.sha256, original.frozen.sha256)
  const frozen = JSON.parse(frozenFile.content)
  assert.equal(frozen.syntheticPortsOnly, true); assert.equal(frozen.fixtureCreated, false)
  const group = rows.filter(row => row.name.startsWith(prefix))
  assert.equal(group.length, original.leaves)
  for (const file of frozen.files) {
    const selected = byName.get(prefix + file.name); assert.ok(selected)
    assert.equal(selected.bytes, file.bytes); assert.equal(selected.sha256, file.sha256)
    const savedPin = audit.proofFilePins.find(row => row.path === original.root + '/' + file.name)
    assert.ok(savedPin); assert.equal(savedPin.sha256, file.sha256); assert.equal(savedPin.bytes, file.bytes)
  }
  const expected = frozen.files.map(file => file.sha256 + '  ' + file.name).concat(frozenFile.sha256 + '  frozen.json').join('\n') + '\n'
  assert.equal(byName.get(prefix + 'SHA256SUMS').content.toString('utf8'), expected)
  assert.equal(run.external.output, frozen.files.map(file => file.name + ': OK').concat('frozen.json: OK').join('\n') + '\n')
  for (const field of ['tests', 'pass', 'fail']) {
    const matched = run.execution.output.match(new RegExp('(?:^|\\n)ℹ ' + field + ' (\\d+)(?:\\n|$)', 'u'))
    assert.ok(matched); assert.equal(Number(matched[1]), run.expected[field])
  }
  proofCount += group.length; joins += 3
}
assert.equal(proofCount, 47); assert.equal(joins, 18)
assert.equal(byName.get('rejected-luna-test-draft.txt').sha256, inputs.unusedDraft.sha256)
guard()
console.log(JSON.stringify({ files: rows.length + 2, artifacts: rows.length, proofLeaves: proofCount, originalApiJoins: joins,
  finalTests: 15, finalPass: 15, controlledBehaviorFailures: 2, savedDataOnly: true, producerRerun: false,
  sourceModulesEvaluated: false, actualHostResourcesRead: false, nativeAddonLoaded: false,
  originOrCleanupAuthorityEstablished: false, fullGoalComplete: false }))
