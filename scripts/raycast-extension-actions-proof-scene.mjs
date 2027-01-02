import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Script } from 'node:vm'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const command = { name: 'show', title: 'Extension Actions Proof', mode: 'view' }
const manifest = { name: 'extension-actions-proof', author: 'Fixture Author', title: command.title, commands: [command] }
const needle = 'Needle Beyond Sixteen'
const commandSource = `const React = require('react')
const { Action, ActionPanel, Detail, Form, Grid, List, useNavigation } = require('@raycast/api')
const h = React.createElement
const icon = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

function GridScope() {
  const [primary, setPrimary] = React.useState(0)
  const [global, setGlobal] = React.useState(0)
  const [selectedItemId, setSelectedItemId] = React.useState('grid-current')
  return h(Grid, { navigationTitle: 'Grid Action Scope', selectedItemId, onSelectionChange: setSelectedItemId,
    actions: h(ActionPanel, null, h(Action, { title: 'Record Grid Global', onAction: () => setGlobal(n => n + 1) })) },
    h(Grid.Item, { id: 'grid-current', title: 'Grid Action Tile', content: icon,
      subtitle: 'Grid Primary ' + primary + ' Global ' + global,
      actions: h(ActionPanel, null, h(Action, { title: 'Record Grid Primary', onAction: () => setPrimary(n => n + 1) })) }),
    h(Grid.Item, { id: 'grid-global', title: 'Grid Global Tile', content: icon }))
}

function DetailScope() {
  const [primary, setPrimary] = React.useState(0)
  const [removed, setRemoved] = React.useState(0)
  return h(Detail, { markdown: '# Detail Action Scope\\n\\nDetail Primary ' + primary + ' Remove ' + removed,
    actions: h(ActionPanel, null,
      h(Action, { title: 'Record Detail Primary', onAction: () => setPrimary(n => n + 1) }),
      h(Action, { title: 'Remove Fixture Entry', icon: { source: icon }, style: Action.Style.Destructive,
        shortcut: { modifiers: ['cmd'], key: 'j' }, onAction: () => setRemoved(n => n + 1) })) })
}

function EmptyScope() {
  const [calls, setCalls] = React.useState(0)
  return h(List, { navigationTitle: 'Empty Action Scope' },
    h(List.EmptyView, { title: 'Empty Action Scope', description: 'Empty Primary ' + calls,
      actions: h(ActionPanel, null, h(Action, { title: 'Record Empty Primary', onAction: () => setCalls(n => n + 1) })) }))
}

function FormScope() {
  const [result, setResult] = React.useState({ count: 0, draft: '' })
  return h(Form, { actions: h(ActionPanel, null, h(Action.SubmitForm, { title: 'Save Scope Form', onSubmit: values => {
    if (Object.keys(values).length !== 1 || typeof values.draft !== 'string') throw Error('Unexpected scope form values')
    setResult(previous => ({ count: previous.count + 1, draft: values.draft }))
  } }), result.count ? h(Action, { title: 'Reset Scope Form', onAction: () => setResult({ count: 0, draft: '' }) }) : null) },
    h(Form.TextField, { id: 'draft', title: 'Scope Draft', defaultValue: 'Initial Scope Draft' }),
    h(Form.Description, { text: result.count ? 'Scope Form Saved ' + result.count + ' ' + result.draft : 'Scope Form Idle' }))
}

exports.default = function ExtensionActionsProof() {
  const [calls, setCalls] = React.useState({ primary: [], peer: [] })
  const { push } = useNavigation()
  const action = (row, title, marker) => h(Action, {
    title, onAction: () => setCalls(previous => ({ ...previous, [row]: [...previous[row], marker] })),
  })
  const open = (title, component) => h(Action, { title, onAction: () => push(h(component)) })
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
      actions: h(ActionPanel, null, h(ActionPanel.Section, { title: 'Peer Tools' }, action('peer', ${JSON.stringify(needle)}, 'Peer Needle'))) }),
    h(List.Item, { id: 'scopes', title: 'Action Scopes', actions: h(ActionPanel, null,
      open('Open Grid Scope', GridScope), open('Open Detail Scope', DetailScope),
      open('Open Empty Scope', EmptyScope), open('Open Form Scope', FormScope)) }))
}
`

