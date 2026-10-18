async page => {
  const errors = [], failedRequests = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push(request.url()));
  const state = await page.evaluate(async () => {
    await document.fonts.ready;
    const quote = document.querySelector('.ProseMirror blockquote');
    const rect = quote.getBoundingClientRect(), style = getComputedStyle(quote, '::before');
    return { route: location.pathname, geometry: [innerWidth, innerHeight, devicePixelRatio], rootColorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, color: style.backgroundColor, width: style.width, linkColor: getComputedStyle(document.querySelector('.ProseMirror a')).color, checkmarkFill: getComputedStyle(document.querySelector('.ProseMirror .label.checked svg')).fill, quoteText: quote.innerText, quoteVisible: rect.top >= 77 && rect.bottom < 949, quoteBounds: { x: rect.x, y: rect.y, width: rect.width, height: rect.height }, fontsReady: true };
  });
  if (state.route !== '/tocktutor/comparison.md' || state.geometry.join() !== '1512,949,2' || state.rootColorScheme !== 'dark' || state.rootSkin !== null || state.bodySkin !== null || state.color !== 'rgb(166, 138, 249)' || state.color !== state.linkColor || state.color !== state.checkmarkFill || state.width !== '2px' || !state.quoteVisible || !state.quoteText.includes('A short quote should begin close to its leading bar.')) throw Error(JSON.stringify(state));
  await page.mouse.move(20, 20);
  await page.screenshot({ path: '/tmp/tocktutor-quote-thin.gBohij/lower.png', scale: 'device', type: 'png' });
  if (errors.length || failedRequests.length) throw Error(JSON.stringify({ errors, failedRequests }));
  return { capturedAt: new Date().toISOString(), ...state, runtimeErrors: errors, failedRequests };
}
