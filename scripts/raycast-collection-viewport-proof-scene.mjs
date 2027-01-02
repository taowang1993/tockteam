import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const commandManifest = Object.freeze({
  name: 'collection-viewport-proof',
  author: 'Fixture Author',
  title: 'Collection Viewport Proof',
  commands: Object.freeze([
    Object.freeze({ name: 'show', title: 'Collection Viewport Proof', mode: 'view' }),
  ]),
})

const commandSource = `const React = require('react')
const api = require('@raycast/api')

const rows = Array.from({ length: 96 }, (_, index) => {
  const number = String(index + 1).padStart(3, '0')
  return { id: 'row-' + number, title: 'Collection Row ' + number }
})

exports.default = function Command() {
  const [selectedItemId, setSelectedItemId] = React.useState('row-063')
  const { push } = api.useNavigation()
  const onSelectionChange = async (id) => {
    if (id === 'row-064' || id === 'row-065') await new Promise(resolve => setTimeout(resolve, 400))
    if (id === 'row-080') throw new Error('Proof Selection Rejected')
    if (id === 'row-081') await new Promise(resolve => setTimeout(resolve, 700))
    if (id === 'row-082') throw new Error('Later Selection Rejected')
    setSelectedItemId(id === null ? undefined : id)
  }
  const items = rows.map(row => React.createElement(api.List.Item, {
    id: row.id,
    title: row.title,
    actions: React.createElement(api.ActionPanel, null,
      React.createElement(api.Action, {
        title: 'Select Row 79',
        onAction: () => setSelectedItemId('row-079'),
      }),
      React.createElement(api.Action, {
        title: 'Open Detail',
        onAction: () => push(React.createElement(api.Detail, {
          navigationTitle: 'Collection Detail',
          markdown: '## ' + row.title + '\\n\\nThis is an inert detail view.',
        })),
      }),
    ),
  }))
  return React.createElement(api.List, {
    navigationTitle: 'Collection Viewport Proof',
    searchBarPlaceholder: 'Search Collection Rows (Row ' + (selectedItemId?.slice(4) ?? 'None') + ')',
    selectedItemId,
    onSelectionChange,
  }, ...items)
}
`

const digest = '8fc0a10ae37b797f6a14f4f04fb948353a938cfaecd6ea6feec6004e423825ac'

export function prepareCollectionViewportProof(fixture, userData) {
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify(commandManifest))
  write('show.js', commandSource)
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.equal(candidate.extensionId, commandManifest.name)
  assert.equal(candidate.command, 'show')
  assert.equal(candidate.digest, digest)
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const identity = { installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command, digest, sourceSeal: fingerprintMacBundle(fixture) }
  return { fixture, identity, startupArgs: [] }
}

const resultPages = ['Items 1–64 of 96', 'Items 65–96 of 96']

function readCollectionViewport(expectedPlaceholder) {
  const input = document.querySelector('input[aria-label="Search Extension"]')
  if (!input || (expectedPlaceholder !== undefined && input.placeholder !== expectedPlaceholder)) return null
  const { parentElement: viewport, placeholder } = input
  const rows = viewport?.querySelectorAll('[data-item-id][aria-selected="true"]')
  if (rows?.length !== 1) return { placeholder, selected: null }
  const [row] = rows
  const { top, bottom } = row.getBoundingClientRect()
  const { top: viewportTop, bottom: viewportBottom } = viewport.getBoundingClientRect()
  const neighbor = row.nextElementSibling ?? row.previousElementSibling
  return {
    placeholder,
    selected: row.dataset.itemId,
    page: viewport.querySelector('nav[aria-label="Result Pages"] [role="status"]')?.textContent,
    rows: viewport.querySelectorAll('[data-item-id]').length,
    top, bottom, viewportTop, viewportBottom,
    scrollTop: viewport.scrollTop,
    scrollHeight: viewport.scrollHeight,
    clientHeight: viewport.clientHeight,
    selectedFill: getComputedStyle(row).backgroundColor,
    neighborFill: neighbor && getComputedStyle(neighbor).backgroundColor,
  }
}

