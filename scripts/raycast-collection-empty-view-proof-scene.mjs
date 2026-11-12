import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { readLoadedRenderer } from './raycast-detail-proof-scene.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const title = 'Collection Empty View Proof'
const extensionId = 'collection-empty-view-current-source-proof'
const loadingQuery = 'empty-view-loading-proof'
const noMatchQuery = 'empty-view-no-match-proof'
const expectedDigest = '3d4240785645a3f9979d4222a295b0030028c21d8234e1fa81afa0bb2ebf19b5'
const expectedSourceSeal = Object.freeze({ schemaVersion: 1, sha256: 'f66310b670fcc3856cb59f535a561f6b957e486f5780553fc2ae3578747293c5', files: 2, directories: 1, symlinks: 0, bytes: 2945 })

const fixtureFiles = Object.freeze({
  'package.json': JSON.stringify({
    name: extensionId,
    author: 'Fixture Author',
    title,
    commands: [{ name: 'show', title, mode: 'view' }],
  }, null, 2) + '\n',
  'show.js': `global.fetch = () => { throw new Error('Network access is disabled in this fixture') }
const React = require('react')
const { Action, ActionPanel, Grid, List } = require('@raycast/api')

const loadingQuery = '${loadingQuery}'

exports.default = function CollectionEmptyViewProof() {
  const [mode, setMode] = React.useState('grid')
  const [query, setQuery] = React.useState('')
  const [callbackCount, setCallbackCount] = React.useState(0)
  const [lastCallback, setLastCallback] = React.useState('No Empty View Action Yet')
  const Collection = mode === 'grid' ? Grid : List
  const modeTitle = mode === 'grid' ? 'Grid' : 'List'
  const acknowledge = () => {
    setCallbackCount(count => count + 1)
    setLastCallback(modeTitle + ' Empty View Action Acknowledged')
  }
  const switchTo = next => () => {
    setCallbackCount(count => count + 1)
    setLastCallback('Switched to ' + (next === 'grid' ? 'Grid' : 'List') + ' Empty View')
    setMode(next)
  }
  const actions = mode === 'grid'
    ? [
        React.createElement(Action, { key: 'ack', title: 'Acknowledge Grid Empty View', onAction: acknowledge }),
        React.createElement(Action, { key: 'list', title: 'Show List Empty View', onAction: switchTo('list') }),
      ]
    : [
        React.createElement(Action, { key: 'ack', title: 'Acknowledge List Empty View', onAction: acknowledge }),
        React.createElement(Action, { key: 'grid', title: 'Show Grid Empty View', onAction: switchTo('grid') }),
      ]
  const empty = React.createElement(Collection.EmptyView, {
    title: modeTitle + ' Empty Results',
    description: modeTitle + ' empty action callbacks: ' + callbackCount + ' · ' + lastCallback,
    actions: React.createElement(ActionPanel, null, ...actions),
  })
  const rows = mode === 'grid'
    ? [
        React.createElement(Grid.Item, { key: 'grid-alpha', id: 'grid-alpha', title: 'Alpha Result', subtitle: 'Grid fixture row' }),
        React.createElement(Grid.Item, { key: 'grid-bravo', id: 'grid-bravo', title: 'Bravo Result', subtitle: 'Grid fixture row' }),
      ]
    : [
        React.createElement(List.Item, { key: 'list-alpha', id: 'list-alpha', title: 'Alpha Result', subtitle: 'List fixture row' }),
        React.createElement(List.Item, { key: 'list-bravo', id: 'list-bravo', title: 'Bravo Result', subtitle: 'List fixture row' }),
      ]

  return React.createElement(Collection, {
    filtering: true,
    isLoading: query === loadingQuery,
    onSearchTextChange: next => setQuery(next),
    searchText: query,
    searchBarPlaceholder: 'Search Empty View Fixture',
    ...(mode === 'grid' ? { columns: 2, aspectRatio: '4/3', inset: 'md' } : {}),
  }, empty, ...rows)
}
`,
})

const sourceFiles = Object.freeze(Object.keys(fixtureFiles).sort())
const sourceHashes = Object.freeze(Object.fromEntries(sourceFiles.map(name => [
  name,
  createHash('sha256').update(Buffer.from(fixtureFiles[name])).digest('hex'),
])))
const sourceBytes = Object.freeze(Object.fromEntries(sourceFiles.map(name => [name, Buffer.byteLength(fixtureFiles[name])])) )

