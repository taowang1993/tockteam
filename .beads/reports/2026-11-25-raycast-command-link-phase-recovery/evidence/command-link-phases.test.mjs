import assert from 'node:assert/strict'
import test from 'node:test'
import { runLinkPhases, coldForWarmResume } from './command-link-phases.mjs'

const digest = 'b'.repeat(64)
const coldPath = '/fixture/cold/delivery-result.json'
const verifiedCold = { result: { path: coldPath, sha256:digest }, exit:{code:0,signal:null}, groupRetired:true }
const baseline = { tockteam:{registered:true,identityDigest:'a'.repeat(64)}, tocktutor:{registered:false} }
const changed = { ...baseline, tocktutor:{registered:true,identityDigest:'c'.repeat(64)} }

test('cold failure still records the observed final link handlers', async () => {
  let calls = 0, warmStarted = false
  const result = await runLinkPhases({}, {
    observe: () => ++calls === 1 ? baseline : changed,
    cold: async () => { throw Error('cold helper failed') },
    warm: async () => { warmStarted = true },
  })
  assert.equal(warmStarted,false)
  assert.equal(calls,2)
  assert.equal(result.failure,'cold helper failed')
  assert.equal(result.failureAt,'cold')
  assert.equal(result.handlerAudit.final,'changed')
  assert.deepEqual(result.after,changed)
  assert.equal(result.success,false)
})

test('warm failure retains the clean cold receipt and samples the final handler state', async () => {
  let calls = 0
  const result = await runLinkPhases({}, {
    observe: () => { calls++; return baseline },
    cold: async () => verifiedCold,
    warm: async (ref, journal) => {
      assert.deepEqual(ref,verifiedCold.result)
      assert.equal(journal.warmAttempted,true)
      throw Error('warm helper failed')
    },
  })
  assert.equal(calls,3)
  assert.equal(result.coldVerified,true)
  assert.equal(result.failure,'warm helper failed')
  assert.equal(result.failureAt,'warm')
  assert.deepEqual(result.after,baseline)
  assert.equal(result.handlerAudit.final,'unchanged')
  assert.equal(result.success,false)
})

test('a failed final handler lookup remains unverified after successful delivery', async () => {
  let calls = 0
  const result = await runLinkPhases({}, {
    observe: () => { if (++calls === 3) throw Error('handler observer unavailable'); return baseline },
    cold: async () => verifiedCold,
    warm: async () => ({ result: {sha256:digest} }),
  })
  assert.equal(result.handlerAudit.final,'unavailable')
  assert.equal(result.handlerAudit.failure,'handler observer unavailable')
  assert.equal(result.failureAt,'final-handlers')
  assert.equal(result.success,false)
})

test('a warm resume accepts the original cold result and rejects any attempted warm run', async () => {
  const prior = { schema:'tockteam-command-links-sequence-result/v2', config:digest,
    success:false, coldVerified:true, warmAttempted:false, cold:verifiedCold,
    before:baseline, after:baseline, handlerAudit:{final:'unchanged'} }
  const resume = coldForWarmResume(prior,{ config:digest, coldPath })
  let calledCold = false
  const result = await runLinkPhases({}, {
    observe: () => baseline,
    cold: async () => { calledCold=true; throw Error('cold was repeated') },
    warm: async ref => { assert.deepEqual(ref,verifiedCold.result); return { verified: true } },
    resume,
  })
  assert.equal(calledCold,false)
  assert.equal(result.success,true)
  assert.equal(result.warmAttempted,true)
  assert.throws(() => coldForWarmResume({...prior,warmAttempted:true},{ config:digest,coldPath }), /Warm was already attempted/)
  assert.throws(() => coldForWarmResume({...prior,after:changed},{ config:digest,coldPath }))
  assert.throws(() => coldForWarmResume({...prior,between:changed},{ config:digest,coldPath }), /changed before warm delivery/)
  assert.throws(() => coldForWarmResume({...prior,cold:{...verifiedCold,groupRetired:false}},{ config:digest,coldPath }))
  assert.throws(() => coldForWarmResume(prior,{ config:digest, coldPath:'/other' }))
})

test('a change between launches stops warm delivery even if the handlers later return to baseline', async () => {
  let observations = 0, calledWarm = false
  const result = await runLinkPhases({}, {
    observe: () => ++observations === 2 ? changed : baseline,
    cold: async () => verifiedCold,
    warm: async () => { calledWarm=true },
  })
  assert.equal(calledWarm,false)
  assert.equal(result.handlerAudit.final,'unchanged')
  assert.equal(result.failureAt,'between-handlers')
  assert.equal(result.success,false)
})

test('a changed baseline before the resumed warm check leaves the link undelivered', async () => {
  const result=await runLinkPhases({},{
    observe:()=>changed,
    cold:async()=>{throw Error('unexpected cold launch')},
    warm:async()=>{throw Error('unexpected warm launch')},
    resume: { cold:verifiedCold, baseline },
  })
  assert.equal(result.warmAttempted,false)
  assert.equal(result.failureAt,'resume-baseline')
  assert.equal(result.success,false)
})
