import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { LAUNCHER_OWNED_WINDOW_OPTIONS_FIXTURE, LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'
import { observeLauncherWindow } from './raycast-owned-window-close-proof-scene.mjs'

const manifest = {
  name: 'owned-window-options-proof',
  title: 'Window Options Proof',
  author: 'Fixture Author',
  commands: [
    { name: 'show', title: 'Window Options Proof', mode: 'view' },
    { name: 'refuse', title: 'Check Window Options Guard', mode: 'view' },
  ],
}

const showSource = String.raw`const React = require('react')
const api = require('@raycast/api')
const { Action, ActionPanel, Form, List, useNavigation } = api
const h = React.createElement

function DraftScreen() {
  const actions = h(ActionPanel, null,
    h(Action, {
      key: 'hide-defaults',
      title: 'Hide With Defaults',
      onAction: async () => {
        await api.closeMainWindow()
        await api.updateCommandMetadata({ subtitle: 'Defaults Continued ' + Date.now() })
      },
    }),
    h(Action, {
      key: 'hide-suspended',
      title: 'Hide Suspended',
      shortcut: { modifiers: ['ctrl'], key: 'h' },
      onAction: async () => {
        await api.closeMainWindow({ clearRootSearch: true, popToRootType: 'suspended' })
        await api.updateCommandMetadata({ subtitle: 'Suspended Continued ' + Date.now() })
      },
    }),
  )
  return h(Form, { navigationTitle: 'Window Draft', actions },
    h(Form.TextField, { key: 'draft', id: 'draft', title: 'Draft', defaultValue: 'Seed Draft' }),
  )
}

exports.default = function WindowOptionsProof() {
  const navigation = useNavigation()
  return h(List, { navigationTitle: 'Window Options Proof' },
    h(List.Item, {
      key: 'draft-screen',
      id: 'draft-screen',
      title: 'Draft Screen',
      actions: h(ActionPanel, null,
        h(Action, { key: 'open-draft', title: 'Open Draft', onAction: () => navigation.push(h(DraftScreen)) }),
      ),
    }),
  )
}
`

const refuseSource = String.raw`const React = require('react')
const api = require('@raycast/api')
const { Action, ActionPanel, List } = api
const h = React.createElement

exports.default = function CheckWindowOptionsGuard() {
  return h(List, { navigationTitle: 'Check Window Options Guard' },
    h(List.Item, {
      key: 'guard',
      id: 'guard',
      title: 'Window Close Guard',
      actions: h(ActionPanel, null,
        h(Action, {
          key: 'attempt-suspended-close',
          title: 'Check Suspended Close Refusal',
          onAction: async () => {
            let refused = false
            try {
              await api.closeMainWindow({ clearRootSearch: true, popToRootType: 'suspended' })
            } catch {
              refused = true
            }
            if (!refused) throw Error('The guarded close request unexpectedly succeeded')
            await api.updateCommandMetadata({ subtitle: 'Window Options Guard Refused' })
          },
        }),
      ),
    }),
  )
}
`

export function prepareOwnedWindowOptionsProof(fixture, userData) {
  for (const [name, source] of [['package.json', JSON.stringify(manifest)], ['show.js', showSource], ['refuse.js', refuseSource]]) {
    writeFileSync(join(fixture, name), source, { mode: 0o600, flag: 'wx' })
  }
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  const { extensionId, command, digest } = LAUNCHER_OWNED_WINDOW_OPTIONS_FIXTURE
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.digest], [extensionId, command, digest])
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const sourceSeal = fingerprintMacBundle(fixture)
  assert.deepEqual(sourceSeal, { schemaVersion: 1, sha256: 'a907b96dbf73be1dd95e2e6bcfb3005cb8fd3a2f27cd24d33c451b08e2a20a57',
    files: 3, directories: 1, symlinks: 0, bytes: 2637 })
  return { fixture, userData, install, identity: { installationId: 'legacy', extensionId, command, digest, sourceSeal },
    startupArgs: [LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG] }
}

