import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

const selected = [{ path: '/Users/tao/桌面/one.txt' }, { path: '/tmp/two' }]

test('a no-view command receives an owned Finder selection as copied path records', { timeout: 30000 }, async t => {
  let reads = 0
  const f = await commandOwnerFixture(t, `exports.default=async()=>{const items=await api.getSelectedFinderItems();if(JSON.stringify(items)!==${JSON.stringify(JSON.stringify(selected))})throw Error('Finder selection changed');items[0].path='/caller/mutation';await api.updateCommandMetadata({subtitle:'Finder selection received'})}`, 'no-view', {}, 'owner-fixture', {
    selectionRead: (isCurrent, signal, request) => {
      reads++
      assert.equal(request && (request as { kind?: unknown }).kind, 'finder')
      assert.equal(isCurrent(), true)
      assert.equal(signal.aborted, false)
      return selected
    },
  })

  await f.open()
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(outcome.succeeded, true, outcome.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Finder selection received')
  assert.equal(reads, 1)
  assert.deepEqual(f.clipboardWrites, [])
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})

test('invalid Finder results fail truthfully; empty results and later valid reads recover', { timeout: 30000 }, async t => {
  let reads = 0
  const code = actionSource([
    sourceAction('Read Invalid Finder Selection', `const items=await api.getSelectedFinderItems();await api.updateCommandMetadata({subtitle:String(items.length)})`),
    sourceAction('Read Empty Finder Selection', `const items=await api.getSelectedFinderItems();await api.updateCommandMetadata({subtitle:String(items.length)})`),
    sourceAction('Read Finder Selection', `const items=await api.getSelectedFinderItems();await api.updateCommandMetadata({subtitle:items[0].path})`),
  ].join(','))
  const f = await commandOwnerFixture(t, code, 'view', {}, 'owner-fixture', {
    selectionRead: (_current, _signal, request) => {
      assert.equal((request as { kind?: unknown } | undefined)?.kind, 'finder')
      return ++reads === 1 ? [{ path: 'relative/not-allowed' }] : reads === 2 ? [] : selected
    },
  })

  await f.open(); await f.invoke('Read Invalid Finder Selection')
  const refused = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(refused.succeeded, false)
  await f.invoke('Read Empty Finder Selection')
  const empty = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-1')
  assert.equal(empty.succeeded, true, empty.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === '0')
  await f.invoke('Read Finder Selection')
  const recovered = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-2')
  assert.equal(recovered.succeeded, true, recovered.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === selected[0]!.path)
  assert.equal(reads, 3)
  assert.deepEqual(f.clipboardWrites, [])
  assert.equal(f.nativeCalls(), 0)
})

test('Finder reads leave the action clipboard slot available for one successful copy', { timeout: 30000 }, async t => {
  const code = actionSource(sourceAction('Find and Copy', `const items=await api.getSelectedFinderItems();await api.Clipboard.copy({text:items[0].path})`))
  const f = await commandOwnerFixture(t, code, 'view', {}, 'owner-fixture', {
    selectionRead: () => selected,
  })

  await f.open(); await f.invoke('Find and Copy')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, true, outcome.message)
  assert.deepEqual(f.clipboardWrites, [{ kind: 'copy', content: { text: selected[0]!.path }, concealed: false }])
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})

test('a Finder read that finishes after window loss cannot publish or continue the action', { timeout: 30000 }, async t => {
  let release!: (value: unknown) => void, started!: () => void
  const pending = new Promise<unknown>(resolve => { release = resolve }), readStarted = new Promise<void>(resolve => { started = resolve })
  const code = actionSource(sourceAction('Find and Copy', `const items=await api.getSelectedFinderItems();await api.updateCommandMetadata({subtitle:items[0].path});await api.Clipboard.copy({text:items[0].path})`))
  const f = await commandOwnerFixture(t, code, 'view', {}, 'owner-fixture', {
    selectionRead: () => { started(); return pending },
  })

  try {
    await f.open(); await f.invoke('Find and Copy'); await readStarted
    f.loseWindow()
    release(selected)
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, false)
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === selected[0]!.path), false)
    assert.deepEqual(f.clipboardWrites, [])
    assert.equal(f.nativeCalls(), 0)
  } finally {
    release(selected)
    await f.owner.close()
  }
})

test('a late old-session Finder read cannot update or write through a reopened session', { timeout: 30000 }, async t => {
  let releaseOld!: (value: unknown) => void, oldStarted!: () => void
  const oldRead = new Promise<unknown>(resolve => { releaseOld = resolve }), oldReadStarted = new Promise<void>(resolve => { oldStarted = resolve })
  let reads = 0
  const code = actionSource(sourceAction('Find and Copy', `const items=await api.getSelectedFinderItems();await api.updateCommandMetadata({subtitle:items[0].path});await api.Clipboard.copy({text:items[0].path})`))
  const f = await commandOwnerFixture(t, code, 'view', {}, 'owner-fixture', {
    selectionRead: () => ++reads === 1 ? (oldStarted(), oldRead) : [{ path: '/tmp/fresh-session' }],
  })

  try {
    await f.open()
    const oldReady = await f.ready(), eventId = f.actions(oldReady).get('Find and Copy')
    assert.ok(eventId)
    await f.owner.send({ webContentsId: 61 }, { sessionId: oldReady.sessionId, revision: oldReady.revision, eventId, kind: 'action' })
    await oldReadStarted

    await f.owner.close()
    await f.open()
    const freshReady = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== oldReady.sessionId)
    const freshEventId = f.actions(freshReady).get('Find and Copy')
    assert.ok(freshEventId)
    await f.owner.send({ webContentsId: 61 }, { sessionId: freshReady.sessionId, revision: freshReady.revision, eventId: freshEventId, kind: 'action' })
    const freshOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.sessionId === freshReady.sessionId && message.eventId === freshEventId)
    assert.equal(freshOutcome.succeeded, true, freshOutcome.message)
    await f.waitRuntime(message => message.type === 'metadata' && message.sessionId === freshReady.sessionId && message.subtitle === '/tmp/fresh-session')

    releaseOld(selected)
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(f.clipboardWrites, [{ kind: 'copy', content: { text: '/tmp/fresh-session' }, concealed: false }])
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === selected[0]!.path), false)
    assert.equal(f.nativeCalls(), 0)
  } finally {
    releaseOld(selected)
    await f.owner.close()
  }
})
