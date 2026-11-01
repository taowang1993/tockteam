import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 1)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, ['--input-type=module'])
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


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}

function pinned(row, retain = true, bound = 65536) {
  assert.ok(row && typeof row.path === 'string' && Number.isSafeInteger(row.bytes) && row.bytes > 0)
  const value = checkedFile(row.path, bound, retain)
  assert.equal(value.bytes, row.bytes, row.path + ': bytes')
  assert.equal(value.sha256, row.sha256, row.path + ': sha256')
  assert.deepEqual(value.identity, row.identity, row.path + ': identity')
  return value
}
function repositoryCurrent(config) {
  assert.equal(execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), config.sourceHead)
  assert.equal(execFileSync('/usr/bin/git', ['status', '--porcelain=v1', '-z', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' }), '')
}
function dependenciesCurrent(config) {
  const [publicRow, packageRow] = config.dependencyRegistries
  const publicAudit = JSON.parse(pinned(publicRow).content), packages = JSON.parse(pinned(packageRow).content)
  assert.equal(publicAudit.schemaVersion, 2); assert.equal(publicAudit.kind, 'comparison-harness-literal-source-audit')
  assert.equal(packages.schemaVersion, 1); assert.equal(packages.kind, 'comparison-harness-installed-package-source-audit')
  assert.equal(publicAudit.files.length, 131); assert.equal(packages.files.length, 46)
  assert.equal(packages.aliases.length, 14); assert.equal(packages.packageRoots.length, 12); assert.equal(packages.resolutions.length, 51)
  for (const row of [...publicAudit.files, ...packages.files]) pinned(row, false, 1048576)
  const ids = new Set(packages.files.map(row => row.id)), aliasIds = new Set(packages.aliases.map(row => row.id))
  assert.equal(ids.size, 46); assert.equal(aliasIds.size, 14)
  for (const row of packages.aliases) {
    const stat = lstatSync(row.path, { bigint: true })
    assert.deepEqual(full(stat), row.identity); assert.equal(stat.isSymbolicLink(), row.isSymbolicLink)
    assert.equal(realpathSync(row.path), row.canonicalRoot)
  }
  for (const row of packages.packageRoots) {
    assert.deepEqual(directoryPin(row.root), row.pin)
    assert.ok(ids.has(row.manifestId) && ids.has(row.entryId))
  }
  for (const row of packages.resolutions) {
    assert.ok(ids.has(row.fromId))
    assert.ok(ids.has(row.targetId))
    if (row.aliasId !== null) assert.ok(aliasIds.has(row.aliasId))
  }
  for (const path of config.publicFormat.absentCandidates) assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const rootPackage = JSON.parse(pinned(config.publicFormat.nearest).content)
  assert.equal(rootPackage.type, 'module')
  assert.throws(() => lstatSync(join(repo, '.cache/package.json')), { code: 'ENOENT' })
  const input = JSON.parse(pinned(config.sourceInputs).content)
  for (const row of [...input.templates, input.icon, input.emitter, input.savedState, input.recipe]) pinned(row, false, 1048576)
  assert.equal(/\bimport\s*\(/u.test(pinned(input.savedState).content.toString('utf8')), false)
  for (const row of config.externalInputs) pinned(row, false, 1048576)
  pinned(config.runtime, false, 134217728); pinned(config.ledger, false, 1048576)
  for (const row of config.inputs) pinned(row)
  repositoryCurrent(config)
  return Object.freeze({ publicSourceFiles: 131, packageFiles: 46, aliases: 14, packageRoots: 12,
    retainedEntryAndLiteralResolutionRecords: 51, fileHashesAndFullIdentitiesMatched: true,
    aliasAndPackageDirectoryIdentitiesMatched: true, moduleFormatMatched: true,
    completeRuntimeClosureClaimed: false, packageOriginAuthenticationEstablished: false })
}

function saveMetadata(path,bytes,bound){
 assert.ok(Buffer.isBuffer(bytes)&&Number.isSafeInteger(bound)&&bytes.length<=bound&&bound<=524288)
 assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const parent=directoryPin(dirname(path)),fd=openSync(path,'wx',0o600),errors=[]
 try{writeFileSync(fd,bytes);fsyncSync(fd)}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length)throw new AggregateError(errors,'Exclusive metadata write/close failed')
 const f=checkedFile(path,bound,false);assert.equal(f.bytes,bytes.length);assert.equal(f.sha256,hash(bytes));assert.deepEqual(directoryPin(dirname(path)),parent)
 return{path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}
}

const frozen = {"root":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex","rootPin":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex","dev":16777234,"ino":521634778,"uid":501,"mode":16832},"sourcePin":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/sources","dev":16777234,"ino":521634779,"uid":501,"mode":16832},"parent":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work","dev":16777234,"ino":520230562,"uid":501,"mode":16877},"fixtureParent":{"path":"/Users/taowang/projects/tockteam/.cache","dev":16777234,"ino":2089500,"uid":501,"mode":16877},"owner":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/owner.json","name":"owner.json","bytes":39681,"sha256":"32ef69748f6550d534388bdf1c78ef7943dfa7f30d7d0f34b57d1e2129d914fb","identity":{"dev":"16777234","ino":"521634806","uid":"501","mode":"33152","size":"39681","mtimeNs":"1793567387778228417","ctimeNs":"1793567387778228417"}},"sums":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/SHA256SUMS","name":"SHA256SUMS","bytes":2973,"sha256":"2e6a6d931cdf1e7e931aa11fca59b01d8b3df988e8e60f0c0748b5ad9b338251","identity":{"dev":"16777234","ino":"521634807","uid":"501","mode":"33152","size":"2973","mtimeNs":"1793567387782236179","ctimeNs":"1793567387782236179"}},"externalSums":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/EXTERNAL-SHA256SUMS","name":"EXTERNAL-SHA256SUMS","bytes":6323,"sha256":"739405058275567b8e3840fd38ad077352c535ff7e13174ff9c2bfc79d2fb2d8","identity":{"dev":"16777234","ino":"521634808","uid":"501","mode":"33152","size":"6323","mtimeNs":"1793567387785043433","ctimeNs":"1793567387785043433"}},"freezer":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-full-setup-probe-01.mjs","bytes":27809,"sha256":"cde652c62f187e548a13a227a79e9a1e77cf25cae17fe2581669ae25e03c1525","identity":{"dev":"16777234","ino":"521634753","uid":"501","mode":"33152","size":"27809","mtimeNs":"1793567372317693407","ctimeNs":"1793567372317693407"}},"copiedSources":26,"localChecksumEntries":27,"externalChecksumEntries":40,"dependenciesMatchedBeforeAndAfterFreeze":true,"probeInvoked":false,"fullGoalComplete":false}
const selfPath = join(work, 'saved-menu-full-setup-probe-launch-01.mjs'), self = checkedFile(selfPath, 65536)
assert.equal(self.sha256, process.env.TOCKTEAM_FULL_SETUP_LAUNCHER_SHA256)
const selfPin = { path: selfPath, bytes: self.bytes, sha256: self.sha256, identity: self.identity }
const root = frozen.root
function rootCurrent() {
  assert.deepEqual(directoryPin(work), frozen.parent)
  assert.deepEqual(directoryPin(root, true), frozen.rootPin)
  pinned(frozen.owner)
}
rootCurrent()
const plan = JSON.parse(pinned(frozen.owner).content)
assert.equal(plan.schemaVersion, 1); assert.equal(plan.kind, 'owned-full-recipe-setup-probe')
assert.equal(plan.root, root); assert.deepEqual(plan.rootPin, frozen.rootPin)
assert.deepEqual(plan.sourcePin, frozen.sourcePin)
assert.equal(plan.sourceDirectory, join(root, 'sources')); assert.equal(plan.noAutomaticRetry, true)
assert.equal(plan.parentFixtureCleanupAuthority, false); assert.equal(plan.fullGoalComplete, false)
assert.deepEqual(plan.limits, { setupMilliseconds: 2700000, overallMilliseconds: 3600000, maximumAttempts: 1,
  minimumAvailableBytes: 4294967296, minimumFreeBytes: 536870912, minimumTotalBytes: 8589934592,
  minimumNonzeroConstrainedBytes: 4294967296, maximumRssBytes: 2147483648, minimumDiskBytes: 12884901888 })
