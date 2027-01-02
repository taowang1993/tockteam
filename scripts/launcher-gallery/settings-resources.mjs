import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { build } from 'esbuild'
import { buildTailwindCss } from '../tailwind.mjs'

// The same pinned theme sheets as launcher-extension-settings-proof.mts.
// This minimal settings frame hosts the real navigation and page without Electron or IPC.
export async function settingsResources(root, dist) {
  const packages = join(dist, '../.stage/dsh-runtime/node_modules/.pnpm/node_modules/@deepseek-ai')
  const theme = await readFile(join(packages, 'dsh-client-ui-theme/lib/client.js'), 'utf8')
  const sheets = [...theme.matchAll(/var (?:base|corner_shape|design_platform|scrollbar|gradient_shadow_text|shiki)_css_default = ("(?:\\.|[^"\\])*");/gu)].map(match => JSON.parse(match[1]))
  assert.equal(sheets.length, 6)
  const assets = join(packages, 'dsh-web-frontend/dist/assets')
  const cssFiles = (await readdir(assets)).filter(file => file.endsWith('.css')).sort()
  assert.ok(cssFiles.length)
  const css = await Promise.all(cssFiles.map(file => readFile(join(assets, file), 'utf8')))
  const js = await build({
    entryPoints: [join(root, 'scripts/launcher-gallery/settings-page.js')], platform: 'browser',
    bundle: true, format: 'esm', target: 'es2022', write: false, jsx: 'automatic',
    nodePaths: [join(root, 'plugins/ui/node_modules'), join(root, 'node_modules')],
    define: { 'process.env.NODE_ENV': '"production"' },
  })
  const html = [
    '<!DOCTYPE html><html lang="en" class="tockteam-desktop-shell" data-tockteam-settings-page="true"><head>',
    '<meta charset="utf-8"><link rel="stylesheet" href="/settings.css"></head><body>',
    '<div role="dialog" aria-modal="true" aria-label="Settings" data-tockteam-settings-page-surface="true">',
    '<nav><button aria-current="page">TockLauncher</button></nav>',
    '<div><div><main></main></div></div></div>',
    '<script type="module" src="/settings.js"></script></body></html>',
  ].join('')
  const frame = [
    'html, body { margin: 0; padding: 0; height: 100%; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-1); }',
    'body > [role="dialog"] { display: grid; grid-template-columns: 265px minmax(0,1fr); height: 100vh; }',
    'body > [role="dialog"] > nav { box-sizing: border-box; padding: 18px 12px; background: var(--dsw-alias-bg-layer-2); }',
    'body > [role="dialog"] > div { min-height: 0; display: flex; }',
    'body > [role="dialog"] > div > div { overflow: auto; flex: 1; padding: 24px 28px; }',
  ].join('\n')
  return new Map([
    ['/launcher.html', ['text/html', html]],
    ['/settings.css', ['text/css', [...css, ...sheets, await buildTailwindCss(root), frame].join('\n')]],
    ['/settings.js', ['text/javascript', js.outputFiles[0].text]],
  ])
}
