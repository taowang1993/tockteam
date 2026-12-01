import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstall } from '../../source/src/user-raycast-install.ts'
import { canonicalUserRaycastSVG } from '../../source/src/user-raycast-svg.ts'
import { waitFor } from '../../source/scripts/launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from '../../source/scripts/raycast-private-bundle.mjs'

const command = { name: 'dark-asset', title: 'Dark Asset Verification', mode: 'view' }
const title = 'Dark Asset Verification'
const lightSVG = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" fill="#258754"/><circle cx="16" cy="16" r="8" fill="#f5c542"/></svg>\n'
const darkSVG = '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32"><rect width="32" height="32" fill="#d13b63"/><circle cx="16" cy="16" r="8" fill="#3979e8"/></svg>\n'
const commandSource = `const React = require('react')
const { Action, ActionPanel, Form, environment } = require('@raycast/api')
const h = React.createElement
globalThis.fetch = () => { throw Error('Network is disabled in this fixture') }
exports.default = props => {
  if (environment.commandName !== '${command.name}' || props.launchType !== 'userInitiated') throw Error('Unexpected fixture launch')
  const actions = h(ActionPanel, null, h(Action.SubmitForm, { title: 'Submit Asset Modes', onSubmit: () => {} }))
  return h(Form, { actions },
    h(Form.TagPicker, { id: 'asset-modes', title: 'Asset Modes', defaultValue: ['automatic', 'explicit'] },
      h(Form.TagPicker.Item, { value: 'automatic', title: 'Automatic', icon: 'tile.svg' }),
      h(Form.TagPicker.Item, { value: 'explicit', title: 'Explicit', icon: { source: { light: 'tile.svg', dark: 'tile.svg' } } }))
  )
}
`

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')

export function prepareDarkAssetProof(fixture, userData) {
  const fixtureStat = lstatSync(fixture)
  assert.ok(fixtureStat.isDirectory() && !fixtureStat.isSymbolicLink() && realpathSync(fixture) === fixture)
  assert.deepEqual(readdirSync(fixture), [], 'Dark-asset fixture destination must start empty')

  mkdirSync(join(fixture, 'assets'), { mode: 0o700 })
  writeFileSync(join(fixture, 'package.json'), JSON.stringify({
    name: 'dark-asset-verification', title, author: 'First-Party Fixture', commands: [command],
  }, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, command.name + '.js'), commandSource, { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'assets/tile.svg'), lightSVG, { flag: 'wx', mode: 0o600 })
  writeFileSync(join(fixture, 'assets/tile@dark.svg'), darkSVG, { flag: 'wx', mode: 0o600 })

  const install = new UserRaycastInstall(join(userData, 'launcher', 'user-raycast-install'))
  const candidate = install.prepare(fixture, command.name)
  install.approve(candidate.digest)
  install.enable()
  assert.equal(install.status().digest, candidate.digest)
  assert.equal(install.status().enabled, true)
  assert.equal(install.launchInfo()?.command, command.name)
  return {
    fixture,
    userData,
    install,
    identity: {
      installationId: 'legacy', digest: candidate.digest, command: command.name,
      title, extensionTitle: candidate.title, sourceSeal: fingerprintMacBundle(fixture),
    },
  }
}

function inspectLauncherWindow(expectedUrl) {
  const require = process.getBuiltinModule('module').createRequire(process.execPath)
  const { BrowserWindow } = require('electron')
  const windows = BrowserWindow.getAllWindows()
  const owned = windows.filter(window => window.webContents.getURL() === expectedUrl)
  if (owned.length !== 1) throw Error('Expected one exact owned launcher window')
  const window = owned[0]
  return {
    succeeded: true, pid: process.pid, executable: process.execPath,
    id: window.id, bounds: window.getBounds(), content: window.getContentBounds(),
    focused: window.isFocused(), focusable: window.isFocusable(), visible: window.isVisible(),
    applicationFocusedWindows: windows.filter(item => item.isFocused()).length,
  }
}

function assertInactiveWindow(before, current) {
  assert.deepEqual(
    [current.id, current.pid, current.executable, current.visible, current.focused, current.focusable, current.applicationFocusedWindows],
    [before.id, before.pid, before.executable, true, false, false, 0],
    'The same owned temporary window must stay visible, inactive, and non-focusable',
  )
}

function expectedSVGSource(fixture, asset) {
  const bytes = readFileSync(join(fixture, asset))
  const data = `data:image/svg+xml;base64,${bytes.toString('base64')}`
  return canonicalUserRaycastSVG(data)
}

