import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { test } from 'node:test'
import { buildTailwindCss } from '../scripts/tailwind.mjs'
import { createUserRaycastRefreshSettings } from '../src/launcher-user-raycast-refresh-settings.ts'
import { isUserRaycastStatus, type UserRaycastRefreshSetting, type UserRaycastSelection, type UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const firstId = 'a'.repeat(64), secondId = 'b'.repeat(64), firstDigest = '1'.repeat(64), secondDigest = '2'.repeat(64)

test('production launcher CSS includes the refresh controls and their layout utilities', async () => {
  const build = readFileSync(resolve('scripts/build.mjs'), 'utf8')
  const source = build.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\])\)/)?.[1]
  assert.ok(source, 'Read the existing production CSS scan without executing the product build')
  const sources = [...source.matchAll(/pattern: '([^']+)'/g)].map(match => ({ base: resolve('.'), negated: false, pattern: match[1]! }))
  const files = new Set<string>()
  const css = await buildTailwindCss(resolve('.'), sources, event => { if (event.kind === 'scanner') for (const file of event.files) files.add(file) })
  assert.ok(files.has(resolve('src/launcher-user-raycast-refresh-settings.ts')), 'The refresh settings module must be scanned by the actual launcher stylesheet')
  assert.match(css, /\.self-start\{align-self:flex-start\}/)
  assert.match(css, /\.h-9\{height:/)
  assert.match(css, /\.pt-4\{padding-top:/)
})

const setting = (command: string, overrides: Partial<UserRaycastRefreshSetting> = {}): UserRaycastRefreshSetting => ({
  command, title: command === 'daily' ? 'Daily Summary' : 'Required Input', interval: 60_000,
  configured: true, enabled: false, requiresManualRun: false, ...overrides,
})
function status(options: { id?: string; digest?: string; enabled?: boolean; settings?: readonly UserRaycastRefreshSetting[]; error?: string; installed?: boolean } = {}): UserRaycastStatus {
  const installed = options.installed ?? true
  if (!installed) {
    const value: UserRaycastStatus = { digest: '', enabled: false, hasPrevious: false, installed: false }
    assert.equal(isUserRaycastStatus(value), true)
    return value
  }
  const id = options.id ?? firstId, digest = options.digest ?? firstDigest, enabled = options.enabled ?? true
  const value: UserRaycastStatus = {
    digest, enabled, hasPrevious: false, installed: true, selectedId: id,
    installations: [{ id, digest, installed: true, enabled, hasPrevious: false,
      extension: { extensionId: 'refresh-fixture', command: 'primary', title: 'Refresh Fixture', digest } }],
    ...(options.settings === undefined ? {} : { backgroundRefresh: [...options.settings] }),
    ...(options.error === undefined ? {} : { backgroundRefreshError: options.error }),
  }
  assert.equal(isUserRaycastStatus(value), true, 'DOM fixture uses an admitted public status projection')
  return value
}
function fixture(t: import('node:test').TestContext) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const changes: Array<{ selection: UserRaycastSelection; command: string; enabled: boolean }> = []
  let reloads = 0
  const controls = createUserRaycastRefreshSettings(document, (selection, command, enabled) => changes.push({ selection, command, enabled }), () => { reloads++ })
  document.body.append(controls.element)
  t.after(() => { controls.dispose(); dom.window.close() })
  const select = (command: string) => document.querySelector<HTMLSelectElement>(`[data-user-raycast-refresh-command="${command}"]`)
  const change = (control: HTMLSelectElement, value: string) => {
    control.value = value
    control.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  }
  return { dom, document, controls, changes, select, change, get reloads() { return reloads } }
}

test('an installation or digest update retires old controls even when a stale control is reinserted', t => {
  const f = fixture(t)
  f.controls.update(status({ id: firstId, digest: firstDigest, settings: [setting('daily')] }), false)
  const stale = f.select('daily')!
  assert.ok(stale)
  f.controls.update(status({ id: secondId, digest: secondDigest, settings: [setting('daily')] }), false)
  const current = f.select('daily')!
  assert.ok(current); assert.notEqual(current, stale)
  assert.equal(stale.isConnected, false)
  f.document.body.append(stale)
  f.change(stale, 'on')
  assert.deepEqual(f.changes, [], 'a stale node cannot submit its captured selection')
  f.change(current, 'off')
  assert.deepEqual(f.changes, [{ selection: { id: secondId, digest: secondDigest }, command: 'daily', enabled: false }])
})

