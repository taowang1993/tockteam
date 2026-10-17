import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
// @ts-expect-error Public JavaScript helper is checked through its emitted first-party fixture.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the local-open proof emits a separately labeled simulated current, legacy and public API command', () => {
  assert.equal(typeof proof.localOpenActionCommand, 'function')
  const source = proof.localOpenActionCommand()
  assert.doesNotThrow(() => new vm.Script(source))
  assert.match(source, /Local File Actions/)
  assert.match(source, /simulated/)
  assert.match(source, /never opened/)
  assert.match(source, /Network prohibited/)
  assert.match(source, /Action.Open/)
  assert.match(source, /OpenAction/)
  assert.match(source, /await open\(/)
})

test('the local-open proof keeps its renderer identity distinct from website and Finder actions', () => {
  assert.match(proof.openActionRenderer(false, 'local-open'), /isolated-local-open-actions/)
  assert.throws(() => proof.openActionRenderer(true, 'local-open'), /Invalid action proof mode/)
  assert.equal(typeof proof.verifyLocalOpenActionFlow, 'function')
})

test('the local-open command preserves original callback targets and awaits public API acknowledgement', async () => {
  const component = () => {}, Action = Object.assign(component, { Open: () => {} })
  const Detail = Object.assign(component, { Metadata: Object.assign(component, { Label: component }) })
  let release: () => void = () => assert.fail('No pending file open')
  const opened: string[] = [], states: any[] = [], exports: any = {}
  const api = { Action, OpenAction: Action.Open, Detail, ActionPanel: component, open: (target: string) => { opened.push(target); return new Promise<void>(resolve => { release = resolve }) } }
  const React = {
    createElement: (type: unknown, props: unknown, ...children: unknown[]) => ({ type, props: { ...(props as object), children } }),
    useState: (initial: any) => { const index = states.length; states.push(typeof initial === 'function' ? initial() : initial); return [states[index], (update: any) => { states[index] = typeof update === 'function' ? update(states[index]) : update }] },
  }
  vm.runInNewContext(proof.localOpenActionCommand(), { require: (name: string) => name === 'react' ? React : name === '@raycast/api' ? api : assert.fail('Unexpected import'), exports, global: {} })
  const actions = exports.default().props.actions.props.children
  assert.deepEqual(opened, [])
  assert.equal(actions[0].type, Action.Open); assert.equal(actions[0].props.title, 'Open Local File')
  assert.equal(new URL(actions[0].props.target).protocol, 'file:')
  assert.equal(actions[1].type, Action.Open); assert.equal(actions[1].props.title, 'Legacy Local Open')
  await actions[0].props.onOpen(actions[0].props.target)
  await actions[1].props.onOpen(actions[1].props.target)
  assert.equal(states[0].count, 2); assert.equal(states[0].last, 'Legacy')
  await assert.rejects(actions[0].props.onOpen('/changed-target'), /File callback target changed/)
  assert.equal(states[0].count, 2)
  const pending = actions[2].props.onAction()
  assert.deepEqual(opened, ['/tmp/tockteam-fake-local-open-api-folder'])
  assert.equal(states[0].count, 2, 'The direct API callback must wait for acknowledgement')
  release(); await pending
  assert.equal(states[0].count, 3); assert.equal(states[0].last, 'API')
  await assert.rejects(actions[3].props.onOpen(actions[3].props.target), /File Callback Failed/)
  assert.equal(states[0].count, 3)
})
