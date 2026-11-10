import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { LAUNCHER_OWNED_WINDOW_CLOSE_FIXTURE, LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const commandManifest = Object.freeze({
  name: 'owned-window-close-proof',
  author: 'Fixture Author',
  title: 'Owned Window Close Proof',
  commands: Object.freeze([
    Object.freeze({ name: 'show', title: 'Close Owned Launcher', mode: 'view' }),
    Object.freeze({ name: 'refuse', title: 'Check Window Close Guard', mode: 'view' }),
  ]),
})

const commandSources = Object.freeze({
  'show.js': `const React = require('react')
const api = require('@raycast/api')

exports.default = function Command() {
  return React.createElement(api.List, null,
    React.createElement(api.List.Item, {
      title: 'Owned Launcher',
      actions: React.createElement(api.ActionPanel, null,
        React.createElement(api.Action, {
          title: 'Hide Owned Launcher',
          onAction: async () => {
            await api.closeMainWindow({ clearRootSearch: true, popToRootType: 'immediate' })
            await api.updateCommandMetadata({ subtitle: 'Continued After Window Close ' + Date.now() })
          },
        }),
      ),
    }),
  )
}
`,
  'refuse.js': `const React = require('react')
const api = require('@raycast/api')

exports.default = function Command() {
  return React.createElement(api.List, null,
    React.createElement(api.List.Item, {
      title: 'Other Command',
      actions: React.createElement(api.ActionPanel, null,
        React.createElement(api.Action, {
          title: 'Request Window Close',
          onAction: async () => {
            try {
              await api.closeMainWindow({ clearRootSearch: true, popToRootType: 'immediate' })
            } catch {
              await api.updateCommandMetadata({ subtitle: 'Other Command Refused' })
              return
            }
            throw new Error('closeMainWindow unexpectedly resolved')
          },
        }),
      ),
    }),
  )
}
`,
})

export function prepareOwnedWindowCloseProof(fixture, userData) {
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify(commandManifest))
  for (const [name, source] of Object.entries(commandSources)) write(name, source)

  const { extensionId, command, digest } = LAUNCHER_OWNED_WINDOW_CLOSE_FIXTURE
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, command)
  assert.equal(candidate.extensionId, extensionId)
  assert.equal(candidate.command, command)
  assert.equal(candidate.digest, digest)
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  assert.equal(install.launchInfo('refuse')?.digest, digest)
  const identity = { installationId: 'legacy', extensionId, command, digest, sourceSeal: fingerprintMacBundle(fixture) }
  return { fixture, userData, install, identity, startupArgs: [LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG] }
}

// Runs in the already authenticated inspector of the exact owned Main process.
export function observeLauncherWindow(userData, flag, stage) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const { createRequire } = process.getBuiltinModule('node:module')
  const { join } = process.getBuiltinModule('node:path')
  const { pathToFileURL } = process.getBuiltinModule('node:url')
  const { app, BrowserWindow } = createRequire(process.execPath)('electron')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.type, 'browser')
  assert.equal(process.connected, true)
  assert.ok(app.isPackaged && app.isReady())
  assert.equal(app.getPath('userData'), userData)
  assert.ok(process.argv.includes(flag))
  assert.equal(process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF, '1')
  assert.equal(process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')

  const key = Symbol.for('tockteam.owned-window-close-proof')
  const url = pathToFileURL(join(app.getAppPath(), 'dist', 'launcher.html')).href
  const windows = BrowserWindow.getAllWindows().filter(window => !window.isDestroyed()
    && !window.webContents.isDestroyed() && window.webContents.getURL() === url)
  assert.equal(windows.length, 1)
  const [window] = windows
  assert.equal(window.isFocusable(), false)
  assert.equal(window.isFocused(), false)
  if (stage === 'arm') {
    assert.equal(app[key], undefined)
    assert.equal(window.isVisible(), true)
    const hide = window.hide
    const ownHide = Object.getOwnPropertyDescriptor(window, 'hide')
    const witness = { window, contents: window.webContents, ownHide, hideCalls: 0, visibleBeforeHide: null, hiddenAt: null, hideEventAt: null }
    // AppKit can deliver the hide event after hide() has already made the window invisible.
    witness.observeHide = function (...args) {
      if (this !== window) return Reflect.apply(hide, this, args)
      const visible = window.isVisible()
      const result = Reflect.apply(hide, window, args)
      witness.hideCalls++
      witness.visibleBeforeHide = visible
      if (!window.isVisible()) witness.hiddenAt = Date.now()
      return result
    }
    witness.onHide = () => { witness.hideEventAt = Date.now() }
    Object.defineProperty(app, key, { value: witness, configurable: true })
    Object.defineProperty(window, 'hide', { value: witness.observeHide, configurable: true })
    window.once('hide', witness.onHide)
  }
  const witness = app[key]
  assert.equal(witness?.window, window)
  assert.equal(witness.contents, window.webContents)
  if (stage === 'finish') {
    assert.equal(window.hide, witness.observeHide)
    if (witness.ownHide) Object.defineProperty(window, 'hide', witness.ownHide)
    else delete window.hide
    window.removeListener('hide', witness.onHide)
    delete app[key]
  }
  return {
    succeeded: true, pid: process.pid, executable: process.execPath,
    windowId: window.id, webContentsId: window.webContents.id, url, visible: window.isVisible(),
    hideCalls: witness.hideCalls, visibleBeforeHide: witness.visibleBeforeHide, hiddenAt: witness.hiddenAt, hideEventAt: witness.hideEventAt,
  }
}

