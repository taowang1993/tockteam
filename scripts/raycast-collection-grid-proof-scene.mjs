import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const commandManifest = Object.freeze({
  name: 'grid-collection-proof',
  author: 'Fixture Author',
  title: 'Grid Collection Proof',
  commands: Object.freeze([
    Object.freeze({ name: 'show', title: 'Grid Collection Proof', mode: 'view' }),
  ]),
})

const commandSource = `const React = require('react')
const api = require('@raycast/api')

const inlinePNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

exports.default = function Command() {
  const [selectedItemId, setSelectedItemId] = React.useState('tile-002')
  const [decoyVisible, setDecoyVisible] = React.useState(false)
  const [actionState, setActionState] = React.useState(null)
  const { push } = api.useNavigation()

  const onSelectionChange = async (id) => {
    if (id === 'tile-007') {
      await new Promise(resolve => setTimeout(resolve, 650))
      setDecoyVisible(true)
    }
    setSelectedItemId(id === null ? undefined : id)
  }

  const runIntended = async () => {
    setActionState('Intended Action Running')
    await new Promise(resolve => setTimeout(resolve, 800))
    setActionState('Intended Action Complete')
  }

  const openList = () => push(React.createElement(api.List, {
    navigationTitle: 'List Padding Proof',
    children: React.createElement(api.List.Item, { title: 'List Padding Row' }),
  }))

  const tiles = Array.from({ length: 80 }, (_, index) => {
    const number = String(index + 1).padStart(3, '0')
    const id = 'tile-' + number
    const props = { id, title: 'Grid Tile ' + number }
    if (id === 'tile-001') props.content = { value: { color: 'rgb(48 120 176)' }, tooltip: 'Standard RGB Color' }
    if (id === 'tile-002' || id === 'tile-009') props.content = inlinePNG
    if (id === 'tile-008' && actionState) props.title = actionState
    if (id === 'tile-007') {
      const actions = []
      if (decoyVisible) actions.push(React.createElement(api.Action, {
        key: 'inserted-decoy',
        title: 'Inserted Decoy',
        onAction: () => setActionState('Unexpected Decoy'),
      }))
      actions.push(React.createElement(api.Action, { key: 'run-intended', title: 'Run Intended', onAction: runIntended }))
      actions.push(React.createElement(api.Action, { key: 'open-list', title: 'Open List', onAction: openList }))
      props.actions = React.createElement(api.ActionPanel, null, ...actions)
    }
    return React.createElement(api.Grid.Item, { ...props, key: id })
  })

  return React.createElement(api.Grid, {
    navigationTitle: 'Grid Collection Proof',
    searchBarPlaceholder: selectedItemId ? 'Grid Selection ' + selectedItemId.replace('tile-', 'Tile ') : 'Grid Selection Empty',
    columns: 4,
    aspectRatio: '4/3',
    inset: 'md',
    fit: 'contain',
    filtering: true,
    selectedItemId,
    onSelectionChange,
  },
    ...tiles.slice(0, 8),
    React.createElement(api.Grid.Section, {
      title: 'Compact Tiles',
      columns: 3,
      aspectRatio: '16/9',
      inset: 'sm',
      fit: 'fill',
    }, ...tiles.slice(8)),
  )
}
`

const digest = '6b934ab231964bc87e35a8685d0e0ff624a0ae6508e9f249cfc9766e665a8b64'
const sourceSeal = {
  schemaVersion: 1,
  sha256: '0c733497d7045d9295aeb173142e8c3f868db33c0c04f32419b1d7691d0c5efd',
  files: 2,
  directories: 1,
  symlinks: 0,
  bytes: 2946,
}

export function prepareCollectionGridProof(fixture, userData) {
  const write = (name, bytes) => writeFileSync(join(fixture, name), bytes, { mode: 0o600, flag: 'wx' })
  write('package.json', JSON.stringify(commandManifest))
  write('show.js', commandSource)
  assert.deepEqual(fingerprintMacBundle(fixture), sourceSeal)
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest],
    [commandManifest.name, 'show', commandManifest.title, digest])
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const identity = { installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command, digest, sourceSeal }
  return { fixture, identity, startupArgs: [] }
}

