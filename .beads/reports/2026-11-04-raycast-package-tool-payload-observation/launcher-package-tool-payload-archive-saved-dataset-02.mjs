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


const source={"name":"launcher-package-tool-payload-candidate-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-candidate-02.json","bytes":2493329,"sha256":"07732216ad6bf5aa031dc6cc7837c07ca761d54afb9ebc7aeaebeead2395b47d","identity":{"dev":"16777234","ino":"521940057","uid":"501","mode":"33152","size":"2493329","mtimeNs":"1793732056241559747","ctimeNs":"1793732056241559747"}},bindingPin={"name":"launcher-package-tool-payload-terminal-binding-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-terminal-binding-02.json","bytes":12830,"sha256":"cb26363599c7b004a5a3c20851e7994e2069f0535bc060d1bac1d700951c3d19","identity":{"dev":"16777234","ino":"521940164","uid":"501","mode":"33152","size":"12830","mtimeNs":"1793732284020650787","ctimeNs":"1793732284020650787"}},partLimit=60000,maxParts=64,maxCompressedBytes=source.bytes+65536,partPrefix='launcher-package-tool-payload-candidate-02.json.gz.part-',indexName='launcher-package-tool-payload-candidate-02-gzip-index-01.json',roundtripName='launcher-package-tool-payload-candidate-02-gzip-roundtrip-01.json';
assert.equal(source.path,join(work,'launcher-package-tool-payload-candidate-02.json'));assert.equal(source.bytes,2493329);assert.ok(source.bytes<=4194304&&maxCompressedBytes<=4194304);assert.equal(source.sha256,'07732216ad6bf5aa031dc6cc7837c07ca761d54afb9ebc7aeaebeead2395b47d');
function checkSource(){const f=checkedFile(source.path,4194304,false);assert.equal(f.bytes,source.bytes);assert.equal(f.sha256,source.sha256);assert.deepEqual(f.identity,source.identity);assert.equal(lstatSync(source.path,{bigint:true}).nlink,1n)}
const b=checkedFile(bindingPin.path,65536);assert.equal(b.bytes,bindingPin.bytes);assert.equal(b.sha256,bindingPin.sha256);assert.deepEqual(b.identity,bindingPin.identity);assert.equal(JSON.parse(b.content).finitePayloadObservationAccepted,true);checkSource();
for(const name of [indexName,roundtripName,...Array.from({length:maxParts},(_,i)=>partPrefix+String(i+1).padStart(2,'0'))])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
assert.equal(git(['rev-parse','HEAD']).toString().trim(),'b1ea68937ef77e491ee70f082998f1b4f6621ac2');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const {Readable}=await import('node:stream'),{pipeline}=await import('node:stream/promises'),{createGzip,createGunzip}=await import('node:zlib'),folder=directoryPin(work),rawDigest=createHash('sha256'),compressedDigest=createHash('sha256'),parts=[],pending=Buffer.alloc(partLimit);
let rawBytes=0,compressedBytes=0,used=0,eofChecks=0,sourceFdClosed=false,fd;
const errors=[];
function sourceGuard(){assert.deepEqual(directoryPin(work),folder);assert.deepEqual(full(lstatSync(source.path,{bigint:true})),source.identity);assert.deepEqual(full(fstatSync(fd,{bigint:true})),source.identity)}
function savePart(bytes){assert.ok(bytes.length>0&&bytes.length<=partLimit&&parts.length<maxParts);const name=partPrefix+String(parts.length+1).padStart(2,'0');parts.push(saveNew(name,bytes));assert.deepEqual(directoryPin(work),folder)}
async function* rawChunks(){const buffer=Buffer.alloc(65536);while(rawBytes<source.bytes){sourceGuard();const count=readSync(fd,buffer,0,Math.min(buffer.length,source.bytes-rawBytes),rawBytes);assert.ok(count>0);rawDigest.update(buffer.subarray(0,count));rawBytes+=count;yield Buffer.from(buffer.subarray(0,count))}sourceGuard();assert.equal(readSync(fd,Buffer.alloc(1),0,1,rawBytes),0);eofChecks++;sourceGuard()}
try{
 fd=openSync(source.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);sourceGuard();
 await pipeline(Readable.from(rawChunks(),{objectMode:false,highWaterMark:65536}),createGzip({chunkSize:65536,level:9}),async input=>{for await(const value of input){const chunk=Buffer.from(value);assert.ok(chunk.length>0&&chunk.length<=65536);compressedBytes+=chunk.length;assert.ok(compressedBytes<=maxCompressedBytes);compressedDigest.update(chunk);let offset=0;while(offset<chunk.length){const count=Math.min(partLimit-used,chunk.length-offset);chunk.copy(pending,used,offset,offset+count);used+=count;offset+=count;if(used===partLimit){savePart(pending);used=0}}}if(used){savePart(pending.subarray(0,used));used=0}},{signal:AbortSignal.timeout(30000)});
 sourceGuard();
}catch(error){errors.push(error)}
if(fd!==undefined){try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),source.identity)}catch(error){errors.push(error)}try{closeSync(fd);sourceFdClosed=true}catch(error){errors.push(error)}}
if(errors.length)throw new AggregateError(errors,'Saved dataset compression failed; preserve source and any owned partial parts');
assert.equal(sourceFdClosed,true);assert.equal(rawBytes,source.bytes);assert.equal(rawDigest.digest('hex'),source.sha256);assert.equal(eofChecks,1);assert.ok(parts.length>0&&parts.length<=maxParts);const gzipSha256=compressedDigest.digest('hex');checkSource();
const compressedReplayDigest=createHash('sha256'),reconstructedDigest=createHash('sha256');let replayBytes=0,reconstructedBytes=0,replayedParts=0,decodedChunks=0;
async function* compressedChunks(){for(const p of parts){assert.ok(p.bytes>0&&p.bytes<=partLimit);const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);assert.deepEqual(directoryPin(work),folder);compressedReplayDigest.update(f.content);replayBytes+=f.bytes;replayedParts++;yield f.content}}
await pipeline(Readable.from(compressedChunks(),{objectMode:false,highWaterMark:65536}),createGunzip({chunkSize:65536}),async input=>{for await(const value of input){const chunk=Buffer.from(value);assert.ok(chunk.length>0&&chunk.length<=65536);reconstructedBytes+=chunk.length;assert.ok(reconstructedBytes<=source.bytes);reconstructedDigest.update(chunk);decodedChunks++}},{signal:AbortSignal.timeout(30000)});
assert.equal(replayedParts,parts.length);assert.equal(replayBytes,compressedBytes);assert.equal(compressedReplayDigest.digest('hex'),gzipSha256);assert.equal(reconstructedBytes,source.bytes);assert.equal(reconstructedDigest.digest('hex'),source.sha256);checkSource();for(const p of parts){const f=checkedFile(p.path,65536,false);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)}
const index=saveNew(indexName,JSON.stringify({schema:'launcher-package-tool-payload-saved-dataset-gzip-parts/v1',source,finiteObservationBinding:bindingPin,format:'One complete gzip member split in order into bounded binary parts',partLimit,maxParts,maxCompressedBytes,compressedBytes,gzipSha256,parts,sourceReadChunkCap:65536,decodedChunkCap:65536,sourceEofChecks:eofChecks,sourceDescriptorClosed:sourceFdClosed,rawBytesReconstructed:reconstructedBytes,rawSha256Reconstructed:source.sha256,gunzipCompletedWithoutError:true,rawLengthAndShaVerified:true,gzipTrailerCrcAndSizeCheckedByGunzip:true,normalRetainedFileCap:65536,readWholeDatasetIntoSingleBuffer:false,allDescriptorClosesVerified:true,archiveOfExistingSealedObservationOnly:true,actualTargetOrPayloadQueryPerformed:false,producerOrTestReplayed:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');
const roundtrip=saveNew(roundtripName,JSON.stringify({schema:'launcher-package-tool-payload-saved-dataset-gzip-roundtrip/v1',index,source,parts,compressedBytes,gzipSha256,reconstructedBytes,reconstructedSha256:source.sha256,replayedParts,decodedChunks,sourceEofChecks:eofChecks,sourceDescriptorClosed:sourceFdClosed,gunzipCompletedWithoutError:true,rawLengthAndShaVerified:true,normal65KiBRetainedCapUnchanged:true,knownSealedData4MiBMaximum:true,noWholeDatasetBuffer:true,noTargetOrPidQuery:true,noCaptureOrTestsReplayed:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');
assert.equal(git(['rev-parse','HEAD']).toString().trim(),'b1ea68937ef77e491ee70f082998f1b4f6621ac2');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);console.log(JSON.stringify({index,roundtrip,partCount:parts.length,compressedBytes,gzipSha256,rawBytes:source.bytes,rawSha256:source.sha256,normal65KiBCapUnchanged:true,existingSealedDataOnly:true}));
