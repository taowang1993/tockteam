// Private, read-only installed shortcut-label scene for the accepted 0a3fbf12 bundle.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { readTrustedRaycastBuildIdentity, readTrustedRaycastDerivedFile } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/trusted-raycast-descriptors.ts'

export const BUNDLED_SHORTCUT_SCOPE = Object.freeze({
  productCommit: '0a3fbf121eb3af7aad7cc82e6cde9d4a11dd7815',
  packageResultPath: '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-packaging-plan/package/runs/run-bK0p90/package-result.json',
  packageResultSha256: '2c623f3e9929d8cd24e071b5597f1da4a3e5541a0361fcd5356087d184a489a4',
  packageBindingPath: '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-packaging-plan/package-binding.json',
  packageBindingSha256: '22bb01e2561e09a5d7b6265665922c0187204fbfb1eb0a7de5cc1f6bbae939ce',
  buildPath: '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/receipts-cow/accepted-build-input.json',
  buildSha256: 'e6a8001d3ec033fa41182edd40eedef3483e597a54cabe5b891d96a7ce89cab3',
  asarSha256: '24da1724e81412da9fb1ad2109c77482c8369794266fd842a8ed0e74f43228f5',
  bundleSha256: 'ba8967d701f716c627b061ec146e73aaec22569ce1565ca3f650c304b2ead063',
  distMembers: Object.freeze({
    'dist/launcher.html': '962990b8cdc8f1ba0ca23785f1e60348a7d9abd3eb77f3aa6e4f64ede9ebc768',
    'dist/launcher.js': '9d52d16723f776e5ab4a96839f14c49892588dfe7fb946383c47776077ed1e08',
    'dist/launcher.js.map': 'a81f6d42de8afda49b5586978843934afaf11689a1688e294726b37045d63530',
    'dist/launcher.css': 'ea6691c1f612b8bd7d06fecb90c6bdf361b11c81d4161b8a96b76a5b71f9e611',
    'dist/main.js': '4b42c922d822a99c8199c409b8262557f3dc2d18d8ca22893ce28203baeba274',
    'dist/preload.cjs': '89a08da694448b83c70e4bd7e883a69242adfb100d56122e6569a2cff687758a',
    'dist/splash.html': 'add105dc29bbe2081d5d7f316dd289ed77c9a14c465412de702988b9e4e0341d',
  }),
  sourceFiles: Object.freeze({
    'src/launcher-persistence.ts': '9f8c780671d9ddd69f7a1ed13b7818871070db2a5ce98d3918259d7574d926f3',
    'src/trusted-raycast-artifact-admission.ts': 'e59b636693044bea1ad7c976a635a71ca95851585cec3cb39593fc43a0e33ad6',
    'src/trusted-raycast-descriptors.ts': '0cfd4354fa0bc95dc97321f3021bd11ba50f3dd304842879e23a0915d8868f0e',
  }),
  commands: Object.freeze({
    kaomoji: Object.freeze({ extensionId: 'kaomoji-search', command: 'index', childSha256: 'b2d1b15666bb20ac3a38242dbdcc42e2269a95b93440fa8206a50dce98cf9dc3', buildJsonSha256: 'f0c72fdc3dc9f974ed070914c3bc68e073132a2ff22862c76604a4cb45d8eed1' }),
    translate: Object.freeze({ extensionId: 'google-translate', command: 'translate', childSha256: '2cf9f3f861b0ecfbf1331a17b35569796d454b59800a890ea20dadb3abe6bbcd', buildJsonSha256: '00376eaf97dd0fb4983818934757e7b9dc4e6421b3da2f8e11ab06f6c1907617' }),
  }),
  resolutionSha256: 'e9364a2ccfed1c9f28aba641b755e412e81281c72267128438b752ea63e89b47',
})

const EXPECTED_SHORTCUTS = Object.freeze({
  'Go to Previous Language Set': { display: '⌘ ⇧ ARROWUP', aria: 'Meta+Shift+ARROWUP' },
  'Go to Next Language Set': { display: '⌘ ⇧ ARROWDOWN', aria: 'Meta+Shift+ARROWDOWN' },
  'Remove All': { display: '⌘ ⇧ BACKSPACE', aria: 'Meta+Shift+BACKSPACE' },
  'Add New Language Set…': { display: '⌘ N', aria: 'Meta+N' },
  'Pin to Favorites': { display: '⌘ ⇧ P', aria: 'Meta+Shift+P' },
})
const EXPECTED_RESOLUTION = BUNDLED_SHORTCUT_SCOPE.resolutionSha256
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const identity = child => `${child.pid}:${child.birth}`

