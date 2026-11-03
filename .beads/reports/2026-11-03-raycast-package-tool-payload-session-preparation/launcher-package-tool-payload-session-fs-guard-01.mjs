import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { fileURLToPath } from 'node:url'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const REPO='/Users/taowang/projects/tockteam'
const PARSER=REPO+'/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse'
const NODE=REPO+'/.stage/node-runtime/bin/node'
const LARGE_GRAPH=WORK+'/launcher-package-builder-declared-graph-candidate-02.json'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=s=>Object.fromEntries(FIELDS.map(k=>[k,String(s[k])]))
const hash=b=>createHash('sha256').update(b).digest('hex')

export function readSmallPinnedJson(pin){
 assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=65536)
 assert.equal(fs.realpathSync(pin.path),pin.path)
 const before=fs.lstatSync(pin.path,{bigint:true});assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===501n&&(Number(before.mode)&0o022)===0)
 assert.deepEqual(full(before),pin.identity)
 const fd=fs.openSync(pin.path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK),errors=[]
 let content
 try{
  assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),pin.identity)
  const bytes=Buffer.alloc(pin.bytes+1);let count=0
  while(count<bytes.length){const n=fs.readSync(fd,bytes,count,bytes.length-count,null);if(!n)break;count+=n}
  assert.equal(count,pin.bytes);content=bytes.subarray(0,count);assert.equal(hash(content),pin.sha256)
  assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),pin.identity);assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity)
 }catch(e){errors.push(e)}
 try{fs.closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length===1)throw errors[0]
 if(errors.length>1)throw new AggregateError(errors,'Private metadata read and close failed')
 assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity)
 return JSON.parse(content.toString())
}

export function installSavedDataOnlyFsGuard(){
 const originals=[],counts={blockedReads:0,blockedWrites:0}
 let restored=false
 function pathText(value){
  if(typeof value==='string')return value
  if(value instanceof URL)return fileURLToPath(value)
  if(Buffer.isBuffer(value))return value.toString('utf8')
  if(typeof value==='number')return null
  throw new Error('Unexpected private metadata path type')
 }
 function allowed(value,method){
  const path=pathText(value)
  if(path===null)return
  const smallLocation=path!==LARGE_GRAPH&&(path===WORK||path.startsWith(WORK+'/')||path===PARSER||path.startsWith(PARSER+'/'))
  const nodeIdentity=path===NODE&&['lstatSync','statSync','realpathSync','lstat','stat','realpath'].includes(method)
  if(!smallLocation&&!nodeIdentity){counts.blockedReads++;throw new Error('Private fixture refused real filesystem access: '+path)}
 }
 function replace(owner,name,wrapper){
  const original=owner[name]
  if(typeof original!=='function')return
  originals.push([owner,name,original]);owner[name]=wrapper(original)
 }
 for(const name of ['lstatSync','statSync','realpathSync','readFileSync','readdirSync','opendirSync','readlinkSync','existsSync','lstat','stat','realpath','readFile','readdir','opendir','readlink','access','accessSync','createReadStream']){
  replace(fs,name,fn=>function(...args){allowed(args[0],name);return Reflect.apply(fn,this,args)})
 }
 function readOnly(flags){
  if(typeof flags==='string')return flags==='r'||flags==='rs'||flags==='sr'
  return Number.isInteger(flags)&&(flags&(fs.constants.O_WRONLY|fs.constants.O_RDWR|fs.constants.O_CREAT|fs.constants.O_TRUNC|fs.constants.O_APPEND))===0
 }
 for(const name of ['openSync','open']){
  replace(fs,name,fn=>function(...args){allowed(args[0],name);if(!readOnly(args[1])){counts.blockedWrites++;throw Error('Private fixture refused a writable descriptor')}return Reflect.apply(fn,this,args)})
 }
 for(const name of ['writeFileSync','appendFileSync','mkdirSync','mkdtempSync','rmSync','rmdirSync','renameSync','unlinkSync','copyFileSync','cpSync','truncateSync','ftruncateSync','chmodSync','fchmodSync','chownSync','fchownSync','utimesSync','futimesSync','linkSync','symlinkSync','writeFile','appendFile','mkdir','mkdtemp','rm','rmdir','rename','unlink','copyFile','cp','truncate','chmod','chown','utimes','link','symlink','createWriteStream']){
  replace(fs,name,()=>function(){counts.blockedWrites++;throw Error('Private fixture refused a filesystem mutation')})
 }
 for(const name of ['stat','lstat','realpath','readFile','readdir','opendir','readlink','access']){
  replace(fs.promises,name,fn=>function(...args){allowed(args[0],name);return Reflect.apply(fn,this,args)})
 }
 replace(fs.promises,'open',fn=>function(...args){allowed(args[0],'open');if(!readOnly(args[1])){counts.blockedWrites++;throw Error('Private fixture refused a writable descriptor')}return Reflect.apply(fn,this,args)})
 for(const name of ['writeFile','appendFile','mkdir','mkdtemp','rm','rmdir','rename','unlink','copyFile','cp','truncate','chmod','chown','utimes','link','symlink']){
  replace(fs.promises,name,()=>function(){counts.blockedWrites++;throw Error('Private fixture refused a filesystem mutation')})
 }
 for(const name of ['realpathSync','realpath']){
  const original=originals.find(([owner,key])=>owner===fs&&key===name)?.[2]
  if(typeof original?.native==='function')fs[name].native=function(...args){allowed(args[0],name);return Reflect.apply(original.native,this,args)}
 }
 syncBuiltinESMExports()
 return Object.freeze({counts,restore(){
  if(restored)return
  restored=true
  for(const [owner,name,original]of originals.reverse())owner[name]=original
  syncBuiltinESMExports()
 }})
}
