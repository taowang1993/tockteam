import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { userRaycastHudDocument, HUD_DOCUMENT_HEIGHT, HUD_DOCUMENT_WIDTH } from '../src/user-raycast-hud-document.ts'
import type { LauncherThemeProjection } from '../src/launcher-theme.ts'
import { tockTeamSkin, TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const theme = (mode: 'light' | 'dark' = 'dark', skinId: LauncherThemeProjection['skinId'] = null): LauncherThemeProjection => ({ mode, skinId, revision: 3 })

test('HUD document preserves literal hostile and Unicode text as passive status content', () => {
  const title = `  <img src=x onerror="alert(1)">\n<script>steal()</script>  李 🙂 & \'quoted\'  `
  const html = userRaycastHudDocument(title, theme())
  const dom = new JSDOM(html)
  const { document } = dom.window
  const status = document.querySelector('[role="status"]')
  assert.ok(status)
  assert.equal(status.textContent, title)
  assert.equal(status.getAttribute('aria-live'), 'polite')
  assert.equal(status.getAttribute('aria-atomic'), 'true')
  assert.equal(document.documentElement.lang, 'en')
  assert.equal(document.querySelector('img, script, a, button, input, form'), null)
  assert.equal(document.querySelectorAll('style').length, 1)
  assert.equal(document.querySelectorAll('link, iframe, object, embed').length, 0)
  dom.window.close()
})

test('document validates bounded titles and authentic theme projections', () => {
  for (const title of [null, 1, 'x'.repeat(513), 'bad\0title', '\ud800']) {
    assert.throws(() => userRaycastHudDocument(title as string, theme()), /HUD title/u)
  }
  for (const projection of [
    null, { mode: 'blue', skinId: null, revision: 1 }, { mode: 'dark', skinId: 'untrusted', revision: 1 },
    { mode: 'light', skinId: null, revision: -1 }, { mode: 'dark', skinId: null, revision: 1, extra: true },
  ]) assert.throws(() => userRaycastHudDocument('Saved', projection as never), /theme|projection/iu)
  assert.equal(HUD_DOCUMENT_WIDTH, 640)
  assert.equal(HUD_DOCUMENT_HEIGHT, 160)
})

test('built-in light and dark surfaces use only the original semantic palette', () => {
  for (const mode of ['light', 'dark'] as const) {
    const dom = new JSDOM(userRaycastHudDocument('Saved', theme(mode)))
    const style = dom.window.document.querySelector('style')!.textContent!
    const tokens = mode === 'light'
      ? { bg: '#FFFFFF', label: '#27272A', border: '#D1D5DB' }
      : { bg: '#1B1B1B', label: '#E0E0E0', border: '#3A3A3A' }
    assert.ok(style.includes(`--dsw-alias-bg-overlay:${tokens.bg}`))
    assert.ok(style.includes(`--dsw-alias-label-primary:${tokens.label}`))
    assert.ok(style.includes(`--dsw-alias-border-l1:${tokens.border}`))
    assert.equal(dom.window.document.documentElement.hasAttribute('data-tockteam-skin'), false)
    assert.ok(style.includes(`color-scheme:${mode}`))
    dom.window.close()
  }
})

test('a named TockTeam skin uses its own semantic palette and theme metadata', () => {
  const skinId = TOCKTEAM_SKINS[0]!.id
  const dom = new JSDOM(userRaycastHudDocument('Saved', theme('dark', skinId)))
  const style = dom.window.document.querySelector('style')!.textContent!
  const palette = tockTeamSkin(skinId)!.palettes.dark.tokens
  assert.equal(dom.window.document.documentElement.getAttribute('data-tockteam-skin'), skinId)
  assert.match(style, /color-scheme:dark/u)
  assert.ok(style.includes(`--dsw-alias-bg-overlay:${palette['--dsw-alias-bg-overlay']}`))
  assert.ok(style.includes(`--dsw-alias-label-primary:${palette['--dsw-alias-label-primary']}`))
  assert.ok(style.includes(`--dsw-alias-border-l1:${palette['--dsw-alias-border-l1']}`))
  assert.deepEqual([...style.matchAll(/--dsw-alias-[\w-]+:/gu)].map(match => match[0].slice(0, -1)), [
    '--dsw-alias-bg-overlay', '--dsw-alias-label-primary', '--dsw-alias-border-l1',
  ])
  dom.window.close()
})

test('one exact CSP hash authorizes the sole style element and blocks executable or external content', () => {
  const dom = new JSDOM(userRaycastHudDocument('Saved', theme()))
  const { document } = dom.window
  const styleText = document.querySelector('style')!.textContent!
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')!.getAttribute('content')!
  const expected = `sha256-${createHash('sha256').update(styleText).digest('base64')}`
  assert.equal(policy, `default-src 'none'; script-src 'none'; base-uri 'none'; form-action 'none'; object-src 'none'; style-src '${expected}'`)
  assert.equal(document.querySelectorAll('style').length, 1)
  assert.equal(document.querySelectorAll('script, link, iframe, object, embed').length, 0)
  assert.doesNotMatch(policy, /unsafe-inline|https?:|data:/u)
  dom.window.close()
})

test('layout fills the available window and keeps a centered, motionless, wrapping pill within narrow widths', () => {
  const dom = new JSDOM(userRaycastHudDocument('A long readable title', theme()))
  const { document } = dom.window
  const style = document.querySelector('style')!.textContent!
  assert.equal(document.querySelector('meta[name="viewport"]')!.getAttribute('content'), 'width=device-width,initial-scale=1')
  assert.equal(document.documentElement.style.width, '')
  assert.match(style, /html,body\s*\{[^}]*width:100%;[^}]*height:100%;/u)
  assert.match(style, /display:grid;[^}]*place-items:center/u)
  assert.match(style, /max-width:min\(560px,calc\(100vw - 32px\)\)/u)
  assert.match(style, /padding:16px 24px/u)
  assert.match(style, /border-radius:24px/u)
  assert.match(style, /white-space:pre-wrap/u)
  assert.match(style, /overflow-wrap:anywhere/u)
  assert.match(style, /-webkit-line-clamp:3/u)
  assert.doesNotMatch(style, /@keyframes|animation\s*:|transition\s*:/u)
  assert.equal(document.querySelector('button, a, input, [tabindex]'), null)
  dom.window.close()
})
