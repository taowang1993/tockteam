import assert from 'node:assert/strict'
import { pngDimensions } from './capture-tocktutor.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'

function assertSettingsFrame(capture) {
  assert.equal(capture.route, '/settings/tocklauncher/extensions')
  assert.equal(capture.extensionId, 'google-translate')
  assert.ok(capture.visible && capture.saved && capture.advancedExpanded)
  assert.equal(capture.title.trim(), 'Google Translate')
  assert.deepEqual(capture.viewport, [1512, 949, 2])
  assert.deepEqual([capture.colorScheme, capture.skin, capture.bodySkin], ['dark', null, null])
}

export function settingsCapturePixels(capture, screenshot) {
  assertSettingsFrame(capture)
  const pixels = pngDimensions(screenshot)
  assert.deepEqual(pixels, [3024, 1898])
  return pixels
}

export async function checkExtensionSettings(page, route, checkpoint) {
  const check = (value, message) => { if (!value) throw Error(message); };
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  await page.getByRole('button', { name: 'TockLauncher', exact: true }).click();
  check(await page.locator('nav button[aria-expanded]').count() > 0, 'TockLauncher must be a sidebar disclosure');
  await page.locator('[data-testid="tocklauncher-settings"]').waitFor();
  check(await page.getByRole('button', { name: 'Built-In Tools', exact: true }).getAttribute('aria-expanded') === 'false', 'built-in tools start collapsed');
  check(await page.locator('button[data-extension-id="WindowsControlPanel"]').count() === 0, 'Windows-only tools are absent on macOS');
  // The pinned theme supplies space-consuming 8px scrollbars, including on overlay-scrollbar hosts.
  const sidebarGeometry = () => page.evaluate(async () => {
    const nav = document.querySelector('[role="dialog"] > nav');
    await Promise.all(nav.getAnimations({ subtree: true }).map(animation => animation.finished));
    return { overflowing: nav.scrollHeight > nav.clientHeight, layout: [nav, nav.querySelector('button'), document.querySelector('[data-tocklauncher-navigation] button[aria-controls$="-extensions"]'), document.querySelector('[data-testid="tocklauncher-settings"]')].map(node => { const { x, width } = node.getBoundingClientRect(); return { x, width, clientWidth: node.clientWidth }; }) };
  });
  const sidebarLayouts = [];
  for (const mode of ['dark', 'light']) {
    await page.evaluate(mode => window.proof.theme(mode), mode);
    const collapsed = await sidebarGeometry(); check(!collapsed.overflowing, 'collapsed sidebar fits');
    await page.getByRole('button', { name: 'Built-In Tools', exact: true }).click();
    const expanded = await sidebarGeometry(); check(expanded.overflowing, 'expanded built-in tools need a scrollbar');
    check(JSON.stringify(collapsed.layout) === JSON.stringify(expanded.layout), 'Built-In Tools expansion must not shift layout: ' + JSON.stringify({ mode, collapsed, expanded }));
    await page.getByRole('searchbox', { name: 'Search Built-In Tools' }).fill('precision');
    const filtered = await sidebarGeometry(); check(!filtered.overflowing, 'filtered sidebar fits');
    check(JSON.stringify(collapsed.layout) === JSON.stringify(filtered.layout), 'filtering must not shift layout');
    await page.getByRole('searchbox', { name: 'Search Built-In Tools' }).fill('');
    await page.getByRole('button', { name: 'Built-In Tools', exact: true }).click();
    check(JSON.stringify(collapsed) === JSON.stringify(await sidebarGeometry()), 'collapsing must not shift layout');
    sidebarLayouts.push({ mode, collapsed, expanded, filtered });
  }
  await page.evaluate(() => window.proof.theme('dark'));
  await page.getByRole('button', { name: 'Extensions', exact: true }).click();
  await page.getByRole('searchbox', { name: 'Search Extensions' }).waitFor();
  await page.locator('button[data-extension-id="google-translate"]').waitFor();
  const pages = await page.evaluate(() => window.proof.pages.filter(item => item.id !== 'WindowsControlPanel'));
  const sidebar = page.locator('[data-tocklauncher-navigation]');
  check(await sidebar.locator('button[data-extension-id]:visible').count() === 3, 'only three installed extensions are initially visible');
  check(!(await page.evaluate(async () => (await window.dshDesktop.launcher.settings.getExtension('google-translate')).state.enabled)), 'disabled installed extensions remain visible');
  const installedStates = [];
  for (const [fixture, count] of [['missing', 2], ['none', 0], ['error', 2], ['all', 3]]) {
    await page.evaluate(async fixture => { await fetch('/fixture/extensions/' + fixture, { method: 'POST' }); if (fixture !== 'all') window.dispatchEvent(new Event('focus')); }, fixture);
    if (fixture === 'all') { await sidebar.getByRole('button', { name: 'Extensions', exact: true }).click(); await sidebar.getByRole('button', { name: 'Extensions', exact: true }).click(); }
    await page.waitForFunction(count => document.querySelectorAll('[data-tocklauncher-navigation] [id$="-extensions"] button[data-extension-id]').length === count, count);
    if (fixture === 'none') await page.getByText('No installed extensions.', { exact: true }).waitFor();
    if (fixture === 'error') await page.getByText('Extension settings are unavailable.', { exact: true }).waitFor();
    installedStates.push({ fixture, count });
  }
  await page.getByRole('button', { name: 'Built-In Tools', exact: true }).click();
  check(await page.locator('button[data-extension-id]').count() === 26, '23 supported built-ins plus three installed extensions');
  check(await page.locator('[data-testid="tocklauncher-settings"] nav').count() === 0, 'no duplicate in-page navigation');
  const menuMotion = [];
  for (const name of ['TockLauncher', 'Extensions', 'Built-In Tools']) {
    await sidebarGeometry();
    const toggle = sidebar.getByRole('button', { name, exact: true });
    const fullMenuHeight = await toggle.evaluate(button => document.getElementById(button.getAttribute('aria-controls')).getBoundingClientRect().height);
    const sampleMenuMotion = async (expanded, reduced = false) => {
      const sample = await toggle.evaluate(async (button, reduced) => {
        await new Promise(resolve => requestAnimationFrame(resolve));
        const menu = document.getElementById(button.getAttribute('aria-controls')); const arrow = button.lastElementChild;
        const animations = [...menu.getAnimations(), ...arrow.getAnimations()];
        const read = () => ({ height: menu.getBoundingClientRect().height, rotation: getComputedStyle(arrow).rotate, visibility: getComputedStyle(menu).visibility });
        const durations = animations.map(animation => Number(animation.effect.getTiming().duration));
        for (const animation of animations) { animation.pause(); animation.currentTime = Number(animation.effect.getTiming().duration) / 2; }
        const middle = read();
        if (menu.inert) { menu.querySelector('button').focus(); if (menu.contains(document.activeElement)) throw Error('collapsed menu must not receive focus'); }
        for (const animation of animations) animation.finish();
        return { label: button.textContent.trim(), expanded: button.getAttribute('aria-expanded') === 'true', inert: menu.inert, hidden: menu.getAttribute('aria-hidden'), durations, middle, end: read(), reduced };
      }, reduced);
      check(reduced ? sample.durations.length === 0 : sample.durations.length >= 2 && sample.durations.every(ms => ms > 0 && ms <= 240), 'menu and arrow animate promptly in both directions unless motion is reduced: ' + JSON.stringify(sample));
      check(sample.expanded === expanded && sample.inert !== expanded, 'menu state and keyboard access agree: ' + JSON.stringify({ expectedExpanded: expanded, ...sample }));
      if (!reduced) check(sample.middle.height > 0 && sample.middle.height < fullMenuHeight && sample.middle.rotation !== sample.end.rotation, 'menu and arrow have intermediate frames');
      check(expanded ? sample.end.height > 0 && sample.end.visibility === 'visible' : sample.end.height === 0 && sample.end.visibility === 'hidden' && sample.hidden === 'true', 'disclosure settles to the requested state');
      menuMotion.push(sample);
    };
    await toggle.focus(); await page.keyboard.press('Space'); await sampleMenuMotion(false);
    check(await sidebar.getByRole('button', { name: name === 'Built-In Tools' ? 'Calculator' : 'Google Translate', exact: true }).count() === 0, 'closed menu descendants leave the accessibility tree');
    await page.keyboard.press('Space'); await sampleMenuMotion(true);
    // Reverse an in-flight close rather than forcing it to finish first.
    await page.keyboard.press('Space');
    await toggle.evaluate(button => { const menu = document.getElementById(button.getAttribute('aria-controls')); for (const animation of [...menu.getAnimations(), ...button.lastElementChild.getAnimations()]) { animation.pause(); animation.currentTime = Number(animation.effect.getTiming().duration) / 2; } });
    await page.keyboard.press('Space'); await sampleMenuMotion(true);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await toggle.click(); await sampleMenuMotion(false, true);
    await toggle.click(); await sampleMenuMotion(true, true);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  }
  await sidebar.getByRole('button', { name: 'Extensions', exact: true }).click(); await sidebarGeometry();
  check(await page.locator('button[data-extension-id]:visible').count() === 23, 'Extensions collapses independently of Built-In Tools');
  await sidebar.getByRole('button', { name: 'Extensions', exact: true }).click();
  const row = await page.locator('button[data-extension-id="google-translate"]').boundingBox(); check(row.height >= 30 && row.height <= 40, 'compact sidebar rows');
  const open = async id => { const group = pages.find(item => item.id === id).editor === 'compatibility' ? 'extensions' : 'builtins'; const toggle = sidebar.locator('button[aria-controls$="-' + group + '"]'); if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click(); await page.locator('button[data-extension-id="' + id + '"]').click(); await page.locator('[data-extension-heading]').waitFor(); };
  const back = async () => { await page.locator('[data-tocklauncher-navigation]').getByRole('button', { name: 'General', exact: true }).click(); };
  const contentGeometry = () => page.evaluate(() => {
    const settings = document.querySelector('[data-testid="tocklauncher-settings"]');
    let scroll = settings.parentElement;
    while (scroll && getComputedStyle(scroll).overflowY !== 'auto') scroll = scroll.parentElement;
    if (!scroll) throw Error('settings must retain a scroll owner');
    const top = scroll.scrollTop; scroll.scrollTop = scroll.scrollHeight; const canScroll = scroll.scrollTop > 0; scroll.scrollTop = top;
    return { overflowing: scroll.scrollHeight > scroll.clientHeight, canScroll, layout: { headingX: document.querySelector('[data-extension-heading]').getBoundingClientRect().x, boxes: [document.querySelector('[role="dialog"] > nav'), scroll, settings].map(node => { const { x, width } = node.getBoundingClientRect(); return { x, width, clientWidth: node.clientWidth }; }) } };
  });
  const setTranslateAdvanced = async expanded => {
    const details = page.locator('[data-testid="tocklauncher-preferences-google-translate"] details');
    if (await details.evaluate(node => node.open) !== expanded) await details.locator('summary').click();
    check(await details.evaluate(node => node.open) === expanded, 'Google Translate Advanced disclosure state');
  };
  const openLongTranslate = async () => {
    await open('google-translate');
    await page.getByRole('button', { name: 'Save Preferences', exact: true }).waitFor();
    await setTranslateAdvanced(false);
    const compact = await contentGeometry();
    check(!compact.overflowing && !compact.canScroll, 'Google Translate fits with Advanced closed');
    await setTranslateAdvanced(true);
    const expanded = await contentGeometry();
    check(expanded.overflowing && expanded.canScroll, 'Google Translate needs usable vertical scrolling with Advanced open');
    check(JSON.stringify(expanded.layout) === JSON.stringify(compact.layout), 'expanding Advanced must not shift content');
    return expanded;
  };
  const contentLayouts = [];
  for (const mode of ['dark', 'light']) {
    await page.evaluate(mode => window.proof.theme(mode), mode);
    const translate = await openLongTranslate();
    await open('kaomoji-search'); await page.getByRole('combobox', { name: 'Display Mode', exact: true }).waitFor();
    const kaomoji = await contentGeometry(); check(!kaomoji.overflowing && !kaomoji.canScroll, 'Kaomoji Search fits without scrolling');
    check(JSON.stringify(translate.layout) === JSON.stringify(kaomoji.layout), 'switching long/short settings pages must not shift content: ' + JSON.stringify({ mode, translate, kaomoji }));
    const returned = await openLongTranslate();
    check(JSON.stringify(returned) === JSON.stringify(translate), 'returning to Google Translate keeps geometry and scrolling');
    contentLayouts.push({ mode, translate, kaomoji, returned });
  }
  await page.evaluate(() => window.proof.theme('dark'));
  const controlAppearance = [];
  await open('google-translate');
  for (const theme of [
    { id: 'dark', mode: 'dark', skin: null }, { id: 'light', mode: 'light', skin: null },
    ...await page.evaluate(() => window.proof.skins.flatMap(skin => ['dark', 'light'].map(mode => ({ id: skin.id, mode, skin })))),
  ]) {
    await page.evaluate(theme => window.proof.theme(theme.mode, theme.skin), theme);
    const applied = await page.evaluate(() => ({ mode: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null }));
    check(applied.mode === theme.mode && applied.skin === (theme.skin?.id ?? null), 'measuring the requested palette: ' + JSON.stringify({ theme: theme.id, mode: theme.mode, applied }));
    const save = page.getByRole('button', { name: 'Save Preferences', exact: true }); await save.waitFor();
    const colors = await save.evaluate(async node => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); node.getAnimations().forEach(animation => animation.finish());
      const style = getComputedStyle(node);
      const luminance = color => { const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return r * 0.2126 + g * 0.7152 + b * 0.0722; };
      const foreground = luminance(style.color); const background = luminance(style.backgroundColor);
      return { foreground: style.color, background: style.backgroundColor, contrast: (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05) };
    });
    check(colors.contrast >= 4.5, 'Save Preferences text contrast: ' + JSON.stringify({ theme: theme.id, mode: theme.mode, ...colors }));
    const search = page.getByRole('searchbox', { name: 'Search Extensions' });
    const searchStyle = () => search.evaluate(async node => {
      await new Promise(resolve => requestAnimationFrame(resolve)); node.getAnimations().forEach(animation => animation.finish());
      const style = getComputedStyle(node); return { focused: document.activeElement === node, border: style.borderColor, shadow: style.boxShadow, outline: style.outlineStyle };
    });
    await page.getByRole('button', { name: 'Extensions', exact: true }).focus(); const resting = await searchStyle();
    await page.keyboard.press('Tab'); const keyboard = await searchStyle();
    check(keyboard.focused && keyboard.border !== resting.border, 'search keeps a visible keyboard focus cue');
    check(!/[1-9][\d.]*px/.test(keyboard.shadow) && keyboard.outline === 'none', 'search focus has no outer ring: ' + JSON.stringify(keyboard));
    await search.blur(); await search.click(); const pointer = await searchStyle();
    check(pointer.focused && !/[1-9][\d.]*px/.test(pointer.shadow) && pointer.outline === 'none', 'pointer focus has no outer ring');
    await search.blur();
    controlAppearance.push({ theme: theme.id, mode: theme.mode, ...colors, search: { resting, keyboard, pointer } });
  }
  await page.evaluate(() => window.proof.theme('dark')); await back();
  for (const item of pages) { await open(item.id); check(await page.locator('[data-testid="tocklauncher-extension-detail"]').getAttribute('data-extension-id') === item.id, item.id); if (item.editor === 'compatibility') await page.getByRole('button', { name: 'Save Preferences', exact: true }).waitFor(); await back(); }
  await page.getByRole('searchbox', { name: 'Search Built-In Tools' }).fill('no-such-tool');
  await sidebar.getByRole('button', { name: 'Built-In Tools', exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('tockteam-launcher-settings-destination', { detail: 'Calculator' })));
  await page.getByRole('spinbutton', { name: 'Calculator Precision', exact: true }).waitFor();
  check(await page.getByRole('searchbox', { name: 'Search Built-In Tools' }).inputValue() === '', 'built-in deep links reveal the selected tool and clear its search');
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('tockteam-launcher-settings-destination', { detail: 'WindowsControlPanel' })));
  await page.getByText('This extension is unavailable on this platform. Saved settings are preserved.', { exact: true }).waitFor();
  check(await sidebar.locator('button[data-extension-id="WindowsControlPanel"]').count() === 0, 'unsupported legacy deep links do not reintroduce sidebar entries');
  await back();
  await page.getByRole('searchbox', { name: 'Search Built-In Tools' }).fill('precision'); check(await sidebar.locator('[id$="-builtins"] button[data-extension-id]').count() === 1, 'field search');
  await page.getByRole('searchbox', { name: 'Search Built-In Tools' }).press('Tab'); await page.keyboard.press('Enter'); const precision = page.getByRole('spinbutton', { name: 'Calculator Precision', exact: true }); await precision.waitFor(); await precision.fill('4'); await precision.blur();
  await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getSnapshot()).values['extension[Calculator].precision'] === 4);
  await back(); check(await page.locator('[data-tocklauncher-navigation] [aria-current="page"]').innerText() === 'General', 'General is selected in the sidebar');
  await page.getByRole('searchbox', { name: 'Search Built-In Tools' }).fill(''); await open('Calculator'); await precision.fill('13'); await precision.blur();
  await page.getByText('TockLauncher settings could not be saved.', { exact: true }).waitFor(); await back(); await open('Calculator'); check(await precision.inputValue() === '13', 'failed draft survives navigation');
  await page.getByRole('button', { name: 'Models', exact: true }).click(); await page.getByRole('alertdialog').waitFor(); await page.getByRole('button', { name: 'Keep Editing' }).click(); check(await precision.inputValue() === '13', 'leaving TockLauncher protects drafts');
  await page.keyboard.press('Escape'); await page.getByRole('alertdialog').waitFor(); await page.getByRole('button', { name: 'Keep Editing' }).click(); check(await precision.inputValue() === '13', 'cancel discard retains input');
  await precision.fill('6'); await precision.blur(); await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getSnapshot()).values['extension[Calculator].precision'] === 6);
  await page.getByText('Saved.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Models', exact: true }).click(); await page.getByRole('heading', { name: 'Models', exact: true }).waitFor();
  await open('Calculator'); check(await precision.inputValue() === '6', 'sidebar activates launcher from another section');
  await back(); await open('UuidGenerator'); const formats = page.getByRole('textbox', { name: 'UUID Search Result Formats', exact: true }); await formats.fill('{bad'); await formats.blur(); await back(); await open('UuidGenerator'); check(await formats.inputValue() === '{bad', 'invalid JSON survives navigation');
  await formats.fill('[]'); await formats.blur(); await waitForHostFunction(page, async () => JSON.stringify((await window.dshDesktop.launcher.settings.getSnapshot()).values['extension[UuidGenerator].searchResultFormats']) === '[]');
  await back(); await open('google-translate'); await page.getByRole('combobox', { name: 'Primary Language', exact: true }).selectOption('zh-CN');
  await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getExtension('google-translate')).values.lang1 === 'zh-CN');
  await setTranslateAdvanced(true); const proxy = page.getByRole('textbox', { name: 'Proxy Override', exact: true }); await proxy.fill('http://127.0.0.1:58309'); await proxy.blur();
  await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getExtension('google-translate')).values.proxy === 'http://127.0.0.1:58309');
  await page.getByRole('button', { name: 'Use System Proxy', exact: true }).click(); await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getExtension('google-translate')).values.proxy === '');
  await page.locator('[data-testid="tocklauncher-preferences-google-translate"] button[data-variant="default"]:enabled').waitFor();
  await page.evaluate(async () => { const before = await window.dshDesktop.launcher.settings.getExtension('google-translate'); await window.dshDesktop.launcher.settings.updateExtension({ extensionId: before.extensionId, revision: before.revision, patch: { lang2: 'fr' } }); });
  await page.getByRole('switch', { name: 'Enable google-translate', exact: true }).click(); await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getExtension('google-translate')).state.enabled);
  await page.getByRole('combobox', { name: 'Primary Language', exact: true }).selectOption('de'); await page.getByText('Settings changed elsewhere. Refresh, review your edits, and save again.', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Refresh Settings', exact: true }).click(); await page.getByText('Latest settings loaded. Review your edits before saving.', { exact: true }).waitFor();
  check(await page.getByRole('combobox', { name: 'Primary Language', exact: true }).inputValue() === 'de', 'refresh preserves own edit'); check(await page.getByRole('combobox', { name: 'Secondary Language', exact: true }).inputValue() === 'fr', 'refresh merges external edit');
  await page.getByRole('button', { name: 'Save Preferences', exact: true }).click(); await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getExtension('google-translate')).values.lang1 === 'de');
  await page.getByRole('status').filter({ hasText: 'Saved. Changes apply the next time you open this extension.' }).waitFor();
  await setTranslateAdvanced(true);
  await sidebar.getByRole('button', { name: 'Built-In Tools', exact: true }).click(); await sidebarGeometry();
  await page.evaluate(() => { document.querySelector('[data-testid="tocklauncher-settings"]').scrollIntoView({ block: 'start' }); document.querySelector('[role="dialog"] > nav').scrollTop = 0; });
  await page.mouse.move(1450, 20);
  check(await page.locator('[data-extension-heading]').isVisible(), 'dedicated page has its own title');
  await checkpoint()
  await page.evaluate(async () => {
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))
  })
  const measure = () => page.evaluate(() => ({ viewport: [innerWidth, innerHeight, devicePixelRatio], visible: document.visibilityState === 'visible', bodySkin: document.body.dataset.tockteamSkin ?? null, title: document.querySelector('[data-extension-heading]').innerText, layout: [...document.querySelectorAll('html, body, [role="dialog"], [role="dialog"] > nav, [data-testid="tocklauncher-settings"]')].map(node => ({ tag: node.tagName, width: node.clientWidth, scrollWidth: node.scrollWidth })), route: location.pathname, extensionId: document.querySelector('[data-testid="tocklauncher-extension-detail"]').dataset.extensionId, mode: 'Guarded Electron with Pinned DSH Settings Shell', advancedExpanded: document.querySelector('[data-testid="tocklauncher-preferences-google-translate"] details').open, saved: document.body.innerText.includes('Saved. Changes apply'), scrollY, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null }));
  const capture = await measure()
  assert.equal(page.url(), route)
  assertSettingsFrame(capture)
  const screenshot = await page.screenshot({ type: 'png', scale: 'device', animations: 'disabled' })
  settingsCapturePixels(capture, screenshot)
  assert.equal(page.url(), route)
  assert.deepEqual(await measure(), capture)
  await checkpoint()
  await back(); await open('kaomoji-search'); await page.getByRole('combobox', { name: 'Display Mode', exact: true }).selectOption('grid'); await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getExtension('kaomoji-search')).values.displayMode === 'grid');
  await back(); await open('can-i-use'); const targets = page.getByRole('textbox', { name: 'Browser Targets', exact: true }); await targets.fill('defaults'); await targets.blur(); await page.getByRole('alert').filter({ hasText: 'These settings are invalid' }).waitFor(); check(await targets.inputValue() === 'defaults', 'invalid target draft preserved');
  await targets.fill('chrome 100, firefox 100'); await targets.blur(); await waitForHostFunction(page, async () => (await window.dshDesktop.launcher.settings.getExtension('can-i-use')).values.defaultQuery === 'chrome 100,firefox 100');
  await back(); await open('DeeplTranslator'); check(await page.getByRole('textbox', { name: 'DeepL API Key', exact: true }).count() === 0 || await page.locator('#tocklauncher-deepl-key').isDisabled(), 'unavailable secure storage blocks writes');
  await back(); await open('SystemCommands'); check(await page.getByText('This extension has no additional settings.', { exact: true }).isVisible(), 'no-options page');
  await back(); await open('Workflow'); await page.getByRole('button', { name: 'Add Workflow', exact: true }).click(); await back(); await open('Workflow'); check(await page.getByRole('textbox', { name: 'Workflow Name', exact: true }).isVisible(), 'workflow draft still mounted');
  await page.getByRole('searchbox', { name: 'Search Extensions' }).fill('no-such-extension');
  await sidebar.getByRole('button', { name: 'Extensions', exact: true }).click();
  await page.evaluate(() => window.dispatchEvent(new CustomEvent('tockteam-launcher-settings-destination', { detail: 'google-translate' }))); await page.getByRole('combobox', { name: 'Primary Language', exact: true }).waitFor();
  check(await page.getByRole('searchbox', { name: 'Search Extensions' }).inputValue() === '', 'extension deep links reveal the selected extension and clear its search');
  const geometry = await page.evaluate(() => ({ width: innerWidth, height: innerHeight, scale: devicePixelRatio, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null })); check(geometry.width === 1512 && geometry.height === 949 && geometry.scale === 2 && geometry.colorScheme === 'dark' && geometry.skin === null, JSON.stringify(geometry));
  await page.evaluate(() => window.proof.locale.setLocale('zh')); await page.getByRole('combobox', { name: '主要语言', exact: true }).waitFor();
  await page.getByRole('searchbox', { name: '搜索内置工具' }).fill('计算器'); check(await sidebar.locator('[id$="-builtins"] button[data-extension-id]').count() === 1, 'Chinese name search'); await page.getByRole('searchbox', { name: '搜索内置工具' }).fill(''); await open('google-translate');
  await page.evaluate(() => window.proof.locale.setLocale('en'));
  await sidebar.getByRole('button', { name: 'Google Translate', exact: true }).waitFor();
  const skins = await page.evaluate(() => window.proof.skins.map(skin => skin.id));
  for (const id of skins) for (const mode of ['light', 'dark']) { await page.evaluate(({ id, mode }) => { const skin = window.proof.skins.find(skin => skin.id === id); window.proof.theme(mode, skin); }, { id, mode }); check(await page.getByRole('combobox', { name: 'Primary Language', exact: true }).isVisible(), 'skin ' + id + '/' + mode); }
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 480, height: 800, deviceScaleFactor: 2, mobile: false });
  check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'narrow layout has no horizontal overflow');
  await page.evaluate(() => window.proof.theme('light')); check(await page.getByRole('combobox', { name: 'Primary Language', exact: true }).isVisible(), 'light theme');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }); await page.evaluate(() => window.proof.theme('dark'));
  await page.keyboard.press('Escape'); await page.getByRole('alertdialog').waitFor(); await page.getByRole('button', { name: 'Discard and Leave', exact: true }).click(); await page.waitForFunction(() => window.proof.closed === 1);
  await page.reload(); await page.getByRole('button', { name: 'Settings', exact: true }).click(); await page.getByRole('button', { name: 'TockLauncher', exact: true }).click(); await page.getByRole('button', { name: 'Extensions', exact: true }).click(); await open('Calculator'); check(await precision.inputValue() === '6', 'accepted value survives reopen');
  const originalAgent = await page.evaluate(() => ({ userAgent: navigator.userAgent, platform: navigator.platform }));
  const platformVisibility = [];
  for (const [platform, userAgent, expectedBuiltins] of [['Win32', 'Mozilla/5.0 (Windows NT 10.0)', 24], ['Linux x86_64', 'Mozilla/5.0 (X11; Linux x86_64)', 18]]) {
    await cdp.send('Network.setUserAgentOverride', { platform, userAgent });
    await page.reload(); await page.getByRole('button', { name: 'Settings', exact: true }).click(); await page.getByRole('button', { name: 'TockLauncher', exact: true }).click();
    const builtins = await sidebar.locator('[id$="-builtins"] button[data-extension-id]').count();
    check(builtins === expectedBuiltins, 'platform-supported built-ins: ' + platform);
    check(await sidebar.locator('[id$="-extensions"] button[data-extension-id]').count() === 0, 'macOS-only extensions hidden: ' + platform);
    check(await sidebar.locator('button[data-extension-id="WindowsControlPanel"]').count() === (platform === 'Win32' ? 1 : 0), 'Windows Control Panel only on Windows');
    platformVisibility.push({ platform, builtins });
  }
  await cdp.send('Network.setUserAgentOverride', originalAgent); await page.reload();
  return { screenshot, capture, sidebarLayouts, contentLayouts, controlAppearance, menuMotion, installedStates, platformVisibility, pages: pages.map(item => item.id), geometry, skins, ipc: true, isolatedPersistence: true, draftRecovery: true, localization: true, narrowLayout: true };
}
