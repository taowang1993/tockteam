import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = { name: 'show', title: 'Extension Actions Proof', mode: 'view' }
const manifest = { name: 'extension-actions-proof', author: 'Fixture Author', title: command.title, commands: [command] }
const needle = 'Needle Beyond Sixteen'
const commandSource = `const React = require('react')
const { Action, ActionPanel, List } = require('@raycast/api')
const h = React.createElement

exports.default = function ExtensionActionsProof() {
  const [calls, setCalls] = React.useState({ primary: [], peer: [] })
  const action = (row, title, marker) => h(Action, {
    title, onAction: () => setCalls(previous => ({ ...previous, [row]: [...previous[row], marker] })),
  })
  const subtitle = row => (calls[row].at(-1) ?? 'Idle') + ' ' + calls[row].length
  const routines = Array.from({ length: 21 }, (_, index) => {
    const title = 'Routine Action ' + String(index + 1).padStart(2, '0')
    return action('primary', title, title)
  })
  return h(List, { navigationTitle: 'Extension Actions Proof' },
    h(List.Item, { id: 'primary', title: 'Action Catalog', subtitle: subtitle('primary'),
      actions: h(ActionPanel, null,
        h(ActionPanel.Section, { title: 'Routine Actions' }, ...routines),
        h(ActionPanel.Section, { title: 'Nested Actions' },
          h(ActionPanel.Submenu, { title: 'More Tools' }, action('primary', ${JSON.stringify(needle)}, 'Primary Needle')))) }),
    h(List.Item, { id: 'peer', title: 'Peer Catalog', subtitle: subtitle('peer'),
      actions: h(ActionPanel, null, h(ActionPanel.Section, { title: 'Peer Tools' }, action('peer', ${JSON.stringify(needle)}, 'Peer Needle'))) }))
}
`

export function prepareExtensionActionsProof(fixture, userData) {
  writeFileSync(join(fixture, 'package.json'), JSON.stringify(manifest), { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'show.js'), commandSource, { flag: 'wx', mode: 0o600 })
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, command.name)
  assert.deepEqual([candidate.extensionId, candidate.command], [manifest.name, command.name])
  install.approve(candidate.digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const identity = { installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command,
    digest: candidate.digest, sourceSeal: fingerprintMacBundle(fixture) }
  return { fixture, identity }
}

async function measurePanel(panel) {
  const layout = await panel.evaluate(element => {
    const search = element.querySelector('[role="combobox"]'), list = element.querySelector('[role="listbox"]')
    if (!search || !list) throw Error('Action panel controls are unavailable')
    const bounds = node => {
      const { left, top, right, bottom } = node.getBoundingClientRect()
      return { left, top, right, bottom }
    }
    return { viewport: [innerWidth, innerHeight], panel: bounds(element), search: bounds(search), list: bounds(list),
      scrollHeight: list.scrollHeight, clientHeight: list.clientHeight }
  })
  assert.deepEqual(layout.viewport, [1512, 949])
  assert.ok(layout.panel.left >= -1 && layout.panel.top >= -1
    && layout.panel.right <= layout.viewport[0] + 1 && layout.panel.bottom <= layout.viewport[1] + 1)
  assert.ok(layout.clientHeight > 0 && layout.scrollHeight > layout.clientHeight)
  assert.ok(layout.list.bottom <= layout.search.top + 1 && layout.search.bottom <= layout.panel.bottom + 1)
  return layout
}

export async function verifyExtensionActionSelectionFill(panel) {
  const search = panel.getByRole('combobox', { name: 'Search Actions', exact: true })
  const options = panel.getByRole('option')
  const read = () => options.evaluateAll(rows => rows.slice(0, 3).map(row => ({
    selected: row.getAttribute('aria-selected') === 'true',
    fill: getComputedStyle(row).backgroundColor,
  })))
  const before = await read()
  await search.press('ArrowDown')
  const after = await read()
  assert.deepEqual(before.map(row => row.selected), [true, false, false])
  assert.deepEqual(after.map(row => row.selected), [false, true, false])
  const [selected, ordinary, neighbor] = before.map(row => row.fill)
  assert.notEqual(selected, 'rgba(0, 0, 0, 0)', 'The selected action must have a visible fill')
  assert.equal(ordinary, neighbor, 'Both unselected actions must have the same fill')
  assert.notEqual(selected, ordinary, 'The keyboard-selected action must have a different fill from its neighbors')
  assert.deepEqual(after.map(row => row.fill), [ordinary, selected, neighbor], 'The highlight must move and clear its previous row')
  return { before, after }
}

