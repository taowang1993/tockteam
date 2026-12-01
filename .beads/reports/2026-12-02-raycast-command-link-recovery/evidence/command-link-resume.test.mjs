import assert from 'node:assert/strict'
import { test } from 'node:test'
import { coldForWarmResume, runLinkPhases } from '/private/var/tmp/tockteam-command-links-c6-verified.noindex-A3vCkCi1/command-link-phases-resumable.mjs'
import { assertWarmOnlyApproval, isWarmPrelaunchRefusal, pairedApprovalAnswer, warmOnlyApprovalAnswer, warmStartRefusal } from '/private/var/tmp/tockteam-command-links-c6-verified.noindex-A3vCkCi1/command-link-admission-resumable.mjs'

const config = 'b'.repeat(64)
const coldPath = '/private/tmp/example/cold-url-P39D/delivery-result.json'
const earlyCold = {exit:{code:0,signal:null},groupRetired:true,result:{path:coldPath,sha256:'d'.repeat(64)}}
const baseline = {tockteam:{registered:true,identityDigest:'a'.repeat(64)},tocktutor:{registered:false}}
const journal = () => ({schema:'tockteam-command-links-sequence-result/v2',config})
const unchanged = () => structuredClone(baseline)

test('an expired approval after clean cold delivery preserves cold without entering warm',async()=>{
  const result=journal()
  let warmCalls=0
  await runLinkPhases(result,{
    observe:unchanged,cold:async()=>earlyCold,
    beforeWarm:()=>{throw Error('The warm approval expired')},
    warm:async()=>{warmCalls++;return {launched:true}},
  })
  assert.equal(warmCalls,0)
  assert.equal(result.coldVerified,true)
  assert.equal(result.warmAttempted,false)
  assert.equal(result.failureAt,'before-warm')
  assert.equal(result.handlerAudit.final,'unchanged')
  assert.deepEqual(coldForWarmResume(result,{config,coldPath}),{cold:earlyCold,baseline})
})

test('resuming warm requires the same current handlers and never invokes cold again',async()=>{
  const previous={...journal(),success:false,warmAttempted:false,warmVerified:false,coldVerified:true,cold:earlyCold,before:baseline,after:baseline,handlerAudit:{final:'unchanged'}}
  const resume=coldForWarmResume(previous,{config,coldPath})
  const result=journal()
  await runLinkPhases(result,{
    observe:unchanged,resume,
    cold:()=>assert.fail('A verified cold delivery cannot be replayed'),
    beforeWarm:ref=>assert.deepEqual(ref,earlyCold.result),
    warm:async ref=>{assert.deepEqual(ref,earlyCold.result);return {launched:true}},
  })
  assert.equal(result.success,true)
  let calls=0
  const changed=journal()
  await runLinkPhases(changed,{
    observe:()=>({tockteam:{registered:false},tocktutor:{registered:false}}),resume,
    cold:()=>assert.fail('A verified cold delivery cannot be replayed'),
    warm:async()=>{calls++},
  })
  assert.equal(calls,0)
  assert.equal(changed.failureAt,'resume-baseline')
})

test('a possible warm launch or different source receipt cannot authorize a warm-only start',()=>{
  const base={...journal(),success:false,warmAttempted:false,warmVerified:false,coldVerified:true,cold:earlyCold,before:baseline,after:baseline,handlerAudit:{final:'unchanged'}}
  for(const change of [{warmAttempted:true},{warm:{exit:{code:1,signal:null}}},{config:'c'.repeat(64)},
    {warmVerified:true},{coldVerified:false},{handlerAudit:{final:'changed'}},{cold:{...earlyCold,groupRetired:false}},
    {between:{tockteam:{registered:false},tocktutor:baseline.tocktutor}}]){
    assert.throws(()=>coldForWarmResume({...base,...change},{config,coldPath}))
  }
})

test('the resumed check requires new consent for the exact cold result and ready receipt',()=>{
  const time=Date.parse('2026-12-02T02:00:00.000Z'), readyAt=time-1000
  const approval={schema:'tockteam-command-link-warm-only-approval/v1',config,userReply:warmOnlyApprovalAnswer,
    coldResult:earlyCold.result,confirmedAt:new Date(time-500).toISOString(),warmLaunch:true,normalQuit:true}
  assert.doesNotThrow(()=>assertWarmOnlyApproval(approval,config,earlyCold.result,readyAt,time))
  for(const change of [{userReply:pairedApprovalAnswer},{coldResult:{...earlyCold.result,sha256:'e'.repeat(64)}},
    {config:'a'.repeat(64)},{normalQuit:false},{confirmedAt:new Date(readyAt-1).toISOString()},{confirmedAt:new Date(time+1).toISOString()}]){
    assert.throws(()=>assertWarmOnlyApproval({...approval,...change},config,earlyCold.result,readyAt,time))
  }
  assert.throws(()=>assertWarmOnlyApproval(approval,config,earlyCold.result,readyAt,time+120000),/must be current/u)
})

test('an unlocked Mac and a current approval are both required before warm starts',()=>{
  const time=Date.parse('2026-12-02T02:00:00.000Z')
  const pair={userReply:pairedApprovalAnswer,confirmedAt:new Date(time-100).toISOString()}
  assert.equal(warmStartRefusal(pair,false,time),null)
  assert.equal(warmStartRefusal(pair,true,time),'mac-locked')
  assert.equal(warmStartRefusal(pair,false,time+20*60*1000),'approval-expired')
  const single={...pair,userReply:warmOnlyApprovalAnswer,readyAt:time-200}
  assert.equal(warmStartRefusal(single,false,time+119899),null)
  assert.equal(warmStartRefusal(single,false,time+119900),'approval-expired')
})

test('only a retired warm supervisor with the exact prelaunch refusal proves nothing was launched',()=>{
  const child={exit:{code:4,signal:null},groupRetired:true}
  const scope='f'.repeat(64)
  const stopped={phase:'warm-command-link-prelaunch-refused',reason:'approval-expired',config,approval:scope,
    appLaunched:false,linkSent:false}
  assert.equal(isWarmPrelaunchRefusal(child,stopped,config,scope),true)
  for(const altered of [{appLaunched:true},{linkSent:true},{config:'f'.repeat(64)},{approval:'a'.repeat(64)},{reason:'unknown'}]){
    assert.equal(isWarmPrelaunchRefusal(child,{...stopped,...altered},config,scope),false)
  }
  assert.equal(isWarmPrelaunchRefusal({...child,groupRetired:false},stopped,config,scope),false)
  assert.equal(isWarmPrelaunchRefusal({...child,exit:{code:1,signal:null}},stopped,config,scope),false)
})
