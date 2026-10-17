import assert from 'node:assert/strict'
import { test } from 'node:test'
import vm from 'node:vm'
// @ts-expect-error Public JavaScript helper is checked through its emitted first-party fixture.
import * as proof from '../scripts/user-raycast-open-action-proof.mjs'

test('the Trash proof emits a separately labeled simulated current, legacy and public batch command', () => {
  assert.equal(typeof proof.trashActionCommand, 'function')
  const source = proof.trashActionCommand()
  assert.doesNotThrow(() => new vm.Script(source))
  assert.match(source, /Trash Actions/)
  assert.match(source, /simulated/)
  assert.match(source, /never moved/)
  assert.match(source, /Network prohibited/)
  assert.match(source, /Action.Trash/)
  assert.match(source, /TrashAction/)
  assert.match(source, /await trash\(/)
})

test('the Trash proof labels its renderer separately and exports the simulated flow', () => {
  assert.match(proof.openActionRenderer(false, 'trash'), /isolated-trash-actions/)
  assert.throws(() => proof.openActionRenderer(true, 'trash'), /Invalid action proof mode/)
  assert.equal(typeof proof.verifyTrashActionFlow, 'function')
})

test('the Trash command preserves PathLike callback shapes and awaits the public batch acknowledgement', async () => {
  const component = () => {}, Action = Object.assign(component, { Trash: () => {}, Style: { Destructive: 'destructive' } })
  const Detail = Object.assign(component, { Metadata: Object.assign(component, { Label: component }) })
  let release: () => void = () => assert.fail('No pending Trash batch')
  const trashed: unknown[] = [], states: any[] = [], exports: any = {}
  const api = { Action, TrashAction: Action.Trash, Detail, ActionPanel: component, trash: (paths: unknown) => { trashed.push(paths); return new Promise<void>(resolve => { release = resolve }) } }
  const React = {
    createElement: (type: unknown, props: unknown, ...children: unknown[]) => ({ type, props: { ...(props as object), children } }),
    useState: (initial: any) => { const index = states.length; states.push(typeof initial === 'function' ? initial() : initial); return [states[index], (update: any) => { states[index] = typeof update === 'function' ? update(states[index]) : update }] },
  }
  vm.runInNewContext(proof.trashActionCommand(), { URL, Buffer, require: (name: string) => name === 'react' ? React : name === '@raycast/api' ? api : assert.fail('Unexpected import'), exports, global: {} })
  const actions = exports.default().props.actions.props.children
  assert.deepEqual(trashed, []); assert.equal(actions[0].type, Action.Trash); assert.equal(actions[1].type, Action.Trash)
  assert.equal(actions[0].props.paths.length, 2); assert.ok(actions[0].props.paths[0] instanceof URL); assert.ok(Buffer.isBuffer(actions[0].props.paths[1])); assert.ok(Buffer.isBuffer(actions[1].props.paths))
  await actions[0].props.onTrash(actions[0].props.paths); await actions[1].props.onTrash(actions[1].props.paths)
  assert.equal(states[0].count, 2); assert.equal(states[0].last, 'Legacy')
  await assert.rejects(actions[0].props.onTrash(['/changed']), /Trash callback targets changed/); assert.equal(states[0].count, 2)
  const pending = actions[2].props.onAction(); assert.equal(trashed.length, 1)
  assert.equal(JSON.stringify(trashed[0]), JSON.stringify(['/tmp/tockteam-fake-trash-api-file.txt', '/tmp/tockteam-fake-trash-api-folder']))
  assert.equal(states[0].count, 2, 'The direct API callback must wait for complete batch acknowledgement')
  release(); await pending; assert.equal(states[0].count, 3); assert.equal(states[0].last, 'API')
  await assert.rejects(actions[3].props.onTrash(actions[3].props.paths), /Trash Callback Failed/); assert.equal(states[0].count, 3)
})

test('the Trash fixture Main binds only an acknowledged simulated batch adapter', () => {
  const source = proof.openActionMain('/tmp/no-native-fixture', { scene: '/tmp/no-native-fixture/scene', files: [], inputPins: [], nodePath: '/tmp/never-launched-node', artifact: '/tmp/never-loaded-artifact', trashActions: true, fakeTrash: true }, 123456789)
  assert.match(source, /trashPaths:async/)
  assert.match(source, /proof.calls.push\(\[\.\.\.targets\]\)/)
  assert.match(source, /simulated Trash batch/)
  assert.match(source, /Fixture Trash Unavailable/)
  assert.doesNotMatch(source, /shell\.(?:trashItem|openPath|openExternal|showItemInFolder)/)
})
