import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const [name, moduleSha, testSha, reviewSha] = process.argv.slice(2), selfSha = process.env.TOCKTEAM_PROGRESS_FREEZER_SHA256
assert.equal(process.argv.length, 6)
const profiles = Object.freeze({
 "saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.noindex": Object.freeze({ mode: 'resource-refused', testName: "saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.test.mjs", testSha: "8aee776ce5afbf352bf29fca96ae18d675e697079feb6bf5e395b2d18fb9fa7d" })
})
assert.ok(Object.hasOwn(profiles, name))
const profile = profiles[name]
assert.equal(moduleSha, 'd0d7f1b7fc3df242f62211b961b9222b1999bd29478c1e3b3fe5f58d227cb3d2')
assert.equal(testSha, profile.testSha)
for (const value of [moduleSha, testSha, reviewSha, selfSha]) assert.match(value ?? '', /^[a-f0-9]{64}$/u)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin')
for (const key of ['NODE_OPTIONS','NODE_PATH','ELECTRON_RUN_AS_NODE','NODE_V8_COVERAGE','NODE_COMPILE_CACHE']) assert.equal(process.env[key], undefined)
assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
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
const head = '266defd03aca720df332ff4ff51da6ec78fd4a70'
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
  ["saved-menu-comparison-guarded-harness-ipc-child.mjs", moduleSha],
  [profile.testName, testSha],
  ["saved-menu-comparison-guarded-harness-ipc-fixture.mjs", "2a685855c34aa0b851b0c94cd2a78eee2f355e75b840f8244b564a0957befa27"],
  ["saved-menu-worker-progress-parent-port.mjs","3785b076596f4b1f7de495ed745eac6ffc5c8ac3ae4357cecb50897ad895fc74"],
  ["saved-menu-worker-progress-ipc-fixture.mjs","80d4b97284a45e1924ef0c4cd39c1e2eb70b16cf98a9a65e99f5172df3145223"],
  ["saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-contract.md","a562bfb625bee888339319518e40be86bc8e163edb913cd39c62a2b307324ef3"],
  ["saved-menu-comparison-guarded-tiny-harness.mjs","38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60"],
  ["saved-menu-comparison-harness.mjs","02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda"],
  ["saved-menu-batch-variant.mjs","9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f"],
  ["saved-menu-comparison-sampling.mjs","6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392"],
  ["saved-menu-comparison-native.mjs","f0c255f9d098cb39b60cc8ff9753269e005994f16ea81fbbefeaaa06630febfb"],
  ["saved-menu-comparison-harness-public-import-inventory-v2.json","843cd3ccc7cc9109b04bcb093c48d2e2ed9cf5325efb9ab5c8092413f5fa2727"],
  ["saved-menu-comparison-harness-public-import-checked-v2.json","27eb4486968464b3104bda866944d66aa7dbcea7c021993ea6f67009d41a61ea"],
  ["saved-menu-comparison-harness-package-import-inventory.json","e409971fd8a409af4f765f8ab565b17355a2846893ef4c1243c375f1c752f188"],
  ["saved-menu-comparison-harness-package-import-checked.json","f07c312ff29eaba619f329cbfb0b5a6bec830e2a517336be936c91f9697caf3a"],
  ["saved-menu-comparison-guarded-tiny-source-review-02.md","15ac49d1262aa968a1c100aab8406f360332ecaaecfddd15b55137f5b5fc61a4"],
  ["saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-launch-review.md", reviewSha],
  ["freeze-saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-proof.mjs", selfSha],
  ["saved-menu-comparison-guarded-harness.mjs","a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df"],
  ["saved-menu-snapshot-deadlines.mjs","edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21"],
  ["saved-menu-comparison-guarded-harness-ipc.test.mjs","9f951f01c8c41c91643997d8773c698eff10628a0867a023cb4cc2162538d229"],
  ["saved-menu-comparison-tiny-harness.mjs","cbee6636bb9bd05d68c7c440f4c0e9acd778d2c3ca6b6ac38f6aa8c8adcc89d2"],
  ["saved-menu-comparison-guarded-tiny-source-review-01.md","a7a0e8e40671b71b13096df4dd7a4ecdf687252fd285c55c18ae06e321985499"],
  ["saved-menu-comparison-guarded-tiny-pure-ports-history-01.json","5201dc8ba0c50768d9452938c825a1aac4865168658c59832f3488632f9594fe"],
  ["saved-menu-comparison-guarded-tiny-pure-ports-audit-result.json","9de482429ba8e8be0c6cf6dd06d80011c3eb580eb6722a3b5ab67f46a999b8c6"],
  ["saved-menu-comparison-guarded-tiny-pure-ports-audit-program.txt","ffa085ecdd90025daf54d44e30663b1acceb75fc085c3e22cf02db62a929a868"],
  ["saved-menu-comparison-guarded-harness-ipc-resource-refusal-02-postflight-template.txt","bb924d5dcf88048b3247c95ec2501ff5a6bf1ba682d1816ca204b91460ab6669"],
  ["saved-menu-comparison-guarded-harness-ipc-resource-refusal.test.mjs","df922f4d756014f5743641bbf32f46d3d27542121d4965b4e74ee947b4b4b39b"],
  ["saved-menu-comparison-guarded-harness-ipc-launch-review-01.md","9371a4b80b565b620986925c7368add31a9ab7b0f1869ca54bdc32869192e760"],
  ["saved-menu-comparison-guarded-tiny-ipc-refusal-failed-inputs.json","16d4665d45b0a204a87ff99ced90b397d20a4c9578416477103d690bc368b809"],
  ["saved-menu-comparison-guarded-harness-ipc-resource-refusal-01-failure-postflight.txt","0a44a3b79079d09d29fd8fe3718db1c86567be67097c5c9e5334de1fa92ce364"],
  ["saved-menu-comparison-guarded-harness-ipc-resource-refusal-01-failure-review.md","d0c510cc8470ed702b0380f0d53f92cb1f11ef7427aa4978c1fca6b06520e36a"]
]
assert.equal(wanted.length, 49)
assert.equal(new Set(wanted.map(row => row[0])).size, 49)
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
const manifest = { schemaVersion: 1, purpose: 'Corrected guarded tiny resource-refusal attempt with original failed assertion evidence preserved',
  sourceHead: head, productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  proofRoot: rootPin, externalInputs: [{ path: externalPath, bytes: external.bytes, sha256: external.sha256, identity: external.identity }], runtime: { path: process.execPath, bytes: runtime.bytes, sha256: runtime.sha256, identity: runtime.identity },
  ledger: { sha256: ledger.sha256, identity: ledger.identity }, sources,
  dependencyAdmission: { publicAuditName: publicAuditInput.name, packageAuditName: packageAuditInput.name,
    moduleFormatRecords, separatelySourceReviewedWorkNames: ['saved-menu-comparison-guarded-tiny-harness.mjs','saved-menu-comparison-guarded-harness.mjs','saved-menu-snapshot-resources.mjs','saved-menu-snapshot-deadlines.mjs','saved-menu-comparison-guarded-harness-ipc-child.mjs','saved-menu-comparison-guarded-harness-ipc-fixture.mjs'], sourceFiles: 131, runtimeOrMixedReachable: 92, packageFiles: 46, packageRoots: 12, aliases: 14, entryAndLiteralResolutions: 51,
    completeRuntimeClosureClaimed: false, packageOriginAuthenticationEstablished: false, reportedDirectoryListingDeviationPreserved: true },

  invocation: { executable: process.execPath, args: ['--test', '--test-concurrency=4', join(root, profile.testName)], cwd: repo,
    environment: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1' } },
  selectedMode: profile.mode, correctedPersistedCheckpointStage: 'worker-before-case', priorFailedAttemptIsPreserved: true, positiveRerunAuthorized: false, fixedCaseDeadlines: { childFallbackMs: 20000, parentCloseMs: 25000, testMs: 45000 }, resourceEvidenceIsSyntheticSummary: true,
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
assert.deepEqual(readdirSync(root).sort(), [...wanted.map(row => row[0]),'frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS'].sort())
console.log(JSON.stringify({ root, sourceFiles: sources.length, admittedSourceFiles: 131, admittedPackageFiles: 46, admittedAliases: 14, externalChecksumEntries: externalChecksums.size, frozenBytes: frozen.bytes, frozenSha256: frozen.sha256, testsInvoked: false, fullGoalComplete: false }))
