import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LauncherActionStore, type LauncherInternalResultItem } from '../src/launcher-actions.ts'

const owner = { role: 'launcher' as const, webContentsId: 41 }
const item = { id: 'fixture', name: 'Fixture', description: 'Fixture', sourceExtension: 'User Extensions', commandInput: 'command', defaultAction: { argument: 'target', description: 'Open Command', handlerKey: 'user-raycast-command', acceptsCommandInput: true } } as LauncherInternalResultItem

test('an installed command action delivers only its transient inputs once and exposes no inputs in later publications', async () => {
  const received: unknown[] = []
  const actions = new LauncherActionStore({ execute: async (_record, input) => { received.push(input) } })
  const published = actions.publish({ items: [item], owner }), actionId = published.items[0]!.defaultAction.actionId
  const input = { arguments: { query: '  Étude 李 🙂  ', secret: 'Not a Real Password' } }
  await actions.invoke({ actionId, owner, commandInput: input })
  assert.deepEqual(received, [input])
  assert.equal(Object.isFrozen(received[0]), true)
  await assert.rejects(actions.invoke({ actionId, owner, commandInput: input }), /unknown|consumed/)
  assert.ok(!JSON.stringify(actions.publish({ items: [item], owner })).includes('Not a Real Password'))
})

test('ordinary launcher actions reject command inputs before consuming their action', async () => {
  const received: unknown[] = [], actions = new LauncherActionStore({ execute: async record => { received.push(record.argument) } })
  const { commandInput: _commandInput, ...display } = item
  const ordinary = { ...display, defaultAction: { argument: 'ordinary', description: 'Open', handlerKey: 'focus-workbench' } }
  const actionId = actions.publish({ items: [ordinary], owner }).items[0]!.defaultAction.actionId
  await assert.rejects(actions.invoke({ actionId, owner, commandInput: { arguments: {} } }), /inputs|input/)
  await actions.invoke({ actionId, owner }); assert.deepEqual(received, ['ordinary'])
})