function readCollectionState(actionTitle) {
  const input = document.querySelector('input[aria-label="Search Extension"]')
  if (!input) return null
  const viewport = input.parentElement
  const selected = [...viewport.querySelectorAll('[data-item-id][aria-selected="true"]')]
  const actionState = viewport.querySelector('[data-item-id="tile-008"] [data-slot="item-title"]')?.textContent ?? null
  if (actionTitle && actionState !== actionTitle) return null
  const extension = input.closest('[data-user-raycast="true"]')
  const actionFooter = extension?.querySelector('[data-slot="action-footer"]')
  const primary = actionFooter?.querySelector('[data-slot="item-primary"][data-user-raycast-action]')
  const actionsTrigger = actionFooter?.querySelector('button[aria-label="Actions"][aria-haspopup="dialog"]')
  const primaryAction = primary ? {
    title: primary.getAttribute('aria-label') ?? primary.textContent?.trim() ?? '',
    id: primary.dataset.userRaycastAction,
    disabled: primary.matches(':disabled') || primary.getAttribute('aria-disabled') === 'true',
  } : null
  const row = selected[0]
  const bounds = row?.getBoundingClientRect()
  const { top: viewportTop, bottom: viewportBottom } = viewport.getBoundingClientRect()
  const paging = viewport.querySelector('nav[aria-label="Result Pages"]')
  return {
    selected: selected.map(item => item.dataset.itemId), placeholder: input.placeholder,
    focusedItem: document.activeElement?.closest('[data-item-id]')?.dataset.itemId ?? null,
    rows: viewport.querySelectorAll('[data-item-id]').length,
    page: paging?.querySelector('[role="status"]')?.textContent ?? null,
    paging: paging ? [...paging.querySelectorAll('button')].map(button => button.disabled) : null,
    actionState, primaryAction,
    actionsTriggerDisabled: actionsTrigger ? actionsTrigger.matches(':disabled') || actionsTrigger.getAttribute('aria-disabled') === 'true' : null,
    searchDisabled: input.disabled,
    top: bounds?.top ?? null, bottom: bounds?.bottom ?? null, viewportTop, viewportBottom,
    scrollTop: viewport.scrollTop, scrollHeight: viewport.scrollHeight, clientHeight: viewport.clientHeight,
    fill: row ? getComputedStyle(row).backgroundColor : null,
    padding: row ? ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft'].map(side => getComputedStyle(row)[side]) : null,
  }
}

function readGridLayout() {
  const tracks = name => {
    const group = document.querySelector(`ul[role="grid"][aria-label="${name}"]`)
    return getComputedStyle(group).gridTemplateColumns.split(/\s+/u).map(Number.parseFloat)
  }
  const rect = element => {
    const { x, y, width, height, bottom } = element.getBoundingClientRect()
    return { x, y, width, height, bottom }
  }
  const tile = number => document.querySelector(`[data-item-id="tile-${number}"]`)
  const content = number => tile(number).querySelector('[data-slot="grid-content"]')
  const artwork = number => {
    const box = content(number)
    const image = box?.querySelector('img')
    if (!image?.complete || !image.naturalWidth) return null
    return {
      ...rect(box), padding: box.style.padding, canvasPadding: getComputedStyle(image.parentElement.parentElement).paddingTop,
      fit: getComputedStyle(image).objectFit, decoded: [image.naturalWidth, image.naturalHeight],
      captionTop: rect(tile(number).querySelector('[data-slot="item-title"]')).y,
    }
  }
  const colorBox = content('001')
  const swatch = colorBox?.querySelector('[role="img"]')
  return {
    root: tracks('Extension Results'), section: tracks('Compact Tiles'),
    positions: Object.fromEntries(['001', '002', '003', '004', '005', '007', '009', '010', '011', '012']
      .map(number => [number, rect(tile(number))])),
    color: swatch ? {
      ...rect(colorBox), swatch: rect(swatch), padding: colorBox.style.padding,
      rgb: getComputedStyle(swatch).backgroundColor, tooltip: swatch.title,
      captionTop: rect(tile('001').querySelector('[data-slot="item-title"]')).y,
    } : null,
    contain: artwork('002'), fill: artwork('009'),
  }
}

const pages = ['Items 1–64 of 80', 'Items 65–80 of 80']
const placeholder = id => id === null ? 'Grid Selection Empty' : `Grid Selection Tile ${id.slice(5)}`
const withinViewport = state => state.bottom > state.top && state.top >= state.viewportTop - 1 && state.bottom <= state.viewportBottom + 1