function assertPrivateDirectory(path, label, expectedEntries) {
  const stat = lstatSync(path)
  assert.ok(isAbsolute(path) && realpathSync(path) === path && stat.isDirectory() && !stat.isSymbolicLink()
    && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700, `${label} must be a canonical owned 0700 directory`)
  if (expectedEntries) assert.deepEqual(readdirSync(path).sort(), expectedEntries, `${label} contents changed`)
}

function sealFixture(source) {
  assertPrivateDirectory(source, 'Empty View fixture root', sourceFiles)
  for (const name of sourceFiles) {
    const path = join(source, name)
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && stat.uid === process.getuid()
      && (stat.mode & 0o777) === 0o600 && stat.size === sourceBytes[name], `Empty View fixture file changed: ${name}`)
    assert.equal(realpathSync(path), path, `Empty View fixture path changed: ${name}`)
    assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), sourceHashes[name], `Empty View fixture digest changed: ${name}`)
  }
  const seal = fingerprintMacBundle(source)
  assert.deepEqual(seal, expectedSourceSeal)
  return seal
}

export function prepareCollectionEmptyViewProof(fixture, userData) {
  assertPrivateDirectory(fixture, 'Empty View fixture root', [])
  assertPrivateDirectory(userData, 'Empty View user-data root')
  assert.ok(readdirSync(userData).every(name => name === 'skins.json'), 'User-data root must be fresh except for its owned appearance seed')
  for (const name of sourceFiles) writeFileSync(join(fixture, name), fixtureFiles[name], { flag: 'wx', mode: 0o600 })
  const sourceSeal = sealFixture(fixture)

  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, 'show')
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.digest], [extensionId, 'show', title, expectedDigest])
  install.approve(candidate.digest)
  install.enable()
  const status = install.status()
  assert.deepEqual([status.installed, status.enabled, status.digest], [true, true, candidate.digest])
  return {
    fixture,
    startupArgs: [],
    identity: { installationId: 'legacy', extensionId, command: 'show', digest: candidate.digest, sourceSeal },
  }
}

export function verifyCollectionEmptyViewFixture({ fixture, identity }) {
  assert.deepEqual([identity.installationId, identity.extensionId, identity.command, identity.digest], ['legacy', extensionId, 'show', expectedDigest])
  assert.deepEqual(sealFixture(fixture), identity.sourceSeal, 'Approved Empty View fixture changed')
}

export function readCollectionEmptyViewState() {
  const bounds = element => {
    const { x, y, width, height, right, bottom } = element.getBoundingClientRect()
    return { x, y, width, height, right, bottom }
  }
  const results = document.querySelector('[aria-label="Extension Results"]')
  const empty = results?.querySelector('[data-slot="empty-view"]')
  const title = empty?.querySelector('h2')
  const description = empty?.querySelector('p')
  const group = empty?.querySelector('[role="group"][aria-label="Empty View Actions"]')
  const buttons = Array.from(group?.querySelectorAll('button[data-user-raycast-action]') ?? [])
  const loading = document.querySelector('[data-slot="collection-loading"]')
  const search = document.querySelector('input[aria-label="Search Extension"]')
  return {
    geometry: [innerWidth, innerHeight, devicePixelRatio],
    appearance: document.documentElement.style.colorScheme,
    rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
    bodySkin: document.body.dataset.tockteamSkin ?? null,
    search: search?.value ?? null,
    visibleItemCount: results?.querySelectorAll('[data-item-id]').length ?? 0,
    empty: empty ? {
      title: title?.textContent ?? null,
      description: description?.textContent ?? null,
      bounds: bounds(empty),
      group: group ? { label: group.getAttribute('aria-label'), bounds: bounds(group) } : null,
      buttons: buttons.map(button => ({
        title: button.textContent?.trim() ?? '',
        accessibleName: button.getAttribute('aria-label') ?? button.textContent?.trim() ?? '',
        disabled: button.disabled,
        hidden: button.hidden,
        bounds: bounds(button),
      })),
    } : null,
    loading: loading ? { visible: !loading.hidden, text: loading.textContent ?? '' } : null,
    alerts: Array.from(document.querySelectorAll('[role="alert"]')).map(node => node.textContent?.slice(0, 160) ?? ''),
  }
}

