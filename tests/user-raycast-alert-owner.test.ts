import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

type Answer = { confirmed: boolean; remember: boolean }
const questionSource = (action: string) => `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Question',actions:React.createElement(api.ActionPanel,null,${sourceAction('Ask', action)})}))`

test('a remembered dismissal runs for each call while asking only once and leaves the view open', { timeout: 15000 }, async t => {
  const started = Promise.withResolvers<void>(), answer = Promise.withResolvers<Answer>(), closed = Promise.withResolvers<void>()
  let presents = 0
  const f = await commandOwnerFixture(t, questionSource(`for(let i=0;i<2;i++){const confirmed=await api.confirmAlert({title:'Remember this choice?',rememberUserChoice:true,dismissAction:{title:'No',onAction:async()=>{await api.updateCommandMetadata({subtitle:'Dismissed '+(i+1)})}}});if(confirmed)throw Error('Unexpected confirmation')}await api.updateCommandMetadata({subtitle:'Questions Finished'})`), 'view', {}, 'alert-owner-remembered-dismissal', {
    alert: async () => { presents++; started.resolve(); return { result: answer.promise, closed: closed.promise, close: () => { closed.resolve() } } },
  })
  try {
    await f.open(); await f.invoke('Ask'); await started.promise
    answer.resolve({ confirmed: false, remember: true })
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Dismissed 2')
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Questions Finished')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId !== 'run')
    assert.equal(outcome.succeeded, true)
    assert.deepEqual(f.messages.filter(message => message.type === 'metadata' && /^Dismissed [12]$/.test(message.subtitle ?? '')).map(message => message.subtitle), ['Dismissed 1', 'Dismissed 2'])
    assert.equal(presents, 1, 'the second identical remembered question is answered from the owned choice store')
    assert.equal(f.owner.liveCommandCount, 1)
    assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)
    assert.equal(f.nativeCalls(), 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); closed.resolve(); await f.owner.close() }
})

test('resetting remembered choices while a question is pending rejects it without running the selected callback', { timeout: 15000 }, async t => {
  const started = Promise.withResolvers<void>(), answer = Promise.withResolvers<Answer>(), closed = Promise.withResolvers<void>(), copied: string[] = []
  const f = await commandOwnerFixture(t, questionSource(`try{await api.confirmAlert({title:'Reset while waiting?',rememberUserChoice:true,primaryAction:{title:'Proceed',onAction:async()=>{await api.Clipboard.copy('Must Not Copy');await api.updateCommandMetadata({subtitle:'Selected Callback'})}}});throw Error('Refused question resolved')}catch(error){if(error.message==='Refused question resolved')throw error;await api.updateCommandMetadata({subtitle:'Reset Rejected'})}`), 'view', {}, 'alert-owner-reset-pending', {
    alert: async () => { started.resolve(); return { result: answer.promise, closed: closed.promise, close: () => { closed.resolve() } } },
    native: { copyText: async (_owner, text) => { copied.push(text) } },
  })
  try {
    await f.open(); await f.invoke('Ask'); await started.promise
    f.install.resetConfirmationDialogs('source', f.selected.digest)
    answer.resolve({ confirmed: true, remember: true })
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Reset Rejected')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId !== 'run')
    assert.equal(outcome.succeeded, true, 'the action can catch the invalidated question and finish normally')
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Selected Callback'), false)
    assert.deepEqual(copied, [])
    assert.equal(f.install.confirmationChoices(f.selected.extensionId, 'source', f.selected.digest).get({
      title: 'Reset while waiting?', message: '', primaryAction: { title: 'Proceed', style: 'default' },
      dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: true,
    }), undefined, 'reset also clears the choice from a newly bound store')
    assert.equal(f.nativeCalls(), 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); closed.resolve(); await f.owner.close() }
})