export async function runOwnedWindowCloseProof(page, { fixtures, phase, shot, activeChildren, evaluateMain }) {
  const { fixture, userData, install, identity, startupArgs: [flag] } = fixtures
  const search = page.locator('#launcher-search')
  const observe = (stage, name) => evaluateMain(observeLauncherWindow, [userData, flag, stage], name)
  const launch = async (name, itemTitle, actionTitle) => {
    const { title } = commandManifest.commands.find(command => command.name === name)
    assert.equal(install.launchInfo(name)?.subtitle, undefined)
    assert.deepEqual(activeChildren(), [])
    await search.fill(title)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${name}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    const item = page.getByRole('row').filter({ has: page.getByText(itemTitle, { exact: true }) })
    await item.waitFor()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.equal(state.selectedId, identity.installationId)
    assert.equal(state.digest, identity.digest)
    assert.equal(state.enabled, true)
    await page.getByRole('button', { name: 'Actions', exact: true }).click()
    const action = page.getByRole('dialog', { name: 'Extension Actions', exact: true })
      .getByRole('option', { name: actionTitle, exact: true })
    await action.waitFor()
    // Give the independent 500 ms supervisor census two opportunities to witness this live child.
    await delay(1_250)
    assert.deepEqual(activeChildren(), [child])
    return { item, action, child, title }
  }

  const initial = await observe('arm', 'owned-window-close-arm')
  phase('owned-window-close-refused-command')
  const guard = await launch('refuse', 'Other Command', 'Request Window Close')
  await shot('packaged-owned-window-close-guard.png')
  await guard.action.click()
  const refusal = await waitFor(() => install.launchInfo('refuse')?.subtitle, value => value === 'Other Command Refused', 15000)
  assert.equal(await guard.item.isVisible(), true)
  const afterRefusal = await observe('read', 'owned-window-close-refused-state')
  assert.deepEqual(afterRefusal, initial, 'The sibling command must leave the original Launcher visible')
  assert.deepEqual(activeChildren(), [guard.child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)

  phase('owned-window-close-permitted-command')
  const permitted = await launch(identity.command, 'Owned Launcher', 'Hide Owned Launcher')
  assert.notEqual(permitted.child, guard.child)
  assert.equal(await search.inputValue(), permitted.title)
  await shot('packaged-owned-window-close.png')
  await permitted.action.click()
  const prefix = 'Continued After Window Close '
  const subtitle = await waitFor(() => install.launchInfo(identity.command)?.subtitle, value => value?.startsWith(prefix), 15000)
  const continuationAt = Number(subtitle.slice(prefix.length))
  const afterClose = await observe('finish', 'owned-window-close-hidden-state')
  const { hiddenAt, hideEventAt } = afterClose
  assert.ok(Number.isSafeInteger(hiddenAt) && Number.isSafeInteger(continuationAt))
  assert.ok(continuationAt >= hiddenAt, `The child continued at ${continuationAt} before the owned Launcher became hidden at ${hiddenAt}`)
  assert.deepEqual(afterClose, { ...initial, visible: false, hideCalls: 1, visibleBeforeHide: true, hiddenAt, hideEventAt })
  assert.equal(await search.inputValue(), '')
  assert.equal(await permitted.item.isVisible(), false)
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return { children: [guard.child, permitted.child], initial, afterRefusal, afterClose, refusal, subtitle, continuationAt, rootCleared: true }
}
