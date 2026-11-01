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

const config = {"frozen":{"root":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex","rootPin":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex","dev":16777234,"ino":521634778,"uid":501,"mode":16832},"sourcePin":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/sources","dev":16777234,"ino":521634779,"uid":501,"mode":16832},"parent":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work","dev":16777234,"ino":520230562,"uid":501,"mode":16877},"fixtureParent":{"path":"/Users/taowang/projects/tockteam/.cache","dev":16777234,"ino":2089500,"uid":501,"mode":16877},"owner":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/owner.json","name":"owner.json","bytes":39681,"sha256":"32ef69748f6550d534388bdf1c78ef7943dfa7f30d7d0f34b57d1e2129d914fb","identity":{"dev":"16777234","ino":"521634806","uid":"501","mode":"33152","size":"39681","mtimeNs":"1793567387778228417","ctimeNs":"1793567387778228417"}},"sums":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/SHA256SUMS","name":"SHA256SUMS","bytes":2973,"sha256":"2e6a6d931cdf1e7e931aa11fca59b01d8b3df988e8e60f0c0748b5ad9b338251","identity":{"dev":"16777234","ino":"521634807","uid":"501","mode":"33152","size":"2973","mtimeNs":"1793567387782236179","ctimeNs":"1793567387782236179"}},"externalSums":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/EXTERNAL-SHA256SUMS","name":"EXTERNAL-SHA256SUMS","bytes":6323,"sha256":"739405058275567b8e3840fd38ad077352c535ff7e13174ff9c2bfc79d2fb2d8","identity":{"dev":"16777234","ino":"521634808","uid":"501","mode":"33152","size":"6323","mtimeNs":"1793567387785043433","ctimeNs":"1793567387785043433"}},"freezer":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/freeze-saved-menu-full-setup-probe-01.mjs","bytes":27809,"sha256":"cde652c62f187e548a13a227a79e9a1e77cf25cae17fe2581669ae25e03c1525","identity":{"dev":"16777234","ino":"521634753","uid":"501","mode":"33152","size":"27809","mtimeNs":"1793567372317693407","ctimeNs":"1793567372317693407"}},"copiedSources":26,"localChecksumEntries":27,"externalChecksumEntries":40,"dependenciesMatchedBeforeAndAfterFreeze":true,"probeInvoked":false,"fullGoalComplete":false},"terminalSummary":{"root":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex","ownerSha256":"32ef69748f6550d534388bdf1c78ef7943dfa7f30d7d0f34b57d1e2129d914fb","terminal":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/terminal.json","bytes":3642,"sha256":"487938d73b6c74ef6c69ad99ed6446b2715a0cf733e3b8c21684d375b21f66c7","identity":{"dev":"16777234","ino":"521666231","uid":"501","mode":"33152","size":"3642","mtimeNs":"1793567839125967515","ctimeNs":"1793567839125967515"}},"actorReceipt":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/parent-result.json","bytes":13534,"sha256":"cac2ff9f0475a0777c455c542aab1160cbff864cf34216872ba2138f3c1fe259","identity":{"dev":"16777234","ino":"521666223","uid":"501","mode":"33152","size":"13534","mtimeNs":"1793567838972708215","ctimeNs":"1793567838972708215"}},"success":false,"actorInvoked":true,"actorReturned":true,"quiescent":true,"childClosed":true,"setupSucceeded":false,"fixtureRemoved":true,"sourceAndDependencyChecksPassedBeforeAndAfter":true,"noAutomaticRetry":true,"fullGoalComplete":false},"rootGo":{"name":"saved-menu-full-setup-probe-root-go-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-root-go-01.json","bytes":29824,"sha256":"d7d39ca7031c072a12e409bd9140a45b09d8fb50ab91ed14aa3c45ca8cc394ab","identity":{"dev":"16777234","ino":"521635070","uid":"501","mode":"33152","size":"29824","mtimeNs":"1793567762207534964","ctimeNs":"1793567762207534964"}},"review":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-launch-review-02.json","bytes":9588,"sha256":"800ec969d1f8ac72a8140bb5d379c35057bd17ec108341451a26feeba040d680","identity":{"dev":"16777234","ino":"521635013","uid":"501","mode":"33152","size":"9588","mtimeNs":"1793567716426725423","ctimeNs":"1793567716426725423"}},"launcher":{"name":"saved-menu-full-setup-probe-launch-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-launch-02.mjs","bytes":18027,"sha256":"c352f2c5b56ed1a412ae83147ae6b088cd2f5bcfa947234e079986588df612eb","identity":{"dev":"16777234","ino":"521634946","uid":"501","mode":"33152","size":"18027","mtimeNs":"1793567548801265713","ctimeNs":"1793567548801265713"}},"originalNativeApiReturns":{"initial":{"chunk_id":"51770e","wall_time_seconds":1.002245625,"session_id":76398,"original_token_count":0,"output":""},"polls":[{"chunk_id":"cade38","wall_time_seconds":5.001049041,"session_id":76398,"original_token_count":0,"output":""},{"chunk_id":"1e4587","wall_time_seconds":5.003212083,"session_id":76398,"original_token_count":0,"output":""}],"terminal":{"chunk_id":"73ba48","wall_time_seconds":0.000005417,"exit_code":9,"original_token_count":293,"output":"{\"root\":\"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex\",\"ownerSha256\":\"32ef69748f6550d534388bdf1c78ef7943dfa7f30d7d0f34b57d1e2129d914fb\",\"terminal\":{\"path\":\"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/terminal.json\",\"bytes\":3642,\"sha256\":\"487938d73b6c74ef6c69ad99ed6446b2715a0cf733e3b8c21684d375b21f66c7\",\"identity\":{\"dev\":\"16777234\",\"ino\":\"521666231\",\"uid\":\"501\",\"mode\":\"33152\",\"size\":\"3642\",\"mtimeNs\":\"1793567839125967515\",\"ctimeNs\":\"1793567839125967515\"}},\"actorReceipt\":{\"path\":\"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-probe-01.noindex/parent-result.json\",\"bytes\":13534,\"sha256\":\"cac2ff9f0475a0777c455c542aab1160cbff864cf34216872ba2138f3c1fe259\",\"identity\":{\"dev\":\"16777234\",\"ino\":\"521666223\",\"uid\":\"501\",\"mode\":\"33152\",\"size\":\"13534\",\"mtimeNs\":\"1793567838972708215\",\"ctimeNs\":\"1793567838972708215\"}},\"success\":false,\"actorInvoked\":true,\"actorReturned\":true,\"quiescent\":true,\"childClosed\":true,\"setupSucceeded\":false,\"fixtureRemoved\":true,\"sourceAndDependencyChecksPassedBeforeAndAfter\":true,\"noAutomaticRetry\":true,\"fullGoalComplete\":false}\n"}}}
const plan = JSON.parse(pinned(config.frozen.owner).content), root = config.frozen.root
assert.deepEqual(directoryPin(root, true), config.frozen.rootPin)
assert.deepEqual(directoryPin(plan.sourceDirectory, true), config.frozen.sourcePin)
const terminal = JSON.parse(pinned(config.terminalSummary.terminal).content)
const parent = JSON.parse(pinned(config.terminalSummary.actorReceipt).content)
const child = parent.childResult, fixture = child.fixtureState
assert.equal(config.originalNativeApiReturns.terminal.exit_code, 9)
assert.deepEqual(JSON.parse(config.originalNativeApiReturns.terminal.output), config.terminalSummary)
assert.deepEqual(terminal.owner, config.frozen.owner)
assert.deepEqual(terminal.actorReceipt, config.terminalSummary.actorReceipt)
assert.equal(terminal.sourceAndDependencyChecksPassedBeforeAndAfter, true)
assert.equal(terminal.success, false); assert.equal(parent.success, false); assert.equal(child.success, false)
assert.equal(terminal.actorInvoked, true); assert.equal(terminal.actorReturned, true)
assert.equal(parent.terminal.code, 9); assert.equal(parent.terminal.signal, null)
for (const key of ['released','exited','closed','quiescent','temporaryCreated','temporaryRemoved','listenersRemoved','logDescriptorsClosed',
  'releaseCallbackRetired','stopCallbackRetired','deliveryObserversSettled']) assert.equal(parent[key], true, key)
