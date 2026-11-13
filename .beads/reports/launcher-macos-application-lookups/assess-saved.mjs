// Saved-data assessment only. No application/helper/query is invoked.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
const stage = import.meta.dirname
const source = '/Users/taowang/Documents/Codex/2026-10-31/read/work/applications-readonly-proof.noindex-zdxHT5'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const fields = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeMs', 'ctimeMs', 'nlink']
const identity = stat => Object.fromEntries(fields.map(key => [key, stat[key]]))
const custody = []
function read(path, sha256, limit = 1024 * 1024) {
  const physical = fs.realpathSync(path), before = fs.lstatSync(physical)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.size <= limit)
  const fd = fs.openSync(physical, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  let bytes
  try {
    assert.deepEqual(identity(fs.fstatSync(fd)), identity(before))
    const buffer = Buffer.alloc(65536), chunks = []
    let total = 0
    for (;;) {
      const count = fs.readSync(fd, buffer, 0, Math.min(buffer.length, limit + 1 - total), null)
      if (!count) break
      total += count
      assert.ok(total <= limit)
      chunks.push(Buffer.from(buffer.subarray(0, count)))
    }
    bytes = Buffer.concat(chunks)
    assert.equal(bytes.length, before.size)
    assert.deepEqual(identity(fs.fstatSync(fd)), identity(before))
  } finally { fs.closeSync(fd) }
  assert.deepEqual(identity(fs.lstatSync(physical)), identity(before))
  if (sha256) assert.equal(hash(bytes), sha256)
  custody.push({ path, physical, identity: identity(before), bytes: bytes.length, sha256: hash(bytes) })
  return bytes
}
const pins = {
  'raw-helper-results.json': '752e2bab54b95781b381644680bbd3ce4979484b1979e84f8ade0d01efb2aca6',
  'raw-launchservices-results.json': 'd8f105bdf47c7bd0c47e229d3da56d98e187e272c802e4fc0b33dd8512f96f2e',
  'run-result.json': '463d9e72b88c209a764b487c0ab24ba4fc571ca8f973cf67a8231535969d5be0',
  'query-outer-result.json': 'beeefe326dbd8f370141535406c72dd5eeea22ff8072e1570b9f2bd403ad2912',
  'private-file-suitable-extra.json': '42cf078461b4df4d6d383428851a3e327f1edd11404270abb210db37903c1fc1',
}
const records = Object.fromEntries(Object.entries(pins).map(([name, sha]) => [name, JSON.parse(read(join(source, name), sha))]))
const helper = records['raw-helper-results.json'], oracle = records['raw-launchservices-results.json']
const original = records['run-result.json'], outer = records['query-outer-result.json']
const extra = records['private-file-suitable-extra.json']
assert.equal(original.executionFinished, true)
assert.equal(original.helperCloseCompleted, true)
assert.equal(original.fixtureRootRemoved, true)
assert.equal(original.finalInputRecheck.passed, true)
assert.deepEqual(original.oracleRetirement, { retired: true, status: { code: 0, signal: null } })
assert.deepEqual(original.queries, ['fileSuitable', 'urlSuitable', 'fileDefault', 'urlDefault'].map(key => ({ key, status: 'inconclusive' })))
assert.deepEqual(outer.status, { code: 0, signal: null })
assert.equal(outer.ownedGroupRetired, true)
assert.equal(outer.securityAgentAppeared, false)
assert.deepEqual(outer.errors, [])
assert.deepEqual(oracle.process, { code: 0, signal: null })
assert.equal(oracle.stderrBytes, 0)
assert.equal(original.helperRequestCount, 4)
assert.deepEqual(helper.requests.map(row => row.key), ['fileSuitable', 'urlSuitable', 'fileDefault', 'urlDefault'])
assert.deepEqual(helper.fixture, oracle.fixture)
const byKey = Object.fromEntries(helper.requests.map(row => [row.key, row]))
for (const key of ['fileSuitable', 'fileDefault']) assert.equal(byKey[key].request.path, helper.fixture.path)
for (const key of ['urlSuitable', 'urlDefault']) assert.equal(byKey[key].request.url, 'https://example.com/')
function present(value) {
  assert.ok(value === true || value === false || value === 0 || value === 1, 'Only exact captured boolean encodings are accepted')
  return value === true || value === 1
}
const canonical = path => { assert.equal(typeof path, 'string'); return fs.realpathSync(path) }
const set = paths => [...new Set(paths.map(canonical))].sort()
const difference = (left, right) => left.filter(path => !right.includes(path))
const fileHelper = set(byKey.fileSuitable.value.map(row => row.path)), fileOracle = set(oracle.file.suitable.paths)
const webHelper = set(byKey.urlSuitable.value.map(row => row.path)), webOracle = set(oracle.web.suitable.paths)
for (const value of [oracle.file.suitable, oracle.file.default, oracle.web.suitable, oracle.web.default]) assert.equal(present(value.present), true)
assert.equal(oracle.file.suitable.count, oracle.file.suitable.paths.length)
assert.equal(oracle.web.suitable.count, oracle.web.suitable.paths.length)
assert.deepEqual(webHelper, webOracle)
assert.equal(webHelper.length, 10)
for (const [key, row] of [['fileDefault', oracle.file.default], ['urlDefault', oracle.web.default]]) {
  assert.equal(row.errorCode, null)
  assert.equal(canonical(byKey[key].value.path), canonical(row.path))
}
assert.equal(fileHelper.length, 20)
assert.equal(fileOracle.length, 21)
assert.deepEqual(difference(fileHelper, fileOracle), [])
assert.deepEqual(difference(fileOracle, fileHelper), [canonical(extra.path)])
const infoPath = join(extra.path, 'Contents', 'Info.plist'), infoBytes = read(infoPath)
const info = JSON.parse(execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', infoPath], { encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024, env: { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } }))
assert.deepEqual(info, extra.info, 'Current source Info.plist must exactly match the saved metadata')
assert.equal(info.CFBundleIdentifier, extra.bundleIdentifier)
const docs = info.CFBundleDocumentTypes
assert.ok(Array.isArray(docs))
const matching = docs.filter(row => (row.CFBundleTypeExtensions ?? []).some(value => value === 'txt' || value === '*'))
assert.equal(matching.length, 1)
assert.equal(matching[0].CFBundleTypeRole, 'None')
assert.deepEqual(matching[0].CFBundleTypeExtensions, ['txt'])
assert.deepEqual(info.UTImportedTypeDeclarations ?? [], [])
const broadText = new Set(['public.plain-text', 'public.text', 'public.data', 'public.content', 'public.item'])
assert.equal(docs.some(row => ['Viewer', 'Editor', 'Shell'].includes(row.CFBundleTypeRole) && (row.LSItemContentTypes ?? []).some(type => broadText.has(type))), false)
const recipe = JSON.parse(read(join(source, 'lookup-recipe-bound-v3.json'), '46c911703ac235a73e877c9e7a9fb50d9296d49284cf057d3a95ccbcb774bdca'))
const sdk = recipe.sdk.realpath
const lsPath = join(sdk, 'System/Library/Frameworks/CoreServices.framework/Versions/A/Frameworks/LaunchServices.framework/Versions/A/Headers/LSConstants.h')
const workspacePath = join(sdk, 'System/Library/Frameworks/AppKit.framework/Versions/C/Headers/NSWorkspace.h')
const ls = read(lsPath).toString('utf8'), workspace = read(workspacePath).toString('utf8')
assert.match(ls, /kLSRolesNone\s*=\s*0x00000001/u)
assert.match(ls, /kLSRolesAll\s*=\s*\(UInt32\)0xFFFFFFFF/iu)
assert.match(workspace, /URLsForApplicationsToOpenURL:/u)
const fronts = [helper.frontmostBefore.path, oracle.frontmostBefore.path, oracle.frontmostAfter.path, helper.frontmostAfter.path].map(canonical)
assert.equal(new Set(fronts).size, 1)
assert.deepEqual(original.frontmostComparison, { status: 'matched' })
const qualified = fileOracle.filter(path => path !== canonical(extra.path))
assert.deepEqual(qualified, fileHelper)
const acceptedCustody = custody.slice()
for (const pin of acceptedCustody) read(pin.physical, pin.sha256, Math.max(pin.bytes, 1))
// Identity-bearing raw records and metadata stay in the private custody file.
const originalPins = Object.entries(pins).map(([name, sha256]) => ({ name, sha256 }))
const assessment = {
  schema: 'saved-application-lookups-offline-assessment/v1',
  issue: 'tockteam-qwzg.8.9.34',
  originalDirectComparisonFlags: original.queries,
  originalFlagsPreserved: true,
  numericBooleanDecoding: 'Only exact true/false/0/1 from the saved oracle records',
  savedDataExactMatches: ['urlSuitable', 'fileDefault', 'urlDefault'],
  urlSuitable: { helperUnique: 10, oracleUnique: 10, savedCanonicalSetsEqual: true },
  fileSuitable: { helperUnique: 20, oracleUnique: 21, helperOnly: 0, oracleOnly: 1, directSavedSetsEqual: false,
    candidateSpecificOfflineReconciliation: { status: 'role-qualified', helperUnique: 20, qualifiedOracleUnique: 20, canonicalSetsEqual: true, explanation: 'The sole extra candidate declares None for the text extension; the SDK says that role makes no support claim. Only that candidate is excluded for this saved fixture.', universalRoleFilterProven: false, overlappingCandidateMetadataAudited: false } },
  frontmost: { originalStatus: 'matched', fourSavedCanonicalPathsAgree: true, identityPublished: false },
  rawPins: originalPins,
  sourceMetadata: { bytes: infoBytes.length, sha256: hash(infoBytes), savedMetadataExactlyMatchesSourcePlist: true },
  sdkHeaders: acceptedCustody.filter(row => row.path === lsPath || row.path === workspacePath).map(row => ({ name: row.path.endsWith('LSConstants.h') ? 'LSConstants.h' : 'NSWorkspace.h', bytes: row.bytes, sha256: row.sha256 })),
  originalQueryCleanupAccepted: true,
  nativeQueryReplayed: false,
  applicationOpened: false,
  directApiFlagsCorrected: false,
  freshFullDesktopBundleHash: false,
  wholeGoalComplete: false,
}
fs.writeFileSync(join(stage, 'private-custody.json'), JSON.stringify({ custody: acceptedCustody, fileHelper, fileOracle, webHelper, webOracle, fronts, extra }, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
fs.writeFileSync(join(stage, 'assessment.json'), JSON.stringify(assessment, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ assessment: join(stage, 'assessment.json'), exactSavedDataMatches: 3, candidateSpecificRoleQualified: true, originalFlagsUnchanged: true }))
