import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

const settledAction = (eventId: string) => (message: { type: string; eventId?: string }) => (message.type === 'outcome' || message.type === 'error') && (message.type === 'error' || message.eventId === eventId)
const waitForError = async (f: { errors: string[] }, pattern: RegExp): Promise<void> => {
  const deadline = performance.now() + 4000
  while (!f.errors.some(message => pattern.test(message)) && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(f.errors.some(message => pattern.test(message)), `Expected ${pattern}; received ${JSON.stringify(f.errors)}`)
}

test('selected Desktop actions perform canonical clipboard writes once and preserve action authority', { timeout: 30000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource([
    sourceAction('Rich Copy', `await api.Clipboard.copy({text:'Text 李',html:'<p>Text 李</p>'},{concealed:true})`),
    sourceAction('Clear', `await api.Clipboard.clear()`),
    sourceAction('Buffer File', `await api.Clipboard.copy({file:Buffer.from('/tmp/clipboard 李.txt')})`),
    sourceAction('URL File', `await api.Clipboard.copy({file:new URL('file:///tmp/clipboard%20url.txt')})`),
  ].join(',')))
  await f.open()

  for (const [index, title] of ['Rich Copy', 'Clear', 'Buffer File', 'URL File'].entries()) {
    await f.invoke(title!)
    const outcome = await f.wait(settledAction(`action-${index}`))
    assert.equal(outcome.type, 'outcome', outcome.message)
    assert.equal(outcome.succeeded, true, outcome.message)
  }

  assert.deepEqual(f.clipboardWrites, [
    { kind: 'copy', content: { text: 'Text 李', html: '<p>Text 李</p>' }, concealed: true },
    { kind: 'clear' },
    { kind: 'copy', content: { file: '/tmp/clipboard 李.txt' }, concealed: false },
    { kind: 'copy', content: { file: '/tmp/clipboard url.txt' }, concealed: false },
  ])
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})

test('a second clipboard write in one action is rejected after the first accepted write', { timeout: 30000 }, async t => {
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Two Writes', `await api.Clipboard.copy({text:'first'});let denied=false;try{await api.Clipboard.clear()}catch{denied=true}if(!denied)throw Error('Second clipboard write was accepted')`)))
  await f.open(); await f.invoke('Two Writes')
  await waitForError(f, /Unowned native extension request/)
  assert.deepEqual(f.clipboardWrites, [{ kind: 'copy', content: { text: 'first' }, concealed: false }])
  assert.equal(f.nativeCalls(), 0)
})

test('native refusal fails one clipboard action and a later action can recover', { timeout: 30000 }, async t => {
  let refuse = true
  const f = await commandOwnerFixture(t, actionSource([
    sourceAction('Refused Copy', `await api.Clipboard.copy({text:'not accepted'})`),
    sourceAction('Accepted Copy', `await api.Clipboard.copy(42)`),
  ].join(',')), 'view', {}, 'owner-fixture', { clipboardWrite: () => !refuse })
  await f.open()

  await f.invoke('Refused Copy')
  const refused = await f.wait(settledAction('action-0'))
  assert.equal(refused.type, 'outcome', refused.message)
  assert.equal(refused.succeeded, false)
  refuse = false
  await f.invoke('Accepted Copy')
  const accepted = await f.wait(settledAction('action-1'))
  assert.equal(accepted.type, 'outcome', accepted.message)
  assert.equal(accepted.succeeded, true, accepted.message)
  assert.deepEqual(f.clipboardWrites, [
    { kind: 'copy', content: { text: 'not accepted' }, concealed: false },
    { kind: 'copy', content: { text: '42' }, concealed: false },
  ])
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})

test('denied effects and a lost window cannot reach the fake native clipboard writer', { timeout: 30000 }, async t => {
  const code = actionSource(sourceAction('Copy', `await api.Clipboard.copy({text:'private'})`))
  const denied = await commandOwnerFixture(t, code)
  await denied.open(); denied.denyEffects(); await denied.invoke('Copy')
  const deniedOutcome = await denied.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(deniedOutcome.succeeded, false)
  await denied.owner.close()
  assert.deepEqual(denied.clipboardWrites, [])
  assert.equal(denied.nativeCalls(), 0)

  const lost = await commandOwnerFixture(t, code)
  await lost.open(); lost.loseWindow(); await lost.invoke('Copy'); await lost.owner.close()
  assert.deepEqual(lost.clipboardWrites, [])
  assert.equal(lost.nativeCalls(), 0)
})

test('no-view startup may write a declared number and field callbacks cannot borrow action authority', { timeout: 30000 }, async t => {
  const run = await commandOwnerFixture(t, `let importDenied=false;api.Clipboard.clear().catch(()=>{importDenied=true});exports.default=async()=>{await Promise.resolve();if(!importDenied)throw Error('Module import borrowed clipboard action authority');await api.Clipboard.copy(42)}`, 'no-view')
  await run.open()
  const runOutcome = await run.wait(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(runOutcome.succeeded, true, runOutcome.message)
  assert.deepEqual(run.clipboardWrites, [{ kind: 'copy', content: { text: '42' }, concealed: false }])
  assert.equal(run.nativeCalls(), 0)

  const field = await commandOwnerFixture(t, `const{Form,Clipboard,updateCommandMetadata}=api;exports.default=function Field(){return React.createElement(Form,null,React.createElement(Form.TextField,{id:'draft',title:'Draft',onChange:async()=>{let denied=false;try{await Clipboard.clear()}catch{denied=true}if(!denied)throw Error('Field callback borrowed clipboard action authority');await updateCommandMetadata({subtitle:'Field handled'})}}))}`)
  await field.open()
  const current = await field.ready()
  const fields: any[] = []
  const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.type === 'raycast-text-field') fields.push(node); for (const child of node.children) walk(child) }
  walk(current.root)
  assert.equal(fields.length, 1)
  await field.owner.send({ webContentsId: 61 }, { sessionId: current.sessionId, revision: current.revision, eventId: fields[0]!.props.fieldEventId, requestId: 'edit-1', kind: 'fieldChanged', value: 'draft' })
  await field.wait(message => message.type === 'metadata')
  assert.deepEqual(field.clipboardWrites, [])
  assert.equal(field.nativeCalls(), 0)
  assert.deepEqual(field.errors, [])
})

