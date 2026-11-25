import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { actionOrderingMatrixPackage, formNotificationMatrixPackage, navigationMatrixPackage } from './raycast-archived-matrix-package.mjs'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { readTrustedRaycastBuildIdentity, readTrustedRaycastDerivedFile } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'
import { trustedRaycastDataPaths } from '../src/trusted-raycast-paths.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { runBundledTrustedRaycastInstalledSmoke, runCanIUseInstalledSmoke, runTrustedRaycastInstalledRestartSmoke, waitForInstalledCommand } from './trusted-raycast-can-i-use-installed-proof.mjs'

const runtimeDirectories = {
  'google-translate': 'trusted-raycast',
  'kaomoji-search': 'trusted-raycast-kaomoji',
  'can-i-use': 'trusted-raycast-can-i-use',
}
const expectedResolution = 'e9364a2ccfed1c9f28aba641b755e412e81281c72267128438b752ea63e89b47'
const originalChildren = {
  'google-translate': '75cd58a6df1ccf0122f07319d8206b5e95c800597ccc6ae1901c953d3c51ce2c',
  'kaomoji-search': '39b03d5e54c531c26ae463f9b601c539239658f303640ac40f915054d21d441f',
  'can-i-use': '152e1305b4f760291d0386fc57ff816efaa536f6666b114f6b9eaf065a433d54',
}
const environmentAccessChildren = {
  'google-translate': '8dceb3faaea5fefe47d10b19065b577b7e4db56dde80a85ee13b5b919b98f69c',
  'kaomoji-search': 'e26e4fd11913a82ffd79b913bf35b28a06ee0f08d4f20780eea5e64763998e76',
  'can-i-use': 'bf8f2fb0938da6034045cbe90d420bce74db523bf44569143ef7ba55a2b03bc8',
}
const formAndSubmenuChildren = {
  'google-translate': '92f66cbfeb26911ffb2a817c71d6cde1611be0194e86714b98cca56f24010cdb',
  'kaomoji-search': 'bae228467851256cf2d2f460b636f21bb7dbd85faedf34e25d90beb9758bf0c8',
  'can-i-use': '28e9f1bcccd2fe545a247df0a110b53c6085dcdf61658f302d49559cbcde4d34',
}
const actionOrderingChildren = {
  'google-translate': '2cf9f3f861b0ecfbf1331a17b35569796d454b59800a890ea20dadb3abe6bbcd',
  'kaomoji-search': 'b2d1b15666bb20ac3a38242dbdcc42e2269a95b93440fa8206a50dce98cf9dc3',
  'can-i-use': '8cbf55c5c9b345ce69fc94d41d7422d5846d24a7992d77a46673a9c9318f4110',
}
// The audited Main in each archive denies the two system actions exercised below.
const reviewedChildrenByArchive = new Map([
  ['49f8b47faf8dc53f80c4998acdfce17173cc92cca934ed7b5504d66694d2e3ab', originalChildren],
  ['70c14c3226a262797d045ac943b0b1be078399889b5fb7d7b7df503485a273c9', originalChildren],
  ['9db1f9aca5d1359f40208b059a16c8d759aaeed34dbe6a24fba49416f4d8b6d6', originalChildren],
  ['1279e9013ab68aca2f524ca237dc8e179bf79602438081d7edb3b8b05a4026e2', environmentAccessChildren],
  ['bf531a0c3f2e27709026507c928051bb3c831b4a18dc2cc207affa487d00b189', environmentAccessChildren],
  ['14e8a77ced45e0f208d676693323708b42128838a005aad1d06225450b103909', formAndSubmenuChildren],
  [navigationMatrixPackage.asarSha256, formAndSubmenuChildren],
  [actionOrderingMatrixPackage.asarSha256, actionOrderingChildren],
  [formNotificationMatrixPackage.asarSha256, actionOrderingChildren],
])

export function readBundledInstalledInputs(app, asarSha256) {
  const expectedChildren = reviewedChildrenByArchive.get(asarSha256)
  assert.ok(expectedChildren, 'Bundled command verification requires the reviewed effect guards')
  return Object.fromEntries(Object.entries(runtimeDirectories).map(([id, directory]) => {
    const identity = readTrustedRaycastBuildIdentity(join(app, 'Contents/Resources/app.asar.unpacked/dist', directory), trustedRaycastDescriptors[id])
    assert.equal(identity.childSha256, expectedChildren[id], id)
    assert.equal(identity.resolutionSha256, expectedResolution, id)
    return [id, identity]
  }))
}

export async function prepareBundledInstalledProof(userData) {
  const repository = await LauncherPersistenceRepository.open({ userDataPath: userData, secureStorageAvailable: false })
  try { await repository.updateSettings({ 'keyboardAndMouse.singleClickBehavior': 'selectSearchResultItem' }) }
  finally { await repository.close() }
}