assert.equal(parent.forcedStop, false); assert.equal(parent.stopControlSent, false)
assert.equal(parent.releaseCallbackCount, 1); assert.equal(parent.releaseStatus, 'fulfilled')
assert.equal(parent.stopCallbackCount, 0); assert.equal(parent.stopStatus, 'not-created')
assert.equal(parent.parentDrainStatus, 'rejected'); assert.equal(parent.parentDrainSummary, null)
assert.deepEqual(parent.retainedLogDescriptors, [])
assert.equal(parent.cleanupFailureCount, 0); assert.deepEqual(parent.cleanupFailureReports, [])
assert.equal(parent.stdoutTruncated, false); assert.equal(parent.stderrTruncated, false); assert.equal(parent.stdoutParsingFailed, false)
assert.equal(parent.parentPerformsFixtureCleanup, false)
assert.equal(parent.processQueries.length, 1)
const { rawSha256, ...queried } = parent.processQueries[0]
assert.deepEqual(queried, parent.capturedActor)
assert.equal(queried.pid, parent.identity.childPid); assert.equal(queried.pid, parent.capturedPid)
assert.equal(queried.parentPid, parent.identity.parentPid); assert.equal(queried.uid, 501)
assert.match(rawSha256, /^[a-f0-9]{64}$/u)
assert.equal(queried.command, [plan.config.runtime.path, join(plan.sourceDirectory,'saved-menu-full-setup-probe-child-05.mjs'),
  config.frozen.owner.sha256, parent.identity.channelId].join(' '))
