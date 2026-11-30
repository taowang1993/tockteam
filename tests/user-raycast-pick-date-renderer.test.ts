import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const tree = (extra = {}) => ({ type: 'root', props: {}, children: [{ type: 'raycast-detail', props: { markdown: '# Date Actions' }, children: [{ type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Choose a Date', pickDateType: 'date_time', actionEventId: 'date-0', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'd' }), ...extra }, children: [] }] }] }] })
async function setup(run: (event: any) => Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document, events: any[] = []; let listener: ((message: UserRaycastMessage) => void) | undefined
  const emit = (revision: number, root: unknown, type: 'ready' | 'patch' = 'patch') => listener?.({ type, extensionId: 'date-action', sessionId: 'date-session', revision, root })
  const bridge = { userRaycastState: async () => ({ digest: 'a'.repeat(64), enabled: true, installed: true, hasPrevious: false }), userRaycastOpen: async () => emit(0, tree(), 'ready'), userRaycastClose: async () => {}, userRaycastEvent: async (event: any) => { events.push(event); await run(event) }, onUserRaycastView: (callback: any) => { listener = callback; return () => { listener = undefined } } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const button = (name: string) => { const result = [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === name || button.textContent === name); assert.ok(result, 'Missing ' + name); return result }
  const outcome = (succeeded: boolean) => listener?.({ type: 'outcome', extensionId: 'date-action', sessionId: 'date-session', revision: 0, eventId: 'date-0', succeeded, message: succeeded ? '' : 'Callback Refused' })
  return { dom, document, events, view, emit, outcome, button, close: () => { view.dispose(); dom.window.close() } }
}

test('date action activation offers an explicit picker without calling the command until Apply or Clear', async () => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'; const f = await setup()
  try {
    f.button('Choose a Date').click(); await flush()
    assert.deepEqual(f.events, [], 'Opening the picker must not invoke an ordinary action or callback')
    const expression = f.document.querySelector<HTMLInputElement>('[aria-label="Date and Time Date Expression"]')!
    assert.ok(expression); assert.equal(expression.type, 'text'); assert.equal(f.document.activeElement, expression)
    f.button('Show Calendar for Date and Time').click()
    const input = f.document.querySelector<HTMLInputElement>('[aria-label="Pick a Date"] input[aria-label="Date and Time"]')!
    assert.ok(input); assert.equal(input.type, 'datetime-local'); assert.equal(input.step, 'any'); assert.equal(f.document.activeElement, expression); assert.ok(f.document.querySelector('[role="grid"][aria-label="Date and Time Calendar"]')); input.focus()
    input.value = '2026-10-09T12:34:56.789'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); assert.deepEqual(f.events, [])
    f.button('Apply Date').click(); await flush()
    assert.deepEqual(f.events, [{ sessionId: 'date-session', revision: 0, eventId: 'date-0', kind: 'datePicked', value: '2026-10-09T12:34:56.789Z' }])
  } finally { f.close(); if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('date action Cancel and Escape are inert, while Clear sends a typed null and waits for the callback outcome', async () => {
  const f = await setup()
  try {
    f.button('Choose a Date').click(); await flush(); f.button('Cancel').click(); await flush(); assert.deepEqual(f.events, []); assert.equal(f.document.querySelector('[aria-label="Pick a Date"]'), null); assert.equal(f.document.activeElement, f.button('Choose a Date'))
    f.button('Choose a Date').click(); await flush(); const input = f.document.querySelector<HTMLInputElement>('[aria-label="Pick a Date"] input')!; input.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); assert.deepEqual(f.events, []); assert.equal(f.document.querySelector('[aria-label="Pick a Date"]'), null)
    f.button('Choose a Date').click(); await flush(); f.button('Clear Date').click(); await flush(); assert.deepEqual(f.events, [{ sessionId: 'date-session', revision: 0, eventId: 'date-0', kind: 'datePicked', value: null }]); assert.equal(f.button('Choose a Date').disabled, true)
    f.outcome(false); assert.equal(f.button('Choose a Date').disabled, false); assert.match(f.document.body.textContent!, /Callback Refused/)
    f.button('Choose a Date').click(); await flush(); assert.ok(f.document.querySelector('[aria-label="Pick a Date"]'))
  } finally { f.close() }
})

test('Cancel discards a typed date draft when focus or pointer moves to the button', async () => {
  const f = await setup()
  try {
    const trigger = f.button('Choose a Date')
    for (const navigation of ['focus', 'tab', 'pointer'] as const) {
      trigger.click()
      await flush()
      const draft = f.document.querySelector<HTMLInputElement>('[aria-label="Date and Time Date Expression"]')
      assert.ok(draft)
      assert.equal(f.document.activeElement, draft)
      draft.value = 'tomorrow at 10am'
      draft.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true }))
      assert.ok(f.document.querySelector('[data-date-suggestion="expression"]'))

      const cancel = f.button('Cancel')
      if (navigation === 'tab') draft.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
      if (navigation === 'pointer') cancel.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
      cancel.focus()
      await flush()
      assert.deepEqual(f.events, [], navigation + ' must keep the typed date unsubmitted')
      assert.equal(f.document.activeElement, cancel)

      cancel.click()
      await flush()
      assert.equal(f.document.querySelector('[aria-label="Pick a Date"]'), null)
      assert.equal(f.document.activeElement, trigger)
      assert.deepEqual(f.events, [])
    }
  } finally { f.close() }
})

test('date action day mode has inclusive day bounds and Enter applies only a valid local draft', async () => {
  const previous = process.env.TZ; process.env.TZ = 'UTC'; const f = await setup()
  try {
    f.emit(1, tree({ pickDateType: 'date', min: '2026-10-09T23:00:00.000Z', max: '2026-10-11T01:00:00.000Z' })); f.button('Choose a Date').click(); await flush()
    const allDay = f.document.querySelector<HTMLInputElement>('[aria-label="Pick a Date"] [aria-label="All Day"]')!
    const allDayLabel = allDay.closest('label')!
    assert.equal(allDayLabel.hidden, true)
    assert.equal(allDayLabel.classList.contains('hidden'), true)
    assert.equal(allDayLabel.classList.contains('flex'), false)
    assert.equal(allDay.disabled, true)
    f.button('Show Calendar for Date').click()
    const input = f.document.querySelector<HTMLInputElement>('[aria-label="Pick a Date"] input[aria-label="Date"]')!; assert.equal(input.type, 'date'); assert.equal(input.min, '2026-10-09'); assert.equal(input.max, '2026-10-11'); assert.equal(f.button('Apply Date').disabled, true)
    input.value = '2026-10-08'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); assert.equal(f.button('Apply Date').disabled, true); assert.equal(input.getAttribute('aria-invalid'), 'true'); assert.match(f.document.querySelector('[aria-label="Pick a Date"]')!.textContent!, /outside the allowed range/)
    input.value = '2026-10-09'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); assert.equal(f.button('Apply Date').disabled, false); input.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await flush()
    assert.deepEqual(f.events, [{ sessionId: 'date-session', revision: 1, eventId: 'date-0', kind: 'datePicked', value: '2026-10-09T00:00:00.000Z' }])
  } finally { f.close(); if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})

test('date action shortcut opens a picker once without invoking its callback or swallowing ordinary typing', async () => {
  const f = await setup()
  try {
    const trigger = f.button('Choose a Date'), key = () => new f.dom.window.KeyboardEvent('keydown', { key: 'd', metaKey: true, bubbles: true, cancelable: true }); trigger.dispatchEvent(key()); await flush(); assert.deepEqual(f.events, []); assert.equal(f.document.querySelectorAll('[aria-label="Pick a Date"]').length, 1)
    const input = f.document.querySelector<HTMLInputElement>('[aria-label="Pick a Date"] input')!, typing = new f.dom.window.KeyboardEvent('keydown', { key: 'd', bubbles: true, cancelable: true }); input.dispatchEvent(typing); assert.equal(typing.defaultPrevented, false); assert.deepEqual(f.events, [])
    f.button('Cancel').click(); await flush(); trigger.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'd', metaKey: true, isComposing: true, bubbles: true, cancelable: true })); await flush(); assert.equal(f.document.querySelector('[aria-label="Pick a Date"]'), null)
  } finally { f.close() }
})

