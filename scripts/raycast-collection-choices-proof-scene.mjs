import assert from 'node:assert/strict'
import { lstatSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const packageSource = "{\n  \"name\": \"collection-choices-proof\",\n  \"title\": \"Collection Choices Proof\",\n  \"commands\": [\n    {\n      \"name\": \"show\",\n      \"title\": \"Collection Choices Proof\",\n      \"mode\": \"view\"\n    }\n  ]\n}\n"
const commandSource = "const React = require('react')\nconst { Action, ActionPanel, Grid, Icon, List, useNavigation } = require('@raycast/api')\n\nglobal.fetch = () => { throw new Error('Network access is disabled in this fixture') }\n\nconst h = React.createElement\nconst fixedDate = new Date('2026-10-18T12:00:00.000Z')\nconst regions = [\n  ['asia', 'Asia'],\n  ['europe', 'Europe'],\n  ['north-america', 'North America'],\n]\n\nfunction AccessoryDetail() {\n  return h(List.Item.Detail, {\n    markdown: '# Accessory Sample\\n\\nThe same fixed date, tag, built-in icon, and literal tooltip remain attached to this row.',\n  })\n}\n\nfunction AccessoryRow({ isShowingDetail, onToggle }) {\n  return h(List.Item, {\n    id: 'accessory-sample',\n    title: 'Accessory Sample',\n    subtitle: 'Text, Date, Tag, Icon, and Tooltip',\n    accessories: [\n      { text: 'North Region', tooltip: 'Literal Text Accessory' },\n      { date: fixedDate, tooltip: 'Fixed Reference Date' },\n      { tag: { value: 'Ready', color: { light: '#2563EB', dark: '#60A5FA' } } },\n      { icon: Icon.Star, tooltip: 'Built-In Star Icon' },\n    ],\n    detail: isShowingDetail ? h(AccessoryDetail) : undefined,\n    actions: h(ActionPanel, null,\n      h(Action, {\n        title: isShowingDetail ? 'Hide Accessory Detail' : 'Show Accessory Detail',\n        icon: Icon.Star,\n        onAction: onToggle,\n      }),\n    ),\n  })\n}\n\nfunction BackAction({ onAction }) {\n  return h(Action, { title: 'Back to Collections', icon: Icon.Star, onAction })\n}\n\nfunction DefaultListDropdown({ recordParentAction }) {\n  const navigation = useNavigation()\n  const [trace, setTrace] = React.useState('No Selection Callbacks Yet')\n  const [actionCount, setActionCount] = React.useState(0)\n  const [showDetails, setShowDetails] = React.useState(false)\n  const recordAction = () => {\n    recordParentAction()\n    setActionCount(count => count + 1)\n  }\n  const dropdown = List.Dropdown({\n    id: 'default-region',\n    storeValue: true,\n    tooltip: 'Default Region',\n    defaultValue: 'europe',\n    onChange: async value => {\n      recordAction()\n      setTrace(`Selection Received: ${value}`)\n      await new Promise(resolve => setTimeout(resolve, 60))\n      setTrace(`Selection Acknowledged: ${value}`)\n    },\n    children: h(List.Dropdown.Section, { title: 'Regions' },\n      ...regions.map(([value, title]) => h(List.Dropdown.Item, { key: value, value, title, icon: Icon.Star })),\n    ),\n  })\n  return h(List, {\n    searchBarAccessory: dropdown,\n    isShowingDetail: showDetails,\n    selectedItemId: 'accessory-sample',\n    actions: h(ActionPanel, null, h(BackAction, { onAction: () => navigation.pop() })),\n  },\n  h(List.Item, { id: 'default-summary', title: 'Default Region Choices', subtitle: trace }),\n  h(List.Item, { id: 'action-count', title: 'Action Count', subtitle: String(actionCount) }),\n  h(AccessoryRow, {\n    isShowingDetail: showDetails,\n    onToggle: () => { recordAction(); setShowDetails(value => !value) },\n  }),\n  )\n}\n\nfunction ControlledListDropdown({ recordParentAction }) {\n  const navigation = useNavigation()\n  const [value, setValue] = React.useState('asia')\n  const [trace, setTrace] = React.useState('No Selection or Search Callbacks Yet')\n  const [actionCount, setActionCount] = React.useState(0)\n  const [showDetails, setShowDetails] = React.useState(false)\n  const recordAction = () => {\n    recordParentAction()\n    setActionCount(count => count + 1)\n  }\n  const dropdown = List.Dropdown({\n    id: 'controlled-region',\n    tooltip: 'Controlled Region',\n    value,\n    defaultValue: 'europe',\n    filtering: false,\n    onChange: async next => {\n      recordAction()\n      setValue(next)\n      setTrace(`Selection Received: ${next}`)\n    },\n    onSearchTextChange: async query => {\n      recordAction()\n      setTrace(`Search Callback Received: ${query}`)\n    },\n    children: h(List.Dropdown.Section, { title: 'Regions' },\n      ...regions.map(([itemValue, title]) => h(List.Dropdown.Item, { key: itemValue, value: itemValue, title, icon: Icon.Star })),\n    ),\n  })\n  return h(List, {\n    searchBarAccessory: dropdown,\n    isShowingDetail: showDetails,\n    selectedItemId: 'accessory-sample',\n    actions: h(ActionPanel, null, h(BackAction, { onAction: () => navigation.pop() })),\n  },\n  h(List.Item, { id: 'controlled-summary', title: 'Controlled Region Choices', subtitle: `Selected: ${value} · ${trace}` }),\n  h(List.Item, { id: 'action-count', title: 'Action Count', subtitle: String(actionCount) }),\n  h(AccessoryRow, {\n    isShowingDetail: showDetails,\n    onToggle: () => { recordAction(); setShowDetails(current => !current) },\n  }),\n  )\n}\n\nfunction GridDropdown({ recordParentAction }) {\n  const navigation = useNavigation()\n  const [value, setValue] = React.useState('north-america')\n  const [trace, setTrace] = React.useState('No Selection Callbacks Yet')\n  const [actionCount, setActionCount] = React.useState(0)\n  const dropdown = Grid.Dropdown({\n    id: 'grid-region',\n    tooltip: 'Grid Region',\n    defaultValue: 'north-america',\n    onChange: next => {\n      recordParentAction()\n      setActionCount(count => count + 1)\n      setValue(next)\n      setTrace(`Selection Received: ${next}`)\n    },\n    children: h(Grid.Dropdown.Section, { title: 'Regions' },\n      ...regions.map(([itemValue, title]) => h(Grid.Dropdown.Item, { key: itemValue, value: itemValue, title, icon: Icon.Star })),\n    ),\n  })\n  return h(Grid, {\n    searchBarAccessory: dropdown,\n    actions: h(ActionPanel, null, h(BackAction, { onAction: () => navigation.pop() })),\n  },\n  ...regions.map(([itemValue, title]) => h(Grid.Item, {\n    key: itemValue,\n    id: `grid-${itemValue}`,\n    title,\n    subtitle: itemValue === value ? `Selected · ${trace} · Callbacks: ${actionCount}` : 'Choose this region in the search accessory',\n    content: { source: Icon.Star },\n    accessory: { icon: Icon.Star, tooltip: 'Built-In Star · Literal Tooltip' },\n  })),\n  )\n}\n\nfunction CollectionChoicesProof() {\n  const navigation = useNavigation()\n  const [actionCount, setActionCount] = React.useState(0)\n  const [showDetails, setShowDetails] = React.useState(false)\n  const recordAction = () => setActionCount(count => count + 1)\n  const push = Screen => {\n    recordAction()\n    navigation.push(h(Screen, { recordParentAction: recordAction }))\n  }\n  return h(List, { isShowingDetail: showDetails, selectedItemId: 'accessory-sample' },\n    h(List.Item, {\n      id: 'default-screen',\n      title: 'Default List Choices',\n      subtitle: 'Uncontrolled sectioned Dropdown with a delayed acknowledgement',\n      actions: h(ActionPanel, null, h(Action, { title: 'Open Default List Choices', icon: Icon.Star, onAction: () => push(DefaultListDropdown) })),\n    }),\n    h(List.Item, {\n      id: 'controlled-screen',\n      title: 'Controlled List Choices',\n      subtitle: 'Controlled selection, typed search trace, and filtering disabled',\n      actions: h(ActionPanel, null, h(Action, { title: 'Open Controlled List Choices', icon: Icon.Star, onAction: () => push(ControlledListDropdown) })),\n    }),\n    h(List.Item, {\n      id: 'grid-screen',\n      title: 'Grid Choices',\n      subtitle: 'Sectioned Grid.Dropdown with built-in icon accessories',\n      actions: h(ActionPanel, null, h(Action, { title: 'Open Grid Choices', icon: Icon.Star, onAction: () => push(GridDropdown) })),\n    }),\n    h(List.Item, { id: 'action-count', title: 'Action Count', subtitle: String(actionCount) }),\n    h(AccessoryRow, {\n      isShowingDetail: showDetails,\n      onToggle: () => { recordAction(); setShowDetails(value => !value) },\n    }),\n  )\n}\n\nexports.default = CollectionChoicesProof\n"
export const collectionChoicesExpected = Object.freeze({
  extensionId: 'collection-choices-proof', command: 'show', commandTitle: 'Collection Choices Proof',
  digest: 'be6a2466b62636d549846d787697c116c708403a36726650caa80959e81bb5a3',
})

export function prepareCollectionChoicesProof(fixture, userData) {
  for (const path of [fixture, userData]) {
    const stat = lstatSync(path)
    assert.equal(realpathSync(path), path)
    assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
  }
  assert.deepEqual(readdirSync(fixture), [])
  assert.ok(readdirSync(userData).every(name => name === 'skins.json'))
  new Script(commandSource, { filename: 'show.js' })
  writeFileSync(join(fixture, 'package.json'), packageSource, { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'show.js'), commandSource, { flag: 'wx', mode: 0o600 })
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.digest],
    [collectionChoicesExpected.extensionId, collectionChoicesExpected.command, collectionChoicesExpected.digest])
  install.approve(candidate.digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  return { fixture, identity: {
    installationId: 'legacy', extensionId: candidate.extensionId, command: candidate.command,
    digest: candidate.digest, sourceSeal: fingerprintMacBundle(fixture),
  }, startupArgs: [] }
}

