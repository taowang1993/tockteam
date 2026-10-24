import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { userRaycastUnhiddenAlert } from './fixtures/user-raycast-unhidden-alert.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const node = (type: string, props: Record<string, unknown> = {}, children: Node[] = []): Node => ({ type, props, children })
const markdownLink = (index: number, actionEventId = `action-${index}`): Node => node('raycast-detail-markdown-link', { index, actionEventId })
const detail = (markdown: string, ...children: Node[]): Node => node('raycast-detail', { markdown }, children)
const root = (...children: Node[]): Node => node('root', {}, children)
async function setup(tree: Node, onEvent?: (event: Record<string, unknown>) => Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined, revision = -1, sessionId = 'table-session'
  const events: Record<string, unknown>[] = []
  const emit = (next: Node, type: 'ready' | 'patch' = 'patch', nextSession = sessionId): void => {
    sessionId = nextSession; revision = type === 'ready' ? 0 : revision + 1
    listener?.({ type, extensionId: 'markdown-tables', sessionId, revision, root: next })
  }
  const outcome = (eventId: string, succeeded: boolean, message = ''): void => {
    const action = events.findLast(event => event.eventId === eventId)
    if (action) listener?.({ type: 'outcome', extensionId: 'markdown-tables', sessionId: String(action.sessionId), revision: Number(action.revision), eventId, succeeded, message })
  }
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => emit(tree, 'ready'), userRaycastClose: async () => {},
    userRaycastEvent: async (event: Record<string, unknown>) => { events.push(event); await onEvent?.(event) },
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  await flush(); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, emit, outcome, close: () => { view.dispose(); dom.window.close() } }
}

test('a public standalone Detail renders Markdown tables with semantic headers and cells', async () => {
  const f = await setup(root(detail('| Name | Score |\n| --- | ---: |\n| Alpha | 10 |\n| Beta | **20** |')))
  try {
    const region = f.document.querySelector<HTMLElement>('[aria-label="Extension Detail"]')!
    const table = region.querySelector<HTMLTableElement>('table')
    assert.ok(table, 'GitHub-style Markdown table syntax should render a native table')
    assert.deepEqual([...table!.querySelectorAll('thead th')].map(cell => [cell.textContent, cell.getAttribute('scope')]), [['Name', 'col'], ['Score', 'col']])
    assert.deepEqual([...table!.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent)), [['Alpha', '10'], ['Beta', '20']])
    const scroll = region.querySelector<HTMLElement>('[data-slot="detail-markdown-table-scroll"]')!
    assert.ok(scroll)
    assert.equal(scroll.tabIndex, 0); assert.equal(scroll.getAttribute('role'), 'region'); assert.equal(scroll.getAttribute('aria-label'), 'Markdown Table')
    for (const token of ['max-w-full', 'overflow-x-auto', 'focus-visible:outline-foreground']) assert.ok(scroll.classList.contains(token))
    assert.equal(table!.dataset.slot, 'detail-markdown-table')
  } finally { f.close() }
})

test('selected-row Detail tables follow the selected item and retire stale cell content', async () => {
  const item = (id: string, linkId: string): Node => node('raycast-list-item', { id, title: id }, [detail(
    `## ${id}\n\n| Name | Destination |\n| --- | --- |\n| ${id} | [Open ${id}](https://example.test/${id}) |`, markdownLink(0, linkId),
  )])
  const f = await setup(root(node('raycast-list', { isShowingDetail: true, selectedItemId: 'first' }, [item('first', 'action-0'), item('second', 'action-1')])))
  try {
    const pane = () => f.document.querySelector<HTMLElement>('[aria-label="Selected Item Detail"]')!
    assert.ok(pane().querySelector('table'))
    assert.equal(pane().querySelector('tbody td')?.textContent, 'first')
    const old = pane().querySelector<HTMLButtonElement>('[role="link"]')!
    assert.equal(old.textContent, 'Open first')
    f.document.querySelector<HTMLElement>('[data-item-id="second"]')!.click(); await flush()
    assert.equal(old.isConnected, false)
    assert.equal(pane().querySelector('tbody td')?.textContent, 'second')
    assert.equal(pane().querySelector('table [role="link"]')?.textContent, 'Open second')
    old.click(); await flush(); assert.equal(f.events.length, 0, 'a stale table cell cannot dispatch after row selection')
    pane().querySelector<HTMLButtonElement>('[role="link"]')!.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'action-1')
  } finally { f.close() }
})

