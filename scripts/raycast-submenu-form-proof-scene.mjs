import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Script } from 'node:vm'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'
import { waitFor } from './launcher-packaged-smoke.mjs'

const packageSource = "{\n  \"name\": \"tockteam-offline-raycast-compatibility-proof\",\n  \"title\": \"Offline Raycast Compatibility Proof\",\n  \"commands\": [\n    {\n      \"name\": \"show\",\n      \"title\": \"Show Compatibility Proof\",\n      \"mode\": \"view\"\n    }\n  ]\n}\n"
const commandSource = "const React = require('react')\nconst { Action, ActionPanel, ActionPanelSubmenu, Detail, Form, Icon, useNavigation } = require('@raycast/api')\n\nglobal.fetch = () => { throw new Error('Network Prohibited') }\n\nfunction FormDetails() {\n  const navigation = useNavigation()\n  return React.createElement(Detail, {\n    markdown: '# Form Details\\n\\nReturn to the form to verify its draft values are still present.',\n    actions: React.createElement(ActionPanel, null,\n      React.createElement(Action, { title: 'Back to Form', onAction: navigation.pop })),\n  })\n}\n\nexports.default = function CompatibilityProof() {\n  const navigation = useNavigation()\n  const [draft, setDraft] = React.useState('Starter Draft')\n  const [language, setLanguage] = React.useState('en')\n  const [colors, setColors] = React.useState(['blue'])\n  const [region, setRegion] = React.useState('asia')\n  const [regionQuery, setRegionQuery] = React.useState('')\n  const [regionCallbackOrder, setRegionCallbackOrder] = React.useState([])\n  const [submitted, setSubmitted] = React.useState('Not Submitted')\n  const [activity, setActivity] = React.useState('Ready')\n  const [actionCount, setActionCount] = React.useState(0)\n  const [openCount, setOpenCount] = React.useState(0)\n  const [query, setQuery] = React.useState('')\n  const [loaded, setLoaded] = React.useState(false)\n  const [loading, setLoading] = React.useState(false)\n  const [localFiltering, setLocalFiltering] = React.useState(true)\n\n  const recordAction = title => {\n    setActionCount(value => value + 1)\n    setActivity(title)\n  }\n  const onOpen = async () => {\n    setOpenCount(value => value + 1)\n    setActivity('More Tools Opened')\n    setLoading(true)\n    await new Promise(resolve => setTimeout(resolve, 60))\n    setLoaded(true)\n    setLoading(false)\n  }\n  const onSearchTextChange = async value => {\n    await Promise.resolve()\n    setQuery(value)\n    setActivity('Search Updated')\n    setLoaded(true)\n  }\n\n  const onRegionSearchTextChange = async value => {\n    await Promise.resolve()\n    setRegionQuery(value)\n    setRegionCallbackOrder(previous => [...previous, { kind: 'search', value }])\n  }\n\n  const advancedTools = React.createElement(ActionPanelSubmenu, {\n    title: 'Advanced Tools',\n    filtering: true,\n    icon: Icon.Circle,\n  }, React.createElement(ActionPanel.Section, { title: 'Utilities' },\n    React.createElement(Action, { title: 'Résumé Builder', onAction: () => recordAction('Résumé Builder') }),\n    React.createElement(Action, { title: 'Search “你好”', onAction: () => recordAction('Search “你好”') })))\n\n  const resultAction = query\n    ? React.createElement(Action, { title: `Result: ${query.slice(0, 256)}`, onAction: () => recordAction('Unicode Search Result') })\n    : React.createElement(Action, { title: 'Café Notes', onAction: () => recordAction('Café Notes') })\n  const moreToolsChildren = loaded ? [\n    React.createElement(ActionPanel.Section, { key: 'results', title: query ? 'Search Results' : 'Quick Actions' },\n      resultAction,\n      React.createElement(Action, { title: '東京 Search', onAction: () => recordAction('東京 Search') })),\n    React.createElement(ActionPanel.Section, { key: 'advanced', title: 'Advanced Actions' }, advancedTools),\n  ] : []\n\n  const selectedValues = JSON.stringify({ draft, language, colors, region })\n  const form = React.createElement(Form, {\n    actions: React.createElement(ActionPanel, null,\n      React.createElement(Action.SubmitForm, {\n        title: 'Submit Form',\n        onSubmit: async values => {\n          setSubmitted(JSON.stringify(values))\n          setRegionCallbackOrder(previous => [...previous, { kind: 'submit' }])\n          recordAction('Form Submitted')\n          return true\n        },\n      }),\n      React.createElement(Action, {\n        title: localFiltering ? 'Turn Local Filtering Off' : 'Turn Local Filtering On',\n        onAction: () => {\n          setLocalFiltering(value => !value)\n          recordAction('Local Filtering Changed')\n        },\n      }),\n      React.createElement(Action, {\n        title: 'Open Form Details',\n        onAction: () => navigation.push(React.createElement(FormDetails)),\n      }),\n      React.createElement(ActionPanel.Submenu, {\n        title: 'More Tools',\n        id: 'caller-submenu-id',\n        filtering: localFiltering ? { keepSectionOrder: true } : false,\n        throttle: true,\n        isLoading: loading,\n        icon: Icon.Star,\n        shortcut: { modifiers: ['cmd'], key: 'l' },\n        autoFocus: true,\n        onOpen,\n        onSearchTextChange,\n      }, ...moreToolsChildren)),\n  },\n  React.createElement(Form.TextField, {\n    id: 'draft',\n    title: 'Draft Text',\n    defaultValue: 'Starter Draft',\n    onChange: setDraft,\n  }),\n  React.createElement(Form.Dropdown, {\n    id: 'language',\n    title: 'Language',\n    defaultValue: 'en',\n    onChange: value => { setLanguage(value); setActivity('Language Changed') },\n  }, React.createElement(Form.Dropdown.Section, { title: 'Languages' },\n    React.createElement(Form.Dropdown.Item, { value: 'en', title: 'English', icon: Icon.Globe }),\n    React.createElement(Form.Dropdown.Item, { value: 'ja', title: '日本語', icon: Icon.Star }),\n    React.createElement(Form.Dropdown.Item, { value: 'fr', title: 'Français', icon: Icon.Circle }))),\n  React.createElement(Form.TagPicker, {\n    id: 'colors',\n    title: 'Colors',\n    defaultValue: ['red'],\n    value: colors,\n    onChange: value => { setColors(value); setActivity('Colors Changed') },\n  },\n    React.createElement(Form.TagPicker.Item, { value: 'blue', title: 'Blue', icon: Icon.Circle }),\n    React.createElement(Form.TagPicker.Item, { value: 'red', title: 'Red', icon: Icon.Star }),\n    React.createElement(Form.TagPicker.Item, { value: 'green', title: 'Green', icon: '🟢' })),\n  React.createElement(Form.Dropdown, {\n    id: 'region',\n    title: 'Region',\n    defaultValue: 'europe',\n    value: region,\n    filtering: false,\n    onSearchTextChange: onRegionSearchTextChange,\n    onChange: value => {\n      setRegion(value)\n      setRegionCallbackOrder(previous => [...previous, { kind: 'change', value }])\n      setActivity('Region Changed')\n    },\n  }, React.createElement(Form.Dropdown.Section, { title: 'Regions' },\n    React.createElement(Form.Dropdown.Item, { value: 'asia', title: 'Asia', icon: Icon.Globe }),\n    React.createElement(Form.Dropdown.Item, { value: 'europe', title: 'Europe', icon: Icon.Star }),\n    React.createElement(Form.Dropdown.Item, { value: 'north-america', title: 'North America', icon: Icon.Circle }))),\n  React.createElement(Form.Description, { text: `Current Values: ${selectedValues}` }),\n  React.createElement(Form.Description, { text: `Activity: ${activity} · Action Count: ${actionCount}` }),\n  React.createElement(Form.Description, { text: `Submenu Opens: ${openCount} · Search Query: ${query || 'None'} · Local Filtering: ${localFiltering ? 'On' : 'Off'}` }),\n  React.createElement(Form.Description, { text: `Region Query: ${regionQuery || 'None'} · Region Callback Order: ${JSON.stringify(regionCallbackOrder)}` }),\n  React.createElement(Form.Description, { text: `Submitted Values: ${submitted}` }))\n\n  return form\n}\n"

