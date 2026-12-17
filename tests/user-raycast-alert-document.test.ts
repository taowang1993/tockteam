import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { AlertActionStyle, snapshotUserRaycastAlertOptions, type UserRaycastAlertRequest } from '../src/user-raycast-alert-contract.ts'
import { tockTeamSkin, TOCKTEAM_SKINS } from '../plugins/skins/src/skins.ts'
import type { LauncherThemeProjection } from '../src/launcher-theme.ts'
import { userRaycastAlertDocument, USER_RAYCAST_ALERT_DOCUMENT_HEIGHT, USER_RAYCAST_ALERT_DOCUMENT_WIDTH } from '../src/user-raycast-alert-document.ts'
import { bindUserRaycastAlert } from '../src/user-raycast-alert-renderer.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom') as {
  JSDOM: new (html: string, options?: { pretendToBeVisual?: boolean }) => { window: Window & typeof globalThis & { close(): void } }
}
const theme = (mode: 'light' | 'dark' = 'dark', skinId: LauncherThemeProjection['skinId'] = null): LauncherThemeProjection => ({ mode, skinId, revision: 3 })
const request = (patch: Record<string, unknown> = {}): UserRaycastAlertRequest => snapshotUserRaycastAlertOptions({
  title: 'Remove Item?', message: 'This action cannot be undone.',
  primaryAction: { title: 'Remove', style: AlertActionStyle.Destructive },
  dismissAction: { title: 'Keep', style: AlertActionStyle.Cancel }, rememberUserChoice: true, ...patch,
}).request

test('alert document preserves literal hostile text and action labels in an inert accessible dialog', () => {
  const title = `  <img src=x onerror="alert(1)">\n<script>steal()</script> 李 🙂 & `
  const message = `  Keep <b>this</b> literal\nwith spaces & punctuation.  `
  const html = userRaycastAlertDocument(request({ title, message, primaryAction: { title: '<Confirm>', style: 'default' }, dismissAction: { title: 'Cancel & Return', style: 'cancel' } }), theme())
  const dom = new JSDOM(html)
  const { document } = dom.window
  const dialog = document.querySelector('[role="dialog"]')
  assert.ok(dialog)
  assert.equal(dialog.getAttribute('aria-modal'), 'true')
  assert.equal(dialog.getAttribute('aria-labelledby'), 'alert-title')
  assert.equal(dialog.getAttribute('aria-describedby'), 'alert-message')
  assert.equal(document.body.dataset.alertPrimaryStyle, 'default')
  assert.equal(document.querySelector('#alert-title')?.textContent, title)
  assert.equal(document.querySelector('#alert-message')?.textContent, message)
  assert.equal(document.querySelector('#alert-primary')?.textContent?.trim(), '<Confirm>')
  assert.equal(document.querySelector('#alert-dismiss')?.textContent?.trim(), 'Cancel & Return')
  assert.equal(document.querySelector('img, script, a, form, iframe, object, embed'), null)
  assert.equal(document.documentElement.lang, 'en')
  dom.window.close()
})

test('alert document validates normalized requests, themes, and data artwork only', () => {
  for (const raw of [null, {}, { ...request(), onAction: () => {} }, { ...request(), primaryAction: { ...request().primaryAction, onAction: () => {} } }]) {
    assert.throws(() => userRaycastAlertDocument(raw as UserRaycastAlertRequest, theme()), /alert|request|options/iu)
  }
  for (const projection of [null, { mode: 'blue', skinId: null, revision: 0 }, { mode: 'dark', skinId: 'invalid', revision: 0 }, { mode: 'dark', skinId: null, revision: -1 }, { mode: 'dark', skinId: null, revision: 0, extra: true }]) {
    assert.throws(() => userRaycastAlertDocument(request(), projection as never), /theme|projection/iu)
  }
  for (const art of ['/private/icon.png', 'https://example.test/icon.png', 'data:text/html,<script>x</script>']) {
    assert.throws(() => userRaycastAlertDocument(request(), theme(), art), /art|image|icon|source/iu)
  }
  const complete = request()
  for (const field of ['title', 'message', 'primaryAction', 'dismissAction', 'rememberUserChoice']) {
    const incomplete = { ...complete } as Record<string, unknown>
    delete incomplete[field]
    assert.throws(() => userRaycastAlertDocument(incomplete as UserRaycastAlertRequest, theme()), /alert|request|action/iu, field)
  }
  for (const action of ['primaryAction', 'dismissAction'] as const) for (const field of ['title', 'style']) {
    const incomplete = { ...complete, [action]: { ...complete[action] } }
    delete (incomplete[action] as Record<string, unknown>)[field]
    assert.throws(() => userRaycastAlertDocument(incomplete, theme()), /alert|request|action/iu, `${action}.${field}`)
  }
  assert.throws(() => userRaycastAlertDocument({ ...complete, primaryAction: { ...complete.primaryAction, onAction: () => {} } } as UserRaycastAlertRequest, theme()), /alert|request|action/iu)
  assert.equal(USER_RAYCAST_ALERT_DOCUMENT_WIDTH, 520)
  assert.equal(USER_RAYCAST_ALERT_DOCUMENT_HEIGHT, 420)
})

