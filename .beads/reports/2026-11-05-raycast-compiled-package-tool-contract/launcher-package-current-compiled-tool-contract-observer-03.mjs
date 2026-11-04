const routeStartedAt = process.hrtime.bigint()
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

const gitConfig={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}};
const gitEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'};
const gitBase=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath=/dev/null','-c','core.attributesFile=/dev/null','-c','core.pager=cat','-c','color.ui=false'];
function checkGitConfig(){const f=checkedFile(gitConfig.path,65536);assert.equal(f.bytes,gitConfig.bytes);assert.equal(f.sha256,gitConfig.sha256);assert.deepEqual(f.identity,gitConfig.identity)}
function git(args,maxBuffer=65536,extraEnv={}){checkGitConfig();const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:{...gitEnvironment,...extraEnv},maxBuffer,timeout:30000});checkGitConfig();return result}



const scopePin = {"name":"launcher-package-current-compiled-tool-contract-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-tool-contract-scope-01.json","bytes":10131,"sha256":"2b611cf8ac8346aa1c9bbfc0b5bd2f1a643bf1bb16cccd2d29fb9b41b364c3c1","identity":{"dev":"16777234","ino":"522046503","uid":"501","mode":"33152","size":"10131","mtimeNs":"1793814406405136292","ctimeNs":"1793814406405136292"}}
function ownPinned(pin, retain=false) {
  assert.ok(pin.path.startsWith(work + '/'))
  const f = checkedFile(pin.path, 65536, retain)
  assert.equal(f.bytes, pin.bytes)
  assert.equal(f.sha256, pin.sha256)
  assert.deepEqual(f.identity, pin.identity)
  return f
}
const cfg = JSON.parse(ownPinned(scopePin,true).content)
assert.equal(cfg.schema, 'current-compiled-darwin-route-contract-readonly-scope/v1')
assert.equal(cfg.head, '2dfb50c2a4012126cc6d8816f961dba42f959b8c')
assert.equal(cfg.task, 'tockteam-qwzg.10.5.12.13')
assert.equal(cfg.packages.length, 2)
assert.equal(cfg.compiledLeaves.length, 8)
assert.deepEqual(cfg.limits, { files: 10, compiledLeaves: 8, retainedPerFile: 65536, sourceBodyBytes: 524288, parentDirectories: 16, deadlineMs: 20000 })
assert.deepEqual(Object.fromEntries(Object.entries(process.env)), {
  HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C',
  NODE_DISABLE_COMPILE_CACHE: '1', __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52',
})
assert.equal(process.platform, 'darwin')
assert.equal(process.arch, 'arm64')
const fixedNodePin = {dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
assert.equal(realpathSync(process.execPath), process.execPath)
assert.deepEqual(full(lstatSync(process.execPath, {bigint:true})), fixedNodePin)
for (const p of cfg.sourceMetadataReferences) ownPinned(p)
const coreFile = ownPinned(cfg.reader,true)
const { readPinnedFileSpan } = await import(pathToFileURL(cfg.reader.path).href)
assert.equal(typeof readPinnedFileSpan, 'function')
assert.equal(hash(coreFile.content), cfg.reader.sha256)
ownPinned(cfg.reader)

const directories = new Map(), sourceFiles = [], copies = []
const state = { phase: 'before-current-tool-io', failed: false, guardCalls: 0, fileMetadataCount: 0,
  payloadBytes: 0, payloadReadCalls: 0, successfulClosedReceipts: 0, expectedWholeHashesMatched: 0,
  compiledFirstObservationHashes: 0, unknownBodyBytesOnFailedRead: false }
function deadline() {
  assert.ok(process.hrtime.bigint() - routeStartedAt <= BigInt(cfg.limits.deadlineMs) * 1000000n, 'Compiled tool observation deadline exceeded')
}
function safeDirectory(path, expected) {
  deadline()
  const stat = lstatSync(path, {bigint:true})
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (stat.mode & 0o022n) === 0n)
  const identity = full(stat)
  if (expected) assert.deepEqual(identity, expected)
  assert.equal(realpathSync(path), path)
  assert.deepEqual(full(lstatSync(path, {bigint:true})), identity)
  deadline()
  return identity
}
function checkWork() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
}
function registerDirectory(path, expected, authority) {
  guardSources()
  if (directories.has(path)) {
    if (expected) assert.deepEqual(directories.get(path).identity, expected)
    safeDirectory(path, directories.get(path).identity)
    return
  }
  assert.ok(directories.size < cfg.limits.parentDirectories)
  assert.ok(path === repo || directories.has(dirname(path)), 'Parent must be admitted before a child directory')
  const identity = safeDirectory(path, expected)
  directories.set(path, {path, identity, authority, identityRecordedBeforeObservation: !!expected, firstObservedNow: !expected})
  guardSources()
}
function checkFileMetadata(file) {
  deadline()
  assert.ok(directories.has(dirname(file.path)))
  const stat = lstatSync(file.path, {bigint:true})
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && stat.nlink === 1n && (stat.mode & 0o022n) === 0n)
  assert.deepEqual(full(stat), file.identity)
  assert.equal(realpathSync(file.path), file.path)
  assert.deepEqual(full(lstatSync(file.path, {bigint:true})), file.identity)
  deadline()
}
function guardSources() {
  assert.equal(state.failed, false)
  state.guardCalls++
  deadline()
  checkWork()
  assert.deepEqual(full(lstatSync(process.execPath, {bigint:true})), fixedNodePin)
  for (const d of directories.values()) safeDirectory(d.path, d.identity)
  for (const f of sourceFiles) checkFileMetadata(f)
  deadline()
}
function recordFile(path, expected, outputName, authority, packageName) {
  guardSources()
  assert.ok(sourceFiles.length < cfg.limits.files)
  assert.ok(directories.has(dirname(path)))
  assert.ok(!sourceFiles.some(f => f.path === path || f.outputName === outputName))
  deadline()
  const stat = lstatSync(path, {bigint:true})
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && stat.nlink === 1n && (stat.mode & 0o022n) === 0n)
  const identity = full(stat), bytes = Number(stat.size)
  assert.ok(Number.isSafeInteger(bytes) && bytes >= 0 && bytes <= cfg.limits.retainedPerFile, 'Required tool leaf is oversized')
  if (expected) {
    assert.deepEqual(identity, expected.identity)
    assert.equal(bytes, expected.bytes)
  }
  assert.equal(realpathSync(path), path)
  assert.deepEqual(full(lstatSync(path, {bigint:true})), identity)
  const file = {path, bytes, identity, outputName, authority, package:packageName, ...(expected ? {sha256:expected.sha256} : {})}
  sourceFiles.push(file)
  state.fileMetadataCount++
  guardSources()
  deadline()
  return file
}
let errorNodesRemaining = 4
function boundedError(error, depth=0) {
  if (!error || depth > 2 || errorNodesRemaining-- <= 0) return null
  return {name:String(error.name).slice(0,64),code:error.code === undefined ? null : String(error.code).slice(0,64),
    message:String(error.message).slice(0,512),stack:String(error.stack ?? '').slice(0,1024),
    cause:error.cause ? boundedError(error.cause,depth+1) : null,
    errors:error instanceof AggregateError ? Array.from(error.errors).slice(0,2).map(e=>boundedError(e,depth+1)) : []}
}
function routeGit(args) {
  deadline()
  checkGitConfig()
  const result = execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout:5000})
  checkGitConfig()
  deadline()
  return result
}
let failure = null
try {
  deadline()
  const outputNames = [
    'launcher-package-current-compiled-tool-contract-result-03.json',
    ...cfg.packages.map(p=>'launcher-package-current-tool-'+p.name+'-manifest-01.json'),
    ...cfg.compiledLeaves.map(l=>l.outputName),
  ]
  assert.equal(outputNames.length,11)
  assert.equal(new Set(outputNames).size,11)
  for(const name of outputNames) {
    assert.ok(typeof name==='string' && !name.includes('/') && !name.includes('\\n'))
    checkWork()
    assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
  }
  deadline()
  assert.equal(routeGit(['rev-parse','HEAD']).toString().trim(), cfg.head)
  assert.equal(routeGit(['symbolic-ref','--short','HEAD']).toString().trim(), 'main')
  assert.equal(routeGit(['status','--porcelain=v1','-z','--untracked-files=normal']).length, 0)
  deadline()
  for (const d of cfg.knownDirectories) registerDirectory(d.path, d.identity, 'recorded-full7')
  state.phase = 'tool-parent-and-root-metadata'
  const pnpm = repo + '/node_modules/.pnpm'
  for (const p of cfg.packages) {
    assert.ok(p.path.startsWith(pnpm + '/'))
    const parts = p.path.slice(pnpm.length + 1).split('/')
    assert.equal(parts.length, 3)
    assert.equal(parts[1], 'node_modules')
    assert.equal(parts[2], p.name)
    registerDirectory(pnpm + '/' + parts[0], null, 'run-only-first-observation')
    registerDirectory(pnpm + '/' + parts[0] + '/node_modules', null, 'run-only-first-observation')
    registerDirectory(p.path, p.identity, 'recorded-full7')
  }
  state.phase = 'manifest-metadata-before-code-paths'
  for (const p of cfg.packages) {
    assert.equal(p.manifest.path, p.path + '/package.json')
    recordFile(p.manifest.path, p.manifest, 'launcher-package-current-tool-' + p.name + '-manifest-01.json', 'recorded-full7-and-sha256', p.name)
  }
  guardSources()
  state.phase = 'compiled-leaf-run-only-metadata'
  for (const leaf of cfg.compiledLeaves) {
    const p = cfg.packages.find(p => p.name === leaf.package)
    assert.ok(p)
    const parts = leaf.relativePath.split('/')
    assert.ok(parts.length >= 2 && parts.every(s=>/^[A-Za-z][A-Za-z0-9.]*$/.test(s) && s !== '.' && s !== '..'))
    assert.equal(parts[0], 'out')
    let parent = p.path
    for (const segment of parts.slice(0,-1)) {
      parent += '/' + segment
      registerDirectory(parent, null, 'run-only-first-observation')
    }
    recordFile(p.path + '/' + leaf.relativePath, null, leaf.outputName, 'run-only-first-observation-no-historical-body-hash', p.name)
  }
  assert.equal(sourceFiles.length, cfg.limits.files)
  const plannedBytes = sourceFiles.reduce((n,f)=>n+f.bytes,0)
  assert.ok(plannedBytes <= cfg.limits.sourceBodyBytes)
  for (const f of sourceFiles) {
    checkWork()
    assert.throws(()=>lstatSync(join(work,f.outputName)), {code:'ENOENT'})
  }
  guardSources()
  state.phase = 'one-full-retained-read-per-tool-leaf'
  for (const file of sourceFiles) {
    guardSources()
    const pin = {path:file.path,bytes:file.bytes,identity:file.identity,...(file.sha256 ? {sha256:file.sha256} : {})}
    const range = {start:0,endExclusive:file.bytes,bytes:file.bytes,mode:'retained',chunkBytes:65536}
    let receipt
    try {
      receipt = readPinnedFileSpan({sourcePin:pin,range,byteBudget:file.bytes,guardSource:guardSources,
        ...(file.sha256 ? {expectedSpanSha256:file.sha256} : {})})
    } catch (error) {
      state.unknownBodyBytesOnFailedRead = true
      throw error
    }
    assert.ok(Buffer.isBuffer(receipt.content))
    assert.equal(receipt.bytes,file.bytes)
    assert.equal(receipt.content.length,file.bytes)
    assert.equal(hash(receipt.content),receipt.sha256)
    assert.equal(receipt.sourceClosed,true)
    assert.equal(receipt.sourceIdentityMatched,true)
    assert.equal(receipt.sourcePinDigestVerifiedByThisRead,false)
    state.successfulClosedReceipts++
    state.payloadBytes += receipt.bytes
    state.payloadReadCalls += receipt.readCalls
    if (file.sha256) {
      assert.equal(receipt.expectedSpanDigestMatched,true)
      state.expectedWholeHashesMatched++
      const decoded = receipt.content.toString('utf8')
      assert.ok(Buffer.from(decoded).equals(receipt.content))
      const manifest = JSON.parse(decoded)
      const p = cfg.packages.find(p=>p.name===file.package)
      assert.equal(manifest.name,p.name)
      assert.equal(manifest.version,p.version)
      assert.equal(manifest.main,p.expectedMain)
    } else {
      assert.equal(receipt.expectedSpanDigestMatched,null)
      state.compiledFirstObservationHashes++
    }
    guardSources()
    const copy = saveNew(file.outputName,receipt.content)
    assert.equal(copy.sha256,receipt.sha256)
    copies.push({source:{...file,observedSha256:receipt.sha256},
      receipt:{...receipt,content:null,contentRetainedByReader:true,contentRehashedBeforeSaving:true},
      copy,claim:file.sha256 ? 'Current contents match the recorded manifest SHA-256' : 'First observed current compiled contents; no historical or published-artifact correspondence claim'})
    deadline()
  }
  assert.equal(state.payloadBytes,plannedBytes)
  assert.equal(state.successfulClosedReceipts,10)
  assert.equal(state.expectedWholeHashesMatched,2)
  assert.equal(state.compiledFirstObservationHashes,8)
  guardSources()
  assert.equal(routeGit(['rev-parse','HEAD']).toString().trim(),cfg.head)
  assert.equal(routeGit(['status','--porcelain=v1','-z','--untracked-files=normal']).length,0)
  deadline()
  state.phase = 'complete'
} catch (error) {
  state.failed = true
  failure = boundedError(error)
}
checkWork()
const result = {schema:'current-compiled-darwin-route-contract-observation/v1',scopePin,head:cfg.head,
  directories:Array.from(directories.values()),sourceFiles,copies,state,error:failure,
  elapsedNs:String(process.hrtime.bigint()-routeStartedAt),
  currentCompiledToolLeafObservationPendingCallerTerminal:!state.failed,
  plannedMaximumBodyPassesPerFile:1,currentPackageCodeEvaluated:false,namespaceEnumerated:false,
  noBeyondRangeEofProbe:true,exactSizeFullRangeAndFull7SealsUsed:true,
  sourceCorrespondenceToOfficialPublishedArtifactVerified:false,
  completeRuntimeImportClosureEstablished:false,npmAttestationSignaturesCryptographicallyVerified:false,
  genericCoreSourcePinDigestFlagStillFalse:true,policyAccepted:false,
  toolExecutionAdmitted:false,sourcePayloadProvenanceAttested:false,physicalClosureAdmitted:false,
  copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
const resultPin = saveNew('launcher-package-current-compiled-tool-contract-result-03.json',JSON.stringify(result,null,2)+'\n')
checkWork()
const workFd = openSync(work,constants.O_RDONLY | constants.O_NOFOLLOW)
const syncErrors = []
try {fsyncSync(workFd)} catch(error) {syncErrors.push(error)}
try {closeSync(workFd)} catch(error) {syncErrors.push(error)}
if(syncErrors.length===1)throw syncErrors[0]
if(syncErrors.length>1)throw new AggregateError(syncErrors,'Own work directory sync/close failed')
checkWork()
console.log(JSON.stringify({resultPin,failed:state.failed,policyAccepted:false,actualPackageOwnerGo:false}))
if(state.failed)process.exitCode=1