test('closing the owner cancels its pending confirmation and rejects a late positive answer', { timeout: 15000 }, async t => {
  const started = Promise.withResolvers<void>(), answer = Promise.withResolvers<Answer>(), closed = Promise.withResolvers<void>()
  let closes = 0, aborted = false
  const f = await commandOwnerFixture(t, questionSource(`await api.confirmAlert({title:'Close while waiting?',primaryAction:{title:'Proceed',onAction:async()=>{await api.updateCommandMetadata({subtitle:'Late Callback'})}}})`), 'view', {}, 'alert-owner-close-pending', {
    alert: async (_owner, _request, _current, signal) => { started.resolve(); signal.addEventListener('abort', () => { aborted = true }, { once: true }); return { result: answer.promise, closed: closed.promise, close: () => { closes++; closed.resolve() } } },
  })
  try {
    await f.open(); await f.invoke('Ask'); await started.promise
    const child = f.captureChild(f.managers[0]!)
    await f.owner.close()
    assert.equal(closes, 1, 'owner teardown closes the exact outstanding presentation once')
    assert.equal(aborted, true, 'owner teardown cancels the pending answer')
    answer.resolve({ confirmed: true, remember: false })
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Late Callback'), false)
    assert.doesNotThrow(() => child.assertRetired(), 'the actual command child group must be stopped')
    assert.equal(f.owner.liveCommandCount, 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); closed.resolve(); await f.owner.close() }
})

test('failed confirmation cleanup stops the real child and retains custody until an explicit retry', { timeout: 15000 }, async t => {
  const answer = Promise.withResolvers<Answer>(), closed = Promise.withResolvers<void>(), started = Promise.withResolvers<void>(), firstClose = Promise.withResolvers<void>()
  let closes = 0
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.confirmAlert({title:'Held Cleanup?'})}`, 'no-view', {}, 'alert-owner-cleanup-retry', {
    alert: async () => { started.resolve(); return { result: answer.promise, closed: closed.promise, close: () => { if (++closes === 1) { firstClose.resolve(); throw Error('Controlled Alert Close Failure') }; closed.resolve() } } },
  })
  try {
    await f.open(); await started.promise
    const child = f.captureChild(f.managers[0]!)
    answer.resolve({ confirmed: true, remember: false })
    await firstClose.promise
    await assert.rejects(f.owner.close(), /Command teardown could not be completed/)
    assert.equal(f.owner.liveCommandCount, 1)
    assert.doesNotThrow(() => child.assertRetired(), 'a failed dialog close cannot skip independent child cleanup')
    await assert.rejects(f.open(), /busy|cleanup|closed/i)
    assert.equal(f.managers.length, 1, 'a replacement cannot take custody while the failed close is retained')
    await f.owner.close()
    assert.equal(closes, 2)
    assert.equal(f.owner.liveCommandCount, 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); closed.resolve(); await f.owner.close() }
})

test('a confirmation callback cannot spend a second native effect allowance', { timeout: 15000 }, async t => {
  const answer = Promise.withResolvers<Answer>(), closed = Promise.withResolvers<void>(), copied: string[] = []
  const f = await commandOwnerFixture(t, questionSource(`await api.Clipboard.copy('First Allowed');await api.confirmAlert({title:'Try another effect?',primaryAction:{title:'Proceed',onAction:async()=>{await api.Clipboard.copy('Second Forbidden');await api.updateCommandMetadata({subtitle:'Callback Finished'})}}})`), 'view', {}, 'alert-owner-effect-allowance', {
    alert: async () => ({ result: answer.promise, closed: closed.promise, close: () => { closed.resolve() } }),
    native: { copyText: async (_owner, text) => { copied.push(text) } },
  })
  try {
    await f.open(); await f.invoke('Ask')
    answer.resolve({ confirmed: true, remember: false })
    const refusal = await f.waitRuntime(message => message.type === 'error')
    assert.match(refusal.message!, /native|effect|allowance|action/i)
    assert.deepEqual(copied, ['First Allowed'])
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Callback Finished'), false)
    assert.equal(f.nativeCalls(), 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); closed.resolve(); await f.owner.close() }
})
