import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 3); const inventorySha = process.argv[2]; assert.match(inventorySha, /^[a-f0-9]{64}$/u)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)

const inventoryFile = checkedFile(join(work, 'saved-menu-worker-progress-server-inventory-01.json'), 65536)
assert.equal(inventoryFile.sha256, inventorySha)
const inventory = JSON.parse(inventoryFile.content)
const original = checkedFile(join(work, 'saved-menu-worker-progress-server-original-api.json'), 65536)
assert.equal(original.sha256, '0e4ec05d8565e39286b25738c7bfca3fe8b305c08935cc0ba2358fc70746d556')
const originalApi = JSON.parse(original.content)
const cases = [
  ['saved-menu-worker-progress-cycle-01-red.noindex', 'a7d14f6726eef0b004df47ea47030bba51cf56088fe05f277b63471d510bbe69', 'b756d60319d4e8d3c870dcb9dff5f44bbb767e77e465964ae842d11cfca6b4ad', 'ab0f48', 1, 1, 0, 1],
  ['saved-menu-worker-progress-cycle-01-green.noindex', '209e898b5833d698774fb1097b7c0b5507dade7213ea71cb1e796370a77b87f0', 'b756d60319d4e8d3c870dcb9dff5f44bbb767e77e465964ae842d11cfca6b4ad', '4f2659', 0, 1, 1, 0],
  ['saved-menu-worker-progress-cycle-02-red.noindex', '209e898b5833d698774fb1097b7c0b5507dade7213ea71cb1e796370a77b87f0', '18da6e4e2a31ff1bbf859e0d9d0305d0566d580bbb000fee6310ce9159aef4a6', '6a9086', 1, 15, 1, 14],
  ['saved-menu-worker-progress-cycle-02-green.noindex', '9fcdec225ad6fca80fb6d9fb6618900d53b972def9a1d1750638e2819aac8cf6', '18da6e4e2a31ff1bbf859e0d9d0305d0566d580bbb000fee6310ce9159aef4a6', 'bfe394', 0, 15, 15, 0],
]
const sourceNames = ['freeze-saved-menu-worker-progress-proof.mjs', 'saved-menu-snapshot-custody-prepare.mjs', 'saved-menu-snapshot-progress.mjs', 'saved-menu-worker-progress.mjs', 'saved-menu-worker-progress.test.mjs'].sort()
const leafNames = sourceNames.concat('frozen.json', 'SHA256SUMS', 'freeze-exec-result.json', 'external-preflight-exec-result.json', 'exec-result.json').sort()
const extra = 'saved-menu-worker-progress-draft-01.test.mjs'
const expectedFiles = cases.flatMap(([name]) => leafNames.map(leaf => name + '/' + leaf)).concat(extra).sort()
assert.equal(inventory.fileCount, 41); assert.equal(inventory.files.length, 41)
assert.deepEqual(inventory.files.map(row => row.path).sort(), expectedFiles)
const files = new Map()
let sourceBytes = 0
for (const row of inventory.files) {
  assert.equal(typeof row.path, 'string'); assert.ok(!row.path.includes('\\') && !row.path.includes('\0'))
  assert.ok(row.path.split('/').every(part => part && part !== '.' && part !== '..'))
  assert.equal(files.has(row.path), false)
  const file = checkedFile(join(work, row.path), 65536)
  assert.equal(file.bytes, row.bytes); assert.equal(file.sha256, row.sha256); assert.deepEqual(file.identity, row.identity)
  assert.equal(Number(file.identity.mode) & 0o777, 0o600)
  sourceBytes += file.bytes; files.set(row.path, file)
}
assert.equal(sourceBytes, inventory.inventoryBytes)
assert.equal(inventory.sourceFileCount, 21)
assert.equal(inventory.sourceBytes, inventory.files.filter(row => row.path.endsWith('.mjs')).reduce((n, row) => n + row.bytes, 0))
assert.equal(inventory.fullGoalComplete, false); assert.equal(inventory.requiresExternalExecutionOriginAuthentication, true)
assert.equal(files.get(extra).sha256, 'd9b49c0e6028f342332918245edd565abd4d0e9c3cde8fca0fdc936d165585a2')
assert.equal(originalApi.roots.length, 4)
let joined = 0
for (const [name, serverSha, testSha, chunk, exitCode, tests, pass, fail] of cases) {
  const path = join(work, name), frozen = JSON.parse(files.get(name + '/frozen.json').content)
  assert.deepEqual(directoryPin(path, true), frozen.proofRoot); assert.deepEqual(readdirSync(path).sort(), leafNames)
  const inventoriedRoot = inventory.roots.find(row => row.name === name)
  assert.ok(inventoriedRoot); assert.equal(inventoriedRoot.path, path); assert.deepEqual(inventoriedRoot.rootDirectoryIdentity, frozen.proofRoot)
  assert.deepEqual(inventoriedRoot.entryNames, leafNames); assert.equal(inventoriedRoot.entryCount, 10)
  assert.equal(inventoriedRoot.frozenSha256, files.get(name + '/frozen.json').sha256)
  assert.deepEqual(inventoriedRoot.recordedExecution, { chunkId: chunk, exitCode, testCounts: { tests, pass, fail }, executionOriginAuthenticated: false })
  assert.equal(frozen.sourceHead, 'a357b1fc66ac39893e5e4ea5a634edbd6fe43fa3'); assert.equal(frozen.fullGoalComplete, false)
  assert.equal(frozen.fixtureCreated, false); assert.equal(frozen.workerProcessCreated, false)
  assert.equal(frozen.actualNativeAddonLoaded, false); assert.equal(frozen.hostResourcesRead, false); assert.equal(frozen.benchmarkClockRead, false)
  assert.equal(frozen.sources.length, 5); assert.deepEqual(frozen.sources.map(row => row.name).sort(), sourceNames)
  assert.deepEqual(frozen.invocation, { executable: process.execPath,
    args: ['--test', '--test-concurrency=4', join(path, 'saved-menu-worker-progress.test.mjs')], cwd: repo,
    environment: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1' } })
  const expectedHashes = { 'saved-menu-worker-progress.mjs': serverSha, 'saved-menu-worker-progress.test.mjs': testSha,
    'saved-menu-snapshot-progress.mjs': '8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e',
    'saved-menu-snapshot-custody-prepare.mjs': helperSha,
    'freeze-saved-menu-worker-progress-proof.mjs': 'e5bbd12f21c96d5e2b0b5f3b6a53e444c65e54a04698bffb25738b987d19336e' }
  for (const row of frozen.sources) {
    const copy = files.get(name + '/' + row.name)
    assert.equal(copy.sha256, expectedHashes[row.name]); assert.equal(copy.sha256, row.sha256); assert.equal(copy.bytes, row.bytes)
    assert.deepEqual(copy.identity, row.copyIdentity); assert.equal(row.originalPath, join(work, row.name))
  }
  const sums = [...sourceNames.map(leaf => ({ name: leaf, sha256: files.get(name + '/' + leaf).sha256 })),
    { name: 'frozen.json', sha256: files.get(name + '/frozen.json').sha256 }].sort((a, b) => a.name < b.name ? -1 : 1)
    .map(row => row.sha256 + '  ' + row.name).join('\n') + '\n'
  assert.equal(files.get(name + '/SHA256SUMS').content.toString('utf8'), sums)
  const origin = originalApi.roots.find(row => row.root === name)
  assert.ok(origin); assert.equal(origin.originalApiReturns.length, 3)
  assert.deepEqual(origin.originalApiReturns.map(row => row[0]).sort(), ['exec-result.json', 'external-preflight-exec-result.json', 'freeze-exec-result.json'])
  for (const [leaf, actual] of origin.originalApiReturns) {
    const saved = files.get(name + '/' + leaf)
    assert.ok(saved.content.equals(Buffer.from(JSON.stringify(actual, null, 2) + '\n')))
    assert.equal(Object.hasOwn(actual, 'session_id'), false); assert.ok(Number.isSafeInteger(actual.exit_code))
    assert.equal(actual.output.includes('Warning: truncated output'), false)
    joined++
  }
  const execution = JSON.parse(files.get(name + '/exec-result.json').content)
  assert.equal(execution.chunk_id, chunk); assert.equal(execution.exit_code, exitCode)
  for (const [label, value] of Object.entries({ tests, pass, fail, cancelled: 0, skipped: 0, todo: 0 })) {
    assert.match(execution.output, new RegExp('^ℹ ' + label + ' ' + value + '$', 'mu'))
  }
  const freezeReturn = JSON.parse(files.get(name + '/freeze-exec-result.json').content)
  assert.equal(freezeReturn.exit_code, 0)
  const frozenSummary = JSON.parse(freezeReturn.output)
  assert.equal(frozenSummary.root, path); assert.equal(frozenSummary.sourceFiles, 5); assert.equal(frozenSummary.frozenSha256, files.get(name + '/frozen.json').sha256)
  assert.equal(frozenSummary.testsInvoked, false)
  const preflight = JSON.parse(files.get(name + '/external-preflight-exec-result.json').content)
  assert.equal(preflight.exit_code, 0); assert.equal(preflight.output, sourceNames.concat('frozen.json').sort().map(leaf => leaf + ': OK\n').join(''))
}
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, encoding: 'utf8', timeout: 5000, maxBuffer: 1048576,
  env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } })
