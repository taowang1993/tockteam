import assert from 'node:assert/strict'
import { constants, openSync, closeSync, fsyncSync, fstatSync, lstatSync, realpathSync, mkdtempSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const KEYS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=stat=>Object.freeze(Object.fromEntries(KEYS.map(key=>[key,String(stat[key])])))
const stable=stat=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(stat[key])]))
let created=0
function finish(errors){if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Empty fixture operation and close failed',{cause:errors[0]})}

// Importing creates nothing. The only creator makes one new owned zero-byte file per child.
export function createEmptyOwnedFileFixture(){
  assert.ok(created<1);created++
  assert.equal(process.cwd(),WORK);assert.equal(realpathSync(WORK),WORK)
  for(const key of ['O_NOFOLLOW','O_NONBLOCK','O_DIRECTORY'])assert.ok(Number.isInteger(constants[key]))
  const uid=BigInt(process.getuid()),workStat=lstatSync(WORK,{bigint:true})
  assert.ok(workStat.isDirectory()&&!workStat.isSymbolicLink()&&workStat.uid===uid&&(workStat.mode&0o022n)===0n)
  const workIdentity=stable(workStat),root=mkdtempSync(join(WORK,'launcher-empty-file-fixture-'))
  assert.equal(dirname(root),WORK);assert.equal(realpathSync(root),root)
  const initialRoot=lstatSync(root,{bigint:true})
  assert.ok(initialRoot.isDirectory()&&!initialRoot.isSymbolicLink()&&initialRoot.uid===uid)
  assert.equal(initialRoot.mode&0o777n,0o700n)
  const initialRootIdentity=full(initialRoot),path=join(root,'empty.bin')
  console.log(JSON.stringify({fixtureRootCreated:root,fixtureRetained:true}))
  let rootIdentity,identity,fd,writerClosed=false,directoryClosed=false
  function guardWork(){
    assert.equal(realpathSync(WORK),WORK)
    const stat=lstatSync(WORK,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.deepEqual(stable(stat),workIdentity)
  }
  function guardEmptyRoot(){
    guardWork();assert.equal(realpathSync(root),root)
    assert.deepEqual(full(lstatSync(root,{bigint:true})),initialRootIdentity);assert.deepEqual(readdirSync(root),[])
  }
  function guardSource(){
    guardWork();assert.equal(realpathSync(root),root)
    const stat=lstatSync(root,{bigint:true})
    assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===uid)
    assert.equal(stat.mode&0o777n,0o700n);assert.deepEqual(full(stat),rootIdentity);assert.deepEqual(readdirSync(root),['empty.bin'])
  }
  function fileIdentity(stat){
    assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===uid&&stat.nlink===1n)
    assert.equal(stat.mode&0o777n,0o600n);assert.equal(stat.size,0n)
    return full(stat)
  }
  const errors=[]
  try{
    guardEmptyRoot()
    fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600)
    identity=fileIdentity(fstatSync(fd,{bigint:true}))
    const ownCreatedRoot=lstatSync(root,{bigint:true})
    assert.deepEqual(stable(ownCreatedRoot),stable(initialRoot));assert.deepEqual(readdirSync(root),['empty.bin'])
    rootIdentity=full(ownCreatedRoot);guardSource()
    assert.equal(realpathSync(path),path);assert.deepEqual(fileIdentity(lstatSync(path,{bigint:true})),identity)
    assert.deepEqual(fileIdentity(fstatSync(fd,{bigint:true})),identity);fsyncSync(fd)
    assert.deepEqual(fileIdentity(fstatSync(fd,{bigint:true})),identity)
    guardSource();assert.deepEqual(fileIdentity(lstatSync(path,{bigint:true})),identity)
  }catch(error){errors.push(error)}
  finally{if(fd!==undefined)try{closeSync(fd);writerClosed=true}catch(error){errors.push(error)}fd=undefined}
  finish(errors);assert.equal(writerClosed,true)
  guardSource();assert.deepEqual(fileIdentity(lstatSync(path,{bigint:true})),identity)
  const directoryErrors=[];let directoryFd
  try{
    directoryFd=openSync(root,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY)
    assert.deepEqual(full(fstatSync(directoryFd,{bigint:true})),rootIdentity);fsyncSync(directoryFd)
  }catch(error){directoryErrors.push(error)}
  finally{if(directoryFd!==undefined)try{closeSync(directoryFd);directoryClosed=true}catch(error){directoryErrors.push(error)}directoryFd=undefined}
  finish(directoryErrors);assert.equal(directoryClosed,true);guardSource()
  assert.deepEqual(fileIdentity(lstatSync(path,{bigint:true})),identity)
  const sourcePin=Object.freeze({path,bytes:0,sha256:EMPTY,identity})
  return{root,sourcePin,guardSource,manifest(){
    guardSource();assert.equal(realpathSync(path),path);assert.deepEqual(fileIdentity(lstatSync(path,{bigint:true})),identity)
    return{root,rootIdentity,sourcePin,currentOwnedIdentity:identity,knownPaths:[path],mutations:[],fileCount:created,totalSyntheticBytes:0,creationWriterClosed:writerClosed,creationDirectoryClosed:directoryClosed,creationShaReadbackClaim:false}
  }}
}
