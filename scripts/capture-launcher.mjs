// node scripts/capture-launcher.mjs <new-output-dir> [state-pattern] [modes]
// PLAYWRIGHT_PACKAGE can point at the installed Playwright package.json.
// No servers or native effects. All requests are satisfied from this checkout.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { build, stop } from 'esbuild'
import { dialogStates } from './launcher-gallery/dialog-states.mjs'
import { settingsResources } from './launcher-gallery/settings-resources.mjs'
import { checkLayout } from './launcher-gallery/check-layout.js'
import { buildTailwindCss } from './tailwind.mjs'
import { focusProofDescendants, readFocusProofProcessSnapshot } from './trusted-raycast-focus-proof-client.ts'
import { TOCKLAUNCHER_WINDOW_SIZE } from '../src/launcher-window-controller.ts'
import { LAUNCHER_LOCAL_EXTENSION_IMAGE_KEYS, LAUNCHER_LOCAL_EXTENSION_ASSET_HASHES } from '../src/launcher-local-extension-assets.ts'
import { LAUNCHER_DISCOVERY_ASSETS } from '../src/launcher-discovery-assets.ts'
import { LAUNCHER_FILE_SEARCH_ASSETS } from '../src/launcher-file-search-assets.ts'
import { LAUNCHER_NETWORK_ASSETS } from '../src/launcher-network-assets.ts'
import { LAUNCHER_OS_ASSETS } from '../src/launcher-os-assets.ts'
import { LAUNCHER_TERMINAL_ASSETS } from '../src/launcher-terminal-assets.ts'
import { LAUNCHER_WORKFLOW_ASSETS } from '../src/launcher-workflow-assets.ts'

const root = resolve(import.meta.dirname, '..')
const settings = process.env.LAUNCHER_GALLERY_SETTINGS === '1'
const skinId = null
const standalone = await dialogStates(process.env.LAUNCHER_GALLERY_DOCUMENT)
assert.ok(!standalone || !settings)
const size = standalone?.size ?? (settings ? { width: 1120, height: 780 } : TOCKLAUNCHER_WINDOW_SIZE)
const origin = 'http://127.0.0.1'
const [out, filter = '.', modes = 'light,dark'] = process.argv.slice(2)
const scale = 2
// Keep the live app at its actual window size within a full desktop capture.
const viewport = { width: 1512, height: 949 }
const surface = {
  ...size, left: Math.floor((viewport.width - size.width) / 2), top: Math.floor((viewport.height - size.height) / 2),
}
const { chromium } = createRequire(process.env.PLAYWRIGHT_PACKAGE || import.meta.url)('playwright')
const write = (name, value) => writeFile(join(out, name), Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2), { flag: 'wx', mode: 0o600 })
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

