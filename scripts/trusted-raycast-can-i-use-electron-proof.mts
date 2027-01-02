import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { trustedRaycastDataPaths } from '../src/trusted-raycast-paths.ts'
import type { BundledVisualContext } from './launcher-bundled-visual-types.ts'

if (import.meta.main) {
  console.error('Use runInstalledBundledVisual in scripts/launcher-installed-smoke.mjs with a verified Mac installation and the can-i-use scene.')
  process.exitCode = 1
}

export const screenshots = ['setup-dark.png', 'detail-dark.png', 'detail-light.png', 'empty-light.png'] as const

async function readOptional(path: string): Promise<string | null> {
  try { return await readFile(path, 'utf8') }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
}

export async function runCanIUseVisual({ launcher, workbench, userData, capture, checkpoint }: BundledVisualContext) {
  const canIUsePaths = trustedRaycastDataPaths(userData, 'can-i-use')
  const legacyPaths = (['google-translate', 'kaomoji-search'] as const).flatMap(id => {
    const paths = trustedRaycastDataPaths(userData, id)
    return [paths.preferencesFile, paths.stateFile, paths.trustFile]
  })
  const legacyBefore = await Promise.all(legacyPaths.map(readOptional))
  const searchLauncher = launcher.locator('#launcher-search')
  await searchLauncher.fill('Can I Use')
  await launcher.locator('[data-result-id="trusted-raycast:can-i-use:index"]').waitFor()
  const trust = await launcher.evaluate(() => (window as any).tockteamLauncher.getTrustedRaycastTrust('can-i-use'))
  assert.equal(trust.installed && trust.enabled && trust.digestApproved, true, 'Bundled Can I Use was not admitted')
  await searchLauncher.press('Enter')
  const section = launcher.locator('section[aria-label="Can I Use"]')
  await section.waitFor()
  const browserTargets = launcher.getByRole('textbox', { name: 'Browser Targets', exact: true })
  await browserTargets.waitFor()
  await capture('setup-dark.png', 'Browser Targets')
  await checkpoint('can-i-use-preferences-ready')

  await browserTargets.fill('defaults')
  await launcher.keyboard.press('Meta+Enter')
  await launcher.getByRole('alert').filter({ hasText: 'Use supported exact browser targets' }).waitFor()
  await browserTargets.fill('chrome 100')
  await launcher.keyboard.press('Meta+Enter')
  await launcher.getByRole('status').filter({ hasText: 'Showing 64 of 581 matches.' }).waitFor()
  const search = launcher.getByRole('searchbox', { name: 'Search Web Features', exact: true })
  await search.fill('textcontent')
  await launcher.getByRole('status').filter({ hasText: 'Showing 1 of 1 matches.' }).waitFor()
  await search.press('Enter')
  await launcher.getByRole('status').filter({ hasText: 'Showing 14 of 14 browsers.' }).waitFor()
  assert.equal(await launcher.getByRole('img', { name: 'Supported', exact: true }).first().evaluate(element => getComputedStyle(element).color), 'rgb(74, 222, 128)')
  await capture('detail-dark.png', 'Showing 14 of 14 browsers.')
  await checkpoint('can-i-use-details-dark')

  await launcher.getByRole('button', { name: 'Open in Browser', exact: true }).click()
  await launcher.getByRole('alert').filter({ hasText: 'Browser opening is disabled' }).waitFor()
  await launcher.keyboard.press('Escape')
  await launcher.getByRole('status').filter({ hasText: 'Showing 1 of 1 matches.' }).waitFor()
  await workbench.evaluate(() => (window as any).dshDesktop.syncLauncherTheme({ mode: 'light', skinId: null }))
  await launcher.waitForFunction(() => document.documentElement.style.colorScheme === 'light')
  assert.equal(await search.inputValue(), 'textcontent', 'theme lost search')
  await launcher.waitForFunction(() => {
    const input = document.querySelector('#trusted-raycast-search')
    return input instanceof HTMLInputElement && !input.disabled
  })
  await search.press('Enter')
  await launcher.getByRole('status').filter({ hasText: 'Showing 14 of 14 browsers.' }).waitFor()
  assert.equal(await launcher.getByRole('img', { name: 'Supported', exact: true }).first().evaluate(element => getComputedStyle(element).color), 'rgb(21, 128, 61)')
  await capture('detail-light.png', 'Showing 14 of 14 browsers.')
  await checkpoint('can-i-use-details-light')

  await launcher.getByRole('button', { name: 'Preferences', exact: true }).click()
  await launcher.getByRole('button', { name: 'Brief Mode', exact: true }).click()
  await launcher.getByRole('option', { name: 'Yes', exact: true }).click()
  await launcher.keyboard.press('Meta+Enter')
  await launcher.getByRole('status').filter({ hasText: 'Showing 64 of 581 matches.' }).waitFor()
  await search.fill('no-such-feature-for-proof')
  await launcher.getByRole('status').filter({ hasText: 'Showing 0 of 0 matches.' }).waitFor()
  await capture('empty-light.png', 'Showing 0 of 0 matches.')
  await checkpoint('can-i-use-empty-light')
  await launcher.keyboard.press('Escape')

  for (const [query, id, label] of [
    ['Translate', 'google-translate:translate', 'Google Translate'],
    ['Kaomoji Search', 'kaomoji-search:index', 'Kaomoji Search'],
  ] as const) {
    await searchLauncher.fill(query)
    await launcher.locator(`[data-result-id="trusted-raycast:${id}"]`).waitFor()
    await searchLauncher.press('Enter')
    await launcher.locator(`section[aria-label="${label}"]`).waitFor()
    assert.equal(await launcher.locator('section[data-view="extension-first-use"]').count(), 0, `${label} unexpectedly requested approval`)
    await launcher.keyboard.press('Escape')
  }
  const preferences = JSON.parse(await readFile(canIUsePaths.preferencesFile, 'utf8'))
  assert.equal(preferences.briefMode, true)
  assert.deepEqual(await Promise.all(legacyPaths.map(readOptional)), legacyBefore)
  await checkpoint('can-i-use-interactions-complete')
  return { browserEffectDenied: true, briefModePersisted: true, detailRows: 14, legacyStateUnchanged: true, verified: true }
}