export function verifyCollectionChoicesFixture({ fixture, identity }) {
  assert.deepEqual([identity.installationId, identity.extensionId, identity.command, identity.digest],
    ['legacy', collectionChoicesExpected.extensionId, collectionChoicesExpected.command, collectionChoicesExpected.digest])
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal, 'Collection choices fixture source changed')
}

// The installed driver and source/runtime regression inspect the same rendered Grid.
export function collectionChoicesGridAccessories(root = document) {
  return ['asia', 'europe', 'north-america'].map(value => {
    const row = root.querySelector(`[data-item-id="grid-${value}"]`)
    const icon = row?.querySelector('[data-slot="grid-item-metadata"] [data-slot="grid-accessory"]')
    const image = icon?.querySelector('img')
    const decoration = image?.closest('[aria-hidden="true"]')
    return {
      id: value,
      title: row?.querySelector('[data-slot="item-title"]')?.textContent?.trim() ?? null,
      tooltip: icon?.getAttribute('title') ?? null,
      role: icon?.getAttribute('role') ?? null,
      ariaLabel: icon?.getAttribute('aria-label') ?? null,
      width: icon?.style.width ?? null,
      height: icon?.style.height ?? null,
      image: Boolean(image),
      imageHidden: decoration && icon.contains(decoration) ? 'true' : null,
      interactive: Boolean(icon?.querySelector('button, a, input')),
    }
  })
}