test('losing the window during clipboard preparation discards without publishing', { timeout: 30000 }, async t => {
  let release!: () => void, started!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), preparation = new Promise<void>(resolve => { started = resolve })
  const discarded: unknown[] = []
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Copy', `await api.Clipboard.copy({text:'window-bound'})`)), 'view', {}, 'owner-fixture', {
    clipboardPrepare: async () => { started(); await gate },
    clipboardDiscard: wire => discarded.push(JSON.parse(wire)),
  })

  try {
    await f.open(); await f.invoke('Copy'); await preparation
    f.loseWindow()
    release()
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, false)
    assert.deepEqual(f.clipboardWrites, [])
    assert.deepEqual(discarded, [{ kind: 'copy', content: { text: 'window-bound' }, concealed: false }])
    assert.equal(f.nativeCalls(), 0)
  } finally {
    release()
    await f.owner.close()
  }
})

test('a prepared write from a closed owner cannot publish through a replacement session', { timeout: 30000 }, async t => {
  let releaseOld!: () => void, oldPreparationStarted!: () => void
  const oldGate = new Promise<void>(resolve => { releaseOld = resolve }), started = new Promise<void>(resolve => { oldPreparationStarted = resolve })
  let signalOldDiscard!: () => void
  const oldDiscarded = new Promise<void>(resolve => { signalOldDiscard = resolve })
  const discarded: unknown[] = []
  let prepareCount = 0
  const action = (title: string, text: string, subtitle: string) => `React.createElement(api.Action.CopyToClipboard,{title:${JSON.stringify(title)},content:{text:${JSON.stringify(text)}},onCopy:async()=>{await api.updateCommandMetadata({subtitle:${JSON.stringify(subtitle)}})}})`
  const f = await commandOwnerFixture(t, actionSource([action('Old Copy', 'old-private', 'Old Callback'), action('Fresh Copy', 'fresh-public', 'Fresh Callback')].join(',')), 'view', {}, 'owner-fixture', {
    clipboardPrepare: async () => { if (++prepareCount === 1) { oldPreparationStarted(); await oldGate } },
    clipboardDiscard: wire => { const request = JSON.parse(wire); discarded.push(request); if (request.content?.text === 'old-private') signalOldDiscard() },
  })

  let stage = 'opening source'
  try {
    await f.open()
    stage = 'waiting for the old ready session'
    const oldReady = await f.ready(), oldEventId = f.actions(oldReady).get('Old Copy')
    assert.ok(oldEventId)
    stage = 'starting the old prepared action'
    await f.owner.send({ webContentsId: 61 }, { sessionId: oldReady.sessionId, revision: oldReady.revision, eventId: oldEventId, kind: 'action' })
    await started

    stage = 'closing the old owner'
    await f.owner.close()
    stage = 'reopening the owner'
    await f.open()
    stage = 'waiting for the replacement ready session'
    const freshReady = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== oldReady.sessionId)
    const freshEventId = f.actions(freshReady).get('Fresh Copy')
    assert.ok(freshEventId)
    stage = 'starting the fresh clipboard action'
    await f.owner.send({ webContentsId: 61 }, { sessionId: freshReady.sessionId, revision: freshReady.revision, eventId: freshEventId, kind: 'action' })
    stage = 'waiting for the fresh clipboard outcome'
    const freshOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.sessionId === freshReady.sessionId && message.eventId === freshEventId)
    assert.equal(freshOutcome.succeeded, true, freshOutcome.message)

    stage = 'releasing and observing the stale old request'
    releaseOld()
    await f.waitRuntime(message => message.type === 'metadata' && message.sessionId === freshReady.sessionId && message.subtitle === 'Fresh Callback')
    await oldDiscarded
    assert.deepEqual(f.clipboardWrites, [{ kind: 'copy', content: { text: 'fresh-public' }, concealed: false }])
    assert.deepEqual(discarded, [
      { kind: 'copy', content: { text: 'fresh-public' }, concealed: false },
      { kind: 'copy', content: { text: 'old-private' }, concealed: false },
    ])
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Old Callback'), false)
    assert.equal(f.nativeCalls(), 0)
  } catch (error) {
    throw new Error(`Clipboard owner race failed while ${stage}; runtime=${JSON.stringify(f.runtimeMessages.map(message => ({ type: message.type, sessionId: message.sessionId, eventId: message.eventId, subtitle: message.subtitle, succeeded: message.succeeded })))}`, { cause: error })
  } finally {
    releaseOld()
    await f.owner.close()
  }
})