export async function runCollectionViewportProof(page, { fixtures, phase, shot, activeChildren }) {
  const { fixture, identity } = fixtures
  const search = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const waitForSelectionProjection = id => page.getByPlaceholder(`Search Collection Rows (Row ${id.slice(4)})`, { exact: true }).waitFor()
  const itemRow = id => page.locator(`[data-item-id="${id}"]`)
  const row = id => page.locator(`[data-item-id="${id}"][aria-selected="true"]`)
  const itemActionFooter = () => page.locator('[data-user-raycast="true"] [data-slot="action-footer"]')
  const itemPrimaryAction = () => itemActionFooter().locator('[data-slot="item-primary"][data-user-raycast-action]')
  const itemActionsTrigger = () => itemActionFooter().locator('button[aria-label="Actions"][aria-haspopup="dialog"]')
  const itemActionPanel = () => itemActionFooter().locator('[data-slot="action-panel"]')
  const alert = page.getByRole('alert')
  const checkCollectionState = (state, id, index) => {
    assert.equal(state?.selected, id)
    assert.equal(state.page, resultPages[index])
    assert.ok(state.top >= state.viewportTop - 1 && state.bottom <= state.viewportBottom + 1)
    assert.equal(state.rows, index === 0 ? 64 : 32)
    assert.ok(state.bottom > state.top && state.clientHeight > 0 && state.scrollHeight > state.clientHeight)
    assert.ok(state.neighborFill, 'The selected row must have a neighboring row for the appearance check')
    assert.notEqual(state.selectedFill, 'rgba(0, 0, 0, 0)', 'The selected row must have a visible fill')
    assert.notEqual(state.selectedFill, state.neighborFill, 'The selected fill must differ from the neighboring row')
    return state
  }
  const collectionState = async (id, index) => checkCollectionState(await waitFor(() => page.evaluate(readCollectionViewport), state =>
    state?.selected === id && state.page === resultPages[index] && state.top >= state.viewportTop - 1 && state.bottom <= state.viewportBottom + 1, 15000), id, index)
  const selectAction = async (id, title, viaPanel = false) => {
    await itemRow(id).waitFor()
    if (!(await row(id).count())) await itemRow(id).click()
    await row(id).waitFor()
    const primary = itemPrimaryAction()
    if (!viaPanel) {
      assert.equal(await primary.getAttribute('aria-label'), title)
      await primary.click()
      return
    }
    await itemActionsTrigger().click()
    const option = itemActionPanel().getByRole('option', { name: title, exact: true })
    await option.waitFor()
    assert.ok(await option.getAttribute('data-user-raycast-action'), 'The selected item action must remain an action control')
    await option.click()
  }

  phase('collection-viewport-open')
  assert.deepEqual(activeChildren(), [])
  await search.fill(commandManifest.title)
  await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
  await search.press('Enter')
  await collectionSearch.waitFor()
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.equal(install.selectedId, identity.installationId)
  assert.equal(install.digest, identity.digest)
  assert.equal(install.enabled, true)

  const initialSeed = await collectionState('row-063', 0)
  assert.ok(initialSeed.scrollTop > 0)
  await shot('packaged-collection-viewport.png')
  phase('collection-viewport-rapid-keys')
  const rapidKeysStartedAt = performance.now()
  await collectionSearch.press('ArrowDown')
  const samePage = await collectionState('row-064', 0)
  await collectionSearch.press('ArrowDown')
  const rapidKeyElapsedMs = performance.now() - rapidKeysStartedAt
  assert.ok(rapidKeyElapsedMs < 400, 'Send both selection keys while the first callback is held')
  const earlierPlaceholder = 'Search Collection Rows (Row 064)'
  // Wait only for the earlier callback marker. The selected row in that snapshot must already be on page two.
  const projection = await page.waitForFunction(readCollectionViewport, earlierPlaceholder, { polling: 16, timeout: 5000 })
  let olderProjection
  try { olderProjection = await projection.jsonValue() } finally { await projection.dispose() }
  assert.equal(olderProjection.placeholder, earlierPlaceholder)
  checkCollectionState(olderProjection, 'row-065', 1)
  await waitForSelectionProjection('row-065')
  const nextPage = await collectionState('row-065', 1)
  assert.equal(await page.locator('[data-item-id="row-064"]').count(), 0)

  phase('collection-viewport-mounted-back')
  await selectAction('row-065', 'Select Row 79')
  await waitForSelectionProjection('row-079')
  const changedSeed = await collectionState('row-079', 1)
  assert.ok(changedSeed.scrollTop > 0)
  await selectAction('row-079', 'Open Detail', true)
  await page.getByRole('heading', { name: 'Collection Row 079', exact: true }).waitFor()
  assert.equal(await collectionSearch.count(), 0)
  assert.deepEqual(activeChildren(), [child])
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  const mountedBack = await collectionState('row-079', 1)
  assert.ok(Math.abs(mountedBack.scrollTop - changedSeed.scrollTop) <= 1, 'Back restores the mounted scroll offset')
  await shot('packaged-collection-mounted-back.png')

  phase('collection-viewport-feedback-retry')
  const firstError = alert.filter({ hasText: 'Proof Selection Rejected' })
  await row('row-079').press('ArrowDown')
  await firstError.waitFor()
  const failed = { viewport: await collectionState('row-080', 1), feedback: await firstError.textContent() }
  const retryStart = performance.now()
  await row('row-080').press('ArrowDown')
  await row('row-081').waitFor()
  assert.equal(await firstError.isVisible(), true)
  const pending = { feedback: await firstError.textContent(), observedWithinMs: performance.now() - retryStart }
  assert.equal(pending.feedback, failed.feedback)
  assert.ok(pending.observedWithinMs < 700, 'Read the original alert before the fixture can finish its retry')
  await firstError.waitFor({ state: 'hidden' })
  assert.equal(await alert.count(), 0)
  await waitForSelectionProjection('row-081')
  const recovered = await collectionState('row-081', 1)
  await shot('packaged-collection-recovered.png')
  const laterError = alert.filter({ hasText: 'Later Selection Rejected' })
  await row('row-081').press('ArrowDown')
  await laterError.waitFor()
  const laterFailure = { viewport: await collectionState('row-082', 1), feedback: await laterError.textContent() }
  assert.deepEqual(activeChildren(), [child])

  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return { children: [child], initialSeed, samePage, rapidKeys: { elapsedMs: rapidKeyElapsedMs, maximumMs: 400 }, olderProjection, nextPage, changedSeed, mountedBack, failed, pending, recovered, laterFailure }
}
