import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash,randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { copyPinnedFile } from './launcher-package-file-copy-01.mjs'

const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
const fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,id[key]]))
test('copies a real private file and permits acceptance only after destination hashing',t=>{
 const workPin=fixed(full(fs.lstatSync(work,{bigint:true})))
 assert.equal(fs.realpathSync(work),work)
 const root=join(work,'launcher-copy-test-fixture-'+randomUUID())
 fs.mkdirSync(root,{mode:0o700})
 const rootPin=fixed(full(fs.lstatSync(root,{bigint:true})))
 const sourceDir=join(root,'source'),destinationDir=join(root,'destination')
 fs.mkdirSync(sourceDir,{mode:0o700});fs.mkdirSync(destinationDir,{mode:0o700})
 const directoryPins=[sourceDir,destinationDir].map(path=>({path,identity:fixed(full(fs.lstatSync(path,{bigint:true})))}))
 const sourcePath=join(sourceDir,'input'),destinationPath=join(destinationDir,'copy')
 const content=Buffer.alloc(65539,0x6d),digest=createHash('sha256').update(content).digest('hex')
 let sourcePin,destinationPin,finished=false
 const live=new Set()
 const io={...fs,openSync(...args){const fd=fs.openSync(...args);live.add(fd);return fd},
 closeSync(fd){assert.ok(live.delete(fd),'Unexpected close attempt');return fs.closeSync(fd)}}
 const guard=()=>{
  assert.equal(fs.realpathSync(work),work);assert.deepEqual(fixed(full(fs.lstatSync(work,{bigint:true}))),workPin)
  assert.equal(fs.realpathSync(root),root);assert.deepEqual(fixed(full(fs.lstatSync(root,{bigint:true}))),rootPin)
 }
 t.after(()=>{
  for(const fd of live){live.delete(fd);fs.closeSync(fd)}
  if(!finished)return // Preserve any uncertain fixture; never infer ownership after failure.
  guard()
  for(const pin of directoryPins){assert.equal(fs.realpathSync(pin.path),pin.path);assert.deepEqual(fixed(full(fs.lstatSync(pin.path,{bigint:true}))),pin.identity)}
  assert.deepEqual(fs.readdirSync(root).sort(),['destination','source'])
  assert.deepEqual(fs.readdirSync(sourceDir),['input']);assert.deepEqual(fs.readdirSync(destinationDir),['copy'])
  for(const [path,pin]of [[sourcePath,sourcePin],[destinationPath,destinationPin]]){
   assert.equal(fs.realpathSync(path),path)
   const stat=fs.lstatSync(path,{bigint:true});assert.equal(stat.nlink,1n);assert.deepEqual(full(stat),pin)
  }
  fs.unlinkSync(sourcePath);fs.unlinkSync(destinationPath)
  fs.rmdirSync(sourceDir);fs.rmdirSync(destinationDir);fs.rmdirSync(root)
 })
 const fd=fs.openSync(sourcePath,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600)
 try{fs.writeFileSync(fd,content);fs.fchmodSync(fd,0o664);fs.fsyncSync(fd);sourcePin=full(fs.fstatSync(fd,{bigint:true}))}finally{fs.closeSync(fd)}
 const sourceDirPin=full(fs.lstatSync(sourceDir,{bigint:true}))
 const result=copyPinnedFile({
  source:{path:sourcePath,bytes:content.length,sha256:digest,identity:sourcePin},
  destination:{path:destinationPath,mode:0o100664,parentIdentity:full(fs.lstatSync(destinationDir,{bigint:true}))},
  guardSource(){guard();assert.deepEqual(full(fs.lstatSync(sourceDir,{bigint:true})),sourceDirPin)},
  guardDestination:guard
 },io)
 assert.equal(result.provisional,true);assert.equal(result.receipt.destinationBytesVerified,false);assert.equal(live.size,0)
 destinationPin=result.copied.identity
 assert.deepEqual(full(fs.lstatSync(sourcePath,{bigint:true})),sourcePin)
 assert.equal(Number(fs.lstatSync(destinationPath,{bigint:true}).mode),0o100664)
 const readFd=fs.openSync(destinationPath,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK)
 const outputDigest=createHash('sha256'),buffer=Buffer.alloc(65536);let total=0
 try{
  assert.deepEqual(full(fs.fstatSync(readFd,{bigint:true})),destinationPin)
  while(true){const count=fs.readSync(readFd,buffer,0,buffer.length,null);if(!count)break
   assert.ok(total+count<=content.length);assert.ok(buffer.subarray(0,count).equals(content.subarray(total,total+count)))
   outputDigest.update(buffer.subarray(0,count));total+=count}
  assert.deepEqual(full(fs.fstatSync(readFd,{bigint:true})),destinationPin)
 }finally{fs.closeSync(readFd)}
 assert.equal(total,content.length);assert.equal(outputDigest.digest('hex'),digest)
 assert.deepEqual(full(fs.lstatSync(destinationPath,{bigint:true})),destinationPin)
 finished=true
})