export const submenuFormExpected = Object.freeze({
  extensionId: 'tockteam-offline-raycast-compatibility-proof',
  command: 'show',
  commandTitle: 'Show Compatibility Proof',
  submenu: {
    title: 'More Tools',
    aliases: ['ActionPanel.Submenu', 'ActionPanelSubmenu'],
    initialOpenCount: 0,
    openCountAfterOpen: 1,
    loadingTransitionMilliseconds: 60,
    unicodeQuery: '雪 café 🧭',
    unicodeResult: 'Result: 雪 café 🧭',
    nestedTitle: 'Advanced Tools',
    nestedCallbacks: false,
    actions: ['Café Notes', '東京 Search', 'Résumé Builder', 'Search “你好”'],
  },
  form: {
    draftField: 'Draft Text',
    initialDraft: 'Starter Draft',
    selectedValues: { draft: 'Preserved Draft 雪', language: 'ja', colors: ['red', 'blue'], region: 'europe' },
    detailsTitle: 'Form Details',
    submitTitle: 'Submit Form',
  },
})

export function prepareSubmenuFormProof(fixture, userData) {
  new Script(commandSource)
  writeFileSync(join(fixture, 'package.json'), packageSource, { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'show.js'), commandSource, { flag: 'wx', mode: 0o600 })
  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command],
    [submenuFormExpected.extensionId, submenuFormExpected.command])
  install.approve(candidate.digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  const identity = {
    installationId: 'legacy',
    extensionId: candidate.extensionId,
    command: candidate.command,
    digest: candidate.digest,
    sourceSeal: fingerprintMacBundle(fixture),
  }
  return { fixture, identity }
}

