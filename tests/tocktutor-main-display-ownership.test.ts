import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import test from 'node:test'

type OwnershipFixture = Readonly<{
  scenario: 'success' | 'capture-error'
  events: Readonly<{ negativeGroupSignals: readonly unknown[]; pgrepQueries: number
    numericSignals: readonly unknown[]; closedDuringCapture: boolean; censusAfterClose: number }>
  retired: boolean
  report: Readonly<{ checksPassed: boolean; cleanupPassed: boolean; failure?: string; cleanupFailure?: string }>
  errors: readonly string[]
}>

const repo=resolve(import.meta.dirname,'..')
function runFixture(scenario:OwnershipFixture['scenario']):OwnershipFixture {
  const result=spawnSync(process.execPath,['--experimental-vm-modules',join(repo,'tests/fixtures/tocktutor-main-display-ownership.mjs'),join(repo,'scripts/tocktutor-main-display-proof.mjs'),scenario],{
    encoding:'utf8',timeout:5000,env:{HOME:'/private/home',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'},
  })
  assert.equal(result.status,0,`${result.stderr}\n${result.stdout}`)
  return JSON.parse(result.stdout.trim()) as OwnershipFixture
}

for(const scenario of ['success','capture-error'] as const)test(`main-display ${scenario} retires its exact owned group after capture`,()=>{
  const result=runFixture(scenario)
  assert.equal(result.events.closedDuringCapture,true,'The fake root closes while capture is active')
  assert.ok(result.events.censusAfterClose>0,'Post-close census must report no owned actors')
  assert.equal(result.events.negativeGroupSignals.length,0,'No negative-PGID signals are allowed')
  assert.equal(result.events.pgrepQueries,0,'No pgrep-by-saved-group query is allowed')
  assert.equal(result.events.numericSignals.length,0,'The fixture must not signal numeric process IDs')
  assert.equal(result.retired,true,'The real exact-child helper must record group retirement')
  assert.equal(result.report.cleanupPassed,true)
  assert.deepEqual(result.errors,[])
  if(scenario==='success'){
    assert.equal(result.report.checksPassed,true)
    assert.equal(result.report.failure,undefined)
  }else{
    assert.equal(result.report.checksPassed,false)
    assert.match(result.report.failure??'',/Controlled capture refusal/u)
  }
})
