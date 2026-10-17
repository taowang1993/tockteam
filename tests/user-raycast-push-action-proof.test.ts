import assert from 'node:assert/strict'
import { test } from 'node:test'
// @ts-expect-error First-party proof helper is JavaScript.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('Push proof command exercises both public names and visible callback, mount and return state', () => {
  assert.equal(typeof proof.pushActionCommand, 'function', 'Missing first-party Push proof command')
  const code = proof.pushActionCommand()
  for (const phrase of ['Action.Push', 'PushAction', 'onPush', 'useNavigation', 'useSyncExternalStore', 'Root Mount', 'Target Mount', 'Callback Count', 'Push Callback Failed']) assert.ok(code.includes(phrase), phrase)
  assert.ok(code.includes('args.length!==0')); assert.ok(code.includes("global.fetch=()=>{throw Error('Network prohibited')}"))
  for (const forbidden of ['Clipboard', 'OpenInBrowser', 'require(\'electron\')', 'child_process']) assert.equal(code.includes(forbidden), false, forbidden)
  assert.doesNotThrow(() => new Function('require', 'exports', code))
})

test('the optional Push renderer mode is distinct while previous public modes retain their identities', () => {
  assert.ok(proof.openActionRenderer(false, 'push').includes('isolated-push-actions'))
  assert.ok(proof.openActionRenderer().includes('isolated-open-actions'))
  assert.ok(proof.openActionRenderer(true).includes('isolated-static-action-submenus'))
  assert.throws(() => proof.openActionRenderer(true, 'push'), /Invalid action proof mode/)
  assert.throws(() => proof.openActionRenderer(false, 'unknown'), /Invalid action proof mode/)
})

test('the Push component flow verifier is separate from the existing fake browser effect flow', () => {
  assert.equal(typeof proof.verifyPushActionFlow, 'function', 'Missing first-party Push component flow verifier')
})
