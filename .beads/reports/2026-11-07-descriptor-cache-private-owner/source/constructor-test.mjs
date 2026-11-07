import assert from 'node:assert/strict'
import test from 'node:test'
import fs, * as fsNamespace from 'node:fs'
import promises, * as promiseNamespace from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createFullSavedMenuLifetime } from './saved-menu-comparison-full-harness.mjs'
import { createFullSavedMenuFixtureOwner } from './saved-menu-comparison-full-fixture-owner-bulk-policy.mjs'

const repo='/Users/taowang/projects/tockteam',work=dirname(fileURLToPath(import.meta.url))
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0')
assert.equal(process.versions.modules,'137')
assert.equal(process.platform,'darwin')
assert.equal(process.arch,'arm64')
assert.equal(process.env.NODE_OPTIONS,undefined)
assert.equal(process.env.TOCKTEAM_BULK_WITNESS_TARGET,'prototype')
assert.equal(work,join('/Users/taowang/Documents/Codex/2026-10-31/read','work'))
const syncNames=['mkdirSync','lstatSync','realpathSync','openSync','readFileSync','readdirSync','writeFileSync','rmSync','unlinkSync','rmdirSync','chmodSync','fchmodSync','fstatSync','readSync','closeSync','fsyncSync','renameSync','statSync','existsSync']
const promiseNames=['mkdir','open','rename','chmod','rm']
const originalSync=Object.fromEntries(syncNames.map(name=>[name,Object.getOwnPropertyDescriptor(fs,name)]))
const originalPromises=Object.fromEntries(promiseNames.map(name=>[name,Object.getOwnPropertyDescriptor(promises,name)]))
const originalNamedSync=Object.fromEntries(syncNames.map(name=>[name,fsNamespace[name]]))
const originalNamedPromises=Object.fromEntries(promiseNames.map(name=>[name,promiseNamespace[name]]))
function assertOriginalBindings(){
 assert.strictEqual(fsNamespace.default,fs);assert.strictEqual(promiseNamespace.default,promises)
 for(const name of syncNames){assert.deepEqual(Object.getOwnPropertyDescriptor(fs,name),originalSync[name]);assert.strictEqual(fsNamespace[name],originalNamedSync[name])}
 for(const name of promiseNames){assert.deepEqual(Object.getOwnPropertyDescriptor(promises,name),originalPromises[name]);assert.strictEqual(promiseNamespace[name],originalNamedPromises[name])}
}
function forbiddenInputs(){
 const calls={ports:0,lifetime:0}
 const rejectPort=()=>{calls.ports++;throw new Error('Ports must not be called during owner construction')}
 const ports={sample:rejectPort,now:rejectPort,ensureCurrent:rejectPort,digestJobs:rejectPort,measure:rejectPort,snapshot:rejectPort}
 const lifetime={
  canCall(){calls.lifetime++;throw new Error('Lifetime must not be called during owner construction')},
  prepare(){calls.lifetime++;throw new Error('Lifetime must not be called during owner construction')},
  work(){calls.lifetime++;throw new Error('Lifetime must not be called during owner construction')},
  dispose(){calls.lifetime++;throw new Error('Lifetime must not be called during owner construction')},
  snapshot(){calls.lifetime++;throw new Error('Lifetime must not be called during owner construction')},
 }
 return{ports,lifetime,calls}
}
function makeBadSetters(){
 const ordinaryWithForeignPrototype=function(){return undefined}
 Object.setPrototypeOf(ordinaryWithForeignPrototype,{foreignFunctionPrototype:true})
 class InvalidClass {}
 const boundClass=InvalidClass.bind(null)
 let proxyPrototypeTraps=0
 const proxiedOrdinary=new Proxy(function(){return undefined},{
  getPrototypeOf(){proxyPrototypeTraps++;throw new Error('Function proxy prototype trap must not run')},
 })
 return[
  ['undefined',undefined],['null',null],['number',42],['object',{}],
  ['async',async function(){return undefined}],['generator',function*(){return undefined}],
  ['async-generator',async function*(){return undefined}],['function-proxy',proxiedOrdinary],
  ['foreign-function-prototype',ordinaryWithForeignPrototype],
  ['class-constructor',InvalidClass],['bound-class-constructor',boundClass],['opaque-native-function',Math.abs],
 ].map(([name,value])=>({name,value,proxyPrototypeTraps:()=>proxyPrototypeTraps}))
}

test('Full Fixture Owner Rejects Invalid Setup Bulk Policy Before Any Work',()=>{
 for(const row of makeBadSetters()){
  assertOriginalBindings()
  const {ports,lifetime,calls}=forbiddenInputs()
  assert.throws(()=>createFullSavedMenuFixtureOwner({ports,lifetime,applyBulkNoCache:row.value}),{
   name:'TypeError',message:/ordinary synchronous setup bulk policy setter/u,
  },row.name)
  assert.deepEqual(calls,{ports:0,lifetime:0},row.name+' called constructor-scope dependency')
  assert.equal(row.proxyPrototypeTraps(),0,row.name+' invoked a proxy prototype trap')
  assertOriginalBindings()
 }
})

test('Full Fixture Owner Construction Remains Pure With a Valid Setup Bulk Policy',()=>{
 assertOriginalBindings()
 let setterCalls=0,portSnapshots=0,setterSourceGets=0
 const applyBulkNoCache=function(){setterCalls++;return undefined}
 Object.defineProperty(applyBulkNoCache,'toString',{get(){setterSourceGets++;throw new Error('Setter own toString getter must not run')}})
 const lifetime=createFullSavedMenuLifetime()
 const ports={snapshot(){portSnapshots++;return{marker:'constructor-only'}}}
 const owner=createFullSavedMenuFixtureOwner({ports,lifetime,applyBulkNoCache})
 const snapshot=owner.snapshot()
 assert.equal(snapshot.phase,'new');assert.equal(snapshot.workActive,false);assert.equal(snapshot.setupStarted,false)
 assert.equal(snapshot.root,null);assert.equal(snapshot.attempted,false);assert.equal(snapshot.fixtureCreated,false)
 assert.equal(snapshot.ready,false);assert.equal(snapshot.sealed,false);assert.equal(snapshot.fullBuilderImportAttempted,false)
 assert.equal(snapshot.witness,null);assert.equal(snapshot.setupPolicy,null);assert.equal(snapshot.setupPolicySealed,null)
 assert.equal(snapshot.openMenus,0);assert.deepEqual(snapshot.ports,{marker:'constructor-only'})
 assert.equal(portSnapshots,1);assert.equal(setterCalls,0);assert.equal(setterSourceGets,0)
 assertOriginalBindings()
})