export function readBundledInstalledInputs(app, asarSha256) {
  assert.equal(asarSha256, BUNDLED_SHORTCUT_SCOPE.asarSha256)
  const directories = {
    'google-translate': 'trusted-raycast',
    'kaomoji-search': 'trusted-raycast-kaomoji',
    'can-i-use': 'trusted-raycast-can-i-use',
  }
  const identities = Object.fromEntries(Object.entries(directories).map(([id, directory]) => {
    const identity = readTrustedRaycastBuildIdentity(
      join(app, 'Contents/Resources/app.asar.unpacked/dist', directory),
      trustedRaycastDescriptors[id],
    )
    assert.equal(identity.resolutionSha256, BUNDLED_SHORTCUT_SCOPE.resolutionSha256)
    const buildPath = join(app, 'Contents/Resources/app.asar.unpacked/dist', directory, 'build.json')
    const buildBytes = readFileSync(buildPath)
    const buildJsonSha256 = hash(buildBytes)
    const build = JSON.parse(buildBytes.toString('utf8'))
    const expectedBuildSha256 = id === 'kaomoji-search'
      ? BUNDLED_SHORTCUT_SCOPE.commands.kaomoji.buildJsonSha256
      : id === 'google-translate'
        ? BUNDLED_SHORTCUT_SCOPE.commands.translate.buildJsonSha256
        : 'f08424c319b9515500e0a80b20c54f8bbee7341c1f8c45187745e71336c34683'
    assert.equal(buildJsonSha256, expectedBuildSha256)
    assert.equal(build.extensionId, id)
    assert.equal(build.childSha256, identity.childSha256)
    assert.equal(build.resolutionSha256, identity.resolutionSha256)
    return [id, { ...identity, buildJsonSha256, build }]
  }))
  assert.equal(identities['kaomoji-search']?.childSha256, BUNDLED_SHORTCUT_SCOPE.commands.kaomoji.childSha256)
  assert.equal(identities['google-translate']?.childSha256, BUNDLED_SHORTCUT_SCOPE.commands.translate.childSha256)
  assert.equal(identities['can-i-use']?.childSha256, '8cbf55c5c9b345ce69fc94d41d7422d5846d24a7992d77a46673a9c9318f4110')
  return identities
}

export async function prepareBundledInstalledProof(userData) {
  const { LauncherPersistenceRepository } = await import('/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow/src/launcher-persistence.ts')
  const repository = await LauncherPersistenceRepository.open({ userDataPath: userData, secureStorageAvailable: false })
  try {
    await repository.updateSettings({ 'keyboardAndMouse.singleClickBehavior': 'selectSearchResultItem' })
  } finally {
    await repository.close()
  }
  return { userData, singleClickBehavior: 'selectSearchResultItem', translateQuery: '' }
}

function verifyWorker(child, command, signedIdentity) {
  assert.ok(child && Number.isSafeInteger(child.pid) && child.pid > 0)
  assert.equal(typeof child.birth, 'string')
  assert.equal(typeof child.workspace, 'string')
  const childBytes = readTrustedRaycastDerivedFile(join(child.workspace, 'child.mjs'), command.childSha256)
  const resolutionBytes = readTrustedRaycastDerivedFile(join(child.workspace, 'resolution.mjs'), EXPECTED_RESOLUTION)
  const build = signedIdentity?.build
  assert.ok(build && typeof build === 'object')
  assert.equal(signedIdentity.buildJsonSha256, command.buildJsonSha256)
  assert.equal(signedIdentity.childSha256, command.childSha256)
  assert.deepEqual(
    { extensionId: build.extensionId, command: build.command, childSha256: build.childSha256, resolutionSha256: build.resolutionSha256 },
    { extensionId: command.extensionId, command: command.command, childSha256: command.childSha256, resolutionSha256: EXPECTED_RESOLUTION },
    'Observed process workspace must contain the expected signed bundled command',
  )
  return {
    pid: child.pid,
    birth: child.birth,
    group: child.group,
    parent: child.parent,
    identity: identity(child),
    extensionId: build.extensionId,
    command: build.command,
    childSha256: hash(childBytes),
    buildJsonSha256: signedIdentity.buildJsonSha256,
    resolutionSha256: hash(resolutionBytes),
  }
}

