import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { checkedFile } from './saved-menu-snapshot-custody-prepare.mjs'
import { preparePayloadPlan } from './launcher-package-production-payload-session-01.mjs'
import { readPayloadPlanFixture } from './launcher-package-production-payload-plan-fixtures-01.mjs'

const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const LIMITS=Object.freeze({maxPortCalls:2000000,maxHashBytes:32184736,deadlineMs:60000,maxOriginalGuardCalls:20000,maxCapturedIdentityPostcheckCalls:20000,maxRecordsJsonBytes:4194304})
const CODE=[
 ['launcher-package-production-payload-capture-01.mjs',9370,'0e4631c12f458bca58a090959a66937989d93e7668337be94cb27068bb64d197'],
 ['launcher-package-capture-tree-01.mjs',7180,'ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d'],
 ['launcher-package-tree-verifier-01.mjs',14360,'8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2'],
 ['launcher-build-tree-node-ports-01.mjs',7904,'1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206']
]
const INPUT='launcher-package-production-payload-inputs-candidate-01.json'
const ROOTCHECK='launcher-package-production-payload-inputs-root-check-01.json'
const INPUT_SHA='2f0a8052f82f86be882cb19cc91a1347ba440f9408d4ef4a21afac3e394edb5d'
const ROOTCHECK_SHA='de0c45f3abaa93a5bbc6a224dae5dc9242583f08fe7f538c9c5a7f2cd399ad07'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const sha=b=>createHash('sha256').update(b).digest('hex')
function pinFile(name,bytes,digest) {
 const path=join(WORK,name),file=checkedFile(path,65536)
 assert.equal(file.bytes,bytes,'Saved pin byte count changed: '+name)
 assert.equal(file.sha256,digest,'Saved pin digest changed: '+name)
 return Object.freeze({name,path,bytes,sha256:digest,identity:Object.freeze({...file.identity})})
}
function identity(mode,size,serial) {
 return Object.freeze({dev:'16777234',ino:String(900000000+serial),uid:'501',mode:String(mode),size:String(size),mtimeNs:String(1800000000000000000+serial),ctimeNs:String(1800000000000001000+serial)})
}
function makeRecords(request,serialBase) {
 const n=request.namespace, root=request.root, rows=[]
 rows.push({row:Object.freeze({path:root,directory:true,mode:Number(request.rootIdentity.mode)}),identity:request.rootIdentity})
 for(let i=1;i<n.directories;i++) {
  const path=root+'/dir-'+String(i).padStart(3,'0'),id=identity(0o40755,0,serialBase++)
  rows.push({row:Object.freeze({path,directory:true,mode:0o40755}),identity:id})
 }
 const fileSizes=[]
 fileSizes.push(request.manifestBytes)
 if(n.files>1) fileSizes.push(n.maxFileBytes)
 const remainingCount=n.files-fileSizes.length
 const remaining=n.logicalFileBytes-fileSizes.reduce((a,b)=>a+b,0)
 assert.ok(remaining>=0&&remainingCount>=0)
 if(remainingCount) {
  const base=Math.floor(remaining/remainingCount),extra=remaining%remainingCount
  for(let i=0;i<remainingCount;i++) fileSizes.push(base+(i<extra?1:0))
 } else assert.equal(remaining,0)
 assert.equal(fileSizes.length,n.files)
 assert.equal(fileSizes.reduce((a,b)=>a+b,0),n.logicalFileBytes)
 assert.equal(Math.max(...fileSizes),n.maxFileBytes)
 for(let i=0;i<fileSizes.length;i++) {
  const manifest=i===0,path=manifest?root+'/package.json':root+'/file-'+String(i).padStart(4,'0')
  const bytes=fileSizes[i],mode=manifest?Number(request.manifestIdentity.mode):0o100644
  const id=manifest?request.manifestIdentity:identity(mode,bytes,serialBase++)
  rows.push({row:Object.freeze({path,bytes,sha256:manifest?request.manifestSha256:'a'.repeat(64),mode}),identity:id})
 }
 assert.equal(rows.length,n.entries)
 rows.sort((a,b)=>a.row.path<b.row.path?-1:a.row.path>b.row.path?1:0)
 return Object.freeze(rows.map(row=>Object.freeze(row)))
}
export function createRunnerFixture() {
 const data=readPayloadPlanFixture()
 const inputPin=pinFile(INPUT,21462,INPUT_SHA)
 const inputRootCheck=pinFile(ROOTCHECK,4348,ROOTCHECK_SHA)
 const rootCheck=JSON.parse(checkedFile(inputRootCheck.path,65536).content.toString())
 assert.deepEqual(rootCheck.candidate,inputPin)
 assert.deepEqual(data.selection.inputPins,rootCheck.inputPins)
 for(const pin of rootCheck.inputPins) {
  const file=checkedFile(pin.path,65536)
  assert.equal(file.bytes,pin.bytes);assert.equal(file.sha256,pin.sha256);assert.deepEqual(file.identity,pin.identity)
 }
 const codePins=CODE.map(([name,bytes,digest])=>pinFile(name,bytes,digest))
 const config=Object.freeze({inputs:inputPin,inputRootCheck,capture:codePins[0],tree:codePins[1],verifier:codePins[2],ports:codePins[3],limits:LIMITS})
 assert.deepEqual(Object.keys(config).sort(),['inputs','inputRootCheck','capture','tree','verifier','ports','limits'].sort())
 const plan=preparePayloadPlan(data)
 const original=new Map()
 function remember(path,id,kind) {
  const value={identity:id,kind},old=original.get(path)
  if(old) assert.deepEqual(old,value)
  else original.set(path,value)
 }
 for(const directory of plan.directories) remember(directory.path,directory.identity,'directory')
 for(const item of plan.plans) {
  remember(item.path,item.identity,'directory')
  remember(join(item.path,'package.json'),item.manifestIdentity,'file')
 }
 const state={originalGuardCalls:0,createSessionCalls:0,createdPorts:0,captureCalls:0,poststats:0,forbiddenPortCalls:0,completedRoots:0,hashCalls:0,hashBytes:0,portCalls:0,clock:0,recordsByIndex:new Map(),portsByIndex:new Map(),pendingBase:null,pendingIndex:null}
 const providers=Object.freeze({
  sourceIdentity(path,id,kind) {
   state.originalGuardCalls++
   const expected=original.get(path)
   assert.ok(expected,'Unexpected original identity path: '+path)
   assert.equal(kind,expected.kind)
   assert.deepEqual(id,expected.identity)
  },
  createCaptureSession(options) {
   state.createSessionCalls++
   assert.ok(state.originalGuardCalls>=345,'Original source guard must precede capture factory creation')
   assert.equal(options.uid,501)
   assert.equal(options.maxHashBytes,LIMITS.maxHashBytes)
   assert.equal(options.maxPortCalls,LIMITS.maxPortCalls)
   return Object.freeze({
    capture(request,ports) {
     const index=state.captureCalls,expected=plan.plans[index]
     assert.ok(expected,'Unexpected extra payload capture')
     assert.deepEqual(request,expected.request)
     assert.equal(state.pendingBase,expected.base,'Capture ports are bound to a different source base')
     assert.equal(state.pendingIndex,index)
     assert.equal(ports,state.portsByIndex.get(index))
     state.captureCalls++;state.completedRoots++
     const records=makeRecords(request,1000000+index*10000)
     state.recordsByIndex.set(index,records)
     state.hashCalls+=2*request.namespace.files
     state.hashBytes+=2*request.namespace.logicalFileBytes
     state.portCalls+=request.namespace.entries*3
     return Object.freeze({sourceRootIndex:index,namespace:request.namespace,records,counts:Object.freeze({entries:request.namespace.entries,files:request.namespace.files,directories:request.namespace.directories,symlinks:0,fileBytes:request.namespace.logicalFileBytes,maxFileBytes:request.namespace.maxFileBytes}),metadataSha256:'c'.repeat(64),treeMetadataSha256:'c'.repeat(64),retainedRecordsJsonBytes:request.namespace.legacyCaptureRecordsJsonBytes,captureComplete:true,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,packageExecutionAdmitted:false,noTotalHeapBoundClaim:true})
    },
    summary() { return Object.freeze({completedRoots:state.completedRoots,portCalls:state.portCalls,hashCalls:state.hashCalls,hashBytes:state.hashBytes,failed:false}) }
   })
  },
  createPorts(base) {
   const index=plan.plans.findIndex(item=>item.base===base&& !state.recordsByIndex.has(item.index))
   assert.ok(index>=0,'Unexpected or repeated source base: '+base)
   state.createdPorts++;state.pendingBase=base;state.pendingIndex=index
   const ports=Object.freeze({
    stat(path) {
     state.poststats++
     const records=state.recordsByIndex.get(index)
     assert.ok(records,'Synthetic postcheck before corresponding capture')
     const record=records.find(item=>item.row.path===path)
     assert.ok(record,'Unexpected synthetic postcheck path: '+path)
     return record.identity
    },
    names() { state.forbiddenPortCalls++;throw new Error('Unexpected names call in synthetic runner fixture') },
    readLink() { state.forbiddenPortCalls++;throw new Error('Unexpected readLink call in synthetic runner fixture') },
    hashFile() { state.forbiddenPortCalls++;throw new Error('Unexpected payload hash call in synthetic runner fixture') }
   })
   state.portsByIndex.set(index,ports)
   return ports
  },
  now() { return state.clock++ }
 })
 return Object.freeze({config,providers,state,plan,data})
}
