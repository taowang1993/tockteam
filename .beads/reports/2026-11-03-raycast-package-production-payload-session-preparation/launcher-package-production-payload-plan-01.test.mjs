import assert from 'node:assert/strict'
import test from 'node:test'
import { preparePayloadPlan } from './launcher-package-production-payload-session-01.mjs'
import { readPayloadPlanFixture } from './launcher-package-production-payload-plan-fixtures-01.mjs'
test('binds all 84 payload requests to their saved source rows, original parents and census rows',()=>{
  const data=readPayloadPlanFixture(),plan=preparePayloadPlan(data)
  assert.equal(plan.plans.length,84);assert.equal(plan.directories.length,177)
  assert.deepEqual(plan.plans.map(p=>p.index),Array.from({length:85},(_,i)=>i).filter(i=>i!==9))
  for(const item of plan.plans) {
    const source=data.sourceRoots.rows[item.index],mapping=data.namespaceInputs.roots[item.index],row=data.namespace.rows[item.index]
    assert.equal(item.path,data.sourceRoots.sourcePrefix+'/'+source[5])
    assert.equal(item.base,data.sourceRoots.sourcePrefix+'/'+mapping[1])
    assert.equal(item.root,mapping[2]);assert.equal(item.request.sourceRootIndex,item.index)
    assert.equal(item.request.root,item.root);assert.equal(item.request.manifestSha256,source[8])
    assert.equal(item.request.namespace.metadataSha256,row[1])
    assert.equal(item.request.namespace.logicalFileBytes,row[8])
    assert.ok(item.chain.some(parent=>parent.path===data.sourceRoots.sourcePrefix))
    assert.equal(Object.isFrozen(item.request),true)
  }
  assert.equal(plan.totals.logicalFileBytes,16092368)
  assert.equal(plan.totals.files,4126)
})
