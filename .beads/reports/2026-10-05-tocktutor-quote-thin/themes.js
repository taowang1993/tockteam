async page => {
  const appearances = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
    await settings.getByRole('radio', { name, exact: true }).click();
    await settings.getByRole('button', { name: theme, exact: true }).click();
    const skin = name === 'Default' ? null : 'tockteam-skin-' + name.toLowerCase();
    await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme });
    await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' });
    await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
    await page.locator('.ProseMirror blockquote').waitFor();
    const state = await page.evaluate(() => {
      const quote = document.querySelector('.ProseMirror blockquote');
      const probe = document.createElement('span'); probe.style.backgroundColor = 'var(--dsw-specific-markdown-accent)'; quote.append(probe);
      const expected = getComputedStyle(probe).backgroundColor; probe.remove();
      const style = getComputedStyle(quote, '::before');
      const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      const luminance = color => { context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0); };
      const foreground = luminance(style.backgroundColor), background = luminance(getComputedStyle(document.querySelector('.milkdown')).backgroundColor);
      const editor = document.querySelector('.ProseMirror');
      return { color: style.backgroundColor, expected, linkColor: getComputedStyle(editor.querySelector('a')).color, checkmarkFill: getComputedStyle(editor.querySelector('.label.checked svg')).fill, width: style.width, top: style.top, bottom: style.bottom, radius: style.borderRadius, contrast: (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05), geometry: [innerWidth, innerHeight, devicePixelRatio], theme: document.documentElement.style.colorScheme, skin: document.body.dataset.tockteamSkin ?? null };
    });
    if (state.color !== state.expected || state.color !== state.linkColor || state.color !== state.checkmarkFill || state.width !== '2px' || state.top !== '4px' || state.bottom !== '4px' || state.radius !== '100px' || state.contrast < 3 || state.geometry.join() !== '1512,949,2' || state.theme !== theme.toLowerCase() || state.skin !== skin) throw Error(JSON.stringify(state));
    appearances.push({ name, systemTheme: theme === 'Dark' ? 'light' : 'dark', ...state });
  }
  await page.getByRole('button', { name: 'Settings', exact: true }).click();
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true });
  await settings.getByRole('radio', { name: 'Default', exact: true }).click();
  await settings.getByRole('button', { name: 'Dark', exact: true }).click();
  await page.getByRole('button', { name: 'TockTutor', exact: true }).click();
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  if (errors.length) throw Error(JSON.stringify(errors));
  return { appearances, errors };
}
