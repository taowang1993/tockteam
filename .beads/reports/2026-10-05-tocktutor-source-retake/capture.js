// Attach only to the owned extended_display Electron endpoint; no app launch or source edits.
async page => {
  const errors = [], failedRequests = [], warnings = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure() }));
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const skip = page.getByRole('button', { name: 'Skip Onboarding', exact: true });
    if (await skip.isVisible()) await skip.click();
    if (!new URL(page.url()).pathname.startsWith('/tocktutor')) await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
    await page.getByRole('button', { name: 'UIUX Comparison.md', exact: true }).click();
    const actions = page.getByRole('button', { name: 'More Note Actions', exact: true });
    await actions.click();
    const toggle = page.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true });
    if (await toggle.getAttribute('aria-checked') === 'true') await page.keyboard.press('Escape');
    else await toggle.click();
    await page.locator('.cm-content').waitFor({ state: 'visible' });
    await actions.click();
    if (await toggle.getAttribute('aria-checked') !== 'true') throw Error('Source Mode is not selected');
    await page.keyboard.press('Escape');
    await page.mouse.move(20, 20);
    const state = await page.evaluate(async () => {
      await document.fonts.ready;
      const source = document.querySelector('.cm-content');
      const scroller = source.closest('.cm-editor').querySelector('.cm-scroller');
      scroller.scrollTop = 0;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const viewport = scroller.getBoundingClientRect();
      const lines = [...source.querySelectorAll('.cm-line')].map(line => {
        const r = line.getBoundingClientRect();
        return { text: line.textContent, top: r.top, bottom: r.bottom, visible: r.top >= viewport.top && r.bottom <= Math.min(viewport.bottom, innerHeight) };
      });
      const visible = text => lines.some(line => line.visible && line.text === text);
      return {
        route: location.pathname, path: 'UIUX Comparison.md', documentMode: 'source', geometry: [innerWidth, innerHeight, devicePixelRatio],
        rootColorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null,
        sourceVisible: viewport.width > 0 && viewport.height > 0, codeEditorVisible: true,
        rawHeadingVisible: visible('# Markdown Rendering Lab'), rawTagsVisible: visible('tags: [comparison, typography]'),
        rawParagraphVisible: visible('Use **bold**, *italic*, ***bold italic***, ~~strikethrough~~, ==highlighting==, and `inline code` in one paragraph.'),
        visibleLines: lines.filter(line => line.visible), scrollTop: scroller.scrollTop,
        fontFamily: getComputedStyle(source).fontFamily, fontSize: getComputedStyle(source).fontSize,
        menus: [...document.querySelectorAll('[role="menu"]')].filter(menu => menu.getClientRects().length).map(menu => menu.getAttribute('aria-label')),
        status: document.querySelector('[role="status"]')?.innerText ?? null, fontsReady: document.fonts.status === 'loaded',
      };
    });
    if (state.route !== '/tocktutor/UIUX%20Comparison.md' || state.geometry.join() !== '1512,949,2' || state.rootColorScheme !== 'dark' || state.rootSkin !== null || state.bodySkin !== null || !state.sourceVisible || !state.rawHeadingVisible || !state.rawTagsVisible || !state.rawParagraphVisible || state.menus.length || !state.fontsReady) throw Error(JSON.stringify(state));
    await page.screenshot({ path: '/tmp/tocktutor-source-retake.fOcPIq/source.png', type: 'png', scale: 'device' });
    if (errors.length || failedRequests.length) throw Error(JSON.stringify({ errors, failedRequests }));
    return { capturedAt: new Date().toISOString(), ...state, sourceModeChecked: true, assertionPassed: true, runtimeErrors: errors, failedRequests, warnings };
  } finally { await cdp.detach(); }
}
