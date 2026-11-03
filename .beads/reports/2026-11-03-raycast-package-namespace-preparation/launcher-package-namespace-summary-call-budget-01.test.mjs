import test from 'node:test';
import assert from 'node:assert/strict';
import { captureNamespaceSummary } from './launcher-package-namespace-summary-01.mjs';
import { createNamespaceSummaryFixture } from './launcher-package-namespace-summary-fixture-01.mjs';
const invoke=(f,options={})=>captureNamespaceSummary(f.ports,f.expectedOptions(options));

test('refuses before exceeding the shared two-pass port-call cap',()=>{
 const f=createNamespaceSummaryFixture();
 assert.throws(()=>invoke(f,{maxPortCalls:3}),/port calls.*cap/i);
 assert.equal(f.events.length,3);
});
test('captures exact total port-call use and shares the cap across both passes',()=>{
 const f=createNamespaceSummaryFixture(),result=invoke(f);
 assert.equal(result.portCalls,f.events.length);
 assert.equal(result.portCalls,result.perPassPortCalls*2);
 assert.equal(result.maxPortCalls,1000000);
 const exact=createNamespaceSummaryFixture();
 assert.equal(invoke(exact,{maxPortCalls:result.portCalls}).snapshotComplete,true);
 const short=createNamespaceSummaryFixture();
 assert.throws(()=>invoke(short,{maxPortCalls:result.portCalls-1}),/port calls.*cap/i);
 assert.equal(short.events.length,result.portCalls-1);
});
test('validates port-call bounds before I/O',()=>{
 for(const maxPortCalls of [0,-1,1000001,1.5,Number.MAX_SAFE_INTEGER+1]){
  const f=createNamespaceSummaryFixture();
  assert.throws(()=>invoke(f,{maxPortCalls}));
  assert.equal(f.events.length,0);
 }
});