async function openCommand(page, command) {
  const search = page.locator('#launcher-search')
  await search.waitFor({ state: 'visible' })
  await search.fill(command.query)
  const row = page.locator(`[data-result-id="trusted-raycast:${command.extensionId}:${command.command}"]`)
  await row.waitFor({ state: 'visible' })
  await row.click()
  await row.and(page.locator('[aria-selected="true"]')).waitFor()
  await search.press('Enter')
  const section = page.locator(`section[aria-label="${command.section}"]`)
  await section.waitFor({ state: 'visible' })
  return section
}

async function observedMenu(section, expectedTitles) {
  const actions = section.getByRole('button', { name: 'Actions', exact: true })
  const menu = section.locator('details[open] .launcher-command-menu')
  const toggleCount = await actions.count()
  const toggleVisible = toggleCount === 1 && await actions.isVisible()
  const toggleEnabled = toggleVisible && await actions.isEnabled()
  if (toggleEnabled) await actions.click()
  const menuOpen = toggleEnabled && await menu.isVisible().catch(() => false)
  if (menuOpen) await menu.waitFor({ state: 'visible' })
  const rows = menuOpen ? await menu.locator('button').evaluateAll(buttons => buttons
    .filter(button => button.isConnected && !button.closest('[hidden], [inert], [aria-hidden="true"]')
      && getComputedStyle(button).visibility !== 'hidden' && getComputedStyle(button).display !== 'none')
    .map(button => {
      const rect = button.getBoundingClientRect()
      const shortcut = button.querySelector('kbd')
      const shortcutRect = shortcut?.getBoundingClientRect()
      return {
        title: [...button.childNodes].filter(node => node.nodeType === Node.TEXT_NODE).map(node => node.textContent ?? '').join('').trim(),
        display: shortcut?.textContent?.trim() ?? '',
        aria: button.getAttribute('aria-keyshortcuts') ?? '',
        disabled: button.disabled,
        rect: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        shortcutRect: shortcutRect ? { x: shortcutRect.x, y: shortcutRect.y, width: shortcutRect.width, height: shortcutRect.height } : null,
      }
    })) : []
  const checks = expectedTitles.map(title => {
    const matches = rows.filter(row => row.title === title)
    const expected = EXPECTED_SHORTCUTS[title]
    const found = matches.length === 1 ? matches[0] : undefined
    return {
      title,
      count: matches.length,
      expected: expected ?? null,
      actual: found ? { display: found.display, aria: found.aria, disabled: found.disabled } : null,
      passed: !!expected && matches.length === 1 && found.display === expected.display
        && found.aria === expected.aria && found.disabled === false,
    }
  })
  const geometry = await section.evaluate(root => {
    const menu = root.querySelector('details[open] .launcher-command-menu')
    const footer = [...root.querySelectorAll('.launcher-command-footer-actions button')].find(button => button.textContent?.includes('Actions'))
    const box = node => {
      if (!node) return null
      const rect = node.getBoundingClientRect()
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height }
    }
    return { viewport: { width: innerWidth, height: innerHeight, scale: devicePixelRatio }, section: box(root), menu: box(menu), actionsButton: box(footer) }
  })
  return {
    menu: menuOpen ? menu : null,
    rows,
    checks,
    passed: toggleVisible && toggleEnabled && menuOpen && checks.every(check => check.passed),
    actionToggle: { count: toggleCount, visible: toggleVisible, enabled: toggleEnabled },
    geometry,
  }
}

async function closeMenu(section, menu) {
  if (!menu) return
  await section.locator('#trusted-raycast-search').press('Escape')
  await menu.waitFor({ state: 'hidden' })
}

async function retireCommand(page, section, child, options) {
  await section.locator('header').getByRole('button', { name: 'Back to Results', exact: true }).click()
  await page.locator('#launcher-search').waitFor({ state: 'visible' })
  const childId = identity(child)
  const remaining = await options.waitFor(
    () => options.activeChildren(),
    active => !active.includes(childId),
    8000,
  )
  assert.ok(Array.isArray(remaining) && !remaining.includes(childId), 'Trusted child must retire when Back to Results closes its view')
  return { childIdentity: childId, activeChildrenAfterBack: remaining }
}

