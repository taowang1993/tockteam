import { createRequire } from 'node:module'
import type { TestContext } from 'node:test'
import { createUserRaycastView } from '../../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../../src/user-raycast-manager.ts'
import type { UserRaycastFieldNode as Node } from '../../src/launcher-user-raycast-fields.ts'

const { JSDOM } = createRequire(new URL('../../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
export const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
export const action = (id: string, title = id, props: Node['props'] = {}): Node => ({ type: 'raycast-action', props: { title, actionEventId: id, ...props }, children: [] })
export const panel = (...children: Node[]): Node => ({ type: 'raycast-action-panel', props: {}, children })
export const section = (title: string, ...children: Node[]): Node => ({ type: 'raycast-action-section', props: { title }, children })
export const detail = (...children: Node[]): Node => ({ type: 'raycast-detail', props: { markdown: 'Action Panel Fixture' }, children: [panel(...children)] })
export async function actionPanelFixture(t: TestContext, content: Node, run?: (event: Record<string, unknown>) => Promise<void>, options: Parameters<typeof createUserRaycastView>[3] = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  document.documentElement.style.colorScheme = 'dark'
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = 1, closed = 0
  const events: Record<string, unknown>[] = []
  const emit = (node: Node, props: Node['props'] = {}, sessionId = 'action-panel-session') => listener?.({ type: 'patch', extensionId: 'action-panel', sessionId, revision: ++revision, root: { type: 'root', props, children: [node] } })
  const ready = (node: Node, props: Node['props'] = {}, sessionId = 'action-panel-session') => listener?.({ type: 'ready', extensionId: 'action-panel', sessionId, revision: ++revision, root: { type: 'root', props, children: [node] } })
  const retire = () => listener?.({ type: 'retired', extensionId: 'action-panel', sessionId: 'action-panel-session', revision })
  const outcome = (eventId: string, succeeded = true) => listener?.({ type: 'outcome', extensionId: 'action-panel', sessionId: 'action-panel-session', revision, eventId, succeeded, message: succeeded ? '' : 'Fixture refusal' })
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'action-panel', sessionId: 'action-panel-session', revision, root: { type: 'root', props: {}, children: [content] } }),
    userRaycastClose: async () => { closed++ },
    userRaycastEvent: async (event: Record<string, unknown>) => { events.push(event); if (run) await run(event); else setImmediate(() => outcome(String(event.eventId))) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}, options)
  document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const key = (key: string, options: KeyboardEventInit = {}, target: Element = document.activeElement ?? view.element) => {
    const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
    target.dispatchEvent(event); return event as KeyboardEvent
  }
  const query = () => document.querySelector<HTMLInputElement>('[data-slot="action-panel"] input[role="combobox"]')!
  const search = (value: string, composing = false) => { const input = query(); input.value = value; input.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true, isComposing: composing })) }
  const rows = () => [...document.querySelectorAll<HTMLButtonElement>('[data-slot="action-panel"] button[data-user-raycast-action]')]
  const open = () => key('k', { metaKey: true }, view.element)
  return { dom, document, view, events, emit, ready, retire, outcome, key, query, search, rows, open, closed: () => closed }
}
