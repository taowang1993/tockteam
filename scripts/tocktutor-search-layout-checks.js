// Run with playwright-cli run-code on an owned extended_display Desktop endpoint.
// Prepare an isolated vault with the gallery comparison.md and open it in TockTutor.
async page => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const dialog = page.getByRole('dialog', { name: 'Search Notes', exact: true });
    if (!await dialog.isVisible()) await page.getByRole('button', { name: 'Search Notes', exact: true }).click();
    await page.getByRole('combobox', { name: 'Search Notes Query', exact: true }).fill('Markdown');
    await dialog.getByRole('option', { name: 'Open comparison.md', exact: true }).hover();
    await dialog.getByRole('region', { name: 'Note Preview', exact: true }).getByText('Match at line', { exact: false }).waitFor();
    await page.mouse.move(20, 20);
    const state = await dialog.evaluate(el => {
      const results = el.querySelector('section[aria-label="Search Results"]');
      const preview = el.querySelector('aside[aria-label="Note Preview"]');
      const border = element => {
        const style = getComputedStyle(element);
        return [style.borderTopWidth, style.borderRightWidth, style.borderBottomWidth, style.borderLeftWidth];
      };
      const regions = {
        modeHeader: el.querySelector('header'), quickAnswer: el.querySelector('section[aria-label="Quick Answer"]'),
        results, resultsColumn: results.firstElementChild, preview, previewHeader: preview.firstElementChild.firstElementChild,
        matchedLines: el.querySelector('[aria-label="Matched Lines"]'),
      };
      return {
        geometry: [innerWidth, innerHeight, devicePixelRatio], route: location.pathname,
        rootColorScheme: document.documentElement.style.colorScheme,
        rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null,
        borders: Object.fromEntries(Object.entries(regions).map(([name, element]) => [name, element ? border(element) : null])),
        footer: border(el.querySelector('footer')), previewCard: border(preview.firstElementChild),
        dialogBounds: el.getBoundingClientRect().toJSON(), footerBounds: el.querySelector('footer').getBoundingClientRect().toJSON(),
      };
    });
    for (const [name, border] of Object.entries(state.borders)) {
      if (border?.some(value => value !== '0px')) throw Error(`${name} still has an internal divider: ${border.join(', ')}`);
    }
    if (state.footer.join() !== '1px,0px,0px,0px') throw Error('The footer must retain the only structural divider');
    if (state.previewCard.some(value => value !== '1px')) throw Error('The preview card outline must remain');
    if (state.geometry.join() !== '1512,949,2' || state.rootColorScheme !== 'dark' || state.rootSkin !== null || state.bodySkin !== null) throw Error('Incorrect capture geometry or appearance');
    if (state.footerBounds.bottom > state.dialogBounds.bottom || errors.length) throw Error(JSON.stringify({ state, errors }));
    return { ...state, errors, assertionPassed: true };
  } finally { await cdp.detach(); }
}
