import assert from 'node:assert/strict'
import { test } from 'node:test'
// @ts-expect-error First-party proof helper is JavaScript.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the return-callback proof command exercises modern, legacy and hook callbacks without native effects', () => {
  assert.equal(typeof proof.popActionCommand, 'function', 'Missing first-party return-callback proof command')
  const code = proof.popActionCommand()
  for (const phrase of ['Action.Push', 'PushAction', 'onPop', 'navigation.push', 'Return Callbacks', 'Callback Count', 'Root Mount', 'Target Mount', 'Return Callback Failed']) assert.ok(code.includes(phrase), phrase)
  assert.ok(code.includes('args.length!==0')); assert.ok(code.includes("global.fetch=()=>{throw Error('Network prohibited')}"))
  for (const forbidden of ['Clipboard', 'OpenInBrowser', 'require(\'electron\')', 'child_process', 'onPush:']) assert.equal(code.includes(forbidden), false, forbidden)
  assert.doesNotThrow(() => new Function('require', 'exports', code))
})

test('the optional return renderer mode has its own identity and keeps all prior mode identities', () => {
  assert.ok(proof.openActionRenderer(false, 'pop').includes('isolated-return-callbacks'))
  assert.ok(proof.openActionRenderer(false, 'push').includes('isolated-push-actions'))
  assert.ok(proof.openActionRenderer().includes('isolated-open-actions'))
  assert.ok(proof.openActionRenderer(true).includes('isolated-static-action-submenus'))
  assert.throws(() => proof.openActionRenderer(true, 'pop'), /Invalid action proof mode/)
})

test('a separate return flow verifier can drive both keyboard and explicit returns without invoking browser acknowledgement controls', () => {
  assert.equal(typeof proof.verifyPopActionFlow, 'function', 'Missing first-party return component flow verifier')
  assert.equal(typeof proof.verifyPushActionFlow, 'function')
  assert.ok(proof.pushActionCommand().includes('onPush:callback'))
  assert.equal(proof.pushActionCommand().includes('onPop:callback'), false)
})