async function runKaomoji(page, options, identities) {
  const command = { ...BUNDLED_SHORTCUT_SCOPE.commands.kaomoji, query: 'Kaomoji Search', section: 'Kaomoji Search' }
  const section = await openCommand(page, command)
  const search = section.getByRole('searchbox', { name: 'Search Kaomoji', exact: true })
  await search.waitFor({ state: 'visible' })
  await search.fill('Upside Down Lenny')
  const row = section.locator('li.launcher-command-row').filter({ hasText: '( ͜。 ͡ʖ ͜。)' })
  await row.waitFor({ state: 'visible' })
  await row.click()
  await row.and(page.locator('[data-selected="true"]')).waitFor()

  const child = await options.observeCommand()
  const worker = verifyWorker(child, command, identities['kaomoji-search'])
  assert.equal(identities['kaomoji-search']?.childSha256, worker.childSha256)
  options.phase('bundled-shortcuts-kaomoji-worker-ready')

  const menuResult = await observedMenu(section, ['Pin to Favorites'])
  assert.equal(await search.inputValue(), 'Upside Down Lenny')
  const { menu: actionMenu, ...kaomojiObservation } = menuResult
  options.recordObservation({ host: 'kaomoji', ...kaomojiObservation })
  options.phase('bundled-shortcuts-kaomoji-pin-label-observed')
  await options.shot('packaged-bundled-kaomoji-pin-shortcut.png', 'dark')
  await closeMenu(section, actionMenu)
  const retirement = await retireCommand(page, section, child, options)
  options.phase('bundled-shortcuts-kaomoji-back-to-results-child-retired')
  return {
    command: 'kaomoji-search:index',
    query: 'Upside Down Lenny',
    worker,
    observed: [child],
    actionLabels: menuResult.rows,
    checks: menuResult.checks,
    checksPassed: menuResult.passed,
    geometry: menuResult.geometry,
    retirement,
    actionsInvoked: [],
  }
}

