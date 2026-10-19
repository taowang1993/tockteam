import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

test('Clipboard.paste and Action.Paste are acknowledged through one captured session provider', { timeout: 30_000 }, async t => {
  const calls: Array<{ owner: unknown; clipboard: unknown; current: boolean }> = []
  const captures: Array<{ owner: unknown; mode: string; launchType: string }> = []
  const clipboard = { kind: 'copy', content: { text: 'Paste me 李' }, concealed: false }
  const source = actionSource([
    sourceAction('Clipboard Paste', `await api.Clipboard.paste('Paste me 李');await api.updateCommandMetadata({subtitle:'Clipboard Paste Finished'})`),
    `React.createElement(api.Action.Paste,{title:'Action Paste',content:'Paste me 李',onPaste:()=>api.updateCommandMetadata({subtitle:'Action Paste Finished'})})`,
  ].join(','))
  const f = await commandOwnerFixture(t, source, 'view', {}, 'paste-runtime-owner', {
    native: {
      pasteClipboardForSession: (owner: unknown, mode: string, launchType: string) => {
        captures.push({ owner, mode, launchType })
        return (actualOwner: unknown, request: unknown, isCurrent: () => boolean) => {
          assert.equal(isCurrent(), true)
          calls.push({ owner: actualOwner, clipboard: request, current: isCurrent() })
        }
      },
    },
  })

  await f.open()
  await f.invoke('Clipboard Paste')
  const clipboardOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(clipboardOutcome.succeeded, true, clipboardOutcome.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Clipboard Paste Finished')
  await f.invoke('Action Paste')
  const actionOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-1')
  assert.equal(actionOutcome.succeeded, true, actionOutcome.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Action Paste Finished')
  assert.deepEqual(captures, [{ owner: { webContentsId: 61 }, mode: 'view', launchType: 'userInitiated' }])
  assert.deepEqual(calls, [
    { owner: { webContentsId: 61 }, clipboard, current: true },
    { owner: { webContentsId: 61 }, clipboard, current: true },
  ])
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.errors, [])
})

test('a refused Paste provider sends no success callback and a later paste recovers', { timeout: 30_000 }, async t => {
  let calls = 0
  const source = actionSource([
    sourceAction('Refused Paste', `await api.Clipboard.paste('Refuse once');await api.updateCommandMetadata({subtitle:'Must Not Follow Refusal'})`),
    `React.createElement(api.Action.Paste,{title:'Recovered Paste',content:'Recover',onPaste:()=>api.updateCommandMetadata({subtitle:'Paste Recovered'})})`,
  ].join(','))
  const f = await commandOwnerFixture(t, source, 'view', {}, 'paste-recovery-owner', {
    native: { pasteClipboardForSession: () => (_owner: unknown, _clipboard: unknown) => {
      if (++calls === 1) throw Error('Fixture paste refusal')
    } },
  })
  await f.open(); await f.invoke('Refused Paste')
  const refused = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(refused.succeeded, false); assert.match(String(refused.message), /Fixture paste refusal/)
  assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Must Not Follow Refusal'), false)
  await f.invoke('Recovered Paste')
  const recovered = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-1')
  assert.equal(recovered.succeeded, true, recovered.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Paste Recovered')
  assert.equal(calls, 2); assert.deepEqual(f.errors, [])
})

test('a missing Paste provider fails privately without invoking Action.Paste callbacks', { timeout: 30_000 }, async t => {
  const source = actionSource(`React.createElement(api.Action.Paste,{title:'Paste',content:'No provider',onPaste:()=>api.updateCommandMetadata({subtitle:'Must Not Run'})})`)
  const f = await commandOwnerFixture(t, source, 'view', {}, 'paste-unavailable-owner', { native: { pasteClipboardForSession: () => undefined } })
  await f.open(); await f.invoke('Paste')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, false); assert.match(String(outcome.message), /Paste is unavailable/i)
  assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Must Not Run'), false)
  assert.deepEqual(f.clipboardWrites, []); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('one action cannot spend a second Paste native-effect slot', { timeout: 30_000 }, async t => {
  let calls = 0
  const source = actionSource(`React.createElement(api.Action.Paste,{title:'Paste Twice',content:'First',onPaste:async()=>{await api.Clipboard.paste('Second');await api.updateCommandMetadata({subtitle:'Second Paste Ran'})}})`)
  const f = await commandOwnerFixture(t, source, 'view', {}, 'paste-single-effect-owner', {
    native: { pasteClipboardForSession: () => () => { calls++ } },
  })
  await f.open(); await f.invoke('Paste Twice')
  const deadline = performance.now() + 5000
  while (!f.errors.length && performance.now() < deadline) await new Promise(resolve => setTimeout(resolve, 5))
  assert.ok(f.errors.length > 0, 'second native Paste request must be refused')
  assert.equal(calls, 1)
  assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Second Paste Ran'), false)
  assert.deepEqual(f.clipboardWrites, [])
})

test('an old held Paste completion cannot publish or run callbacks after close and reopen', { timeout: 30_000 }, async t => {
  let releaseOld!: () => void, oldStarted!: () => void, generation = 0
  const pending = new Promise<void>(resolve => { releaseOld = resolve })
  const started = new Promise<void>(resolve => { oldStarted = resolve })
  const writes: Array<{ generation: number; owner: unknown; clipboard: unknown; current: boolean }> = []
  const source = actionSource(`React.createElement(api.Action.Paste,{title:'Paste',content:'Session Paste',onPaste:()=>api.updateCommandMetadata({subtitle:'Paste Callback'})})`)
  const f = await commandOwnerFixture(t, source, 'view', {}, 'paste-stale-owner', {
    native: { pasteClipboardForSession: (capturedOwner: unknown) => {
      const thisGeneration = ++generation
      return async (owner: unknown, clipboard: unknown, isCurrent: () => boolean) => {
        if (thisGeneration === 1) { oldStarted(); await pending }
        if (thisGeneration > 1) writes.push({ generation: thisGeneration, owner, clipboard, current: isCurrent() })
        assert.deepEqual(owner, capturedOwner)
      }
    } },
  })
  try {
    await f.open()
    const oldReady = await f.ready(), oldEvent = f.actions(oldReady).get('Paste')
    assert.ok(oldEvent)
    await f.owner.send({ webContentsId: 61 }, { sessionId: oldReady.sessionId, revision: oldReady.revision, eventId: oldEvent, kind: 'action' })
    await started
    await f.owner.close()
    await f.open()
    const freshReady = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== oldReady.sessionId)
    const freshEvent = f.actions(freshReady).get('Paste'); assert.ok(freshEvent)
    await f.owner.send({ webContentsId: 61 }, { sessionId: freshReady.sessionId, revision: freshReady.revision, eventId: freshEvent, kind: 'action' })
    const freshOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.sessionId === freshReady.sessionId && message.eventId === freshEvent)
    assert.equal(freshOutcome.succeeded, true, freshOutcome.message)
    await f.waitRuntime(message => message.type === 'metadata' && message.sessionId === freshReady.sessionId && message.subtitle === 'Paste Callback')
    releaseOld()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(writes.length, 1); assert.equal(writes[0]!.generation, 2); assert.equal(writes[0]!.current, true)
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.sessionId === oldReady.sessionId && message.subtitle === 'Paste Callback'), false)
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally {
    releaseOld()
    await f.owner.close()
  }
})