export async function runExtensionActionsProof(page, { fixtures, phase, shot, activeChildren }) {
  const { fixture, identity } = fixtures
  const launcherSearch = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const trigger = page.getByRole('button', { name: 'Actions', exact: true })
  const panel = page.getByRole('dialog', { name: 'Extension Actions', exact: true })
  const query = panel.getByRole('combobox', { name: 'Search Actions', exact: true })
  const options = panel.getByRole('option')
  const group = name => panel.getByRole('group', { name, exact: true })
  const primary = page.locator('[data-item-id="primary"]')
  const peer = page.locator('[data-item-id="peer"]')
  const marker = (row, value) => row.getByText(value, { exact: true })
  const expectActiveOption = async name => {
    const active = panel.getByRole('option', { name, exact: true, selected: true })
    await active.waitFor()
    assert.equal(await query.getAttribute('aria-activedescendant'), await active.getAttribute('id'))
  }
  const focused = locator => locator.evaluate(node => node.ownerDocument.activeElement === node)

  phase('extension-actions-open')
  assert.deepEqual(activeChildren(), [])
  await launcherSearch.fill(command.title)
  await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
  await launcherSearch.press('Enter')
  await primary.and(page.locator('[aria-selected="true"]')).waitFor()
  await collectionSearch.waitFor()
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.deepEqual([install.selectedId, install.digest, install.enabled], [identity.installationId, identity.digest, true])
  // Give the independent process census two opportunities to observe the live command.
  await delay(1250)
  assert.deepEqual(activeChildren(), [child])
  await collectionSearch.press('Meta+k')
  await query.waitFor()
  assert.equal(await focused(query), true)
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true')
  assert.deepEqual([await group('Routine Actions').getByRole('option').count(), await group('More Tools').getByRole('option').count()], [21, 1])
  assert.equal(await group('Peer Tools').count(), 0)
  assert.equal(await options.count(), 22)
  await expectActiveOption('Routine Action 01')
  const selectionFill = await verifyExtensionActionSelectionFill(panel)
  await expectActiveOption('Routine Action 02')
  const layout = await measurePanel(panel)
  await shot('packaged-extension-actions-groups.png')

  phase('extension-actions-no-results')
  await query.fill('zzzz nonmatching zzzz')
  await panel.getByRole('status').filter({ hasText: 'No Results' }).waitFor()
  assert.equal(await options.count(), 0)
  assert.equal(await query.getAttribute('aria-activedescendant'), null)
  await query.press('Enter')
  assert.ok(await panel.isVisible())
  assert.ok(await marker(primary, 'Idle 0').isVisible() && await marker(peer, 'Idle 0').isVisible())
  await shot('packaged-extension-actions-empty.png')
  await query.press('Escape')
  assert.equal(await query.inputValue(), '')
  assert.equal(await options.count(), 22)
  await query.press('Escape')
  await panel.waitFor({ state: 'hidden' })
  assert.equal(await focused(collectionSearch), true)

  phase('extension-actions-fuzzy-invoke')
  await collectionSearch.press('Meta+k')
  await query.fill('ndl')
  await expectActiveOption(needle)
  assert.equal(await options.count(), 1)
  assert.equal(await group('Routine Actions').count(), 0)
  await shot('packaged-extension-actions-filtered.png')
  const retired = await options.elementHandle()
  assert.ok(retired)
  try {
    await query.press('Enter')
    await marker(primary, 'Primary Needle 1').waitFor()
    await panel.waitFor({ state: 'hidden' })
    assert.equal(await retired.evaluate(node => {
      const detached = !node.isConnected
      node.click()
      return detached
    }), true)
  } finally {
    await retired.dispose()
  }

  phase('extension-actions-current-row')
  await collectionSearch.press('ArrowDown')
  await peer.and(page.locator('[aria-selected="true"]')).waitFor()
  await trigger.click()
  await query.waitFor()
  assert.equal(await group('More Tools').count(), 0)
  assert.equal(await group('Peer Tools').getByRole('option', { name: needle, exact: true }).count(), 1)
  await expectActiveOption(needle)
  await query.press('Enter')
  await marker(peer, 'Peer Needle 1').waitFor()
  assert.ok(await marker(primary, 'Primary Needle 1').isVisible())
  assert.deepEqual(activeChildren(), [child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await launcherSearch.waitFor()
  await panel.waitFor({ state: 'hidden' })
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return { children: [child], groups: { routine: 21, submenu: 1 }, layout, selectionFill, arrowSelection: true, noResults: true,
    escapeRestoredFocus: true, fuzzyMatched: true, retiredOptionDetached: true, primaryCalls: 1, peerCalls: 1, childRetired: true }
}