async function runTranslate(page, options, identities) {
  const command = { ...BUNDLED_SHORTCUT_SCOPE.commands.translate, query: 'Google Translate', section: 'Google Translate' }
  const section = await openCommand(page, command)
  let firstUsePreferencesSubmitted = false
  await page.waitForFunction(() => {
    return document.querySelector('section[data-view="preference-setup"]') !== null
      || document.querySelector('section[aria-label="Google Translate"] #trusted-raycast-search') !== null
  })
  const preferenceSetup = page.locator('section[data-view="preference-setup"]')
  if (await preferenceSetup.count()) {
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    firstUsePreferencesSubmitted = true
    await section.locator('#trusted-raycast-search').waitFor({ state: 'visible' })
  }
  const search = section.locator('#trusted-raycast-search')
  await search.waitFor({ state: 'visible' })
  await section.locator('li.launcher-command-empty').waitFor({ state: 'visible' })
  const rootActions = section.getByRole('button', { name: 'Actions', exact: true })
  await rootActions.waitFor({ state: 'visible' })
  await page.waitForFunction(() => {
    const section = document.querySelector('section[aria-label="Google Translate"]')
    const input = section?.querySelector('#trusted-raycast-search')
    const empty = section?.querySelector('li.launcher-command-empty')
    const actions = [...(section?.querySelectorAll('.launcher-command-footer-actions button') ?? [])]
      .find(button => button.textContent?.includes('Actions'))
    return input instanceof HTMLInputElement && input.value === '' && !!empty
      && section?.getAttribute('aria-busy') === 'false'
      && actions instanceof HTMLButtonElement && !actions.disabled
  })
  assert.equal(await search.inputValue(), '', 'Translate input remains empty before observing shortcuts')
  const child = await options.observeCommand()
  const worker = verifyWorker(child, command, identities['google-translate'])
  assert.equal(identities['google-translate']?.childSha256, worker.childSha256)
  options.phase('bundled-shortcuts-translate-worker-ready-empty-query')

  const rootMenu = await observedMenu(section, ['Go to Previous Language Set', 'Go to Next Language Set'])
  assert.equal(await search.inputValue(), '', 'Opening the root action menu did not request a translation')
  const { menu: rootMenuElement, ...rootObservation } = rootMenu
  options.recordObservation({ host: 'google-translate-root', firstUsePreferencesSubmitted, ...rootObservation })
  options.phase('bundled-shortcuts-translate-navigation-labels-observed')
  await options.shot('packaged-bundled-translate-navigation-shortcuts.png', 'dark')
  await closeMenu(section, rootMenuElement)

  let managerMenu
  let managerFailure
  try {
    const languageSet = section.getByRole('combobox', { name: 'Language Set', exact: true })
    await languageSet.selectOption('manage')
    const addRow = section.locator('li.launcher-command-row').filter({ hasText: 'Add new language set...' })
    await addRow.waitFor({ state: 'visible' })
    await addRow.click()
    await addRow.and(page.locator('[data-selected="true"]')).waitFor()
    managerMenu = await observedMenu(section, ['Add New Language Set…', 'Remove All'])
    assert.equal(await search.inputValue(), '', 'Language manager remains a local empty-query view')
    const { menu: managerMenuElement, ...managerObservation } = managerMenu
    options.recordObservation({ host: 'google-translate-language-manager', ...managerObservation })
    options.phase('bundled-shortcuts-translate-manager-labels-observed')
    await options.shot('packaged-bundled-translate-manager-shortcuts.png', 'dark')
    await closeMenu(section, managerMenuElement)
  } catch (error) {
    managerFailure = String(error?.message ?? error).slice(0, 1000)
    options.recordObservation({ host: 'google-translate-language-manager', passed: false, failure: managerFailure })
    options.phase('bundled-shortcuts-translate-manager-unavailable')
  }
  if (await section.locator('details[open]').count()) {
    await section.locator('#trusted-raycast-search').press('Escape')
  }

  const managerBack = section.locator('header').getByRole('button', { name: 'Back', exact: true })
  if (await managerBack.count()) await managerBack.click()
  await section.locator('#trusted-raycast-search').waitFor({ state: 'visible' })
  assert.equal(await search.inputValue(), '')
  await section.locator('header').getByRole('button', { name: 'Back to Results', exact: true }).click()
  await page.locator('#launcher-search').waitFor({ state: 'visible' })
  const childId = identity(child)
  const remaining = await options.waitFor(() => options.activeChildren(), active => !active.includes(childId), 8000)
  assert.ok(Array.isArray(remaining) && !remaining.includes(childId))
  options.phase('bundled-shortcuts-translate-back-to-results-child-retired')
  return {
    command: 'google-translate:translate',
    query: '',
    worker,
    observed: [child],
    actionLabels: {
      root: rootMenu.rows,
      languageManager: managerMenu?.rows ?? [],
    },
    checks: {
      root: rootMenu.checks,
      languageManager: managerMenu?.checks ?? [],
      managerAvailable: managerFailure === undefined,
    },
    checksPassed: rootMenu.passed && managerFailure === undefined && managerMenu?.passed === true,
    managerFailure: managerFailure ?? null,
    geometry: { root: rootMenu.geometry, languageManager: managerMenu?.geometry ?? null },
    retirement: { childIdentity: childId, activeChildrenAfterBack: remaining },
    actionsInvoked: [],
  }
}

export async function runBundledInstalledProof(page, options) {
  assert.equal(typeof options.observeCommand, 'function')
  assert.equal(typeof options.activeChildren, 'function')
  assert.equal(typeof options.waitFor, 'function')
  assert.equal(typeof options.recordObservation, 'function')
  assert.equal(typeof options.phase, 'function')
  assert.equal(typeof options.shot, 'function')
  const identities = options.identities
  assert.equal(identities?.['kaomoji-search']?.childSha256, BUNDLED_SHORTCUT_SCOPE.commands.kaomoji.childSha256)
  assert.equal(identities?.['google-translate']?.childSha256, BUNDLED_SHORTCUT_SCOPE.commands.translate.childSha256)
  const flow = options.reopened
    ? await runTranslate(page, options, identities)
    : await runKaomoji(page, options, identities)
  return {
    command: flow.command,
    observed: flow.observed,
    flow,
    clipboardAccess: false,
    paste: false,
    externalNetwork: false,
    actionsInvoked: flow.actionsInvoked,
    checksPassed: flow.checksPassed === true,
  }
}
