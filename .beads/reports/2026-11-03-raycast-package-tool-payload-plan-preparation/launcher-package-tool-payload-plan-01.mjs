import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { prepareToolNamespacePlan } from './launcher-package-tool-namespace-plan-01.mjs'

const SMALL=65536,TOTAL=4194304
const EXPECTED_ROWS_SHA='7064eb4660dc02f585dd58f8314e61b97c9e8f0b9694bfeadf4b469a6aa1d085'
const EXPECTED_ROWS_BYTES=80274
const NUMBERS=["metadataBytesPerPass","legacyCaptureRecordsJsonBytes","entries","files","directories","symlinks","logicalFileBytes","maxFileBytes"]
const EXPECTED_TOTALS={"roots":245,"entries":7529,"files":6627,"directories":902,"symlinks":0,"logicalFileBytes":68977346,"maxFileBytes":8589312,"metadataBytesPerPassSum":1561634,"legacyCaptureRecordsJsonBytesSum":2212550,"maxLegacyCaptureRecordsJsonBytes":308720,"hashCallsPerActor":13254,"hashBytesPerActor":137954692,"hashBytesCombined":275909384,"originalDirectories":762,"rootManifests":245}
function integer(value,min,max,label){
 assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Invalid '+label)
 return value
}
function textValue(value,max,label,empty=false){
 assert.ok(typeof value==='string'&&(empty||value.length>0)&&!value.includes('\0')&&Buffer.byteLength(value)<=max&&Buffer.from(value).toString()===value,'Invalid '+label)
 return value
}
function nativeSnapshot(value){
 let nodes=0,stringBytes=0
 const active=new Set()
 function copy(v,depth){
  assert.ok(++nodes<=200000&&depth<=64,'Input structure exceeds its cap')
  if(v===null||typeof v==='boolean')return v
  if(typeof v==='number'){assert.ok(Number.isFinite(v),'Non-JSON number');return v}
  if(typeof v==='string'){textValue(v,SMALL,'JSON string',true);stringBytes+=Buffer.byteLength(v);assert.ok(stringBytes<=TOTAL,'Input strings exceed their cap');return v}
  assert.ok(v&&typeof v==='object'&&!types.isProxy(v),'Inputs must be native JSON data')
  assert.ok(!active.has(v),'Cyclic input');active.add(v)
  const array=Array.isArray(v)
  assert.equal(Object.getPrototypeOf(v),array?Array.prototype:Object.prototype,'Inputs must be native JSON data')
  const descriptors=Object.getOwnPropertyDescriptors(v),keys=Reflect.ownKeys(descriptors)
  assert.ok(keys.every(k=>typeof k==='string'),'JSON data has symbol fields')
  const out=array?[]:{}
  if(array){
   const length=integer(descriptors.length?.value,0,20000,'array length')
   assert.equal(keys.length,length+1,'Sparse or augmented array')
   for(let i=0;i<length;i++){
    const d=descriptors[String(i)];assert.ok(d&&Object.hasOwn(d,'value'),'Array entries must be own data')
    out.push(copy(d.value,depth+1))
   }
  }else{
   for(const key of keys){
    textValue(key,1024,'object key',true)
    const d=descriptors[key];assert.ok(Object.hasOwn(d,'value'),'JSON fields must be own data')
    Object.defineProperty(out,key,{value:copy(d.value,depth+1),enumerable:true,writable:true,configurable:true})
   }
  }
  active.delete(v);return out
 }
 const result=copy(value,0);assert.ok(Buffer.byteLength(JSON.stringify(result))<=TOTAL,'Encoded inputs exceed their cap')
 return result
}

function exactKeys(value,wanted,label){
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Invalid '+label)
 assert.deepEqual(Object.keys(value).sort(),wanted.slice().sort(),'Unexpected '+label+' keys')
}
function freeze(value){
 if(value&&typeof value==='object'&&!Object.isFrozen(value)){
  for(const child of Object.values(value))freeze(child)
  Object.freeze(value)
 }
 return value
}