for (const row of plan.copies) { pinned(row.copy); pinned(row.original) }
pinned(config.rootGo); pinned(config.review); pinned(config.launcher)
const dependenciesAfterAnalysis = dependenciesCurrent(plan.config)
const stdout = pinned(parent.stdout), stderr = checkedFile(parent.stderr.path, 8192)
assert.equal(stderr.bytes, 0); assert.equal(stderr.sha256, parent.stderr.sha256); assert.deepEqual(stderr.identity, parent.stderr.identity)
assert.equal(stdout.bytes, 39090); assert.equal(parent.stderrBytes, 0)
for (const log of [parent.stdout,parent.stderr]) { assert.equal(log.closed,true); assert.equal(log.verifiedContents,true) }
assert.equal(stdout.content.at(-1),10)
assert.ok(Buffer.from(stdout.content.toString('utf8')).equals(stdout.content))
const frames = stdout.content.toString('utf8').slice(0,-1).split('\n').map(text => {
  assert.ok(Buffer.byteLength(text) <= 65536)
  return JSON.parse(text)
})
assert.deepEqual(frames.map(frame => frame.event), ['full-setup-root-selected',
  'full-setup-seed-progress','full-setup-seed-progress','full-setup-seed-progress','full-setup-seed-progress',
  'full-setup-work-settled','full-setup-fixture-disposal','full-setup-resource-chunk','full-setup-resource-chunk','full-setup-probe-child-result'])