export async function runOwnedWindowOptionsProof(page, { fixtures, phase, shot, activeChildren, evaluateMain, showOwnedLauncher }) {
  const { fixture, userData, install, identity, startupArgs: [flag] } = fixtures
  const search = page.locator('#launcher-search')
  const observe = (stage, label) => evaluateMain(observeLauncherWindow, [userData, flag, stage], label)
  const open = async command => {
    assert.deepEqual(activeChildren(), [])
    const title = manifest.commands.find(row => row.name === command).title
    await search.fill(title)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${command}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await page.getByRole('searchbox', { name: 'Search Extension', exact: true }).waitFor()
    const [child] = await waitFor(activeChildren, rows => rows.length === 1, 15000)
    await delay(1250)
    assert.deepEqual(activeChildren(), [child])
    return child
  }
  const action = async title => {
    await page.getByRole('button', { name: 'Actions', exact: true }).click()
    const panel = page.getByRole('dialog', { name: 'Extension Actions', exact: true })
    await panel.getByRole('option', { name: title, exact: true }).click()
  }
  const openDraft = async value => {
    const child = await open('show')
    await page.locator('[data-item-id="draft-screen"]').press('Enter')
    const input = page.getByRole('textbox', { name: 'Draft', exact: true })
    await input.waitFor()
    assert.equal(await input.inputValue(), 'Seed Draft')
    await input.fill(value)
    return { child, input }
  }

  phase('window-options-guard')
  const guardStart = await observe('arm', 'window-options-guard-arm')
  const guard = await open('refuse')
  await action('Check Suspended Close Refusal')
  await waitFor(() => install.launchInfo('refuse')?.subtitle, value => value === 'Window Options Guard Refused', 15000)
  assert.deepEqual(await observe('finish', 'window-options-guard-finish'), guardStart)
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await waitFor(activeChildren, rows => rows.length === 0, 15000)

  phase('window-options-default')
  const defaults = await openDraft('Default Draft 李')
  const defaultInput = await defaults.input.elementHandle()
  let defaultBefore, defaultAfter, defaultContinuationAt
  try {
    defaultBefore = await observe('arm', 'window-options-default-arm')
    await shot('packaged-window-default-before.png')
    await action('Hide With Defaults')
    const subtitle = await waitFor(() => install.launchInfo('show')?.subtitle, value => value?.startsWith('Defaults Continued '), 15000)
    defaultContinuationAt = Number(subtitle.slice('Defaults Continued '.length))
    defaultAfter = await observe('finish', 'window-options-default-hidden')
    assert.equal(defaultAfter.hideCalls, 1)
    assert.equal(defaultAfter.visible, false)
    assert.equal(defaultAfter.visibleBeforeHide, true)
    assert.equal(defaultAfter.windowId, defaultBefore.windowId)
    assert.ok(Number.isSafeInteger(defaultContinuationAt) && defaultContinuationAt >= defaultAfter.hiddenAt)
    assert.equal(await defaultInput.evaluate(input => input.isConnected), false)
    await waitFor(activeChildren, rows => rows.length === 0, 15000)
    assert.equal(await search.inputValue(), manifest.title)
    await showOwnedLauncher()
    await search.waitFor()
    assert.equal(await search.inputValue(), manifest.title)
    assert.equal(await search.evaluate(input => document.activeElement === input), true)
    await shot('packaged-window-default-reopened.png')
  } finally { await defaultInput.dispose() }

  phase('window-options-suspended')
  const suspended = await openDraft('Suspended Draft 李')
  const retained = await suspended.input.elementHandle()
  let suspendedBefore, suspendedAfter, suspendedContinuationAt, draft, hiddenDraft
  try {
    await suspended.input.evaluate(input => { input.focus(); input.setSelectionRange(3, 10) })
    const before = await suspended.input.evaluate(input => ({
      value: input.value, start: input.selectionStart, end: input.selectionEnd, focused: document.activeElement === input,
    }))
    assert.equal(before.focused, true)
    suspendedBefore = await observe('arm', 'window-options-suspended-arm')
    // Invoke the visible form action without moving DOM focus away from the draft.
    // Control+H belongs to macOS text editing while an input is focused.
    await page.getByRole('button', { name: 'Hide Suspended', exact: true }).evaluate(control => control.click())
    const subtitle = await waitFor(() => install.launchInfo('show')?.subtitle, value => value?.startsWith('Suspended Continued '), 15000)
    suspendedContinuationAt = Number(subtitle.slice('Suspended Continued '.length))
    suspendedAfter = await observe('finish', 'window-options-suspended-hidden')
    assert.equal(suspendedAfter.hideCalls, 1)
    assert.equal(suspendedAfter.visible, false)
    assert.equal(suspendedAfter.visibleBeforeHide, true)
    assert.equal(suspendedAfter.windowId, suspendedBefore.windowId)
    assert.ok(Number.isSafeInteger(suspendedContinuationAt) && suspendedContinuationAt >= suspendedAfter.hiddenAt)
    assert.equal(await search.inputValue(), '')
    assert.deepEqual(activeChildren(), [suspended.child])
    await waitFor(() => suspended.input.isEnabled(), Boolean, 15000)
    hiddenDraft = await retained.evaluate(input => ({ value: input.value, start: input.selectionStart, end: input.selectionEnd }))
    assert.deepEqual(hiddenDraft, { value: before.value, start: before.start, end: before.end })
    // The action temporarily disables the field. Prepare its existing DOM focus
    // while hidden so reopening separately verifies the suspended focus policy.
    await suspended.input.evaluate(input => input.focus())
    await showOwnedLauncher()
    await suspended.input.waitFor()
    draft = await retained.evaluate(input => ({
      value: input.value, start: input.selectionStart, end: input.selectionEnd, focused: document.activeElement === input,
    }))
    assert.deepEqual(draft, before)
    assert.deepEqual(activeChildren(), [suspended.child])
    await shot('packaged-window-suspended-reopened.png')
  } finally { await retained.dispose() }
  phase('window-options-back-to-search')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('searchbox', { name: 'Search Extension', exact: true }).waitFor()
  assert.deepEqual(activeChildren(), [suspended.child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await waitFor(activeChildren, rows => rows.length === 0, 15000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return { children: [guard, defaults.child, suspended.child], guardRefused: true, returnedToSearch: true,
    defaults: { before: defaultBefore, after: defaultAfter, continuationAt: defaultContinuationAt, queryPreserved: true },
    suspended: { before: suspendedBefore, after: suspendedAfter, continuationAt: suspendedContinuationAt, draft, hiddenDraft,
      focusPreparedWhileHidden: true, rootQueryCleared: true } }
}