// The caller authenticates the complete saved input files and code graph first.
// This pure join opens no paths named by those files and grants no live query.
// Source identity, manifest and namespace are derived from the same original
// builder index. The saved row seal binds this exact finite observation only.
export function prepareToolPayloadPlan(input){
 const data=nativeSnapshot(input)
 exactKeys(data,['index','shards','productionRoots','namespaceRows'],'payload plan input')
 const original=prepareToolNamespacePlan({index:data.index,shards:data.shards,productionRoots:data.productionRoots})
 assert.ok(Array.isArray(data.namespaceRows));assert.equal(data.namespaceRows.length,245,'Wrong namespace row count')
 const digest=createHash('sha256');digest.update('[')
 let namespaceRowsJsonBytes=2
 const totals={roots:245,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPassSum:0,legacyCaptureRecordsJsonBytesSum:0,maxLegacyCaptureRecordsJsonBytes:0,hashCallsPerActor:0,hashBytesPerActor:0,hashBytesCombined:0,originalDirectories:original.originalDirectories.length,rootManifests:original.plans.length}
 const plans=data.namespaceRows.map((row,index)=>{
  exactKeys(row,['sourceNodeIndex','namespace'],'namespace row')
  const source=original.plans[index]
  assert.equal(row.sourceNodeIndex,source.sourceNodeIndex,'Namespace row does not match its original builder index')
  const ns=row.namespace
  exactKeys(ns,['metadataSha256',...NUMBERS,'perPassPortCalls','totalPortCalls'],'namespace summary')
  assert.match(ns.metadataSha256,/^[a-f0-9]{64}$/)
  for(const key of [...NUMBERS,'perPassPortCalls','totalPortCalls'])integer(ns[key],0,Number.MAX_SAFE_INTEGER,'namespace '+key)
  integer(ns.entries,1,300000,'namespace entries');integer(ns.files,1,300000,'namespace files');integer(ns.directories,1,300000,'namespace directories')
  assert.equal(ns.symlinks,0,'Tool payload plan excludes internal symlinks')
  assert.equal(ns.entries,ns.files+ns.directories,'Namespace entry counts differ')
  integer(ns.metadataBytesPerPass,1,TOTAL,'metadata bytes per pass');integer(ns.legacyCaptureRecordsJsonBytes,2,TOTAL,'legacy encoded width')
  integer(ns.logicalFileBytes,source.manifest.bytes,68977346,'logical file bytes')
  integer(ns.maxFileBytes,source.manifest.bytes,ns.logicalFileBytes,'maximum file bytes')
  integer(ns.perPassPortCalls,1,1000000,'namespace ports per pass');integer(ns.totalPortCalls,1,1000000,'namespace total ports')
  assert.equal(ns.totalPortCalls,2*ns.perPassPortCalls,'Namespace pass counters differ')
  const encoded=JSON.stringify(row),bytes=Buffer.byteLength(encoded)
  assert.ok(bytes<=SMALL,'Namespace row exceeds its bound')
  namespaceRowsJsonBytes+=bytes+(index?1:0)
  assert.ok(namespaceRowsJsonBytes<=TOTAL,'Namespace rows exceed their encoded bound')
  if(index)digest.update(',');digest.update(encoded)
  const namespace=Object.fromEntries(['metadataSha256',...NUMBERS].map(key=>[key,ns[key]]))
  const request={sourceRootIndex:source.sourceNodeIndex,root:source.root,rootIdentity:source.identity,manifestIdentity:source.manifest.identity,manifestBytes:source.manifest.bytes,manifestSha256:source.manifest.sha256,namespace}
  const plan={...source,request}
  assert.ok(Buffer.byteLength(JSON.stringify(plan))<=SMALL,'Returned payload plan exceeds its row bound')
  totals.entries+=ns.entries;totals.files+=ns.files;totals.directories+=ns.directories;totals.symlinks+=ns.symlinks
  totals.logicalFileBytes+=ns.logicalFileBytes;totals.maxFileBytes=Math.max(totals.maxFileBytes,ns.maxFileBytes)
  totals.metadataBytesPerPassSum+=ns.metadataBytesPerPass;totals.legacyCaptureRecordsJsonBytesSum+=ns.legacyCaptureRecordsJsonBytes
  totals.maxLegacyCaptureRecordsJsonBytes=Math.max(totals.maxLegacyCaptureRecordsJsonBytes,ns.legacyCaptureRecordsJsonBytes)
  totals.hashCallsPerActor+=2*ns.files;totals.hashBytesPerActor+=2*ns.logicalFileBytes
  return plan
 })
 digest.update(']')
 const namespaceRowsSha256=digest.digest('hex')
 assert.equal(namespaceRowsSha256,EXPECTED_ROWS_SHA,'Saved namespace row digest differs')
 assert.equal(namespaceRowsJsonBytes,EXPECTED_ROWS_BYTES,'Saved namespace encoded byte count differs')
 totals.hashBytesCombined=2*totals.hashBytesPerActor
 assert.deepEqual(totals,EXPECTED_TOTALS,'Derived payload plan totals differ')
 const result={plans,originalDirectories:original.originalDirectories,totals,namespaceRowsSha256,namespaceRowsJsonBytes,candidateOnly:true,savedDataOnly:true,actualTargetFilesystemQueried:false,actualPayloadHashQueryGo:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 assert.ok(Buffer.byteLength(JSON.stringify(result))<=TOTAL,'Returned payload plan metadata exceeds its bound')
 return freeze(result)
}
