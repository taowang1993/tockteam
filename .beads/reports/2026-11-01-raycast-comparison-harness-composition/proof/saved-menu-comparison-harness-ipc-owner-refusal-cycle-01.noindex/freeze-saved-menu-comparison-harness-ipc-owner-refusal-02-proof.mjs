import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const [name, moduleSha, testSha, reviewSha] = process.argv.slice(2), selfSha = process.env.TOCKTEAM_PROGRESS_FREEZER_SHA256
assert.equal(process.argv.length, 6)
assert.equal(moduleSha, '847a9d2157e4c62d7ccd35c4a9c48fc4ea7ddc9adf1b7be9e9412581232daecc')
assert.equal(testSha, '220c7714021689c2c2cfbdc863b5695c6098db05ca7faac02041dcf49e51d380')
assert.equal(name, 'saved-menu-comparison-harness-ipc-owner-refusal-cycle-01.noindex')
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
const head = '70e4c705516661cae72565d2083461ba934a169b'
const repositoryGuard = () => { assert.equal(git(['rev-parse', 'HEAD']).trim(), head); assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '') }
repositoryGuard()
const runtime = checkedFile(process.execPath, 121911744, false)
assert.equal(runtime.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const ledger = checkedFile(join(repo, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'), 1048576, false)
assert.equal(ledger.sha256, '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
const wanted = [
  ["saved-menu-worker-progress.mjs","0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5"],
  ["saved-menu-snapshot-progress-writer.mjs","438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d"],
  ["saved-menu-snapshot-progress.mjs","8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e"],
  ["saved-menu-snapshot-custody-collect.mjs","cacea59a3d3a457b7b0319c0b14bc5ac7736e3012b6bedfe24ba73249c463ac1"],
  ["saved-menu-snapshot-custody-assessment.mjs","c8149831f58e681ec2d4c9b5a1eb67902ae9bc15e7c949281788086b66b053bb"],
  ["saved-menu-snapshot-resources.mjs","c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28"],
  ["saved-menu-snapshot-custody-prepare.mjs","ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b"],
  ["saved-menu-fixture-mutation-witness.mjs","0c32e76a61e4e78c7bba04100d76387e8ce82397a769a32eff694289478e25a2"],
  ["saved-menu-readonly-file-url.mjs","dd780a195871f072a9798b6785b2c6f0a161b8c737e03bced288e895a8f6d30b"],
  ["saved-menu-fixture-fs-hooks.mjs","8be917305d02682c7610be66499c19b45e5bc8466eebb928983c83c000356356"],
  ["saved-menu-fixture-file-handle-hooks.mjs","b41082dbea8cce1aeeabeb42272e15076e9818450c8fb4523bbf2ab877943909"],
  ["saved-menu-snapshot-port-promises.mjs","c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d"],
  ["saved-menu-comparison-collector.mjs","af945e835bb9d6d3d287e97806a6ec16f9d6899880896940c8fe9c9b119edf6f"],
  ["saved-menu-comparison-worker.mjs","450fa5b54401cc7f04f8a3378213918f082b0eb812918595c21fc18bb658370a"],
  ["saved-menu-comparison-checkpoints.mjs","37265a5af14aa763675d17a79496ef7dff7bd3d2a2c65089776d19953b3b6ff5"],
  ["saved-menu-comparison-assessment.mjs","d3cab0b7ed13af4ecfd43f17f1ebf32b5e330311d9610ee62f2a86d1d21fe57f"],
  ["saved-menu-comparison-dispatch.mjs","af2fe5f0f9320bfdd65acc7a1a3ee38aadcd9bfa19dc5a4710e416802debbcbd"],
  ["saved-menu-comparison-harness-ipc-child.mjs",moduleSha],
  ["saved-menu-comparison-harness-ipc-owner-refusal.test.mjs",testSha],
  ["saved-menu-comparison-harness-ipc-fixture.mjs","3f48a13e7926896a7b70044794b677990bcb5dbd79e5ee8e5c973b3486bc2593"],
  ["saved-menu-worker-progress-parent-port.mjs","3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74"],
  ["saved-menu-worker-progress-ipc-fixture.mjs","80d4b97284a45e1924ef0c4cd39c1e2eb70b16cf98a9a65e99f5172df3145223"],
  ["saved-menu-comparison-harness-ipc-owner-refusal-02-contract.md","8159dbef3f3ecabbb65af1ecbe0da73f3ac35890b355fc18fc281462ff7151c9"]
]
wanted.push(...[["saved-menu-comparison-tiny-harness.mjs","cbee6636bb9bd05d68c7c440f4c0e9acd778d2c3ca6b6ac38f6aa8c8adcc89d2"],["saved-menu-comparison-harness.mjs","02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda"],["saved-menu-batch-variant.mjs","9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f"],["saved-menu-comparison-sampling.mjs","6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392"],["saved-menu-comparison-native.mjs","f0c255f9d098cb39b60cc8ff9753269e005994f16ea81fbbefeaaa06630febfb"],["saved-menu-comparison-harness-public-import-inventory-v2.json","843cd3ccc7cc9109b04bcb093c48d2e2ed9cf5325efb9ab5c8092413f5fa2727"],["saved-menu-comparison-harness-public-import-checked-v2.json","27eb4486968464b3104bda866944d66aa7dbcea7c021993ea6f67009d41a61ea"],["saved-menu-comparison-harness-package-import-inventory.json","e409971fd8a409af4f765f8ab565b17355a2846893ef4c1243c375f1c752f188"],["saved-menu-comparison-harness-package-import-checked.json","f07c312ff29eaba619f329cbfb0b5a6bec830e2a517336be936c91f9697caf3a"],["saved-menu-comparison-harness-ipc-adapter-source-review-02.md","0b02efe8dff83285f9d1fe3246dad7f147aa7ff120265ad4e24009a9ceb465b1"]])
wanted.push(['saved-menu-comparison-harness-ipc-cycle-02-result-review.md','e0ca0c0b99c95dc3d13485aa6c1ad161ded35754f4f29aef987c9a632990e36f'])
wanted.push(['saved-menu-comparison-harness-ipc-owner-refusal-launch-review-02.md', reviewSha])
wanted.push(['freeze-saved-menu-comparison-harness-ipc-owner-refusal-02-proof.mjs', selfSha])
assert.equal(wanted.length, 36)
assert.equal(new Set(wanted.map(row => row[0])).size, 36)
const externalPath = '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
const external = checkedFile(externalPath, 65536)
assert.equal(external.sha256, '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const inputs = wanted.map(([name, sha256]) => {
  const path = join(work, name), file = checkedFile(path, 65536)
  assert.equal(file.sha256, sha256); return { name, path, ...file }
})

const publicAuditInput = inputs.find(input => input.name === 'saved-menu-comparison-harness-public-import-checked-v2.json')
const packageAuditInput = inputs.find(input => input.name === 'saved-menu-comparison-harness-package-import-checked.json')
const publicAudit = JSON.parse(publicAuditInput.content), packageAudit = JSON.parse(packageAuditInput.content)
assert.equal(publicAudit.kind, 'comparison-harness-literal-source-audit')
assert.equal(packageAudit.kind, 'comparison-harness-installed-package-source-audit')
assert.equal(publicAudit.schemaVersion,2)
assert.equal(publicAudit.sourceHead, '7e2c1e3ccb6014f7ec0077a9606f316eaf97664d')
assert.equal(packageAudit.sourceHead, 'c7498be137acd4165ef904db46d8e3daba71e67b')
assert.equal(publicAudit.files.length, 131); assert.equal(publicAudit.runtimeReachablePaths.length, 92)
assert.equal(packageAudit.files.length, 46); assert.equal(packageAudit.packageRoots.length, 12); assert.equal(packageAudit.aliases.length, 14)
assert.equal(packageAudit.resolutions.length, 51); assert.equal(packageAudit.packageModulesImported, false)
assert.equal(packageAudit.packageOriginAuthenticationEstablished, false)
assert.ok(packageAudit.agentReportedDeviation.includes('three nonrecursive'))

const moduleFormatRecords=[{"label":"repository public TypeScript","start":"/Users/taowang/projects/tockteam/src","nearest":{"path":"/Users/taowang/projects/tockteam/package.json","bytes":12397,"sha256":"e5a87c33b11a48ab61e8892563a56d438ab9a007cb75a62537e7af3f29d39318","identity":{"dev":"16777234","ino":"443833219","uid":"501","mode":"33188","size":"12397","mtimeNs":"1792803285091196058","ctimeNs":"1792803285091196058"},"type":"module"},"absentCandidates":["/Users/taowang/projects/tockteam/src/package.json"]},{"label":"future emitted private TypeScript","start":"/Users/taowang/Documents/Codex/2026-10-31/read/work","nearest":null,"absentCandidates":["/Users/taowang/Documents/Codex/2026-10-31/read/work/package.json","/Users/taowang/Documents/Codex/2026-10-31/read/package.json","/Users/taowang/Documents/Codex/2026-10-31/package.json","/Users/taowang/Documents/Codex/package.json","/Users/taowang/Documents/package.json","/Users/taowang/package.json","/Users/package.json","/package.json"]}]
function recheckModuleFormats() {
 for (const record of moduleFormatRecords) {
  for (const path of record.absentCandidates) assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  if (record.nearest) {
   const row = record.nearest, current = checkedFile(row.path, 65536)
   assert.equal(current.bytes, row.bytes); assert.equal(current.sha256, row.sha256); assert.deepEqual(current.identity, row.identity)
   assert.equal(JSON.parse(current.content).type ?? null, row.type)
  }
 }
}
recheckModuleFormats()

const dependencyFiles = [...publicAudit.files, ...packageAudit.files]
assert.equal(dependencyFiles.length, 177); assert.equal(new Set(dependencyFiles.map(row => row.path)).size, 177)
const sourceInputs = new Map(inputs.map(input => [input.path, input]))
for (const row of publicAudit.files.filter(row => dirname(row.path) === work)) {
  const copy = sourceInputs.get(row.path); assert.ok(copy); assert.equal(copy.sha256, row.sha256); assert.deepEqual(copy.identity, row.identity)
}
function recheckDependencies() {
  for (const row of dependencyFiles) {
    assert.ok(row.path.startsWith(repo + '/') || dirname(row.path) === work)
    assert.ok(!row.path.includes('\n') && !row.path.includes('\r'))
    const current = checkedFile(row.path, 1048576, false)
    assert.equal(current.bytes, row.bytes); assert.equal(current.sha256, row.sha256); assert.deepEqual(current.identity, row.identity)
  }
  for (const alias of packageAudit.aliases) {
    const stat = lstatSync(alias.path, { bigint: true })
    assert.equal(stat.isSymbolicLink(), alias.isSymbolicLink); assert.deepEqual(full(stat), alias.identity)
    assert.equal(realpathSync(alias.path), alias.canonicalRoot)
  }
  for (const selected of packageAudit.packageRoots) assert.deepEqual(directoryPin(selected.root), selected.pin)
}
recheckDependencies()
const externalChecksums = new Map([[externalPath, external.sha256], ...dependencyFiles.map(row => [row.path, row.sha256]), ...moduleFormatRecords.filter(row => row.nearest).map(row => [row.nearest.path, row.nearest.sha256])])
assert.equal(externalChecksums.size, 178)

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
const manifest = { schemaVersion: 1, purpose: 'Tiny first-party public-harness owner-refusal candidate after real parity with simulated observer and native-hash ports',
  sourceHead: head, productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  proofRoot: rootPin, externalInputs: [{ path: externalPath, bytes: external.bytes, sha256: external.sha256, identity: external.identity }], runtime: { path: process.execPath, bytes: runtime.bytes, sha256: runtime.sha256, identity: runtime.identity },
  ledger: { sha256: ledger.sha256, identity: ledger.identity }, sources,
  dependencyAdmission: { publicAuditName: publicAuditInput.name, packageAuditName: packageAuditInput.name,
    moduleFormatRecords, sourceFiles: 131, runtimeOrMixedReachable: 92, packageFiles: 46, packageRoots: 12, aliases: 14, entryAndLiteralResolutions: 51,
    completeRuntimeClosureClaimed: false, packageOriginAuthenticationEstablished: false, reportedDirectoryListingDeviationPreserved: true },

  invocation: { executable: process.execPath, args: ['--test', '--test-concurrency=4', join(root, 'saved-menu-comparison-harness-ipc-owner-refusal.test.mjs')], cwd: repo,
    environment: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1' } },
  executionStateAtFreeze: 'Not yet invoked', workerProcessCreated: false, fixtureCreated: false, actualNativeAddonLoaded: false,
  hostResourcesRead: false, benchmarkClockRead: false, performanceMeasured: false, requirementAuditComplete: false, fullGoalComplete: false }
const frozen = save('frozen.json', Buffer.from(JSON.stringify(manifest, null, 2) + '\n'))
const sums = [...sources.map(row => ({ name: row.name, sha256: row.sha256 })), { name: 'frozen.json', sha256: frozen.sha256 }]
  .sort((a, b) => a.name < b.name ? -1 : 1).map(row => row.sha256 + '  ' + row.name).join('\n') + '\n'
save('SHA256SUMS', Buffer.from(sums))
save('EXTERNAL-SHA256SUMS', Buffer.from([...externalChecksums].sort(([a], [b]) => a < b ? -1 : 1).map(([path, sha256]) => sha256 + '  ' + path).join('\n') + '\n'))
for (const input of inputs) {
  const now = checkedFile(input.path, 65536); assert.equal(now.sha256, input.sha256); assert.deepEqual(now.identity, input.identity)
}
const afterExternal = checkedFile(externalPath, 65536)
assert.deepEqual(afterExternal.identity, external.identity); assert.equal(afterExternal.sha256, external.sha256)
recheckDependencies()
recheckModuleFormats()
assert.deepEqual(bootstrapHelper(), helperIdentity); assert.deepEqual(directoryPin(root, true), rootPin)
assert.deepEqual(directoryPin(work), workPin); repositoryGuard()
console.log(JSON.stringify({ root, sourceFiles: sources.length, admittedSourceFiles: 131, admittedPackageFiles: 46, admittedAliases: 14, externalChecksumEntries: externalChecksums.size, frozenBytes: frozen.bytes, frozenSha256: frozen.sha256, testsInvoked: false, fullGoalComplete: false }))