for (const frame of frames) for (const key of ['phase','childPid','parentPid','ownerSha256','channelId']) assert.equal(frame[key],parent.identity[key])
assert.deepEqual(frames[0],parent.rootLocator); assert.deepEqual(frames[5],parent.workSettled)
assert.deepEqual(frames[6],parent.fixtureDisposal); assert.deepEqual(frames[9],child)
assert.equal(parent.rootLocator.cleanupAuthority,false); assert.equal(parent.fixtureDisposal.cleanupAuthority,false)
assert.deepEqual(frames.slice(1,5).map(frame=>frame.keyedInstallations),[8,16,24,32])
assert.deepEqual(parent.seedProgress,[8,16,24,32])
assert.equal(child.seedProgressCount,4); assert.equal(child.consoleBridgeInstalled,true); assert.equal(child.consoleBridgeRestored,true)
assert.equal(parent.workSettled.workActive,false); assert.equal(parent.workSettled.cleanupStarted,false)
assert.equal(parent.workSettled.progressDrainStarted,false); assert.equal(parent.fixtureDisposal.progressDrainStarted,false)
const chunks=frames.filter(frame=>frame.event==='full-setup-resource-chunk')
assert.deepEqual(chunks.map(frame=>({chunkIndex:frame.chunkIndex,records:frame.records.length})),parent.resourceChunks)
const resources=chunks.flatMap(frame=>frame.records),resourceBytes=Buffer.from(JSON.stringify(resources))
assert.equal(resources.length,84); assert.equal(resourceBytes.length,30391)
assert.equal(hash(resourceBytes),'e4ad3738f2d82322e36f71c1e8134bc7de9afe56d4e9bef0000e8c8a4a5ae437')
assert.equal(resources.filter(row=>row.passed).length,83)
assert.equal(resources.at(-1).issues,'Free memory below 512 MiB'); assert.equal(resources.at(-1).freeMemory,465174528)
const resourceEvidence={records:84,passed:83,bytes:resourceBytes.length,sha256:hash(resourceBytes),firstFailed:resources.at(-1)}
assert.deepEqual(child.resourceEvidence,resourceEvidence); assert.deepEqual(child.guardState.resourceEvidence,resourceEvidence)
const resourceSource=plan.copies.find(row=>row.copy.name==='saved-menu-snapshot-resources.mjs').copy
pinned(resourceSource)
const {createSnapshotResourceBoundary}=await import(pathToFileURL(resourceSource.path).href)
let savedValues,readerCalls=0,expectedRefusals=0
const fields=['availableMemory','constrainedMemory','freeMemory','totalMemory','rss','heapTotal','heapUsed','external','arrayBuffers','diskFreeBytes']
const policy=createSnapshotResourceBoundary({readResources(){readerCalls++;return savedValues}})
for (const row of resources) {
  savedValues=Object.fromEntries(fields.map(name=>[name,row[name]]))
  if(row.passed) assert.deepEqual(policy.check(row.stage),row)
  else {let refusal;try{policy.check(row.stage)}catch(reason){refusal=reason}
    assert.ok(refusal);assert.equal(refusal.code,'SNAPSHOT_RESOURCE_REFUSED');assert.deepEqual(refusal.record,row);expectedRefusals++}
}
assert.equal(readerCalls,84);assert.equal(expectedRefusals,1);assert.deepEqual(policy.snapshots(),resources)
assert.equal(parent.resourceHistory,null) // Parent's positive-only join was correctly not published.
assert.equal(child.failureReport.codePrefix,'SNAPSHOT_RESOURCE_REFUSED')
assert.equal(Buffer.from(child.failureReport.prefixBase64,'base64').toString('utf8'),'Snapshot resource boundary refused')
const guard=child.guardState
assert.equal(guard.actualHostResourcesRead,true);assert.equal(guard.resourceReaderIsSynthetic,false)
assert.equal(guard.observationClockIsSynthetic,false);assert.equal(guard.resourceReads,84)
assert.equal(guard.clockReads,10499);assert.equal(guard.setupCurrentnessCalls,10496)
assert.equal(guard.deadline.passed,true);assert.equal(guard.deadline.setupBudgetMs,2700000);assert.equal(guard.deadline.overallBudgetMs,3600000)
assert.ok(guard.deadline.elapsedMs>=0&&guard.deadline.elapsedMs<2700000)
assert.equal(guard.disposalCounterProofs.length,1)
assert.deepEqual(guard.disposalCounterProofs[0].before,guard.disposalCounterProofs[0].after)
assert.equal(guard.disposalCounterProofs[0].passed,true)
assert.equal(guard.parityComplete,false);assert.equal(guard.completedCases,0)
for(const key of ['attempted','fixtureCreated','sealed','restored','disposed','removed','fullBuilderImportAttempted','fullBuilderImported','completePriorReceipt'])assert.equal(fixture[key],true,key)
assert.equal(fixture.ready,false);assert.equal(fixture.failed,true);assert.equal(fixture.workActive,false)
assert.equal(fixture.receiptSource,'witness-complete')
assert.equal(fixture.openMenus,0);assert.equal(fixture.comparison,null)
assert.deepEqual(fixture.witness,{failed:false,restored:true,openDescriptors:0,openFileHandles:0,pendingOperations:0})
assert.deepEqual(fixture.receiptSummary.totals,{files:15335,directories:163,bytes:2012805321,symlinks:0})
assert.equal(fixture.removedBytes,2012805321);assert.equal(child.disposalResult.bytes,fixture.removedBytes)
assert.equal(child.disposalResult.removed,true);assert.equal(child.disposalResult.root,fixture.root)
assert.equal(fixture.root,parent.rootLocator.fixtureRoot);assert.equal(fixture.root,parent.workSettled.fixtureRoot)
assert.deepEqual(parent.fixtureDisposal.fixtureState,fixture);assert.deepEqual(parent.fixtureDisposal.disposalResult,child.disposalResult)
assert.deepEqual(child.cleanupFailureReports,[]);assert.deepEqual(parent.fixtureDisposal.cleanupFailureReports,[])
assert.equal(fixture.ports.digestCalls,0);assert.equal(fixture.ports.measureCalls,0)
for(const key of ['unexpectedDigestCalls','unexpectedMeasureCalls','unexpectedAddonLoads','progressPending','controlPending'])assert.equal(child[key],0,key)
for(const key of ['coalescerDrainSettled','clientDrainSettled','clientDrainedSuccessfully','ipcListenerCleanupComplete','nativeAddonGuardRetainedUntilExit','outputErrorGuardRetainedUntilExit'])assert.equal(child[key],true,key)
assert.equal(child.comparisonInvoked,false);assert.equal(child.nativeAddonLoaded,false);assert.equal(child.performanceMeasured,false)
assert.equal(child.transportFailed,false);assert.equal(child.parentStopObserved,false)
assert.equal(child.controlCallbacks,2);assert.equal(child.progressCallbacks,8)
assert.deepEqual(child.progress,{observations:8,requestsStarted:8,requestsCompleted:8,coalesced:0,inFlight:false,queued:false,draining:true,drained:true,failed:false})
assert.deepEqual(child.clientSummary,{requestsAcknowledged:8,lastCheckpointSequence:7})
for(const key of ['acknowledgementSends','acknowledgementCallbacks','deliveryCount'])assert.equal(parent[key],8,key)
assert.equal(parent.outcome.type,'setup-interrupted');assert.equal(parent.outcome.setupSucceeded,false)
assert.equal(parent.outcome.fixtureRemoved,true);assert.equal(parent.outcome.requestsAcknowledged,8)
const checkpointFiles=parent.checkpointReceipts.map((row,index)=>{
 assert.equal(row.path,join(root,'snapshot-progress-'+String(index).padStart(3,'0')+'.json'))
 const file=checkedFile(row.path,65536);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256)
 const data=JSON.parse(file.content);assert.equal(data.sequence,index);assert.equal(data.ownerSha256,parent.identity.ownerSha256)
 assert.equal(data.metadata.workerRequestSequence,index);assert.equal(data.metadata.workerChannelId,parent.identity.channelId)
 assert.equal(data.metadata.workerChildPid,parent.identity.childPid)
 const reserved=['workerRequestSequence','workerRequestSha256','workerChannelId','workerChildPid']
 const metadata=Object.fromEntries(Object.keys(data.metadata).filter(key=>!reserved.includes(key)).sort().map(key=>[key,data.metadata[key]]))
 const identity=Object.fromEntries(['phase','childPid','parentPid','ownerSha256','rootDev','rootIno','rootUid','channelId'].map(key=>[key,parent.identity[key]]))
 assert.ok(data.stage.startsWith('worker-'))
 const request={schemaVersion:1,type:'snapshot-progress-request',...identity,requestSequence:index,stage:data.stage.slice(7),metadata}
 assert.equal(hash(JSON.stringify(request)+'\n'),data.metadata.workerRequestSha256)
 return{path:row.path,bytes:file.bytes,sha256:file.sha256,identity:file.identity,stage:data.stage,sequence:data.sequence}
})
assert.equal(checkpointFiles.length,8)
const expectedNames=['EXTERNAL-SHA256SUMS','SHA256SUMS','owner.json','sources','attempt-start.json','terminal.json','parent-result.json',
 'child-stdout.ndjson','child-stderr.txt',...checkpointFiles.map(row=>basename(row.path))].sort()
