import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
// @ts-expect-error Public JavaScript helper is checked through its emitted first-party fixture.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the Finder proof emits a parseable independently labeled simulated command and flow', () => {
  assert.equal(typeof proof.finderActionCommand, 'function')
  assert.equal(typeof proof.verifyFinderActionFlow, 'function')
  const source = proof.finderActionCommand()
  assert.doesNotThrow(() => new vm.Script(source))
  assert.match(source, /Finder Actions/); assert.match(source, /simulated/i); assert.match(source, /Network prohibited/)
  assert.match(source, /Action.ShowInFinder/); assert.match(source, /ShowInFinderAction/); assert.match(source, /await showInFinder/)
})

test('the Finder proof renderer has a distinct identity and cannot be mislabeled as grouped Open actions', () => {
  assert.match(proof.openActionRenderer(false, 'finder'), /isolated-finder-actions/)
  assert.throws(() => proof.openActionRenderer(true, 'finder'), /Invalid action proof mode/)
})

test('the Finder proof renders current and legacy PathLike inputs without executing effects', () => {
  assert.equal(typeof proof.finderActionCommand, 'function')
  const finder = () => {}, Action = Object.assign(() => {}, { ShowInFinder: finder }), Detail = Object.assign(() => {}, { Metadata: Object.assign(() => {}, { Label: () => {} }) })
  const api = { Action, ShowInFinderAction: finder, Detail, ActionPanel: () => {}, showInFinder: () => assert.fail('No effect while rendering') }, exports: any = {}
  const React = { createElement: (type: unknown, props: unknown, ...children: unknown[]) => ({ type, props: { ...(props as object), children } }), useState: (initial: any) => [typeof initial === 'function' ? initial() : initial, () => {}] }
  vm.runInNewContext(proof.finderActionCommand(), { require: (name: string) => name === 'react' ? React : name === '@raycast/api' ? api : assert.fail('Unexpected import'), exports, global: {}, URL, Buffer })
  const result = exports.default(), actions = result.props.actions.props.children
  assert.equal(actions[0].type, finder); assert.equal(actions[0].props.title, undefined)
  assert.ok(actions[0].props.path instanceof URL); assert.equal(actions[0].props.path.protocol, 'file:')
  assert.equal(actions[1].type, finder); assert.equal(actions[1].props.title, 'Legacy Finder'); assert.ok(Buffer.isBuffer(actions[1].props.path))
  assert.equal(actions[2].type, Action); assert.equal(actions[2].props.title, 'Finder API')
  assert.equal(actions[3].type, finder); assert.equal(actions[3].props.title, 'Callback Error')
})
