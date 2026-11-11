import { createUserRaycastView } from '../../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../../src/launcher-preload-bridge.ts'
import { isUserRaycastEvent, type UserRaycastEvent } from '../../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../../src/user-raycast-manager.ts'
import type { UserRaycastFieldNode as Node } from '../../src/launcher-user-raycast-fields.ts'

const extensionId = 'submenu-browser-fixture'
const sessionId = 'submenu-browser-session'
const digest = 'a'.repeat(64)
const shortcut = JSON.stringify({ modifiers: ['cmd'], key: 'l' })

const action = (id: string, title: string, extra: Node['props'] = {}): Node => ({
  type: 'raycast-action',
  props: { actionEventId: id, title, ...extra },
  children: [],
})

const section = (title: string, ...children: Node[]): Node => ({
  type: 'raycast-action-section',
  props: { title },
  children,
})

const submenu = (id: string, title: string, children: Node[], extra: Node['props'] = {}): Node => ({
  type: 'raycast-action-submenu',
  props: {
    submenuEventId: id,
    title,
    filtering: true,
    keepSectionOrder: true,
    searchable: id === 'submenu-0',
    hasOnOpen: id === 'submenu-0',
    throttle: false,
    isLoading: false,
    autoFocus: false,
    shortcut: id === 'submenu-0' ? shortcut : 'null',
    ...extra,
  },
  children,
})

const loadedChildren = (): Node[] => [
  section(
    'Quick Actions',
    action('action-1', 'Café Notes'),
    action('action-2', '東京 Search'),
    submenu('submenu-1', 'Advanced Tools', [
      section('Utilities', action('action-3', 'Résumé Builder'), action('action-4', 'Search “你好”')),
    ], { searchable: false, hasOnOpen: false }),
  ),
]

function projection({ loaded, loading, query }: { loaded: boolean; loading: boolean; query: string }): Node {
  const moreTools = submenu('submenu-0', 'More Tools', loaded ? loadedChildren() : [], { isLoading: loading })
  if (query) moreTools.children = [section(`Results for ${query.slice(0, 80)}`, ...loadedChildren())]
  return {
    type: 'raycast-detail',
    props: { markdown: '## Action Panel Preview\n\nA local browser fixture for the submenu renderer.' },
    children: [{
      type: 'raycast-action-panel',
      props: {},
      children: [action('action-0', 'Open Overview'), section('More Actions', moreTools,
        submenu('submenu-2', 'Loading Tools', [], { filtering: false, searchable: false, hasOnOpen: false, isLoading: true }))],
    }],
  }
}

/** Mount the actual first-party renderer with a local-only fake bridge. */
export function mountUserRaycastSubmenuBrowserFixture(document: Document) {
  let listener: ((message: UserRaycastMessage) => void) | undefined
  let revision = 0
  let openCount = 0
  let lastSubmenuRequest = 0
  let loaded = false
  let query = ''
  let disposed = false
  const events: UserRaycastEvent[] = []
  const errors: string[] = []
  const timers = new Map<number, { resolve: () => void; reject: (error: Error) => void }>()
  const actionIds = new Set(['action-0', 'action-1', 'action-2', 'action-3', 'action-4'])

  const emit = (type: 'ready' | 'patch', root: Node): void => {
    if (disposed) return
    listener?.({ type, extensionId, sessionId, revision: ++revision, root: { type: 'root', props: {}, children: [root] } })
  }
  const emitPatch = (loading: boolean): void => emit('patch', projection({ loaded, loading, query }))
  const delay = (callback: () => void): Promise<void> => new Promise((resolve, reject) => {
    if (disposed) { resolve(); return }
    const timer = window.setTimeout(() => {
      timers.delete(timer)
      if (disposed) { resolve(); return }
      try { callback(); resolve() }
      catch (error) { const failure = error instanceof Error ? error : new Error(String(error)); errors.push(failure.message); reject(failure) }
    }, 60)
    timers.set(timer, { resolve, reject })
  })
  const fail = (message: string): never => { errors.push(message); throw new Error(message) }

  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false }),
    userRaycastOpen: async () => { emit('ready', projection({ loaded: false, loading: false, query: '' })) },
    userRaycastClose: async () => {},
    userRaycastEvent: async (event: UserRaycastEvent) => {
      if (!isUserRaycastEvent(event)) fail('Fixture refused an invalid event.')
      if (event.sessionId !== sessionId || event.revision !== revision) fail('Fixture refused an event outside the current session revision.')

      if (event.kind === 'action') {
        if (!actionIds.has(event.eventId)) fail('Fixture refused an unknown action.')
        events.push({ ...event })
        listener?.({ type: 'outcome', extensionId, sessionId, revision, eventId: event.eventId, succeeded: true, message: '' })
        return
      }

      if (event.kind !== 'submenuOpened' && event.kind !== 'submenuSearchChanged') return fail('Fixture refused a non-scene event.')
      if (event.eventId !== 'submenu-0') fail('Fixture refused an unknown submenu.')
      const requestNumber = Number(event.requestId.slice('submenu-request-'.length))
      if (requestNumber !== lastSubmenuRequest + 1) fail('Fixture refused a stale or replayed submenu request.')
      lastSubmenuRequest = requestNumber
      events.push({ ...event })

      if (event.kind === 'submenuOpened') {
        openCount++
        emitPatch(true)
        await delay(() => { loaded = true; emitPatch(false) })
        return
      }

      query = event.value
      emitPatch(true)
      await delay(() => { loaded = true; emitPatch(false) })
    },
    onUserRaycastView: (callback: typeof listener) => {
      listener = callback
      return () => { if (listener === callback) listener = undefined }
    },
  } as unknown as LauncherPreloadBridge

  const view = createUserRaycastView(document, bridge, () => {}, { presentation: 'command' })
  const host = document.querySelector<HTMLElement>('main') ?? document.body
  host.append(view.element)
  const proof = {
    events,
    errors,
    view,
    get openCount() { return openCount },
    get currentRevision() { return revision },
    dispose() {
      if (disposed) return
      disposed = true
      for (const [timer, completion] of timers) {
        window.clearTimeout(timer)
        completion.resolve()
      }
      timers.clear()
      view.dispose()
      view.element.remove()
    },
  }
  ;(window as Window & { proof?: typeof proof }).proof = proof
  emit('ready', projection({ loaded: false, loading: false, query: '' }))
  return proof
}