const sources = new Map(plan.copies.map(row => [row.copy.name, row.copy]))
assert.equal(sources.size, plan.copies.length)
function copiesCurrent() {
  rootCurrent()
  assert.deepEqual(directoryPin(plan.sourceDirectory, true), plan.sourcePin)
  assert.deepEqual(readdirSync(plan.sourceDirectory).sort(), [...sources.keys()].sort())
  for (const row of plan.copies) {
    assert.equal(row.copy.path, join(plan.sourceDirectory, row.original.name))
    assert.equal(row.copy.name, row.original.name)
    assert.equal(row.copy.bytes, row.original.bytes); assert.equal(row.copy.sha256, row.original.sha256)
    pinned(row.copy); pinned(row.original)
  }
  assert.deepEqual(directoryPin(join(repo, '.cache')), plan.fixtureParent)
}
function put(name, bytes, bound = 65536) {
  rootCurrent(); assert.match(name, /^[A-Za-z0-9_.-]+$/u)
  assert.notEqual(name, '.'); assert.notEqual(name, '..')
  const result = saveMetadata(join(root, name), bytes, bound)
  rootCurrent()
  return result
}
copiesCurrent()
const failureModule = sources.get('saved-menu-full-setup-failure.mjs')
assert.ok(failureModule)
const { describeFullSetupFailure } = await import(pathToFileURL(failureModule.path).href)
copiesCurrent()
let before = null, after = null, actorResult = null, actorReceipt = null, attempt = null
let actorInvoked = false, actorReturned = false, beforeCustodyPassed = false, afterCustodyPassed = false, failed = false, firstFailure
const diagnostics = []
const fail = reason => {
  failed = true
  if (diagnostics.length === 0) firstFailure = reason
  if (diagnostics.length < 8) diagnostics.push(describeFullSetupFailure(reason))
}
try {
  assert.throws(() => lstatSync(join(root, 'attempt-start.json')), { code: 'ENOENT' })
  assert.throws(() => lstatSync(join(root, 'terminal.json')), { code: 'ENOENT' })
  pinned(selfPin); pinned(plan.freezer)
  before = dependenciesCurrent(plan.config)
  copiesCurrent()
  pinned(frozen.sums); pinned(frozen.externalSums)
  beforeCustodyPassed = true
  const writerSource = sources.get('saved-menu-snapshot-progress-writer.mjs')
  const parentSource = sources.get('saved-menu-full-setup-probe-parent-03.mjs')
  assert.ok(writerSource && parentSource)
  const { createSnapshotProgress } = await import(pathToFileURL(writerSource.path).href)
  const { runFullSetupProbeActor } = await import(pathToFileURL(parentSource.path).href)
  copiesCurrent()
  const rootIdentity = Object.fromEntries(['dev','ino','uid'].map(key => [key, frozen.rootPin[key]]))
  const progress = createSnapshotProgress({ directory: root, rootIdentity, ownerSha256: frozen.owner.sha256 })
  // Exclusive attempt receipt is the one-shot gate. No source, IPC or resource refusal is retried.
  attempt = put('attempt-start.json', Buffer.from(JSON.stringify({ schemaVersion: 1, owner: frozen.owner,
    launcher: selfPin, sourceHead: plan.sourceHead, maximumAttempts: 1, setupAndCreatorDisposalOnly: true,
    before, fullGoalComplete: false }) + '\n'))
  actorInvoked = true
  actorResult = await runFullSetupProbeActor({ directory: root, rootIdentity, ownerSha256: frozen.owner.sha256,
    writeCheckpoint(stage, metadata) { return progress.write(stage, metadata) } })
  actorReturned = true
  actorReceipt = put('parent-result.json', Buffer.from(JSON.stringify(actorResult) + '\n'), 524288)
  if (actorResult.success !== true) throw new Error('The one permitted setup probe was unsuccessful')
} catch (reason) { fail(reason) }
finally {
  try {
    copiesCurrent()
    after = dependenciesCurrent(plan.config)
    pinned(selfPin); pinned(plan.freezer)
    pinned(frozen.sums); pinned(frozen.externalSums)
    rootCurrent()
    afterCustodyPassed = true
  } catch (reason) { fail(reason) }
}
const success = !failed && beforeCustodyPassed && afterCustodyPassed && actorReturned &&
  actorResult?.success === true && actorResult.quiescent === true && actorResult.closed === true &&
  actorResult.temporaryRemoved === true && actorResult.logDescriptorsClosed === true
