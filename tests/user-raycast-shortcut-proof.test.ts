import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
// @ts-expect-error Public JavaScript capture helper is verified through its emitted command and renderer.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the isolated keyboard helper emits a separately labeled parseable first-party command', () => {
  assert.equal(typeof proof.shortcutActionCommand, 'function')
  assert.equal(typeof proof.verifyShortcutActionFlow, 'function')
  const source = proof.shortcutActionCommand()
  assert.doesNotThrow(() => new vm.Script(source))
  assert.match(source, /Keyboard Actions/)
  assert.match(source, /ActionPanelItem/)
  assert.match(source, /shortcut/)
  assert.match(source, /Network prohibited/)
  assert.doesNotMatch(source, /Clipboard|open\(|child_process|node:fs/)
})

test('the common shortcut helper uses the public table in a parseable first-party List and Form without native effects', () => {
  const common = proof as unknown as { commonShortcutActionCommand?: () => string }
  assert.equal(typeof common.commonShortcutActionCommand, 'function')
  const source = common.commonShortcutActionCommand!()
  assert.doesNotThrow(() => new vm.Script(source)); assert.match(source, /Keyboard\.Shortcut\.Common/)
  assert.match(source, /Next Shortcut/); assert.match(source, /Show Form/); assert.match(source, /Form\.TextField/)
  assert.doesNotMatch(source, /Clipboard|child_process|node:fs|open\(/)
})

test('the keyboard renderer identity does not reuse the Open, Push or Pop labels', () => {
  const renderer = proof.openActionRenderer(false, 'shortcut')
  assert.match(renderer, /isolated-action-shortcuts/)
  assert.doesNotMatch(renderer, /isolated-(?:open-actions|push-actions|return-callbacks)/)
  assert.throws(() => proof.openActionRenderer(true, 'shortcut'), /Invalid action proof mode/)
})

test('the keyboard fixture callbacks have zero arguments and reject the intentional failure without native effects', async () => {
  assert.equal(typeof proof.shortcutActionCommand, 'function')
  const Action = Object.assign(() => {}, { Push: () => {} }), Detail = Object.assign(() => {}, { Metadata: Object.assign(() => {}, { Label: () => {} }) })
  const api = { Action, ActionPanelItem: Action, Detail, ActionPanel: () => {}, useNavigation: () => ({ pop: () => {} }) }, exports: any = {}
  const React = { createElement: (type: unknown, props: unknown, ...children: unknown[]) => ({ type, props: { ...(props as object), children } }), useSyncExternalStore: (_listener: unknown, read: () => unknown) => read(), useState: () => [1] }
  vm.runInNewContext(proof.shortcutActionCommand(), { require: (name: string) => name === 'react' ? React : name === '@raycast/api' ? api : assert.fail('Unexpected import'), exports, global: {}, setTimeout: (run: () => void) => run() })
  const actions = exports.default().props.actions.props.children
  assert.deepEqual(actions.map((item: any) => item.props.title), ['Run Current', 'Run Legacy', 'Push Child', 'Callback Error'])
  await actions[0].props.onAction(); await actions[1].props.onAction()
  await assert.rejects(actions[3].props.onAction(), /Keyboard Callback Failed/)
  await assert.rejects(actions[0].props.onAction('unexpected'), /Keyboard callback arguments changed/)
  assert.equal(actions[2].props.shortcut.key, 'p')
})
