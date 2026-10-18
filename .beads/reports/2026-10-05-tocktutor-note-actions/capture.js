// Attach only to the owned extended_display Electron endpoint. Never launch an app here.
async page => {
  const errors = [], failedRequests = [], warnings = [], appearances = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); if (message.type() === 'warning') warnings.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure() }));
  const cdp = await page.context().newCDPSession(page);
  const actions = page.getByRole('button', { name: 'More Note Actions', exact: true });
  const menu = page.getByRole('menu', { name: 'More Note Actions', exact: true });
  const sample = async () => page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const trigger = document.querySelector('button[aria-label="More Note Actions"]');
    const menu = [...document.querySelectorAll('[role="menu"]')].find(el => el.getClientRects().length && el.querySelector('[role="menuitemcheckbox"]'));
    const items = [...menu.querySelectorAll('[role="menuitem"],[role="menuitemcheckbox"]')];
    const trash = items.find(el => el.textContent === 'Move File to Trash');
    const background = getComputedStyle(menu).backgroundColor, trashColor = getComputedStyle(trash).color;
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const rgb = color => { context.clearRect(0, 0, 1, 1); context.fillStyle = background; context.fillRect(0, 0, 1, 1); context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data]; };
    const luminance = color => rgb(color).slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0);
    const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + .05) / (Math.min(luminance(a), luminance(b)) + .05);
    const probe = document.createElement('span'); probe.style.color = 'var(--dsw-alias-state-error-primary)'; menu.append(probe);
    const previousTrashColor = getComputedStyle(probe).color; probe.remove();
    const bound = el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; };
    const checked = items.filter(el => el.getAttribute('aria-checked') === 'true').map(el => { const icon = el.querySelector('svg.lucide-check'); return { label: el.textContent, iconVisible: !!icon && !!icon.getClientRects().length, contrast: icon ? contrast(getComputedStyle(icon).color, background) : null }; });
    return {
      geometry: [innerWidth, innerHeight, devicePixelRatio], theme: document.documentElement.style.colorScheme,
      rootSkin: document.documentElement.dataset.tockteamSkin ?? null, skin: document.body.dataset.tockteamSkin ?? null, systemDark: matchMedia('(prefers-color-scheme: dark)').matches,
      triggerExpanded: trigger.getAttribute('aria-expanded'), triggerBackground: getComputedStyle(trigger).backgroundColor, menuBackground: background,
      triggerContrast: contrast(getComputedStyle(trigger.querySelector('svg')).color, background),
      minimumTextContrast: Math.min(...items.filter(el => !el.hasAttribute('data-disabled')).map(el => contrast(getComputedStyle(el).color, background))),
      trashColor, trashIconColor: getComputedStyle(trash.querySelector('svg')).color, trashRgb: rgb(trashColor), previousTrashColor, previousTrashRgb: rgb(previousTrashColor),
      trashContrast: contrast(trashColor, background), trashIconContrast: contrast(getComputedStyle(trash.querySelector('svg')).color, background), previousTrashContrast: contrast(previousTrashColor, background), brighterThanPrevious: luminance(trashColor) > luminance(previousTrashColor),
      triggerBounds: bound(trigger), menuBounds: bound(menu), checked,
      icons: Object.fromEntries(items.map(el => [el.getAttribute('aria-label') ?? el.textContent, el.querySelector(':scope > svg')?.getAttribute('class') ?? null])),
      menus: items.map(el => el.textContent), fontsReady: document.fonts.status === 'loaded', reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    };
  });
  try {
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const skip = page.getByRole('button', { name: 'Skip Onboarding', exact: true });
    await skip.or(page.getByRole('button', { name: 'TockTutor', exact: true })).first().waitFor();
    if (await skip.isVisible()) await skip.click();
    if (!new URL(page.url()).pathname.startsWith('/tocktutor')) await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
    await page.getByRole('button', { name: 'comparison.md', exact: true }).click();
    await page.locator('.ProseMirror').waitFor({ state: 'visible' });
    const closedBackground = await actions.evaluate(el => getComputedStyle(el).backgroundColor);
    await actions.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
    const focus = await actions.evaluate(el => { const s = getComputedStyle(el); return { focusVisible: el.matches(':focus-visible'), outline: s.outline, outlineWidth: s.outlineWidth, outlineStyle: s.outlineStyle, boxShadow: s.boxShadow }; });
    await actions.press('Enter'); await menu.waitFor();
    const canonicalInitial = await sample();
    const expectedIcons = {
      'Backlinks in Document': 'lucide-link', 'Reading View': 'lucide-book-open', 'Source Mode': 'lucide-code-xml',
      'Split Right': 'lucide-square-split-horizontal', 'Split Down': 'lucide-square-split-vertical', 'Open in New Window': 'lucide-picture-in-picture2',
      'Rename Note': 'lucide-pen-line', 'Move Note': 'lucide-folder-tree', 'Bookmark Note…': 'lucide-bookmark', 'Add Property': 'lucide-circle-plus',
      'Find…': 'lucide-file-search', 'Replace…': 'lucide-replace', 'Copy Path': 'lucide-clipboard', 'Open Linked View': 'lucide-link',
      'Reveal in Finder': 'lucide-external-link', 'Reveal File in Navigation': 'lucide-folder-open',
    };
    for (const [label, icon] of Object.entries(expectedIcons)) if (!canonicalInitial.icons[label]?.split(' ').includes(icon)) throw Error('Wrong icon ' + label + ': ' + canonicalInitial.icons[label]);
    if (!await page.getByRole('button', { name: 'Switch to Reading View', exact: true }).locator('svg.lucide-book-open').count()) throw Error('Wrong Reading toolbar icon');
    await page.keyboard.press('Escape'); await menu.waitFor({ state: 'hidden' });
    const escapeFocusRestored = await actions.evaluate(el => document.activeElement === el && el.getAttribute('aria-expanded') === 'false');
    await actions.click(); await menu.waitFor();
    await page.locator('.tocktutor-editor-header h2').click(); await menu.waitFor({ state: 'hidden' });
    const outsideDismissed = await actions.getAttribute('aria-expanded') === 'false';
    if (!escapeFocusRestored || !outsideDismissed || !focus.focusVisible || ((parseFloat(focus.outlineWidth) === 0 || focus.outlineStyle === 'none') && focus.boxShadow === 'none')) throw Error(JSON.stringify({ focus, escapeFocusRestored, outsideDismissed }));
    await actions.click(); await menu.waitFor();
    const copy = menu.getByRole('menuitem', { name: 'Copy Path', exact: true });
    await copy.focus(); await page.keyboard.press('ArrowRight');
    await page.getByRole('menuitem', { name: 'Copy Relative Path', exact: true }).waitFor();
    for (const label of ['Copy Relative Path', 'Copy Absolute Path']) if (!await page.getByRole('menuitem', { name: label, exact: true }).locator('svg.lucide-clipboard').count()) throw Error('Wrong Clipboard child icon: ' + label);
    await page.keyboard.press('Escape'); if (await menu.isVisible()) await page.keyboard.press('Escape');
    await actions.click(); await menu.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true }).click();
    await page.locator('.cm-content').waitFor(); await actions.click();
    const selected = await sample();
    if (!selected.checked.some(row => row.label === 'Source Mode' && row.iconVisible && row.contrast >= 3)) throw Error('Selected Source Mode contrast: ' + JSON.stringify(selected.checked));
    await menu.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true }).click(); await page.locator('.ProseMirror').waitFor();
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 700, deviceScaleFactor: 2, mobile: false });
    await actions.click(); const narrow = await sample();
    if (narrow.menuBounds.x < 0 || narrow.menuBounds.right > 800 || narrow.menuBounds.y < 48 || narrow.menuBounds.bottom > 700) throw Error('Narrow menu overflow: ' + JSON.stringify(narrow.menuBounds));
    await page.keyboard.press('Escape');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
    for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
      await settings.getByRole('radio', { name, exact: true }).click();
      await settings.getByRole('button', { name: theme, exact: true }).click();
      const skin = name === 'Default' ? null : 'tockteam-skin-' + name.toLowerCase();
      await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme });
      await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' });
      await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
      await page.locator('.ProseMirror').waitFor(); await actions.click();
      const state = await sample();
      if (state.triggerBackground !== state.menuBackground || state.triggerExpanded !== 'true' || state.trashContrast < 4.5 || state.minimumTextContrast < 4.5 || state.triggerContrast < 3 || state.trashIconContrast < 3 || state.geometry.join() !== '1512,949,2' || state.theme !== theme.toLowerCase() || state.skin !== skin || !state.reducedMotion || (theme === 'Dark' && !state.brighterThanPrevious)) throw Error('Appearance ' + name + ' ' + theme + ': ' + JSON.stringify(state));
      appearances.push({ name, systemTheme: theme === 'Dark' ? 'light' : 'dark', ...state });
      await actions.hover(); const hoverBackground = await actions.evaluate(el => getComputedStyle(el).backgroundColor);
      if (hoverBackground !== state.menuBackground) throw Error('Open More hover mismatch: ' + name + ' ' + theme);
      await page.keyboard.press('Escape');
    }
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
    await settings.getByRole('radio', { name: 'Default', exact: true }).click(); await settings.getByRole('button', { name: 'Dark', exact: true }).click();
    await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.locator('.ProseMirror').waitFor();
    await page.evaluate(() => { const editor = document.querySelector('.ProseMirror'); let scroller = editor; while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement; if (!scroller) throw Error('Missing note scroll owner'); scroller.scrollTop = 0; });
    await actions.click(); await menu.waitFor(); await page.mouse.move(20, 20);
    const state = { ...await sample(), ...await page.evaluate(() => {
      const editor = document.querySelector('.ProseMirror');
      const paragraph = [...editor.querySelectorAll('p')].find(p => p.textContent.startsWith('Use '));
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT); let renderedParagraph = '', node;
      while ((node = walker.nextNode())) if (node.parentElement.getClientRects().length) renderedParagraph += node.textContent;
      return { route: location.pathname, path: 'comparison.md', documentMode: 'live-preview', rootColorScheme: document.documentElement.style.colorScheme,
        bodySkin: document.body.dataset.tockteamSkin ?? null, sourceVisible: !!document.querySelector('.cm-content'), renderedParagraph,
        status: document.querySelector('[role="status"]')?.innerText ?? null, visibleHeadings: [...document.querySelectorAll('h2,h3')].filter(el => { const r = el.getBoundingClientRect(); return r.top >= 40 && r.bottom <= innerHeight; }).map(el => el.textContent),
      };
    }) };
    if (state.route !== '/tocktutor/comparison.md' || state.geometry.join() !== '1512,949,2' || state.rootColorScheme !== 'dark' || state.rootSkin !== null || state.bodySkin !== null || state.sourceVisible || state.menus.length !== 19 || !state.fontsReady || state.renderedParagraph !== 'Use bold, italic, bold italic, strikethrough, highlighting, and inline code in one paragraph.') throw Error('Canonical state: ' + JSON.stringify(state));
    await page.screenshot({ path: '/tmp/tocktutor-note-actions.0TTDuY/note-actions.png', type: 'png', scale: 'device' });
    if (errors.length || failedRequests.length) throw Error(JSON.stringify({ errors, failedRequests }));
    return { capturedAt: new Date().toISOString(), visibleState: { ...state, assertionPassed: true }, appearances, interactions: { focus, closedBackground, escapeFocusRestored, outsideDismissed, clipboardSubmenuIcons: true, selectedSourceMode: selected.checked, returnedToLivePreview: true, narrowMenuBounds: narrow.menuBounds, narrowGeometry: narrow.geometry }, runtimeErrors: errors, failedRequests, warnings };
  } finally { await cdp.detach(); }
}
