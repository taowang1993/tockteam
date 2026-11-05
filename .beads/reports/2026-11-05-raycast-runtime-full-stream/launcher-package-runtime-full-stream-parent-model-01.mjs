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



const unknown='9'.repeat(64),name='x'.repeat(75)+'.json',p={name,path:work+'/'+name,bytes:65536,sha256:'f'.repeat(64),identity:{dev:'16777234',ino:unknown,uid:'501',mode:'33152',size:'65536',mtimeNs:unknown,ctimeNs:unknown}}
const chunk={schema:'runtime-full-own-stream-native-chunk/v1',phase:'driver',stream:'stdout',offset:262144,bytes:16000,sha256:'f'.repeat(64),encoding:'base64',data:'x'.repeat(Math.ceil(16000/3)*4)}
const stream={bytes:Number.MAX_SAFE_INTEGER,sha256:'f'.repeat(64),encoding:'base64',retainedBytes:262144,maximumRetainedNativeBytes:262144,completeNativeBytesRetained:false,pins:Array(17).fill(p)}
const raw={schema:'runtime-full-own-stream-parent-native/v1',phase:'driver',scope:p,code:p,review:p,parent:p,envelope:p,status:Number.MIN_SAFE_INTEGER,signal:'\0'.repeat(128),error:{name:'\0'.repeat(80),message:'\0'.repeat(1024),code:'\0'.repeat(128)},stdout:stream,stderr:stream,directChildTerminal:false,descendantQuiescenceIndependentlyAttested:false,parentOriginalPayloadQueries:0}
const expected={entries:292383,files:232813,directories:40739,symlinks:18831,fileBytes:2626608809},stats={files:8548,bytes:184549376,catalogs:11,indexes:342,shards:8192,events:333122,wireBytes:169241320},sourceStats={metadata:{files:1538,bytes:49770544,pages:32,shards:1503,records:351953},logical:{files:3695,bytes:119470776,pages:76,shards:3615,records:333122}}
const result={schema:'runtime-full-own-stream-parent-acceptance/v1',head:'f'.repeat(40),scope:p,driver:p,caller:p,parent:p,envelope:p,driverReview:p,callerReview:p,parentReview:p,driverNative:p,callerNative:p,returned:p,callerAcceptance:p,root:work+'/launcher-package-runtime-join-plan-XXXXXX',rootIdentity:{dev:'16777234',ino:unknown,uid:'501',mode:'16832',size:unknown,mtimeNs:unknown,ctimeNs:unknown},counts:expected,groups:Array(3).fill({runtimeRoot:null,...expected}),outputStats:stats,sourceStats,bothDirectChildrenTerminalStatus0:true,driverReceiptAuthenticatedBeforeCallerStart:true,onlyActualReturnedPinInjectedIntoCaller:true,nativeReturnAndSavedReceiptsMatched:true,descendantQuiescenceIndependentlyAttested:false,originalSourceOrPayloadOrCompletedTestsReplayed:false,originalRuntimePayloadBodyQueries:0,aliasesResolved:false,metadataCandidateOnly:true,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
const controlRecordBounds={nativeChunk:Buffer.byteLength(JSON.stringify(chunk)+'\n'),nativeRaw:Buffer.byteLength(JSON.stringify(raw)+'\n'),parentResult:Buffer.byteLength(JSON.stringify(result)+'\n')}
for(const n of Object.values(controlRecordBounds))assert.ok(Number.isSafeInteger(n)&&n>0&&n<=65536)
console.log(JSON.stringify({schema:'runtime-full-own-stream-parent-bounds/v1',controlRecordBounds,maximumRetainedNativeBytesPerStream:262144,maximumNativeChunkBytes:16000,maximumChunkCountPerStream:17,unknownInodeMtimeCtimeCharacters:64,unknownRootSizeCharacters:64,rootParentSourceNotExecuted:true,actualPackageOwnerGo:false,wholeGoalComplete:false}))