test('reordering saved settings keeps the existing focused control and follows displayed row order', t => {
  const f = fixture(t), daily = setting('daily'), required = setting('required')
  f.controls.update(status({ settings: [daily, required] }), false)
  const dailyControl = f.select('daily')!, requiredControl = f.select('required')!
  requiredControl.focus()
  f.controls.update(status({ settings: [required, daily] }), false)
  assert.deepEqual([...f.document.querySelectorAll<HTMLSelectElement>('select[data-user-raycast-refresh-command]')].map(control => control.dataset.userRaycastRefreshCommand), ['required', 'daily'])
  assert.equal(f.select('daily'), dailyControl)
  assert.equal(f.select('required'), requiredControl)
  assert.equal(f.document.activeElement, requiredControl)
  assert.deepEqual(f.changes, [])
})

test('unavailable On changes are refused while explicit Off remains available and busy changes stay blocked', t => {
  const f = fixture(t), daily = setting('daily'), required = setting('required', { configured: false, requiresManualRun: true })
  f.controls.update(status({ enabled: false, settings: [daily, required] }), false)
  const dailyControl = f.select('daily')!, requiredControl = f.select('required')!
  assert.equal(dailyControl.querySelector<HTMLOptionElement>('option[value="on"]')!.disabled, true)
  assert.equal(requiredControl.querySelector<HTMLOptionElement>('option[value="on"]')!.disabled, true)
  f.change(dailyControl, 'on'); f.change(requiredControl, 'on')
  assert.equal(dailyControl.value, 'off'); assert.equal(requiredControl.value, 'default')
  assert.deepEqual(f.changes, [])
  f.change(dailyControl, 'off'); f.change(requiredControl, 'off')
  assert.deepEqual(f.changes, [
    { selection: { id: firstId, digest: firstDigest }, command: 'daily', enabled: false },
    { selection: { id: firstId, digest: firstDigest }, command: 'required', enabled: false },
  ])

  const busyFixture = fixture(t)
  busyFixture.controls.update(status({ settings: [setting('daily', { configured: false })] }), true)
  const busy = busyFixture.select('daily')!
  assert.equal(busy.disabled, true)
  busyFixture.change(busy, 'on'); busyFixture.change(busy, 'off')
  assert.equal(busy.value, 'default')
  assert.equal(busyFixture.changes.length, 0, 'synthetic changes cannot bypass the busy state')
})

test('empty, uninstalled, and unreadable settings keep their management states distinct', t => {
  const f = fixture(t)
  f.controls.update(status({ settings: [] }), false)
  assert.equal(f.controls.element.hidden, true)
  assert.equal(f.select('daily'), null)

  f.controls.update(status({ error: 'Background refresh details could not be read. Review this installation.' }), false)
  assert.equal(f.controls.element.hidden, false)
  assert.equal(f.controls.element.querySelector('[role="alert"]')!.textContent, 'Background refresh details could not be read. Review this installation.')
  assert.equal(f.select('daily'), null)

  f.controls.update(status({ installed: false }), false)
  assert.equal(f.controls.element.hidden, true)
  assert.equal(f.select('daily'), null)
  assert.deepEqual(f.changes, [])
})

test('disposed controls and reload actions cannot call back, including after a stale control is reinserted', t => {
  const f = fixture(t)
  f.controls.update(status({ settings: [setting('daily')] }), false)
  const stale = f.select('daily')!
  const reload = [...f.controls.element.querySelectorAll('button')].find(button => button.textContent === 'Reload Details')
  assert.ok(reload)
  f.controls.dispose()
  f.document.body.append(stale)
  f.change(stale, 'off')
  reload.click()
  assert.deepEqual(f.changes, [])
  assert.equal(f.reloads, 0)
})
