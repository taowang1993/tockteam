// Run with playwright-cli run-code on an owned extended_display Desktop endpoint.
// Uses a disposable vault containing the gallery comparison.md; never launches an app.
async page => {
  const errors = [], failedRequests = [], warnings = [], checks = [];
  const check = (ok, label) => { if (!ok) throw Error(label); checks.push(label); };
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure() }));
  const cdp = await page.context().newCDPSession(page);
  const dialog = page.getByRole('dialog', { name: 'Search Notes', exact: true });
  const query = page.getByRole('combobox', { name: 'Search Notes Query', exact: true });
  const opener = page.getByRole('button', { name: 'Search Notes', exact: true });
  const sample = () => dialog.evaluate(async el => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const results = el.querySelector('section[aria-label="Search Results"]');
    const preview = el.querySelector('aside[aria-label="Note Preview"]');
    const sides = element => {
      const style = getComputedStyle(element);
      return { top: style.borderTopWidth, right: style.borderRightWidth, bottom: style.borderBottomWidth, left: style.borderLeftWidth };
    };
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    const background = getComputedStyle(el).backgroundColor;
    const luminance = color => {
      context.clearRect(0, 0, 1, 1); context.fillStyle = background; context.fillRect(0, 0, 1, 1);
      context.fillStyle = color; context.fillRect(0, 0, 1, 1);
      return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
        .map(value => { value /= 255; return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4; })
        .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
    };
    const contrast = color => (Math.max(luminance(color), luminance(background)) + .05) / (Math.min(luminance(color), luminance(background)) + .05);
    const bounds = element => element.getBoundingClientRect().toJSON();
    const card = preview.firstElementChild;
    return {
      geometry: [innerWidth, innerHeight, devicePixelRatio], route: location.pathname,
      rootColorScheme: document.documentElement.style.colorScheme,
      rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
      bodySkin: document.body.dataset.tockteamSkin ?? null,
      systemDark: matchMedia('(prefers-color-scheme: dark)').matches,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      query: el.querySelector('[role="combobox"]').value,
      mode: el.querySelector('[aria-label="Search Mode"] [data-state="on"]')?.textContent,
      modeHeader: sides(el.querySelector('header')),
      quickAnswer: sides(el.querySelector('section[aria-label="Quick Answer"]')),
      resultsArea: sides(results), resultsColumn: sides(results.firstElementChild),
      previewRegion: sides(preview), previewHeader: card?.querySelector('button[aria-label="Hide Preview"]') ? sides(card.firstElementChild) : null,
      previewCard: sides(card), matchedLines: el.querySelector('[aria-label="Matched Lines"]') ? sides(el.querySelector('[aria-label="Matched Lines"]')) : null,
      footer: sides(el.querySelector('footer')), dialogBounds: bounds(el), resultsBounds: bounds(results), footerBounds: bounds(el.querySelector('footer')),
      resultCount: el.querySelectorAll('[role="option"]').length,
      activeResult: el.querySelector('[role="option"][aria-selected="true"]')?.getAttribute('aria-label'),
      previewPath: card?.querySelector('span')?.textContent ?? null,
      quickAnswerText: el.querySelector('[aria-label="Quick Answer"]').textContent,
      minimumTextContrast: Math.min(...[el.querySelector('header'), el.querySelector('footer'), el.querySelector('[aria-label="Quick Answer"] strong'), el.querySelector('[role="option"] strong')].filter(Boolean).map(element => contrast(getComputedStyle(element).color))),
      fontsReady: document.fonts.status === 'loaded',
    };
  });
  const verify = (state, label) => {
    const noBorder = border => Object.values(border).every(value => parseFloat(value) === 0);
    for (const key of ['modeHeader', 'quickAnswer', 'resultsArea', 'resultsColumn', 'previewRegion', 'previewHeader', 'matchedLines']) {
      if (state[key] !== null) check(noBorder(state[key]), `${label}: ${key} has no internal divider (${JSON.stringify(state[key])})`);
    }
    check(state.footer.top === '1px' && state.footer.right === '0px' && state.footer.bottom === '0px' && state.footer.left === '0px', `${label}: only the footer has a structural divider`);
    check(state.dialogBounds.x >= 0 && state.dialogBounds.y >= 40 && state.dialogBounds.right <= state.geometry[0] && state.dialogBounds.bottom <= state.geometry[1], `${label}: dialog stays inside the viewport`);
    check(state.footerBounds.bottom <= state.dialogBounds.bottom && state.resultsBounds.bottom <= state.footerBounds.top, `${label}: results do not overlap the footer`);
    check(state.minimumTextContrast >= 4.5, `${label}: labels retain readable contrast`);
  };
  try {
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    if (await page.evaluate(() => document.documentElement.style.colorScheme !== 'dark' || document.body.dataset.tockteamSkin !== undefined)) {
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
      await settings.getByRole('radio', { name: 'Default', exact: true }).click();
      await settings.getByRole('button', { name: 'Dark', exact: true }).click();
      await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
    }
    await page.reload();
    const notice = page.getByRole('dialog', { name: 'Internal Testing Notice', exact: true });
    const skip = page.getByRole('button', { name: 'Skip Onboarding', exact: true });
    await skip.or(page.getByRole('button', { name: 'TockTutor', exact: true })).first().waitFor();
    if (await notice.isVisible()) await notice.getByRole('button', { name: 'Continue', exact: true }).click();
    if (await skip.isVisible()) await skip.click();
    if (!new URL(page.url()).pathname.startsWith('/tocktutor')) await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
    await page.getByRole('button', { name: 'comparison.md', exact: true }).click();
    await page.locator('.ProseMirror:visible').waitFor();
    await page.mouse.move(20, 20);
    await opener.click(); await query.fill('Markdown');
    const comparison = dialog.getByRole('option', { name: 'Open comparison.md', exact: true });
    await comparison.waitFor(); await comparison.hover(); await query.focus(); await page.mouse.move(20, 20);
    await dialog.getByRole('region', { name: 'Note Preview', exact: true }).getByText('Match at line', { exact: false }).waitFor();
    const initial = await sample(); verify(initial, 'Default Dark');
    check(initial.geometry.join() === '1512,949,2' && initial.rootColorScheme === 'dark' && initial.rootSkin === null && initial.bodySkin === null, 'canonical geometry, built-in dark, and no skin');
    check(initial.query === 'Markdown' && initial.previewPath === 'comparison.md' && initial.resultCount > 0 && initial.fontsReady, 'canonical query and real note preview are loaded');
    check(Object.values(initial.previewCard).every(value => value === '1px'), 'preview retains its quiet card outline');
    await page.screenshot({ path: '/private/tmp/tocktutor-search-y2sf.noindex-dDxain/search.png', type: 'png', scale: 'device' });
    await query.press('ArrowDown');
    await page.waitForFunction(() => document.querySelector('[role="combobox"][aria-label="Search Notes Query"]')?.getAttribute('aria-activedescendant') !== null);
    check(await query.getAttribute('aria-activedescendant') !== null, 'arrow keys retain active-result navigation');
    await dialog.getByRole('button', { name: 'Hide Preview', exact: true }).click();
    await dialog.getByRole('button', { name: 'Show Preview', exact: true }).click();
    await dialog.getByRole('button', { name: 'Hide Preview', exact: true }).waitFor();
    check(true, 'preview can be hidden and restored');
    await dialog.getByRole('radio', { name: 'Related', exact: true }).click();
    await dialog.getByRole('radio', { name: 'Keyword', exact: true }).click();
    check(true, 'Related and Keyword controls remain available');
    await dialog.getByRole('button', { name: 'Search Options', exact: true }).click();
    const options = page.getByRole('dialog', { name: 'Search Options', exact: true });
    await options.getByRole('checkbox', { name: 'Title Only', exact: true }).waitFor();
    await options.getByRole('textbox', { name: 'Search in Folder', exact: true }).waitFor();
    await page.keyboard.press('Escape'); await options.waitFor({ state: 'hidden' });
    check(await dialog.isVisible(), 'nested Search Options dismissal preserves the search dialog');
    await query.fill('no-match-y2sf-47ad3b');
    await dialog.getByText('No matching notes.', { exact: true }).waitFor();
    const empty = await sample(); verify(empty, 'Empty Results');
    check(empty.resultCount === 0 && empty.quickAnswerText.includes('Quick Answer'), 'empty search keeps its controls and footer');
    await query.press('Escape'); await dialog.waitFor({ state: 'hidden' });
    check(await opener.evaluate(el => document.activeElement === el), 'Escape returns focus to the opener');
    await opener.click(); await query.fill('Markdown'); await comparison.waitFor(); await comparison.hover(); await query.focus();
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 800, height: 800, deviceScaleFactor: 2, mobile: false });
    const narrow = await sample(); verify(narrow, 'Narrow Window');
    await query.press('Escape');
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
    const appearances = [];
    for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
      await page.getByRole('button', { name: 'Settings', exact: true }).click();
      const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
      await settings.getByRole('radio', { name, exact: true }).click();
      await settings.getByRole('button', { name: theme, exact: true }).click();
      const skin = name === 'Default' ? null : 'tockteam-skin-' + name.toLowerCase();
      await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme });
      await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' });
      await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
      await opener.click(); await query.fill('Markdown'); await comparison.waitFor(); await comparison.hover(); await query.focus(); await page.mouse.move(20, 20);
      await dialog.getByRole('region', { name: 'Note Preview', exact: true }).getByText('Match at line', { exact: false }).waitFor();
      const state = await sample(); verify(state, `${name} ${theme}`);
      check(state.rootColorScheme === theme.toLowerCase() && state.bodySkin === skin && state.reducedMotion, `${name} ${theme}: app appearance is independent of the opposite system theme`);
      appearances.push({ name, theme, ...state });
      await query.press('Escape');
    }
    const expectedRequestCancellations = failedRequests.filter(request => request.error?.errorText === 'net::ERR_ABORTED' && new URL(request.url).pathname.startsWith('/api/'));
    const unexpectedFailedRequests = failedRequests.filter(request => !expectedRequestCancellations.includes(request));
    check(errors.length === 0 && unexpectedFailedRequests.length === 0, 'no runtime errors or unexpected failed requests: ' + JSON.stringify({ errors, unexpectedFailedRequests }));
    return { capturedAt: new Date().toISOString(), canonical: initial, empty, narrow, appearances, checks, runtimeErrors: errors, failedRequests, expectedRequestCancellations, unexpectedFailedRequests, warnings, screenshotPath: '/private/tmp/tocktutor-search-y2sf.noindex-dDxain/search.png' };
  } finally { await cdp.detach(); }
}