test('alert document emits only the selected theme tokens and authentic skin metadata', () => {
  for (const mode of ['light', 'dark'] as const) {
    const dom = new JSDOM(userRaycastAlertDocument(request(), theme(mode)))
    const { document } = dom.window
    const style = document.querySelector('style')!.textContent!
    const expected = mode === 'light' ? { bg: '#FFFFFF', text: '#27272A', border: '#D1D5DB' } : { bg: '#1B1B1B', text: '#E0E0E0', border: '#3A3A3A' }
    assert.ok(style.includes(`--dsw-alias-bg-overlay:${expected.bg}`))
    assert.ok(style.includes(`--dsw-alias-label-primary:${expected.text}`))
    assert.ok(style.includes(`--dsw-alias-border-l1:${expected.border}`))
    assert.equal(document.documentElement.hasAttribute('data-tockteam-skin'), false)
    assert.match(style, new RegExp(`color-scheme:${mode}`, 'u'))
    dom.window.close()
  }
  const skinId = TOCKTEAM_SKINS[0]!.id
  const dom = new JSDOM(userRaycastAlertDocument(request(), theme('dark', skinId)))
  const style = dom.window.document.querySelector('style')!.textContent!
  const tokens = tockTeamSkin(skinId)!.palettes.dark.tokens
  assert.equal(dom.window.document.documentElement.getAttribute('data-tockteam-skin'), skinId)
  assert.ok(style.includes(`--dsw-alias-bg-overlay:${tokens['--dsw-alias-bg-overlay']}`))
  assert.ok(style.includes(`--dsw-alias-label-primary:${tokens['--dsw-alias-label-primary']}`))
  assert.ok(style.includes(`--dsw-alias-border-l1:${tokens['--dsw-alias-border-l1']}`))
  dom.window.close()
})

test('CSP hashes the sole style and page layout is responsive, bounded, and motionless', () => {
  const dom = new JSDOM(userRaycastAlertDocument(request(), theme()))
  const { document } = dom.window
  const style = document.querySelector('style')!.textContent!
  const policy = document.querySelector('meta[http-equiv="Content-Security-Policy"]')!.getAttribute('content')!
  const hash = `sha256-${createHash('sha256').update(style).digest('base64')}`
  assert.deepEqual(new Set(policy.split('; ').map(part => part.replace(hash, '{STYLE_HASH}'))), new Set([
    "default-src 'none'", "base-uri 'none'", "form-action 'none'", "object-src 'none'", "script-src 'none'", 'img-src data:', "style-src '{STYLE_HASH}'",
  ]))
  assert.equal(document.querySelectorAll('style').length, 1)
  assert.equal(document.querySelectorAll('script, link, iframe, object, embed').length, 0)
  assert.equal(document.querySelector('meta[name="viewport"]')?.getAttribute('content'), 'width=device-width,initial-scale=1')
  assert.match(style, /width:100%;height:100%/u)
  assert.match(style, /\.alert__message\{[^}]*max-height:[^}]*overflow:auto/u)
  assert.match(style, /white-space:pre-wrap/u)
  assert.match(style, /overflow-wrap:anywhere/u)
  assert.doesNotMatch(style, /@keyframes|animation\s*:|transition\s*:/u)
  assert.equal(USER_RAYCAST_ALERT_DOCUMENT_WIDTH, 520)
  assert.equal(USER_RAYCAST_ALERT_DOCUMENT_HEIGHT, 420)
  dom.window.close()
})

