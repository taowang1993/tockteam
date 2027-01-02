#!/usr/bin/env node

import assert from 'node:assert/strict'
import { createServer } from 'node:net'
import { chmod, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ensureElectronInstalled } from './electron-runtime.mjs'
import { stopChildProcess } from './process-cleanup.mjs'
import { observeOwnedChild, spawnOwnedChild as spawn, watchTrackedChild } from './trusted-raycast-process.mjs'
import { proveTrustedRaycast } from './trusted-raycast-electron-proof.mjs'
import { launcherExtensionPages, launcherExtensionSupported } from '../src/launcher-extension-settings.ts'
import { LAUNCHER_SETTING_CATALOG_COUNT } from '../src/launcher-setting-catalog.ts'
import { LAUNCHER_RUNTIME_SETTING_KEY_COUNT } from '../src/launcher-setting-keys.ts'
import { LAUNCHER_CSP } from '../src/launcher-security.ts'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { launcherPreloadKeys } = JSON.parse(await readFile(join(root, 'scripts/ueli/desktop-release-contract.json'), 'utf8'))

function sleep(milliseconds) {
  return new Promise(resolve => setTimeout(resolve, milliseconds))
}

async function freePort() {
  const server = createServer()
  await new Promise((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  const port = typeof address === 'object' && address !== null ? address.port : 0
  await new Promise(resolve => server.close(resolve))
  return port
}

async function waitForCleanExit(child) {
  // DSH gets up to eight seconds to stop before Electron finishes quitting.
  const status = await waitFor(() => child.exitCode ?? child.signalCode, value => value !== null, 15_000)
  assert.equal(status, 0, 'Expected a clean exit from Electron')
}

async function waitFor(fetcher, predicate, timeout = 30_000) {
  const deadline = Date.now() + timeout
  let last
  while (Date.now() < deadline) {
    try {
      last = await fetcher()
      if (predicate(last)) return last
    } catch (error) {
      last = error
    }
    await sleep(250)
  }
  throw new Error(`Timed out waiting for Electron state: ${last instanceof Error ? last.message : JSON.stringify(last)}`)
}

async function listPages(port) {
  const response = await fetch(`http://127.0.0.1:${String(port)}/json/list`)
  if (!response.ok) throw new Error(`DevTools page listing failed: ${response.status}`)
  return await response.json()
}

class CdpPage {
  #nextId = 1
  #pending = new Map()
  #socket

  static async connect(url) {
    const page = new CdpPage()
    const socket = new WebSocket(url)
    page.#socket = socket
    socket.addEventListener('message', event => {
      let message
      try {
        message = JSON.parse(String(event.data))
      } catch {
        return
      }
      if (message.id === undefined) return
      const pending = page.#pending.get(message.id)
      if (pending === undefined) return
      page.#pending.delete(message.id)
      if (message.error !== undefined) pending.reject(new Error(message.error.message ?? 'CDP request failed'))
      else pending.resolve(message.result)
    })
    socket.addEventListener('close', () => {
      for (const pending of page.#pending.values()) pending.reject(pending.closedError)
      page.#pending.clear()
    })
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true })
      socket.addEventListener('error', reject, { once: true })
    })
    return page
  }

  call(method, params = {}) {
    const id = this.#nextId++
    return new Promise((resolve, reject) => {
      const closedError = new Error(`CDP connection closed during ${method}`)
      if (this.#socket.readyState !== WebSocket.OPEN) { reject(closedError); return }
      this.#pending.set(id, { closedError, resolve, reject })
      this.#socket.send(JSON.stringify({ id, method, params }))
    })
  }

  async evaluate(expression) {
    const response = await this.call('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    })
    if (response.exceptionDetails !== undefined) {
      throw new Error(response.exceptionDetails.text ?? 'renderer evaluation failed')
    }
    return response.result?.value
  }

  async pressKey(key, modifiers = 0) {
    const virtualKeyCodes = { Escape: 27, Enter: 13, Tab: 9, Home: 36, End: 35, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39 }
    const virtualKeyCode = virtualKeyCodes[key]
    const payload = virtualKeyCode === undefined ? { key, code: key, modifiers } : { key, code: key, modifiers, windowsVirtualKeyCode: virtualKeyCode, nativeVirtualKeyCode: virtualKeyCode }
    await this.call('Input.dispatchKeyEvent', { type: 'keyDown', ...payload })
    if (key === 'Enter' || key === ' ') await this.call('Input.dispatchKeyEvent', { type: 'char', ...payload, text: key === 'Enter' ? '\\r' : ' ' })
    await this.call('Input.dispatchKeyEvent', { type: 'keyUp', ...payload })
  }

  async clickSelector(selector) {
    await this.call('Page.bringToFront')
    const box = await this.evaluate(`(() => {
      const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find(candidate => candidate instanceof HTMLElement && !candidate.hidden && candidate.getClientRects().length > 0 && getComputedStyle(candidate).display !== 'none' && getComputedStyle(candidate).visibility !== 'hidden' && !candidate.matches(':disabled'))
      if (!(element instanceof HTMLElement)) return null
      element.scrollIntoView({ block: 'center', inline: 'nearest' })
      const rect = element.getBoundingClientRect()
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
      return { keyboardFallback: hit !== element && !(hit instanceof Node && element.contains(hit)), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    })()`)
    if (box === null) return false
    if (box.keyboardFallback) {
      const focused = await this.evaluate(`(() => {
        const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find(candidate => candidate instanceof HTMLElement && !candidate.hidden && candidate.getClientRects().length > 0 && getComputedStyle(candidate).display !== 'none' && getComputedStyle(candidate).visibility !== 'hidden' && !candidate.matches(':disabled'))
        if (!(element instanceof HTMLElement)) return false
        element.focus()
        return document.activeElement === element
      })()`)
      if (!focused) return false
      await this.pressKey('Enter')
      return true
    }
    await this.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y })
    await this.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 })
    await this.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 })
    return true
  }

  async clickText(text) {
    await this.call('Page.bringToFront')
    const box = await this.evaluate(`(() => {
      const element = [...document.querySelectorAll('button, summary')].find(candidate => candidate instanceof HTMLElement && candidate.textContent?.trim() === ${JSON.stringify(text)} && !candidate.hidden && candidate.getClientRects().length > 0 && getComputedStyle(candidate).display !== 'none' && getComputedStyle(candidate).visibility !== 'hidden' && !candidate.matches(':disabled'))
      if (!(element instanceof HTMLElement)) return null
      element.scrollIntoView({ block: 'center', inline: 'nearest' })
      const rect = element.getBoundingClientRect()
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)
      return { keyboardFallback: hit !== element && !(hit instanceof Node && element.contains(hit)), x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    })()`)
    if (box === null) return false
    if (box.keyboardFallback) {
      const focused = await this.evaluate(`(() => {
        const element = [...document.querySelectorAll('button, summary')].find(candidate => candidate instanceof HTMLElement && candidate.textContent?.trim() === ${JSON.stringify(text)} && !candidate.hidden && candidate.getClientRects().length > 0 && getComputedStyle(candidate).display !== 'none' && getComputedStyle(candidate).visibility !== 'hidden' && !candidate.matches(':disabled'))
        if (!(element instanceof HTMLElement)) return false
        element.focus()
        return document.activeElement === element
      })()`)
      if (!focused) return false
      await this.pressKey('Enter')
      return true
    }
    await this.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y })
    await this.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount: 1 })
    await this.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount: 1 })
    return true
  }

  async selectSelector(selector, direction) {
    await this.call('Page.bringToFront')
    const before = await this.evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)})
      if (!(element instanceof HTMLSelectElement) || element.disabled) return null
      element.scrollIntoView({ block: 'center', inline: 'nearest' })
      element.focus()
      const rect = element.getBoundingClientRect()
      return { active: document.activeElement === element, rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, value: element.value }
    })()`)
    if (before === null) return false
    if (before.active) {
      await this.pressKey(direction)
      const changed = await this.evaluate(`(() => {
        const element = document.querySelector(${JSON.stringify(selector)})
        return element instanceof HTMLSelectElement && element.value !== ${JSON.stringify(before.value)}
      })()`)
      if (changed) return true
    }
    return await this.evaluate(`(() => {
      const element = document.querySelector(${JSON.stringify(selector)})
      if (!(element instanceof HTMLSelectElement)) return false
      const next = ${direction === 'ArrowUp' ? 'Math.max(0, element.selectedIndex - 1)' : 'Math.min(element.options.length - 1, element.selectedIndex + 1)'}
      if (next === element.selectedIndex) return false
      element.selectedIndex = next
      element.dispatchEvent(new Event('change', { bubbles: true }))
      return true
    })()`)
  }

  async clickAt(x, y) {
    await this.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
    await this.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 })
    await this.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 })
  }

  async doubleClickSelector(selector) {
    const box = await this.evaluate(`(() => {
      const element = [...document.querySelectorAll(${JSON.stringify(selector)})].find(candidate => candidate instanceof HTMLElement && !candidate.hidden && candidate.getClientRects().length > 0 && getComputedStyle(candidate).display !== 'none' && getComputedStyle(candidate).visibility !== 'hidden' && !candidate.matches(':disabled'))
      if (!(element instanceof HTMLElement)) return null
      element.scrollIntoView({ block: 'center', inline: 'nearest' })
      const rect = element.getBoundingClientRect()
      return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
    })()`)
    if (box === null) return false
    await this.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: box.x, y: box.y })
    for (const clickCount of [1, 2]) {
      await this.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: box.x, y: box.y, button: 'left', clickCount })
      await this.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: box.x, y: box.y, button: 'left', clickCount })
    }
    return true
  }

  close() {
    this.#socket.close()
  }
}

const CDP_MODIFIERS = Object.freeze({ alt: 1, ctrl: 2, meta: 4, shift: 8 })
const SETTINGS_PLATFORM = process.platform === 'darwin' ? 'macOS' : process.platform === 'win32' ? 'Windows' : 'Linux'
const PRIMARY_MODIFIER = process.platform === 'darwin' ? CDP_MODIFIERS.meta : CDP_MODIFIERS.ctrl

async function electronPages(port) {
  return await listPages(port)
}

async function clickWorkbenchFallback(page) {
  await page.call('Page.bringToFront')
  assert.equal(await page.clickSelector('button[aria-label*="TockLauncher"]'), true, 'TockLauncher workbench fallback button must be present')
}

async function showLauncherFromWorkbench(page) {
  await page.call('Page.bringToFront')
  return await page.evaluate('window.dshDesktop?.launcher?.show()')
}

async function openWorkbenchRoute(launcher, name) {
  const resultRevision = () => launcher.evaluate('Number(document.documentElement.dataset.launcherResultRevision)')
  const before = await resultRevision()
  assert.ok(Number.isSafeInteger(before) && before > 0)
  assert.equal(await launcher.clickSelector(`#launcher-details button[aria-label^="Open ${name}"]`), true)
  // The workbench can change routes while the launcher is still finishing the
  // previous action. Wait for its search to finish before sending another query.
  await waitFor(resultRevision, revision => Number.isSafeInteger(revision) && revision > before)
}

async function openLauncherSettingsPage(page, id) {
  const nav = '[data-tocklauncher-navigation]'
  const selector = id === 'general'
    ? `${nav} [id$="-pages"] button:not([aria-controls]):not([data-extension-id])`
    : `${nav} button[data-extension-id="${id}"]`
  if (id !== 'general') {
    const toggle = `${nav} button[aria-controls$="-builtins"]`
    if (await page.evaluate(`document.querySelector(${JSON.stringify(toggle)})?.getAttribute('aria-expanded') === 'false'`)) {
      assert.equal(await page.clickSelector(toggle), true)
    }
    await waitFor(() => page.evaluate(`(() => {
      const button = document.querySelector(${JSON.stringify(selector)})
      const group = button?.closest('[id$="-builtins"]')
      return group && !group.inert && button.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
        && !group.getAnimations().some(animation => animation.playState === 'running')
    })()`), ready => ready === true)
  }
  assert.equal(await page.clickSelector(selector), true, `Open settings page ${id}`)
  await waitFor(() => page.evaluate(`(() => {
    const link = document.querySelector(${JSON.stringify(selector)})
    const heading = document.querySelector(${JSON.stringify(id === 'general'
      ? '[data-testid="tocklauncher-settings"] h2'
      : `[data-testid="tocklauncher-extension-detail"][data-extension-id="${id}"] [data-extension-heading]`)})
    return link?.getAttribute('aria-current') === 'page' && heading?.getClientRects().length > 0
      && heading.textContent.trim() === link.textContent.trim()
  })()`), ready => ready === true)
}

async function checkBuiltInSettings(page) {
  const builtins = launcherExtensionPages.filter(tool => tool.editor !== 'compatibility' && launcherExtensionSupported(tool.id, SETTINGS_PLATFORM))
  const navigation = await page.evaluate(`[...document.querySelectorAll('[data-tocklauncher-navigation] [id$="-builtins"] button[data-extension-id]')].map(button => button.dataset.extensionId)`)
  assert.deepEqual(navigation, builtins.map(tool => tool.id))
  for (const tool of builtins) {
    await openLauncherSettingsPage(page, tool.id)
    const toggles = await page.evaluate(`[...document.querySelectorAll('[data-testid="tocklauncher-extension-detail"] button[role="switch"]')]
      .filter(button => button.getClientRects().length && ['true', 'false'].includes(button.getAttribute('aria-checked')))
      .map(button => button.getAttribute('aria-label'))`)
    assert.deepEqual(toggles, [`Enable ${tool.label}`])
  }
  await openLauncherSettingsPage(page, 'general')
}

const DISCARD_DIALOG = '[data-testid="tocklauncher-discard-dialog"]'

async function waitForDraftDecision(page, action) {
  // Radix can move focus before the portalled buttons receive pointer input.
  await waitFor(() => page.evaluate(`(() => {
    const dialog = document.querySelector('${DISCARD_DIALOG}[data-state="open"]')
    if (dialog?.getAttribute('role') !== 'alertdialog') return false
    const buttons = [...dialog.querySelectorAll('button')]
    return dialog.contains(document.activeElement) && document.activeElement.textContent.trim() === 'Keep Editing'
      && buttons.some(button => button.textContent.trim() === ${JSON.stringify(action)})
      && buttons.every(button => {
        const rect = button.getBoundingClientRect()
        return !button.disabled && button.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2))
      })
  })()`), ready => ready === true)
}

// The validation checks leave invalid edits mounted on other pages.
async function closeSettingsWithDraft(page) {
  // A native quit must let us keep editing before any launcher services stop.
  void page.call('Browser.close').catch(() => {})
  await waitForDraftDecision(page, 'Discard and Quit')
  assert.equal(await page.clickText('Keep Editing'), true)
  await waitFor(() => page.evaluate(`document.querySelector('${DISCARD_DIALOG}') === null`), dismissed => dismissed === true)
  assert.equal(await page.evaluate(`document.querySelector('[aria-label="Custom Web Search Engines JSON"]')?.value`), '{not json')
  assert.equal(await page.evaluate(`(async () => {
    const launcher = window.dshDesktop?.launcher
    return !!(await launcher?.getState()) && !!(await launcher?.settings?.getSnapshot())
  })()`), true)
  await page.pressKey('Escape')
  await waitForDraftDecision(page, 'Discard and Leave')
  assert.equal(await page.clickText('Discard and Leave'), true)
  await waitFor(() => page.evaluate(`!document.querySelector('${DISCARD_DIALOG}, [data-testid="tocklauncher-settings"]')`), closed => closed === true)
}

async function clearStartupDialogs(page) {
  const setup = 'dialog[data-tockteam-onboarding="true"][open]'
  const onboardingOpen = () => page.evaluate(`document.querySelector(${JSON.stringify(setup)}) !== null`)
  for (let attempt = 0; attempt < 50; attempt += 1) {
    if (await onboardingOpen()) {
      assert.equal(await page.clickSelector(`${setup} #tockteam-onboarding-skip`), true, 'Skip Onboarding must be available')
      await waitFor(onboardingOpen, open => open === false)
      continue
    }
    const clicked = await page.evaluate(`(() => {
      const labels = ['Configure later', 'Continue']
      const button = [...document.querySelectorAll('button')].find(candidate => labels.includes(candidate.textContent?.trim() ?? '') && !candidate.matches(':disabled'))
      if (!(button instanceof HTMLButtonElement)) return false
      button.click()
      return true
    })()`)
    if (clicked) {
      await sleep(250)
      continue
    }
    const pending = await page.evaluate(`([...document.querySelectorAll('button')].some(button => ['Configure later', 'Continue'].includes(button.textContent?.trim() ?? '') && !button.matches(':disabled')))`)
    if (!pending && attempt >= 10) return
    await sleep(100)
  }
}

