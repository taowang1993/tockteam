import assert from 'node:assert/strict'

/** App-scoped checks only. The caller owns the fresh extended_display launch and cleanup. */
export async function checkNoteActionColors(page, cdp, budget = () => {}) {
  const actions = page.getByRole('button', { name: 'More Note Actions', exact: true }).filter({ visible: true }).first()
  const menu = page.getByRole('menu', { name: 'More Note Actions', exact: true }).filter({ visible: true })
  const trash = () => menu.getByRole('menuitem', { name: 'Move Note to Trash', exact: true })
  const first = () => menu.getByRole('menuitemcheckbox', { name: 'Backlinks in Document', exact: true })
  const settle = () => page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))) })
  const sample = () => trash().evaluate(row => {
    const menu = row.closest('[role="menu"]'), style = getComputedStyle(row), icon = row.querySelector('svg')
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1
    const context = canvas.getContext('2d', { willReadFrequently: true })
    const rgb = (color, base = getComputedStyle(menu).backgroundColor) => {
      context.clearRect(0, 0, 1, 1); context.fillStyle = base; context.fillRect(0, 0, 1, 1)
      context.fillStyle = color; context.fillRect(0, 0, 1, 1)
      return [...context.getImageData(0, 0, 1, 1).data]
    }
    const fill = rgb(style.backgroundColor), fillCss = `rgb(${fill.slice(0, 3).join(' ')})`
    const luminance = color => color.slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
    const contrast = color => { const a = luminance(color), b = luminance(fill); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }
    const text = rgb(style.color, fillCss), iconColor = rgb(getComputedStyle(icon).color, fillCss)
    const other = [...menu.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].find(item => item.textContent.trim() === 'Reading View')
    const probe = document.createElement('span'); probe.style.color = 'color-mix(in srgb,var(--dsw-alias-state-error-primary),var(--dsw-alias-label-primary) 20%)'; menu.append(probe)
    const semanticRecipe = rgb(getComputedStyle(probe).color, fillCss); probe.remove()
    return { text, icon: iconColor, fill, textContrast: contrast(text), iconContrast: contrast(iconColor), semanticRecipe,
      normalNavigationIcon: rgb(getComputedStyle(other.querySelector('svg')).color), highlighted: row.hasAttribute('data-highlighted'), focused: document.activeElement === row,
      theme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
      skin: document.body.dataset.tockteamSkin ?? null, systemDark: matchMedia('(prefers-color-scheme: dark)').matches,
      geometry: [innerWidth, innerHeight, devicePixelRatio], label: row.textContent.trim(), stroke: icon.getAttribute('stroke'),
      menuCount: menu.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]').length,
      menuLabels: [...menu.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')].map(item => item.textContent.trim()) }
  })
  const verify = state => {
    assert.deepEqual(state.text, state.icon, 'Trash icon and label must share the same color')
    assert.ok(state.textContrast >= 4.5, `Trash text contrast: ${state.textContrast}`)
    assert.ok(state.iconContrast >= 3, `Trash icon contrast: ${state.iconContrast}`)
    assert.deepEqual(state.geometry, [1512, 949, 2])
    assert.equal(state.label, 'Move Note to Trash'); assert.equal(state.stroke, 'currentColor')
    assert.ok(state.menuLabels.includes('Reveal Note in Navigation'))
    assert.ok(state.menuLabels.every(label => !/\bFile\b/u.test(label)), 'Note Actions uses Note consistently')
    assert.notDeepEqual(state.normalNavigationIcon, state.icon, 'Do not recolor ordinary menu icons')
  }
  const appearances = []
  if (await menu.isVisible()) await page.keyboard.press('Escape')
  for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
    budget()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
    await settings.getByRole('radio', { name, exact: true }).click()
    await settings.getByRole('button', { name: theme, exact: true }).click()
    const skin = name === 'Default' ? null : `tockteam-skin-${name.toLowerCase()}`
    await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme })
    await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' })
    await page.getByRole('button', { name: 'TockTutor', exact: true }).click()
    await page.locator('.ProseMirror:visible').first().waitFor()
    await actions.click(); await menu.waitFor(); await first().focus(); await page.mouse.move(20, 20); await settle()
    const normal = await sample(); verify(normal); assert.equal(normal.highlighted, false)
    if (name === 'Default' && theme === 'Dark') assert.deepEqual(normal.text, [251, 70, 76, 255], 'Canonical red matches Obsidian Delete File in sRGB')
    else assert.deepEqual(normal.text, normal.semanticRecipe, 'Other appearances keep their existing DSH-derived colors')
    await trash().hover(); await settle(); const hover = await sample(); verify(hover); assert.equal(hover.highlighted, true)
    await page.mouse.move(20, 20); await first().focus(); await page.keyboard.press('End'); await settle()
    const keyboard = await sample(); verify(keyboard); assert.equal(keyboard.focused, true); assert.equal(keyboard.highlighted, true)
    await page.keyboard.press('Escape'); await menu.waitFor({ state: 'hidden' }); await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'More Note Actions')
    appearances.push({ name, theme: theme.toLowerCase(), normal, hover, keyboard, escapeFocusRestored: true })
  }
  budget()
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
  await settings.getByRole('radio', { name: 'Default', exact: true }).click(); await settings.getByRole('button', { name: 'Dark', exact: true }).click()
  await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  await actions.click(); await menu.waitFor(); await page.locator('.tocktutor-editor-header h2').first().click(); await menu.waitFor({ state: 'hidden' })
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 700, deviceScaleFactor: 2, mobile: false })
  await actions.click(); await menu.waitFor()
  const narrow = await menu.evaluate(el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, bottom: r.bottom } })
  assert.ok(narrow.x >= 0 && narrow.y >= 48 && narrow.right <= 800 && narrow.bottom <= 700, 'Narrow menu stays inside the owned viewport')
  await page.keyboard.press('Escape'); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
  await actions.click(); await menu.waitFor(); await first().focus(); await page.mouse.move(20, 20); await settle()
  const canonical = await sample(); verify(canonical); assert.deepEqual(canonical.text, [251, 70, 76, 255])
  assert.equal(canonical.theme, 'dark'); assert.equal(canonical.rootSkin, null); assert.equal(canonical.skin, null)
  await page.keyboard.press('Escape'); await menu.waitFor({ state: 'hidden' })
  return { appearances, canonical, outsideDismissed: true, narrow, viewportRestored: true, noDestructiveActionInvoked: true }
}
