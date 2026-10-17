import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party selected production binding helper.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

test('production Main distinguishes unavailable saved details from unsupported arguments without leaking private paths', () => {
  const digest='a'.repeat(64),status={installed:true,enabled:true,digest,hasPrevious:false}
  const source=ts.transpileModule(`(${argumentMainBindings().state})`,{compilerOptions:{target:ts.ScriptTarget.ES2024,module:ts.ModuleKind.CommonJS}}).outputText
  const state=runInNewContext(source,{Error,userRaycastRegistry:undefined,userRaycastInstall:{status:()=>status,launchInfo:()=>{throw Error('Cannot read /private/owned/metadata')}}})()
  assert.equal(isUserRaycastStatus(state),true);assert.equal(state.launch,undefined);assert.equal(state.launchError,'Command details could not be read. Review this installation.');assert.ok(!JSON.stringify(state).includes('/private/'))
})