async function resources() {
  // Follow the app's actual source list. Do not discover extra classes from the sample data.
  const recipe = await readFile(join(root, 'scripts/build.mjs'), 'utf8')
  const patterns = recipe.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\])/u)?.[1]
  assert.ok(patterns)
  const sources = [...patterns.matchAll(/pattern: '([^']+)'/gu)].map(m => ({ base: root, negated: false, pattern: m[1] }))
  assert.ok(sources.length)
  const css = await buildTailwindCss(root, sources)
  const forms = JSON.parse(await readFile(process.env.TOCKTEAM_LINEAR_GALLERY_FORMS, 'utf8'))
  assert.deepEqual(Object.keys(forms), ['create-issue', 'create-project'])
  const js = await build({
    define: { GALLERY_FORMS: JSON.stringify(forms) },
    // Keep the example output stable. Only this offline fixture resolves uuid to sample values.
    plugins: [{
      name: 'sample-uuids',
      setup(context) {
        context.onResolve({ filter: /^uuid$/ }, args => args.importer.endsWith('/launcher-local-tools.ts')
          ? { path: join(root, 'scripts/launcher-gallery/sample-uuids.js') } : undefined)
      },
    }],
    entryPoints: [join(root, 'scripts/launcher-gallery/scene.js')], platform: 'browser',
    bundle: true, format: 'esm', target: 'es2022', write: false,
  })
  const files = new Map([
    ['/launcher.html', ['text/html', await readFile(join(root, 'src/launcher.html'))]],
    ['/launcher.css', ['text/css', css]],
    ['/launcher.js', ['text/javascript', js.outputFiles[0].text]],
    ['/launcher-assets/tockteam-logo.svg', ['image/svg+xml', await readFile(join(root, 'assets/tockteam-logo.svg'))]],
  ])
  const local = Object.entries(LAUNCHER_LOCAL_EXTENSION_IMAGE_KEYS).map(([id, key]) => ({
    fileName: key + '.png', hash: LAUNCHER_LOCAL_EXTENSION_ASSET_HASHES[id],
    source: join('assets/launcher/Extensions', id, key + '.png'),
  }))
  for (const { source, hash, fileName } of [
    ...local, ...LAUNCHER_DISCOVERY_ASSETS, ...LAUNCHER_FILE_SEARCH_ASSETS, ...LAUNCHER_NETWORK_ASSETS,
    ...LAUNCHER_OS_ASSETS, ...LAUNCHER_TERMINAL_ASSETS, ...LAUNCHER_WORKFLOW_ASSETS,
  ]) {
    const data = await readFile(join(root, source))
    assert.equal(sha(data), hash, source)
    files.set('/launcher-assets/' + fileName, [fileName.endsWith('.svg') ? 'image/svg+xml' : 'image/png', data])
  }
  const dist = join(root, 'dist')
  for (const [path, hash] of [
    ['trusted-raycast-can-i-use/can-i-use.png', '36b1fba0f3484e51162dcbbf633f74b3f1c4f9db8cae011a0f35611ce937a28d'],
    ['trusted-raycast-kaomoji/kaomoji-search.png', '41f2f0414bcc83229765a249cee361391fb5f19c7ed2d941871a440b59694b88'],
    ['trusted-raycast/google-translate.png', '47a1286dede63a0e1f5593982ce6f1916ee9f0a350adfbfb9cbc74d2bc41a346'],
  ]) {
    const bytes = await readFile(join(dist, path))
    assert.equal(sha(bytes), hash, path)
    files.set('/' + path, ['image/png', bytes])
  }
  return files
}

function inspect() {
  const bounds = el => {
    const { x, y, width, height } = el.getBoundingClientRect()
    return [x, y, width, height].map(Math.round)
  }
  const visible = el => el.getClientRects().length && !el.closest('[hidden],.sr-only') && getComputedStyle(el).visibility !== 'hidden'
  const elements = [...document.querySelectorAll('main,main *,dialog,dialog *')].filter(visible)
  const describe = el => [el.id || el.getAttribute('aria-label') || el.localName, bounds(el), el.innerText?.trim().slice(0, 60)]
  return {
    text: document.body.innerText.trim().replaceAll(/\s+/gu, ' ').slice(0, 640),
    focus: describe(document.activeElement),
    wide: elements.filter(el => el.clientWidth && el.scrollWidth > el.clientWidth + 2
      && !['INPUT','TEXTAREA'].includes(el.tagName) && getComputedStyle(el).textOverflow !== 'ellipsis').map(describe).slice(0, 10),
    scroll: elements.filter(el => el.clientHeight && el.scrollHeight > el.clientHeight + 2
      && ['auto', 'scroll', 'hidden', 'clip'].includes(getComputedStyle(el).overflowY)).map(describe).slice(0, 10),
  }
}

