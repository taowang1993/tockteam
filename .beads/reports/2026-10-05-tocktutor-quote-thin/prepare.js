async page => {
  const errors = [], failedRequests = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure() }));
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false });
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    const skip = page.getByRole('button', { name: 'Skip Onboarding', exact: true });
    if (await skip.isVisible()) await skip.click();
    if (!new URL(page.url()).pathname.startsWith('/tocktutor')) await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
    await page.getByRole('button', { name: 'comparison.md', exact: true }).click();
    await page.locator('.ProseMirror blockquote').waitFor();
    await page.mouse.move(20, 20);
    return await page.evaluate(async ({ errors, failedRequests }) => {
      await document.fonts.ready;
      const editor = document.querySelector('.ProseMirror');
      const quote = editor.querySelector('blockquote');
      const probe = document.createElement('span');
      probe.style.backgroundColor = 'var(--dsw-specific-markdown-accent)';
      quote.append(probe);
      const expected = getComputedStyle(probe).backgroundColor;
      probe.remove();
      const data = [...editor.querySelectorAll('h2')].find(heading => heading.textContent === 'Data');
      let scroller = editor;
      while (scroller && !/(auto|scroll)/.test(getComputedStyle(scroller).overflowY)) scroller = scroller.parentElement;
      if (!scroller) throw Error('Missing note scroll owner');
      scroller.scrollTop += data.getBoundingClientRect().top - 210;
      const bar = getComputedStyle(quote, '::before');
      const linkColor = getComputedStyle(editor.querySelector('a')).color;
      const checkmarkFill = getComputedStyle(editor.querySelector('.label.checked svg')).fill;
      const rectangle = quote.getBoundingClientRect();
      const paragraph = [...editor.querySelectorAll('p')].find(p => p.textContent.startsWith('Use '));
      const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
      let renderedParagraph = '', node;
      while ((node = walker.nextNode())) if (node.parentElement.getClientRects().length) renderedParagraph += node.textContent;
      if (renderedParagraph !== 'Use bold, italic, bold italic, strikethrough, highlighting, and inline code in one paragraph.') throw Error('Rendered paragraph mismatch: ' + renderedParagraph);
      const headings = [...editor.querySelectorAll('h2,h4')].filter(h => { const r = h.getBoundingClientRect(); return r.top >= 77 && r.bottom <= 949; }).map(h => h.textContent);
      return { capturedAt: new Date().toISOString(), route: location.pathname, geometry: [innerWidth, innerHeight, devicePixelRatio], rootColorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, color: bar.backgroundColor, expected, linkColor, checkmarkFill, opacity: bar.opacity, width: bar.width, top: bar.top, bottom: bar.bottom, radius: bar.borderRadius, quoteText: quote.innerText, quoteVisible: rectangle.top >= 77 && rectangle.bottom < 949, quoteBounds: { x: rectangle.x, y: rectangle.y, width: rectangle.width, height: rectangle.height }, renderedParagraph, visibleHeadings: headings, scrollTop: scroller.scrollTop, propertyCount: document.querySelector('[aria-label="Document Properties"]').children.length, propertiesExpanded: document.querySelector('header button[aria-expanded]').getAttribute('aria-expanded') === 'true', sourceVisible: false, fontsReady: true, errors, failedRequests };
    }, { errors, failedRequests });
  } finally { await cdp.detach(); }
}