function assertEmptyView(state, { mode, callbackCount, lastCallback, actions, query }) {
  const title = mode === 'grid' ? 'Grid Empty Results' : 'List Empty Results'
  const description = `${mode === 'grid' ? 'Grid' : 'List'} empty action callbacks: ${callbackCount} · ${lastCallback}`
  assert.deepEqual(state.geometry, [1512, 949, 2])
  assert.deepEqual([state.appearance, state.rootSkin, state.bodySkin], ['dark', null, null])
  assert.equal(state.search, query)
  assert.equal(state.visibleItemCount, 0, 'The EmptyView must follow filtering real fixture rows to zero')
  assert.deepEqual(state.loading, { visible: false, text: 'Loading…' })
  assert.deepEqual(state.alerts, [])
  assert.ok(state.empty, `${mode} should render its declared EmptyView`)
  assert.deepEqual([state.empty.title, state.empty.description], [title, description])
  assert.ok(state.empty.bounds.width > 0 && state.empty.bounds.height > 0)
  assert.deepEqual(state.empty.group?.label, 'Empty View Actions')
  assert.ok(state.empty.group.bounds.width > 0 && state.empty.group.bounds.height > 0)
  assert.deepEqual(state.empty.buttons.map(button => button.title), actions)
  assert.ok(state.empty.buttons.every(button => button.accessibleName === button.title && !button.disabled && !button.hidden
    && button.bounds.width > 0 && button.bounds.height > 0), 'EmptyView actions must be visible, named, and enabled')
}

function emptyViewActionsEnabled(state, title, query) {
  return state?.empty?.title === title && state.search === query && state.visibleItemCount === 0
    && state.empty.buttons.length === 2 && state.empty.buttons.every(button => !button.disabled && !button.hidden)
}

function assertLoadingView(state, query) {
  assert.deepEqual(state.geometry, [1512, 949, 2])
  assert.deepEqual([state.appearance, state.rootSkin, state.bodySkin], ['dark', null, null])
  assert.equal(state.search, query)
  assert.equal(state.visibleItemCount, 0)
  assert.deepEqual(state.loading, { visible: true, text: 'Loading…' })
  assert.equal(state.empty, null, 'A loading collection must hide EmptyView text and owned actions')
  assert.deepEqual(state.alerts, [])
}

