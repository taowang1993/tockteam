import assert from 'node:assert/strict'
import test from 'node:test'
import { createPayloadCaptureSession } from './launcher-package-production-payload-capture-01.mjs'
import { makePayloadFixture } from './launcher-package-production-payload-fixtures-01.mjs'
test('captures a bounded root and binds its metadata, original identities and manifest hash', () => {
  const f=makePayloadFixture(), session=createPayloadCaptureSession(f.options)
  const result=session.capture(f.request,f.ports)
  assert.deepEqual(result.namespace,f.request.namespace)
  assert.deepEqual(result.records,f.records)
  assert.equal(result.captureComplete,true)
  assert.equal(result.atomicSnapshot,false)
  assert.equal(result.sourcePayloadProvenanceAttested,false)
  assert.equal(result.packageExecutionAdmitted,false)
  const summary=session.summary()
  assert.equal(summary.completedRoots,1)
  assert.equal(summary.hashCalls,6)
  assert.equal(summary.hashBytes,16)
  assert.equal(summary.failed,false)
  assert.equal(f.events.filter(e=>e.operation==='hashFile').length,6)
})