test('remember checkbox is optional and icons only render as admitted data images', () => {
  const plain = new JSDOM(userRaycastAlertDocument(request({ rememberUserChoice: false }), theme()))
  assert.equal(plain.window.document.querySelector('#alert-remember'), null)
  plain.window.close()
  const icon = 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs='
  const withIcon = new JSDOM(userRaycastAlertDocument(request({ icon }), theme(), icon))
  assert.equal(withIcon.window.document.querySelector('#alert-art')?.getAttribute('data-source'), icon)
  assert.equal(withIcon.window.document.querySelector('#alert-art')?.hasAttribute('src'), false)
  const dispose = bindUserRaycastAlert(withIcon.window.document, () => {})
  assert.equal(withIcon.window.document.querySelector('#alert-art')?.getAttribute('src'), icon)
  assert.equal(withIcon.window.document.querySelector('label[for="alert-remember"]')?.textContent?.trim(), 'Do Not Show This Message Again')
  dispose(); withIcon.window.close()
})

test('empty action labels receive accessible names and malformed existing documents are refused', () => {
  const dom = new JSDOM(userRaycastAlertDocument(request({ primaryAction: { title: '', style: 'default' }, dismissAction: { title: '', style: 'cancel' } }), theme()))
  assert.equal(dom.window.document.querySelector('#alert-primary')?.textContent, '')
  assert.equal(dom.window.document.querySelector('#alert-primary')?.getAttribute('aria-label'), 'Confirm')
  assert.equal(dom.window.document.querySelector('#alert-dismiss')?.textContent, '')
  assert.equal(dom.window.document.querySelector('#alert-dismiss')?.getAttribute('aria-label'), 'Cancel')
  assert.throws(() => bindUserRaycastAlert(dom.window.document.implementation.createHTMLDocument('empty'), () => {}), /incomplete/u)
  dom.window.close()
})

test('remember applies to either selected answer, including dismiss and Escape', () => {
  const dismissed = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  const dismissAnswers: Array<{ confirmed: boolean; remember: boolean }> = []
  bindUserRaycastAlert(dismissed.window.document, answer => { dismissAnswers.push(answer) })
  dismissed.window.document.querySelector<HTMLInputElement>('#alert-remember')!.checked = true
  dismissed.window.document.querySelector<HTMLButtonElement>('#alert-dismiss')!.click()
  assert.deepEqual(dismissAnswers, [{ confirmed: false, remember: true }])
  dismissed.window.close()

  const escaped = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  const escapeAnswers: Array<{ confirmed: boolean; remember: boolean }> = []
  bindUserRaycastAlert(escaped.window.document, answer => { escapeAnswers.push(answer) })
  escaped.window.document.querySelector<HTMLInputElement>('#alert-remember')!.checked = true
  escaped.window.document.dispatchEvent(new escaped.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.deepEqual(escapeAnswers, [{ confirmed: false, remember: true }])
  escaped.window.close()
})

test('alert binding applies initial focus, action keys, Escape, tab trapping, and remembers once', async () => {
  const dom = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  const { document } = dom.window
  const submitted: Array<{ confirmed: boolean; remember: boolean }> = []
  const dispose = bindUserRaycastAlert(document, answer => { submitted.push(answer) })
  assert.equal(document.activeElement?.id, 'alert-dismiss', 'destructive primary does not receive initial focus')
  const checkbox = document.querySelector<HTMLInputElement>('#alert-remember')!
  checkbox.checked = true
  document.querySelector<HTMLButtonElement>('#alert-primary')!.click()
  document.querySelector<HTMLButtonElement>('#alert-dismiss')!.click()
  assert.deepEqual(submitted, [{ confirmed: true, remember: true }])
  assert.equal(document.querySelector<HTMLButtonElement>('#alert-primary')!.disabled, true)
  dispose()
  dom.window.close()

  const cancelDom = new JSDOM(userRaycastAlertDocument(request({ primaryAction: { title: 'Proceed', style: 'default' }, rememberUserChoice: false }), theme()), { pretendToBeVisual: true })
  const cancelSubmissions: Array<{ confirmed: boolean; remember: boolean }> = []
  const disposeCancel = bindUserRaycastAlert(cancelDom.window.document, answer => { cancelSubmissions.push(answer) })
  assert.equal(cancelDom.window.document.activeElement?.id, 'alert-primary')
  cancelDom.window.document.dispatchEvent(new cancelDom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.deepEqual(cancelSubmissions, [{ confirmed: false, remember: false }])
  assert.ok(Object.isFrozen(cancelSubmissions[0]))
  disposeCancel()
  cancelDom.window.close()

  const tabs = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  const disposeTabs = bindUserRaycastAlert(tabs.window.document, () => {})
  const dismiss = tabs.window.document.querySelector<HTMLButtonElement>('#alert-dismiss')!
  tabs.window.document.querySelector<HTMLInputElement>('#alert-remember')!.focus()
  tabs.window.document.querySelector<HTMLInputElement>('#alert-remember')!.dispatchEvent(new tabs.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
  assert.equal(tabs.window.document.activeElement?.id, 'alert-dismiss')
  dismiss.focus()
  dismiss.dispatchEvent(new tabs.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, shiftKey: true }))
  assert.equal(tabs.window.document.activeElement?.id, 'alert-remember')
  disposeTabs()
  tabs.window.close()
})

test('only an overflowing message joins the alert tab order and can be read before choosing', () => {
  for (const height of [40, 320]) {
    const dom = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
    try {
      const { document } = dom.window
      const message = document.getElementById('alert-message')!
      Object.defineProperties(message, { clientHeight: { value: 100 }, scrollHeight: { value: height } })
      let submitted = false
      const dispose = bindUserRaycastAlert(document, () => { submitted = true })
      assert.equal(document.activeElement?.id, 'alert-dismiss')
      assert.equal(message.tabIndex, height > 100 ? 0 : -1)
      const tab = (shiftKey: boolean) => document.activeElement!.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, shiftKey }))
      document.getElementById('alert-remember')!.focus()
      tab(false)
      assert.equal(document.activeElement?.id, height > 100 ? 'alert-message' : 'alert-dismiss')
      tab(true)
      assert.equal(document.activeElement?.id, 'alert-remember')
      assert.equal(submitted, false)
      dispose()
      assert.equal(message.tabIndex, -1)
    } finally { dom.window.close() }
  }
})

