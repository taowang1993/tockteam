
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestActionsApprovalAfterPreparation } from './actions-approval-after-preparation.mjs'

const start=1796459200000, preparedAt=start+214000

test('waits for the slow installation before requesting foreground approval',async()=>{
  let clock=start
  const called=[]
  const result=await requestActionsApprovalAfterPreparation({
    now:()=>clock,
    prepare:async()=>{called.push('prepare');clock=preparedAt;return {copyVerified:true}},
    issueChallenge:async({readyAt,nonce})=>{
      called.push('challenge')
      assert.equal(readyAt,preparedAt)
      assert.match(nonce,/^[\da-f]{32}$/u)
      clock+=4000
      return {approved:true}
    },
    readReceipt:()=>{called.push('receipt');return {confirmedAt:new Date(clock).toISOString()}},
  })
  assert.deepEqual(called,['prepare','challenge','receipt'])
  assert.equal(result.prepared.copyVerified,true)
  assert.equal(result.readyAt,preparedAt)
})

test('refuses approval issued before the exact copy became ready',async()=>{
  await assert.rejects(requestActionsApprovalAfterPreparation({
    now:()=>preparedAt,
    prepare:async()=>({copyVerified:true}),
    issueChallenge:async()=>({approved:true}),
    readReceipt:()=>({confirmedAt:new Date(start+100000).toISOString()}),
  }),/approval predates the prepared Actions copy/u)
})
