import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, openSync, closeSync, writeSync, fsyncSync, fstatSync, lstatSync, realpathSync, mkdtempSync, readdirSync, ftruncateSync } from 'node:fs'
import { join, dirname } from 'node:path'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const KEYS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=stat=>Object.freeze(Object.fromEntries(KEYS.map(key=>[key,String(stat[key])])))
const stable=stat=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(stat[key])]))
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)
  &&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)
const integer=value=>Number.isSafeInteger(value)&&value>=0&&!Object.is(value,-0)
let files=0,totalBytes=0
function errorsOut(errors){if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Fixture operation and close failed',{cause:errors[0]})}
function closeOwned(fd,errors){if(fd!==undefined)try{closeSync(fd)}catch(error){errors.push(error)}}
function bytesCopy(value,length){
  assert.ok(Buffer.isBuffer(value)&&value.length===length&&!(value.buffer instanceof SharedArrayBuffer))
  return Buffer.from(value)
}
function pattern(buffer,start,length){for(let i=0;i<length;i++)buffer[i]=(start+i)%251}

// Importing this module creates no files. Only this function creates a fresh private fixture.
export function createSmallAsarFixture(options={}){
  assert.ok(record(options))
  assert.ok(Reflect.ownKeys(options).every(key=>['jsonBytes','payloadBytes','paddingByte','prefix','prologue'].includes(key)))
  const originalJson=Object.hasOwn(options,'jsonBytes')?options.jsonBytes:Buffer.from('{"files":{"main.js":{"size":4,"offset":"0"}}}')
  assert.ok(Buffer.isBuffer(originalJson)&&originalJson.length>=2&&originalJson.length<=65536&&!(originalJson.buffer instanceof SharedArrayBuffer))
  const json=Buffer.from(originalJson),payloadBytes=Object.hasOwn(options,'payloadBytes')?options.payloadBytes:4
  const paddingByte=Object.hasOwn(options,'paddingByte')?options.paddingByte:0
  assert.ok(integer(payloadBytes)&&integer(paddingByte)&&paddingByte<=255)
  const paddingBytes=(4-json.length%4)%4,headerSize=8+json.length+paddingBytes,headerEnd=8+headerSize
  const archiveBytes=headerEnd+payloadBytes
  assert.ok(integer(archiveBytes)&&archiveBytes<=262144&&files<8&&totalBytes+archiveBytes<=1048576)
  const defaultPrefix=Buffer.alloc(8),defaultPrologue=Buffer.alloc(8)
  defaultPrefix.writeUInt32LE(4,0);defaultPrefix.writeUInt32LE(headerSize,4)
  defaultPrologue.writeUInt32LE(headerSize-4,0);defaultPrologue.writeInt32LE(json.length,4)
  const prefix=Object.hasOwn(options,'prefix')?bytesCopy(options.prefix,8):defaultPrefix
  const prologue=Object.hasOwn(options,'prologue')?bytesCopy(options.prologue,8):defaultPrologue
  const padding=Buffer.alloc(paddingBytes,paddingByte),uid=BigInt(process.getuid())
  for(const key of ['O_NOFOLLOW','O_NONBLOCK','O_DIRECTORY'])assert.ok(Number.isInteger(constants[key]))
  assert.equal(process.cwd(),WORK);assert.equal(realpathSync(WORK),WORK)
  const workStat=lstatSync(WORK,{bigint:true})
  assert.ok(workStat.isDirectory()&&!workStat.isSymbolicLink()&&workStat.uid===uid&&(workStat.mode&0o022n)===0n)
  const workIdentity=stable(workStat)
  files++;totalBytes+=archiveBytes
  const root=mkdtempSync(join(WORK,'launcher-small-asar-fixture-'))
  assert.equal(dirname(root),WORK);assert.equal(realpathSync(root),root)
  const firstRoot=lstatSync(root,{bigint:true})
  assert.ok(firstRoot.isDirectory()&&!firstRoot.isSymbolicLink()&&firstRoot.uid===uid)
  assert.equal(firstRoot.mode&0o777n,0o700n)
  console.log(JSON.stringify({fixtureRootCreated:root,fixtureRetained:true}))
  const path=join(root,'archive.asar'),digest=createHash('sha256'),headerDigest=createHash('sha256')
  const errors=[];let fd,identity,fileIdentity,rootIdentity,written=0
  function guardWork(){assert.equal(realpathSync(WORK),WORK);const stat=lstatSync(WORK,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.deepEqual(stable(stat),workIdentity)}
  function guardEmptyRoot(){guardWork();assert.equal(realpathSync(root),root);assert.deepEqual(full(lstatSync(root,{bigint:true})),full(firstRoot));assert.deepEqual(readdirSync(root),[])}
  function guardCreatedRoot(){guardWork();assert.equal(realpathSync(root),root);assert.deepEqual(full(lstatSync(root,{bigint:true})),rootIdentity);assert.deepEqual(readdirSync(root),['archive.asar'])}
  function writePart(part,isHeader=false){
    assert.ok(Buffer.isBuffer(part)&&part.length<=65536)
    guardCreatedRoot();assert.deepEqual(full(fstatSync(fd,{bigint:true})),fileIdentity);assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),fileIdentity)
    for(let done=0;done<part.length;){
      const count=writeSync(fd,part,done,part.length-done,null)
      assert.ok(Number.isSafeInteger(count)&&count>0&&count<=part.length-done)
      done+=count;written+=count
      const changed=fstatSync(fd,{bigint:true});assert.ok(changed.isFile()&&changed.uid===uid&&changed.nlink===1n);assert.equal(changed.size,BigInt(written))
      for(const key of ['dev','ino','uid','mode'])assert.equal(String(changed[key]),fileIdentity[key])
      const nextIdentity=full(changed);assert.deepEqual(full(lstatSync(path,{bigint:true})),nextIdentity);guardCreatedRoot();fileIdentity=nextIdentity
    }
    digest.update(part);if(isHeader)headerDigest.update(part)
  }
  try{
    guardEmptyRoot()
    fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600)
    const first=fstatSync(fd,{bigint:true})
    assert.ok(first.isFile()&&first.uid===uid&&first.nlink===1n)
    assert.equal(first.mode&0o777n,0o600n);assert.equal(first.size,0n)
    assert.equal(realpathSync(root),root);const createdRoot=lstatSync(root,{bigint:true});assert.deepEqual(stable(createdRoot),stable(firstRoot));assert.deepEqual(readdirSync(root),['archive.asar']);rootIdentity=full(createdRoot)
    fileIdentity=full(first);assert.deepEqual(full(lstatSync(path,{bigint:true})),fileIdentity);guardCreatedRoot()
    writePart(prefix,true);writePart(prologue,true);writePart(json,true);writePart(padding,true)
    const chunk=Buffer.alloc(65536)
    for(let offset=0;offset<payloadBytes;){const count=Math.min(chunk.length,payloadBytes-offset);pattern(chunk,offset,count);writePart(chunk.subarray(0,count));offset+=count}
    fsyncSync(fd)
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),fileIdentity);guardCreatedRoot()
    const last=fstatSync(fd,{bigint:true})
    assert.equal(written,archiveBytes);assert.equal(last.size,BigInt(archiveBytes))
    assert.equal(last.dev,first.dev);assert.equal(last.ino,first.ino);assert.equal(last.uid,uid)
    assert.ok(last.isFile()&&last.nlink===1n);assert.equal(last.mode,first.mode)
    identity=full(last)
  }catch(error){errors.push(error)}finally{closeOwned(fd,errors);fd=undefined}
  errorsOut(errors)
  assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)
  guardCreatedRoot()
  const rootErrors=[];let rootFd
  try{rootFd=openSync(root,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY);assert.deepEqual(full(fstatSync(rootFd,{bigint:true})),rootIdentity);fsyncSync(rootFd)}
  catch(error){rootErrors.push(error)}finally{closeOwned(rootFd,rootErrors);rootFd=undefined}
  errorsOut(rootErrors);assert.deepEqual(full(lstatSync(root,{bigint:true})),rootIdentity)
  const sourcePin=Object.freeze({path,bytes:archiveBytes,sha256:digest.digest('hex'),identity})
  const expected=Object.freeze({headerSize,headerEnd,jsonBytes:json.length,paddingBytes,payloadBytes,
    headerSha256:headerDigest.digest('hex'),headerJsonSha256:createHash('sha256').update(json).digest('hex')})
  let currentIdentity=identity
  const mutations=[]
  function guardSource(){
    assert.equal(realpathSync(WORK),WORK)
    const w=lstatSync(WORK,{bigint:true});assert.ok(w.isDirectory()&&!w.isSymbolicLink());assert.deepEqual(stable(w),workIdentity)
    assert.equal(realpathSync(root),root)
    const r=lstatSync(root,{bigint:true});assert.ok(r.isDirectory()&&!r.isSymbolicLink()&&r.uid===uid)
    assert.equal(r.mode&0o777n,0o700n);assert.deepEqual(full(r),rootIdentity)
    assert.deepEqual(readdirSync(root),['archive.asar'])
  }
  function target(){
    guardSource();assert.equal(realpathSync(path),path)
    const stat=lstatSync(path,{bigint:true})
    assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===uid&&stat.nlink===1n)
    assert.equal(stat.mode&0o777n,0o600n);assert.deepEqual(full(stat),currentIdentity)
    return stat
  }
  return{
    root,sourcePin,expected,guardSource,
    manifest(){target();return{root,rootIdentity,sourcePin,currentOwnedIdentity:currentIdentity,expected,mutations:[...mutations],fileCount:files,totalSyntheticBytes:totalBytes,creationShaReadbackClaim:false}},
    truncateOwnedByOne(){
      const before=target();assert.ok(before.size>0n)
      const failures=[];let writer,after
      try{
        writer=openSync(path,constants.O_WRONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
        assert.deepEqual(full(fstatSync(writer,{bigint:true})),currentIdentity)
        ftruncateSync(writer,Number(before.size-1n));fsyncSync(writer)
        const changed=fstatSync(writer,{bigint:true})
        assert.equal(changed.size,before.size-1n)
        for(const key of ['dev','ino','uid','mode'])assert.equal(changed[key],before[key])
        assert.ok(changed.isFile()&&changed.nlink===1n);after=full(changed)
      }catch(error){failures.push(error)}finally{closeOwned(writer,failures);writer=undefined}
      errorsOut(failures);assert.deepEqual(full(lstatSync(path,{bigint:true})),after);guardSource()
      currentIdentity=after;mutations.push({kind:'truncate-by-one',before:full(before),after})
      return after
    },
  }
}
