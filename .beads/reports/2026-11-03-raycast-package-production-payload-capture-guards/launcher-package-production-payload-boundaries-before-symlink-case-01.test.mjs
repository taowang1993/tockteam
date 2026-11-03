import test from 'node:test';
import assert from 'node:assert/strict';
import { createPayloadCaptureSession } from './launcher-package-production-payload-capture-01.mjs';
import { makePayloadFixture } from './launcher-package-production-payload-fixtures-01.mjs';

const requestOf=(f,patch={})=>{
 const base={...f.request,rootIdentity:{...f.request.rootIdentity},manifestIdentity:{...f.request.manifestIdentity},namespace:{...f.request.namespace}};
 return {...base,...patch,rootIdentity:patch.rootIdentity??base.rootIdentity,manifestIdentity:patch.manifestIdentity??base.manifestIdentity,namespace:patch.namespace??base.namespace};
};
const sessionOf=(f,patch={})=>createPayloadCaptureSession({...f.options,...patch});
const hashes=f=>f.events.filter(event=>event.operation==='hashFile');

 test('rejects a changed original root identity before hashing and keeps the failure sticky',()=>{
  const f=makePayloadFixture(),session=sessionOf(f);let statCalls=0;
  const ports={...f.ports,stat(path){statCalls++;const value=f.ports.stat(path);if(path==='pkg')value.ino='999';return value;}};
  let first;try{session.capture(requestOf(f),ports);}catch(error){first=error;}
  assert.ok(first);assert.equal(hashes(f).length,0);assert.equal(session.summary().failed,true);
  const eventsAfterFailure=f.events.length,statsAfterFailure=statCalls;
  assert.throws(()=>session.capture(requestOf(f),ports),error=>error===first);
  assert.equal(f.events.length,eventsAfterFailure);assert.equal(statCalls,statsAfterFailure);
 });

test('rejects a namespace census digest that differs from the saved row',()=>{
 const f=makePayloadFixture(),session=sessionOf(f),request=requestOf(f,{namespace:{...f.request.namespace,metadataSha256:'0'.repeat(64)}});
 assert.throws(()=>session.capture(request,f.ports));assert.equal(session.summary().completedRoots,0);assert.equal(session.summary().failed,true);
});

test('rejects an original package manifest SHA that differs from captured content',()=>{
 const f=makePayloadFixture(),session=sessionOf(f),request=requestOf(f,{manifestSha256:'0'.repeat(64)});
 assert.throws(()=>session.capture(request,f.ports));assert.equal(session.summary().completedRoots,0);assert.equal(session.summary().failed,true);
});

test('rejects a changed original package manifest identity',()=>{
 const f=makePayloadFixture(),session=sessionOf(f),manifestIdentity={...f.request.manifestIdentity,ino:'999'},request=requestOf(f,{manifestIdentity});
 assert.throws(()=>session.capture(request,f.ports));assert.equal(session.summary().completedRoots,0);assert.equal(session.summary().failed,true);
});

test('refuses an internal symlink before calling the underlying readlink port',()=>{
 const f=makePayloadFixture();f.nodes.set('pkg/shortcut',{identity:{dev:'7',ino:'15',uid:'501',mode:String(0o120777),size:'5',mtimeNs:'123',ctimeNs:'456'},target:'a.txt'});
 let underlyingReadLink=0;const ports={...f.ports,readLink(...args){underlyingReadLink++;return f.ports.readLink(...args);}};const session=sessionOf(f);
 assert.throws(()=>session.capture(requestOf(f),ports));assert.equal(underlyingReadLink,0);assert.equal(session.summary().completedRoots,0);
});

test('refuses an insufficient two-pass payload hash budget before port I/O',()=>{
 const f=makePayloadFixture(),session=sessionOf(f,{maxHashBytes:15});
 assert.throws(()=>session.capture(requestOf(f),f.ports));assert.equal(f.events.length,0);assert.equal(session.summary().portCalls,0);assert.equal(session.summary().failed,true);
});

