import assert from 'node:assert/strict'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Script } from 'node:vm'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = { name: 'focus', title: 'Signed Submenu Focus Check', mode: 'view' }
const manifest = { name: 'signed-submenu-focus-proof', author: 'Fixture Author', title: command.title, commands: [command] }

function fixtureSource(gate) {
  return `const React = require('react')
const { existsSync } = require('node:fs')
const { Action, ActionPanel, Detail } = require('@raycast/api')
const h = React.createElement
const release = ${JSON.stringify(gate)}

exports.default = function SignedSubmenuFocus() {
  const [opens, setOpens] = React.useState(0)
  const [replaced, setReplaced] = React.useState(false)
  const [calls, setCalls] = React.useState({ original: 0, replacement: 0 })
  React.useEffect(() => {
    if (opens === 0 || replaced) return
    const poll = setInterval(() => {
      if (!existsSync(release)) return
      clearInterval(poll)
      setReplaced(true)
    }, 30)
    return () => clearInterval(poll)
  }, [opens, replaced])
  const key = replaced ? 'replacement' : 'original'
  const action = h(Action, {
    key,
    title: replaced ? 'Replacement Action' : 'Original Action',
    onAction: () => setCalls(previous => ({ ...previous, [key]: previous[key] + 1 })),
  })
  const submenu = h(ActionPanel.Submenu, {
    title: 'More Tools', filtering: false, onOpen: () => setOpens(value => value + 1),
  }, action)
  return h(Detail, {
    markdown: '# Signed Submenu Focus Check\\n\\nOpened ' + opens + ' Original ' + calls.original + ' Replacement ' + calls.replacement,
    actions: h(ActionPanel, null, submenu),
  })
}
`
}

export function prepareExtensionActionsProof(fixture, userData) {
  const gate = join(dirname(fixture), 'release-submenu-replacement')
  assert.equal(existsSync(gate), false)
  const source = fixtureSource(gate)
  new Script(source, { filename: 'focus.js' })
  writeFileSync(join(fixture, 'package.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'focus.js'), source, { flag: 'wx', mode: 0o600 })
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, command.name)
  assert.deepEqual([candidate.extensionId, candidate.command], [manifest.name, command.name])
  install.approve(candidate.digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const identity = {
    installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command,
    digest: candidate.digest, sourceSeal: fingerprintMacBundle(fixture),
  }
  return { fixture, gate, identity, startupArgs: [] }
}

export async function runExtensionActionsProof(page, { fixtures, phase, shot, activeChildren, signal }) {
  const { fixture, gate, identity } = fixtures
  const search = page.locator('#launcher-search')
  const detail = page.getByRole('region', { name: 'Extension Detail', exact: true })
  const trigger = page.getByRole('button', { name: 'Actions', exact: true }).and(page.locator(':enabled'))
  const panel = page.locator('[data-slot="action-panel"]')
  const option = name => panel.getByRole('option', { name, exact: true })
  const parent = option('More Tools')
  const original = option('Original Action')
  const replacement = option('Replacement Action')
  const back = panel.getByRole('button', { name: 'Back', exact: true })
  const marker = (opens, originalCalls, replacementCalls) =>
    detail.getByText('Opened ' + opens + ' Original ' + originalCalls + ' Replacement ' + replacementCalls, { exact: true })
  const focused = locator => locator.evaluate(node => node.ownerDocument.activeElement === node)
  assert.deepEqual(activeChildren(), [])
  phase('submenu-focus-open-first-party-command')
  await search.fill(command.title)
  await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
  await search.press('Enter')
  await marker(0, 0, 0).waitFor()
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  const installed = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.deepEqual([installed.selectedId, installed.digest, installed.enabled], [identity.installationId, identity.digest, true])
  await trigger.click()
  await parent.click()
  await marker(1, 0, 0).waitFor()
  assert.equal(await panel.getAttribute('aria-label'), 'More Tools')
  assert.equal(await panel.getByRole('combobox', { name: 'Search Actions', exact: true }).count(), 0)
  await original.waitFor()
  assert.equal(await focused(original), true, 'The original action must have focus before the worker replaces it')
  const oldRow = await original.elementHandle()
  assert.ok(oldRow)
  try {
    signal.throwIfAborted()
    assert.equal(existsSync(gate), false)
    phase('submenu-focus-release-worker-replacement')
    writeFileSync(gate, 'replace', { flag: 'wx', mode: 0o600 })
    await replacement.waitFor({ timeout: 5000 })
    assert.equal(await oldRow.evaluate(node => node.isConnected), false)
    assert.equal(await focused(back), true, 'Focus must move to Back after the original action disappears')
    await oldRow.evaluate(node => node.click())
    await shot('packaged-submenu-replacement-back.png')
    await page.keyboard.press('Escape')
    assert.equal(await parent.isVisible(), true, 'Escape must reopen the parent panel')
    assert.equal(await panel.getAttribute('aria-label'), 'Extension Actions')
    assert.equal(await focused(parent), true, 'Escape must restore focus to More Tools')
    assert.equal(await panel.isVisible(), true)
    assert.equal(await marker(1, 0, 0).isVisible(), true)
    await shot('packaged-submenu-replacement-escape.png')
  } finally {
    await oldRow.dispose()
  }
  phase('submenu-focus-check-current-callback')
  await parent.click()
  await marker(2, 0, 0).waitFor()
  await replacement.click()
  await marker(2, 0, 1).waitFor()
  await panel.waitFor({ state: 'hidden' })
  await delay(250)
  assert.equal(await marker(2, 0, 1).isVisible(), true)
  assert.deepEqual(activeChildren(), [child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return {
    children: [child],
    initialFocus: 'Original Action', replacementFocus: 'Back', escapeFocus: 'More Tools',
    searchHidden: true, panelStayedOpen: true, originalRowDetached: true,
    openedCallbacks: 2, originalActionCallbacks: 0, replacementActionCallbacks: 1,
    childRetired: true,
  }
}
