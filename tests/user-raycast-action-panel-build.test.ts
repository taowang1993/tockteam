import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { buildTailwindCss } from '../scripts/tailwind.mjs'
import { action, actionPanelFixture, detail } from './fixtures/user-raycast-action-panel.ts'

test('the production launcher CSS includes the action panel positioning, size and scroll utilities', async () => {
  const build = readFileSync(resolve('scripts/build.mjs'), 'utf8')
  const source = build.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\])\)/)?.[1]
  assert.ok(source, 'Use the real launcher source list without executing the product build')
  const sources = [...source.matchAll(/pattern: '([^']+)'/g)].map(match => ({ base: resolve('.'), negated: false, pattern: match[1]! }))
  const files = new Set<string>()
  const css = await buildTailwindCss(resolve('.'), sources, event => { if (event.kind === 'scanner') for (const file of event.files) files.add(file) })
  assert.ok(files.has(resolve('src/user-raycast-action-panel.ts')), 'The production CSS scan must include the new renderer module')
  assert.match(css, /max-height:min\(32rem,70vh\)/)
  assert.match(css, /max-width:calc\(100vw - 2rem\)/)
  assert.ok(files.has(resolve('src/launcher-action-panel.ts')))
  assert.match(css, /\.launcher-actions-panel\{[^}]*bottom:calc\(100% \+ \.625rem\)/)
  assert.match(css, /\.overflow-y-auto\{overflow-y:auto\}/)
})

test('closed panels stay visually hidden when the production flex utility is loaded', async t => {
  const css = await buildTailwindCss(resolve('.'), [{ base: resolve('.'), negated: false, pattern: 'src/user-raycast-action-panel.ts' }])
  const f = await actionPanelFixture(t, detail(action('run', 'Run Action')))
  const style = f.document.createElement('style'); style.textContent = css.match(/\.launcher-command-menu\.launcher-actions-panel\{[^}]+\}/)?.[0] ?? ''; f.document.head.append(style)
  assert.ok(style.textContent, 'Use the emitted production display rule')
  const dialog = f.document.querySelector<HTMLElement>('[data-slot="action-panel"]')!
  assert.equal(f.dom.window.getComputedStyle(dialog).display, 'none')
  f.open(); assert.equal(f.dom.window.getComputedStyle(dialog).display, 'flex')
  f.key('Escape'); assert.equal(f.dom.window.getComputedStyle(dialog).display, 'none')
})