test('stops before invoking a second port when the per-session call limit is reached',()=>{
 const f=makePayloadFixture(),session=sessionOf(f,{maxPortCalls:1});
 assert.throws(()=>session.capture(requestOf(f),f.ports));assert.equal(f.events.length,1);assert.equal(session.summary().portCalls,1);assert.equal(session.summary().completedRoots,0);
});

test('a deadline raised by the first file hash stops after that call returns',()=>{
 const f=makePayloadFixture();let time=0;const session=sessionOf(f,{deadlineMs:1,now:()=>time});
 const ports={...f.ports,hashFile(...args){const result=f.ports.hashFile(...args);time=2;return result;}};
 assert.throws(()=>session.capture(requestOf(f),ports));assert.equal(hashes(f).length,1);assert.equal(session.summary().hashCalls,1);assert.equal(session.summary().completedRoots,0);
});

test('rejects the saved YAML root index and indices outside the accepted range before I/O',()=>{
 for(const sourceRootIndex of [9,-1,85]){
  const f=makePayloadFixture(),session=sessionOf(f);assert.throws(()=>session.capture(requestOf(f,{sourceRootIndex}),f.ports));
  assert.equal(f.events.length,0);assert.equal(session.summary().portCalls,0);
 }
});

test('rejects a duplicate source root after success without more port calls',()=>{
 const f=makePayloadFixture(),session=sessionOf(f);const first=session.capture(requestOf(f),f.ports);assert.equal(first.captureComplete,true);const eventCount=f.events.length,summary=session.summary();
 assert.throws(()=>session.capture(requestOf(f),f.ports));assert.equal(f.events.length,eventCount);assert.equal(session.summary().completedRoots,summary.completedRoots);assert.equal(session.summary().failed,true);
});

test('preflights an async port without invoking it',()=>{
 const f=makePayloadFixture(),session=sessionOf(f);let calls=0;const ports={...f.ports,stat:async path=>{calls++;return f.ports.stat(path);}};
 assert.throws(()=>session.capture(requestOf(f),ports),/synchronous/i);assert.equal(calls,0);assert.equal(f.events.length,0);
});

test('rejects a thenable port result and drains its rejection',async()=>{
 const f=makePayloadFixture(),session=sessionOf(f);let calls=0,thenCalls=0;
 const ports={...f.ports,stat(){calls++;return{then(_resolve,reject){thenCalls++;reject(new Error('synthetic port rejection'));}};}};
 assert.throws(()=>session.capture(requestOf(f),ports),/synchronous/i);await new Promise(resolve=>setImmediate(resolve));
 assert.equal(calls,1);assert.equal(thenCalls,1);assert.equal(session.summary().failed,true);
});

test('rejects a current file larger than the saved census maximum before hashing it',()=>{
 const f=makePayloadFixture(),node=f.nodes.get('pkg/a.txt');node.payload=Buffer.from('four');node.identity.size='4';const session=sessionOf(f);
 assert.throws(()=>session.capture(requestOf(f),f.ports));assert.equal(hashes(f).some(event=>event.path==='pkg/a.txt'),false);assert.equal(session.summary().completedRoots,0);
});

test('rejects a backward clock before any payload port call',()=>{
 const f=makePayloadFixture();let values=[1,0];const session=sessionOf(f,{now:()=>values.shift()??0});
 assert.throws(()=>session.capture(requestOf(f),f.ports));assert.equal(f.events.length,0);assert.equal(session.summary().portCalls,0);
});

test('rejects a nonfinite initial clock value',()=>{
 const f=makePayloadFixture();assert.throws(()=>createPayloadCaptureSession({...f.options,now:()=>Number.NaN}));assert.equal(f.events.length,0);
});

test('enforces the retained metadata-record byte width before payload hashing',()=>{
 const f=makePayloadFixture(),session=sessionOf(f),request=requestOf(f,{namespace:{...f.request.namespace,legacyCaptureRecordsJsonBytes:2}});
 assert.throws(()=>session.capture(request,f.ports));assert.equal(hashes(f).length,0);assert.equal(session.summary().completedRoots,0);
});
