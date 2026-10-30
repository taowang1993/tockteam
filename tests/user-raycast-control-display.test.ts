import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { buildTailwindCss } from '../scripts/tailwind.mjs'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('unavailable extension management sections remain hidden with the emitted launcher flex rule', { timeout: 10_000 }, async t => {
  const css = await buildTailwindCss(resolve('.'), [{ base: resolve('.'), negated: false, pattern: 'src/launcher-user-raycast-*.ts' }])
  const dom = new JSDOM('<!doctype html><html><head></head><body></body></html>'), document = dom.window.document as Document
  const style = document.createElement('style')
  // JSDOM cannot parse the full layered theme. Exercise its actual display declarations.
  const flex = css.match(/\.flex\{[^}]+\}/)?.[0]
  assert.ok(flex)
  style.textContent = flex
  document.head.append(style)
  const visible = document.createElement('div'); visible.className = 'flex'; document.body.append(visible)
  assert.equal(dom.window.getComputedStyle(visible).display, 'flex', 'The emitted rule must apply to visible controls')
  const state: UserRaycastStatus = { installed: false, enabled: false, hasPrevious: false, digest: '' }
  const bridge = { userRaycastState: async () => state, onUserRaycastView: () => () => {}, userRaycastClose: async () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  await new Promise(resolve => setImmediate(resolve))
  for (const name of ['Command Nicknames', 'Command Visibility', 'Launcher Visibility', 'Saved Text Actions']) {
    const section = view.element.querySelector<HTMLElement>(`[aria-label="${name}"]`)
    assert.ok(section, name)
    assert.equal(section.hidden, true, name)
    assert.equal(dom.window.getComputedStyle(section).display, 'none', `${name} must not become a visible flex box`)
  }
})
