// The first run created this empty note; its check incorrectly counted an inert Pinned Summary.
async page => {
  const errors = [], failedRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), failure: request.failure() }));
  await page.locator('.ProseMirror').focus();
  await page.mouse.move(20, 20);
  const visibleState = await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const visible = element => element.getClientRects().length > 0 && getComputedStyle(element).visibility === 'visible' && !element.closest('[inert],[aria-hidden="true"]');
    const header = document.querySelector('header.tocktutor-properties-compact');
    const editor = document.querySelector('.ProseMirror');
    return {
      route: location.pathname, path: 'Untitled.md', documentMode: 'live-preview', geometry: [innerWidth, innerHeight, devicePixelRatio],
      rootColorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null,
      sourceVisible: [...document.querySelectorAll('.cm-content')].some(visible), fontsReady: document.fonts.status === 'loaded',
      title: header.querySelector('input')?.value ?? header.textContent.trim(),
      propertiesVisible: !!header.querySelector('section'), noPropertiesMessage: header.textContent.includes('No properties.'),
      addPropertyVisible: [...header.querySelectorAll('button')].some(button => button.textContent.trim() === 'Add Property'),
      editorVisible: visible(editor), editorFocused: editor.contains(document.activeElement), editorText: editor.textContent,
      visibleHeadings: [...document.querySelectorAll('h1,h2,h3')].filter(visible).map(element => element.textContent),
      menus: [...document.querySelectorAll('[role="menu"],[role="dialog"]')].filter(visible).map(element => element.getAttribute('aria-label')),
      horizontalOverflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  if (visibleState.route !== '/tocktutor/Untitled.md' || visibleState.title !== 'Untitled' || visibleState.geometry.join() !== '1512,949,2' || visibleState.rootColorScheme !== 'dark' || visibleState.rootSkin !== null || visibleState.bodySkin !== null || visibleState.propertiesVisible || visibleState.noPropertiesMessage || visibleState.addPropertyVisible || !visibleState.editorFocused || !visibleState.editorVisible || visibleState.editorText !== '' || visibleState.sourceVisible || visibleState.menus.length || !visibleState.fontsReady || visibleState.horizontalOverflow) throw Error(JSON.stringify(visibleState));
  await page.screenshot({ path: '/tmp/tocktutor-empty-properties.noindex-RG1AVx/new-note.png', type: 'png', scale: 'device' });
  if (errors.length || failedRequests.length) throw Error(JSON.stringify({ errors, failedRequests }));
  return { capturedAt: new Date().toISOString(), visibleState: { ...visibleState, createdThroughDialog: true, assertionPassed: true }, runtimeErrors: errors, failedRequests, firstAttempt: 'The creation and empty-note checks passed; an invisible, inert Pinned Summary caused the global-dialog visibility check to reject capture. Corrected visibility detection, not application state.' };
}
