
import assert from 'node:assert/strict'
import {lstatSync,readlinkSync} from 'node:fs'
import {isAbsolute,normalize,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {types} from 'node:util'

const fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=stat=>Object.fromEntries(fields.map(k=>[k,String(stat[k])]))
function data(value,keys){
 assert.ok(value!==null&&typeof value==='object'&&!types.isProxy(value),'Expected plain data')
 const proto=Object.getPrototypeOf(value);assert.ok(proto===null||proto===Object.prototype,'Expected plain data')
 const descriptors=Object.getOwnPropertyDescriptors(value),own=Reflect.ownKeys(descriptors)
 assert.ok(own.every(k=>typeof k==='string'));assert.deepEqual(own.sort(),[...keys].sort())
 return Object.fromEntries(keys.map(k=>{const d=descriptors[k];assert.ok(d&&Object.hasOwn(d,'value'),'Expected data properties');return[k,d.value]}))
}
function string(value,maximum){
 assert.ok(typeof value==='string'&&Buffer.byteLength(value)<=maximum)
 assert.equal(Buffer.from(value).toString('utf8'),value);assert.ok(!/[\u0000-\u001f\u007f]/u.test(value))
 return value
}
function path(value){string(value,1024);assert.ok(isAbsolute(value)&&normalize(value)===value&&dirname(value)!==value);return value}
function identity(value){
 const id=data(value,fields)
 for(const k of fields){const v=id[k];assert.ok(typeof v==='string'&&v.length<=64);assert.ok((k==='mtimeNs'||k==='ctimeNs')?/^-?(0|[1-9][0-9]*)$/.test(v):/^(0|[1-9][0-9]*)$/.test(v));assert.notEqual(v,'-0')}
 assert.equal(id.uid,String(process.getuid()));return Object.freeze(id)
}
export function inspectPinnedAliasTerminalMetadata(request){
 const progress={leafLstatAttempts:0,leafLstatCompletions:0,readlinkAttempts:0,readlinkCompletions:0,guardAttempts:0,guardCompletions:0,literalBytes:0}
 try{
  const args=data(request,['alias','terminal','byteBudget','guardSource']),a=data(args.alias,['path','identity','literalTarget']),t=data(args.terminal,['path','identity','kind'])
  const alias=Object.freeze({path:path(a.path),identity:identity(a.identity),literalTarget:string(a.literalTarget,196)}),terminal=Object.freeze({path:path(t.path),identity:identity(t.identity),kind:t.kind}),guard=args.guardSource
  assert.ok(typeof guard==='function'&&!types.isProxy(guard));assert.ok(Number.isSafeInteger(args.byteBudget)&&args.byteBudget>=0&&args.byteBudget<=196&&!Object.is(args.byteBudget,-0))
  const expected=Buffer.from(alias.literalTarget);assert.ok(expected.length>0&&expected.length<=args.byteBudget);assert.equal(BigInt(alias.identity.size),BigInt(expected.length))
  assert.equal(BigInt(alias.identity.mode)&0o170000n,0o120000n);assert.ok(terminal.kind==='file'||terminal.kind==='directory');assert.equal(BigInt(terminal.identity.mode)&0o170000n,terminal.kind==='file'?0o100000n:0o040000n)
  function guarded(){progress.guardAttempts++;const result=guard();progress.guardCompletions++;assert.ok(!types.isPromise(result),'Guard must be synchronous')}
  function stat(expected,kind){progress.leafLstatAttempts++;const observed=lstatSync(expected.path,{bigint:true});progress.leafLstatCompletions++;assert.ok(kind==='alias'?observed.isSymbolicLink():kind==='file'?observed.isFile()&&!observed.isSymbolicLink():observed.isDirectory()&&!observed.isSymbolicLink());assert.deepEqual(full(observed),expected.identity)}
  guarded();stat(alias,'alias');stat(terminal,terminal.kind)
  progress.readlinkAttempts++;const literal=readlinkSync(alias.path,{encoding:'buffer'});progress.readlinkCompletions++;assert.ok(Buffer.isBuffer(literal));progress.literalBytes=literal.length;assert.ok(literal.length<=args.byteBudget&&literal.length<=196);assert.ok(literal.equals(expected));const decoded=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(literal);assert.equal(decoded,alias.literalTarget)
  stat(alias,'alias');stat(terminal,terminal.kind);guarded()
  const snapshot=Object.freeze({...progress}),record=Object.freeze({aliasMetadataAndLiteralMatched:true,terminalMetadataMatched:true,literalBytes:literal.length,literalSha256:createHash('sha256').update(literal).digest('hex'),leafLstatAttempts:progress.leafLstatAttempts,leafLstatCompletions:progress.leafLstatCompletions,readlinkAttempts:progress.readlinkAttempts,readlinkCompletions:progress.readlinkCompletions,guardAttempts:progress.guardAttempts,guardCompletions:progress.guardCompletions,regularFileBodyQueries:0,metadataCandidateOnly:true,copyEligible:false})
  return Object.freeze({ok:true,record,progress:snapshot})
 }catch(error){return Object.freeze({ok:false,error,progress:Object.freeze({...progress})})}
}
