import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isTrustedRaycastKaomojiSvg } from '../src/trusted-raycast-contract.ts'
import { trustedRaycastDataPaths } from '../src/trusted-raycast-paths.ts'
import type { BundledVisualContext } from './launcher-bundled-visual-types.ts'

if (import.meta.main) {
  console.error('Use runInstalledBundledVisual in scripts/launcher-installed-smoke.mjs with a verified Mac installation and the kaomoji scene.')
  process.exitCode = 1
}

export const screenshots = [
  'list-dark.png',
  'action-panel-dark.png',
  'search-outside-initial-dark.png',
  'empty-dark.png',
  'preferences-list-paste-dark.png',
  'grid-dark.png',
  'grid-light.png',
  'preferences-grid-copy-light.png',
  'list-light.png',
] as const

async function readOptional(path: string): Promise<string | null> {
  try { return await readFile(path, 'utf8') }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null; throw error }
}

export async function runKaomojiVisual({ launcher, workbench, userData, capture, checkpoint }: BundledVisualContext) {
  const paths = trustedRaycastDataPaths(userData, 'kaomoji-search')
  const googlePaths = trustedRaycastDataPaths(userData, 'google-translate')
  const googleBefore = await Promise.all([googlePaths.preferencesFile, googlePaths.stateFile, googlePaths.trustFile].map(readOptional))
  const openCommand = async () => {
    const input = launcher.locator('#launcher-search')
    await input.fill('Kaomoji Search')
    await launcher.locator('[data-result-id="trusted-raycast:kaomoji-search:index"]').waitFor()
    const trust = await launcher.evaluate(() => (window as any).tockteamLauncher.getTrustedRaycastTrust('kaomoji-search'))
    assert.equal(trust.installed && trust.enabled && trust.digestApproved, true, 'Bundled Kaomoji Search was not admitted')
    await input.press('Enter')
    const section = launcher.locator('section[aria-label="Kaomoji Search"]')
    await section.waitFor()
    return section
  }
  const section = await openCommand()
  const searchbox = launcher.getByRole('searchbox', { name: 'Search Kaomoji', exact: true })
  const rows = section.locator('li.launcher-command-row')
  const actions = section.locator('button.launcher-command-menu-item')
  await launcher.waitForFunction(() => document.querySelectorAll('section[aria-label="Kaomoji Search"] li.launcher-command-row').length === 64)
  assert.equal(await rows.count(), 64)
  assert.equal(await actions.count(), 256)
  assert.equal(await launcher.getByRole('list', { name: 'Kaomoji Results', exact: true }).count(), 1)
  const disclosure = 'Showing 64 results. Search all 1,822 kaomoji.'
  assert.equal(await launcher.getByText(disclosure, { exact: true }).count(), 1)
  await capture('list-dark.png', 'Kaomoji Search')
  await checkpoint('kaomoji-list-ready')

  const expected = ['Paste in Active App', 'Copy to Clipboard', 'Pin to Favorites', 'Open Extension Preferences']
  await searchbox.press('Meta+k')
  const menu = section.locator('details[open] .launcher-command-menu')
  await menu.waitFor()
  const first = menu.getByRole('button', { name: expected[0], exact: true })
  const second = menu.getByRole('button', { name: expected[1], exact: true })
  assert.equal(await first.evaluate(node => node === document.activeElement), true)
  await launcher.keyboard.press('ArrowDown')
  assert.equal(await second.evaluate(node => node === document.activeElement), true)
  await launcher.keyboard.press('Escape')
  assert.equal(await launcher.evaluate(() => document.activeElement?.classList.contains('launcher-command-row')), true)
  await searchbox.focus()
  await searchbox.press('Meta+k')
  await menu.waitFor()
  await searchbox.click()
  assert.equal(await section.locator('details[open]').count(), 0)
  assert.equal(await searchbox.evaluate(node => node === document.activeElement), true)
  await searchbox.press('Meta+k')
  await menu.waitFor()
  assert.ok(await first.evaluate(button => {
    const style = getComputedStyle(button)
    return document.activeElement === button && style.outlineStyle === 'solid' && parseFloat(style.outlineWidth) >= 2
  }), 'Command–K after clicking search must visibly highlight the focused action')
  const buttons = menu.locator('button')
  assert.equal(await buttons.count(), 4)
  const counts: number[] = []
  const indexes: number[] = []
  for (const name of expected) {
    const named = menu.getByRole('button', { name, exact: true })
    counts.push(await named.count())
    let index = -1
    for (let candidate = 0; candidate < Math.min(await buttons.count(), 8); candidate += 1) {
      if (await named.and(buttons.nth(candidate)).count() === 1) index = candidate
    }
    indexes.push(index)
  }
  assert.deepEqual(counts, [1, 1, 1, 1])
  assert.deepEqual(indexes, [0, 1, 2, 3])
  await capture('action-panel-dark.png', 'Kaomoji Search')
  await checkpoint('kaomoji-action-panel')

  await launcher.keyboard.press('Escape')
  await launcher.keyboard.press('Enter')
  await section.getByRole('alert').filter({ hasText: 'Paste is disabled in the bounded visual proof' }).waitFor()
  assert.equal(await readOptional(paths.stateFile), null, 'denied Paste mutated Kaomoji state')
  await searchbox.fill('Upside Down Lenny')
  const known = rows.filter({ hasText: '( ͜。 ͡ʖ ͜。)' })
  await known.waitFor()
  await capture('search-outside-initial-dark.png', 'Upside Down Lenny')
  await searchbox.fill('no-result-kaomoji-proof')
  await launcher.getByText('No Results', { exact: true }).waitFor()
  await capture('empty-dark.png', 'No Results')

  await searchbox.fill('')
  await launcher.waitForFunction(() => document.querySelectorAll('section[aria-label="Kaomoji Search"] li.launcher-command-row').length === 64)
  await searchbox.press('Meta+k')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('Enter')
  const form = section.locator('form')
  await form.waitFor()
  const controls = form.locator('select')
  assert.deepEqual(await controls.evaluateAll(nodes => nodes.map(node => ({
    label: node.getAttribute('aria-label'),
    options: [...(node as HTMLSelectElement).options].map(option => ({ title: option.textContent, value: option.value })),
    value: (node as HTMLSelectElement).value,
  }))), [
    { label: 'Display Mode', options: [{ title: 'List', value: 'list' }, { title: 'Grid', value: 'grid' }], value: 'list' },
    { label: 'Primary Action', options: [{ title: 'Copy to Clipboard', value: 'copy-to-clipboard' }, { title: 'Paste to Active App', value: 'paste-to-active-app' }], value: 'paste-to-active-app' },
  ])
  assert.equal(await launcher.evaluate(() => document.activeElement?.getAttribute('aria-label')), 'Display Mode')
  await capture('preferences-list-paste-dark.png', 'Display Mode')
  const back = section.locator('button.launcher-command-footer-action.mx-4')
  const before = { backVisible: await back.isVisible(), formVisible: await form.isVisible(), searchVisible: await searchbox.isVisible() }
  await launcher.keyboard.press('Escape')
  await searchbox.waitFor()
  assert.deepEqual({ backVisible: await back.isVisible(), formVisible: await form.isVisible(), searchFocused: await searchbox.evaluate(node => node === document.activeElement), searchVisible: await searchbox.isVisible() }, { backVisible: false, formVisible: false, searchFocused: true, searchVisible: true })
  assert.deepEqual(before, { backVisible: false, formVisible: true, searchVisible: false })

  await searchbox.press('Meta+k')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('Enter')
  await launcher.getByLabel('Display Mode').selectOption('grid')
  await launcher.getByLabel('Primary Action').selectOption('copy-to-clipboard')
  await launcher.getByRole('button', { name: 'Save Preferences', exact: true }).click()
  await launcher.waitForFunction(() => document.querySelectorAll('section[aria-label="Kaomoji Search"] li.launcher-command-row img[src^="data:image/svg+xml;base64,"]').length > 0)
  const gridSources = await rows.locator('img').evaluateAll(images => images.map(image => image.getAttribute('src')))
  assert.ok((await rows.count()) <= 64)
  assert.ok((await actions.count()) <= 256)
  assert.equal(gridSources.length, await rows.count())
  for (const source of gridSources) {
    assert.ok(source?.startsWith('data:image/svg+xml;base64,'))
    assert.ok(source)
    assert.equal(isTrustedRaycastKaomojiSvg(source, '#fff'), true, 'non-canonical Kaomoji SVG reached the renderer')
  }
  assert.equal(await section.locator('footer').getByRole('button', { name: 'Copy to Clipboard' }).count(), 1)
  await capture('grid-dark.png', 'Kaomoji Search')
  await launcher.locator('li.launcher-command-row').first().focus()
  await launcher.keyboard.press('Enter')
  await section.getByRole('alert').filter({ hasText: 'Clipboard Copy is disabled in the bounded visual proof' }).waitFor()
  assert.equal(await readOptional(paths.stateFile), null, 'denied Copy mutated Kaomoji state')

  await workbench.evaluate(() => (window as any).dshDesktop.syncLauncherTheme({ mode: 'light', skinId: null }))
  await launcher.waitForFunction(() => document.documentElement.style.colorScheme === 'light')
  const lightSources = await rows.locator('img').evaluateAll(images => images.map(image => image.getAttribute('src')))
  assert.equal(lightSources.length, gridSources.length)
  assert.equal(lightSources.length, await rows.count())
  for (const source of lightSources) {
    assert.ok(source?.startsWith('data:image/svg+xml;base64,'))
    assert.ok(source)
    assert.equal(isTrustedRaycastKaomojiSvg(source, '#000'), true, 'non-canonical light Kaomoji SVG reached the renderer')
  }
  await capture('grid-light.png', 'Kaomoji Search')
  await searchbox.focus()
  await searchbox.press('Meta+k')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('ArrowDown')
  await launcher.keyboard.press('Enter')
  assert.deepEqual([await launcher.getByLabel('Display Mode').inputValue(), await launcher.getByLabel('Primary Action').inputValue()], ['grid', 'copy-to-clipboard'])
  await capture('preferences-grid-copy-light.png', 'Display Mode')
  await launcher.getByLabel('Display Mode').selectOption('list')
  await launcher.getByLabel('Primary Action').selectOption('paste-to-active-app')
  await launcher.getByRole('button', { name: 'Save Preferences', exact: true }).click()
  await launcher.waitForFunction(() => document.querySelectorAll('section[aria-label="Kaomoji Search"] li.launcher-command-row').length === 64)
  await capture('list-light.png', 'Kaomoji Search')
  assert.equal(await readOptional(paths.stateFile), null)
  assert.deepEqual(await Promise.all([googlePaths.preferencesFile, googlePaths.stateFile, googlePaths.trustFile].map(readOptional)), googleBefore)
  await checkpoint('kaomoji-interactions-complete')

  return { actionOrder: expected, copyAndPasteDeniedWithoutStateMutation: true, rows: 64, truncation: disclosure, verified: true }
}
