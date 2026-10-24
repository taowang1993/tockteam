import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const node = (type: string, props: Record<string, unknown> = {}, children: Node[] = []): Node => ({ type, props, children })
const link = (index: number, eventId = `action-${index}`): Node => node('raycast-detail-markdown-link', { index, actionEventId: eventId })
const detail = (markdown: string, ...children: Node[]): Node => node('raycast-detail', { markdown }, children)
const root = (...children: Node[]): Node => node('root', {}, children)
const linkedDetail = (markdown: string, count: number, extra: Node[] = []): Node => detail(markdown, ...Array.from({ length: count }, (_, index) => link(index)), ...extra)
const selectedTree = (selectedItemId = 'first', firstMarkdown = 'First [site](https://example.test/first)', secondMarkdown = 'Second [site](https://example.test/second)'): Node => root(
  node('raycast-list', { isShowingDetail: true, selectedItemId }, [
    node('raycast-list-item', { id: 'first', title: 'First' }, [linkedDetail(firstMarkdown, (firstMarkdown.match(/\]\(/gu) ?? []).length)]),
    node('raycast-list-item', { id: 'second', title: 'Second' }, [detail(secondMarkdown, link(0, 'action-1'))]),
  ]),
)

async function setup(tree: Node, onEvent?: (event: Record<string, unknown>) => Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1, sessionId = 'markdown-links-session'
  const events: Array<Record<string, unknown>> = []
  const emit = (next: Node, type: 'ready' | 'patch' = 'patch', nextSession = sessionId): void => {
    sessionId = nextSession; revision = type === 'ready' ? 0 : revision + 1
    listener?.({ type, extensionId: 'markdown-links', sessionId, revision, root: next })
  }
  const outcome = (eventId: string, succeeded: boolean, message = ''): void => listener?.({ type: 'outcome', extensionId: 'markdown-links', sessionId, revision, eventId, succeeded, message })
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(tree, 'ready'), userRaycastClose: async () => {},
    userRaycastEvent: async (event: Record<string, unknown>) => { events.push(event); await onEvent?.(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, emit, outcome, close: () => { view.dispose(); dom.window.close() } }
}

test('a public standalone Detail renders safe Markdown links as host-owned action controls', async () => {
  const f = await setup(root(detail('Visit [Raycast](https://raycast.com) for extensions.', link(0))))
  try {
    const control = f.document.querySelector<HTMLButtonElement>('[role="link"][data-user-raycast-action="action-0"]')
    assert.ok(control, 'a valid Markdown destination should produce a visible link control')
    assert.equal(control!.textContent, 'Raycast', 'the Markdown link label stays visible')
    assert.equal(control!.getAttribute('href'), null, 'the renderer does not expose URL navigation authority')
    assert.equal(control!.dataset.slot, 'detail-markdown-link')
    assert.equal(control!.classList.contains('focus-visible:outline-foreground'), true)
    for (const token of ['border-0', 'bg-transparent', 'p-0', '[font:inherit]', 'max-w-full', 'whitespace-normal']) assert.equal(control!.classList.contains(token), true, 'inline links reset native button chrome and inherit document typography')
    assert.equal(f.document.querySelector('[data-slot="detail-format"]')?.textContent, 'Markdown')
    control!.click(); await flush()
    assert.deepEqual(f.events.at(-1), { sessionId: 'markdown-links-session', revision: 0, eventId: 'action-0', kind: 'action' })
  } finally { f.close() }
})

test('inline, reference and autolinks stay in source order with Markdown emphasis and literal labels', async () => {
  const markdown = '**Bold** `code` [repeat](https://example.test/one "First <title>") and [repeat](https://example.test/two). [ref][source] <https://example.test/auto>\n\n[source]: https://example.test/reference\n[source]: https://example.test/ignored'
  const f = await setup(root(linkedDetail(markdown, 4)))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    const controls = [...region.querySelectorAll<HTMLButtonElement>('[role="link"][data-user-raycast-action]')]
    assert.deepEqual(controls.map(control => control.textContent), ['repeat', 'repeat', 'ref', 'https://example.test/auto'])
    assert.deepEqual(controls.map(control => control.dataset.userRaycastAction), ['action-0', 'action-1', 'action-2', 'action-3'])
    assert.equal(controls[0]?.title, 'First <title>', 'Markdown title text remains literal')
    assert.equal(region.querySelector('[data-slot="detail-text"] strong')?.textContent, 'Bold')
    assert.equal(region.querySelector('[data-slot="detail-text"] code')?.textContent, 'code')
    assert.equal(region.querySelectorAll('[href], a, iframe, script, img').length, 0, 'safe links have no browser navigation attribute or active HTML')
    for (let index = 0; index < controls.length; index++) {
      controls[index]!.click(); await flush()
      assert.equal(f.events.at(-1)?.eventId, `action-${index}`)
      f.outcome(`action-${index}`, true); await flush()
    }
  } finally { f.close() }
})

