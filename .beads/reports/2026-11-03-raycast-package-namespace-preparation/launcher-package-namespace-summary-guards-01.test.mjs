import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { captureNamespaceSummary } from './launcher-package-namespace-summary-01.mjs';
import { createNamespaceSummaryFixture } from './launcher-package-namespace-summary-fixture-01.mjs';

const invoke=(f,options={})=>captureNamespaceSummary(f.ports,f.expectedOptions(options));

test('rejects missing, extra, and type-changed full7 identity fields before enumeration', () => {
  for (const bad of [
    Object.fromEntries(Object.entries(createNamespaceSummaryFixture().identity).filter(([k])=>k!=='ctimeNs')),
    {...createNamespaceSummaryFixture().identity,extra:'1'},
    {...createNamespaceSummaryFixture().identity,ino:1},
  ]) {
    const f=createNamespaceSummaryFixture();
    assert.throws(()=>invoke(f,{expectedRootIdentity:bad}));
    assert.equal(f.namesCalls.size,0);
  }
});

test('checks the pinned root identity before requesting names', () => {
  const f=createNamespaceSummaryFixture();f.setIdentity(f.root,{ino:'999'});
  assert.throws(()=>invoke(f));assert.equal(f.namesCalls.size,0);
});

test('rechecks the root pin before the second pass enumeration', () => {
  const f=createNamespaceSummaryFixture();
  f.hooks.names=(path,count,names)=>{if(path===f.root&&count===1)f.setIdentity(f.root,{ino:'999'});return{names,complete:true};};
  assert.throws(()=>invoke(f));
  assert.ok((f.namesCalls.get(f.root)||0)<=1);
});

test('detects metadata changes between complete passes', () => {
  const f=createNamespaceSummaryFixture();
  f.hooks.names=(path,count,names,node)=>{
    if(path===f.root&&count===2)f.setIdentity(f.root+'/sub/blob.bin',{mtimeNs:'999999'});
    return{names,complete:true};
  };
  assert.throws(()=>invoke(f));
});

test('enforces entry and encoded metadata byte budgets', () => {
  const f=createNamespaceSummaryFixture();assert.throws(()=>invoke(f,{maxEntries:1}));
  const g=createNamespaceSummaryFixture();assert.throws(()=>invoke(g,{maxMetadataBytes:1}));
});

test('rejects malformed, duplicate, and incomplete name listings', () => {
  for(const bad of ['../escape','nested/path','', 'x\0y',String.fromCharCode(0xd800),'x'.repeat(1025)]){
    const f=createNamespaceSummaryFixture();f.setNames(f.root,[bad]);assert.throws(()=>invoke(f));
  }
  const duplicate=createNamespaceSummaryFixture();duplicate.setNames(duplicate.root,['empty','empty']);assert.throws(()=>invoke(duplicate));
  const incomplete=createNamespaceSummaryFixture();incomplete.setNames(incomplete.root,['empty'],false);assert.throws(()=>invoke(incomplete));
});

test('rejects invalid ownership, directory mode, and entry type', () => {
  const owner=createNamespaceSummaryFixture();owner.setIdentity(owner.root+'/empty',{uid:'502'});assert.throws(()=>invoke(owner));
  const mode=createNamespaceSummaryFixture();mode.setIdentity(mode.root+'/sub',{mode:String(0o40775)});assert.throws(()=>invoke(mode));
  const type=createNamespaceSummaryFixture();type.hooks.stat=(path,count,value)=>path===type.root+'/empty'?{...value,mode:String(0o10644)}:value;assert.throws(()=>invoke(type));
});

test('preflights native async ports without invoking or rejecting their promises', () => {
  for(const portName of ['stat','names','readLink']){
    const f=createNamespaceSummaryFixture();let calls=0;
    f.ports[portName]=async()=>{calls++;return portName==='names'?{names:[],complete:true}:{};};
    assert.throws(()=>invoke(f),/synchronous/i);assert.equal(calls,0);
  }
});

test('rejects a returned thenable without calling its then method', async () => {
  const f=createNamespaceSummaryFixture();let calls=0,thenCalls=0;
  f.ports.names=()=>{calls++;return{names:[],complete:true,then(){thenCalls++;}};};
  assert.throws(()=>invoke(f),/synchronous/i);assert.equal(calls,1);await Promise.resolve();assert.equal(thenCalls,0);
});

test('uses indexed names and ignores a custom array iterator', () => {
  const f=createNamespaceSummaryFixture();let iteratorReads=0;const names=['empty','link','sub','μ.txt'];
  Object.defineProperty(names,Symbol.iterator,{get(){iteratorReads++;return function*(){yield 'injected';};}});
  f.hooks.names=path=>({names:path===f.root?names:['blob.bin'],complete:true});
  const result=invoke(f);assert.equal(iteratorReads,0);assert.equal(result.counts.entries,6);
});

test('accepts a foreign-realm plain full7 identity record', () => {
  const f=createNamespaceSummaryFixture();const expected=runInNewContext('JSON.parse(value)',{value:JSON.stringify(f.identity)});
  const result=captureNamespaceSummary(f.ports,{root:f.root,uid:f.uid,expectedRootIdentity:expected});
  assert.equal(result.snapshotComplete,true);assert.equal(result.contentHashed,false);
});

test('retains literal link text without following it', () => {
  const f=createNamespaceSummaryFixture();f.setLink(f.root+'/link','../../outside/target');
  const result=invoke(f);assert.equal(result.rawLiteralLinksOnly,true);assert.equal(result.contentHashed,false);
  assert.equal(f.events.some(e=>e[0]==='stat'&&e[1].includes('outside')),false);
});

test('rejects an extra field returned by a stat port', () => {
  const f=createNamespaceSummaryFixture();f.hooks.stat=(path,count,value)=>path===f.root+'/empty'?{...value,extra:'1'}:value;
  assert.throws(()=>invoke(f));
});

test('rejects a returned native promise and drains its rejection', async () => {
  const f=createNamespaceSummaryFixture();f.ports.stat=()=>Promise.reject(new Error('Synthetic rejection'));
  assert.throws(()=>invoke(f),/synchronous/i);
  await new Promise(resolve=>setImmediate(resolve));
});

test('enforces valid exact entry and metadata-byte bounds', () => {
  const result=invoke(createNamespaceSummaryFixture(),{maxEntries:6});
  assert.equal(result.counts.entries,6);
  assert.throws(()=>invoke(createNamespaceSummaryFixture(),{maxEntries:5}));
  assert.throws(()=>invoke(createNamespaceSummaryFixture(),{maxMetadataBytes:2}));
  assert.throws(()=>invoke(createNamespaceSummaryFixture(),{maxMetadataBytes:result.metadataBytes-1}));
});

test('rejects empty or malformed literal links', () => {
  for(const target of ['',String.fromCharCode(0),'x'.repeat(4097),String.fromCharCode(0xd800)]){
    const f=createNamespaceSummaryFixture();f.setLink(f.root+'/link',target);assert.throws(()=>invoke(f));
  }
});
