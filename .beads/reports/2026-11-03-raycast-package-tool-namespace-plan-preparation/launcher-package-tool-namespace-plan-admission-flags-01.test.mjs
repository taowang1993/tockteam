import assert from 'node:assert/strict'
import test, { before } from 'node:test'
import crypto from 'node:crypto'
import path from 'node:path'
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { prepareToolNamespacePlan } from './launcher-package-tool-namespace-plan-01.mjs'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=s=>Object.fromEntries(FIELDS.map(k=>[k,String(s[k])]))
const sha=b=>crypto.createHash('sha256').update(b).digest('hex')
const helperPin={path:WORK+'/saved-menu-snapshot-custody-prepare.mjs',bytes:12476,sha256:'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b',identity:{dev:'16777234',ino:'521498467',uid:'501',mode:'33188',size:'12476',mtimeNs:'1793488642937336115',ctimeNs:'1793488642937336115'}}
const indexPin={name:'launcher-package-tool-payload-root-inputs-candidate-01.json',path:WORK+'/launcher-package-tool-payload-root-inputs-candidate-01.json',bytes:8805,sha256:'da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec',identity:{dev:'16777234',ino:'521918530',uid:'501',mode:'33152',size:'8805',mtimeNs:'1793705675935122923',ctimeNs:'1793705675935122923'}}
const productionPin={name:'launcher-package-production-source-roots-candidate-01.json',path:WORK+'/launcher-package-production-source-roots-candidate-01.json',bytes:39861,sha256:'68b75709f853fc38717f781bd3dd25ac1b4c3ae8c1afa5331201916648c63d8e',identity:{dev:'16777234',ino:'521901820',uid:'501',mode:'33152',size:'39861',mtimeNs:'1793686059040193061',ctimeNs:'1793686059040193061'}}
let base
function rawPinnedFile(pin) {
 assert.ok(pin.bytes>0&&pin.bytes<=65536)
 assert.equal(realpathSync(pin.path),pin.path)
 const before=lstatSync(pin.path,{bigint:true})
 assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===501n&&(Number(before.mode)&0o022)===0)
 assert.deepEqual(full(before),pin.identity)
 const fd=openSync(pin.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[]
 let content
 try {
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity)
  const buffer=Buffer.alloc(pin.bytes+1);let used=0
  while(used<buffer.length){const n=readSync(fd,buffer,used,buffer.length-used,null);if(!n)break;used+=n}
  assert.equal(used,pin.bytes);content=buffer.subarray(0,used)
  assert.equal(sha(content),pin.sha256)
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity)
  assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity)
 } catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Pinned fixture read and close failed')
 assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity)
 assert.equal(realpathSync(pin.path),pin.path)
 return content
}
function readSmall(pin,checkedFile) {
 assert.equal(path.dirname(pin.path),WORK)
 const f=checkedFile(pin.path,65536)
 assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity)
 return JSON.parse(f.content.toString('utf8'))
}
before(async()=>{
 const helperBytes=rawPinnedFile(helperPin)
 assert.equal(helperBytes.length,helperPin.bytes)
 const {checkedFile}=await import('./saved-menu-snapshot-custody-prepare.mjs')
 const index=readSmall(indexPin,checkedFile),production=readSmall(productionPin,checkedFile)
 const shards=index.shards.map(d=>readSmall(d.pin,checkedFile))
 base={index,shards,productionRoots:production}
})
const fresh=()=>structuredClone(base)
const reject=fn=>assert.throws(fn)


for(const field of ['sourceProjectionAdmitted','actualDependencyResolution'])test('rejects inconsistent '+field+' metadata',()=>{
 const input=fresh();input.index[field]=true
 assert.throws(()=>prepareToolNamespacePlan(input),'Planner accepted an inconsistent admission claim')
})