export async function runCollectionEmptyViewProof(page, { fixtures, phase, shot, activeChildren, cdp }) {
  const { identity } = fixtures
  verifyCollectionEmptyViewFixture(fixtures)
  const launcherSearch = page.locator('#launcher-search')
  const collectionSearch = page.getByRole('searchbox', { name: 'Search Extension', exact: true })
  const counts = { externalRequests: 0, runtimeErrors: 0, failedRequests: 0 }
  const increment = key => { if (counts[key] < 65) counts[key]++ }
  const observeRequest = request => { if (/^https?:/iu.test(request.url())) increment('externalRequests') }
  const observeFailedRequest = () => increment('failedRequests')
  const observePageError = () => increment('runtimeErrors')
  const observeConsole = message => { if (message.type() === 'error') increment('runtimeErrors') }
  page.on('request', observeRequest)
  page.on('requestfailed', observeFailedRequest)
  page.on('pageerror', observePageError)
  page.on('console', observeConsole)
  try {
    phase('collection-empty-view-open')
    const loadedRenderer = await readLoadedRenderer(page, cdp)
    assert.deepEqual(activeChildren(), [])
    await launcherSearch.fill(title)
    await page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"][aria-selected="true"]`).waitFor()
    await launcherSearch.press('Enter')
    await collectionSearch.waitFor()
    const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
    const install = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
    assert.deepEqual([install.selectedId, install.digest, install.enabled], [identity.installationId, identity.digest, true])
    assert.deepEqual(activeChildren(), [child])
    const initial = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => state?.search === ''
      && state.visibleItemCount === 2 && state.empty === null, 10000)
    assert.deepEqual(initial.geometry, [1512, 949, 2])
    assert.deepEqual([initial.appearance, initial.rootSkin, initial.bodySkin], ['dark', null, null])

    phase('collection-empty-view-grid-empty')
    await collectionSearch.fill(noMatchQuery)
    const gridEmpty = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => emptyViewActionsEnabled(state, 'Grid Empty Results', noMatchQuery), 10000)
    assertEmptyView(gridEmpty, {
      mode: 'grid', callbackCount: 0, lastCallback: 'No Empty View Action Yet',
      actions: ['Acknowledge Grid Empty View', 'Show List Empty View'], query: noMatchQuery,
    })

    phase('collection-empty-view-grid-action')
    await page.getByRole('button', { name: 'Acknowledge Grid Empty View', exact: true }).click()
    const gridAcknowledged = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => state?.empty?.description
      === 'Grid empty action callbacks: 1 · Grid Empty View Action Acknowledged'
      && emptyViewActionsEnabled(state, 'Grid Empty Results', noMatchQuery), 10000)
    assertEmptyView(gridAcknowledged, {
      mode: 'grid', callbackCount: 1, lastCallback: 'Grid Empty View Action Acknowledged',
      actions: ['Acknowledge Grid Empty View', 'Show List Empty View'], query: noMatchQuery,
    })
    assert.deepEqual(activeChildren(), [child])
    const gridCapture = 'packaged-collection-empty-grid.png'
    await shot(gridCapture, 'dark')

    phase('collection-empty-view-grid-loading-suppresses-actions')
    await collectionSearch.fill(loadingQuery)
    const gridLoading = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => state?.search === loadingQuery
      && state.loading?.visible === true && state.empty === null, 10000)
    assertLoadingView(gridLoading, loadingQuery)
    assert.deepEqual(activeChildren(), [child])

    phase('collection-empty-view-grid-loading-cleared')
    await collectionSearch.fill(noMatchQuery)
    const gridRestored = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => emptyViewActionsEnabled(state, 'Grid Empty Results', noMatchQuery)
      && state.empty?.description === 'Grid empty action callbacks: 1 · Grid Empty View Action Acknowledged', 10000)
    assertEmptyView(gridRestored, {
      mode: 'grid', callbackCount: 1, lastCallback: 'Grid Empty View Action Acknowledged',
      actions: ['Acknowledge Grid Empty View', 'Show List Empty View'], query: noMatchQuery,
    })
    assert.deepEqual(activeChildren(), [child])

    phase('collection-empty-view-switch-to-list')
    await page.getByRole('button', { name: 'Show List Empty View', exact: true }).click()
    const listSwitched = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => emptyViewActionsEnabled(state, 'List Empty Results', noMatchQuery)
      && state.empty?.description === 'List empty action callbacks: 2 · Switched to List Empty View', 10000)
    assertEmptyView(listSwitched, {
      mode: 'list', callbackCount: 2, lastCallback: 'Switched to List Empty View',
      actions: ['Acknowledge List Empty View', 'Show Grid Empty View'], query: noMatchQuery,
    })
    assert.deepEqual(activeChildren(), [child])

    phase('collection-empty-view-list-action')
    await page.getByRole('button', { name: 'Acknowledge List Empty View', exact: true }).click()
    const listAcknowledged = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => state?.empty?.description
      === 'List empty action callbacks: 3 · List Empty View Action Acknowledged'
      && emptyViewActionsEnabled(state, 'List Empty Results', noMatchQuery), 10000)
    assertEmptyView(listAcknowledged, {
      mode: 'list', callbackCount: 3, lastCallback: 'List Empty View Action Acknowledged',
      actions: ['Acknowledge List Empty View', 'Show Grid Empty View'], query: noMatchQuery,
    })
    assert.deepEqual(activeChildren(), [child])
    const listCapture = 'packaged-collection-empty-list.png'
    await shot(listCapture, 'dark')

    phase('collection-empty-view-list-loading-suppresses-actions')
    await collectionSearch.fill(loadingQuery)
    const listLoading = await waitFor(() => page.evaluate(readCollectionEmptyViewState), state => state?.search === loadingQuery
      && state.loading?.visible === true && state.empty === null, 10000)
    assertLoadingView(listLoading, loadingQuery)
    assert.deepEqual(activeChildren(), [child], 'The loading query must retain the same owned command child')

    phase('collection-empty-view-back')
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    await launcherSearch.waitFor()
    await waitFor(activeChildren, children => children.length === 0, 15000)
    assert.deepEqual(activeChildren(), [])
    verifyCollectionEmptyViewFixture(fixtures)
    assert.deepEqual(counts, { externalRequests: 0, runtimeErrors: 0, failedRequests: 0 })
    return {
      children: [child],
      loadedRenderer,
      grid: { state: gridAcknowledged, capture: gridCapture },
      list: { state: listAcknowledged, capture: listCapture },
      gridLoading: { state: gridLoading, emptyHidden: true, actionsHidden: true },
      listLoading: { state: listLoading, emptyHidden: true, actionsHidden: true },
      ...counts,
      fixtureSealUnchanged: true,
      childRetiredAfterBack: true,
    }
  } finally {
    page.off('request', observeRequest)
    page.off('requestfailed', observeFailedRequest)
    page.off('pageerror', observePageError)
    page.off('console', observeConsole)
  }
}
