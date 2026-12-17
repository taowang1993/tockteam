import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const root = (navigationKey: number, searchText = '', extra = {}) => ({ type: 'root', props: { searchable: true, searchText, navigationKey, navigationDepth: navigationKey ? 1 : 0, ...(navigationKey ? { navigationEventId: `navigation-${navigationKey}` } : {}), ...extra }, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { title: navigationKey ? 'Child' : 'Root' }, children: [] }] }] })
async function setup(onSearch?: () => Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined, closed = 0, revision = -1
  const events: Array<{ kind: string; value?: string; eventId: string; revision: number; sessionId: string }> = []
  const emit = (tree: unknown) => listener?.({ type: ++revision ? 'patch' : 'ready', extensionId: 'navigation', sessionId: 'session', revision, root: tree })
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(root(0)), userRaycastEvent: async (event: typeof events[number]) => {
      events.push(event)
      if (event.kind === 'searchChanged') await onSearch?.()
    },
    userRaycastClose: async () => { closed++ }, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, emit, closed: () => closed, input: () => document.querySelector<HTMLInputElement>('[aria-label="Search Extension"]')!,
    key: (key: string, target = view.element) => target.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })),
    outcome: (event: typeof events[number]) => listener?.({ type: 'outcome', extensionId: 'navigation', sessionId: event.sessionId, revision: event.revision, eventId: event.eventId, succeeded: true, message: '' }),
    close: () => { view.dispose(); dom.window.close() },
  }
}

test('Escape clears search, then pops the current screen; only a root Escape closes the command', async () => {
  const f = await setup()
  try {
    f.input().value = 'Saved Query'; f.input().dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    f.emit(root(1))
    assert.equal(f.input().value, '', 'A pushed screen owns a fresh query')
    f.input().value = 'Child Query'; f.input().dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    f.key('Escape', f.input()); await flush()
    assert.equal(f.input().value, ''); assert.equal(f.closed(), 0)
    assert.equal(f.events.at(-1)?.kind, 'searchChanged'); assert.equal(f.events.at(-1)?.value, '')
    f.key('Escape', f.input()); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'navigation-1'); assert.equal(f.closed(), 0)
    const back = f.events.at(-1)!; f.emit(root(0, 'Saved Query')); f.outcome(back)
    assert.equal(f.input().value, 'Saved Query')
    f.key('Escape', f.input()); await flush(); assert.equal(f.closed(), 0)
    f.key('Escape', f.input()); await flush(); assert.equal(f.closed(), 1)
  } finally { f.close() }
})

test('Backspace never navigates while editing, while bare Backspace and the Back button share current ownership', async () => {
  const f = await setup()
  try {
    f.emit(root(1)); f.input().focus(); f.key('Backspace', f.input()); await flush()
    assert.equal(f.events.length, 0); assert.equal(f.closed(), 0)
    f.key('Backspace'); await flush(); assert.equal(f.events.at(-1)?.eventId, 'navigation-1')
    const first = f.events.at(-1)!; f.emit(root(0)); f.outcome(first); f.emit(root(2))
    const back = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="back"]')!
    assert.ok(back); assert.equal(back.textContent, 'Back'); back.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'navigation-2'); assert.equal(f.closed(), 0)
  } finally { f.close() }
})

test('an ordinary echo preserves the draft; explicit clearing and same-depth replacement reset it', async () => {
  const f = await setup()
  try {
    f.emit(root(1)); f.input().focus(); f.input().value = 'Draft'; f.input().setSelectionRange(2, 2); f.input().dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    f.emit(root(1)); assert.equal(f.input().value, 'Draft'); assert.equal(f.input().selectionStart, 2)
    f.emit(root(1, '', { searchRequest: 1, searchScrollToTop: false })); assert.equal(f.input().value, ''); assert.equal(f.document.activeElement, f.input())
    f.input().value = 'Old Screen'; f.input().dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); f.emit(root(2))
    assert.equal(f.input().value, '', 'A fresh same-depth screen must not inherit the popped screen query')
  } finally { f.close() }
})

test('root Escape remains a Host-owned cancel when an extension action does not complete', async () => {
  const f = await setup()
  try {
    f.emit({ ...root(0), children: [{ type: 'raycast-list-item', props: { title: 'Root' }, children: [{ type: 'raycast-action', props: { title: 'Wait', actionEventId: 'wait' }, children: [] }] }] })
    f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="wait"]')!.click(); await flush()
    assert.equal(f.events.at(-1)?.kind, 'action')
    f.key('Escape'); await flush(); assert.equal(f.closed(), 1, 'A busy root must not trap the user or pretend it navigated')
  } finally { f.close() }
})

test('a Back control projected during an action becomes usable when its owned outcome arrives', async () => {
  const f = await setup()
  try {
    f.emit({ ...root(1), children: [{ type: 'raycast-list-item', props: { title: 'Child' }, children: [{ type: 'raycast-action', props: { title: 'Push Next', actionEventId: 'push' }, children: [] }] }] })
    f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="push"]')!.click(); await flush()
    const event = f.events.at(-1)!; f.emit(root(2))
    const back = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="back"]')!
    assert.equal(back.disabled, true)
    f.outcome(event); assert.equal(back.disabled, false, 'Navigation must not stay disabled after the action succeeds')
  } finally { f.close() }
})

for (const scenario of [
  { name: 'Escape returns from the original screen', nextKey: 1, control: 'escape', navigates: true },
  { name: 'Back returns from the original screen', nextKey: 1, control: 'button', navigates: true },
  { name: 'Escape leaves a replacement screen alone', nextKey: 2, control: 'escape', navigates: false },
  { name: 'Back leaves the restored root open', nextKey: 0, control: 'button', navigates: false },
  { name: 'Escape leaves a new command at the same screen key open', nextKey: 1, control: 'escape', navigates: false, newSession: true },
]) {
  test(`when clearing a search is pending, ${scenario.name}`, async () => {
    const searchReply = Promise.withResolvers<void>()
    const f = await setup(() => searchReply.promise)
    try {
      f.emit(root(1, 'App', { collectionItemLimit: 256, navigationEventId: 'navigation-1' }))
      f.key('Escape', f.input())
      await flush()
      assert.equal(f.input().value, '')
      assert.deepEqual(f.events.map(event => [event.kind, event.value]), [['searchChanged', '']])

      if (scenario.control === 'button') f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="back"]')!.click()
      else f.key('Escape', f.input())
      await flush()
      assert.equal(f.events.length, 1, 'Back waits for the search response')

      const nextControl = scenario.nextKey ? { navigationEventId: 'navigation-2' } : {}
      const nextTree = root(scenario.nextKey, '', { collectionItemLimit: 256, ...nextControl })
      if (scenario.newSession) f.view.update({ type: 'ready', extensionId: 'navigation', sessionId: 'new-session', revision: 0, root: nextTree })
      else f.emit(nextTree)
      searchReply.resolve()
      await flush()

      const actions = f.events.filter(event => event.kind === 'action').map(event => [event.revision, event.eventId])
      assert.deepEqual(actions, scenario.navigates ? [[2, 'navigation-2']] : [])
      assert.equal(f.closed(), 0)
    } finally {
      searchReply.resolve()
      f.close()
    }
  })
}
