import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { Script, createContext } from 'node:vm'

const ROOT='js-yaml/',ENTRY=ROOT+'index.js',MAX_SOURCE=1048576,MAX_INPUT=1048576,MAX_JSON=4194304,MAX_NODES=100000,MAX_DEPTH=64
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
function utf8(text){return typeof text==='string'&&Buffer.from(text).toString()===text}
function normalizeData(root){
 const seen=new WeakSet();let nodes=0,bytes=0
 function spend(size){bytes+=size;assert.ok(bytes<=MAX_JSON,'Parsed JSON encoding exceeds its bound')}
 function clone(value,depth){
  assert.ok(depth<=MAX_DEPTH&&++nodes<=MAX_NODES,'Parsed data depth or node count exceeds its bound')
  if(value===null){spend(4);return null}
  if(typeof value==='boolean'){spend(value?4:5);return value}
  if(typeof value==='string'){assert.ok(utf8(value),'Parsed string is not valid UTF-8');spend(Buffer.byteLength(JSON.stringify(value)));return value}
  if(typeof value==='number'){
   assert.ok(Number.isFinite(value)&&(!Number.isInteger(value)||Number.isSafeInteger(value))&&!Object.is(value,-0),'Parsed number is not losslessly JSON-compatible')
   spend(Buffer.byteLength(JSON.stringify(value)));return value
  }
  assert.ok(value&&typeof value==='object','Parsed value is not JSON data')
  assert.ok(!seen.has(value),'Parsed data repeats or cycles an object');seen.add(value)
  const keys=Reflect.ownKeys(value);assert.ok(keys.every(key=>typeof key==='string'),'Parsed object has symbol keys')
  assert.ok(keys.length<=MAX_NODES-nodes+1,'Parsed object exceeds its key bound')
  spend(2)
  if(Array.isArray(value)){
   const length=Object.getOwnPropertyDescriptor(value,'length')?.value
   assert.ok(Number.isSafeInteger(length)&&length>=0&&keys.length===length+1,'Parsed array has extra or missing fields')
   const result=[]
   for(let i=0;i<length;i++){
    const descriptor=Object.getOwnPropertyDescriptor(value,String(i));assert.ok(descriptor&&Object.hasOwn(descriptor,'value')&&descriptor.enumerable,'Parsed array lacks a data element')
    if(i)spend(1);result.push(clone(descriptor.value,depth+1))
   }
   return result
  }
  const prototype=Object.getPrototypeOf(value)
  assert.ok(prototype===null||Object.getPrototypeOf(prototype)===null,'Parsed value is not a plain object')
  const result={}
  for(let i=0;i<keys.length;i++){
   const key=keys[i],descriptor=Object.getOwnPropertyDescriptor(value,key)
   assert.ok(utf8(key)&&descriptor&&Object.hasOwn(descriptor,'value')&&descriptor.enumerable,'Parsed object lacks a JSON data property')
   if(i)spend(1);spend(Buffer.byteLength(JSON.stringify(key))+1)
   Object.defineProperty(result,key,{value:clone(descriptor.value,depth+1),enumerable:true,writable:true,configurable:true})
  }
  return result
 }
 return clone(root,0)
}

// Only authenticated, reviewed library code belongs in this map.
// The VM/relative-module boundary is not a sandbox for hostile code.
export function createPinnedYamlParser({modules}){
 assert.ok(Array.isArray(modules)&&modules.length>=1&&modules.length<=32,'Invalid parser module count')
 const sources=new Map();let total=0
 // Authenticate every module and take private source snapshots before any factory.
 for(const module of modules){
  assert.ok(module&&typeof module==='object'&&!Array.isArray(module))
  assert.deepEqual(Object.keys(module).sort(),['bytes','content','id','sha256'])
  const {id,content,bytes,sha256}=module
  assert.ok(utf8(id)&&id.length>0&&Buffer.byteLength(id)<=4096&&!id.includes('\0')&&posix.normalize(id)===id&&(id===ENTRY||id.startsWith(ROOT+'lib/'))&&id.endsWith('.js'),'Invalid parser module ID')
  assert.ok(!sources.has(id),'Duplicate parser module ID')
  assert.ok(Buffer.isBuffer(content)&&Number.isSafeInteger(bytes)&&bytes>=1&&bytes<=65536&&content.length===bytes,'Invalid parser module byte bound')
  assert.match(sha256,/^[a-f0-9]{64}$/);assert.equal(hash(content),sha256,'Parser module SHA differs')
  const text=content.toString();assert.ok(Buffer.from(text).equals(content)&&!text.includes('\0'),'Parser module is not valid UTF-8 source')
  total+=bytes;assert.ok(total<=MAX_SOURCE,'Parser source bytes exceed their bound');sources.set(id,text)
 }
 assert.ok(sources.has(ENTRY),'Parser entry module is missing')
 const context=createContext(Object.create(null),{codeGeneration:{strings:false,wasm:false},microtaskMode:'afterEvaluate'}),cache=new Map()
 function load(id){
  if(cache.has(id))return cache.get(id).exports
  const text=sources.get(id);assert.equal(typeof text,'string','Parser module is not in the admitted map')
  const module=Object.create(null);module.exports=Object.create(null);cache.set(id,module)
  const require=request=>{
   assert.ok(utf8(request)&&Buffer.byteLength(request)<=4096&&!request.includes('\0')&&(request.startsWith('./')||request.startsWith('../')),'Only relative admitted parser modules are allowed')
   let target=posix.normalize(posix.join(posix.dirname(id),request));if(!target.endsWith('.js'))target+='.js'
   assert.ok(target.startsWith(ROOT)&&sources.has(target),'Parser require leaves the admitted module map')
   return load(target)
  }
  const previousModule=context.__module,previousRequire=context.__require
  context.__module=module;context.__require=require
  try{
   const script=new Script('(function(exports, require, module){\n'+text+'\n}).call(__module.exports, __module.exports, __require, __module)',{filename:id})
   script.runInContext(context,{timeout:1000})
  }finally{
   if(previousModule===undefined)delete context.__module;else context.__module=previousModule
   if(previousRequire===undefined)delete context.__require;else context.__require=previousRequire
  }
  return module.exports
 }
 const library=load(ENTRY),loadDescriptor=Object.getOwnPropertyDescriptor(library,'load'),schemaDescriptor=Object.getOwnPropertyDescriptor(library,'JSON_SCHEMA')
 assert.ok(loadDescriptor&&typeof loadDescriptor.value==='function'&&schemaDescriptor&&schemaDescriptor.value&&typeof schemaDescriptor.value==='object','Parser entry lacks its fixed API')
 context.__yaml=library
 const parseScript=new Script('__yaml.load(__input, {schema: __yaml.JSON_SCHEMA, maxDepth: 64, filename: "pnpm-lock.yaml"})',{filename:'pinned-lock-metadata-parse'})
 let failed=false
 return Object.freeze({parse(text){
  assert.equal(failed,false,'Parser was retired after a failed call')
  assert.ok(utf8(text)&&text.length>0&&!text.includes('\0')&&Buffer.byteLength(text)<=MAX_INPUT,'Invalid parser input')
  context.__input=text
  try{return normalizeData(parseScript.runInContext(context,{timeout:5000}))}
  catch(error){failed=true;throw error}
  finally{delete context.__input}
 }})
}