assert.equal(git(['rev-parse', 'HEAD']).trim(), 'a357b1fc66ac39893e5e4ea5a634edbd6fe43fa3')
assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '')
assert.equal(checkedFile(process.execPath, 121911744, false).sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
assert.equal(checkedFile(join(repo, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'), 1048576, false).sha256, '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
for (const [name] of cases) assert.deepEqual(readdirSync(join(work, name)).sort(), leafNames)
for (const row of inventory.files) { const now = checkedFile(join(work, row.path), 65536); assert.deepEqual(now.identity, row.identity); assert.equal(now.sha256, row.sha256) }
assert.deepEqual(bootstrapHelper(), helperIdentity); assert.equal(checkedFile(inventoryFilePath(), 65536).sha256, inventorySha)
function inventoryFilePath() { return join(work, 'saved-menu-worker-progress-server-inventory-01.json') }
const pins = inventory.files.map(({ path, bytes, sha256 }) => ({ path, bytes, sha256 })).sort((a, b) => a.path < b.path ? -1 : 1)
console.log(JSON.stringify({ inventorySha256: inventorySha, files: 41, sourceBytes, sourcePinsSha256: hash(JSON.stringify(pins)),
  originalApiReturnsJoined: joined, historicalTests: 32, historicalPass: 17, historicalFail: 15, finalTests: 15, finalPass: 15,
  purePortsOnly: true, actualWriterExercised: false, clientImplemented: false, fullGoalComplete: false }))