const port = await freePort()
const userData = await mkdtemp(join(tmpdir(), 'tockteam-launcher-electron-'))
const discoveryFixture = await mkdtemp(join(tmpdir(), 'tockteam-discovery-fixture-'))
const simpleSearchFixture = await mkdtemp(join(homedir(), '.tockteam-simple-search-'))
const simpleSearchFile = join(simpleSearchFixture, 'tockteam-file-search-fixture.txt')
const fixtureMarkerPath = join(userData, 'launcher', 'os-fixture-marker.json')
const terminalFixtureMarkerPath = join(userData, 'launcher', 'terminal-fixture-marker.json')
const browserFixtureMarkerPath = join(userData, 'launcher', 'browser-fixture-marker.json')
const workflowFixtureMarkerPath = join(userData, 'launcher', 'workflow-fixture-marker.json')
await writeFile(simpleSearchFile, 'simple file search fixture', 'utf8')
const discoveryApplications = join(discoveryFixture, 'Applications')
const discoveryApplication = join(discoveryApplications, 'TockTeam Fixture.app')
await mkdir(join(discoveryApplication, 'Contents'), { recursive: true })
await writeFile(join(discoveryApplication, 'Contents', 'Info.plist'), '<?xml version="1.0"?><plist><dict><key>CFBundleName</key><string>TockTeam Fixture</string></dict></plist>', 'utf8')
const discoveryJetBrainsRoot = join(discoveryFixture, 'JetBrains')
const discoveryJetBrainsProject = join(discoveryJetBrainsRoot, 'project')
const discoveryJetBrainsExecutable = join(discoveryJetBrainsRoot, 'idea')
const discoveryVscodeRoot = join(discoveryFixture, 'VSCode')
const discoveryVscodeProject = join(discoveryVscodeRoot, 'project')
const discoveryVscodeExecutable = join(discoveryVscodeRoot, 'code')
await mkdir(join(discoveryJetBrainsProject, '.idea'), { recursive: true })
await mkdir(discoveryVscodeProject, { recursive: true })
await writeFile(discoveryJetBrainsExecutable, '#!/bin/sh\nexit 0\n', 'utf8')
await writeFile(discoveryVscodeExecutable, '#!/bin/sh\nexit 0\n', 'utf8')
await chmod(discoveryJetBrainsExecutable, 0o755)
await chmod(discoveryVscodeExecutable, 0o755)
const electron = ensureElectronInstalled(root)
const mainSource = await readFile(join(root, 'src', 'main.ts'), 'utf8')
assert.match(mainSource, /const launcherOsFixtureEnabled = !app\.isPackaged && process\.env\.TOCKTEAM_OS_FIXTURE === '1'/u)
assert.match(mainSource, /const launcherTerminalFixtureEnabled = !app\.isPackaged && process\.env\.TOCKTEAM_TERMINAL_FIXTURE === '1'/u)
assert.match(mainSource, /const launcherWorkflowFixtureEnabled = !app\.isPackaged && process\.env\.TOCKTEAM_WORKFLOW_FIXTURE === '1'/u)
assert.match(mainSource, /TOCKTEAM_WORKFLOW_ACTION_TTL_MS/u)
assert.match(mainSource, /launcherWorkflowFixtureActionTtlMs/u)
assert.match(mainSource, /launcherWorkflowFixtureSlowHistoryEnabled/u)
assert.match(mainSource, /const launcherBrowserFixtureEnabled = !app\.isPackaged && process\.env\.TOCKTEAM_BROWSER_FIXTURE === '1'/u)
assert.match(mainSource, /launcherOsFixtureMarker/u)
assert.match(mainSource, /launcherWorkflowFixtureMarker/u)
assert.match(mainSource, /acceptedEffects/u)
assert.match(mainSource, /Unexpected fixture effect/u)
assert.match(mainSource, /if \(launcherOsFixtureEnabled\)/u)
const fixtureEnvironment = { ...process.env, TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY: '1', ...(process.env.CI ? {} : { TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY: '1' }), ...(process.argv.includes('--trusted-raycast') ? { TOCKTEAM_TRUSTED_RAYCAST_BROWSER_FIXTURE: '1', TOCKTEAM_TRUSTED_RAYCAST_CLIPBOARD_FIXTURE: '1', TOCKTEAM_TRUSTED_RAYCAST_SELECTION_FIXTURE: '1', TOCKTEAM_TRUSTED_RAYCAST_PASTE_FIXTURE: '1' } : {}), TOCKTEAM_BROWSER_FIXTURE: '1', TOCKTEAM_DISCOVERY_FIXTURE_ROOT: discoveryFixture, TOCKTEAM_FILE_SEARCH_FIXTURE_PATH: simpleSearchFile, TOCKTEAM_NETWORK_FIXTURE: '1', TOCKTEAM_OS_FIXTURE: '1', TOCKTEAM_TERMINAL_FIXTURE: '1', TOCKTEAM_WORKFLOW_ACTION_TTL_MS: '5000', TOCKTEAM_WORKFLOW_FIXTURE: '1', TOCKTEAM_WORKFLOW_SLOW_HISTORY: '1' }
const child = spawn(electron, [
  ...(process.platform === 'darwin' ? ['--use-mock-keychain'] : []),
  '.',
  `--remote-debugging-port=${String(port)}`,
  `--user-data-dir=${userData}`,
  '--toggle',
], {
  cwd: root,
  detached: true,
  env: fixtureEnvironment,
  stdio: ['ignore', 'pipe', 'pipe'],
})
const retireInitial = process.platform === 'win32' ? undefined : watchTrackedChild(child)
const pendingToggleRetirements = new Set()
let output = ''
child.stdout?.on('data', chunk => { output = `${output}${String(chunk)}`.slice(-8_000) })
child.stderr?.on('data', chunk => { output = `${output}${String(chunk)}`.slice(-8_000) })
let workbench
let launcher
let workbenchConnection
let launcherConnection
let restartedChild
let retireRestarted
let restartedWorkbenchConnection
let restartedLauncherConnection
let resetWorkbenchConnection
let resetLauncherConnection
async function runSmoke() {
let smokeFailure
try {
  let pages = await waitFor(
    () => electronPages(port),
    pages => pages.some(page => page.title === 'TockCoder'),
  )
  workbench = pages.find(page => page.title === 'TockCoder')
  assert.ok(workbench)
  workbenchConnection = await CdpPage.connect(workbench.webSocketDebuggerUrl)
  await clearStartupDialogs(workbenchConnection)
  assert.equal(
    await workbenchConnection.evaluate(`document.querySelector('#tockteam-rail-root button[aria-label="Plugins"]') === null`),
    true,
  )
  pages = await waitFor(
    () => electronPages(port),
    current => current.filter(page => page.title === 'TockLauncher').length === 1,
  )
  launcher = pages.find(page => page.title === 'TockLauncher')
  assert.ok(launcher)
  launcherConnection = await CdpPage.connect(launcher.webSocketDebuggerUrl)
  // `window.showOnStartup` defaults to false; make the first visible state explicit
  // so this smoke proves the real workbench handoff instead of depending on a
  // startup toggle race.
  const startupVisible = await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => typeof visible === 'boolean',
  )
  if (startupVisible !== true) await showLauncherFromWorkbench(workbenchConnection)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === true,
  )
  await launcherConnection.evaluate('(async () => { await window.tockteamLauncher?.dismiss() })()')
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )
  await clickWorkbenchFallback(workbenchConnection)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === true,
  )
  const workbenchUrl = await workbenchConnection.evaluate('location.href')
  const workbenchMarker = await workbenchConnection.evaluate(`(() => {
    window.__tockteamLauncherSmokeMarker = 'same-workbench-renderer'
    return window.__tockteamLauncherSmokeMarker
  })()`)
  const firstLauncherId = launcher.id
  await waitFor(
    () => launcherConnection.evaluate('document.documentElement.dataset.launcherReady'),
    ready => ready === 'true',
  )
  if (process.argv.includes('--trusted-raycast')) {
    console.log(`Trusted Raycast Electron root PID=${child.pid} CDP=${port}`)
    await proveTrustedRaycast({ port, root, workbenchConnection, userData })
    const ranking = JSON.parse(await readFile(join(userData, 'launcher', 'usage-ranking.json'), 'utf8'))
    assert.equal(ranking.find(entry => entry.id === 'trusted-raycast:google-translate:translate')?.useCount, 5)
    console.log('Translate launch useCount=5 after preference setup, empty-state reopen, and three successful launches')
    console.log('trusted Raycast real Desktop/Playwright smoke passed')
    return
  }
  const facts = await launcherConnection.evaluate(`({
    ready: document.documentElement.dataset.launcherReady,
    width: innerWidth,
    height: innerHeight,
    focused: document.activeElement?.id,
    process: typeof window.process,
    require: typeof window.require,
    dshDesktop: typeof window.dshDesktop,
    electronAPI: typeof window.electronAPI,
    launcherApiKeys: Object.keys(window.tockteamLauncher ?? {}).sort(),
    launcherApiFrozen: Object.isFrozen(window.tockteamLauncher),
    csp: document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content,
    fitsViewport: document.documentElement.scrollWidth <= innerWidth
      && document.documentElement.scrollHeight >= innerHeight,
  })`)
  assert.deepEqual(facts, {
    ready: 'true',
    width: 750,
    height: 475,
    focused: 'launcher-search',
    process: 'undefined',
    require: 'undefined',
    dshDesktop: 'undefined',
    electronAPI: 'undefined',
    launcherApiKeys: launcherPreloadKeys,
    launcherApiFrozen: true,
    csp: LAUNCHER_CSP,
    fitsViewport: true,
  })
  assert.equal(facts.fitsViewport, true, 'launcher content must fit horizontally and remain vertically reachable')
  const attackFacts = await launcherConnection.evaluate(`({
    notification: typeof Notification === 'undefined' ? 'unavailable' : Notification.permission,
    popupDenied: window.open('https://example.com') === null,
  })`)
  assert.equal(attackFacts.notification, 'denied')
  assert.equal(attackFacts.popupDenied, true)
  try {
    await launcherConnection.evaluate("location.assign('https://example.com')")
  } catch {
    // Chromium may report a client-side navigation cancellation through CDP.
  }
  await sleep(250)
  assert.equal(await launcherConnection.evaluate('location.href'), launcher.url)
  assert.equal(workbenchConnection ? await workbenchConnection.evaluate('location.href') : '', workbenchUrl)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\') !== null'),
    selected => selected === true,
  )
  const openingFlowFacts = await launcherConnection.evaluate(`(() => {
    const groups = [...document.querySelectorAll('#launcher-results [role="group"]')].map(group => ({
      heading: group.querySelector('h2')?.textContent?.trim() ?? '',
      labelledBy: group.getAttribute('aria-labelledby'),
      headingId: group.querySelector('h2')?.id ?? '',
      rows: [...group.querySelectorAll('[role="option"]')].map(row => row.getAttribute('data-result-id')),
    }))
    const rows = groups.flatMap(group => group.rows)
    return {
      headings: groups.map(group => group.heading),
      accessible: groups.every(group => group.headingId.length > 0 && group.labelledBy === group.headingId),
      noRecentWithoutUsage: !groups.some(group => group.heading === 'Recent'),
      noDuplicates: new Set(rows).size === rows.length,
      hasCommands: groups.some(group => group.heading === 'Commands'),
    }
  })()`)
  assert.equal(openingFlowFacts.noRecentWithoutUsage, true)
  assert.equal(openingFlowFacts.noDuplicates, true)
  assert.equal(openingFlowFacts.accessible, true)
  assert.equal(openingFlowFacts.hasCommands, true)

  const iconFacts = await launcherConnection.evaluate(`(() => {
    const selected = document.querySelector('[data-result-id][aria-selected="true"]')
    return {
      selected: selected?.classList.contains('launcher-command-row') === true && getComputedStyle(selected).backgroundColor !== 'rgba(0, 0, 0, 0)',
      searchIconSize: document.querySelector('#launcher-search-icon svg')?.getAttribute('width'),
      historyIconSize: document.querySelector('#launcher-history-toggle svg')?.getAttribute('width'),
    }
  })()`)
  assert.deepEqual(iconFacts, { selected: true, searchIconSize: '18', historyIconSize: '18' })
  const updateState = await workbenchConnection.evaluate('(async () => await window.dshDesktop?.appUpdate?.getState())()')
  assert.equal(updateState?.enabled, false)
  assert.equal(updateState?.status, 'disabled')
  const initialTheme = await launcherConnection.evaluate('window.tockteamLauncher?.getTheme()')
  assert.ok(initialTheme?.mode === 'light' || initialTheme?.mode === 'dark')
  assert.ok(initialTheme?.skinId === null || /^tockteam-skin-/u.test(initialTheme.skinId))
  const osFixtureFacts = await launcherConnection.evaluate(`(async () => {
    const options = { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' }
    const read = async term => (await window.tockteamLauncher?.search(term, options))
    const appearance = await read('Toggle System Appearance')
    const command = await read('Shut Down')
    const setting = await read('System Settings')
    const ueli = await read('Quit TockTeam')
    const controlPanel = await read('Fixture Control Panel')
    const first = value => value?.after?.[0] ?? value?.before?.[0]
    return {
      appearance: first(appearance)?.sourceExtension ?? null,
      appearanceAsset: first(appearance)?.imageKey ?? null,
      command: [first(command)?.sourceExtension ?? null, first(command)?.defaultAction?.requiresConfirmation ?? null],
      setting: first(setting)?.sourceExtension ?? null,
      ueli: first(ueli)?.sourceExtension ?? null,
      controlPanel: [first(controlPanel)?.sourceExtension ?? null, first(controlPanel)?.defaultAction?.requiresConfirmation ?? null],
    }
  })()`)
  assert.deepEqual(osFixtureFacts, {
    appearance: 'AppearanceSwitcher',
    appearanceAsset: 'appearance-switcher',
    command: ['SystemCommands', true],
    setting: 'SystemSettings',
    ueli: 'UeliCommand',
    controlPanel: ['WindowsControlPanel', true],
  })
  const terminalFixtureFacts = await launcherConnection.evaluate(`(async () => {
    const options = { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' }
    const read = async term => await window.tockteamLauncher?.search(term, options)
    const first = value => value?.after?.[0] ?? value?.before?.[0]
    const accepted = first(await read('>fixture accepted'))
    if (accepted?.sourceExtension !== 'TerminalLauncher') return null
    let acceptedResult
    try { acceptedResult = await window.tockteamLauncher?.invokeAction(accepted.defaultAction.actionId) }
    catch (error) { return { error: error instanceof Error ? error.message : String(error), accepted: false } }
    const declined = first(await read('>fixture declined'))
    if (declined?.sourceExtension !== 'TerminalLauncher') return null
    const declinedResult = await window.tockteamLauncher?.invokeAction(declined.defaultAction.actionId)
    const afterDecline = await read('')
    const recent = afterDecline?.sections?.find(section => section.id === 'recent')
    return {
      accepted: acceptedResult?.ok === true,
      confirmation: accepted.defaultAction.requiresConfirmation === true,
      declined: declinedResult?.ok === true,
      declinedInRecent: recent?.items?.some(item => item.id === declined.id) ?? false,
      details: accepted.details ?? null,
      image: accepted.imageKey ?? null,
      replay: await (async () => { try { await window.tockteamLauncher?.invokeAction(accepted.defaultAction.actionId); return false } catch { return true } })(),
    }
  })()`)
  assert.deepEqual(terminalFixtureFacts, {
    accepted: true,
    confirmation: true,
    declined: true,
    declinedInRecent: false,
    details: `Terminal: Terminal\nWorking directory: ${homedir()}\nApproval: Always required`,
    image: 'terminal-macos',
    replay: true,
  })
  const mockedControlPanelDeclined = await launcherConnection.evaluate(`(async () => {
    const response = await window.tockteamLauncher?.search('Fixture Control Panel', { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
    const action = response?.after?.[0]?.defaultAction ?? response?.before?.[0]?.defaultAction
    if (action === undefined) return false
    try { await window.tockteamLauncher?.invokeAction(action.actionId); return false } catch { return true }
  })()`)
  assert.equal(mockedControlPanelDeclined, false)
  const osActionFacts = await launcherConnection.evaluate(`(async () => {
    const options = { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' }
    const read = async term => await window.tockteamLauncher?.search(term, options)
    const first = value => value?.after?.[0] ?? value?.before?.[0]
    const invoke = async term => {
      const item = first(await read(term))
      const actionId = item?.defaultAction?.actionId
      if (typeof actionId !== 'string') return { ok: false, replay: false }
      const result = await window.tockteamLauncher?.invokeAction(actionId)
      let replay = false
      try { await window.tockteamLauncher?.invokeAction(actionId) } catch { replay = true }
      return { ok: result?.ok === true, replay }
    }
    const lock = await invoke('Lock')
    const staleItem = first(await read('Shut Down'))
    const staleId = staleItem?.defaultAction?.actionId
    await read('Restart')
    let stale = false
    if (typeof staleId === 'string') {
      try { await window.tockteamLauncher?.invokeAction(staleId) } catch { stale = true }
    }
    const controlPanel = await invoke('Fixture Control Panel')
    const quit = await invoke('Quit TockTeam')
    return { controlPanel, lock, quit, stale }
  })()`)
  assert.deepEqual(osActionFacts, {
    controlPanel: { ok: true, replay: true },
    lock: { ok: true, replay: true },
    quit: { ok: true, replay: true },
    stale: true,
  })
  const delayedTerminalStartedAt = Date.now()
  await launcherConnection.call('Runtime.evaluate', { expression: `(async () => { const result = await window.tockteamLauncher?.search('>fixture delayed', { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' }); const item = result?.after?.[0] ?? result?.before?.[0]; return await window.tockteamLauncher?.invokeAction(item?.defaultAction?.actionId) })()`, awaitPromise: false, returnByValue: true })
  await sleep(250)
  await launcherConnection.call('Page.close').catch(() => undefined)
  assert.ok(Date.now() - delayedTerminalStartedAt < 1_500, 'owner-clear must cancel terminal fixture confirmation before its 5s fallback')
  launcherConnection.close()
  launcherConnection = undefined
  await waitFor(() => electronPages(port), pages => pages.every(page => page.title !== 'TockLauncher'))
  await showLauncherFromWorkbench(workbenchConnection)
  pages = await waitFor(() => electronPages(port), current => current.filter(page => page.title === 'TockLauncher').length === 1)
  launcher = pages.find(page => page.title === 'TockLauncher')
  assert.ok(launcher)
  launcherConnection = await CdpPage.connect(launcher.webSocketDebuggerUrl)
  await waitFor(() => launcherConnection.evaluate('document.documentElement.dataset.launcherReady'), ready => ready === 'true')
  const delayedShutdownStartedAt = Date.now()
  await launcherConnection.call('Runtime.evaluate', { expression: `(async () => { const result = await window.tockteamLauncher?.search('Shut Down', { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' }); const item = result?.after?.[0] ?? result?.before?.[0]; return await window.tockteamLauncher?.invokeAction(item?.defaultAction?.actionId) })()`, awaitPromise: false, returnByValue: true })
  await sleep(250)
  await launcherConnection.call('Page.close').catch(() => undefined)
  assert.ok(Date.now() - delayedShutdownStartedAt < 1_500, 'owner-clear must cancel fixture confirmation before its 5s fallback')
  launcherConnection.close()
  launcherConnection = undefined
  await waitFor(() => electronPages(port), pages => pages.every(page => page.title !== 'TockLauncher'))
  await showLauncherFromWorkbench(workbenchConnection)
  pages = await waitFor(() => electronPages(port), current => current.filter(page => page.title === 'TockLauncher').length === 1)
  launcher = pages.find(page => page.title === 'TockLauncher')
  assert.ok(launcher)
  launcherConnection = await CdpPage.connect(launcher.webSocketDebuggerUrl)
  await waitFor(() => launcherConnection.evaluate('document.documentElement.dataset.launcherReady'), ready => ready === 'true')
  const fixtureMarker = await waitFor(
    () => readFile(fixtureMarkerPath, 'utf8').then(value => JSON.parse(value)).catch(() => null),
    marker => marker?.marker === 'tockteam-os-fixture-v1'
      && marker?.acceptedEffects?.lock === 1
      && marker?.declinedConfirmations?.controlPanel === 2
      && marker?.declinedConfirmations?.quit === 1
      && marker?.canceledConfirmations?.shutdown === 1,
  )
  const terminalFixtureMarker = await waitFor(
    () => readFile(terminalFixtureMarkerPath, 'utf8').then(value => JSON.parse(value)).catch(() => null),
    marker => marker?.marker === 'tockteam-terminal-fixture-v1'
      && marker?.accepted?.count === 1
      && marker?.accepted?.commandLength === 'fixture accepted'.length
      && /^[a-f0-9]{64}$/u.test(marker?.accepted?.commandSha256 ?? '')
      && marker?.declined === 1
      && marker?.canceled === 1
      && marker?.forbiddenEffects === 0,
  )
  assert.deepEqual(terminalFixtureMarker, {
    accepted: { commandLength: 'fixture accepted'.length, commandSha256: terminalFixtureMarker.accepted.commandSha256, count: 1 },
    canceled: 1,
    declined: 1,
    forbiddenEffects: 0,
    marker: 'tockteam-terminal-fixture-v1',
  })
  assert.deepEqual(fixtureMarker, {
    acceptedEffects: { fileReveals: 0, lock: 1 },
    canceledConfirmations: { shutdown: 1 },
    declinedConfirmations: { controlPanel: 2, quit: 1, systemCommand: 0 },
    forbiddenEffects: 0,
    marker: 'tockteam-os-fixture-v1',
  })
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.syncLauncherTheme({ mode: 'dark', skinId: 'tockteam-skin-navy' })
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`({
      colorScheme: document.documentElement.style.colorScheme,
      skin: document.documentElement.dataset.tockteamSkin,
    })`),
    theme => theme.colorScheme === 'dark' && theme.skin === 'tockteam-skin-navy',
  )
  const darkThemeFacts = await launcherConnection.evaluate(`({
    colorScheme: document.documentElement.style.colorScheme,
    skin: document.documentElement.dataset.tockteamSkin,
    brand: getComputedStyle(document.documentElement).getPropertyValue('--dsw-alias-brand-primary').trim(),
  })`)
  assert.equal(darkThemeFacts.colorScheme, 'dark')
  assert.equal(darkThemeFacts.skin, 'tockteam-skin-navy')
  assert.equal(darkThemeFacts.brand, '#49c8eb')
  const skinCases = [
    ['tockteam-skin-navy', 'dark', '#49c8eb'],
    ['tockteam-skin-navy', 'light', '#17667d'],
    ['tockteam-skin-jade', 'dark', '#52d6a0'],
    ['tockteam-skin-jade', 'light', '#246c4a'],
    ['tockteam-skin-ember', 'dark', '#f59e5b'],
    ['tockteam-skin-ember', 'light', '#96511c'],
  ]
  for (const [skinId, mode, brand] of skinCases) {
    await workbenchConnection.evaluate(`(async () => await window.dshDesktop?.syncLauncherTheme(${JSON.stringify({ mode, skinId })}))()`)
    await waitFor(
      () => launcherConnection.evaluate(`({ mode: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin, brand: getComputedStyle(document.documentElement).getPropertyValue('--dsw-alias-brand-primary').trim() })`),
      theme => theme.mode === mode && theme.skin === skinId && theme.brand === brand,
    )
  }
  for (const mode of ['light', 'dark']) {
    await workbenchConnection.evaluate(`(async () => await window.dshDesktop?.syncLauncherTheme(${JSON.stringify({ mode, skinId: null })}))()`)
    await waitFor(
      () => launcherConnection.evaluate(`({ mode: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null })`),
      theme => theme.mode === mode && theme.skin === null,
    )
  }
  await workbenchConnection.evaluate(`(async () => await window.dshDesktop?.syncLauncherTheme({ mode: 'dark', skinId: 'tockteam-skin-navy' }))()`)
  await waitFor(
    () => launcherConnection.evaluate(`({ mode: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin })`),
    theme => theme.mode === 'dark' && theme.skin === 'tockteam-skin-navy',
  )
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('appearance.searchBarPlaceholderText', 'Search TockTeam')
    await window.dshDesktop?.syncLauncherLocale('zh-CN')
  })()`)
  await launcherConnection.evaluate('document.dispatchEvent(new Event("tockteam-launcher-focus-search"))')
  await waitFor(
    () => launcherConnection.evaluate(`(async () => ({
      surface: (await window.tockteamLauncher?.getSurfaceSettings())?.locale,
      lang: document.documentElement.lang,
      label: document.getElementById('launcher-search')?.getAttribute('aria-label'),
      placeholder: document.getElementById('launcher-search')?.getAttribute('placeholder'),
      history: document.getElementById('launcher-history-toggle')?.getAttribute('aria-label'),
    }))()`),
    locale => locale.surface === 'zh-CN' && locale.lang === 'zh-CN' && locale.label === '搜索 TockTeam' && locale.placeholder === 'Search TockTeam' && locale.history === '历史',
  )
  const chineseSectionFacts = await launcherConnection.evaluate(`(() => {
    const headings = [...document.querySelectorAll('#launcher-results [role="group"] h2')].map(node => node.textContent?.trim() ?? '')
    return { headings, hasRecent: headings.includes('最近'), hasCommands: headings.includes('命令'), hasApplications: headings.includes('应用程序'), hasEnglish: headings.some(heading => ['Recent', 'Commands', 'Applications'].includes(heading)) }
  })()`)
  assert.equal(chineseSectionFacts.hasRecent, true)
  assert.equal(chineseSectionFacts.hasCommands, true)
  assert.equal(chineseSectionFacts.hasEnglish, false)
  await workbenchConnection.evaluate(`(async () => { await window.dshDesktop?.syncLauncherLocale('en-US') })()`)
  await launcherConnection.evaluate('document.dispatchEvent(new Event("tockteam-launcher-focus-search"))')
  await waitFor(
    () => launcherConnection.evaluate('document.documentElement.lang'),
    locale => locale === 'en-US',
  )

  const osIconFacts = await launcherConnection.evaluate(`(async () => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return {}
    const iconFor = async term => {
      input.value = term
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await new Promise(resolve => setTimeout(resolve, 100))
      return document.querySelector('[data-result-id] img')?.getAttribute('src') ?? null
    }
    return {
      appearance: await iconFor('Toggle System Appearance'),
      command: await iconFor('Lock'),
      controlPanel: await iconFor('Fixture Control Panel'),
      setting: await iconFor('System Settings'),
    }
  })()`)
  assert.match(osIconFacts.appearance ?? '', /launcher-assets\/appearance-switcher-light\.png$/u)
  assert.match(osIconFacts.command ?? '', /launcher-assets\/system-command-macos-lock-dark\.png$/u)
  assert.match(osIconFacts.controlPanel ?? '', /launcher-assets\/control-panel\.png$/u)
  assert.match(osIconFacts.setting ?? '', /launcher-assets\/system-settings-macos\.png$/u)
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'Quit TockTeam'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`(async () => {
      const response = await window.tockteamLauncher?.search('Quit TockTeam', { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
      return response?.after?.[0]?.imageKey ?? response?.before?.[0]?.imageKey ?? null
    })()`),
    imageKey => imageKey === 'ueli-command',
  )
  await waitFor(
    () => launcherConnection.evaluate(`document.querySelector('[data-result-id] img')?.getAttribute('src') ?? null`),
    src => src?.endsWith('/ueli-command-dark.png') === true,
  )
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.syncLauncherTheme({ mode: 'light', skinId: null })
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`({
      colorScheme: document.documentElement.style.colorScheme,
      skin: document.documentElement.dataset.tockteamSkin ?? null,
    })`),
    theme => theme.colorScheme === 'light' && theme.skin === null,
  )
  const lightThemeFacts = await launcherConnection.evaluate(`({
    colorScheme: document.documentElement.style.colorScheme,
    skin: document.documentElement.dataset.tockteamSkin ?? null,
  })`)
  assert.deepEqual(lightThemeFacts, { colorScheme: 'light', skin: null })
  await waitFor(
    () => launcherConnection.evaluate(`document.querySelector('[data-result-id] img')?.getAttribute('src') ?? null`),
    src => src?.endsWith('/ueli-command-light.png') === true,
  )
  const lifecycleFixtureFacts = await launcherConnection.evaluate(`(async () => {
    const options = { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' }
    const invokedIds = []
    const invoke = async term => {
      const response = await window.tockteamLauncher?.search(term, options)
      const action = response?.after?.[0]?.defaultAction ?? response?.before?.[0]?.defaultAction
      if (action === undefined) return false
      const item = response?.after?.find(candidate => candidate.defaultAction.actionId === action.actionId)
        ?? response?.before?.find(candidate => candidate.defaultAction.actionId === action.actionId)
      if (item === undefined) return false
      invokedIds.push(item.id)
      await window.tockteamLauncher?.invokeAction(action.actionId)
      return true
    }
    const result = {
      rescan: await invoke('Rescan extensions'),
      disableHotkey: await invoke('Disable hotkey'),
      enableHotkey: await invoke('Enable hotkey'),
    }
    const opening = await window.tockteamLauncher?.search('', options)
    const recentIds = opening?.sections?.find(section => section.id === 'recent')?.items?.map(item => item.id) ?? []
    return { ...result, selfInvalidatingRecent: invokedIds.every(id => recentIds.includes(id)) }
  })()`)
  assert.deepEqual(lifecycleFixtureFacts, { rescan: true, disableHotkey: true, enableHotkey: true, selfInvalidatingRecent: true })

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'tutor'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`(() => {
      const input = document.getElementById('launcher-search')
      const headings = [...document.querySelectorAll('#launcher-results [role="group"] h2')].map(node => node.textContent?.trim() ?? '')
      return input instanceof HTMLInputElement && input.value === 'tutor' && headings.length === 1 && headings[0] === 'Results'
        && [...document.querySelectorAll('[data-result-id]')].some(node => node.textContent?.includes('TockTutor'))
    })()`),
    found => found === true,
  )
  await openWorkbenchRoute(launcherConnection, 'TockTutor')
  await waitFor(
    () => workbenchConnection.evaluate('location.pathname'),
    pathname => pathname === '/tocktutor',
  )
  assert.equal(await workbenchConnection.evaluate('window.__tockteamLauncherSmokeMarker'), workbenchMarker)
  const tutorFacts = await waitFor(
    () => workbenchConnection.evaluate(`({
      launcherButtons: document.querySelectorAll('button[aria-label^="Open TockLauncher"]').length,
      titlebars: document.querySelectorAll('[aria-label="TockTutor Title Bar"]').length,
    })`),
    facts => facts.launcherButtons === 1 && facts.titlebars === 1,
  )
  assert.deepEqual(tutorFacts, { launcherButtons: 1, titlebars: 1 })
  const tutorLauncherButton = await workbenchConnection.evaluate(`(() => {
    const button = document.querySelector('button[aria-label^="Open TockLauncher"]')
    return button instanceof HTMLButtonElement && !button.disabled
  })()`)
  assert.equal(tutorLauncherButton, true)
  await workbenchConnection.evaluate(`(() => {
    window.history.pushState(window.history.state, '', '/tocktutor?smoke-session=1')
    window.dispatchEvent(new PopStateEvent('popstate'))
    sessionStorage.setItem('tockteam-smoke-session', 'preserved')
  })()`)
  await waitFor(
    () => workbenchConnection.evaluate('location.search'),
    search => search === '?smoke-session=1',
  )
  await showLauncherFromWorkbench(workbenchConnection)
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'coder'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`(() => {
      const input = document.getElementById('launcher-search')
      const headings = [...document.querySelectorAll('#launcher-results [role="group"] h2')].map(node => node.textContent?.trim() ?? '')
      return input instanceof HTMLInputElement && input.value === 'coder' && headings.length === 1 && headings[0] === 'Results'
        && [...document.querySelectorAll('[data-result-id]')].some(node => node.textContent?.includes('TockCoder'))
    })()`),
    found => found === true,
  )
  await openWorkbenchRoute(launcherConnection, 'TockCoder')
  await waitFor(
    () => workbenchConnection.evaluate('location.pathname'),
    pathname => pathname === '/tockcoder',
  )
  const coderFacts = await workbenchConnection.evaluate(`({
    tutorTitlebars: [...document.querySelectorAll('[aria-label="TockTutor Title Bar"]')].filter(node => node.closest('[hidden]') === null).length,
    launcherFallbacks: document.querySelectorAll('.tockteam-app-rail button[aria-label*="TockLauncher"]').length,
  })`)
  assert.deepEqual(coderFacts, { tutorTitlebars: 0, launcherFallbacks: 1 })
  await showLauncherFromWorkbench(workbenchConnection)
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'tutor'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`(() => {
      const input = document.getElementById('launcher-search')
      const headings = [...document.querySelectorAll('#launcher-results [role="group"] h2')].map(node => node.textContent?.trim() ?? '')
      return input instanceof HTMLInputElement && input.value === 'tutor' && headings.length === 1 && headings[0] === 'Results'
        && [...document.querySelectorAll('[data-result-id]')].some(node => node.textContent?.includes('TockTutor'))
    })()`),
    found => found === true,
  )
  await openWorkbenchRoute(launcherConnection, 'TockTutor')
  await waitFor(
    () => workbenchConnection.evaluate('location.href'),
    href => typeof href === 'string' && href.endsWith('/tocktutor?smoke-session=1'),
  )
  const tutorAfterSwitch = await workbenchConnection.evaluate(`({
    marker: window.__tockteamLauncherSmokeMarker,
    titlebars: document.querySelectorAll('[aria-label="TockTutor Title Bar"]').length,
  })`)
  assert.deepEqual(tutorAfterSwitch, { marker: workbenchMarker, titlebars: 1 })
  await workbenchConnection.evaluate(`(() => {
    window.history.replaceState(window.history.state, '', '/')
  })()`)
  await workbenchConnection.call('Page.reload')
  await waitFor(
    () => workbenchConnection.evaluate('location.pathname'),
    pathname => pathname === '/tocktutor',
  )
  await waitFor(
    () => workbenchConnection.evaluate(`({
      marker: sessionStorage.getItem('tockteam-smoke-session'),
      location: location.href,
      titlebars: document.querySelectorAll('[aria-label="TockTutor Title Bar"]').length,
      routeHidden: document.querySelector('[data-tockteam-tocktutor-route]')?.matches('[hidden]') ?? null,
      active: document.documentElement.dataset.tockteamTocktutorActive ?? null,
    })`),
    state => state.marker === 'preserved' && state.titlebars === 1,
  )
  await clearStartupDialogs(workbenchConnection)
  await showLauncherFromWorkbench(workbenchConnection)
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  const recentFlowFacts = await waitFor(
    () => launcherConnection.evaluate(`(() => {
      const groups = [...document.querySelectorAll('#launcher-results [role="group"]')]
      const recent = groups.find(group => group.querySelector('h2')?.textContent?.trim() === 'Recent')
      return {
        hasRecent: recent?.textContent?.includes('TockTutor') ?? false,
        noDuplicates: new Set([...document.querySelectorAll('#launcher-results [role="option"]')].map(row => row.getAttribute('data-result-id'))).size === document.querySelectorAll('#launcher-results [role="option"]').length,
      }
    })()`),
    facts => facts.hasRecent && facts.noDuplicates,
  )
  assert.equal(recentFlowFacts.hasRecent, true)
  assert.equal(recentFlowFacts.noDuplicates, true)
  await launcherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )
  await showLauncherFromWorkbench(workbenchConnection)
  await launcherConnection.evaluate("document.getElementById('launcher-search')?.focus()")
  await launcherConnection.pressKey(',', PRIMARY_MODIFIER)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )
  await waitFor(
    () => workbenchConnection.evaluate('location.pathname'),
    pathname => pathname === '/settings',
  )
  await waitFor(
    () => workbenchConnection.evaluate(`document.querySelectorAll('[role="dialog"]').length`),
    count => count > 0,
  )
  await waitFor(
    () => workbenchConnection.evaluate('document.querySelector(\'[data-testid="tocklauncher-settings"]\') !== null'),
    present => present === true,
  )
  const settingsPageFacts = await workbenchConnection.evaluate(`(() => {
    const surface = document.querySelector('[data-tockteam-settings-page-surface]')
    const mask = document.querySelector('[data-tockteam-settings-page-mask]')
    const close = document.querySelector('[data-tockteam-settings-page-close]')
    const rect = surface?.getBoundingClientRect()
    return {
      active: document.querySelector('#tockteam-rail-root button[aria-label="Settings"]')?.getAttribute('aria-current'),
      bounds: rect === undefined ? null : { bottom: rect.bottom, left: rect.left, right: rect.right, top: rect.top },
      backgroundInert: document.querySelector('[data-composer-input="true"]')?.closest('[inert]') !== null,
      close: close === null ? null : getComputedStyle(close).display,
      mask: mask === null ? null : getComputedStyle(mask).display,
      pathname: location.pathname,
      title: document.querySelector('.tockteam-window-title')?.textContent,
      viewport: { height: innerHeight, width: innerWidth },
    }
  })()`)
  assert.deepEqual(settingsPageFacts, {
    active: 'page',
    bounds: { bottom: settingsPageFacts.viewport.height, left: 40, right: settingsPageFacts.viewport.width, top: 40 },
    backgroundInert: true,
    close: 'none',
    mask: 'none',
    pathname: '/settings',
    title: 'Settings',
    viewport: settingsPageFacts.viewport,
  })
  const settingsResize = await workbenchConnection.evaluate(`(() => {
    const handle = document.querySelector('[data-tockteam-settings-page-resize]')
    const nav = document.querySelector('[data-tockteam-settings-page-surface] > nav')
    if (!(handle instanceof HTMLElement) || !(nav instanceof HTMLElement)) return null
    const rect = handle.getBoundingClientRect()
    return {
      handleContent: getComputedStyle(handle, '::after').content,
      width: nav.getBoundingClientRect().width,
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    }
  })()`)
  assert.ok(settingsResize)
  assert.equal(settingsResize.handleContent, 'none')
  await workbenchConnection.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: settingsResize.x, y: settingsResize.y })
  await workbenchConnection.call('Input.dispatchMouseEvent', { type: 'mousePressed', x: settingsResize.x, y: settingsResize.y, button: 'left', buttons: 1, clickCount: 1 })
  await workbenchConnection.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: settingsResize.x + 24, y: settingsResize.y, button: 'left', buttons: 1 })
  await workbenchConnection.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: settingsResize.x + 24, y: settingsResize.y, button: 'left', buttons: 0, clickCount: 1 })
  await waitFor(
    () => workbenchConnection.evaluate(`(() => {
      const nav = document.querySelector('[data-tockteam-settings-page-surface] > nav')
      const titlebar = document.querySelector('.tockteam-titlebar-leading')
      if (!(nav instanceof HTMLElement) || !(titlebar instanceof HTMLElement)) return null
      return { navRight: nav.getBoundingClientRect().right, titlebarRight: titlebar.getBoundingClientRect().right, width: nav.getBoundingClientRect().width }
    })()`),
    state => state !== null && state.width >= settingsResize.width + 20 && Math.abs(state.navRight - state.titlebarRight) < 1,
  )
  assert.equal(await workbenchConnection.evaluate(`(() => {
    const nav = document.querySelector('[data-tockteam-settings-page-surface] > nav')
    const button = [...(nav?.querySelectorAll('button') ?? [])].find(item => item.textContent?.trim() === 'Plugins')
    if (!(button instanceof HTMLButtonElement)) return false
    button.click()
    return true
  })()`), true)
  const marketplaceSettingsFacts = await waitFor(
    () => workbenchConnection.evaluate(`(() => {
      const root = document.querySelector('[data-tockteam-plugin-marketplace-settings]')
      const tab = [...document.querySelectorAll('[role="tab"]')].find(item => item.textContent?.trim() === 'Marketplace')
      const section = root?.closest('[role="tabpanel"]')?.parentElement
      return {
        inSettings: root?.closest('[data-tockteam-settings-page-surface]') !== null,
        railButton: document.querySelector('#tockteam-rail-root button[aria-label="Plugins"]') !== null,
        sectionMaxWidth: section instanceof HTMLElement ? getComputedStyle(section).maxWidth : null,
        selected: tab?.getAttribute('aria-selected') ?? null,
        width: root instanceof HTMLElement ? root.getBoundingClientRect().width : 0,
      }
    })()`),
    facts => facts.inSettings && !facts.railButton && facts.sectionMaxWidth === 'none' && facts.selected === 'true' && facts.width > 700,
  )
  assert.deepEqual(marketplaceSettingsFacts, {
    inSettings: true,
    railButton: false,
    sectionMaxWidth: 'none',
    selected: 'true',
    width: marketplaceSettingsFacts.width,
  })
  assert.equal(await workbenchConnection.evaluate(`(() => {
    const nav = document.querySelector('[data-tockteam-settings-page-surface] > nav')
    const button = [...(nav?.querySelectorAll('button') ?? [])].find(item => item.textContent?.trim() === 'TockLauncher')
    if (!(button instanceof HTMLButtonElement)) return false
    button.click()
    return true
  })()`), true)
  await waitFor(
    () => workbenchConnection.evaluate('document.querySelector(\'[data-testid="tocklauncher-settings"]\') !== null'),
    present => present === true,
  )
  await clearStartupDialogs(workbenchConnection)
  const settingsFacts = await workbenchConnection.evaluate(`(async () => {
    const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot()
    return {
      bridgeFrozen: Object.isFrozen(window.dshDesktop?.launcher?.settings),
      catalog: document.body.textContent?.includes('${LAUNCHER_SETTING_CATALOG_COUNT} Rows · ${LAUNCHER_RUNTIME_SETTING_KEY_COUNT} Runtime Keys') ?? false,
      hasSecret: Object.hasOwn(snapshot?.values ?? {}, 'extension[DeeplTranslator].apiKey'),
      hasBrowserPath: Object.hasOwn(snapshot?.values ?? {}, 'general.browser.customWebBrowser.executableFilePath'),
      hasBrowserName: Object.hasOwn(snapshot?.values ?? {}, 'general.browser.customWebBrowserName'),
      hasHistorySwitch: document.querySelector('[aria-label="Enable Search History"]') !== null,
      hasReset: [...document.querySelectorAll('button')].some(button => button.textContent?.trim() === 'Reset'),
      liveStatus: document.querySelector('[aria-live="polite"]') !== null,
      hasDiscoverySettings: document.querySelector('[data-testid="tocklauncher-discovery-settings"]') !== null,
      hasApplicationFolders: document.querySelector('[aria-label="macOS Application Folders"]') !== null,
      hasBrowserBookmarks: document.querySelector('[aria-label="Enable Google Chrome Bookmarks"]') !== null,
      hasVscodeSettings: document.querySelector('[aria-label="VS Code Command Template"]') !== null,
      hasFileSearchSettings: document.querySelector('[data-testid="tocklauncher-file-search-settings"]') !== null,
      hasSimpleSearchRoots: document.querySelector('[aria-label^="Path for"]') !== null,
      hasNetworkSettings: document.querySelector('[data-testid="tockteam-network-settings"]') !== null,
      hasNetworkDisclosure: document.querySelector('[data-testid="tockteam-network-settings"]')?.textContent?.includes('Network requests and browser effects') ?? false,
      hasWorkflowSettings: document.querySelector('[data-testid="tocklauncher-workflows"]') !== null,
      hasLocalSettings: document.querySelector('[data-testid="tocklauncher-local-settings"]') !== null,
      hasTerminalSettings: document.querySelector('[data-testid="tocklauncher-terminal-settings"]') !== null,
      hasLocalPrefix: document.querySelector('[aria-label="Base64 Encode Prefix"]') !== null,
      hasTerminalPrefix: document.querySelector('[aria-label="Terminal Launcher Command Prefix"]') !== null,
      hasWorkflowName: document.querySelector('[aria-label="Workflow Name"]') !== null,
      hasWorkflowActions: document.querySelector('[data-testid="tocklauncher-workflow-add-action"]') !== null,
      sectionTitles: [...document.querySelectorAll('[data-testid="tocklauncher-settings"] [role="region"]')]
        .filter(region => region.getClientRects().length > 0 && region.hasAttribute('aria-labelledby'))
        .map(region => region.querySelector('h3')?.textContent?.trim() ?? ''),
    }
  })()`)
  assert.deepEqual(settingsFacts, {
    bridgeFrozen: true,
    catalog: true,
    hasSecret: false,
    hasBrowserPath: false,
    hasBrowserName: false,
    hasHistorySwitch: true,
    hasReset: true,
    liveStatus: true,
    hasDiscoverySettings: true,
    hasApplicationFolders: true,
    hasBrowserBookmarks: true,
    hasVscodeSettings: true,
    hasFileSearchSettings: true,
    hasSimpleSearchRoots: false,
    hasNetworkSettings: true,
    hasNetworkDisclosure: true,
    hasWorkflowSettings: true,
    hasLocalSettings: true,
    hasTerminalSettings: true,
    hasLocalPrefix: true,
    hasTerminalPrefix: true,
    hasWorkflowName: false,
    hasWorkflowActions: false,
    sectionTitles: ['Search and History', 'Appearance and Input', 'Desktop Lifecycle', 'Keyboard and Mouse', 'Browser and Shortcuts', 'Storage and Privacy', 'Updates', 'About and Contract'],
  })
  await checkBuiltInSettings(workbenchConnection)
  assert.equal(await workbenchConnection.selectSelector('[aria-label="Language"]', 'ArrowDown'), true)
  await waitFor(
    () => workbenchConnection.evaluate('document.documentElement.lang'),
    lang => lang === 'zh-CN',
  )
  const chineseSettingsFacts = await workbenchConnection.evaluate(`({
    lang: document.documentElement.lang,
    title: document.querySelector('[data-testid="tocklauncher-settings"] h2')?.textContent ?? '',
    localLabel: document.querySelector('[aria-label="Base64 编码前缀"]') !== null,
    terminalLabel: document.querySelector('[aria-label="终端启动器命令前缀"]') !== null,
  })`)
  assert.deepEqual(chineseSettingsFacts, { lang: 'zh-CN', title: '通用', localLabel: true, terminalLabel: true })
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('extensions.enabledExtensionIds', ['ApplicationSearch', 'Base64Conversion', 'UeliCommand'])
  })()`)
  await showLauncherFromWorkbench(workbenchConnection)
  await waitFor(() => launcherConnection.evaluate('document.documentElement.lang'), lang => lang === 'zh-CN')
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'Base64 Conversion'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[data-result-id]") !== null'), found => found === true)
  assert.equal(await launcherConnection.clickSelector('#launcher-details button'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[aria-label=\\"Base64 转换 工具\\"]") !== null'), found => found === true)
  const chineseToolFacts = await launcherConnection.evaluate(`({
    input: document.querySelector('[aria-label="Base64 转换 工具"] [aria-label="Base64 输入"]') !== null,
    close: document.querySelector('[aria-label="关闭 Base64 转换 工具"]') !== null,
  })`)
  assert.deepEqual(chineseToolFacts, { input: true, close: true })
  assert.equal(await launcherConnection.clickSelector('[aria-label="关闭 Base64 转换 工具"]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[aria-label=\\"Base64 转换 工具\\"]") === null'), closed => closed === true)
  await launcherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  await waitFor(() => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'), visible => visible === false)
  assert.equal(await workbenchConnection.selectSelector('[aria-label="语言"]', 'ArrowUp'), true)
  await waitFor(
    () => workbenchConnection.evaluate('document.documentElement.lang'),
    lang => lang === 'en-US',
  )

  const slider = '[role="slider"][aria-label="Search Fuzziness"]'
  for (const expected of [0.6, 0.7]) {
    await waitFor(() => workbenchConnection.evaluate(`(() => {
      const control = document.querySelector('${slider}')
      if (!(control instanceof HTMLElement) || !control.getClientRects().length || control.hasAttribute('data-disabled')) return false
      control.scrollIntoView({ block: 'center' })
      control.focus()
      return document.activeElement === control
    })()`), focused => focused === true)
    await workbenchConnection.pressKey('ArrowRight')
    await waitFor(
      () => workbenchConnection.evaluate(`(async () => {
        const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot()
        return [snapshot?.values?.['searchEngine.fuzziness'], document.querySelector('${slider}')?.getAttribute('aria-valuenow')]
      })()`),
      ([saved, displayed]) => saved === expected && displayed === String(expected),
    )
  }

  await openLauncherSettingsPage(workbenchConnection, 'Workflow')
  const workflowEditor = await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflow-add"]')
  assert.equal(workflowEditor, true)
  const setWorkflowInput = async (selector, value, eventName = 'input') => await workbenchConnection.evaluate(`(() => {
    const control = document.querySelector(${JSON.stringify(selector)})
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement)) return false
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')?.set
    if (setter === undefined) return false
    setter.call(control, ${JSON.stringify(value)})
    control.dispatchEvent(new Event(${JSON.stringify(eventName)}, { bubbles: true }))
    return true
  })()`)
  const setWorkflowInputEventually = async (selector, value, eventName = 'input') => await waitFor(
    () => setWorkflowInput(selector, value, eventName),
    updated => updated === true,
    5_000,
  )
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-name', 'Fixture workflow'), true)
  const workflowDraftBeforeReload = await workbenchConnection.evaluate(`(() => {
    const control = document.querySelector('[aria-label="Search Engine"]')
    if (!(control instanceof HTMLSelectElement) || control.disabled) return false
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')?.set
    if (setter === undefined) return false
    setter.call(control, 'fuzzysort')
    control.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  })()`)
  assert.equal(workflowDraftBeforeReload, true)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.["searchEngine.id"] ?? null)()'),
    value => value === 'fuzzysort',
  )
  assert.equal(await workbenchConnection.evaluate('document.querySelector("#tocklauncher-workflow-name")?.value ?? null'), 'Fixture workflow')
  await workbenchConnection.evaluate(`(() => {
    const control = document.querySelector('[aria-label="Search Engine"]')
    if (!(control instanceof HTMLSelectElement)) return false
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')?.set
    if (setter === undefined) return false
    setter.call(control, 'Fuse.js')
    control.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.["searchEngine.id"] ?? null)()'),
    value => value === 'Fuse.js',
  )
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-action-name', 'fixture file'), true)
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-file-path', '/tmp/tockteam-workflow-fixture.txt'), true)
  assert.equal(await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflow-add-action"]'), true)
  await waitFor(() => workbenchConnection.evaluate('document.querySelectorAll("[data-testid=\\"tocklauncher-workflows\\"] ol li").length'), count => count === 1)
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-action-type', 'OpenUrl', 'change'), true)
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-action-name', 'fixture url'), true)
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-url', 'https://example.com/fixture'), true)
  assert.equal(await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflow-add-action"]'), true)
  await waitFor(() => workbenchConnection.evaluate('document.querySelectorAll("[data-testid=\\"tocklauncher-workflows\\"] ol li").length'), count => count === 2)
  if (process.platform !== 'linux') {
    assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-action-type', 'OpenTerminal', 'change'), true)
    assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-action-name', 'fixture terminal'), true)
    assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-command', 'fixture accepted'), true)
    assert.equal(await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflow-add-action"]'), true)
    await waitFor(() => workbenchConnection.evaluate('document.querySelectorAll("[data-testid=\\"tocklauncher-workflows\\"] ol li").length'), count => count === 3)
  }
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-action-type', 'ExecuteCommand', 'change'), true)
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-action-name', 'run output'), true)
  assert.equal(await setWorkflowInputEventually('#tocklauncher-workflow-command', 'fixture command'), true)
  assert.equal(await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflow-add-action"]'), true)
  await waitFor(() => workbenchConnection.evaluate('document.querySelectorAll("[data-testid=\\"tocklauncher-workflows\\"] ol li").length'), count => count === (process.platform === 'linux' ? 3 : 4))
  const workflowSaveFacts = await workbenchConnection.evaluate(`(() => {
    const save = document.querySelector('[data-testid="tocklauncher-workflow-save"]')
    return { present: save instanceof HTMLButtonElement, disabled: !(save instanceof HTMLButtonElement) || save.disabled }
  })()`)
  assert.deepEqual(workflowSaveFacts, { present: true, disabled: false })
  assert.equal(await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflow-save"]'), true)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.["extension[Workflow].workflows"] ?? null)()'),
    workflows => Array.isArray(workflows) && workflows.some(workflow => workflow?.id !== undefined && workflow?.name === 'Fixture workflow'),
  )
  await waitFor(
    () => workbenchConnection.evaluate('document.querySelectorAll("[data-testid=\\"tocklauncher-workflows\\"] [role=\\"listitem\\"] button").length'),
    count => count > 0,
  )
  assert.equal(await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflows"] [role="listitem"] button'), true)
  await waitFor(
    () => workbenchConnection.evaluate('document.querySelector("[data-testid=\\"tocklauncher-workflow-delete\\"]") !== null'),
    present => present === true,
  )
  const workflowDeleteClicked = await workbenchConnection.clickSelector('[data-testid="tocklauncher-workflow-delete"]')
  assert.equal(workflowDeleteClicked, true)
  await waitFor(
    () => workbenchConnection.evaluate(`(() => {
      const dialog = document.querySelector('[data-testid="tocklauncher-workflow-delete-dialog"]')
      const cancel = document.querySelector('[data-testid="tockteam-workflow-delete-cancel"]')
      return { open: dialog instanceof HTMLElement && dialog.dataset.state === 'open', role: dialog?.getAttribute('role'), focusedCancel: document.activeElement === cancel }
    })()`),
    state => state.open === true && state.role === 'alertdialog' && state.focusedCancel === true,
  )
  await workbenchConnection.pressKey('Escape')
  await waitFor(
    () => workbenchConnection.evaluate(`({ open: document.querySelector('[data-testid="tocklauncher-workflow-delete-dialog"][data-state="open"]') !== null, focused: document.activeElement?.getAttribute('data-testid') ?? null })`),
    state => state.open === false && state.focused === 'tocklauncher-workflow-delete',
  )
  await openLauncherSettingsPage(workbenchConnection, 'general')
  const resetDialogClicked = await workbenchConnection.clickSelector('[data-testid="tocklauncher-reset-trigger"]')
  assert.equal(resetDialogClicked, true)
  await waitFor(
    () => workbenchConnection.evaluate(`(() => {
      const dialog = document.querySelector('[data-testid="tocklauncher-reset-dialog"]')
      const cancel = document.querySelector('[data-testid="tocklauncher-reset-cancel"]')
      return { open: dialog instanceof HTMLElement && dialog.dataset.state === 'open', focusedCancel: document.activeElement === cancel, role: dialog?.getAttribute('role') }
    })()`),
    state => state.open === true && state.role === 'alertdialog' && state.focusedCancel === true,
  )
  await workbenchConnection.pressKey('Escape')
  await waitFor(
    () => workbenchConnection.evaluate(`({ open: document.querySelector('[data-testid="tocklauncher-reset-dialog"][data-state="open"]') !== null, focused: document.activeElement?.textContent?.trim() ?? null })`),
    state => state.open === false && state.focused === 'Reset',
  )
  const browserChooseClicked = await workbenchConnection.clickSelector('[data-testid="tockteam-custom-browser-choose"]')
  assert.equal(browserChooseClicked, true)
  const browserFixtureFacts = await waitFor(
    () => workbenchConnection.evaluate(`(async () => {
      const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot()
      const statusNode = document.querySelector('[data-testid="tocklauncher-settings"] > p[role="status"]')
      const snapshotText = JSON.stringify(snapshot ?? {})
      const chooseButton = document.querySelector('[data-testid="tockteam-custom-browser-choose"]')
      const revokeButton = document.querySelector('[data-testid="tockteam-custom-browser-revoke"]')
      return {
        status: snapshot?.customBrowserStatus ?? null,
        statusText: statusNode?.textContent ?? '',
        pathHidden: !(document.body.textContent ?? '').includes('TockTeam Fixture Browser.app'),
        privateSnapshot: !/(Fixture Browser|customWebBrowserName|executableFilePath|parentRealPath|"dev"|"ino")/iu.test(snapshotText),
        focus: document.activeElement === chooseButton,
        accessibleNames: chooseButton?.getAttribute('aria-label') === 'Choose Custom Browser' && revokeButton?.getAttribute('aria-label') === 'Revoke Custom Browser',
        statusSemantics: statusNode?.getAttribute('aria-live') === 'polite',
      }
    })()`),
    facts => facts.status === 'active' && facts.statusText === 'Custom browser selection complete.' && facts.pathHidden && facts.privateSnapshot && facts.focus && facts.accessibleNames && facts.statusSemantics,
  )
  assert.deepEqual(browserFixtureFacts, { status: 'active', statusText: 'Custom browser selection complete.', pathHidden: true, privateSnapshot: true, focus: true, accessibleNames: true, statusSemantics: true })
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.browser.useDefaultWebBrowser', false)
  })()`)
  const editNetworkField = async (selector, value) => workbenchConnection.evaluate(`(() => {
    const setAndBlur = (selector, value) => {
      const control = document.querySelector(selector)
      if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement) || control.disabled) return false
      control.focus()
      const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')?.set
      if (setter === undefined) return false
      setter.call(control, value)
      control.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
      control.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }))
      control.blur()
      return true
    }
    return setAndBlur(${JSON.stringify(selector)}, ${JSON.stringify(value)})
  })()`)
  await openLauncherSettingsPage(workbenchConnection, 'CurrencyConversion')
  assert.equal(await editNetworkField('[aria-label="Currency Codes"]', 'usd, !'), true)
  assert.equal(await editNetworkField('[aria-label="Default Target Currency"]', 'USD'), true)
  await openLauncherSettingsPage(workbenchConnection, 'CustomWebSearch')
  assert.equal(await editNetworkField('[aria-label="Custom Web Search Engines JSON"]', '{not json'), true)
  await waitFor(
    () => workbenchConnection.evaluate(`(() => {
      const read = selector => {
        const control = document.querySelector(selector)
        return {
          invalid: control?.getAttribute('aria-invalid') ?? null,
          describedBy: control?.getAttribute('aria-describedby') ?? null,
          disabled: control?.matches(':disabled') ?? null,
          value: control?.value ?? null,
        }
      }
      return {
        currencies: read('[aria-label="Currency Codes"]'),
        target: read('[aria-label="Default Target Currency"]'),
        custom: read('[aria-label="Custom Web Search Engines JSON"]'),
        active: document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName ?? null,
      }
    })()`),
    controls => [controls.currencies, controls.target, controls.custom].every(control => control.invalid === 'true'
      && control.describedBy !== null && control.describedBy !== '')
      && controls.currencies.value === 'usd, !'
      && controls.target.value === 'USD'
      && controls.custom.value === '{not json',
  )
  const networkValidationFacts = await workbenchConnection.evaluate(`(async () => {
    const fields = ['tockteam-currency-error', 'tockteam-target-currency-error', 'tockteam-custom-search-error']
    const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot()
    let rejected = false
    try { await window.dshDesktop?.launcher?.settings?.updateSetting('extension[CurrencyConversion].defaultTargetCurrency', 'USD') } catch { rejected = true }
    return {
      errors: fields.map(id => document.getElementById(id)?.getAttribute('role') ?? null),
      currencies: snapshot?.values?.['extension[CurrencyConversion].currencies'] ?? ['usd', 'eur'],
      target: snapshot?.values?.['extension[CurrencyConversion].defaultTargetCurrency'] ?? 'eur',
      rejected,
    }
  })()`)
  assert.deepEqual(networkValidationFacts, { errors: ['alert', 'alert', 'alert'], currencies: ['usd', 'eur'], target: 'eur', rejected: true })
  await openLauncherSettingsPage(workbenchConnection, 'Base64Conversion')
  await waitFor(
    () => workbenchConnection.evaluate(`(() => {
      const input = document.querySelector('[aria-label="Base64 Encode Prefix"]')
      return input instanceof HTMLInputElement && input.getClientRects().length > 0 && !input.disabled
    })()`),
    ready => ready === true,
  )
  const localDraftPrepared = await workbenchConnection.evaluate(`(() => {
    const control = document.querySelector('[aria-label="Base64 Encode Prefix"]')
    if (!(control instanceof HTMLInputElement) || control.disabled) return false
    const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(control), 'value')?.set
    if (setter === undefined) return false
    control.focus()
    setter.call(control, 'race-local-prefix')
    control.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
    return document.activeElement === control && control.value === 'race-local-prefix'
  })()`)
  assert.equal(localDraftPrepared, true)
  const presentationMutation = await workbenchConnection.evaluate(`(() => {
    const select = document.querySelector('[aria-label="Search Bar Size"]')
    if (!(select instanceof HTMLSelectElement) || select.disabled) return false
    const next = select.value === 'large' ? 'medium' : 'large'
    select.value = next
    select.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }))
    return next
  })()`)
  assert.ok(presentationMutation === 'medium' || presentationMutation === 'large')
  // The controlled select reverts until the asynchronous settings write completes.
  await waitFor(
    () => workbenchConnection.evaluate(`(async () => {
      const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot()
      return {
        saved: snapshot?.values?.['appearance.searchBarSize'],
        selected: document.querySelector('[aria-label="Search Bar Size"]')?.value,
        draft: document.querySelector('[aria-label="Base64 Encode Prefix"]')?.value,
      }
    })()`),
    state => state.saved === presentationMutation && state.selected === presentationMutation && state.draft === 'race-local-prefix',
  )
  await workbenchConnection.evaluate('(async () => { await window.dshDesktop?.launcher?.settings?.updateSetting("extension[Base64Conversion].encodePrefix", "b64e") })()')
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.["extension[Base64Conversion].encodePrefix"] ?? null)()'),
    value => value === 'b64e',
  )

  // Keep the unsaved edit through a snapshot change. Commit it before switching pages.
  assert.equal(await workbenchConnection.evaluate(`(() => {
    const input = document.querySelector('[aria-label="Base64 Encode Prefix"]')
    if (!(input instanceof HTMLInputElement) || input.value !== 'race-local-prefix') return false
    input.focus()
    if (document.activeElement !== input) return false
    input.blur()
    return true
  })()`), true)
  await waitFor(
    () => workbenchConnection.evaluate(`(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.['extension[Base64Conversion].encodePrefix'])()`),
    value => value === 'race-local-prefix',
  )
  await openLauncherSettingsPage(workbenchConnection, 'BrowserBookmarks')
  const rapidBrowserToggle = await waitFor(
    () => workbenchConnection.clickSelector('[aria-label="Enable Google Chrome Bookmarks"]'),
    clicked => clicked === true,
    5_000,
  )
  assert.equal(rapidBrowserToggle, true)
  const firefoxToggle = await waitFor(
    () => workbenchConnection.clickSelector('[aria-label="Enable Firefox Bookmarks"]'),
    clicked => clicked === true,
    5_000,
  )
  assert.equal(firefoxToggle, true)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => { const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot(); return snapshot?.values?.["extension[BrowserBookmarks].browsers"] ?? [] })()'),
    browsers => Array.isArray(browsers) && browsers.includes('Google Chrome') && browsers.includes('Firefox'),
  )
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('extension[ApplicationSearch].macOsFolders', [${JSON.stringify(discoveryApplications)}])
    await window.dshDesktop?.launcher?.settings?.updateSetting('extension[SimpleFileSearch].folders', [{ id: 'smoke-root', path: ${JSON.stringify(simpleSearchFixture)}, recursive: true, excludeHiddenFiles: true, searchFor: 'filesAndFolders' }])
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.searchHistory.enabled', true)
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.fuzziness', 0.6)
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.id', 'Fuse.js')
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.maxResultLength', 50)
    await window.dshDesktop?.launcher?.settings?.updateSetting('extension[DeeplTranslator].apiKey', 'fixture-key')
    await window.dshDesktop?.launcher?.settings?.updateSetting('extensions.enabledExtensionIds', ['AppearanceSwitcher', 'ApplicationSearch', 'Base64Conversion', 'BrowserBookmarks', 'Calculator', 'ColorConverter', 'CurrencyConversion', 'CustomWebSearch', 'DeeplTranslator', 'FileSearch', 'JetBrainsToolbox', 'PasswordGenerator', 'QuickFormatter', 'RowlandTextEditor', 'SimpleFileSearch', 'SystemCommands', 'SystemSettings', 'TerminalLauncher', 'UeliCommand', 'UuidGenerator', 'VSCode', 'WebSearch', 'WindowsControlPanel', 'Workflow'])
  })()`)
  await showLauncherFromWorkbench(workbenchConnection)
  await waitFor(
    () => launcherConnection.evaluate(`(async () => {
      const statuses = (await window.tockteamLauncher?.getSurfaceSettings())?.providerStatuses ?? []
      return { count: statuses.length, hasUnsupported: statuses.some(status => status.state === 'unsupported'), hasReady: statuses.some(status => status.state === 'ready') }
    })()`),
    state => state.count === 24 && state.hasReady && (process.platform === 'win32' || state.hasUnsupported),
  )
  await sleep(250)
  const providerProjectionFacts = await launcherConnection.evaluate(`(async () => {
    const surface = await window.tockteamLauncher?.getSurfaceSettings()
    const statuses = surface?.providerStatuses ?? []
    const groups = [...document.querySelectorAll('#launcher-results [role="group"] h2')].map(node => node.textContent)
    const selected = document.querySelectorAll('#launcher-results [role="option"][aria-selected="true"]')
    return {
      statusCount: statuses.length,
      statusIds: statuses.map(status => status.extensionId),
      stateValues: [...new Set(statuses.map(status => status.state))].sort(),
      statusVisible: document.getElementById('launcher-provider-statuses')?.hidden === false,
      alerts: statuses.filter(provider => provider.state !== 'ready' && provider.state !== 'disabled').map(provider => provider.extensionId),
      statusText: document.getElementById('launcher-provider-statuses')?.textContent,
      groups,
      selectedCount: selected.length,
      selectedHasActiveDescendant: selected.length === 1 && document.getElementById('launcher-search')?.getAttribute('aria-activedescendant') === selected[0]?.id,
    }
  })()`)
  assert.deepEqual(providerProjectionFacts.statusIds, ['AppearanceSwitcher', 'ApplicationSearch', 'Base64Conversion', 'BrowserBookmarks', 'Calculator', 'ColorConverter', 'CurrencyConversion', 'CustomWebSearch', 'DeeplTranslator', 'FileSearch', 'JetBrainsToolbox', 'PasswordGenerator', 'QuickFormatter', 'RowlandTextEditor', 'SimpleFileSearch', 'SystemCommands', 'SystemSettings', 'TerminalLauncher', 'UeliCommand', 'UuidGenerator', 'VSCode', 'WebSearch', 'WindowsControlPanel', 'Workflow'])
  assert.equal(providerProjectionFacts.statusCount, 24)
  // Unsupported tools remain in the public status list, but only current-platform alerts are shown.
  const visibleAlerts = providerProjectionFacts.alerts.filter(id => launcherExtensionSupported(id, SETTINGS_PLATFORM))
  assert.equal(providerProjectionFacts.statusVisible, visibleAlerts.length > 0)
  assert.deepEqual(providerProjectionFacts.statusText.split(' · ').filter(Boolean).map(alert => alert.split(':')[0]), visibleAlerts)
  assert.equal(providerProjectionFacts.selectedCount, 1)
  assert.equal(providerProjectionFacts.selectedHasActiveDescendant, true)
  assert.ok(providerProjectionFacts.stateValues.includes('ready'))
  assert.ok(providerProjectionFacts.stateValues.includes(process.platform === 'win32' ? 'ready' : 'unsupported'))

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelectorAll(\'#launcher-results [role="option"]\').length'),
    count => count > 3,
  )
  const traversalIds = await launcherConnection.evaluate(`(() => [...document.querySelectorAll('#launcher-results [role="option"]')].map(node => node.getAttribute('data-result-id')))()`)
  assert.equal(traversalIds.every(id => typeof id === 'string'), true)
  await launcherConnection.evaluate('document.getElementById("launcher-search")?.focus()')
  await launcherConnection.pressKey('End')
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.getAttribute("data-result-id")'),
    selected => selected === traversalIds.at(-1),
  )
  await launcherConnection.pressKey('Home')
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.getAttribute("data-result-id")'),
    selected => selected === traversalIds[0],
  )
  await launcherConnection.pressKey('ArrowDown')
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.getAttribute("data-result-id")'),
    selected => selected === traversalIds[1],
  )

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'TockCoder'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.textContent?.includes("TockCoder") ?? false'),
    selected => selected === true,
  )
  const pinnedItemId = await launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.getAttribute("data-result-id")')
  assert.equal(typeof pinnedItemId, 'string')
  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]'), true)
  const favoriteActionFacts = await launcherConnection.evaluate(`({
    lang: document.documentElement.lang,
    selected: document.querySelector('[data-result-id][aria-selected="true"]')?.textContent ?? null,
    menu: document.querySelector('#launcher-actions-menu') !== null,
    labels: [...document.querySelectorAll('#launcher-actions-menu [role="option"]')].map(item => item.getAttribute('aria-label')),
  })`)
  assert.ok(favoriteActionFacts.labels.some(label => label?.startsWith('Add to Favorites')), `favorite action unavailable: ${JSON.stringify(favoriteActionFacts)}`)
  assert.equal(await launcherConnection.clickSelector('#launcher-actions-menu [role="option"][aria-label^="Add to Favorites"]'), true)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'#launcher-actions-menu\') === null && document.activeElement?.id === "launcher-search"'),
    restored => restored === true,
  )
  await waitFor(
    () => workbenchConnection.evaluate('(async () => await window.dshDesktop?.launcher?.settings?.getSnapshot())()'),
    snapshot => Array.isArray(snapshot?.values?.favorites) && snapshot.values.favorites.includes(pinnedItemId),
  )
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await sleep(750)
  await launcherConnection.evaluate('document.getElementById("launcher-search")?.dispatchEvent(new Event("input", { bubbles: true }))')
  const pinFlowFacts = await waitFor(
    () => launcherConnection.evaluate(`(() => {
      const groups = [...document.querySelectorAll('#launcher-results [role="group"]')]
      const pinned = groups.find(group => group.querySelector('h2')?.textContent?.trim() === 'Pinned')
      return {
        pinned: pinned?.textContent?.includes('TockCoder') ?? false,
        headings: groups.map(group => group.querySelector('h2')?.textContent?.trim() ?? ''),
        search: document.getElementById('launcher-search') instanceof HTMLInputElement ? document.getElementById('launcher-search').value : '',
        status: document.getElementById('launcher-status')?.textContent ?? '',
        revision: document.documentElement.dataset.launcherResultRevision ?? '',
        options: [...document.querySelectorAll('#launcher-results [role="option"]')].map(option => option.textContent?.trim() ?? ''),
      }
    })()`),
    facts => facts.pinned === true,
  )
  assert.equal(pinFlowFacts.pinned, true)

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'Fixture Control Panel'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.textContent?.includes("Fixture Control Panel") ?? false'),
    selected => selected === true,
  )
  const excludedItemId = await launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.getAttribute("data-result-id")')
  assert.equal(typeof excludedItemId, 'string')
  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]'), true)
  assert.equal(await launcherConnection.clickSelector('#launcher-actions-menu [role="option"][aria-label^="Exclude from Search Results"]'), true)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => await window.dshDesktop?.launcher?.settings?.getSnapshot())()'),
    snapshot => Array.isArray(snapshot?.values?.['searchEngine.excludedItems']) && snapshot.values['searchEngine.excludedItems'].includes(excludedItemId),
  )
  await waitFor(
    () => launcherConnection.evaluate('document.getElementById("launcher-status")?.textContent ?? ""'),
    status => typeof status === 'string' && !status.endsWith('…'),
  )
  const excludedAfterAction = await waitFor(
    () => launcherConnection.evaluate(`(() => ({
      count: document.querySelectorAll('[data-result-id]').length,
      excluded: [...document.querySelectorAll('[data-result-id]')].some(node => node.getAttribute('data-result-id') === ${JSON.stringify(excludedItemId)}),
    }))()`),
    state => state.excluded === false,
  )
  assert.equal(excludedAfterAction.excluded, false)
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = ''
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  const excludeFlowFacts = await waitFor(
    () => launcherConnection.evaluate(`(() => ({
      excludedAbsent: ![...document.querySelectorAll('#launcher-results [role="option"]')].some(node => node.textContent?.includes('Fixture Control Panel')),
      pinned: [...document.querySelectorAll('#launcher-results [role="group"]')].find(group => group.querySelector('h2')?.textContent?.trim() === 'Pinned')?.textContent?.includes('TockCoder') ?? false,
    }))()`),
    facts => facts.excludedAbsent && facts.pinned,
  )
  assert.equal(excludeFlowFacts.excludedAbsent, true)
  assert.equal(excludeFlowFacts.pinned, true)

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'TockTutor'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  const typedSearchFacts = await waitFor(
    () => launcherConnection.evaluate(`(() => ({
      value: (document.getElementById('launcher-search') instanceof HTMLInputElement) ? document.getElementById('launcher-search').value : '',
      found: [...document.querySelectorAll('#launcher-results [role="option"]')].some(node => node.textContent?.includes('TockTutor')),
      headings: [...document.querySelectorAll('#launcher-results [role="group"] h2')].map(node => node.textContent?.trim() ?? ''),
    }))()`),
    facts => facts.found && facts.value === 'TockTutor',
  )
  assert.deepEqual(typedSearchFacts.headings, ['Pinned', 'Results'])
  assert.equal(typedSearchFacts.value, 'TockTutor')

  const workflowFixtureFacts = await launcherConnection.evaluate(`(async () => {
    const options = { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' }
    const response = await window.tockteamLauncher?.search('Fixture workflow', options)
    const item = [...(response?.before ?? []), ...(response?.after ?? [])].find(candidate => candidate.sourceExtension === 'Workflow')
    if (item === undefined) return { found: false }
    const actionId = item.defaultAction.actionId
    const serialized = JSON.stringify(item)
    const invoked = await window.tockteamLauncher?.invokeAction(actionId)
    let replay = false
    try { await window.tockteamLauncher?.invokeAction(actionId) } catch { replay = true }
    return {
      found: true,
      icon: item.imageKey ?? null,
      details: item.details ?? null,
      leaks: /(tockteam-workflow-fixture|example\\.com|fixture command|\\/tmp)/iu.test(serialized),
      invoked: invoked?.ok === true,
      replay,
    }
  })()`)
  assert.deepEqual(workflowFixtureFacts, { found: true, icon: 'workflow', details: process.platform === 'linux' ? 'fixture file, fixture url, run output' : 'fixture file, fixture url, fixture terminal, run output', leaks: false, invoked: true, replay: true })
  const workflowFixtureMarker = await waitFor(
    () => readFile(workflowFixtureMarkerPath, 'utf8').then(value => JSON.parse(value)).catch(() => null),
    marker => marker?.marker === 'tockteam-workflow-fixture-v1'
      && marker?.accepted === 1
      && marker?.confirmationAccepted === (process.platform === 'linux' ? 3 : 4)
      && marker?.forbiddenEffects === 0
      && JSON.stringify(marker?.order ?? []) === JSON.stringify(process.platform === 'linux' ? ['OpenFile', 'OpenUrl', 'ExecuteCommand'] : ['OpenFile', 'OpenUrl', 'OpenTerminal', 'ExecuteCommand']),
  )
  assert.deepEqual(workflowFixtureMarker.order, process.platform === 'linux' ? ['OpenFile', 'OpenUrl', 'ExecuteCommand'] : ['OpenFile', 'OpenUrl', 'OpenTerminal', 'ExecuteCommand'])
  const workflowExpiryActionId = await launcherConnection.evaluate(`(async () => {
    const response = await window.tockteamLauncher?.search('Fixture workflow', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const item = [...(response?.before ?? []), ...(response?.after ?? [])].find(candidate => candidate.sourceExtension === 'Workflow')
    return item?.defaultAction?.actionId ?? null
  })()`)
  assert.equal(typeof workflowExpiryActionId, 'string')
  await sleep(5_300)
  const workflowExpiry = await launcherConnection.evaluate(`(async () => await window.tockteamLauncher?.invokeAction(${JSON.stringify(workflowExpiryActionId)}))()`)
  assert.deepEqual(workflowExpiry, { ok: false, reason: 'expired' })
  const workflowTamper = await launcherConnection.evaluate(`(async () => {
    try { await window.tockteamLauncher?.invokeAction('launcher-action:tampered'); return false } catch { return true }
  })()`)
  assert.equal(workflowTamper, true)
  const workflowFixtureSetup = await workbenchConnection.evaluate(`(async () => {
    const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot()
    const current = snapshot?.values?.['extension[Workflow].workflows']
    if (!Array.isArray(current)) return false
    const decline = { id: 'workflow-decline', name: 'Decline workflow', requiresConfirmation: false, actions: [{ id: 'decline', handlerId: 'ExecuteCommand', name: 'fixture decline', args: { command: 'fixture decline' } }] }
    const cancel = { id: 'workflow-cancel', name: 'Cancel workflow', requiresConfirmation: false, actions: [{ id: 'cancel', handlerId: 'ExecuteCommand', name: 'fixture cancel', args: { command: 'fixture cancel' } }] }
    await window.dshDesktop?.launcher?.settings?.updateSetting('extension[Workflow].workflows', [...current, decline, cancel])
    return true
  })()`)
  assert.equal(workflowFixtureSetup, true)
  await showLauncherFromWorkbench(workbenchConnection)
  const workflowDeclined = await launcherConnection.evaluate(`(async () => {
    const response = await window.tockteamLauncher?.search('Decline workflow', { fuzziness: 0, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
    const item = [...(response?.before ?? []), ...(response?.after ?? [])].find(candidate => candidate.sourceExtension === 'Workflow')
    if (item === undefined) return false
    const result = await window.tockteamLauncher?.invokeAction(item.defaultAction.actionId)
    return result?.ok === true
  })()`)
  assert.equal(workflowDeclined, true)
  await showLauncherFromWorkbench(workbenchConnection)
  const workflowCancelSearch = await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'Cancel workflow'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  assert.equal(workflowCancelSearch, true)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.textContent?.includes("Cancel workflow") ?? false'),
    found => found === true,
  )
  const workflowCancelInvoked = await launcherConnection.clickSelector('#launcher-details button[aria-label^="Invoke workflow"]')
  assert.equal(workflowCancelInvoked, true)
  // Invocation consumes the action before delayed history persistence, so cancellation is
  // available during the fixture's 750ms recordSearch delay.
  await sleep(100)
  const workflowCancelUi = await launcherConnection.evaluate(`(() => ({
    cancel: document.querySelector('[data-testid="tocklauncher-cancel-workflow"]') !== null,
    searchDisabled: document.getElementById('launcher-search')?.matches(':disabled') ?? false,
  }))()`)
  assert.deepEqual(workflowCancelUi, { cancel: true, searchDisabled: true })
  const workflowCancelClicked = await launcherConnection.clickSelector('[data-testid="tocklauncher-cancel-workflow"]')
  assert.equal(workflowCancelClicked, true)
  await waitFor(
    () => launcherConnection.evaluate('document.getElementById("launcher-status")?.textContent ?? ""'),
    status => status === 'Workflow canceled.',
  )
  await workbenchConnection.evaluate(`(async () => { await window.dshDesktop?.syncLauncherLocale('en-US') })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.getElementById("launcher-search")?.matches(":disabled") ?? true'),
    disabled => disabled === false,
  )
  const workflowFixtureAfterCancel = await waitFor(
    () => readFile(workflowFixtureMarkerPath, 'utf8').then(value => JSON.parse(value)).catch(() => null),
    marker => marker?.marker === 'tockteam-workflow-fixture-v1' && marker?.accepted === 1 && marker?.declined === 1 && marker?.canceled === 1 && marker?.confirmationDeclined === 1 && marker?.confirmationCanceled === 1 && marker?.forbiddenEffects === 0
      && JSON.stringify(marker?.order ?? []) === JSON.stringify(process.platform === 'linux' ? ['OpenFile', 'OpenUrl', 'ExecuteCommand'] : ['OpenFile', 'OpenUrl', 'OpenTerminal', 'ExecuteCommand']),
  )
  assert.equal(workflowFixtureAfterCancel.forbiddenEffects, 0)
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('window.hideWindowOn', ['afterInvocation', 'escapePressed'])
  })()`)
  await showLauncherFromWorkbench(workbenchConnection)

  const networkStaticFacts = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const items = [...(result?.before ?? []), ...(result?.after ?? [])]
    const deepL = items.find(item => item.sourceExtension === 'DeeplTranslator')
    const web = items.find(item => item.sourceExtension === 'WebSearch')
    return {
      deepL: deepL?.name ?? null,
      web: web?.name ?? null,
      deepLAction: deepL?.defaultAction?.actionId ?? null,
      webAction: web?.defaultAction?.actionId ?? null,
      error: result?.status?.lastError ?? null,
    }
  })()`)
  assert.deepEqual(networkStaticFacts, { deepL: 'DeepL Translator', web: 'Google', deepLAction: networkStaticFacts.deepLAction, webAction: networkStaticFacts.webAction, error: null })
  assert.equal(typeof networkStaticFacts.deepLAction, 'string')
  assert.equal(typeof networkStaticFacts.webAction, 'string')

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'Google'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector("#launcher-details button[aria-label^=\\"Search Google\\"]") !== null'),
    found => found === true,
  )
  const networkToolClicked = await launcherConnection.clickSelector('#launcher-details button[aria-label^="Search Google"]')
  assert.equal(networkToolClicked, true)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[aria-label="Web Search tool"]\') !== null'),
    found => found === true,
  )
  const networkToolFacts = await launcherConnection.evaluate(`(() => ({
    disclosure: document.querySelector('[aria-label="Web Search tool"]')?.textContent?.includes('Google or DuckDuckGo') ?? false,
    input: document.querySelector('[aria-label="Search Term"]')?.getAttribute('maxlength'),
    statusRole: document.querySelector('[aria-label="Web Search tool"] [role="status"]')?.getAttribute('aria-live'),
    resultsRole: document.querySelector('[aria-label="Web Search results"]')?.getAttribute('role'),
    closeLabel: document.querySelector('[aria-label="Close Web Search tool"]')?.getAttribute('aria-label'),
    asset: document.querySelector('[aria-label="Web Search tool"] img')?.getAttribute('src') ?? null,
  }))()`)
  assert.deepEqual(networkToolFacts, { disclosure: true, input: '480', statusRole: 'polite', resultsRole: 'list', closeLabel: 'Close Web Search tool', asset: networkToolFacts.asset })
  assert.match(networkToolFacts.asset, /launcher-assets\/web-search\./u)
  await launcherConnection.evaluate(`(() => {
    const input = document.querySelector('[aria-label="Search Term"]')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'fixture'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[aria-label="Web Search results"]\')?.textContent?.includes("fixture latest") ?? false'),
    found => found === true,
  )
  await launcherConnection.evaluate(`(() => {
    const input = document.querySelector('[aria-label="Search Term"]')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'error'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`(() => ({
      message: document.querySelector('[aria-label="Web Search tool"] [role="status"]')?.textContent ?? '',
      tone: document.querySelector('[aria-label="Web Search tool"] [role="status"]')?.getAttribute('data-tone') ?? null,
    }))()`),
    state => state.message === 'Network provider is unavailable.' && state.tone === 'error',
  )
  await launcherConnection.evaluate(`(() => {
    const input = document.querySelector('[aria-label="Search Term"]')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'fixture'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[aria-label="Web Search results"]\')?.textContent?.includes("fixture latest") ?? false'),
    found => found === true,
  )
  assert.equal(await launcherConnection.clickSelector('[aria-label="Search Term"]'), true)
  await launcherConnection.pressKey('Escape')
  await waitFor(() => launcherConnection.evaluate(`({
    closed: document.querySelector('[aria-label="Web Search tool"]') === null,
    launcherVisible: document.body.dataset.launcherReady === 'true',
    focused: document.activeElement?.id === 'launcher-search',
  })`), state => state.closed && state.launcherVisible && state.focused)
  assert.equal((await workbenchConnection.evaluate('window.dshDesktop?.launcher?.getState()'))?.visible, true)

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'DeepL Translator'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector("#launcher-details button[aria-label^=\\"Open DeepL Translator\\"]") !== null'),
    found => found === true,
  )
  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-label^="Open DeepL Translator"]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector(\'[aria-label="DeepL Translator tool"]\') !== null'), found => found === true)
  const deepLToolFacts = await launcherConnection.evaluate(`(() => ({
    input: document.querySelector('[aria-label="DeepL Translator tool"] [aria-label="Text to Translate"]')?.getAttribute('maxlength'),
    statusRole: document.querySelector('[aria-label="DeepL Translator tool"] [role="status"]')?.getAttribute('aria-live'),
    resultsRole: document.querySelector('[aria-label="DeepL Translator results"]')?.getAttribute('role'),
  }))()`)
  assert.deepEqual(deepLToolFacts, { input: '480', statusRole: 'polite', resultsRole: 'list' })
  await launcherConnection.evaluate(`(() => {
    const input = document.querySelector('[aria-label="Text to Translate"]')
    if (!(input instanceof HTMLTextAreaElement)) return false
    input.value = 'fixture multiline'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelector(\'[aria-label="DeepL Translator results"]\')?.textContent?.includes("Fixture translation") ?? false'),
    found => found === true,
  )
  const deepLCopy = await launcherConnection.clickSelector('[aria-label="DeepL Translator results"] li button')
  assert.equal(deepLCopy, true)
  await waitFor(
    () => launcherConnection.evaluate('document.activeElement?.getAttribute("aria-label")'),
    label => label === 'Text to Translate' || label === 'Actions for Fixture translation' || label === 'Fixture translation — Copy translation',
  )
  assert.equal(await launcherConnection.clickSelector('[aria-label="Close DeepL Translator tool"]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector(\'[aria-label="DeepL Translator tool"]\') === null && document.activeElement?.id === "launcher-search"'), restored => restored === true)

  const networkActionFacts = await launcherConnection.evaluate(`(async () => {
    const options = { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' }
    const deepL = await window.tockteamLauncher?.search('tockteam:deepl:hello', options)
    const translation = [...(deepL?.before ?? []), ...(deepL?.after ?? [])].find(item => item.sourceExtension === 'DeeplTranslator')
    const copy = translation?.defaultAction?.actionId === undefined ? null : await window.tockteamLauncher?.invokeAction(translation.defaultAction.actionId)
    const custom = await window.tockteamLauncher?.search('wiki fixture', options)
    const customItem = [...(custom?.before ?? []), ...(custom?.after ?? [])].find(item => item.sourceExtension === 'CustomWebSearch')
    const customOpen = customItem?.defaultAction?.actionId === undefined ? null : await window.tockteamLauncher?.invokeAction(customItem.defaultAction.actionId)
    const first = await window.tockteamLauncher?.search('tockteam:web-search:first', options)
    const staleId = [...(first?.before ?? []), ...(first?.after ?? [])].find(item => item.sourceExtension === 'WebSearch')?.defaultAction?.actionId
    await window.tockteamLauncher?.search('tockteam:web-search:second', options)
    let staleReplay = false
    if (staleId !== undefined) {
      try { await window.tockteamLauncher?.invokeAction(staleId) } catch { staleReplay = true }
    }
    const latest = await window.tockteamLauncher?.search('tockteam:web-search:fixture', options)
    const latestItem = [...(latest?.before ?? []), ...(latest?.after ?? [])].find(item => item.sourceExtension === 'WebSearch')
    const open = latestItem?.defaultAction?.actionId === undefined ? null : await window.tockteamLauncher?.invokeAction(latestItem.defaultAction.actionId)
    return {
      copy: copy?.ok === true,
      translation: translation?.name ?? null,
      customDetails: customItem?.details ?? null,
      customOpen: customOpen?.ok === true,
      webDetails: latestItem?.details ?? null,
      open: open?.ok === true,
      staleReplay,
      status: latest?.status?.lastError ?? null,
      secretVisible: JSON.stringify({ deepL, translation, latest })?.includes('test-key') ?? false,
    }
  })()`)
  assert.deepEqual(networkActionFacts, {
    copy: true,
    translation: 'Fixture translation',
    customDetails: 'https://en.wikipedia.org/wiki/fixture',
    customOpen: true,
    webDetails: 'https://google.com/search?q=fixture&hl=en-us',
    open: true,
    staleReplay: true,
    status: null,
    secretVisible: false,
  })
  const defaultBrowserFixtureFacts = await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.browser.useDefaultWebBrowser', true)
    return (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.customBrowserStatus ?? null
  })()`)
  assert.equal(defaultBrowserFixtureFacts, 'active')
  const defaultBrowserOpen = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('tockteam:web-search:default', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const item = [...(result?.before ?? []), ...(result?.after ?? [])].find(candidate => candidate.sourceExtension === 'WebSearch')
    return item?.defaultAction?.actionId === undefined ? false : (await window.tockteamLauncher?.invokeAction(item.defaultAction.actionId))?.ok === true
  })()`)
  assert.equal(defaultBrowserOpen, true)
  await openLauncherSettingsPage(workbenchConnection, 'general')
  const browserRevokeClicked = await workbenchConnection.clickSelector('[data-testid="tockteam-custom-browser-revoke"]')
  assert.equal(browserRevokeClicked, true)
  const revokedBrowser = await waitFor(
    () => workbenchConnection.evaluate(`(async () => {
      const snapshot = await window.dshDesktop?.launcher?.settings?.getSnapshot()
      const statusNode = document.querySelector('[data-testid="tocklauncher-settings"] > p[role="status"]')
      const snapshotText = JSON.stringify(snapshot ?? {})
      const revokeButton = document.querySelector('[data-testid="tockteam-custom-browser-revoke"]')
      return {
        status: snapshot?.customBrowserStatus ?? null,
        statusText: statusNode?.textContent ?? '',
        pathHidden: !(document.body.textContent ?? '').includes('TockTeam Fixture Browser.app'),
        privateSnapshot: !/(Fixture Browser|customWebBrowserName|executableFilePath|parentRealPath|"dev"|"ino")/iu.test(snapshotText),
        focus: document.activeElement === revokeButton || document.activeElement === document.querySelector('[data-testid="tockteam-custom-browser-choose"]'),
        statusSemantics: statusNode?.getAttribute('aria-live') === 'polite',
      }
    })()`),
    facts => facts.status === 'none' && facts.statusText === 'Custom browser revocation complete.' && facts.pathHidden && facts.privateSnapshot && facts.statusSemantics,
  )
  assert.equal(revokedBrowser.status, 'none')
  assert.equal(revokedBrowser.statusText, 'Custom browser revocation complete.')
  assert.equal(revokedBrowser.pathHidden, true)
  assert.equal(revokedBrowser.privateSnapshot, true)
  assert.equal(revokedBrowser.focus, true)
  assert.equal(revokedBrowser.statusSemantics, true)
  await closeSettingsWithDraft(workbenchConnection)
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.browser.useDefaultWebBrowser', false)
  })()`)
  const browserNoGrantAction = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('tockteam:web-search:after-revoke', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const item = [...(result?.before ?? []), ...(result?.after ?? [])].find(candidate => candidate.sourceExtension === 'WebSearch')
    if (item?.defaultAction?.actionId === undefined) return false
    try { await window.tockteamLauncher?.invokeAction(item.defaultAction.actionId); return false } catch { return true }
  })()`)
  assert.equal(browserNoGrantAction, true)

  const browserFixtureMarker = await waitFor(
    () => readFile(browserFixtureMarkerPath, 'utf8').then(value => JSON.parse(value)).catch(() => null),
    marker => marker?.marker === 'tockteam-browser-fixture-v1'
      && marker?.picker === 1
      && marker?.selected === 1
      && marker?.revoked === 1
      && marker?.custom?.count === 2
      && marker?.default?.count === 1
      && marker?.forbiddenEffects === 0,
  )
  assert.deepEqual(browserFixtureMarker, {
    custom: { count: 2, urls: ['https://en.wikipedia.org/wiki/fixture', 'https://google.com/search?q=fixture&hl=en-us'] },
    default: { count: 1, urls: ['https://google.com/search?q=default&hl=en-us'] },
    forbiddenEffects: 0,
    marker: 'tockteam-browser-fixture-v1',
    picker: 1,
    revoked: 1,
    selected: 1,
  })
  const discoveryFacts = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('fixture', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const item = result?.after.find(candidate => candidate.sourceExtension === 'ApplicationSearch')
    return {
      found: item?.name ?? null,
      imageKey: item?.imageKey ?? null,
      hasDefaultAction: item?.defaultAction?.actionId !== undefined,
      hasCopyAction: item?.additionalActions?.some(action => action.description.includes('Copy file path')) ?? false,
      defaultActionId: item?.defaultAction?.actionId ?? null,
      copyActionId: item?.additionalActions?.find(action => action.description.includes('Copy file path'))?.actionId ?? null,
    }
  })()`)
  assert.equal(discoveryFacts.found, 'TockTeam Fixture')
  assert.equal(discoveryFacts.imageKey, 'application-macos')
  assert.equal(discoveryFacts.hasDefaultAction, true)
  assert.equal(discoveryFacts.hasCopyAction, true)
  // The OS adapter records successful reveals of this test file without opening Finder.
  const checkFileReveals = async expected => {
    const marker = await waitFor(
      () => readFile(fixtureMarkerPath, 'utf8').then(value => JSON.parse(value)).catch(() => null),
      value => value?.acceptedEffects?.fileReveals >= expected || value?.forbiddenEffects > 0,
    )
    assert.equal(marker.forbiddenEffects, 0)
    assert.equal(marker.acceptedEffects.fileReveals, expected)
  }
  const discoveryCoverageFacts = await launcherConnection.evaluate(`(async () => {
    const options = { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' }
    const all = async term => {
      const result = await window.tockteamLauncher?.search(term, options)
      return [...(result?.before ?? []), ...(result?.after ?? [])]
    }
    const invoke = async action => action === undefined ? false : (await window.tockteamLauncher?.invokeAction(action.actionId))?.ok === true
    const bookmark = (await all('TockTeam Fixture Bookmark')).find(item => item.sourceExtension === 'BrowserBookmarks')
    const bookmarkCopied = await invoke(bookmark?.additionalActions?.find(action => action.description.includes('Copy URL')))
    const fileSearch = (await all('tockteam:file-search:fixture')).find(item => item.sourceExtension === 'FileSearch')
    const fileRevealed = await invoke(fileSearch?.additionalActions?.[0])
    const currency = (await all('10 usd in eur')).find(item => item.sourceExtension === 'CurrencyConversion')
    const currencyCopied = await invoke(currency?.defaultAction)
    const jetbrains = (await all('TockTeam Fixture Project')).find(item => item.sourceExtension === 'JetBrainsToolbox')
    const jetbrainsInvoked = await invoke(jetbrains?.defaultAction)
    const vscode = (await all('vscode TockTeam Fixture')).find(item => item.sourceExtension === 'VSCode')
    const vscodeInvoked = await invoke(vscode?.defaultAction)
    return {
      bookmark: bookmark?.name ?? null,
      bookmarkCopied,
      currency: currency?.name ?? null,
      currencyCopied,
      fileSearch: fileSearch?.name ?? null,
      fileRevealed,
      jetbrains: jetbrains?.name ?? null,
      jetbrainsInvoked,
      vscode: vscode?.name ?? null,
      vscodeInvoked,
    }
  })()`)
  assert.deepEqual(discoveryCoverageFacts, {
    bookmark: 'TockTeam Fixture Bookmark',
    bookmarkCopied: true,
    currency: '9.00 EUR',
    currencyCopied: true,
    fileSearch: 'tockteam-file-search-fixture.txt',
    fileRevealed: true,
    jetbrains: 'TockTeam Fixture Project',
    jetbrainsInvoked: true,
    vscode: 'TockTeam Fixture VS Code',
    vscodeInvoked: true,
  })
  await checkFileReveals(1)
  const copiedFixturePath = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('fixture', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const item = result?.after.find(candidate => candidate.sourceExtension === 'ApplicationSearch')
    const action = item?.additionalActions?.find(candidate => candidate.description.includes('Copy file path'))
    if (action === undefined) return false
    const outcome = await window.tockteamLauncher?.invokeAction(action.actionId)
    return outcome?.ok === true
  })()`)
  assert.equal(copiedFixturePath, true)
  const fixtureMoved = `${discoveryApplication}.moved`
  await rename(discoveryApplication, fixtureMoved)
  const staleFixtureAction = await launcherConnection.evaluate(`(async actionId => {
    try { await window.tockteamLauncher?.invokeAction(actionId); return false } catch { return true }
  })(${JSON.stringify(discoveryFacts.defaultActionId)})`)
  assert.equal(staleFixtureAction, true)
  await rename(fixtureMoved, discoveryApplication)

  const simpleSearchFacts = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('tockteam-file-search-fixture', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const item = result?.after.find(candidate => candidate.sourceExtension === 'SimpleFileSearch')
    return {
      found: item?.name ?? null,
      imageKey: item?.imageKey ?? null,
      defaultActionId: item?.defaultAction?.actionId ?? null,
      revealActionId: item?.additionalActions?.find(action => action.description.includes('Show in'))?.actionId ?? null,
    }
  })()`)
  assert.equal(simpleSearchFacts.found, 'tockteam-file-search-fixture.txt')
  assert.equal(simpleSearchFacts.imageKey, 'simple-file-search-macos')
  assert.equal(typeof simpleSearchFacts.defaultActionId, 'string')
  assert.equal(typeof simpleSearchFacts.revealActionId, 'string')
  const simpleFileMoved = `${simpleSearchFile}.moved`
  await rename(simpleSearchFile, simpleFileMoved)
  const staleSimpleAction = await launcherConnection.evaluate(`(async actionId => {
    try { await window.tockteamLauncher?.invokeAction(actionId); return false } catch { return true }
  })(${JSON.stringify(simpleSearchFacts.defaultActionId)})`)
  assert.equal(staleSimpleAction, true)
  await rename(simpleFileMoved, simpleSearchFile)
  const freshSimpleReveal = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('tockteam-file-search-fixture', { fuzziness: 0, maxSearchResultItems: 200, searchEngineId: 'fuzzysort' })
    const item = result?.after.find(candidate => candidate.sourceExtension === 'SimpleFileSearch')
    const action = item?.additionalActions?.find(candidate => candidate.description.includes('Show in'))
    if (action === undefined) return false
    const outcome = await window.tockteamLauncher?.invokeAction(action.actionId)
    return outcome?.ok === true
  })()`)
  assert.equal(freshSimpleReveal, true)
  await checkFileReveals(2)

  await showLauncherFromWorkbench(workbenchConnection)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === true,
  )
  const localSearch = async (term, expected) => {
    await launcherConnection.evaluate(`(() => {
      const input = document.getElementById('launcher-search')
      if (!(input instanceof HTMLInputElement)) return false
      input.value = ${JSON.stringify(term)}
      input.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    })()`)
    await waitFor(
      () => launcherConnection.evaluate(`document.body.textContent?.includes(${JSON.stringify(expected)}) ?? false`),
      found => found === true,
    )
    await sleep(500)
  }
  await localSearch('race-local-prefix TockTeam', 'VG9ja1RlYW0=')
  await localSearch('2 + 2', '4')
  await localSearch('rebeccapurple', '#663399')
  await localSearch('pw', 'Generated password')
  const passwordLengths = await launcherConnection.evaluate(`([...document.querySelectorAll('[data-result-id]')].filter(node => node.textContent?.includes('Generated password')).map(node => node.querySelector('strong')?.textContent?.length ?? 0))`)
  assert.equal(passwordLengths.length >= 5, true)
  assert.equal(passwordLengths.every(length => length === 24), true)
  await localSearch('qfj {"answer":42}', '"answer": 42')
  await localSearch('Search files', 'Search Files')
  const fileSearchToolClicked = await launcherConnection.clickSelector('#launcher-details button[aria-label^="Search Files"]')
  assert.equal(fileSearchToolClicked, true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[aria-label=\\"File Search Tool\\"]") !== null'), found => found === true)
  assert.equal(await launcherConnection.evaluate('document.querySelector("[aria-label=\\"File Search Input\\"]") !== null'), true)
  await launcherConnection.evaluate(`(() => {
    const input = document.querySelector('[aria-label="File Search Input"]')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'fixture'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[data-file-search-result-id]") !== null'), found => found === true)
  await launcherConnection.pressKey('Delete', PRIMARY_MODIFIER)
  assert.equal(await launcherConnection.evaluate('document.querySelector("[aria-label=\\"File Search Tool\\"]") !== null'), true)
  assert.equal(await launcherConnection.clickSelector('[data-file-search-result-id]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[data-file-search-result-id]")?.getAttribute("aria-expanded") === "true"'), open => open === true)
  const fileSearchMenuItemClicked = await launcherConnection.clickSelector('[aria-label^="Show in Finder"]')
  assert.equal(fileSearchMenuItemClicked, true)
  await checkFileReveals(3)
  await waitFor(
    () => launcherConnection.evaluate(`({
      menuOpen: document.querySelector('[data-file-search-result-id]')?.getAttribute('aria-expanded') === 'true',
      toolOpen: document.querySelector('[aria-label="File Search Tool"]') !== null,
      focusedToggle: document.activeElement?.getAttribute('data-file-search-result-id') !== null,
    })`),
    state => state.menuOpen === false && state.toolOpen && state.focusedToggle,
  )
  assert.equal(await launcherConnection.clickSelector('[data-file-search-result-id]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[data-file-search-result-id]")?.getAttribute("aria-expanded") === "true"'), open => open === true)
  await launcherConnection.pressKey('Escape')
  await waitFor(
    () => launcherConnection.evaluate(`({
      menuOpen: document.querySelector('[data-file-search-result-id]')?.getAttribute('aria-expanded') === 'true',
      toolOpen: document.querySelector('[aria-label="File Search Tool"]') !== null,
      focusedToggle: document.activeElement?.getAttribute('data-file-search-result-id') !== null,
    })`),
    state => state.menuOpen === false && state.toolOpen && state.focusedToggle,
  )
  assert.equal(await launcherConnection.clickSelector('[data-file-search-result-id]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[data-file-search-result-id]")?.getAttribute("aria-expanded") === "true"'), open => open === true)
  await launcherConnection.clickAt(2, 2)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[data-file-search-result-id]")?.getAttribute("aria-expanded") === "false" && document.activeElement?.getAttribute("data-file-search-result-id") !== null'), closed => closed === true)
  await checkFileReveals(3)
  assert.equal(await launcherConnection.clickSelector('[aria-label="Close File Search Tool"]'), true)
  await waitFor(() => launcherConnection.evaluate(`({ closed: document.querySelector('[aria-label="File Search Tool"]') === null, focused: document.activeElement?.id === 'launcher-search', historyHidden: document.getElementById('launcher-history')?.hidden === true, historyExpanded: document.getElementById('launcher-history-toggle')?.getAttribute('aria-expanded') })`), state => state.closed && state.focused && state.historyHidden && state.historyExpanded === 'false')
  await localSearch('qfj {"answer":42}', '"answer": 42')

  const copyClicked = await launcherConnection.clickSelector('#launcher-details button[aria-label^="Copy result to clipboard"]')
  assert.equal(copyClicked, true)
  await waitFor(() => launcherConnection.evaluate('document.activeElement?.id'), id => id === 'launcher-search')

  const openLocalTool = async (term, label, input, output, check) => {
    await localSearch(term, label)
    const selectedLocalItem = await launcherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.getAttribute(\'data-result-id\') ?? null')
    assert.equal(selectedLocalItem, `ueli-local:${label === 'Base64 Conversion' ? 'Base64Conversion' : label === 'Rowland Text Editor' ? 'RowlandTextEditor' : 'UuidGenerator'}`)
    const clicked = await launcherConnection.clickSelector(`#launcher-details button[aria-label^=${JSON.stringify(`Open ${label}`)}]`)
    assert.equal(clicked, true)
    await waitFor(() => launcherConnection.evaluate(`document.querySelector('[aria-label=${JSON.stringify(`${label} Tool`)}]') !== null`), found => found === true)
    const inputs = input === undefined ? [] : Array.isArray(input) ? input : [input]
    for (const controlInput of inputs) await launcherConnection.evaluate(`(() => {
      const control = document.querySelector(${JSON.stringify(controlInput.selector)})
      if (!(control instanceof HTMLInputElement || control instanceof HTMLTextAreaElement)) return false
      control.value = ${JSON.stringify(controlInput.value)}
      control.dispatchEvent(new Event('input', { bubbles: true }))
      return true
    })()`)
    if (output !== undefined) await waitFor(() => launcherConnection.evaluate(`document.querySelector(${JSON.stringify(output.selector)})?.value ?? ''`), value => value === output.value)
    if (check !== undefined) assert.equal(await launcherConnection.evaluate(check), true)
    const closed = await launcherConnection.clickSelector(`[aria-label=${JSON.stringify(`Close ${label} Tool`)}]`)
    assert.equal(closed, true)
    await waitFor(() => launcherConnection.evaluate(`document.querySelector('[aria-label=${JSON.stringify(`${label} Tool`)}]') === null && document.activeElement?.id === 'launcher-search'`), restored => restored === true)
  }
  await openLocalTool('Base64 Conversion', 'Base64 Conversion', { selector: '[aria-label="Base64 Input"]', value: 'TockTeam' }, { selector: '[aria-label="Base64 Output"]', value: 'VG9ja1RlYW0=' })
  await openLocalTool('Rowland Text Editor', 'Rowland Text Editor', [
    { selector: '[aria-label="Rowland Input"]', value: 'Hello\tWorld' },
    { selector: '[aria-label="Rowland Pattern"]', value: '$0 $1' },
  ], { selector: '[aria-label="Rowland Output"]', value: 'Hello World' })
  await openLocalTool('UUID / GUID Generator', 'UUID / GUID Generator', undefined, undefined, `(() => {
    const output = document.querySelector('[aria-label="Generated UUIDs"]')
    const lines = output instanceof HTMLTextAreaElement ? output.value.split(String.fromCharCode(10)) : []
    return lines.length === 10 && lines.every(value => /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(value))
  })()`)
  await localSearch('Base64 Conversion', 'Base64 Conversion')
  assert.equal(await launcherConnection.doubleClickSelector('[data-result-id][aria-selected="true"]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[aria-label=\\"Base64 Conversion Tool\\"]") !== null'), found => found === true)
  assert.equal(await launcherConnection.clickSelector('[aria-label="Close Base64 Conversion Tool"]'), true)
  await waitFor(() => launcherConnection.evaluate('document.querySelector("[aria-label=\\"Base64 Conversion Tool\\"]") === null'), closed => closed === true)

  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.searchHistory.enabled', false)
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.searchHistory.enabled', true)
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.maxResultLength', 1)
  })()`)
  await showLauncherFromWorkbench(workbenchConnection)

  const effectiveSearchCount = await launcherConnection.evaluate(`(async () => {
    const result = await window.tockteamLauncher?.search('', {
      fuzziness: 0,
      maxSearchResultItems: 200,
      searchEngineId: 'fuzzysort',
    })
    return (result?.before.length ?? 0) + (result?.after.length ?? 0)
  })()`)
  assert.equal(effectiveSearchCount, 1)

  const emptyHistoryOpened = await launcherConnection.clickSelector('#launcher-history-toggle')
  assert.equal(emptyHistoryOpened, true)
  const emptyHistory = await launcherConnection.evaluate(`(() => {
    const item = document.querySelector('#launcher-history [role="menuitem"]')
    return {
      focusable: item instanceof HTMLElement && item.tabIndex >= 0,
      focused: item === document.activeElement,
      label: item?.textContent,
      role: item?.getAttribute('role'),
    }
  })()`)
  assert.deepEqual(emptyHistory, { focusable: true, focused: true, label: 'No Recent Searches', role: 'menuitem' })
  await launcherConnection.evaluate(`(() => {
    document.getElementById('launcher-history')?.dispatchEvent(new KeyboardEvent('keydown', {
      bubbles: true,
      cancelable: true,
      key: 'Escape',
    }))
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`({
      historyHidden: document.getElementById('launcher-history')?.hidden,
      focused: document.activeElement?.id,
    })`),
    state => state.historyHidden === true && state.focused === 'launcher-search',
  )
  assert.equal((await workbenchConnection.evaluate('window.dshDesktop?.launcher?.getState()'))?.visible, true)

  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'coder'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate(`([...document.querySelectorAll('[data-result-id]')].some(node => node.textContent?.includes('TockCoder')))`) ,
    found => found === true,
  )
  const selectedAfterSearch = await launcherConnection.evaluate(`(() => {
    const selected = document.querySelector('[data-result-id][aria-selected="true"]')
    return {
      selected: selected?.textContent?.includes('TockCoder'),
      styled: selected?.classList.contains('launcher-command-row') === true && getComputedStyle(selected).backgroundColor !== 'rgba(0, 0, 0, 0)',
    }
  })()`)
  assert.deepEqual(selectedAfterSearch, { selected: true, styled: true })

  const actionMenuOpened = await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]')
  await waitFor(
    () => launcherConnection.evaluate(`document.activeElement?.matches('#launcher-actions-menu [role="combobox"]') === true`),
    open => open === true,
  )
  assert.equal(actionMenuOpened, true)
  await launcherConnection.pressKey('End')
  const actionMenuEnd = await launcherConnection.evaluate(`document.activeElement?.getAttribute('aria-activedescendant') === document.querySelector('#launcher-actions-menu [role="option"]:last-of-type')?.id`)
  assert.equal(actionMenuEnd, true)
  await launcherConnection.pressKey('Home')
  const actionMenuHome = await launcherConnection.evaluate(`document.activeElement?.getAttribute('aria-activedescendant') === document.querySelector('#launcher-actions-menu [role="option"]:first-of-type')?.id`)
  assert.equal(actionMenuHome, true)
  await launcherConnection.pressKey('Tab')
  await waitFor(
    () => launcherConnection.evaluate(`({ menuOpen: document.querySelector('#launcher-actions-menu') !== null, focused: document.activeElement?.id })`),
    state => state.menuOpen === false && state.focused === 'launcher-search',
  )
  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]'), true)
  await launcherConnection.pressKey('Escape')
  await waitFor(
    () => launcherConnection.evaluate(`({
      menuOpen: document.querySelector('#launcher-actions-menu') !== null,
      focused: document.activeElement?.id,
    })`),
    state => state.menuOpen === false && state.focused === 'launcher-search',
  )
  assert.equal((await workbenchConnection.evaluate('window.dshDesktop?.launcher?.getState()'))?.visible, true)
  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]'), true)
  const actionAriaFacts = await launcherConnection.evaluate(`(() => {
    const toggle = document.querySelector('#launcher-details button[aria-controls="launcher-actions-menu"]')
    const first = document.querySelector('#launcher-actions-menu [role="option"]')
    return {
      defaultShortcut: first?.getAttribute('aria-keyshortcuts'),
      toggleShortcut: toggle?.getAttribute('aria-keyshortcuts'),
    }
  })()`)
  assert.deepEqual(actionAriaFacts, { defaultShortcut: 'Enter', toggleShortcut: process.platform === 'darwin' ? 'Meta+K' : 'Control+K' })
  await launcherConnection.pressKey('k', PRIMARY_MODIFIER)
  await waitFor(
    () => launcherConnection.evaluate(`({ open: document.querySelector('#launcher-actions-menu') !== null, focused: document.activeElement?.id })`),
    state => state.open === false && state.focused === 'launcher-search',
  )
  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]'), true)
  await launcherConnection.pressKey('l', PRIMARY_MODIFIER)
  await waitFor(
    () => launcherConnection.evaluate(`({ open: document.querySelector('#launcher-actions-menu') !== null, focused: document.activeElement?.id })`),
    state => state.open === false && state.focused === 'launcher-search',
  )
  const zoomFacts = []
  for (const scale of [1, 2, 4]) {
    await launcherConnection.call('Emulation.setDeviceMetricsOverride', { width: Math.floor(750 / scale), height: Math.floor(475 / scale), deviceScaleFactor: 1, mobile: false })
    await launcherConnection.call('Emulation.setPageScaleFactor', { pageScaleFactor: scale })
    await sleep(50)
    zoomFacts.push(await launcherConnection.evaluate(`({ scale: ${scale}, width: innerWidth, horizontalOverflow: document.documentElement.scrollWidth > innerWidth })`))
  }
  assert.equal(zoomFacts.every(fact => fact.horizontalOverflow === false), true)
  await launcherConnection.call('Emulation.clearDeviceMetricsOverride')
  await launcherConnection.call('Emulation.setPageScaleFactor', { pageScaleFactor: 1 })
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.maxResultLength', 50)
  })()`)
  await launcherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  await waitFor(() => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'), visible => visible === false)
  await showLauncherFromWorkbench(workbenchConnection)
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'fixture'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('document.querySelectorAll("[data-result-id]").length'),
    count => count > 1,
  )
  await launcherConnection.call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] })
  await launcherConnection.evaluate(`(() => {
    const calls = []
    window.__tockteamScrollCalls = calls
    window.__tockteamOriginalScrollIntoView = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function(options) { calls.push(options?.behavior ?? null) }
    return true
  })()`)
  await sleep(50)
  await launcherConnection.pressKey('ArrowDown')
  await waitFor(
    () => launcherConnection.evaluate('window.__tockteamScrollCalls?.length ?? 0'),
    count => count > 0,
  )
  const reducedMotionFacts = await launcherConnection.evaluate('({ reduced: matchMedia("(prefers-reduced-motion: reduce)").matches, scroll: getComputedStyle(document.querySelector("#launcher-results")).scrollBehavior, calls: window.__tockteamScrollCalls })')
  assert.equal(reducedMotionFacts.reduced, true)
  assert.equal(reducedMotionFacts.scroll, 'auto')
  assert.equal(reducedMotionFacts.calls.every(behavior => behavior === 'instant'), true)
  await launcherConnection.evaluate(`(() => {
    Element.prototype.scrollIntoView = window.__tockteamOriginalScrollIntoView
    delete window.__tockteamOriginalScrollIntoView
    delete window.__tockteamScrollCalls
  })()`)
  await launcherConnection.call('Emulation.setEmulatedMedia', { features: [] })
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.maxResultLength', 1)
  })()`)

  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]'), true)
  assert.equal(await launcherConnection.clickSelector('[data-result-id]'), true)
  const rowFocusRestored = await launcherConnection.evaluate(`(() => document.activeElement?.id === 'launcher-search' && document.querySelector('#launcher-actions-menu') === null)()`)
  assert.equal(rowFocusRestored, true)

  assert.equal(await launcherConnection.clickSelector('#launcher-details button[aria-controls="launcher-actions-menu"]'), true)
  assert.equal(await launcherConnection.clickSelector('#launcher-history-toggle'), true)
  const popupState = await launcherConnection.evaluate(`(() => ({
    historyOpen: document.getElementById('launcher-history')?.hidden === false,
    actionMenuOpen: document.querySelector('#launcher-actions-menu') !== null,
  }))()`)
  assert.deepEqual(popupState, { historyOpen: true, actionMenuOpen: false })
  await launcherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )

  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('window.hideWindowOn', ['blur', 'afterInvocation'])
  })()`)
  const resetShow = await showLauncherFromWorkbench(workbenchConnection)
  assert.equal(resetShow?.visible, true)
  await waitFor(
    () => launcherConnection.evaluate(`({
      focused: document.activeElement?.id,
      historyHidden: document.getElementById('launcher-history')?.hidden,
      actionMenuOpen: document.querySelector('#launcher-actions-menu') !== null,
    })`),
    state => state.focused === 'launcher-search' && state.historyHidden === true && state.actionMenuOpen === false,
  )
  const ordinaryEscape = await launcherConnection.evaluate(`(() => {
    const search = document.getElementById('launcher-search')
    if (!(search instanceof HTMLInputElement)) return false
    search.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'Escape' }))
    return true
  })()`)
  assert.equal(ordinaryEscape, true)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === true,
  )
  await launcherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )

  const invokedShow = await showLauncherFromWorkbench(workbenchConnection)
  assert.equal(invokedShow?.visible, true)
  pages = await waitFor(
    () => electronPages(port),
    current => current.filter(page => page.title === 'TockLauncher').length === 1,
  )
  launcher = pages.find(page => page.title === 'TockLauncher')
  assert.notEqual(launcher?.id, firstLauncherId)
  await waitFor(
    () => launcherConnection.evaluate('document.activeElement?.id'),
    id => id === 'launcher-search',
  )
  await launcherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'coder'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  const reopenedSearch = await waitFor(
    () => launcherConnection.evaluate(`(() => {
      const groups = [...document.querySelectorAll('#launcher-results [role="group"]')]
      return {
        value: document.getElementById('launcher-search')?.value,
        selected: document.querySelector('[data-result-id][aria-selected="true"]')?.dataset.resultId,
        groups: groups.map(group => ({
          title: group.querySelector('h2')?.textContent?.trim(),
          ids: [...group.querySelectorAll('[data-result-id]')].map(row => row.dataset.resultId),
        })),
      }
    })()`),
    state => state.value === 'coder' && state.groups.some(group => group.title === 'Pinned'),
  )
  assert.equal(reopenedSearch.selected, 'tockteam-route:tockcoder')
  assert.deepEqual(reopenedSearch.groups, [
    { title: 'Pinned', ids: ['tockteam-route:tockcoder'] },
    ...(launcherExtensionSupported('FileSearch', SETTINGS_PLATFORM) ? [{ title: 'Results', ids: ['file-search:invoke'] }] : []),
  ])
  const invoked = await launcherConnection.clickSelector('#launcher-details button[aria-label^="Open TockCoder"]')
  assert.equal(invoked, true)
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )
  assert.equal(await workbenchConnection.evaluate('location.href'), workbenchUrl)
  assert.equal(await workbenchConnection.evaluate('sessionStorage.getItem("tockteam-smoke-session")'), 'preserved')

  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.searchHistory.enabled', true)
  })()`)
  await waitFor(
    () => launcherConnection.evaluate('(async () => (await window.tockteamLauncher?.getSurfaceSettings())?.historyEnabled === true)()'),
    enabled => enabled === true,
  )
  const closeReopen = await showLauncherFromWorkbench(workbenchConnection)
  await launcherConnection.evaluate('document.dispatchEvent(new Event("tockteam-launcher-focus-search"))')
  await waitFor(
    () => launcherConnection.evaluate('document.getElementById("launcher-history-toggle")?.hidden === false'),
    visible => visible === true,
  )
  assert.equal(closeReopen?.visible, true)
  pages = await waitFor(
    () => electronPages(port),
    current => current.filter(page => page.title === 'TockLauncher').length === 1,
  )
  launcher = pages.find(page => page.title === 'TockLauncher')
  assert.notEqual(launcher?.id, firstLauncherId)
  await waitFor(
    () => launcherConnection.evaluate('document.activeElement?.id'),
    id => id === 'launcher-search',
  )
  const historyOpened = await launcherConnection.clickSelector('#launcher-history-toggle')
  assert.equal(historyOpened, true)
  await waitFor(
    () => launcherConnection.evaluate(`({
      hidden: document.getElementById('launcher-history')?.hidden ?? true,
      menuItems: document.querySelectorAll('#launcher-history [role="menuitem"]').length,
    })`),
    state => state.hidden === false && state.menuItems > 0,
  )
  await launcherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  await waitFor(
    () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )
  const invokeSecondInstanceToggle = async (visible, extraArguments = []) => {
    const toggle = spawn(electron, [...(process.platform === 'darwin' ? ['--use-mock-keychain'] : []), '.', '--toggle', ...extraArguments, `--user-data-dir=${userData}`], {
      cwd: root,
      detached: process.platform !== 'win32',
      stdio: 'ignore',
    })
    const retireToggle = process.platform === 'win32' ? undefined : watchTrackedChild(toggle)
    if (retireToggle) pendingToggleRetirements.add(retireToggle)
    try {
      await waitFor(
        () => workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
        state => state === visible,
        10_000,
      )
    } finally {
      if (retireToggle) {
        await retireToggle(1_000)
        pendingToggleRetirements.delete(retireToggle)
      } else if (toggle.exitCode === null && toggle.pid !== undefined) {
        await stopChildProcess(toggle, 1_000, 1_000).catch(() => {})
      }
    }
  }
  const queuedWorkspace = await mkdtemp(join(userData, 'queued-workspace-'))
  await invokeSecondInstanceToggle(true, [queuedWorkspace])
  // The second-instance path is delivered to the workbench session; its
  // destination UI need not echo an absolute path. The launcher remains the
  // only recipient of --toggle and never receives this path as a query.
  assert.equal(await launcherConnection.evaluate(`document.body.textContent?.includes(${JSON.stringify(queuedWorkspace)}) ?? false`), false)
  await invokeSecondInstanceToggle(false)
  await workbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.searchHistory.enabled', false)
    await window.dshDesktop?.launcher?.settings?.updateSetting('general.searchHistory.limit', 10)
    await window.dshDesktop?.syncLauncherLocale('en-US')
  })()`)
  assert.equal(await workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.["general.searchHistory.enabled"] ?? null)()'), false)
  await showLauncherFromWorkbench(workbenchConnection)
  await waitFor(
    () => launcherConnection.evaluate(`(async () => ({
      hidden: document.getElementById('launcher-history-toggle')?.hidden,
      history: (await window.tockteamLauncher?.getSurfaceSettings())?.history,
    }))()`),
    state => state.hidden === true && Array.isArray(state.history) && state.history.length === 0,
  )
  assert.equal(await workbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.settings?.getSnapshot())?.values?.["general.searchHistory.enabled"] ?? null)()'), false)
  // Request an ordinary quit with a fresh invalid draft. Only explicit discard should exit.
  await launcherConnection.pressKey(',', PRIMARY_MODIFIER)
  await waitFor(
    () => workbenchConnection.evaluate('document.querySelector(\'[data-testid="tocklauncher-settings"]\') !== null'),
    present => present === true,
  )
  await openLauncherSettingsPage(workbenchConnection, 'CustomWebSearch')
  const customField = '[aria-label="Custom Web Search Engines JSON"]'
  assert.equal(await editNetworkField(customField, '{discard this draft'), true)
  await waitFor(
    () => workbenchConnection.evaluate(`document.querySelector('${customField}')?.getAttribute('aria-invalid')`),
    invalid => invalid === 'true',
  )
  await launcherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  if (retireInitial) await observeOwnedChild(child)
  void workbenchConnection.call('Browser.close').catch(() => {})
  await waitForDraftDecision(workbenchConnection, 'Discard and Quit')
  assert.equal(await workbenchConnection.clickText('Discard and Quit'), true)
  await waitForCleanExit(child)

  await retireInitial?.(1_000)

  await writeFile(join(userData, 'launcher', 'settings.json'), '{corrupt-primary', 'utf8')
  const restartPort = await freePort()
  restartedChild = spawn(electron, [...(process.platform === 'darwin' ? ['--use-mock-keychain'] : []), '.', `--remote-debugging-port=${String(restartPort)}`, `--user-data-dir=${userData}`], {
    cwd: root,
    detached: true,
    env: fixtureEnvironment,
    stdio: ['ignore', 'ignore', 'ignore'],
  })
  retireRestarted = process.platform === 'win32' ? undefined : watchTrackedChild(restartedChild)
  const restartedPages = await waitFor(() => electronPages(restartPort), pages => pages.some(page => page.title === 'TockCoder'))
  const restartedWorkbench = restartedPages.find(page => page.title === 'TockCoder')
  assert.ok(restartedWorkbench)
  restartedWorkbenchConnection = await CdpPage.connect(restartedWorkbench.webSocketDebuggerUrl)
  const persistedSettings = await waitFor(
    () => restartedWorkbenchConnection.evaluate(`(async () => await window.dshDesktop?.launcher?.settings?.getSnapshot())()`),
    snapshot => snapshot?.values?.['searchEngine.fuzziness'] === 0.6
      && snapshot?.values?.['searchEngine.id'] === 'Fuse.js'
      && snapshot?.values?.['searchEngine.maxResultLength'] === 1
      && snapshot?.values?.['general.searchHistory.enabled'] === false
      && snapshot?.recoveredSettings === true
      && snapshot?.recoveredArtifacts?.includes('settings') === true,
  )
  assert.equal(persistedSettings.values['extension[DeeplTranslator].apiKey'], undefined)
  await restartedWorkbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.maxResultLength', 50)
  })()`)
  await restartedWorkbenchConnection.evaluate('window.dshDesktop?.launcher?.show()')
  const restartedLauncherPages = await waitFor(
    () => electronPages(restartPort),
    pages => pages.filter(page => page.title === 'TockLauncher').length === 1,
  )
  const restartedLauncher = restartedLauncherPages.find(page => page.title === 'TockLauncher')
  assert.ok(restartedLauncher)
  restartedLauncherConnection = await CdpPage.connect(restartedLauncher.webSocketDebuggerUrl)
  await waitFor(() => restartedLauncherConnection.evaluate('document.documentElement.dataset.launcherReady'), ready => ready === 'true')
  const restartedRecentFacts = await waitFor(
    () => restartedLauncherConnection.evaluate(`(async () => {
      const response = await window.tockteamLauncher?.search('', { fuzziness: 0.5, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
      const recent = response?.sections?.find(section => section.id === 'recent')
      return {
        hasTockTutor: recent?.items?.some(item => item.name === 'TockTutor') ?? false,
        noDuplicates: new Set(response?.sections?.flatMap(section => section.items.map(item => item.id)) ?? []).size
          === (response?.sections?.flatMap(section => section.items.map(item => item.id)) ?? []).length,
      }
    })()`),
    facts => facts.hasTockTutor && facts.noDuplicates,
  )
  assert.deepEqual(restartedRecentFacts, { hasTockTutor: true, noDuplicates: true })
  await restartedWorkbenchConnection.evaluate(`(async () => {
    await window.dshDesktop?.launcher?.settings?.updateSetting('searchEngine.maxResultLength', 1)
  })()`)
  const disabledHistory = await restartedLauncherConnection.evaluate(`(async () => ({
    history: (await window.tockteamLauncher?.getSurfaceSettings())?.history,
    hidden: document.getElementById('launcher-history-toggle')?.hidden,
  }))()`)
  assert.deepEqual(disabledHistory, { history: [], hidden: true })
  await clearStartupDialogs(restartedWorkbenchConnection)
  await restartedLauncherConnection.pressKey(',', PRIMARY_MODIFIER)
  await waitFor(
    () => restartedWorkbenchConnection.evaluate('document.querySelector(\'[data-testid="tocklauncher-settings"]\') !== null'),
    present => present === true,
  )
  assert.equal(await restartedWorkbenchConnection.clickSelector('[data-testid="tocklauncher-reset-trigger"]'), true)
  await waitFor(
    () => restartedWorkbenchConnection.evaluate('document.querySelector(\'[data-testid="tocklauncher-reset-dialog"][data-state="open"]\') !== null'),
    open => open === true,
  )
  assert.equal(await restartedWorkbenchConnection.clickText('Confirm Reset'), true)
  restartedLauncherConnection.close()
  restartedLauncherConnection = undefined
  restartedWorkbenchConnection.close()
  restartedWorkbenchConnection = undefined
  await waitForCleanExit(restartedChild)
  const resetPages = await waitFor(
    () => electronPages(restartPort),
    pages => pages.some(page => page.title === 'TockCoder'),
    30_000,
  )
  const resetWorkbench = resetPages.find(page => page.title === 'TockCoder')
  assert.ok(resetWorkbench)
  resetWorkbenchConnection = await CdpPage.connect(resetWorkbench.webSocketDebuggerUrl)
  await clearStartupDialogs(resetWorkbenchConnection)
  const resetSnapshot = await waitFor(
    () => resetWorkbenchConnection.evaluate('(async () => await window.dshDesktop?.launcher?.settings?.getSnapshot())()'),
    snapshot => snapshot !== null && snapshot !== undefined,
  )
  const resetSnapshotFacts = {
    favorites: Array.isArray(resetSnapshot?.values?.favorites) ? resetSnapshot.values.favorites : [],
    excluded: Array.isArray(resetSnapshot?.values?.['searchEngine.excludedItems']) ? resetSnapshot.values['searchEngine.excludedItems'] : [],
  }
  assert.deepEqual(resetSnapshotFacts, { favorites: [], excluded: [] })
  await resetWorkbenchConnection.evaluate('window.dshDesktop?.launcher?.show()')
  const resetLauncherPages = await waitFor(
    () => electronPages(restartPort),
    pages => pages.filter(page => page.title === 'TockLauncher').length === 1,
  )
  const resetLauncher = resetLauncherPages.find(page => page.title === 'TockLauncher')
  assert.ok(resetLauncher)
  resetLauncherConnection = await CdpPage.connect(resetLauncher.webSocketDebuggerUrl)
  await waitFor(() => resetLauncherConnection.evaluate('document.documentElement.dataset.launcherReady'), ready => ready === 'true')
  const resetFlowFacts = await waitFor(
    () => resetLauncherConnection.evaluate(`(() => {
      const groups = [...document.querySelectorAll('#launcher-results [role="group"]')]
      const headings = groups.map(group => group.querySelector('h2')?.textContent?.trim() ?? '')
      const rows = [...document.querySelectorAll('#launcher-results [role="option"]')]
      const rowIds = rows.map(row => row.getAttribute('data-result-id') ?? '')
      return {
        headings,
        noPinned: !headings.includes('Pinned'),
        noRecent: !headings.includes('Recent'),
        noDuplicates: new Set(rowIds).size === rowIds.length,
        hasTockCoder: rows.some(row => row.textContent?.includes('TockCoder')),
      }
    })()`),
    facts => facts.noPinned && facts.noRecent && facts.noDuplicates && facts.hasTockCoder,
  )
  assert.equal(resetFlowFacts.noPinned, true)
  assert.equal(resetFlowFacts.noRecent, true)
  assert.equal(resetFlowFacts.noDuplicates, true)
  await resetLauncherConnection.evaluate(`(() => {
    const input = document.getElementById('launcher-search')
    if (!(input instanceof HTMLInputElement)) return false
    input.value = 'TockTutor'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    return true
  })()`)
  await waitFor(
    () => resetLauncherConnection.evaluate('document.querySelector(\'[data-result-id][aria-selected="true"]\')?.textContent?.includes("TockTutor") ?? false'),
    selected => selected === true,
  )
  const resetTypedSearchFacts = await resetLauncherConnection.evaluate(`(() => ({
    value: document.getElementById('launcher-search') instanceof HTMLInputElement ? document.getElementById('launcher-search').value : '',
    headings: [...document.querySelectorAll('#launcher-results [role="group"] h2')].map(node => node.textContent?.trim() ?? ''),
  }))()`)
  assert.deepEqual(resetTypedSearchFacts, { value: 'TockTutor', headings: ['Results'] })
  await resetLauncherConnection.evaluate('window.tockteamLauncher?.dismiss()')
  await waitFor(
    () => resetWorkbenchConnection.evaluate('(async () => (await window.dshDesktop?.launcher?.getState())?.visible)()'),
    visible => visible === false,
  )
  if (retireRestarted) await observeOwnedChild(restartedChild)
  await resetWorkbenchConnection.call('Browser.close').catch(() => {})
  resetLauncherConnection.close()
  resetLauncherConnection = undefined
  resetWorkbenchConnection.close()
  resetWorkbenchConnection = undefined
  await waitFor(
    () => electronPages(restartPort).catch(() => []),
    pages => pages.length === 0,
    15_000,
  )
  if (retireRestarted) await retireRestarted(1_000)
  else await stopChildProcess(restartedChild, 1_000, 1_000)
} catch (error) {
  smokeFailure = new Error((error instanceof Error ? error.stack ?? error.message : String(error)) + '\nElectron output:\n' + output, { cause: error })
  throw smokeFailure
} finally {
  const trusted = process.argv.includes('--trusted-raycast')
  const stopInitial = async () => {
    if (process.platform === 'win32') {
      if (trusted) await stopChildProcess(child, 1_000, 1_000)
      else if (child.pid !== undefined && child.exitCode === null) await stopChildProcess(child, 1_000, 1_000).catch(() => {})
    } else {
      await retireInitial(1_000)
    }
    if (trusted) console.log('Trusted Raycast Electron process group ' + child.pid + ' stopped')
  }
  const stopRestarted = async () => {
    if (restartedChild === undefined) return
    if (process.platform === 'win32') {
      if (restartedChild.pid !== undefined && restartedChild.exitCode === null) await stopChildProcess(restartedChild, 1_000, 1_000).catch(() => {})
    } else {
      await retireRestarted(1_000)
    }
  }
  const connections = [launcherConnection, workbenchConnection, restartedLauncherConnection, restartedWorkbenchConnection, resetLauncherConnection, resetWorkbenchConnection]
  const cleanup = await Promise.allSettled([
    ...connections.map(async connection => connection?.close()),
    stopInitial(),
    stopRestarted(),
    ...Array.from(pendingToggleRetirements, retire => retire(1_000)),
  ])
  const cleanupErrors = cleanup.filter(result => result.status === 'rejected').map(result => result.reason)
  if (cleanupErrors.length) {
    if (smokeFailure !== undefined) cleanupErrors.unshift(smokeFailure)
    throw new AggregateError(cleanupErrors, 'Launcher smoke cleanup did not finish')
  }
  await rm(userData, { recursive: true, force: true })
  await rm(discoveryFixture, { recursive: true, force: true })
  await rm(simpleSearchFixture, { recursive: true, force: true })
}
  console.log('launcher Electron smoke passed: fresh-toggle/opening-sections/sandbox/preload/CSP/geometry/focus/reuse/search/typed-search/invoke/recent-ranking/pinning/exclusion/reset/provider-families/file-search-tool/simple-file-search-action/revalidation/history/routes/reload/session/theme/skin/settings/locale/shortcuts/zoom/reduced-motion/popup-dismissal/updater/second-instance-intents/restart-persistence/graceful-quit')
}

await runSmoke()