export function verifySubmenuFormFixture({ fixture, identity }) {
  assert.deepEqual(
    [identity.installationId, identity.extensionId, identity.command],
    ['legacy', submenuFormExpected.extensionId, submenuFormExpected.command],
  )
  assert.match(identity.digest, /^[a-f0-9]{64}$/u)
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal,
    'Submenu/Form fixture source changed')
}

export async function runSubmenuFormProof(page, { fixtures, phase, shot, activeChildren, cdp }) {
  verifySubmenuFormFixture(fixtures)
  assert.deepEqual(activeChildren(), [])
  phase('submenu-form-launch')
  const { identity } = fixtures
  const expected = submenuFormExpected
  const search = page.locator('#launcher-search')
  await search.waitFor({ state: 'visible' })
  await search.fill(expected.commandTitle)
  await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
  await search.press('Enter')
  const [child] = await waitFor(activeChildren, rows => rows.length === 1, 15000)
  const form = page.getByRole('form', { name: 'Extension Form', exact: true })
  const draft = form.getByRole('textbox', { name: expected.form.draftField, exact: true })
  const language = form.getByRole('combobox', { name: 'Search Language', exact: true })
  const colors = form.getByRole('combobox', { name: 'Search Colors', exact: true })
  const region = form.getByRole('combobox', { name: 'Search Region', exact: true })
  const descriptions = form.locator('[data-slot="form-description"] p')
  const text = () => descriptions.allTextContents()
  const regionTrace = async () => {
    const line = (await text()).find(value => value.startsWith('Region Query: '))
    const marker = ' · Region Callback Order: '
    return line ? JSON.parse(line.slice(line.indexOf(marker) + marker.length)) : undefined
  }
  const expectText = value => waitFor(text, rows => rows.some(row => row.includes(value)), 10000)
  const panel = page.locator('[data-slot="action-panel"]:visible')
  const option = title => panel.getByRole('option', { name: title, exact: true })
  const actions = page.getByRole('button', { name: 'Actions', exact: true })
  const openActions = async () => { await actions.click(); await panel.waitFor() }
  const rootAction = async title => { await openActions(); await option(title).click(); await panel.waitFor({ state: 'hidden' }) }
  await draft.waitFor()
  await waitFor(() => search.isDisabled(), disabled => !disabled, 10000)
  assert.equal(await draft.inputValue(), expected.form.initialDraft)
  assert.equal(await language.inputValue(), 'English')
  assert.equal(await region.inputValue(), 'Asia')
  assert.equal(await form.getByRole('button', { name: 'Remove Blue', exact: true }).count(), 1)
  assert.equal(await form.getByRole('button', { name: 'Remove Red', exact: true }).count(), 0)
  assert.deepEqual(await regionTrace(), [])
  await expectText('Submenu Opens: 0')
  const state = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.deepEqual([state.selectedId, state.digest, state.launch?.command], [identity.installationId, identity.digest, identity.command])
  assert.deepEqual(await page.evaluate(() => [typeof window.require, typeof window.process]), ['undefined', 'undefined'])

  phase('submenu-form-choice-controls')
  await language.click()
  const languageList = page.getByRole('listbox', { name: 'Language', exact: true })
  await languageList.waitFor()
  assert.deepEqual(await languageList.getByRole('option').allTextContents(), ['English', '日本語', 'Français'])
  assert.equal(await languageList.getByText('Languages', { exact: true }).count(), 1)
  const dropdownIcons = await waitFor(() => languageList.locator('[data-slot="dropdown-icon"]').count(), count => count === 3, 10000)
  await shot('packaged-submenu-form-dropdown.png')
  await language.fill('Français')
  await waitFor(() => languageList.getByRole('option').allTextContents(), rows => rows.length === 1 && rows[0] === 'Français', 10000)
  await language.press('Escape')
  assert.equal(await language.inputValue(), '')
  assert.equal(await languageList.isVisible(), true)
  assert.deepEqual(await languageList.getByRole('option').allTextContents(), ['English', '日本語', 'Français'])
  await language.press('Escape')
  await languageList.waitFor({ state: 'hidden' })
  assert.equal(await language.inputValue(), 'English')
  await language.click()
  await languageList.getByRole('option', { name: '日本語', exact: true }).click()
  await waitFor(() => language.inputValue(), value => value === '日本語', 10000)
  await expectText('Language Changed')
  await colors.click()
  const colorList = page.getByRole('listbox', { name: 'Colors', exact: true })
  await colorList.waitFor()
  const tagIcons = await waitFor(() => colorList.locator('[data-slot="dropdown-icon"]').count(), count => count === 3, 10000)
  await colorList.getByRole('option', { name: 'Red', exact: true }).click()
  await expectText('"colors":["blue","red"]')
  assert.equal(await form.getByRole('button', { name: 'Remove Blue', exact: true }).count(), 1)
  assert.equal(await form.getByRole('button', { name: 'Remove Red', exact: true }).count(), 1)
  await form.getByRole('button', { name: 'Remove Blue', exact: true }).click()
  await expectText('"colors":["red"]')
  await colorList.getByRole('option', { name: 'Blue', exact: true }).click()
  await expectText('"colors":["red","blue"]')
  const selectedTagOrder = await form.locator('[data-slot="form-picker-tag"] button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')))
  assert.deepEqual(selectedTagOrder, ['Remove Red', 'Remove Blue'])
  await shot('packaged-submenu-form-tags.png')
  await colors.press('Escape')
  await region.click()
  const regionList = page.getByRole('listbox', { name: 'Region', exact: true })
  await regionList.waitFor()
  const regionQuery = 'No Matching Region 雪'
  await region.fill(regionQuery)
  await expectText('Region Query: ' + regionQuery)
  assert.deepEqual(await regionList.getByRole('option').allTextContents(), ['Asia', 'Europe', 'North America'])
  await regionList.getByRole('option', { name: 'Europe', exact: true }).click()
  await waitFor(() => region.inputValue(), value => value === 'Europe', 10000)
  const callbackOrder = [{ kind: 'search', value: regionQuery }, { kind: 'change', value: 'europe' }, { kind: 'search', value: '' }]
  await waitFor(regionTrace, value => JSON.stringify(value) === JSON.stringify(callbackOrder), 10000)
  await draft.fill(expected.form.selectedValues.draft)
  await expectText('Current Values: ' + JSON.stringify(expected.form.selectedValues))

  phase('submenu-form-renderer-accessibility')
  const tree = await cdp.send('Accessibility.getFullAXTree')
  const accessibility = submenuFormAccessibility(tree.nodes)
  for (const [name, role, value] of [['Draft Text', 'textbox', expected.form.selectedValues.draft], ['Search Language', 'combobox', '日本語'], ['Search Region', 'combobox', 'Europe']]) {
    const matches = accessibility.filter(node => node.name === name)
    assert.deepEqual(matches, [{ name, role, value }])
  }
  assert.equal(accessibility.filter(node => node.name === 'Search Colors' && node.role === 'combobox').length, 1)
  for (const name of ['Remove Red', 'Remove Blue']) assert.equal(accessibility.filter(node => node.name === name && node.role === 'button').length, 1)

  phase('submenu-form-lazy-open')
  await openActions()
  const more = option(expected.submenu.title)
  await more.waitFor()
  assert.equal(await more.evaluate(element => element === document.activeElement), true)
  await expectText('Submenu Opens: 0')
  assert.equal(await option('Café Notes').count(), 0)
  const loading = await panel.evaluateHandle(element => {
    const result = { observed: false }
    const inspect = records => {
      if (element.querySelector('[aria-busy="true"]') || records.some(record => record.attributeName === 'aria-busy' && record.oldValue === 'true')) result.observed = true
    }
    const observer = new MutationObserver(inspect)
    observer.observe(element, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['aria-busy'] })
    return { result, stop: () => observer.disconnect() }
  })
  let loadingObserved
  try {
    await more.click()
    await option('Café Notes').waitFor()
    await expectText('Submenu Opens: 1')
    loadingObserved = await loading.evaluate(watcher => watcher.result.observed)
    assert.equal(loadingObserved, true)
  } finally {
    await loading.evaluate(watcher => watcher.stop()).catch(() => {})
    await loading.dispose()
  }
  assert.deepEqual(await panel.getByRole('group').evaluateAll(groups => groups.map(group => group.getAttribute('aria-label'))), ['Quick Actions', 'Advanced Actions'])
  await option(expected.submenu.nestedTitle).click()
  const nestedSearch = panel.getByRole('combobox', { name: 'Search Advanced Tools', exact: true })
  await nestedSearch.waitFor()
  assert.deepEqual(await panel.getByRole('option').allTextContents(), ['Résumé Builder', 'Search “你好”'])
  await shot('packaged-submenu-form-nested.png')
  await nestedSearch.fill('Résumé')
  await waitFor(() => panel.getByRole('option').allTextContents(), rows => rows.length === 1 && rows[0] === 'Résumé Builder', 10000)
  await nestedSearch.press('Escape')
  assert.equal(await nestedSearch.inputValue(), '')
  assert.deepEqual(await panel.getByRole('option').allTextContents(), ['Résumé Builder', 'Search “你好”'])
  await nestedSearch.press('Escape')
  const submenuSearch = panel.getByRole('combobox', { name: 'Search More Tools', exact: true })
  await submenuSearch.waitFor()
  await expectText('Submenu Opens: 1')
  await submenuSearch.fill(expected.submenu.unicodeQuery)
  await expectText('Search Query: ' + expected.submenu.unicodeQuery)
  await option(expected.submenu.unicodeResult).waitFor()
  assert.deepEqual(await panel.getByRole('option').allTextContents(), [expected.submenu.unicodeResult])
  await option(expected.submenu.unicodeResult).click()
  await panel.waitFor({ state: 'hidden' })
  await expectText('Activity: Unicode Search Result · Action Count: 1')

  phase('submenu-form-filtering-and-shortcut')
  await rootAction('Turn Local Filtering Off')
  await expectText('Local Filtering: Off')
  await waitFor(() => actions.isEnabled(), Boolean, 10000)
  await draft.focus()
  await draft.press('Meta+l')
  await submenuSearch.waitFor()
  await expectText('Submenu Opens: 2')
  await submenuSearch.fill('Unmatched Query 雪')
  await expectText('Search Query: Unmatched Query 雪')
  const unfiltered = await panel.getByRole('option').allTextContents()
  assert.deepEqual(unfiltered, ['Result: Unmatched Query 雪', '東京 Search', 'Advanced Tools'])
  await submenuSearch.press('Escape')
  assert.equal(await submenuSearch.inputValue(), '')
  await expectText('Search Query: None')
  await submenuSearch.press('Escape')
  await panel.getByRole('combobox', { name: 'Search Actions', exact: true }).press('Escape')
  await panel.waitFor({ state: 'hidden' })
  assert.equal(await draft.evaluate(element => element === document.activeElement), true)
  await rootAction('Turn Local Filtering On')
  await expectText('Local Filtering: On')

  phase('submenu-form-detail-return-and-submit')
  await rootAction('Open Form Details')
  await page.getByRole('heading', { name: expected.form.detailsTitle, exact: true }).waitFor()
  await page.getByRole('button', { name: 'Back to Form', exact: true }).click()
  await draft.waitFor()
  assert.equal(await draft.inputValue(), expected.form.selectedValues.draft)
  assert.equal(await language.inputValue(), '日本語')
  assert.equal(await region.inputValue(), 'Europe')
  assert.deepEqual(await form.locator('[data-slot="form-picker-tag"] button').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label'))), selectedTagOrder)
  await expectText('Current Values: ' + JSON.stringify(expected.form.selectedValues))
  await form.getByRole('button', { name: expected.form.submitTitle, exact: true }).click()
  const submitted = await waitFor(async () => {
    const line = (await text()).find(value => value.startsWith('Submitted Values: '))
    return !line || line === 'Submitted Values: Not Submitted' ? undefined : JSON.parse(line.slice('Submitted Values: '.length))
  }, value => value !== undefined, 10000)
  assert.deepEqual(submitted, expected.form.selectedValues)
  await expectText('Activity: Form Submitted · Action Count: 4')
  const submittedCallbackOrder = [...callbackOrder, { kind: 'submit' }]
  await waitFor(regionTrace, value => JSON.stringify(value) === JSON.stringify(submittedCallbackOrder), 10000)
  await shot('packaged-submenu-form-submitted.png')
  assert.deepEqual(activeChildren(), [child])
  const finalValues = await text()
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await form.waitFor({ state: 'hidden' })
  await search.waitFor({ state: 'visible' })
  await waitFor(activeChildren, rows => rows.length === 0, 15000)
  verifySubmenuFormFixture(fixtures)
  return { children: [child], childRetiredOnBack: true, loadingObserved, lazyOpenCount: 1,
    callbackFreeNested: true, unicodeSearch: expected.submenu.unicodeQuery, shortcutOpenCount: 2,
    unfiltered, selectedValues: expected.form.selectedValues, finalValues, formDraftPreservedOnBack: true,
    returnFocusPreserved: true, submittedActionCount: 4, dropdownIcons, tagIcons, selectedTagOrder, accessibility, callbackOrder: submittedCallbackOrder, submitted,
    controlledDefaults: { region: 'Asia', colors: ['Blue'] }, regionFiltering: false }
}

export function submenuFormAccessibility(nodes) {
  const names = ['Draft Text', 'Search Language', 'Search Colors', 'Search Region', 'Remove Red', 'Remove Blue']
  const roles = new Set(['textbox', 'combobox', 'button'])
  return nodes.filter(node => !node.ignored && names.includes(node.name?.value) && roles.has(node.role?.value)).map(node => ({ name: node.name.value, role: node.role?.value, value: node.value?.value ?? null }))
}
