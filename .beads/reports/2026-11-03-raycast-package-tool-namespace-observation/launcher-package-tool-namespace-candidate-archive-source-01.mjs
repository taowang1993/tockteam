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


const {createGzip}=await import('node:zlib'),sourcePin={"name":"launcher-package-tool-namespace-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-candidate-01.json","bytes":91997,"sha256":"ad2e8d08df9866521060ce4f03ae6017e1eb613349711ab4ea321178bad47674","identity":{"dev":"16777234","ino":"521927040","uid":"501","mode":"33152","size":"91997","mtimeNs":"1793715734096822973","ctimeNs":"1793715734096822973"}};
assert.ok(sourcePin.bytes>65536&&sourcePin.bytes<=4194304);const before=checkedFile(sourcePin.path,sourcePin.bytes,false);assert.equal(before.sha256,sourcePin.sha256);assert.deepEqual(before.identity,sourcePin.identity);
const name='launcher-package-tool-namespace-candidate-01.json.gz',destination=join(work,name),folder=directoryPin(work);assert.throws(()=>lstatSync(destination),{code:'ENOENT'});
const input=openSync(sourcePin.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),output=openSync(destination,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600),errors=[],rawHash=createHash('sha256'),compressedHash=createHash('sha256');
let destinationIdentity=full(fstatSync(output,{bigint:true})),rawBytes=0,compressedBytes=0;
const gzip=createGzip(),finished=new Promise((resolve,reject)=>{gzip.once('end',resolve);gzip.once('error',reject)});
gzip.on('data',chunk=>{
 try{
  assert.ok(chunk.length<=65536&&compressedBytes+chunk.length<=65536);assert.deepEqual(directoryPin(work),folder);assert.deepEqual(full(fstatSync(output,{bigint:true})),destinationIdentity);assert.deepEqual(full(lstatSync(destination,{bigint:true})),destinationIdentity);
  writeFileSync(output,chunk);compressedHash.update(chunk);compressedBytes+=chunk.length;destinationIdentity=full(fstatSync(output,{bigint:true}));assert.equal(destinationIdentity.size,String(compressedBytes))
 }catch(e){gzip.destroy(e)}
});
try{
 assert.deepEqual(full(fstatSync(input,{bigint:true})),sourcePin.identity);
 const buffer=Buffer.alloc(65536);
 while(true){
  const n=readSync(input,buffer,0,buffer.length,null);if(n===0)break;rawBytes+=n;assert.ok(rawBytes<=sourcePin.bytes);rawHash.update(buffer.subarray(0,n));
  await new Promise((resolve,reject)=>gzip.write(Buffer.from(buffer.subarray(0,n)),e=>e?reject(e):resolve()))
 }
 gzip.end();await finished;assert.equal(rawBytes,sourcePin.bytes);assert.equal(rawHash.digest('hex'),sourcePin.sha256);
 assert.deepEqual(full(fstatSync(input,{bigint:true})),sourcePin.identity);assert.deepEqual(full(lstatSync(sourcePin.path,{bigint:true})),sourcePin.identity);fsyncSync(output);destinationIdentity=full(fstatSync(output,{bigint:true}))
}catch(e){errors.push(e);gzip.destroy();try{await finished}catch(_){}}
for(const fd of [input,output])try{closeSync(fd)}catch(e){errors.push(e)}
if(errors.length)throw new AggregateError(errors,'Metadata archive stream/close failed; preserve partial file');
const archived=checkedFile(destination,65536);assert.equal(archived.bytes,compressedBytes);assert.equal(archived.sha256,compressedHash.digest('hex'));assert.deepEqual(archived.identity,destinationIdentity);assert.deepEqual(directoryPin(work),folder);
const archive={name,path:destination,bytes:archived.bytes,sha256:archived.sha256,identity:archived.identity};
console.log(JSON.stringify({archive,receipt:saveNew('launcher-package-tool-namespace-candidate-archive-check-01.json',JSON.stringify({schema:'launcher-package-tool-namespace-candidate-archive/v1',source:sourcePin,archive,sourceReadIn65536ByteChunks:true,sourceRetainedAsWholeBuffer:false,sourceShaEofAndFull7Verified:true,compressedFileCap:65536,sourceAndDestinationClosed:true,actualNamespaceProducerReplayed:false,packageExecutionAdmitted:false,wholeGoalComplete:false})+'\n')}));
