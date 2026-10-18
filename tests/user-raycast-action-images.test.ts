import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens } from '../src/launcher-theme.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const require = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = require('jsdom')
const flush = () => new Promise(resolve => setImmediate(() => setImmediate(resolve)))
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
type Node = { type: string; props: Record<string, unknown>; children: Node[] }
const action = (id: string): Node => ({ type: 'raycast-action', props: {
  title: `Action ${id}`, actionEventId: id, style: 'destructive',
  shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'k' }),
  iconLight: png, iconDark: png, iconMask: 'circle',
}, children: [] })
const actionPanel = (...actions: Node[]): Node => ({ type: 'raycast-action-panel', props: {}, children: actions })

async function setup(content: Node) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const tokens = launcherOriginalThemeTokens('dark')
  document.documentElement.style.colorScheme = 'dark'
  for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const bridge = {
    userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'action-images', sessionId: 'action-session', revision: 0, root: { type: 'root', props: {}, children: [content] } }),
    userRaycastClose: async () => {}, userRaycastEvent: async () => {},
    onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, close: () => { view.dispose(); dom.window.close() } }
}

test('collection, Detail, and Form action icons render as decorative contained artwork without changing action semantics', async () => {
  const roots: Array<{ name: string; content: Node; id: string }> = [
    { name: 'selected collection row', id: 'row', content: { type: 'raycast-list', props: { selectedItemId: 'item' }, children: [{ type: 'raycast-list-item', props: { id: 'item', title: 'Selected Item' }, children: [actionPanel(action('row'))] }] } },
    { name: 'standalone Detail', id: 'detail', content: { type: 'raycast-detail', props: { markdown: 'Details' }, children: [actionPanel(action('detail'))] } },
    { name: 'Form', id: 'form', content: { type: 'raycast-form', props: { formId: 'form' }, children: [actionPanel(action('form'))] } },
  ]

  for (const fixture of roots) {
    const f = await setup(fixture.content)
    try {
      const control = f.document.querySelector<HTMLButtonElement>(`button[data-user-raycast-action="${fixture.id}"]`)
      assert.ok(control, `${fixture.name}: action button should render`)
      assert.equal(control.getAttribute('aria-label'), `Action ${fixture.id}`, `${fixture.name}: retain the exact accessible title`)
      assert.equal(control.getAttribute('aria-keyshortcuts'), 'Meta+K', `${fixture.name}: retain the shortcut`)
      assert.equal(control.style.color, 'var(--dsw-alias-state-error-primary)', `${fixture.name}: retain destructive styling`)
      assert.equal(control.getAttribute('aria-description'), 'Destructive Action', `${fixture.name}: retain the destructive description`)
      assert.ok(control.textContent?.includes(`Action ${fixture.id}`), `${fixture.name}: keep the readable action title`)

      const icon = control.querySelector<HTMLElement>('[data-slot="action-icon"]')
      assert.ok(icon, `${fixture.name}: owning action icon container should render`)
      assert.equal(icon.style.width, '16px', `${fixture.name}: owning icon container is 16px wide`)
      assert.equal(icon.style.height, '16px', `${fixture.name}: owning icon container is 16px high`)
      assert.ok(icon.closest('[aria-hidden="true"]'), `${fixture.name}: artwork is decorative`)
      const image = icon.querySelector('img')
      assert.ok(image, `${fixture.name}: action icon artwork should render inside its button`)
      assert.equal(image.getAttribute('alt'), '', `${fixture.name}: artwork adds no accessible label`)
      assert.equal(image.style.objectFit, 'contain', `${fixture.name}: artwork is contained`)
      assert.equal(image.src, png, `${fixture.name}: use the inert supplied image data`)
      assert.equal(control.querySelectorAll('button').length, 0, `${fixture.name}: artwork adds no nested interactive control`)
      assert.equal(f.document.querySelector('svg, script, iframe, [data-user-raycast-action] img[alt]:not([alt=""])'), null, `${fixture.name}: no active markup or exposed image control`)
      assert.doesNotMatch(control.outerHTML, /(?:file:|https?:|\/Users\/|\.\.\/)/u, `${fixture.name}: do not expose a raw path or remote URL`)
    } finally { f.close() }
  }
})
