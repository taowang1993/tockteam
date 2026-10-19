import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

test('a selected no-view command receives exact selected text through the current Main owner', { timeout: 30000 }, async t => {
  const selectedText = '  Selected 李\n\tText  '
  let providerCalls = 0
  const f = await commandOwnerFixture(t, `exports.default=async()=>{const selected=await api.getSelectedText();if(selected!==${JSON.stringify(selectedText)})throw Error('Selected text was changed');await api.updateCommandMetadata({subtitle:'Selected text received'})}`, 'no-view', {}, 'owner-fixture', {
    selectionRead: (isCurrent, signal) => {
      providerCalls++
      assert.equal(isCurrent(), true)
      assert.equal(signal.aborted, false)
      return selectedText
    },
  })

  await f.open()
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(outcome.succeeded, true, outcome.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Selected text received')
  assert.equal(providerCalls, 1)
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.clipboardWrites, [])
  assert.deepEqual(f.errors, [])
})

test('selected-text reads do not consume the action clipboard slot', { timeout: 30000 }, async t => {
  const selectedText = '  Clipboard source 文\n  '
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Read and Copy', `const text=await api.getSelectedText();await api.Clipboard.copy(42);await api.updateCommandMetadata({subtitle:text})`)), 'view', {}, 'owner-fixture', {
    selectionRead: () => selectedText,
  })

  await f.open(); await f.invoke('Read and Copy')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, true, outcome.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === selectedText)
  assert.deepEqual(f.clipboardWrites, [{ kind: 'copy', content: { text: '42' }, concealed: false }])
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})

test('an empty selection fails truthfully and a later action can read and copy successfully', { timeout: 30000 }, async t => {
  const selectedText = '  Recovered selection 李  '
  let reads = 0
  const code = actionSource([
    sourceAction('Read Empty Selection', `const text=await api.getSelectedText();await api.updateCommandMetadata({subtitle:text})`),
    sourceAction('Read and Copy Selection', `const text=await api.getSelectedText();await api.Clipboard.copy(42);await api.updateCommandMetadata({subtitle:text})`),
  ].join(','))
  const f = await commandOwnerFixture(t, code, 'view', {}, 'owner-fixture', {
    selectionRead: () => ++reads === 1 ? '' : selectedText,
  })

  await f.open(); await f.invoke('Read Empty Selection')
  const refused = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(refused.succeeded, false)
  await f.invoke('Read and Copy Selection')
  const recovered = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-1')
  assert.equal(recovered.succeeded, true, recovered.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === selectedText)
  assert.equal(reads, 2)
  assert.deepEqual(f.clipboardWrites, [{ kind: 'copy', content: { text: '42' }, concealed: false }])
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})

test('a held selection read cannot publish after the window loses its owner', { timeout: 30000 }, async t => {
  let release!: (value: unknown) => void, started!: () => void
  const pending = new Promise<unknown>(resolve => { release = resolve }), readStarted = new Promise<void>(resolve => { started = resolve })
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Read and Copy', `const text=await api.getSelectedText();await api.updateCommandMetadata({subtitle:text});await api.Clipboard.copy(42)`)), 'view', {}, 'owner-fixture', {
    selectionRead: () => { started(); return pending },
  })

  try {
    await f.open(); await f.invoke('Read and Copy'); await readStarted
    f.loseWindow()
    release('Selection after window loss')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, false)
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Selection after window loss'), false, JSON.stringify(f.runtimeMessages.map(message => ({ type: message.type, eventId: message.eventId, subtitle: message.subtitle, succeeded: message.succeeded }))))
    assert.deepEqual(f.clipboardWrites, [])
    assert.equal(f.nativeCalls(), 0)
  } finally {
    release('Selection after window loss')
    await f.owner.close()
  }
})

test('a late old-session selection cannot update or write through a reopened command session', { timeout: 30000 }, async t => {
  let releaseOld!: (value: unknown) => void, oldStarted!: () => void
  const oldRead = new Promise<unknown>(resolve => { releaseOld = resolve }), oldReadStarted = new Promise<void>(resolve => { oldStarted = resolve })
  let reads = 0
  const oldText = 'Old session must not escape', freshText = 'Fresh session 李'
  const code = actionSource(sourceAction('Read and Copy', `const text=await api.getSelectedText();await api.updateCommandMetadata({subtitle:text});await api.Clipboard.copy(42)`))
  const f = await commandOwnerFixture(t, code, 'view', {}, 'owner-fixture', {
    selectionRead: () => ++reads === 1 ? (oldStarted(), oldRead) : freshText,
  })

  try {
    await f.open()
    const oldReady = await f.ready(), eventId = f.actions(oldReady).get('Read and Copy')
    assert.ok(eventId)
    await f.owner.send({ webContentsId: 61 }, { sessionId: oldReady.sessionId, revision: oldReady.revision, eventId, kind: 'action' })
    await oldReadStarted

    await f.owner.close()
    await f.open()
    const freshReady = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== oldReady.sessionId)
    const freshEventId = f.actions(freshReady).get('Read and Copy')
    assert.ok(freshEventId)
    await f.owner.send({ webContentsId: 61 }, { sessionId: freshReady.sessionId, revision: freshReady.revision, eventId: freshEventId, kind: 'action' })
    const freshOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.sessionId === freshReady.sessionId && message.eventId === freshEventId)
    assert.equal(freshOutcome.succeeded, true, freshOutcome.message)
    await f.waitRuntime(message => message.type === 'metadata' && message.sessionId === freshReady.sessionId && message.subtitle === freshText)

    releaseOld(oldText)
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(f.clipboardWrites, [{ kind: 'copy', content: { text: '42' }, concealed: false }])
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === oldText), false)
    assert.equal(f.nativeCalls(), 0)
  } finally {
    releaseOld(oldText)
    await f.owner.close()
  }
})
