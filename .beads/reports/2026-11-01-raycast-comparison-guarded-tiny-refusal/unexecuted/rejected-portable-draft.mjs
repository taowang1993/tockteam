import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'

assert.equal(process.argv.length, 4)
const [currentRoot, priorRoot] = process.argv.slice(2)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
function context(root) {
  assert.ok(isAbsolute(root) && resolve(root) === root && realpathSync(root) === root)
  function directory(path) {
    const stat = lstatSync(path, { bigint: true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
    assert.equal(realpathSync(path), path)
    return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
  }
  const pin = directory(root), guard = () => assert.deepEqual(directory(root), pin)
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
  function members(path = root, prefix = '') {
    const original = directory(path), result = []
    for (const name of readdirSync(path).sort()) {
      const target = join(path, name), stat = lstatSync(target); assert.ok(!stat.isSymbolicLink())
      if (stat.isDirectory()) result.push(...members(target, prefix + name + '/'))
      else { assert.ok(stat.isFile()); result.push(prefix + name) }
    }
    assert.deepEqual(directory(path), original); return result
  }
  return { root, read, members, guard }
}
function verifyPrior(priorRoot) {
  const fs = context(priorRoot), read = fs.read
  const metadata = read('evidence.json'), evidence = JSON.parse(metadata.content)
  assert.equal(evidence.schemaVersion, 1); assert.equal(evidence.purpose, 'guarded-tiny-public-harness-evidence')
  assert.equal(evidence.sourceHead, '2d219e0b4c430e090e691ac3217188139ec31df3')
  for (const key of ['fullGoalComplete', 'performanceMeasured', 'actualHostResourcesRead', 'nativeAddonLoaded', 'portableHashesConferOriginOrCleanupAuthority']) assert.equal(evidence[key], false)
  const rows = evidence.artifacts, names = rows.map(row => row.name), byName = new Map()
  assert.ok(Array.isArray(rows) && rows.length > 196 && rows.length <= 384); assert.equal(new Set(names).size, names.length)
  for (const row of rows) { const file = read(row.name); assert.equal(file.bytes, row.bytes); assert.equal(file.sha256, row.sha256); byName.set(row.name, file) }
  assert.deepEqual(fs.members().sort(), [...names, 'evidence.json', 'SHA256SUMS'].sort())
  assert.equal(read('SHA256SUMS').content.toString(), [...rows, { name: 'evidence.json', sha256: metadata.sha256 }].map(row => row.sha256 + '  ' + row.name).join('\n') + '\n')
  const json = name => JSON.parse(byName.get(name).content), terminal = (result, exit) => { assert.equal(result.exit_code, exit); assert.equal(Object.hasOwn(result, 'session_id'), false) }
  const pure = json('pure-history.json'), tool = json('pure-audit-return.json'); terminal(tool, 0)
  const audit = JSON.parse(tool.output); assert.equal(pure.runs.length, 6); assert.equal(audit.proofLeaves, 94); assert.equal(audit.originalApiReturns, 24)
  assert.equal(audit.tests, 29); assert.equal(audit.pass, 27); assert.equal(audit.fail, 2); assert.equal(audit.finalTests, 17); assert.equal(audit.finalPass, 17)
  const ipc = json('ipc-runs.json'); assert.equal(ipc.length, 2)
  for (const run of ipc) {
    const p = 'proof/' + run.kind + '/', frozen = JSON.parse(byName.get(p + 'frozen.json').content)
    assert.equal(frozen.sources.length, 44); assert.equal(frozen.selectedMode, run.mode)
    for (const source of frozen.sources) { const f = byName.get(p + source.name); assert.ok(f); assert.equal(f.bytes, source.bytes); assert.equal(f.sha256, source.sha256) }
  }
  for (const [key, value] of Object.entries({ proofLeaves: 196, originalApiReturns: 32, finalPureTests: 17, finalPurePass: 17, publicIpcTests: 2, publicIpcPass: 1, publicIpcFail: 1, verificationAssertionFailures: 1, controlledBehaviorFailures: 2, finiteTaskAcceptanceMet: false, correctedRefusalExecuted: false, caseBoundaryDurabilityOnly: true, syntheticResourceEvidenceIsSummary: true })) assert.equal(evidence[key], value)
  fs.guard()
  return { evidence, evidenceSha256: metadata.sha256, reportSha256: hash(read('SHA256SUMS').content) }
}
function verifyCurrent(root, prior) {
  const fs = context(root), read = fs.read, metadata = read('evidence.json'), evidence = JSON.parse(metadata.content), rows = evidence.artifacts
  assert.equal(evidence.schemaVersion, 1); assert.equal(evidence.purpose, 'guarded-tiny-refusal-completion-evidence')
  assert.equal(evidence.sourceHead, '266defd03aca720df332ff4ff51da6ec78fd4a70')
  assert.ok(Array.isArray(rows) && rows.length > 56 && rows.length <= 128)
  const names = rows.map(row => row.name), byName = new Map(); assert.equal(new Set(names).size, names.length)
  for (const row of rows) { const file = read(row.name); assert.equal(file.bytes, row.bytes); assert.equal(file.sha256, row.sha256); byName.set(row.name, file) }
  assert.deepEqual(fs.members().sort(), [...names, 'evidence.json', 'SHA256SUMS'].sort())
  assert.equal(read('SHA256SUMS').content.toString(), [...rows, { name: 'evidence.json', sha256: metadata.sha256 }].map(row => row.sha256 + '  ' + row.name).join('\n') + '\n')
  const json = name => JSON.parse(byName.get(name).content), prefix = 'proof/corrected-refusal/'
  const group = rows.filter(row => row.name.startsWith(prefix)); assert.equal(group.length, 56)
  const frozen = json(prefix + 'frozen.json'); assert.equal(frozen.sources.length, 49); assert.equal(frozen.sourceHead, evidence.sourceHead)
  for (const source of frozen.sources) { const f = byName.get(prefix + source.name); assert.ok(f); assert.equal(f.bytes, source.bytes); assert.equal(f.sha256, source.sha256) }
  const expectedRaw = ['freeze-exec-result.json', 'external-preflight-exec-result.json', 'exec-result.json', 'source-postflight-exec-result.json']
  const raw = Object.fromEntries(expectedRaw.map(name => [name, json(prefix + name)]))
  assert.equal(raw['freeze-exec-result.json'].exit_code, 0); assert.equal(raw['exec-result.json'].exit_code, 0)
  assert.match(raw['exec-result.json'].output, /^ℹ tests 1$/mu); assert.match(raw['exec-result.json'].output, /^ℹ pass 1$/mu); assert.match(raw['exec-result.json'].output, /^ℹ fail 0$/mu)
  assert.equal(raw['source-postflight-exec-result.json'].exit_code, 0)
  for (const [key, value] of Object.entries({ newProofLeaves: 56, combinedProofLeaves: 252, pureSerializedObjectJoins: 24, ipcRawFileJoins: 12, originalApiReturns: 36, finalPurePass: 17, acceptedPublicCases: 2, historicalPublicAssertionFailures: 1, correctedRefusalPassed: true, caseBoundaryDurabilityOnly: true, syntheticResourceEvidenceIsSummary: true, actualHostResourcesRead: false, nativeAddonLoaded: false, performanceMeasured: false, fullGoalComplete: false })) assert.equal(evidence[key], value)
  assert.equal(prior.evidenceSha256, '615d30208687f825220422ec0d1fbb87d92d76f2992661207bbceeaea3a27f9b')
  fs.guard()
  return { files: rows.length + 2, artifacts: rows.length, proofLeaves: 252, originalApiReturns: 36, pureSerializedObjectJoins: 24, ipcRawFileJoins: 12, purePass: 17, acceptedPublicCases: 2, historicalPublicAssertionFailures: 1, correctedRefusalPassed: true, savedDataOnly: true, producerRerun: false, applicationModulesEvaluated: false, originOrCleanupAuthorityEstablished: false, fullGoalComplete: false }
}
const prior = verifyPrior(priorRoot), result = verifyCurrent(currentRoot, prior)
console.log(JSON.stringify(result))