export async function runBundledInstalledProof(page, { userData, identities, phase, shot, observeCommand, reopened = false }) {
  assert.equal(await page.evaluate(async () => (await window.tockteamLauncher.getSurfaceSettings()).singleClickBehavior), 'selectSearchResultItem')
  assert.deepEqual(await page.evaluate(() => [typeof window.require, typeof window.process]), ['undefined', 'undefined'])
  const search = page.locator('#launcher-search')
  const launcher = { evaluate: expression => page.evaluate(expression), pressKey: key => page.keyboard.press(key) }
  const clickSelector = async selector => { await page.locator(selector).click(); return true }
  const clickExactText = async (_launcher, text) => {
    const buttons = page.locator('button, summary').filter({ visible: true })
    const index = await buttons.evaluateAll((elements, name) => elements.findIndex(element => element.textContent?.trim() === name && !element.matches(':disabled')), text)
    if (index < 0) return false
    await buttons.nth(index).click()
    return true
  }
  const openResult = async (query, id) => {
    await search.fill(query)
    const row = page.locator(`[data-result-id="trusted-raycast:${id}"]`)
    await row.click()
    await row.and(page.locator('[aria-selected="true"]')).waitFor()
    await search.press('Enter')
  }
  const languages = page.getByRole('combobox', { name: 'Language Set', exact: true })
  const french = JSON.stringify({ langFrom: 'auto', langTo: ['fr'] })
  const assertFrench = async () => assert.ok(await languages.evaluate((select, value) => [...select.options].some(option => option.value === value), french))
  const observed = []
  const onReady = async (id, stage) => {
    phase(`bundled-${id}-${stage}`)
    const child = await observeCommand()
    readTrustedRaycastDerivedFile(join(child.workspace, 'child.mjs'), identities[id].childSha256)
    readTrustedRaycastDerivedFile(join(child.workspace, 'resolution.mjs'), identities[id].resolutionSha256)
    observed.push({ id, stage, ...child })
    if (id === 'google-translate' && stage === 'cold') {
      const section = page.locator('section[aria-label="Google Translate"]')
      await languages.selectOption('manage')
      await section.getByRole('button', { name: 'Add New Language Set…', exact: true }).click()
      const target = section.getByRole('combobox', { name: 'Target Language 1', exact: true })
      await target.filter({ has: page.locator('option[value="en"]:checked') }).selectOption('fr')
      await section.getByRole('button', { name: 'Add Language Set', exact: true }).click()
      await section.getByText(/Language set was saved/).waitFor()
      await section.locator('header').getByRole('button', { name: 'Back', exact: true }).click()
      await waitForInstalledCommand(launcher, waitFor, id)
      await assertFrench()
      assert.equal(await section.locator('#trusted-raycast-search').inputValue(), '')
      await shot('packaged-bundled-google-translate.png')
    } else if (id === 'google-translate') await assertFrench()
    if (id === 'kaomoji-search' && stage === 'cold') {
      const section = page.locator('section[aria-label="Kaomoji Search"]')
      const query = section.getByRole('searchbox', { name: 'Search Kaomoji', exact: true })
      await query.fill('Upside Down Lenny')
      await section.locator('li.launcher-command-row').filter({ hasText: '( ͜。 ͡ʖ ͜。)' }).waitFor()
      const state = trustedRaycastDataPaths(userData, id).stateFile
      const readState = () => readFile(state, 'utf8').catch(error => { if (error.code === 'ENOENT') return null; throw error })
      const before = await readState()
      await query.press('Meta+k')
      await section.locator('details[open] .launcher-command-menu').getByRole('button', { name: 'Copy to Clipboard', exact: true }).click()
      await section.getByRole('alert').filter({ hasText: 'Clipboard Copy is disabled in the bounded visual proof' }).waitFor()
      assert.equal(await readState(), before, 'Denied Copy changed Kaomoji state')
      await shot('packaged-bundled-kaomoji.png')
    }
    if (id === 'can-i-use' && stage === 'details') await shot('packaged-bundled-can-i-use.png')
  }
  const options = { openResult, onReady }
  if (reopened) {
    const restart = await runTrustedRaycastInstalledRestartSmoke(launcher, userData, { waitFor }, options)
    assert.deepEqual(restart.trust.identities, identities)
    return { restart, observed, translateLanguageSetPersisted: true }
  }
  const helpers = { waitFor, clickExactText }
  const bundled = await runBundledTrustedRaycastInstalledSmoke(launcher, userData, helpers, { ...options, clickSelector })
  const canIUse = await runCanIUseInstalledSmoke(launcher, userData, helpers, { ...options, clickSelector, firstUseOnly: true })
  assert.deepEqual(bundled.cold.identities, identities)
  assert.equal(canIUse.childSha256, identities['can-i-use'].childSha256)
  return { bundled, canIUse, observed, translateLanguageSetAdded: true, kaomojiSearchAndCopyDenial: true, canIUseBrowserDenial: true }
}