test('a no-view initial run waits for Paste acceptance before reporting success', { timeout: 30_000 }, async t => {
  const captures: Array<{ owner: unknown; mode: string; launchType: string }> = [], writes: unknown[] = []
  const source = `exports.default=async()=>{await api.Clipboard.paste({text:'Initial Paste 李',html:'<p>Initial Paste 李</p>'});await api.updateCommandMetadata({subtitle:'Initial Paste Accepted'})}`
  const f = await commandOwnerFixture(t, source, 'no-view', {}, 'paste-initial-run-owner', {
    native: { pasteClipboardForSession: (owner, mode, launchType) => {
      captures.push({ owner, mode, launchType })
      return (actualOwner, request, isCurrent) => {
        assert.deepEqual(actualOwner, owner); assert.equal(isCurrent(), true); writes.push(request)
      }
    } },
  })
  await f.open()
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(outcome.succeeded, true, outcome.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Initial Paste Accepted')
  assert.deepEqual(captures, [{ owner: { webContentsId: 61 }, mode: 'no-view', launchType: 'userInitiated' }])
  assert.deepEqual(writes, [{ kind: 'copy', content: { text: 'Initial Paste 李', html: '<p>Initial Paste 李</p>' }, concealed: false }])
  assert.deepEqual(f.errors, [])
})
