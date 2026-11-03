import assert from 'node:assert/strict'
import test from 'node:test'
import { runPinnedProductionPayloadCapture } from './launcher-package-production-payload-session-01.mjs'
import { createRunnerFixture } from './launcher-package-production-payload-runner-fixtures-01.mjs'
test('drains a rejecting thenable clock before any source callback',async()=>{
  const f=createRunnerFixture()
  const providers={...f.providers,now(){return Promise.reject(new Error('Synthetic Clock Rejection'))}}
  await assert.rejects(runPinnedProductionPayloadCapture(f.config,providers))
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(f.state.originalGuardCalls,0)
  assert.equal(f.state.createSessionCalls,0)
  assert.equal(f.state.createdPorts,0)
})
