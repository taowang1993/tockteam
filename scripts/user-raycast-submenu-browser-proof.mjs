import assert from 'node:assert/strict'
import { execFile as execute } from 'node:child_process'
import { randomBytes, createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { mkdir, mkdtemp, readFile, realpath, rm, stat, writeFile, lstat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { isAbsolute, join, resolve } from 'node:path'
import { promisify } from 'node:util'
import { build, stop } from 'esbuild'
import { buildTailwindCss } from './tailwind.mjs'
import { focusProofDescendants, readFocusProofProcessSnapshot } from './trusted-raycast-focus-proof-client.ts'
import { linearFormScene } from './linear-form-browser-scene.mjs'
import { launcherActionsScene } from './launcher-actions-browser-scene.mjs'
import { firstUseScene } from './trusted-raycast-first-use-browser-proof.mts'
import { preferenceKeyboardScene } from './trusted-raycast-preference-keyboard-proof.mts'
import { trustedRaycastAssetUrl, trustedRaycastCommands } from '../src/trusted-raycast-catalog.ts'

// Isolated renderer proof, adapted from sidebar-settings-browser-proof.mjs.
// It has no Desktop bridge, extension code, real clipboard, or account provider.
const cliPath = process.argv[2]
assert.ok(cliPath && isAbsolute(cliPath), 'Pass the installed Playwright CLI JavaScript entry')
const selector = process.argv[3]
const scenes = new Map([
  ['--first-use', firstUseScene],
  ['--preference-keyboard', preferenceKeyboardScene],
  ['--linear', linearFormScene],
  ['--actions', evidence => launcherActionsScene(evidence, 'dark')],
  ['--actions-light', evidence => launcherActionsScene(evidence, 'light')],
])
assert.ok(process.argv.length <= 4 && (selector === undefined || scenes.has(selector)), 'Choose a known browser scene')
const repo = resolve(import.meta.dirname, '..'), evidence = await mkdtemp(join(tmpdir(), 'tockteam-submenu-browser-'))
const session = `submenu-${process.pid}-${randomBytes(6).toString('hex')}`
const socketRoot = await mkdtemp('/private/tmp/tss-'), socketIdentity = await stat(socketRoot)
const profile = join(evidence, 'profile'), configuration = join(evidence, 'playwright.json')
const command = promisify(execute), observed = new Map(), baseline = await readFocusProofProcessSnapshot()
const env = { ...process.env, NO_UPDATE_NOTIFIER: '1', PWTEST_DAEMON_SESSION_DIR: join(evidence, 'daemon'), PWTEST_SOCKETS_DIR: socketRoot, TMPDIR: join(evidence, 'tmp') }
await mkdir(env.TMPDIR, { mode: 0o700 })
const observe = async () => {
  const rows = await readFocusProofProcessSnapshot()
  for (const root of rows.filter(row => row.command.includes(session) || row.command.includes(profile))) {
    for (const row of [root, ...focusProofDescendants(rows, root.pid)]) observed.set(row.pid, row)
  }
  assert.ok(!rows.some(row => !baseline.some(before => before.pid === row.pid) && /\/SecurityAgent(?:\s|$)/u.test(row.command)), 'A new SecurityAgent requires investigation before continuing')
  return rows
}
const cli = async (...args) => {
  const result = await command(process.execPath, [cliPath, `-s=${session}`, ...args], { cwd: evidence, env, timeout: 45000, maxBuffer: 2 * 1024 * 1024 })
  await writeFile(join(evidence, 'interactions.txt'), result.stdout + result.stderr, { flag: 'a' })
  if (result.stdout.includes('### Error')) throw new Error(result.stdout)
  await observe()
  return result.stdout
}
const icons = new Map()
let js, listening = false, closeError
const server = createServer((request, response) => {
  if (request.method === 'GET' && icons.has(request.url)) {
    response.writeHead(200, { 'Content-Type': 'image/png', 'X-Content-Type-Options': 'nosniff' }).end(icons.get(request.url))
    return
  }
  if (request.method !== 'GET' || request.url !== '/' && request.url !== '/fixture.js') { response.writeHead(404).end(); return }
  response.setHeader('Content-Type', request.url === '/' ? 'text/html; charset=utf-8' : 'text/javascript; charset=utf-8')
  response.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data: blob:; font-src data:; connect-src 'none'")
  response.end(request.url === '/' ? html : js)
})
let html
try {
  console.log(JSON.stringify({ evidence, socketRoot, rootPid: process.pid, session, mode: 'isolated browser renderer' }))
  if (selector === '--first-use' || selector === '--preference-keyboard') {
    for (const { imageKey } of trustedRaycastCommands) {
      const asset = trustedRaycastAssetUrl(imageKey)
      assert.match(asset, /^\.\/trusted-raycast[a-z-]*\/[a-z-]+\.png$/)
      icons.set(asset.slice(1), await readFile(join(repo, 'dist', asset)))
    }
    for (const tone of ['dark', 'light']) {
      const key = '/launcher-assets/ueli-command-' + tone + '.png'
      icons.set(key, await readFile(join(repo, 'dist', key)))
    }
  }
  const source = await readFile(join(repo, 'scripts/build.mjs'), 'utf8')
  const patterns = source.match(/const launcherTailwindCss = await buildTailwindCss\(root, (\[[\s\S]*?\])/u)?.[1]
  assert.ok(patterns, 'Reuse the production launcher CSS source list')
  const sources = [...patterns.matchAll(/pattern: '([^']+)'/gu)].map(match => ({ base: repo, negated: false, pattern: match[1] }))
  const css = await buildTailwindCss(repo, sources)
  const mode = selector === '--actions-light' ? 'light' : 'dark'
  if (selector === '--actions' || selector === '--actions-light' || selector === '--first-use') {
    // Keep the exact launcher document and theme. The framing only simulates the window bounds.
    const launcher = await readFile(join(repo, 'src/launcher.html'), 'utf8')
    const backdrop = mode === 'dark' ? '#111318' : '#e7e9ef'
    // Keep fixed menus inside the simulated launcher window, as in Desktop.
    const bounds = selector === '--first-use' ? 'transform:translateZ(0)' : ''
    html = launcher.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/u, '')
      .replace('<link rel="stylesheet" href="./launcher.css" />', () =>
        `<link rel="icon" href="data:,"><style>${css}</style><style>body.bg-transparent{display:grid;place-items:center;background:${backdrop}}#launcher-root{width:750px;height:475px;${bounds}}</style>`)
      .replace('src="./launcher.js"', 'src="/fixture.js"')
  } else {
    const theme = await readFile(join(repo, '.stage/dsh-runtime/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js'), 'utf8')
    const sheets = [...theme.matchAll(/^\s*var \w+_css_default = (".*");$/gmu)].map(([, literal]) => JSON.parse(literal))
    assert.equal(sheets.length, 6)
    html = `<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>${sheets.join('\n')}</style><style>${css}</style><style>body{margin:0;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font:var(--dsw-font-s-14)}button,input{font:inherit;color:inherit}main{display:flex;flex-direction:column;width:calc(100% - 64px);height:calc(100vh - 64px);margin:32px;min-height:0}</style></head><body data-ds-dark-theme><main></main><script type="module" src="/fixture.js"></script></body></html>`
  }
  const scene = scenes.get(selector)?.(evidence)
  const bundle = await build({ stdin: { contents: scene?.source ?? "import { mountUserRaycastSubmenuBrowserFixture } from './tests/fixtures/user-raycast-submenu-browser.ts';mountUserRaycastSubmenuBrowserFixture(document);", resolveDir: repo, loader: 'ts' }, bundle: true, format: 'esm', platform: 'browser', write: false })
  js = bundle.outputFiles[0].contents; stop()
  await writeFile(join(evidence, 'fixture.js'), js)
  await writeFile(configuration, JSON.stringify({ browser: { browserName: 'chromium', launchOptions: { channel: 'msedge', headless: true, args: ['--use-mock-keychain'] }, contextOptions: { viewport: { width: 1512, height: 949 }, deviceScaleFactor: 2, colorScheme: mode } } }))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve)); listening = true
  await cli('open', `http://127.0.0.1:${server.address().port}`, `--config=${configuration}`, `--profile=${profile}`, '--persistent', '--idle-timeout=60000')
  const rows = await observe()
  assert.ok(rows.some(row => row.command.includes(profile) && row.command.includes('--use-mock-keychain')), 'The owned browser uses its isolated profile and mock keychain')
  const output = await cli('run-code', scene?.check ?? `async page => {
    const check=(value,message)=>{if(!value)throw Error(message)};
    const errors=[];page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});
    const network=[];await page.route('**/*',route=>{const url=new URL(route.request().url());if(url.origin===new URL(page.url()).origin)return route.continue();network.push(url.origin);return route.abort()});
    await page.reload();
    await page.getByRole('button',{name:'Actions',exact:true}).waitFor();
    const facts=await page.evaluate(()=>({width:innerWidth,height:innerHeight,scale:devicePixelRatio,theme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,dark:document.body.hasAttribute('data-ds-dark-theme'),route:location.pathname}));
    check(facts.width===1512&&facts.height===949&&facts.scale===2,'exact screenshot geometry');check(facts.theme==='dark'&&facts.skin===null&&facts.dark&&facts.route==='/','built-in dark component route');
    await page.getByRole('button',{name:'Actions',exact:true}).click();
    check(await page.getByRole('option',{name:'More Tools',exact:true}).count()===1,'root submenu row');
    check(await page.getByRole('option',{name:'Café Notes',exact:true}).count()===0,'no child leakage');
    await page.screenshot({path:${JSON.stringify(join(evidence, 'submenu-root-dark.png'))}});
    await page.getByRole('option',{name:'More Tools',exact:true}).click();
    await page.getByRole('option',{name:'Café Notes',exact:true}).waitFor();
    check(await page.evaluate(()=>window.proof.openCount===1),'one lazy open');
    const search=page.locator('[data-slot="action-panel"] input[role="combobox"]');await search.fill('東京');
    await page.waitForFunction(()=>window.proof.events.some(event=>event.kind==='submenuSearchChanged'&&event.value==='東京'));
    await page.waitForFunction(()=>document.querySelector('[role="listbox"][aria-label="Available Actions"]')?.getAttribute('aria-busy')==='false');
    await page.getByRole('option',{name:'東京 Search',exact:true}).waitFor();check(await search.inputValue()==='東京','query survives callback patches');
    await page.screenshot({path:${JSON.stringify(join(evidence, 'submenu-search-dark.png'))}});
    await search.press('Escape');await page.getByRole('option',{name:'Advanced Tools',exact:true}).click();
    await page.getByRole('option',{name:'Résumé Builder',exact:true}).waitFor();
    check(await page.evaluate(()=>window.proof.openCount===1),'no callback on callback-free nested submenu');
    await page.screenshot({path:${JSON.stringify(join(evidence, 'submenu-nested-dark.png'))}});
    await page.getByRole('option',{name:'Résumé Builder',exact:true}).click();
    await page.waitForFunction(()=>window.proof.events.some(event=>event.kind==='action'&&event.eventId==='action-3'));
    check(await page.getByRole('button',{name:'Actions',exact:true}).getAttribute('aria-expanded')==='false','child action closes the panel');
    await page.getByRole('button',{name:'Actions',exact:true}).click();await page.getByRole('option',{name:'Loading Tools',exact:true}).click();
    check(await page.getByRole('button',{name:'Back',exact:true}).evaluate(element=>element===document.activeElement),'empty non-searchable submenu focuses Back');
    await page.screenshot({path:${JSON.stringify(join(evidence, 'submenu-loading-dark.png'))}});
    await page.getByRole('button',{name:'Back',exact:true}).press('Escape');
    check(await page.getByRole('option',{name:'Loading Tools',exact:true}).count()===1,'Escape leaves empty submenu');
    const result=await page.evaluate(()=>({events:window.proof.events,openCount:window.proof.openCount,currentRevision:window.proof.currentRevision,errors:window.proof.errors}));
    check(errors.length===0&&result.errors.length===0&&network.length===0,JSON.stringify({errors,fixture:result.errors,network}));
    await page.evaluate(()=>window.proof.dispose());return {facts,result,errors,network,mode:'isolated renderer; no installed or native proof'};
  }`)
  await writeFile(join(evidence, 'result.txt'), output)
  for (const name of scene?.files ?? ['submenu-root-dark.png', 'submenu-search-dark.png', 'submenu-nested-dark.png', 'submenu-loading-dark.png']) {
    const png = await readFile(join(evidence, name)); assert.equal(png.readUInt32BE(16), 3024); assert.equal(png.readUInt32BE(20), 1898)
  }
  await writeFile(join(evidence, 'artifact.json'), JSON.stringify({ session, rootPid: process.pid, mode: 'isolated renderer', homePreserved: env.HOME === process.env.HOME, browser: 'msedge', mockKeychain: true, bundleSha256: createHash('sha256').update(js).digest('hex') }, null, 2))
} finally {
  try { await cli('close') } catch (error) { closeError = String(error) }
  server.closeAllConnections()
  if (listening) await new Promise(resolve => server.close(resolve))
  stop()
  let residue = []
  for (let attempt = 0; attempt < 20; attempt++) {
    const rows = await readFocusProofProcessSnapshot()
    residue = rows.filter(row => observed.get(row.pid)?.command === row.command || row.command.includes(session) || row.command.includes(profile))
    if (!residue.length) break
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  let socketRemoved = false
  if (!residue.length) {
    const current = await stat(socketRoot)
    assert.ok(current.dev === socketIdentity.dev && current.ino === socketIdentity.ino && current.uid === socketIdentity.uid && await realpath(socketRoot) === socketRoot, 'The socket root still has its created identity')
    await rm(socketRoot, { recursive: true }); socketRemoved = true
    for (const path of [profile, env.PWTEST_DAEMON_SESSION_DIR, env.TMPDIR, configuration, join(evidence, 'fixture.js')]) {
      await rm(path, { recursive: true, force: true })
      await assert.rejects(lstat(path), { code: 'ENOENT' })
    }
  }
  await writeFile(join(evidence, 'cleanup.json'), JSON.stringify({ session, socketRoot, socketRemoved, rootPid: process.pid, observed: [...observed.values()], residue, serverClosed: !server.listening, closeError: closeError ?? null }, null, 2))
  assert.deepEqual(residue, [], 'The owned browser/daemon process tree must stop')
  if (closeError) throw new Error(closeError)
}
