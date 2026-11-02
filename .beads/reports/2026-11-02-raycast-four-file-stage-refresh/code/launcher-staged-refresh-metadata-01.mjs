import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { dirname } from 'node:path'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
function path(value){
 assert.ok(typeof value==='string'&&Buffer.byteLength(value)<=4096&&!value.includes('\0')&&Buffer.from(value).toString()===value)
 assert.ok(value==='.stage'||value.startsWith('.stage/'))
 assert.ok(value.split('/').every(part=>part&&part!=='.'&&part!=='..'))
 return value
}
function identity(value){
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value))
 const result={}
 for(const key of FIELDS){const field=value[key];assert.ok(typeof field==='string'&&field.length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(field));result[key]=field}
 const mode=Number(result.mode);assert.ok(Number.isSafeInteger(mode)&&mode>=0&&mode<=0xffffffff)
 assert.ok([0o040000,0o100000,0o120000].includes(mode&0o170000))
 return result
}
// The caller must feed each authenticated inventory row exactly once, AFTER
// the strict tree verifier consumes it. That verifier owns row order, namespace,
// content hashes and post-read consistency. This digest retains only seven
// mutable-path witnesses; it does not traverse paths or store the full tree.
export function createRefreshMetadataDigest({targets,expectedEntries}){
 assert.ok(Number.isSafeInteger(expectedEntries)&&expectedEntries>=8&&expectedEntries<=300000)
 assert.ok(Array.isArray(targets)&&targets.length===4)
 const files=new Set(Array.from(targets,value=>{const item=path(value);assert.notEqual(item,'.stage');return item}))
 assert.equal(files.size,4)
 const parents=new Set([...files].map(dirname));assert.equal(parents.size,3)
 const seenFiles=new Set(),seenParents=new Set(),digest=createHash('sha256')
 let entries=0,finished,failed
 function consume(relative,value){
  assert.equal(finished,undefined,'Digest already finished')
  assert.ok(entries<expectedEntries,'Too many inventory rows')
  const location=path(relative),id=identity(value)
  if(files.has(location)){
   assert.equal(Number(id.mode),0o100644,'Replacement must retain its approved mode')
   assert.ok(!seenFiles.has(location),'Duplicate replacement row');seenFiles.add(location)
   for(const key of ['ino','size','mtimeNs','ctimeNs'])id[key]='*'
  }else if(parents.has(location)){
   assert.equal(Number(id.mode)&0o170000,0o040000,'Replacement parent must be a directory')
   assert.ok(!seenParents.has(location),'Duplicate replacement-parent row');seenParents.add(location)
   id.mtimeNs='*';id.ctimeNs='*'
  }
  digest.update(JSON.stringify({path:location,identity:id})+'\n');entries++
 }
 function finish(){
  if(finished)return finished
  assert.equal(entries,expectedEntries,'Inventory count differs')
  assert.equal(seenFiles.size,4,'Missing replacement row')
  assert.equal(seenParents.size,3,'Missing replacement-parent row')
  finished=Object.freeze({entries,sha256:digest.digest('hex'),replacementFiles:4,parentDirectories:3})
  return finished
 }
 function guarded(operation){return(...args)=>{if(failed)throw failed;try{return operation(...args)}catch(error){failed=error;throw error}}}
 return Object.freeze({consume:guarded(consume),finish:guarded(finish)})
}
