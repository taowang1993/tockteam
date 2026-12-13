import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'
import { buildSync, stop } from 'esbuild'
import { buildTailwindCss } from '../scripts/tailwind.mjs'
const { resolvePlaywrightBinding } = await import(new URL('../scripts/capture-tocktutor.mjs', import.meta.url).href)

// Actual shared Field recipes + Graph components + pinned DSH sheets, rendered
// only in the caller's owned Electron or an isolated Linux CI instance.
// This is a component contrast regression,
// not Host, persistence, installed-runtime or human visual acceptance.
test('Graph invalid labels and error messages remain readable in all eight appearances', async () => {
  const ciRoot = process.env.TOCKTEAM_GRAPH_CI_ROOT
  const root = join(import.meta.dirname, '..'), privateRoot = ciRoot ?? process.env.TOCKTEAM_OWNED_CHECK_ROOT
  if (ciRoot) {
    assert.equal(process.platform, 'linux')
    assert.equal(process.env.GITHUB_ACTIONS, 'true')
  }
  assert.ok(privateRoot && (ciRoot || process.env.TOCKTEAM_OWNED_CDP), 'Require an owned check runner')
  const require = createRequire(join(root, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json'))
  const React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
  const compile = (file: string): Record<string, any> => {
    const code = buildSync({ entryPoints: [join(root, file)], bundle: true, platform: 'node', conditions: ['browser'], format: 'cjs', write: false, external: ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'] }).outputFiles![0]!.text
    const module = { exports: {} }
    new Function('require', 'module', 'exports', code)(require, module, module.exports)
    return module.exports
  }
  let browser: any
  try {
    const { GraphQueryField, GraphColorGroups } = compile('plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/graph-settings.tsx')
    const { TOCKTEAM_SKINS } = compile('plugins/skins/src/skins.ts')
    const settings = { graphQuery: 'path:', graphColorGroups: [{ id: 'invalid', query: 'path:', color: '#oops' }] }
    const markup = renderToStaticMarkup(React.createElement('main', { className: 'bg-surface p-3 text-foreground' }, React.createElement(GraphQueryField, { settings, onChange: () => false }), React.createElement(GraphColorGroups, { settings, onChange: () => false })))
    const theme = readFileSync(join(root, '.stage/dsh-runtime/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js'), 'utf8')
    const sheets = [...theme.matchAll(/^\s*var \w+_css_default = (".*");$/gm)].map(([, literal]) => JSON.parse(literal!))
    assert.equal(sheets.length, 6)
    writeFileSync(join(privateRoot, 'validation.css'), [...sheets, await buildTailwindCss(root)].join('\n'), { flag: 'wx' })
    writeFileSync(join(privateRoot, 'validation.html'), `<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="validation.css"></head><body>${markup}</body></html>`, { flag: 'wx' })
    let page: any
    if (ciRoot) {
      // Playwright owns the whole app. Never attach to an existing desktop session.
      const entry = join(ciRoot, 'graph.cjs')
      writeFileSync(entry, "const { app, BrowserWindow } = require('electron'); let win; app.whenReady().then(() => { win = new BrowserWindow({ show: false }); win.loadURL('about:blank') })", { flag: 'wx' })
      const { _electron } = require(join(ciRoot, 'package'))
      browser = await _electron.launch({
        executablePath: createRequire(import.meta.url)('electron'),
        args: ['--user-data-dir=' + join(ciRoot, 'profile'), entry], timeout: 30_000,
      })
      page = await browser.firstWindow({ timeout: 15_000 })
    } else {
      const binding = resolvePlaywrightBinding(process.env.TOCKTEAM_PLAYWRIGHT_MODULE)
      browser = await binding.chromium.connectOverCDP(process.env.TOCKTEAM_OWNED_CDP, { timeout: 10000 })
      page = browser.contexts().flatMap((context: any) => context.pages())[0]
    }
    assert.ok(page)
    await page.goto(pathToFileURL(join(privateRoot, 'validation.html')).href)
    assert.equal(await page.getByRole('alert').count(), 3)
    assert.equal(await page.getByRole('searchbox', { name: 'Filter Graph Note Paths' }).getAttribute('aria-invalid'), 'true')
    const samples = []
    for (const skin of [null, ...TOCKTEAM_SKINS]) for (const mode of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: mode === 'dark' ? 'light' : 'dark', reducedMotion: 'reduce' })
      await page.evaluate(({ skin, mode }: any) => {
        document.body.removeAttribute('style')
        document.documentElement.style.colorScheme = mode
        document.body.toggleAttribute('data-ds-dark-theme', mode === 'dark')
        if (skin) { document.body.dataset.tockteamSkin = skin.id; for (const [key, value] of Object.entries(skin.palettes[mode].tokens)) document.body.style.setProperty(key, String(value)) }
        else delete document.body.dataset.tockteamSkin
      }, { skin, mode })
      const measured = await page.evaluate(() => {
        const panel = document.querySelector('main')!, background = getComputedStyle(panel).backgroundColor
        const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const context = canvas.getContext('2d')!
        const rgb = (color: string) => { context.fillStyle = background; context.fillRect(0, 0, 1, 1); context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) }
        const luminance = (color: number[]) => color.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, value, i) => sum + value * [.2126, .7152, .0722][i]!, 0)
        const fill = luminance(rgb(background))
        return [...panel.querySelectorAll('label,[role="alert"]')].map(element => { const color = getComputedStyle(element).color, ink = luminance(rgb(color)); return { text: element.textContent, color, background, ratio: (Math.max(ink, fill) + .05) / (Math.min(ink, fill) + .05) } })
      })
      samples.push({ skin: skin?.id ?? null, mode, measured })
    }
    writeFileSync(join(privateRoot, 'validation-contrast.json'), JSON.stringify(samples, null, 2) + '\n', { flag: 'wx' })
    for (const sample of samples) for (const measured of sample.measured) assert.ok(Number.isFinite(measured.ratio) && measured.ratio >= 4.5, `${sample.skin ?? 'Default'} ${sample.mode}: ${measured.text} contrast ${measured.ratio}`)
  } finally { await browser?.close(); stop() }
})
