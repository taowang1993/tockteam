import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
// @ts-expect-error Public JavaScript capture helper is checked through its emitted fixture and renderer.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the isolated caution helper emits an independently labeled parseable first-party command', () => {
  assert.equal(typeof proof.styleActionCommand, 'function')
  assert.equal(typeof proof.verifyActionStyleFlow, 'function')
  const source = proof.styleActionCommand()
  assert.doesNotThrow(() => new vm.Script(source))
  assert.match(source, /style:Action.Style.Destructive/)
  assert.match(source, /Network prohibited/)
  assert.equal(source.split('style:Action.Style.Destructive').length, 2)
})

test('the caution renderer has a distinct mode without a grouped Open-action identity', () => {
  const source = proof.openActionRenderer(false, 'style')
  assert.match(source, /isolated-action-styles/)
  assert.doesNotMatch(source, /isolated-action-shortcuts/)
  assert.throws(() => proof.openActionRenderer(true, 'style'), /Invalid action proof mode/)
})

test('only the intentional error action carries the public SDK caution style', () => {
  assert.equal(typeof proof.styleActionCommand, 'function')
  const Action = Object.assign(() => {}, { Push: () => {}, Style: { Destructive: 'destructive' } }), Detail = Object.assign(() => {}, { Metadata: Object.assign(() => {}, { Label: () => {} }) })
  const api = { Action, ActionPanelItem: Action, Detail, ActionPanel: () => {}, useNavigation: () => ({ pop: () => {} }) }, exports: any = {}
  const React = { createElement: (type: unknown, props: unknown, ...children: unknown[]) => ({ type, props: { ...(props as object), children } }), useSyncExternalStore: (_listener: unknown, read: () => unknown) => read(), useState: () => [1] }
  vm.runInNewContext(proof.styleActionCommand(), { require: (name: string) => name === 'react' ? React : name === '@raycast/api' ? api : assert.fail('Unexpected import'), exports, global: {}, setTimeout: (run: () => void) => run() })
  const actions = exports.default().props.actions.props.children
  assert.deepEqual(actions.map((item: any) => item.props.style), [undefined, undefined, undefined, 'destructive'])
  assert.equal(actions[3].props.title, 'Callback Error')
})