export async function runCollectionGridProof(page, { fixtures, phase, shot, activeChildren }) {
  const { fixture, identity } = fixtures
  const search = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const row = id => page.locator(`[data-item-id="${id}"][aria-selected="true"]`)
  const itemActionFooter = () => page.locator('[data-user-raycast="true"] [data-slot="action-footer"]')
  const itemPrimaryAction = () => itemActionFooter().locator('[data-slot="item-primary"][data-user-raycast-action]')
  const itemActionsTrigger = () => itemActionFooter().locator('button[aria-label="Actions"][aria-haspopup="dialog"]')
  const itemActionPanel = () => itemActionFooter().locator('[data-slot="action-panel"]')
  const button = name => page.getByRole('button', { name, exact: true })
  const read = () => page.evaluate(readCollectionState)
  const readItemActions = async () => {
    await itemActionsTrigger().click()
    const panel = itemActionPanel()
    const options = panel.locator('[role="option"][data-user-raycast-action]')
    await options.first().waitFor()
    const actions = await options.evaluateAll(nodes => nodes.map(option => ({
      title: option.getAttribute('aria-label') ?? option.textContent?.trim() ?? '',
      id: option.getAttribute('data-user-raycast-action'),
      disabled: option.matches(':disabled') || option.getAttribute('aria-disabled') === 'true',
    })))
    await page.keyboard.press('Escape')
    await panel.waitFor({ state: 'hidden' })
    return actions
  }
  const invokeItemAction = async title => {
    await itemActionsTrigger().click()
    const option = itemActionPanel().getByRole('option', { name: title, exact: true })
    await option.waitFor()
    assert.ok(await option.getAttribute('data-user-raycast-action'), 'The selected item action must remain an action control')
    await option.click()
  }
  const stateOnPage = (id, index) => waitFor(read, state =>
    state?.selected.length === 1 && state.selected[0] === id && state.placeholder === placeholder(id)
    && state.page === pages[index] && withinViewport(state), 15000)

  phase('collection-grid-open')
  assert.deepEqual(activeChildren(), [])
  await search.fill(commandManifest.title)
  await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
  await search.press('Enter')
  await collectionSearch.waitFor()
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.deepEqual([install.selectedId, install.digest, install.enabled], [identity.installationId, identity.digest, true])

  phase('collection-grid-geometry')
  const initial = await stateOnPage('tile-002', 0)
  assert.deepEqual([initial.rows, initial.paging, initial.searchDisabled], [64, [true, false], false])
  assert.ok(initial.scrollHeight > initial.clientHeight && initial.clientHeight > 0)
  assert.notEqual(initial.fill, 'rgba(0, 0, 0, 0)')
  const layout = await waitFor(() => page.evaluate(readGridLayout), state => state.color && state.contain && state.fill, 10000)
  assert.deepEqual([layout.root.length, layout.section.length], [4, 3])
  assert.ok([...layout.root, ...layout.section].every(width => Number.isFinite(width) && width > 0))
  for (const [first, sameRow, nextRow] of [['001', ['002', '003', '004'], '005'], ['009', ['010', '011'], '012']]) {
    const start = layout.positions[first], following = layout.positions[nextRow]
    for (const [index, number] of sameRow.entries()) {
      const tile = layout.positions[number], previous = layout.positions[sameRow[index - 1] ?? first]
      assert.ok(tile.x > previous.x && Math.abs(tile.y - start.y) < 1)
    }
    assert.ok(Math.abs(following.x - start.x) < 1 && following.y > start.y)
  }
  for (const [box, ratio, inset] of [[layout.color, 4 / 3, '10%'], [layout.contain, 4 / 3, '10%'], [layout.fill, 16 / 9, '5%']]) {
    assert.ok(Math.abs(box.width / box.height - ratio) < 0.01)
    assert.equal(box.padding, inset)
    assert.ok(box.captionTop >= box.bottom - 1)
  }
  assert.deepEqual([layout.color.rgb, layout.color.tooltip], ['rgb(48, 120, 176)', 'Standard RGB Color'])
  assert.ok(layout.color.swatch.width > 0 && layout.color.swatch.width < layout.color.width)
  assert.deepEqual([layout.contain.fit, layout.contain.decoded, layout.fill.fit, layout.fill.decoded], ['contain', [1, 1], 'cover', [1, 1]])
  assert.ok(Number.parseFloat(layout.contain.canvasPadding) > Number.parseFloat(layout.fill.canvasPadding) && Number.parseFloat(layout.fill.canvasPadding) > 0)
  await shot('packaged-grid-collection.png')

  phase('collection-grid-keyed-action')
  await row('tile-002').press('ArrowRight')
  const horizontal = await stateOnPage('tile-003', 0)
  const selectionStartedAt = performance.now()
  await row('tile-003').press('ArrowDown')
  const beforeAction = await read()
  assert.deepEqual(beforeAction.selected, ['tile-007'])
  assert.equal(beforeAction.placeholder, placeholder('tile-003'), 'Read the previous selection marker while the Grid callback is held')
  assert.ok(withinViewport(beforeAction))
  assert.equal(beforeAction.primaryAction?.title, 'Run Intended')
  const intendedActionId = beforeAction.primaryAction?.id
  assert.ok(intendedActionId)
  await itemPrimaryAction().click()
  const actionClickElapsedMs = performance.now() - selectionStartedAt
  assert.ok(actionClickElapsedMs < 650, 'Click the original action before the held selection callback can insert the decoy')
  const runningHandle = await page.waitForFunction(readCollectionState, 'Intended Action Running', { polling: 16, timeout: 5000 })
  let running
  try { running = await runningHandle.jsonValue() } finally { await runningHandle.dispose() }
  assert.deepEqual(running.selected, ['tile-007'])
  assert.equal(running.placeholder, placeholder('tile-007'))
  assert.equal(running.primaryAction?.title, 'Inserted Decoy')
  assert.notEqual(running.primaryAction?.id, intendedActionId)
  assert.deepEqual([running.paging, running.searchDisabled], [[true, true], true])
  assert.equal(running.primaryAction?.disabled, true)
  assert.equal(running.actionsTriggerDisabled, true, 'Secondary actions stay unavailable while the original action is pending')
  const complete = await waitFor(read, state => state?.actionState === 'Intended Action Complete' && !state.searchDisabled, 10000)
  assert.deepEqual([complete.selected, complete.paging], [['tile-007'], [true, false]])
  assert.equal(complete.primaryAction?.title, 'Inserted Decoy')
  assert.equal(complete.primaryAction?.disabled, false)
  assert.equal(complete.actionsTriggerDisabled, false)
  const completeActions = await readItemActions()
  assert.deepEqual(completeActions.map(action => action.title), ['Inserted Decoy', 'Run Intended', 'Open List'])
  assert.equal(completeActions[1].id, intendedActionId)
  assert.notEqual(completeActions[0].id, completeActions[1].id)
  assert.ok(completeActions.every(action => !action.disabled))

  phase('collection-grid-mounted-list')
  await invokeItemAction('Open List')
  const listRow = page.getByRole('row', { name: 'List Padding Row', exact: true })
  await listRow.waitFor()
  const list = await read()
  assert.deepEqual([list.selected.length, list.rows, list.page, list.padding], [1, 1, null, ['8px', '8px', '8px', '8px']])
  assert.ok(withinViewport(list))
  // Selected list rows use the launcher tint. Compare the grid to itself after Back.
  assert.equal(await listRow.getAttribute('data-slot'), 'list-row')
  assert.notEqual(list.fill, 'rgba(0, 0, 0, 0)', 'The selected list row must be highlighted')
  await shot('packaged-grid-collection-list-padding.png')
  await button('Back').click()
  const restored = await stateOnPage('tile-007', 0)
  assert.equal(restored.fill, initial.fill, 'Back restores the selected grid tile highlight')
  assert.deepEqual([restored.rows, restored.paging, restored.actionState], [64, [true, false], 'Intended Action Complete'])
  assert.ok(Math.abs(restored.scrollTop - complete.scrollTop) <= 1, 'Back restores the mounted Grid scroll offset')

  phase('collection-grid-paging-and-filter')
  await button('Next Results').click()
  const lastPage = await stateOnPage('tile-065', 1)
  assert.deepEqual([lastPage.rows, lastPage.paging, lastPage.focusedItem, lastPage.scrollTop], [16, [false, true], 'tile-065', 0])
  await shot('packaged-grid-collection-page-two.png')
  await button('Previous Results').click()
  const firstPage = await stateOnPage('tile-001', 0)
  assert.deepEqual([firstPage.rows, firstPage.paging, firstPage.focusedItem, firstPage.scrollTop], [64, [true, false], 'tile-001', 0])

  await collectionSearch.fill('absent-grid-proof-item')
  await page.getByText('No Matching Items', { exact: true }).waitFor()
  const empty = await waitFor(read, state => state?.placeholder === placeholder(null) && state.rows === 0, 10000)
  assert.deepEqual([empty.selected, empty.page, empty.paging], [[], null, null])
  await collectionSearch.fill('')
  const recovered = await stateOnPage('tile-001', 0)
  assert.deepEqual([recovered.rows, recovered.paging], [64, [true, false]])
  assert.deepEqual(activeChildren(), [child])

  await button('Back to Search').click()
  await search.waitFor()
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  return { children: [child], initial, layout, horizontal, beforeAction, actionClickElapsedMs, running, complete, list, restored, lastPage, firstPage, empty, recovered }
}