test('alert binding disables while submission is pending, reports failures, and disposal revokes callbacks', async () => {
  const dom = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  let finish!: (value: void) => void
  const pending = new Promise<void>(resolve => { finish = resolve })
  const submissions: Array<{ confirmed: boolean; remember: boolean }> = []
  const dispose = bindUserRaycastAlert(dom.window.document, answer => { submissions.push(answer); return pending })
  const primary = dom.window.document.querySelector<HTMLButtonElement>('#alert-primary')!
  primary.click(); primary.click()
  assert.deepEqual(submissions, [{ confirmed: true, remember: false }])
  assert.equal(primary.disabled, true)
  finish(); await pending
  dispose(); dom.window.close()

  const failed = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  bindUserRaycastAlert(failed.window.document, () => { throw new Error('private detail') })
  failed.window.document.querySelector<HTMLButtonElement>('#alert-primary')!.click()
  await Promise.resolve()
  assert.equal(failed.window.document.querySelector('[role="status"]')?.textContent, 'This confirmation is no longer available.')
  assert.equal(failed.window.document.body.textContent?.includes('private detail'), false)
  failed.window.close()

  const rejected = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  bindUserRaycastAlert(rejected.window.document, () => Promise.reject(new Error('private asynchronous detail')))
  rejected.window.document.querySelector<HTMLButtonElement>('#alert-primary')!.click()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(rejected.window.document.querySelector('[role="status"]')?.textContent, 'This confirmation is no longer available.')
  assert.equal(rejected.window.document.body.textContent?.includes('private asynchronous detail'), false)
  rejected.window.close()

  const disposed = new JSDOM(userRaycastAlertDocument(request(), theme()), { pretendToBeVisual: true })
  let calls = 0
  const cleanup = bindUserRaycastAlert(disposed.window.document, () => { calls++ })
  cleanup()
  disposed.window.document.querySelector<HTMLButtonElement>('#alert-primary')!.click()
  disposed.window.document.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(calls, 0)
  disposed.window.close()
})