test('Markdown tables retain semantic structure for header-only and ragged rows', async () => {
  for (const [markdown, expectedRows] of [
    ['| Only Header |\n| --- |', []],
    ['| A | B | C |\n| --- | --- | --- |\n| only |\n| one | two | three | surplus |', [['only', '', ''], ['one', 'two', 'three']]],
  ] as const) {
    const f = await setup(root(detail(markdown)))
    try {
      const table = f.document.querySelector<HTMLTableElement>('[data-slot="detail-markdown-table"]')!
      assert.ok(table)
      const columns = table.querySelectorAll('thead th').length
      assert.equal(columns, markdown.startsWith('| Only Header') ? 1 : 3)
      assert.deepEqual([...table.querySelectorAll('tbody tr')].map(row => [...row.querySelectorAll('td')].map(cell => cell.textContent)), expectedRows)
      assert.ok([...table.querySelectorAll('tbody tr')].every(row => row.querySelectorAll('td').length === columns), 'every row is bounded to the declared header width')
    } finally { f.close() }
  }
})

test('table cells preserve escaped pipes, code, emphasis and literal HTML while unsafe links stay unavailable', async () => {
  const markdown = '| Value | Meaning |\n| --- | --- |\n| `left\\|right` | **bold** <script>literal</script> [safe](https://example.test/safe) [unsafe](javascript:alert(1)) |'
  const f = await setup(root(detail(markdown, markdownLink(0))))
  try {
    const row = f.document.querySelector('[data-slot="detail-markdown-table"] tbody tr')!
    assert.equal(row.querySelector('code')?.textContent, 'left|right')
    assert.equal(row.querySelector('strong')?.textContent, 'bold')
    assert.ok(row.textContent?.includes('<script>literal</script>'))
    assert.equal(row.querySelectorAll('script, a, [href], img, iframe').length, 0)
    assert.equal(row.querySelector('[role="link"]')?.textContent, 'safe')
    assert.equal(row.querySelectorAll('[data-slot="detail-link-unavailable"]').length, 1)
  } finally { f.close() }
})

test('Markdown table alignment is applied to its own header and body cells', async () => {
  const markdown = '| Left | Center | Right |\n| :--- | :---: | ---: |\n| A | B | C |'
  const f = await setup(root(detail(markdown)))
  try {
    const table = f.document.querySelector('[data-slot="detail-markdown-table"]')!
    assert.deepEqual([...table.querySelectorAll('thead th')].map(cell => (cell as HTMLElement).style.textAlign), ['left', 'center', 'right'])
    assert.deepEqual([...table.querySelectorAll('tbody td')].map(cell => (cell as HTMLElement).style.textAlign), ['left', 'center', 'right'])
  } finally { f.close() }
})

test('table cell links keep Markdown source order and owned pending, failure, retry and revision state', async () => {
  const markdown = '| First | Second |\n| --- | --- |\n| [Same](https://example.test/first) | [Same](https://example.test/second) |'
  const f = await setup(root(detail(markdown, markdownLink(0), markdownLink(1))))
  try {
    const links = [...f.document.querySelectorAll<HTMLButtonElement>('[data-slot="detail-markdown-table"] [role="link"]')]
    assert.deepEqual(links.map(control => control.textContent), ['Same', 'Same'])
    assert.deepEqual(links.map(control => control.dataset.userRaycastAction), ['action-0', 'action-1'])
    links[0]!.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'action-0'); assert.equal(f.events.at(-1)?.revision, 0)
    assert.equal(links[0]!.disabled, true, 'the activated destination is pending')
    f.outcome('action-0', false, 'Destination failed'); await flush()
    assert.equal(links[0]!.disabled, false)
    assert.equal(userRaycastUnhiddenAlert(f.document)?.textContent, 'Destination failed')
    links[0]!.click(); await flush(); assert.equal(f.events.filter(event => event.eventId === 'action-0').length, 2)
    f.outcome('action-0', true); await flush()
    links[1]!.click(); await flush()
    assert.equal(f.events.at(-1)?.eventId, 'action-1', 'the second table destination retains its distinct indexed handle')
    f.outcome('action-1', true); await flush()
    f.emit(root(detail(markdown, markdownLink(0), markdownLink(1)))); await flush()
    const patched = [...f.document.querySelectorAll<HTMLButtonElement>('[data-slot="detail-markdown-table"] [role="link"]')]
    patched[0]!.click(); await flush()
    assert.equal(f.events.at(-1)?.revision, 1, 'a patched table link dispatches against the current revision')
  } finally { f.close() }
})