export async function runDarkAssetProof(page, { fixtures, phase, shot, activeChildren, evaluateMain, setOwnedAppearance }) {
  const { fixture, userData, install, identity } = fixtures
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)
  const sourceByMode = {
    light: expectedSVGSource(fixture, 'assets/tile.svg'),
    dark: expectedSVGSource(fixture, 'assets/tile@dark.svg'),
  }
  assert.notEqual(sourceByMode.light, sourceByMode.dark, 'The two local SVG variants must be distinguishable')

  phase('dark-asset-launch')
  const search = page.locator('#launcher-search')
  await search.waitFor({ state: 'visible' })
  await search.fill(identity.title)
  const row = page.locator(`[data-result-id="user-raycast:${identity.installationId}:${identity.command}"]`)
  await row.and(page.locator('[aria-selected="true"]')).waitFor({ state: 'visible' })
  assert.deepEqual(activeChildren(), [])
  await search.press('Enter')
  const [child] = await waitFor(activeChildren, children => children.length === 1, 15000)
  assert.ok(typeof child === 'string' && child.length > 0)

  const form = page.getByRole('form', { name: 'Extension Form', exact: true })
  await form.waitFor({ state: 'visible' })
  const launch = await page.evaluate(() => window.tockteamLauncher.userRaycastState())
  assert.deepEqual([launch.selectedId, launch.digest, launch.launch.command], [identity.installationId, identity.digest, identity.command])
  assert.deepEqual([install.status().digest, install.launchInfo()?.command], [identity.digest, identity.command])
  assert.deepEqual(await page.evaluate(() => [typeof window.require, typeof window.process]), ['undefined', 'undefined'])
  assert.deepEqual(activeChildren(), [child])

  phase('dark-asset-inactive-window')
  const windowBefore = await evaluateMain(inspectLauncherWindow, [page.url()], 'read-inactive-dark-asset-window')
  assert.deepEqual([windowBefore.visible, windowBefore.focused, windowBefore.focusable, windowBefore.applicationFocusedWindows], [true, false, false, 0])

  const picker = form.getByRole('combobox', { name: 'Asset Modes', exact: true })
  await picker.focus()
  await picker.press('Enter')
  await page.waitForFunction(id => document.getElementById(id)?.getAttribute('aria-expanded') === 'true', await picker.getAttribute('id'))

  async function setAppearance(mode) {
    phase(`dark-asset-${mode}`)
    await setOwnedAppearance(mode)
    await page.waitForFunction(nextMode => document.documentElement.style.colorScheme === nextMode, mode)
    assert.equal(await picker.evaluate(node => document.activeElement === node), true, 'Theme changes must preserve combobox focus')
    assert.equal(await picker.getAttribute('aria-expanded'), 'true', 'Theme changes must leave the option list open')
  }

  async function assertNoPrivateDOM() {
    const scan = await page.evaluate(({ fixturePath, userDataPath }) => {
      const dom = document.documentElement.outerHTML
      const privatePaths = dom.match(/(?:\/private\/[^"'<>\s]+|\/Users\/[^"'<>\s]+)/gu) ?? []
      const privateFlags = dom.match(/(?:\bTOCKTEAM_[A-Z0-9_]+\b|--(?:user-data-dir|remote-debugging-port|use-mock-keychain|no-sandbox)(?:=[^"'<>\s]+)?)/gu) ?? []
      return { fixturePathLeaked: dom.includes(fixturePath), userDataPathLeaked: dom.includes(userDataPath), privatePaths, privateFlags }
    }, { fixturePath: fixture, userDataPath: userData })
    assert.equal(scan.fixturePathLeaked, false)
    assert.equal(scan.userDataPathLeaked, false)
    assert.deepEqual(scan.privatePaths, [], 'Private filesystem paths must not enter the DOM')
    assert.deepEqual(scan.privateFlags, [], 'Private process flags must not enter the DOM')
  }

  async function sample(mode) {
    await page.waitForFunction(({ automaticSource, explicitSource }) => {
      const groups = [
        document.querySelectorAll('[data-slot="form-picker-tag"] [data-slot="dropdown-icon"] img'),
        document.querySelectorAll('[role="listbox"][aria-label="Asset Modes"] [role="option"] [data-slot="dropdown-icon"] img'),
      ]
      return groups.every(images => images.length === 2 && [automaticSource, explicitSource].every((source, index) => {
        const image = images[index]
        return image.complete && image.naturalWidth === 32 && image.naturalHeight === 32 && image.currentSrc === source
      }))
    }, { automaticSource: sourceByMode[mode], explicitSource: sourceByMode.light })
    const state = await page.evaluate(() => {
      const picker = document.querySelector('[role="combobox"][aria-label="Asset Modes"]')
      const list = document.querySelector('[role="listbox"][aria-label="Asset Modes"]')
      const readImage = node => {
        const image = node.querySelector('[data-slot="dropdown-icon"] img')
        return image ? { source: image.currentSrc, complete: image.complete, dimensions: [image.naturalWidth, image.naturalHeight] } : null
      }
      const chips = [...document.querySelectorAll('[data-slot="form-picker-tag"]')].map(node => ({
        label: node.querySelector('button[aria-label^="Remove "]')?.getAttribute('aria-label')?.slice('Remove '.length) ?? '',
        image: readImage(node),
      }))
      const options = [...(list?.querySelectorAll('[role="option"]') ?? [])].map(node => ({
        label: node.textContent.trim(), selected: node.getAttribute('aria-selected') === 'true', image: readImage(node),
      }))
      return {
        colorScheme: document.documentElement.style.colorScheme,
        focused: document.activeElement === picker, expanded: picker?.getAttribute('aria-expanded'),
        selected: chips.map(({ label }) => label), chips, options,
      }
    })
    await assertNoPrivateDOM()
    assert.equal(state.colorScheme, mode)
    assert.equal(state.focused, true)
    assert.equal(state.expanded, 'true')
    assert.deepEqual(state.selected, ['Automatic', 'Explicit'])
    assert.deepEqual(state.options.map(({ label }) => label), ['Automatic', 'Explicit'])
    assert.deepEqual(state.options.map(({ selected }) => selected), [true, true])
    assert.ok([...state.chips, ...state.options].every(item => item.image?.complete && item.image.dimensions[0] > 0))

    const rendered = [...state.chips, ...state.options].map(item => {
      const appearance = item.label === 'Automatic' ? mode : 'light'
      const expectedAsset = appearance === 'dark' ? 'assets/tile@dark.svg' : 'assets/tile.svg'
      assert.equal(item.image.source, sourceByMode[appearance], `${item.label} must paint its correct source in ${mode} mode`)
      assert.ok(item.image.source.startsWith('data:image/svg+xml;base64,'), 'Rendered SVG sources must be inert data URIs')
      return {
        location: state.chips.includes(item) ? 'selected-chip' : 'option',
        label: item.label, effectiveAsset: expectedAsset,
        renderedSVGSourceSha256: sha256(Buffer.from(item.image.source)),
      }
    })
    const windowState = await evaluateMain(inspectLauncherWindow, [page.url()], `observe-inactive-dark-asset-${mode}`)
    assertInactiveWindow(windowBefore, windowState)
    assert.deepEqual(activeChildren(), [child])
    return { mode, focusRetained: state.focused, selected: state.selected, optionSelected: state.options.map(({ label }) => label), rendered }
  }

  const observations = []
  await setAppearance('light')
  observations.push(await sample('light'))
  await setAppearance('dark')
  observations.push(await sample('dark'))
  const png = await shot('dark-asset-dark.png', 'dark')
  assert.ok(Buffer.isBuffer(png) && png.length > 0, 'The existing shot API must return the dark capture')
  await setAppearance('light')
  observations.push(await sample('light'))

  phase('dark-asset-retire')
  await picker.press('Escape')
  assert.equal(await picker.getAttribute('aria-expanded'), 'false')
  await page.keyboard.press('Escape')
  await search.waitFor({ state: 'visible' })
  await waitFor(activeChildren, children => children.length === 0, 15000)
  const windowAfter = await evaluateMain(inspectLauncherWindow, [page.url()], 'read-inactive-dark-asset-window-after')
  assertInactiveWindow(windowBefore, windowAfter)
  assert.deepEqual(activeChildren(), [])
  assert.deepEqual(fingerprintMacBundle(fixture), identity.sourceSeal)

  return {
    child, children: [child], modeSequence: observations.map(({ mode }) => mode), observations,
    windowBefore, windowAfter, childRetiredByBackNavigation: true,
    capture: { file: 'dark-asset-dark.png', mode: 'dark', bytes: png.length, sha256: sha256(png) },
    productionThemeMechanism: 'window.dshDesktop.syncLauncherTheme',
    focusRetained: observations.every(observation => observation.focusRetained),
    selectionsRetained: observations.every(observation => observation.selected.join(',') === 'Automatic,Explicit'),
    privateDOM: { filesystemPaths: 0, processFlags: 0 },
  }
}