test('selected List.Item Detail links keep source ownership and retire controls when selection changes', async () => {
  const f = await setup(selectedTree())
  try {
    const pane = () => f.document.querySelector<HTMLElement>('[aria-label="Selected Item Detail"]')!
    const first = pane().querySelector<HTMLButtonElement>('[role="link"]')!
    assert.equal(first.textContent, 'site')
    first.focus(); assert.equal(f.document.activeElement, first)
    f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
    const second = pane().querySelector<HTMLButtonElement>('[role="link"]')!
    assert.equal(second.textContent, 'site'); assert.notEqual(second, first)
    assert.equal(first.isConnected, false)
    first.click(); await flush(); assert.equal(f.events.length, 0, 'a retired pane link cannot call its destination action')
    second.click(); await flush(); assert.equal(f.events.at(-1)?.eventId, 'action-1')
    assert.equal(f.events.at(-1)?.kind, 'action')
  } finally { f.close() }
})

test('Markdown link controls preserve focus across same-handle patches and pending actions recover for retry', async () => {
  let reject = true
  let release!: () => void
  const hold = new Promise<void>(resolve => { release = resolve })
  const source = (text: string) => root(linkedDetail(`[${text}](https://example.test/page)`, 1))
  const f = await setup(source('Before'), async () => { if (reject) { await hold; throw new Error('Action bridge failed') } })
  try {
    const current = () => f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] [role="link"]')!
    const old = current(); old.focus()
    f.emit(source('After')); await flush()
    const patched = current()
    assert.equal(old.isConnected, false)
    assert.equal(f.document.activeElement, patched, 'same action handle keeps focus after patch')
    old.click(); await flush(); assert.equal(f.events.length, 0, 'a detached link cannot borrow the current action handle')
    patched.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'action-0'); assert.equal(patched.disabled, true)
    release(); await flush()
    assert.equal(patched.disabled, false, 'bridge rejection releases the pending action')
    assert.match(userRaycastUnhiddenAlert(f.document)?.textContent ?? '', /Action bridge failed/u)
    reject = false
    patched.click(); await flush(); assert.equal(f.events.filter(event => event.eventId === 'action-0').length, 2)
    f.outcome('action-0', true); await flush()
  } finally { f.close() }
})

test('unsafe destinations, duplicate definitions, HTML and Markdown images never create browser links', async () => {
  const markdown = '[javascript](javascript:alert(1)) [credentials](https://user:pass@example.test/private) [ref][bad] <script>literal</script> ![picture](https://example.test/image.png)\n\n[bad]: file:///tmp/private'
  const f = await setup(root(linkedDetail(markdown, 0)))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    assert.equal(region.querySelectorAll('[role="link"][data-user-raycast-action], a, [href], img, script, iframe').length, 0)
    assert.ok(region.textContent?.includes('<script>literal</script>'), 'raw HTML remains literal')
    assert.equal(region.querySelectorAll('[data-slot="detail-link-unavailable"]').length, 3, 'each unsafe URL has an unavailable notice')
    assert.equal(region.querySelector('[data-slot="detail-image-unavailable"]')?.textContent, 'Image Unavailable', 'Markdown image destinations remain unavailable')
    assert.equal(f.events.length, 0)
  } finally { f.close() }
})