test('tables preserve nested block context and Unicode while malformed delimiters and fenced examples remain text', async () => {
  for (const [markdown, container] of [
    ['> | 名称 | 值 |\n> | --- | --- |\n> | 苹果 | 😀 |', 'blockquote'],
    ['- Item\n\n  | Name | Value |\n  | --- | --- |\n  | Apple | 😀 |', 'li'],
  ]) {
    const f = await setup(root(detail(markdown!)))
    try {
      const table = f.document.querySelector(`${container} table`)
      assert.ok(table); assert.equal(table!.querySelector('tbody td:last-child')?.textContent, '😀')
      assert.equal(table!.querySelectorAll('thead th[scope="col"]').length, 2)
    } finally { f.close() }
  }
  for (const markdown of ['| Header | Missing |\n| --- |\n| Value |', '| Header |\n| Value |', '```markdown\n| Header |\n| --- |\n| Value |\n```']) {
    const f = await setup(root(detail(markdown)))
    try {
      const content = f.document.querySelector('[data-slot="detail-text"]')!
      assert.equal(content.querySelector('table'), null); assert.ok(content.textContent?.includes('| Header |'))
    } finally { f.close() }
  }
})

test('table images stay unavailable and surplus-cell private handles cannot expose hidden actions', async () => {
  const markdown = '| Header |\n| --- |\n| [Visible](https://example.test/visible) ![Picture](data:image/png;base64,a) | [Hidden](https://example.test/hidden) |'
  const f = await setup(root(detail(markdown, markdownLink(0))))
  try {
    const table = () => f.document.querySelector<HTMLTableElement>('[data-slot="detail-markdown-table"]')!
    assert.equal(table().querySelector('[role="link"]')?.textContent, 'Visible')
    assert.equal(table().querySelector('[data-slot="detail-image-unavailable"]')?.textContent, 'Image Unavailable')
    assert.equal(table().textContent?.includes('Hidden'), false)
    assert.equal(table().querySelectorAll('img, script, iframe, a, [src], [href]').length, 0)
    f.emit(root(detail(markdown, markdownLink(0), markdownLink(1)))); await flush()
    assert.equal(table().querySelectorAll('[role="link"]').length, 0, 'extra hidden-cell handles reject the complete action packet')
    assert.equal(table().querySelectorAll('[data-slot="detail-link-unavailable"]').length, 1)
    assert.equal(f.events.length, 0)
  } finally { f.close() }
})

test('a focused selected-detail table keeps ordinary scroll keys without changing collection selection', async () => {
  const f = await setup(root(node('raycast-list', { isShowingDetail: true, selectedItemId: 'first' }, [
    node('raycast-list-item', { id: 'first', title: 'First' }, [detail('| Header |\n| --- |\n| First |')]),
    node('raycast-list-item', { id: 'second', title: 'Second' }, [detail('| Header |\n| --- |\n| Second |')]),
  ])))
  try {
    const scroll = f.document.querySelector<HTMLElement>('[data-slot="detail-markdown-table-scroll"]')!
    scroll.focus(); assert.equal(f.document.activeElement, scroll)
    for (const key of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']) {
      const event = new f.dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
      scroll.dispatchEvent(event); await flush()
      assert.equal(event.defaultPrevented, false, `${key} remains available to native scrolling`)
      assert.equal(f.document.querySelector('[aria-label="Selected Item Detail"] tbody td')?.textContent, 'First')
    }
    assert.equal(f.events.length, 0)
  } finally { f.close() }
})