export function prepareExtensionActionsProof(fixture, userData) {
  new Script(commandSource)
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
  assert.ok(layout.search.top >= layout.panel.top - 1 && layout.search.bottom <= layout.list.top + 1 && layout.list.bottom <= layout.panel.bottom + 1)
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
  const scopes = page.locator('[data-item-id="scopes"]')
  const selected = page.locator('[aria-selected="true"]')
  const back = page.getByRole('button', { name: 'Back', exact: true })
  const readyForActions = () => trigger.and(page.locator(':enabled')).waitFor()
  const marker = (row, value) => row.getByText(value, { exact: true })
  const expectActiveOption = async name => {
    const active = panel.getByRole('option', { name, exact: true, selected: true })
    await active.waitFor()
    assert.equal(await query.getAttribute('aria-activedescendant'), await active.getAttribute('id'))
  }
  const focused = locator => locator.evaluate(node => node.ownerDocument.activeElement === node)
  const invokeFromPanel = async name => {
    await expectActiveOption(name)
    await query.press('Enter')
    await panel.waitFor({ state: 'hidden' })
  }
  const openScope = async name => {
    await scopes.and(selected).waitFor()
    await readyForActions()
    await collectionSearch.press('Meta+k')
    await query.fill(name)
    await invokeFromPanel(name)
    await back.waitFor()
  }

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

  phase('extension-actions-list-primary')
  await collectionSearch.press('Enter')
  await marker(primary, 'Routine Action 01 1').waitFor()
  await readyForActions()
  await collectionSearch.press('Meta+k')
  await invokeFromPanel('Routine Action 01')
  await marker(primary, 'Routine Action 01 2').waitFor()
  await readyForActions()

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
    await marker(primary, 'Primary Needle 3').waitFor()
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
  await readyForActions()
  await collectionSearch.press('ArrowDown')
  await peer.and(page.locator('[aria-selected="true"]')).waitFor()
  await trigger.click()
  await query.waitFor()
  assert.equal(await group('More Tools').count(), 0)
  assert.equal(await group('Peer Tools').getByRole('option', { name: needle, exact: true }).count(), 1)
  await expectActiveOption(needle)
  await query.press('Enter')
  await marker(peer, 'Peer Needle 1').waitFor()
  assert.ok(await marker(primary, 'Primary Needle 3').isVisible())

  phase('extension-actions-grid-scope')
  await readyForActions()
  await collectionSearch.press('ArrowDown')
  await openScope('Open Grid Scope')
  const grid = page.locator('[data-item-id="grid-current"]')
  const globalTile = page.locator('[data-item-id="grid-global"]')
  await grid.and(selected).waitFor()
  await readyForActions()
  await collectionSearch.press('Enter')
  await marker(grid, 'Grid Primary 1 Global 0').waitFor()
  await readyForActions()
  await collectionSearch.press('Meta+k')
  await invokeFromPanel('Record Grid Primary')
  await marker(grid, 'Grid Primary 2 Global 0').waitFor()
  await readyForActions()
  await collectionSearch.press('Meta+k')
  await query.fill('Record Grid Global')
  await invokeFromPanel('Record Grid Global')
  await marker(grid, 'Grid Primary 2 Global 1').waitFor()
  await readyForActions()
  await marker(globalTile, 'Grid Global Tile').click()
  await globalTile.and(selected).waitFor()
  await collectionSearch.press('Enter')
  await marker(grid, 'Grid Primary 2 Global 2').waitFor()
  await back.click()

  phase('extension-actions-detail-scope')
  await openScope('Open Detail Scope')
  const detail = page.getByRole('region', { name: 'Extension Detail', exact: true })
  const detailPrimary = page.getByRole('option', { name: 'Record Detail Primary', exact: true })
  await marker(detail, 'Detail Primary 0 Remove 0').waitFor()
  await readyForActions()
  const detailEntryFocus = await page.evaluate(() => {
    const active = document.activeElement
    return { tag: active?.tagName ?? null, label: active?.getAttribute('aria-label') ?? null,
      inCommand: Boolean(active?.closest('[data-user-raycast="true"]')) }
  })
  await page.keyboard.press('Enter')
  try {
    await marker(detail, 'Detail Primary 1 Remove 0').waitFor({ timeout: 5000 })
  } catch (error) {
    throw new Error(`Detail Enter did not invoke its primary action. Focus before Enter was ${JSON.stringify(detailEntryFocus)}`, { cause: error })
  }
  await readyForActions()
  await page.keyboard.press('Meta+k')
  await invokeFromPanel('Record Detail Primary')
  await marker(detail, 'Detail Primary 2 Remove 0').waitFor()
  await readyForActions()
  await page.keyboard.press('Meta+k')
  await query.waitFor()
  const destructive = panel.getByRole('option', { name: 'Remove Fixture Entry', exact: true })
  const image = destructive.locator('[data-slot="action-icon"] img')
  await image.waitFor()
  await waitFor(() => image.evaluate(node => node.complete && node.naturalWidth === 1 && node.naturalHeight === 1), Boolean, 5000)
  assert.equal(await destructive.getAttribute('aria-description'), 'Destructive Action')
  assert.equal(await destructive.getAttribute('aria-keyshortcuts'), 'Meta+J')
  assert.equal(await destructive.locator('kbd').textContent(), '⌘J')
  const textColor = control => control.evaluate(node => getComputedStyle(node).color)
  assert.notEqual(await textColor(destructive), await textColor(detailPrimary))
  await shot('packaged-extension-actions-detail-scope.png')
  await query.press('Meta+j')
  await marker(detail, 'Detail Primary 2 Remove 1').waitFor()
  await back.click()

  phase('extension-actions-empty-scope')
  await openScope('Open Empty Scope')
  const empty = page.locator('[data-slot="empty-view"]')
  await marker(empty, 'Empty Primary 0').waitFor()
  await readyForActions()
  await collectionSearch.press('Enter')
  await marker(empty, 'Empty Primary 1').waitFor()
  await readyForActions()
  await collectionSearch.press('Meta+k')
  await invokeFromPanel('Record Empty Primary')
  await marker(empty, 'Empty Primary 2').waitFor()
  await back.click()

  phase('extension-actions-form-scope')
  await openScope('Open Form Scope')
  const draft = page.getByRole('textbox', { name: 'Scope Draft', exact: true })
  const form = page.getByRole('form', { name: 'Extension Form', exact: true })
  await draft.fill('Edited Scope Draft')
  // A lone submit button has no secondary Actions menu until the first save adds Reset.
  assert.equal(await trigger.isVisible(), false)
  await draft.press('Meta+k')
  assert.equal(await panel.isVisible(), false)
  assert.equal(await focused(draft), true)
  await marker(form, 'Scope Form Idle').waitFor()
  await draft.press('Meta+Enter')
  await marker(form, 'Scope Form Saved 1 Edited Scope Draft').waitFor()
  await readyForActions()
  await draft.press('Meta+k')
  await panel.getByRole('option', { name: 'Reset Scope Form', exact: true }).waitFor()
  await invokeFromPanel('Save Scope Form')
  await marker(form, 'Scope Form Saved 2 Edited Scope Draft').waitFor()
  await back.click()
  await scopes.and(selected).waitFor()

  assert.deepEqual(activeChildren(), [child])
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await launcherSearch.waitFor()
  await panel.waitFor({ state: 'hidden' })
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return { children: [child], groups: { routine: 21, submenu: 1 }, layout, selectionFill, arrowSelection: true, noResults: true,
    escapeRestoredFocus: true, fuzzyMatched: true, retiredOptionDetached: true, primaryCalls: 3, peerCalls: 1, childRetired: true,
    scopes: { listPrimary: 2, gridPrimary: 2, gridGlobal: 2, detailPrimary: 2, detailDestructiveShortcut: 1,
      detailEntryFocus, emptyPrimary: 2, formSubmissions: 2 } }
}
