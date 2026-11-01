import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const [name, moduleSha, testSha, reviewSha] = process.argv.slice(2), selfSha = process.env.TOCKTEAM_PROGRESS_FREEZER_SHA256
assert.equal(process.argv.length, 6)
assert.match(name, /^saved-menu-comparison-ipc-release-cycle-[0-9]{2}-(?:red|green)(?:-[0-9]{2})?\.noindex$/u)
for (const value of [moduleSha, testSha, reviewSha, selfSha]) assert.match(value ?? '', /^[a-f0-9]{64}$/u)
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

const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, encoding: 'utf8', timeout: 5000, maxBuffer: 1048576,
  env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' } })
const head = '129b25c653194e49764945a3d9bd04fe7e35a0b2'
const repositoryGuard = () => { assert.equal(git(['rev-parse', 'HEAD']).trim(), head); assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '') }
repositoryGuard()
const runtime = checkedFile(process.execPath, 121911744, false)
assert.equal(runtime.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const ledger = checkedFile(join(repo, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'), 1048576, false)
assert.equal(ledger.sha256, '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
const wanted = [
  ['saved-menu-comparison-ipc-fixture.mjs', moduleSha],
  ['saved-menu-comparison-ipc-release-guard.test.mjs', testSha],
  ['saved-menu-worker-progress-parent-port.mjs', '3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74'],
  ['saved-menu-worker-progress.mjs', '0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5'],
  ['saved-menu-snapshot-progress.mjs', '8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e'],
  ['saved-menu-snapshot-custody-prepare.mjs', 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'],
  ['saved-menu-comparison-ipc-launch-review.md', reviewSha],
  ['freeze-saved-menu-comparison-ipc-release-guard-proof.mjs', selfSha],
]
assert.equal(wanted.length, 8)
const externalPath = '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
const external = checkedFile(externalPath, 65536)
assert.equal(external.sha256, '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const inputs = wanted.map(([name, sha256]) => {
  const path = join(work, name), file = checkedFile(path, 65536)
  assert.equal(file.sha256, sha256); return { name, path, ...file }
})
const root = join(work, name), workPin = directoryPin(work)
assert.throws(() => lstatSync(root), { code: 'ENOENT' })
assert.deepEqual(directoryPin(work), workPin); mkdirSync(root, { mode: 0o700 })
const rootPin = directoryPin(root, true)
function save(name, bytes) {
  assert.ok(bytes.length <= 65536); assert.deepEqual(directoryPin(root, true), rootPin)
  const path = join(root, name), fd = openSync(path, 'wx', 0o600), errors = []
  let identity
  try { writeFileSync(fd, bytes); fsyncSync(fd); identity = full(fstatSync(fd, { bigint: true })) } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Freeze write and close failed', { cause: errors[0] })
  const saved = checkedFile(path, 65536)
  assert.ok(saved.content.equals(bytes)); assert.deepEqual(saved.identity, identity)
  assert.equal(Number(saved.identity.mode) & 0o777, 0o600); assert.deepEqual(directoryPin(root, true), rootPin)
  return { bytes: saved.bytes, sha256: saved.sha256, identity: saved.identity }
}
const sources = inputs.map(input => ({ name: input.name, originalPath: input.path, bytes: input.bytes, sha256: input.sha256,
  originalIdentity: input.identity, copyIdentity: save(input.name, input.content).identity }))
const manifest = { schemaVersion: 1, purpose: 'Controlled actor startup-fault regression with injected in-memory actor, filesystem and process ports; no actual comparison child or IPC',
  sourceHead: head, productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  proofRoot: rootPin, externalInputs: [{ path: externalPath, bytes: external.bytes, sha256: external.sha256, identity: external.identity }], runtime: { path: process.execPath, bytes: runtime.bytes, sha256: runtime.sha256, identity: runtime.identity },
  ledger: { sha256: ledger.sha256, identity: ledger.identity }, sources,
  invocation: { executable: process.execPath, args: ['--test', '--test-concurrency=4', join(root, 'saved-menu-comparison-ipc-release-guard.test.mjs')], cwd: repo,
    environment: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1' } },
  executionStateAtFreeze: 'Not yet invoked', workerProcessCreated: false, fixtureCreated: false, actualNativeAddonLoaded: false,
  hostResourcesRead: false, benchmarkClockRead: false, performanceMeasured: false, requirementAuditComplete: false, fullGoalComplete: false }
const frozen = save('frozen.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'))
const sums = [...sources.map(row => ({ name: row.name, sha256: row.sha256 })), { name: 'frozen.json', sha256: frozen.sha256 }]
  .sort((a, b) => a.name < b.name ? -1 : 1).map(row => row.sha256 + '  ' + row.name).join('\n') + '\n'
save('SHA256SUMS', Buffer.from(sums))
save('EXTERNAL-SHA256SUMS', Buffer.from(external.sha256 + '  ' + externalPath + '\n'))
for (const input of inputs) {
  const now = checkedFile(input.path, 65536); assert.equal(now.sha256, input.sha256); assert.deepEqual(now.identity, input.identity)
}
const afterExternal = checkedFile(externalPath, 65536)
assert.deepEqual(afterExternal.identity, external.identity); assert.equal(afterExternal.sha256, external.sha256)
assert.deepEqual(bootstrapHelper(), helperIdentity); assert.deepEqual(directoryPin(root, true), rootPin)
assert.deepEqual(directoryPin(work), workPin); repositoryGuard()
console.log(JSON.stringify({ root, sourceFiles: sources.length, frozenBytes: frozen.bytes, frozenSha256: frozen.sha256, testsInvoked: false, fullGoalComplete: false }))
