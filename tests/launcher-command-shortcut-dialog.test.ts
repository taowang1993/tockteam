import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
import { buildSync } from 'esbuild'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'
import { snapshotLauncherCommandShortcutViewEvent, type LauncherCommandShortcutViewEvent } from '../src/launcher-command-shortcut-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({
  entryPoints: [fileURLToPath(new URL('../src/launcher.ts', import.meta.url))],
  bundle: true, format: 'iife', platform: 'browser', write: false,
}).outputFiles[0]!.text
const drain = () => new Promise<void>(resolve => setImmediate(resolve))

async function launcher(t: TestContext, run: () => Promise<unknown> = async () => ({ ok: true })) {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  t.after(() => dom.window.close())
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
  Object.defineProperty(dom.window, 'TextEncoder', { value: TextEncoder })
  // Native close events arrive in a later task, even if showModal has already reopened the dialog.
  const events: Array<() => void> = []
  dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
  dom.window.HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    events.push(() => this.dispatchEvent(new dom.window.Event('close')))
  }
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: true, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  const calls: string[] = [], dismissed: string[] = []
  let receive: (event: LauncherCommandShortcutViewEvent) => void
  let sequence = 0
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {},
    onUserRaycastPreferencesView() { return () => {} }, onUserRaycastView() { return () => {} },
    onCommandShortcutView(callback: typeof receive) { receive = callback; return () => {} },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }),
    getSurfaceSettings: async () => settings,
    search: async () => ({ before: [], after: [], sections: [], resultSetId: 'launcher-results:' + ++sequence, status: { indexedItemCount: 0, rescanStatus: 'idle' } }),
    commandShortcutDismiss: async ({ resultSetId }: { resultSetId: string }) => { dismissed.push(resultSetId) },
    invokeAction: async (id: string) => { calls.push(id); return run() },
  }
  dom.window.eval(renderer)
  await drain()
  const dialog = document.querySelector<HTMLDialogElement>('[data-launcher-command-shortcut]')!
  const cancel = dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-cancel]')!
  const submit = dialog.querySelector<HTMLButtonElement>('[data-command-shortcut-run]')!
  function open(id: number, activation: 'review' | 'automatic' = 'review') {
    const intentId = 'launcher-shortcut:' + id.toString(16).padStart(32, '0')
    const fields = activation === 'review' ? [{ name: 'target', type: 'text', placeholder: 'Target', required: false }] : []
    const frame = snapshotLauncherCommandShortcutViewEvent({
      type: 'open', intentId, activation, resultSetId: 'launcher-results:' + id,
      item: {
        id: 'user-raycast:legacy:translate', name: 'Translate ' + id, description: 'Translate', sourceExtension: 'User Extensions',
        commandInput: 'command', defaultAction: { actionId: 'launcher-action:open-' + id, description: 'Open Command' },
      },
      info: { installationId: 'legacy', fallback: false, launch: { digest: 'a'.repeat(64), command: 'translate', title: 'Translate', arguments: fields } },
    })
    assert.ok(frame)
    receive(dom.window.JSON.parse(JSON.stringify(frame)))
    return () => receive({ type: 'close', intentId })
  }
  async function deliverClose() {
    await drain()
    assert.equal(events.length, 1)
    events.shift()!()
    await drain()
  }
  return { dialog, cancel, submit, document, open, calls, dismissed, deliverClose }
}

test('a queued shortcut close leaves the replacement review open and runnable', async t => {
  const app = await launcher(t)
  const closeFirst = app.open(101)
  closeFirst()
  app.open(102)
  await app.deliverClose()
  assert.equal(app.dialog.open, true)
  assert.equal(app.dialog.querySelector('h2')?.textContent, 'Translate 102')
  assert.deepEqual(app.dismissed, [])
  app.submit.click()
  await app.deliverClose()
  assert.deepEqual(app.calls, ['launcher-action:open-102'])
  assert.deepEqual(app.dismissed, [])
})

test('a queued review close leaves an automatic shortcut in progress', async t => {
  const pending = Promise.withResolvers<{ ok: true }>()
  const app = await launcher(t, () => pending.promise)
  app.open(101)
  app.open(102, 'automatic')
  await app.deliverClose()
  assert.equal(app.dialog.open, false)
  assert.deepEqual(app.calls, ['launcher-action:open-102'])
  assert.deepEqual(app.dismissed, [])
  pending.resolve({ ok: true })
  await drain()
  assert.deepEqual(app.dismissed, [])
})

test('a failed shortcut review moves focus from the disabled action to Cancel', async t => {
  const app = await launcher(t, async () => { throw Error('Unavailable') })
  app.open(101)
  await drain()
  app.submit.focus()
  app.submit.click()
  await drain()
  assert.equal(app.submit.disabled, true)
  assert.ok(app.document.activeElement === app.cancel)
  app.cancel.click()
  await app.deliverClose()
  assert.deepEqual(app.calls, ['launcher-action:open-101'])
  assert.deepEqual(app.dismissed, ['launcher-results:101'])
  assert.equal(app.document.activeElement?.id, 'launcher-search')
})

test('a shortcut with missing Linear registration explains setup without retrying', async t => {
  const app = await launcher(t, async () => ({ ok: false, reason: 'linear-registration-required' }))
  app.open(101, 'automatic')
  await drain()
  assert.equal(app.dialog.open, true)
  assert.match(app.dialog.textContent!, /Linear sign-in.*read-only registration/)
  assert.equal(app.submit.disabled, true)
  assert.ok(app.document.activeElement === app.cancel)
  app.cancel.click()
  await app.deliverClose()
  assert.deepEqual(app.calls, ['launcher-action:open-101'])
  assert.equal(app.document.activeElement?.id, 'launcher-search')
})

test('a native close dismisses the current shortcut review exactly once', async t => {
  const app = await launcher(t)
  app.open(101)
  app.dialog.close()
  await app.deliverClose()
  assert.deepEqual(app.dismissed, ['launcher-results:101'])
  assert.deepEqual(app.calls, [])
})

test('a native close still dismisses feedback for a failed automatic shortcut', async t => {
  const app = await launcher(t, async () => { throw Error('Unavailable') })
  app.open(101, 'automatic')
  await drain()
  assert.equal(app.dialog.open, true)
  assert.ok(app.document.activeElement === app.cancel)
  app.dialog.close()
  await app.deliverClose()
  assert.deepEqual(app.dismissed, ['launcher-results:101'])
  assert.deepEqual(app.calls, ['launcher-action:open-101'])
})