test('standalone and selected Markdown links remain bound to session, visible pane and view lifetime', async () => {
  const f = await setup(selectedTree())
  try {
    const old = f.document.querySelector<HTMLButtonElement>('[aria-label="Selected Item Detail"] [role="link"]')!
    f.emit(selectedTree(), 'ready', 'replacement-session'); await flush()
    old.click(); await flush(); assert.equal(f.events.length, 0, 'a previous session cannot dispatch a stale destination')
    const reopened = f.document.querySelector<HTMLButtonElement>('[aria-label="Selected Item Detail"] [role="link"]')!
    f.emit(node('root', { navigationKey: 1, navigationDepth: 1 }, [linkedDetail('Screen [change](https://example.test/screen)', 1)])); await flush()
    reopened.click(); await flush(); assert.equal(f.events.length, 0, 'a hidden screen cannot dispatch its retired destination')
    const screen = f.document.querySelector<HTMLButtonElement>('[aria-label="Extension Detail"] [role="link"]')!
    screen.click(); await flush(); assert.equal(f.events.at(-1)?.revision, 1, 'the current screen owns the latest revision')
    f.outcome('action-0', true); await flush()
    f.view.dispose(); screen.click(); await flush(); assert.equal(f.events.length, 1, 'disposal retires the destination action')
  } finally { f.close() }
})

test('Markdown link controls reject missing, extra, mismatched and malformed private action packets', async () => {
  const markdown = '[One](https://example.test/one) [Two](https://example.test/two)'
  const valid = [link(0), link(1)]
  const malformed: Array<[string, Node[]]> = [
    ['missing occurrence', [link(0)]],
    ['extra occurrence', [link(0), link(1), link(2)]],
    ['wrong order', [link(1), link(0)]],
    ['wrong index', [link(0), link(4)]],
    ['duplicate action id', [link(0), link(1, 'action-0')]],
    ['extra private field', [link(0), node('raycast-detail-markdown-link', { index: 1, actionEventId: 'action-1', url: 'https://example.test/two' })]],
    ['link has children', [link(0), node('raycast-detail-markdown-link', { index: 1, actionEventId: 'action-1' }, [node('raycast-action', { title: 'Injected', actionEventId: 'action-77' })])]],
  ]
  const f = await setup(root(detail(markdown, ...valid)))
  try {
    for (const [name, nodes] of malformed) {
      f.emit(root(detail(markdown, ...nodes))); await flush()
      const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
      assert.equal(region.querySelectorAll('[role="link"][data-user-raycast-action]').length, 0, `${name}: reject the complete malformed link payload`)
      assert.equal(region.querySelectorAll('a, [href], iframe, script').length, 0, `${name}: reject cannot expose URL authority`)
      assert.equal(region.querySelector('[data-user-raycast-action="action-77"]'), null, `${name}: invalid private rows cannot expose descendant actions`)
    }
  } finally { f.close() }
})

test('Enter on a focused Markdown link remains native and activates its own handle', async () => {
  const f = await setup(root(linkedDetail('[First](https://example.test/first) [Second](https://example.test/second)', 2)))
  try {
    const first = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-0"]')!
    const second = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-1"]')!
    second.focus()
    const enter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    second.dispatchEvent(enter); await flush()
    assert.equal(enter.defaultPrevented, false, 'manual collection Enter does not steal the focused link button')
    assert.equal(f.events.length, 0, 'JSDOM keydown does not cross into a different action handle')
    second.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'action-1')
    assert.notEqual(f.events.at(-1)?.eventId, first.dataset.userRaycastAction)
  } finally { f.close() }
})