assert.deepEqual(readdirSync(root).sort(),expectedNames)
pinned(terminal.attempt);pinned(config.frozen.sums);pinned(config.frozen.externalSums)
assert.deepEqual(directoryPin(root,true),config.frozen.rootPin)
const record={schemaVersion:1,kind:'full-recipe-setup-probe-finite-resource-refusal',sourceHead:plan.sourceHead,
 owner:config.frozen.owner,rootGo:config.rootGo,review:config.review,launcher:config.launcher,
 terminal:config.terminalSummary.terminal,parentResult:config.terminalSummary.actorReceipt,
 originalNativeApiReturns:config.originalNativeApiReturns,originalNativeApiReturnCount:4,
 evidenceVerified:true,probeSucceeded:false,classification:'actual-resource-refusal-with-observed-creator-partial-cleanup',
 resourceEvidence,resourceRowsReplayed:84,expectedRefusals:1,resourceReplayUsesSavedValuesOnly:true,newHostResourceReads:0,
 frameCount:frames.length,seedProgress:parent.seedProgress,checkpointFiles,checkpointFull7CapturedAfterClose:true,
 stdout:parent.stdout,stderr:parent.stderr,actorQuiescent:true,actualChildCloseObserved:true,
 parentDrainStatus:parent.parentDrainStatus,allNativeCallbacksRetired:true,temporaryRemoved:true,
 creatorPartialReceipt:fixture.receiptSummary,creatorRemovedBytes:fixture.removedBytes,fixtureRootLocator:fixture.root,
 fixtureInspectedByAnalyzer:false,parentFixtureCleanupAuthority:false,partialReceiptIsNotFullSetupReadiness:true,
 setupReady:false,fullRecipeCompleted:false,generatedVariantStageReached:false,variantStageConclusionBasis:'Four of the required eight synchronous seed frames; unchanged owner awaits completed recipe before emitting variants.',
 comparisonInstantiated:false,parityComplete:false,completedCases:0,digestCalls:0,measureCalls:0,nativeAddonAttempts:0,
 nativeAddonLoaded:false,performanceMeasured:false,fixtureSeedClockNotSeparatelyInstrumented:true,
 sourceAndDependencyChecksPassedBeforeAndAfter:true,dependenciesAfterAnalysis,
 noAutomaticRetry:true,completeRuntimeClosureClaimed:false,packageOriginAuthenticationEstablished:false,fullGoalComplete:false}
const saved=saveNew('saved-menu-full-setup-probe-analysis-01.json',JSON.stringify(record)+'\n')
console.log(JSON.stringify({analysis:saved,evidenceVerified:true,probeSucceeded:false,resourceRecords:84,passedResources:83,
 creatorRemovedBytes:2012805321,checkpointFiles:8,frameCount:10,actorQuiescent:true,childClosed:true,fullGoalComplete:false}))