const terminal = { schemaVersion: 1, kind: 'owned-full-recipe-setup-probe-terminal', owner: frozen.owner,
  launcher: selfPin, sourceHead: plan.sourceHead, attempt, actorInvoked, actorReturned, actorReceipt,
  before, after, success, quiescent: actorResult?.quiescent ?? false,
  actorSuccess: actorResult?.success ?? false, childClosed: actorResult?.closed ?? false,
  setupSucceeded: actorResult?.childResult?.setupSucceeded ?? false,
  fixtureRemoved: actorResult?.childResult?.fixtureState?.removed ?? false,
  forcedStop: actorResult?.forcedStop ?? false,
  sourceAndDependencyChecksPassedBeforeAndAfter: beforeCustodyPassed && afterCustodyPassed,
  failureReport: failed ? describeFullSetupFailure(firstFailure) : null, diagnostics,
  comparisonInvoked: actorResult?.childResult?.comparisonInvoked ?? null,
  digestJobsInvoked: typeof actorResult?.childResult?.unexpectedDigestCalls === 'number' ? actorResult.childResult.unexpectedDigestCalls !== 0 : null,
  measureInvoked: typeof actorResult?.childResult?.unexpectedMeasureCalls === 'number' ? actorResult.childResult.unexpectedMeasureCalls !== 0 : null,
  nativeAddonLoaded: actorResult?.childResult?.nativeAddonLoaded ?? null,
  performanceMeasured: actorResult?.childResult?.performanceMeasured ?? null, fixtureSeedClockNotSeparatelyInstrumented: true,
  parentFixtureCleanupAuthority: false, noAutomaticRetry: true, completeRuntimeClosureClaimed: false,
  packageOriginAuthenticationEstablished: false, fullGoalComplete: false }
const terminalReceipt = put('terminal.json', Buffer.from(JSON.stringify(terminal) + '\n'))
process.exitCode = success ? 0 : 9
console.log(JSON.stringify({ root, ownerSha256: frozen.owner.sha256, terminal: terminalReceipt,
  actorReceipt, success, actorInvoked, actorReturned, quiescent: terminal.quiescent,
  childClosed: terminal.childClosed, setupSucceeded: terminal.setupSucceeded, fixtureRemoved: terminal.fixtureRemoved,
  sourceAndDependencyChecksPassedBeforeAndAfter: terminal.sourceAndDependencyChecksPassedBeforeAndAfter,
  noAutomaticRetry: true, fullGoalComplete: false }))