test('Markdown link activation waits for pending field work and rechecks its source revision afterward', async () => {
  for (const patch of [false, true]) {
    let release!: () => void
    const held = new Promise<void>(resolve => { release = resolve })
    const collection = () => root(node('raycast-list', { isShowingDetail: true, selectedItemId: 'first' }, [
      node('raycast-dropdown', { fieldKind: 'dropdown', fieldEventId: 'filter-1', focusRequest: 0, value: 'fr', tooltip: 'Language', seedSelection: false, filtering: true }, [
        node('raycast-dropdown-item', { value: 'en', title: 'English' }), node('raycast-dropdown-item', { value: 'fr', title: 'French' }),
      ]),
      node('raycast-list-item', { id: 'first', title: 'First' }, [linkedDetail('[Site](https://example.test/first)', 1)]),
    ]))
    const f = await setup(collection(), async event => { if (event.kind === 'fieldChanged') await held })
    try {
      f.document.querySelector<HTMLButtonElement>('button[aria-haspopup="listbox"]')!.click()
      const option = [...f.document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find(button => button.textContent === 'English')!
      option.click(); await flush()
      assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1)
      f.document.querySelector<HTMLButtonElement>('[data-slot="detail-markdown-link"]')!.click(); await flush()
      assert.equal(f.events.filter(event => event.kind === 'action').length, 0)
      if (patch) f.emit(collection())
      release(); await flush()
      assert.equal(f.events.filter(event => event.kind === 'action').length, patch ? 0 : 1, 'an intervening patch retires the queued control')
      if (patch) {
        f.document.querySelector<HTMLButtonElement>('[data-slot="detail-markdown-link"]')!.click(); await flush()
        assert.deepEqual(f.events.at(-1), { sessionId: 'markdown-links-session', revision: 1, eventId: 'action-0', kind: 'action' })
      }
    } finally { release(); f.close() }
  }
})

test('empty Markdown link labels remain visible and named for keyboard readers', async () => {
  const markdown = '[](https://example.test/empty) [ ](https://example.test/space) [](https://example.test/titled "Literal title")'
  const f = await setup(root(linkedDetail(markdown, 3)))
  try {
    const controls = [...f.document.querySelectorAll<HTMLButtonElement>('[data-slot="detail-markdown-link"]')]
    assert.equal(controls.length, 3)
    assert.deepEqual(controls.map(control => control.textContent?.trim()), ['Open Link', 'Open Link', 'Open Link'])
    assert.equal(controls[2]!.title, 'Literal title')
    controls[1]!.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'action-1')
  } finally { f.close() }
})

test('private Markdown link descendants cannot become ordinary Detail actions', async () => {
  const markdown = '[Site](https://example.test/page)'
  const injected = node('raycast-detail-markdown-link', { index: 0, actionEventId: 'action-0' }, [node('raycast-action', { title: 'Injected', actionEventId: 'action-77' })])
  const legitimate = node('raycast-action', { title: 'Legitimate Action', actionEventId: 'action-2' })
  for (const owner of ['detail-direct', 'detail-panel', 'collection-panel']) {
    const panel = node('raycast-action-panel', {}, owner === 'detail-direct' ? [legitimate] : [legitimate, injected])
    const content = owner === 'collection-panel' ? root(node('raycast-list', { isShowingDetail: true, selectedItemId: 'row' }, [
      node('raycast-list-item', { id: 'row', title: 'Row' }, [detail(markdown, link(0))]), panel,
    ])) : root(detail(markdown, owner === 'detail-direct' ? injected : link(0), panel))
    const f = await setup(content)
    try {
      assert.equal(f.document.querySelector('[data-user-raycast-action="action-77"]'), null, 'a private data row never owns ordinary action children')
      const control = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-2"]')!
      assert.ok(control, 'valid direct ActionPanel children remain available')
      control.click(); await flush()
      assert.equal(f.events.at(-1)?.eventId, 'action-2')
    } finally { f.close() }
  }
})