test('date action revision patches and disposal retire the picker and cannot reuse detached controls', async () => {
  const f = await setup()
  try {
    f.button('Choose a Date').click(); await flush(); const old = f.button('Clear Date'); f.emit(1, tree()); assert.equal(f.document.querySelector('[aria-label="Pick a Date"]'), null); old.click(); await flush(); assert.deepEqual(f.events, [])
    f.button('Choose a Date').click(); await flush(); const clear = f.button('Clear Date'); f.view.dispose(); assert.equal(f.document.querySelector('[aria-label="Pick a Date"]'), null); clear.click(); await flush(); assert.deepEqual(f.events, [])
  } finally { f.close() }
})

test('date action rejected transport re-enables the trigger without replaying a selection', async () => {
  const f = await setup(async () => { throw new Error('Transport Refused') })
  try {
    f.button('Choose a Date').click(); await flush(); f.button('Clear Date').click(); await flush(); assert.equal(f.events.length, 1); assert.equal(f.button('Choose a Date').disabled, false); assert.match(f.document.body.textContent!, /Transport Refused/)
    await flush(); assert.equal(f.events.length, 1); f.button('Choose a Date').click(); await flush(); assert.equal(f.events.length, 1)
  } finally { f.close() }
})

for (const mode of ['Form', 'List', 'Grid'] as const) test(`${mode} date actions open a local picker and Clear uses action rather than field or submit authority`, async () => {
  const f = await setup()
  try {
    const base = tree(), panel = base.children[0]!.children[0]!
    const root = mode === 'Form' ? { type: 'root', props: {}, children: [{ type: 'raycast-form', props: { formId: 'date-form' }, children: [panel] }] } : { type: 'root', props: {}, children: [{ type: mode === 'List' ? 'raycast-list' : 'raycast-grid', props: {}, children: [{ type: mode === 'List' ? 'raycast-list-item' : 'raycast-grid-item', props: { id: 'one', title: 'Date Item' }, children: [panel] }] }] }
    f.emit(1, root); f.button('Choose a Date').click(); await flush(); assert.ok(f.document.querySelector('[aria-label="Pick a Date"]')); assert.deepEqual(f.events, []); f.button('Clear Date').click(); await flush()
    assert.deepEqual(f.events, [{ sessionId: 'date-session', revision: 1, eventId: 'date-0', kind: 'datePicked', value: null }])
  } finally { f.close() }
})

test('date action refuses a nonexistent local daylight-saving time before dispatch', async () => {
  const previous = process.env.TZ; process.env.TZ = 'America/New_York'; const f = await setup()
  try {
    f.button('Choose a Date').click(); await flush(); f.button('Show Calendar for Date and Time').click(); const input = f.document.querySelector<HTMLInputElement>('[aria-label="Pick a Date"] input[aria-label="Date and Time"]')!; input.value = '2026-03-08T02:30'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); assert.equal(f.button('Apply Date').disabled, true); assert.match(f.document.querySelector('[aria-label="Pick a Date"]')!.textContent!, /does not exist in your time zone/); assert.deepEqual(f.events, [])
    input.value = '2026-03-08T03:30'; input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); assert.equal(f.button('Apply Date').disabled, false)
  } finally { f.close(); if (previous === undefined) delete process.env.TZ; else process.env.TZ = previous }
})