/*
 * Driver chunk for raycast-collection-choices-proof-scene.mjs.
 * Uses that scene's assert, waitFor, collectionChoicesExpected, and
 * verifyCollectionChoicesFixture imports/helpers.
 */
export async function runCollectionChoicesProof(page, { fixtures, phase, shot, activeChildren }) {
  verifyCollectionChoicesFixture(fixtures)
  const { identity } = fixtures
  const expectedOptions = ['Asia', 'Europe', 'North America']
  const search = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const button = name => page.getByRole('button', { name, exact: true })
  const row = id => page.locator(`[data-item-id="${id}"]`)
  const selectedRow = id => page.locator(`[data-item-id="${id}"][aria-selected="true"]`)
  const itemActionFooter = () => page.locator('[data-user-raycast="true"] [data-slot="action-footer"]')
  const itemPrimaryAction = () => itemActionFooter().locator('[data-slot="item-primary"][data-user-raycast-action]')
  const itemActionsTrigger = () => itemActionFooter().locator('button[aria-label="Actions"][aria-haspopup="dialog"]')
  const itemActionPanel = () => itemActionFooter().locator('[data-slot="action-panel"]')
  const invokeItemAction = async (itemId, actionTitle, { viaPanel = false } = {}) => {
    await row(itemId).waitFor()
    if (!(await selectedRow(itemId).count())) await row(itemId).click()
    await selectedRow(itemId).waitFor()
    const primary = itemPrimaryAction()
    if (!viaPanel) {
      assert.equal(await primary.getAttribute('aria-label'), actionTitle)
      await primary.click()
      return
    }
    await itemActionsTrigger().click()
    const option = itemActionPanel().getByRole('option', { name: actionTitle, exact: true })
    await option.waitFor()
    assert.ok(await option.getAttribute('data-user-raycast-action'), 'The selected item action must remain an action control')
    await option.click()
  }
  const rowState = id => row(id).evaluate(element => {
    const title = element.querySelector('[data-slot="item-title"]')
    return {
      title: title?.textContent?.trim() ?? '',
      subtitle: title?.nextElementSibling?.textContent?.trim() ?? null,
    }
  })
  const waitForRowText = async (id, expected) => {
    const handle = await page.waitForFunction(({ itemId, text }) => {
      const title = document.querySelector(`[data-item-id="${itemId}"] [data-slot="item-title"]`)
      const value = title?.nextElementSibling?.textContent?.trim()
      return value === text ? value : false
    }, { itemId: id, text: expected }, { polling: 5, timeout: 10000 })
    try {
      return await handle.jsonValue()
    } finally {
      await handle.dispose()
    }
  }
  const settleStoredDefault = async readState => {
    const deadline = Date.now() + 15000
    while (Date.now() < deadline) {
      const state = await readState()
      if (state.value === 'Asia' && state.trace === 'Selection Acknowledged: asia') return state
      if (state.value === 'Asia' && state.trace === 'No Selection Callbacks Yet' && state.callbacks === 0) {
        await new Promise(resolve => setTimeout(resolve, 750))
        const stable = await readState()
        if (stable.value === 'Asia' && stable.trace === 'No Selection Callbacks Yet' && stable.callbacks === 0) return stable
        if (stable.value === 'Asia' && stable.trace === 'Selection Acknowledged: asia') return stable
      }
      await new Promise(resolve => setTimeout(resolve, 50))
    }
    throw new Error('Stored default value did not reach a stable callback state')
  }
  const count = async () => Number((await rowState('action-count')).subtitle)
  const trigger = label => button(label)
  const listbox = label => page.getByRole('listbox', { name: label, exact: true })
  const optionTitles = async menu => (await menu.getByRole('option').allTextContents()).map(value => value.trim())
  const popupPaint = []
  const openMenu = async label => {
    await trigger(label).click()
    const menu = listbox(label)
    await menu.waitFor()
    await menu.getByText('Regions', { exact: true }).waitFor()
    assert.deepEqual(await optionTitles(menu), expectedOptions)
    const paint = await menu.evaluate(element => ({
      background: getComputedStyle(element.parentElement).backgroundColor,
      colorScheme: document.documentElement.style.colorScheme,
      skin: document.documentElement.dataset.tockteamSkin ?? null,
    }))
    assert.deepEqual(paint, { background: 'rgb(27, 27, 27)', colorScheme: 'dark', skin: null }, 'The built-in dark Dropdown popup must have an opaque theme background')
    popupPaint.push({ control: label, ...paint })
    return menu
  }
  const openRootAction = async (itemId, actionTitle) => {
    await invokeItemAction(itemId, actionTitle)
  }
  const returnToCollections = async (beforeCount, child) => {
    await button('Back to Collections').click()
    await row('default-screen').waitFor()
    const afterCount = await count()
    assert.ok(afterCount >= beforeCount + 1, 'The mounted collection must retain its action count across Back')
    assert.deepEqual(activeChildren(), [child], 'Nested Back must keep the same command child alive')
    return afterCount
  }
  const listAccessories = async () => row('accessory-sample').evaluate(element => {
    const group = element.querySelector('[data-slot="item-accessories"]')
    return Array.from(group?.children ?? []).map(entry => {
      const time = entry.querySelector('time')
      const icon = entry.querySelector('[data-slot="accessory-icon"]')
      const tag = entry.dataset.accessoryTag === 'true'
      return {
        kind: time ? 'date' : tag ? 'tag' : icon ? 'icon' : 'text',
        value: time?.dateTime ?? (icon ? null : entry.textContent?.trim() ?? ''),
        tooltip: entry.title,
        color: entry.style.color,
        background: entry.style.backgroundColor,
        role: entry.getAttribute('role'),
        ariaLabel: entry.getAttribute('aria-label'),
        iconImage: Boolean(icon?.querySelector('img')),
        interactive: Boolean(entry.querySelector('button, a, input')),
      }
    })
  })
  const assertListAccessories = entries => {
    assert.deepEqual(entries.map(({ kind, value, tooltip }) => [kind, value, tooltip]), [
      ['text', 'North Region', 'Literal Text Accessory'],
      ['date', '2026-10-18T12:00:00.000Z', 'Fixed Reference Date'],
      ['tag', 'Ready', ''],
      ['icon', null, 'Built-In Star Icon'],
    ])
    assert.ok(entries[2].color && entries[2].background, 'The supplied tag color must be painted')
    assert.deepEqual([entries[3].role, entries[3].ariaLabel, entries[3].iconImage], ['img', 'Built-In Star Icon', true])
    assert.ok(entries.every(entry => !entry.interactive), 'List accessories stay inert')
  }
  const gridAccessories = () => page.evaluate(collectionChoicesGridAccessories)
  const openCommandChild = async phaseName => {
    phase(phaseName)
    assert.deepEqual(activeChildren(), [], 'A command child must retire before the next launch')
    await search.waitFor({ state: 'visible' })
    await search.fill(collectionChoicesExpected.commandTitle)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
    await search.press('Enter')
    await collectionSearch.waitFor()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([install.selectedId, install.digest, install.enabled],
      [identity.installationId, identity.digest, true])
    await row('default-screen').waitFor()
    return child
  }

  const child = await openCommandChild('collection-choices-command-open')

  phase('collection-choices-list')
  const firstParentCount = await count()
  await openRootAction('default-screen', 'Open Default List Choices')
  const defaultTrigger = trigger('Default Region')
  await defaultTrigger.waitFor()
  const defaultInitial = await waitFor(async () => ({
    value: (await defaultTrigger.innerText()).trim(),
    summary: (await rowState('default-summary')).subtitle,
    callbacks: await count(),
  }), state => state.value === 'Europe'
    && state.summary === 'Selection Acknowledged: europe'
    && state.callbacks === 1, 15000)
  const defaultOptions = await openMenu('Default Region')
  assert.equal(await defaultOptions.getByRole('option', { name: 'Europe', exact: true }).getAttribute('aria-selected'), 'true')
  await page.getByRole('searchbox', { name: 'Search Default Region', exact: true }).press('Escape')
  await listbox('Default Region').waitFor({ state: 'hidden' })
  const ordinaryAccessories = await listAccessories()
  assertListAccessories(ordinaryAccessories)
  await shot('packaged-collection-choices-list.png')

  const defaultMenu = await openMenu('Default Region')
  const selectionStartedAt = performance.now()
  await defaultMenu.getByRole('option', { name: 'Asia', exact: true }).click()
  await waitForRowText('default-summary', 'Selection Acknowledged: asia')
  const acknowledgedAt = performance.now()
  const selectionToAcknowledgementMs = Math.round(acknowledgedAt - selectionStartedAt)
  const defaultAfterSelection = {
    value: (await defaultTrigger.innerText()).trim(),
    callbacks: await count(),
    trace: (await rowState('default-summary')).subtitle,
    selectionToAcknowledgementMs,
  }
  assert.deepEqual(defaultAfterSelection, {
    value: 'Asia',
    callbacks: 2,
    trace: 'Selection Acknowledged: asia',
    selectionToAcknowledgementMs,
  })
  assert.equal(await collectionSearch.inputValue(), '', 'Dropdown search stays separate from the main collection search')
  await listbox('Default Region').waitFor({ state: 'hidden' })
  phase('collection-choices-list-detail')
  await invokeItemAction('accessory-sample', 'Show Accessory Detail', { viaPanel: true })
  const detail = page.locator('[aria-label="Selected Item Detail"]')
  await detail.waitFor()
  await page.getByRole('heading', { name: 'Accessory Sample', exact: true }).waitFor()
  const detailText = await detail.innerText()
  assert.ok(detailText.includes('same fixed date, tag, built-in icon, and literal tooltip remain attached to this row'))
  const detailAccessories = await listAccessories()
  assert.deepEqual(detailAccessories, ordinaryAccessories)
  await shot('packaged-collection-choices-list-detail.png')
  await invokeItemAction('accessory-sample', 'Hide Accessory Detail', { viaPanel: true })
  await detail.waitFor({ state: 'detached' })

  const firstBack = await returnToCollections(firstParentCount, child)

  const sameCommandParentCount = firstBack
  await openRootAction('default-screen', 'Open Default List Choices')
  const readSameCommandRestore = async () => ({
    value: (await defaultTrigger.innerText()).trim(),
    trace: (await rowState('default-summary')).subtitle,
    callbacks: await count(),
  })
  const sameCommandRestore = await settleStoredDefault(readSameCommandRestore)
  assert.ok(sameCommandRestore.callbacks <= 1, 'A newly mounted stored Dropdown is seeded at most once')
  const afterSameCommandBack = await returnToCollections(sameCommandParentCount, child)

  phase('collection-choices-mounted-back')
  const controlledParentCount = afterSameCommandBack
  await openRootAction('controlled-screen', 'Open Controlled List Choices')
  const controlledTrigger = trigger('Controlled Region')
  await controlledTrigger.waitFor()
  await new Promise(resolve => setTimeout(resolve, 350))
  const controlledInitial = {
    value: (await controlledTrigger.innerText()).trim(),
    summary: (await rowState('controlled-summary')).subtitle,
    callbacks: await count(),
  }
  assert.deepEqual(controlledInitial, {
    value: 'Asia',
    summary: 'Selected: asia · No Selection or Search Callbacks Yet',
    callbacks: 0,
  }, 'The controlled value wins over its conflicting default without an initialization callback')

  phase('collection-choices-controlled-search')
  const controlledMenu = await openMenu('Controlled Region')
  const controlledQuery = 'Unmatched Choice Query 雪'
  const controlledSearch = page.getByRole('searchbox', { name: 'Search Controlled Region', exact: true })
  await controlledSearch.fill(controlledQuery)
  const searchTrace = `Selected: asia · Search Callback Received: ${controlledQuery}`
  await waitForRowText('controlled-summary', searchTrace)
  const unfilteredOptions = await optionTitles(controlledMenu)
  assert.deepEqual(unfilteredOptions, expectedOptions, 'Filtering disabled keeps every dropdown option visible for an unmatched query')
  const controlledSearchCount = await count()
  assert.equal(controlledSearchCount, 1, 'The controlled screen records one independent search callback')
  assert.equal(await collectionSearch.inputValue(), '', 'Dropdown query does not change main collection search')
  await shot('packaged-collection-choices-controlled.png')
  await controlledMenu.getByRole('option', { name: 'North America', exact: true }).click()
  await waitForRowText('controlled-summary', 'Selected: north-america · Selection Received: north-america')
  const controlledFinal = {
    value: (await controlledTrigger.innerText()).trim(),
    summary: (await rowState('controlled-summary')).subtitle,
    callbacksAndSearches: await count(),
  }
  assert.deepEqual(controlledFinal, {
    value: 'North America',
    summary: 'Selected: north-america · Selection Received: north-america',
    callbacksAndSearches: 2,
  })
  await listbox('Controlled Region').waitFor({ state: 'hidden' })
  const afterControlledBack = await returnToCollections(controlledParentCount, child)

  phase('collection-choices-grid')
  const gridParentCount = afterControlledBack
  await openRootAction('grid-screen', 'Open Grid Choices')
  const gridTrigger = trigger('Grid Region')
  await gridTrigger.waitFor()
  const gridDefault = await waitFor(async () => {
    const selected = await row('grid-north-america').evaluate(element => {
      const title = element.querySelector('[data-slot="item-title"]')
      return title?.nextElementSibling?.textContent?.trim() ?? null
    })
    return { value: (await gridTrigger.innerText()).trim(), selected }
  }, state => state.value === 'North America'
    && state.selected === 'Selected · Selection Received: north-america · Callbacks: 1', 15000)
  const gridMenu = await openMenu('Grid Region')
  assert.equal(await gridMenu.getByRole('option', { name: 'North America', exact: true }).getAttribute('aria-selected'), 'true')
  await gridMenu.getByRole('option', { name: 'Asia', exact: true }).click()
  const gridSelected = await waitFor(async () => {
    const selected = await row('grid-asia').evaluate(element => {
      const title = element.querySelector('[data-slot="item-title"]')
      return title?.nextElementSibling?.textContent?.trim() ?? null
    })
    return { value: (await gridTrigger.innerText()).trim(), selected }
  }, state => state.value === 'Asia'
    && state.selected === 'Selected · Selection Received: asia · Callbacks: 2', 15000)
  const gridAccessoryState = await gridAccessories()
  assert.deepEqual(gridAccessoryState.map(({ id, title, tooltip, role, ariaLabel, width, height, image, imageHidden, interactive }) =>
    [id, title, tooltip, role, ariaLabel, width, height, image, imageHidden, interactive]), [
    ['asia', 'Asia', 'Built-In Star · Literal Tooltip', 'img', 'Built-In Star · Literal Tooltip', '16px', '16px', true, 'true', false],
    ['europe', 'Europe', 'Built-In Star · Literal Tooltip', 'img', 'Built-In Star · Literal Tooltip', '16px', '16px', true, 'true', false],
    ['north-america', 'North America', 'Built-In Star · Literal Tooltip', 'img', 'Built-In Star · Literal Tooltip', '16px', '16px', true, 'true', false],
  ])
  await shot('packaged-collection-choices-grid.png')
  await listbox('Grid Region').waitFor({ state: 'hidden' })
  const afterGridBack = await returnToCollections(gridParentCount, child)

  phase('collection-choices-command-retirement')
  await button('Back to Search').click()
  await collectionSearch.waitFor({ state: 'hidden' })
  await search.waitFor({ state: 'visible' })
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(activeChildren(), [])
  const firstChildRetiredBeforeReopen = true

  const reopenedChild = await openCommandChild('collection-choices-command-cold-reopen')
  assert.notEqual(reopenedChild, child, 'The stored-value check uses a fresh command child in the same app')
  await openRootAction('default-screen', 'Open Default List Choices')
  const readFreshCommandRestore = async () => ({
    value: (await trigger('Default Region').innerText()).trim(),
    trace: (await rowState('default-summary')).subtitle,
    callbacks: await count(),
  })
  const freshCommandRestore = await settleStoredDefault(readFreshCommandRestore)
  assert.ok(freshCommandRestore.callbacks <= 1, 'Report the observed initial callback count without assuming it is suppressed')
  await button('Back to Collections').click()
  await row('default-screen').waitFor()
  assert.deepEqual(activeChildren(), [reopenedChild])
  await button('Back to Search').click()
  await collectionSearch.waitFor({ state: 'hidden' })
  await search.waitFor({ state: 'visible' })
  await waitFor(activeChildren, children => children.length === 0, 15000)
  assert.deepEqual(activeChildren(), [], 'Both command children must retire before proof completion')
  const finalActiveChildren = activeChildren()
  verifyCollectionChoicesFixture(fixtures)
  phase('collection-choices-final-retirement')

  return {
    children: [child, reopenedChild],
    childWitnessCount: 2,
    childRetirements: [
      { witness: child, retiredBeforeFreshReopen: firstChildRetiredBeforeReopen },
      { witness: reopenedChild, retiredAtEnd: finalActiveChildren.length === 0 },
    ],
    nonOverlappingChildren: firstChildRetiredBeforeReopen && reopenedChild !== child,
    finalActiveChildren,
    popupPaint,
    captures: [
      'packaged-collection-choices-list.png',
      'packaged-collection-choices-list-detail.png',
      'packaged-collection-choices-controlled.png',
      'packaged-collection-choices-grid.png',
    ],
    mountedBack: {
      firstCollectionCount: firstParentCount,
      afterDefaultBack: firstBack,
      afterSameCommandBack,
      afterControlledBack,
      afterGridBack,
    },
    defaultList: {
      firstMount: defaultInitial,
      afterUserSelection: defaultAfterSelection,
      sameCommandStoredValue: sameCommandRestore,
      freshCommandStoredValue: freshCommandRestore,
    },
    controlledList: {
      initial: controlledInitial,
      query: controlledQuery,
      queryTrace: searchTrace,
      optionsWhenFilteringDisabled: unfilteredOptions,
      searchCallbackCount: controlledSearchCount,
      afterSelection: controlledFinal,
    },
    grid: { initial: gridDefault, afterSelection: gridSelected, accessories: gridAccessoryState },
    listAccessories: { ordinary: ordinaryAccessories, detail: detailAccessories, detailText },
  }
}
