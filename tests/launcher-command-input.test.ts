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

test('a running installed command may refresh root search without releasing workflow cancellation or replay authority', async () => {
  const gate = Promise.withResolvers<void>(), received: unknown[] = []
  const actions = new LauncherActionStore({
    allowSearchWhileActive: record => record.handlerKey === 'user-raycast-command' && record.acceptsCommandInput === true,
    execute: async (_record, input) => { received.push(input); await gate.promise },
    cancel: async () => true,
  })
  const first = actions.publish({ items: [item], owner }), actionId = first.items[0]!.defaultAction.actionId
  const pending = actions.invoke({ actionId, owner, commandInput: { arguments: { query: 'Held Input' } } })
  try {
    const refreshed = actions.publish({ items: [item], owner })
    assert.notEqual(refreshed.resultSetId, first.resultSetId)
    await assert.rejects(actions.invoke({ actionId, owner }), /unknown|consumed/)
    const workflow = { ...item, defaultAction: { ...item.defaultAction, handlerKey: 'run-workflow' } }
    const third = actions.publish({ items: [workflow], owner }), workflowId = third.items[0]!.defaultAction.actionId
    const workflowPending = actions.invoke({ actionId: workflowId, owner })
    try {
      assert.throws(() => actions.publish({ items: [item], owner }), /active action/)
      await actions.cancel({ actionId: workflowId, owner, resultSetId: third.resultSetId })
    } finally { gate.resolve(); await workflowPending }
    assert.deepEqual(received, [{ arguments: { query: 'Held Input' } }, undefined])
  } finally { gate.resolve(); await pending }
})