const seen = new Set()
async function census() {
  const processes = await readFocusProofProcessSnapshot()
  for (const row of focusProofDescendants(processes, process.pid)) seen.add(row.pid)
  if (process.platform === 'darwin' && processes.some(row => /\/SecurityAgent(?:\s|$)/u.test(row.command))) throw Error('SecurityAgent active')
}
const rows = [], issues = []
let browser, context, cancelled = false
assert.ok(out)
await mkdir(out, { mode: 0o700 })
const cancel = () => { cancelled = true; void browser?.close() }
process.once('SIGINT', cancel)
process.once('SIGTERM', cancel)
try {
  await census()
  const assets = standalone ? new Map() : settings ? await settingsResources(root, join(root, 'dist')) : await resources()
  const desktop = path => {
    const shell = `<!doctype html><meta charset="UTF-8"><title>Launcher Review</title>
      <style>body{margin:0;background:#e9ebf0}
        @media(prefers-color-scheme:dark){body{background:#111319}}
        iframe{position:absolute;top:${surface.top}px;left:${surface.left}px;border:0;
          border-radius:${settings ? 12 : 18}px;box-shadow:${standalone ? 'none' : '0 12px 32px #0002,0 0 0 1px #0002'}}
      </style><iframe name="app" title="TockLauncher" src="${path}" width="${size.width}" height="${size.height}"></iframe>`
    assets.set('/desktop.html', ['text/html', shell])
  }
  assert.ok(!cancelled)
  browser = await chromium.launch({
    headless: true, executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--use-mock-keychain', '--disable-background-networking'], timeout: 20000,
  })
  await census()
  context = await browser.newContext({
    viewport, deviceScaleFactor: scale,
    timezoneId: 'Asia/Shanghai', locale: 'en-US', reducedMotion: 'reduce', serviceWorkers: 'block',
  })
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    const file = url.origin === origin && assets.get(url.pathname)
    if (file && route.request().method() === 'GET') return route.fulfill({ contentType: file[0], body: file[1] })
    issues.push('Unexpected request ' + url.pathname)
    return route.abort()
  })
  await context.addInitScript(() => {
    Object.defineProperty(navigator, 'platform', { value: 'MacIntel' })
    Object.defineProperty(navigator, 'userAgent', { value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)' })
  })
  if (process.env.LAUNCHER_GALLERY_DOCUMENT === 'alert') {
    // Use the app's real keyboard binding with an inert receiver, like a test preload.
    const binding = await build({
      stdin: { resolveDir: root, contents: `
        import { bindUserRaycastAlert } from './src/user-raycast-alert-renderer.ts'
        if (location.pathname.startsWith('/alert-')) addEventListener('DOMContentLoaded', () => {
          bindUserRaycastAlert(document, () => { throw Error('Unexpected choice in a passive capture') })
        }, { once: true })
      ` },
      platform: 'browser', format: 'iife', target: 'es2022', bundle: true, write: false,
    })
    await context.addInitScript({ content: binding.outputFiles[0].text })
  }
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  // Compare the same calendar dates with December. Capture time is recorded separately.
  await page.clock.setFixedTime(new Date('2026-12-18T04:00:00Z'))
  page.on('pageerror', error => issues.push(error.message))
  page.on('console', msg => {
    if (msg.type() === 'error' && !msg.text().includes('frame-ancestors')) issues.push(msg.text().slice(0, 180))
  })
  const navigate = async (path = '/launcher.html') => {
    desktop(path)
    await page.goto(origin + '/desktop.html')
    const app = page.frame({ name: 'app' })
    assert.equal(app.url(), origin + path)
    if (!standalone) await page.locator('iframe').focus()
    const geometry = await page.evaluate(() => {
      const rect = document.querySelector('iframe')?.getBoundingClientRect()
      return { width: innerWidth, height: innerHeight, scale: devicePixelRatio, left: rect?.left ?? 0, top: rect?.top ?? 0 }
    })
    assert.deepEqual(geometry, { ...viewport, scale: scale, left: surface.left, top: surface.top })
    return app
  }
  const available = standalone?.states ?? await (await navigate()).evaluate(() => window.gallery.states)
  const scenes = available.filter(state => new RegExp(filter, 'u').test(state.id))
  assert.ok(scenes.length && new Set(scenes.map(s => s.id)).size === scenes.length)
  console.log('Selected', scenes.length, 'states in', modes)
  for (const mode of modes.split(',')) {
    assert.ok(['light', 'dark'].includes(mode))
    await page.emulateMedia({ colorScheme: mode })
    for (const scene of scenes) {
      assert.ok(!cancelled && /^[a-z0-9-]+$/u.test(scene.id))
      await census()
      const name = scene.id + '-' + mode
      const path = standalone ? '/' + name + '.html' : '/launcher.html'
      if (standalone) assets.set(path, ['text/html', standalone.render(scene.id, { mode, skinId, revision: 1 })])
      const app = await navigate(path)
      let error
      try {
        if (!standalone) await app.evaluate(async args => window.gallery.render(...args), [scene.id, mode, skinId])
        else await app.evaluate(() => document.fonts.ready.then(() => true))
      } catch (e) {
        error = e.message.split('\n').slice(0, 3).join(' ')
        issues.push(name + ' ' + error)
        console.error(name, error)
      }
      if (!error) {
        const actual = await app.evaluate(() => document.documentElement.dataset.tockteamSkin ?? null)
        if (actual !== skinId) issues.push(name + ' wrong skin ' + actual)
        const failures = await app.evaluate(checkLayout, scene.id)
        for (const failure of failures) {
          issues.push(name + ' ' + failure)
          console.error(name, failure)
        }
      }
      const windowState = await app.evaluate(() => ({
        width: innerWidth, height: innerHeight, route: location.pathname,
        mode: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
      }))
      assert.deepEqual(windowState, { ...size, route: path, mode })
      const metrics = { ...await app.evaluate(inspect), windowState }
      const observed = await app.evaluate(() => ({
        scheme: getComputedStyle(document.documentElement).colorScheme,
        skin: document.documentElement.dataset.tockteamSkin ?? null,
        broken: [...document.images].filter(i => i.currentSrc && !i.naturalWidth && i.getClientRects().length).length,
      }))
      assert.deepEqual(observed, { scheme: mode, skin: skinId, broken: 0 })
      metrics.observed = observed
      assert.ok(metrics.text, name + ' is blank')
      const png = await page.screenshot({ animations: 'disabled', type: 'png', timeout: 6000 })
      await write(name + '.png', png)
      metrics.file = name + '.png'
      metrics.hash = sha(png)
      if (scene.id === 'alert-long' && await app.locator('#alert-message').getAttribute('tabindex') === '0') {
        await app.locator('#alert-primary').press('Tab')
        assert.equal(await app.evaluate(() => document.activeElement.id), 'alert-message')
        await app.locator('#alert-message').press('PageDown')
        await app.waitForFunction(() => document.querySelector('#alert-message').scrollTop > 0)
        metrics.messageScrolled = true
      }
      rows.push({ ...scene, mode, error, ...metrics })
    }
  }
  await census()
  await write('captures.json', {
    version: browser.version(), skinId, viewport, surface, scale: scale,
    resources: Object.fromEntries([...assets].map(([name, [, bytes]]) => [name, sha(bytes)])), rows,
  })
} finally {
  try {
    try { await context?.close() } finally { await browser?.close() }
  } finally { stop() }
  let remaining
  for (let i = 0; i < 40; i++) {
    remaining = (await readFocusProofProcessSnapshot()).filter(p => seen.has(p.pid)).map(p => p.pid)
    if (!remaining.length) break
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  await write('exit.json', { pid: process.pid, retired: [...seen], remaining, issues })
  assert.deepEqual(remaining, [])
}
assert.equal(issues.length, 0, JSON.stringify(issues.slice(0, 5)))
console.log(rows.length, 'captures complete')
