// Private renderer-only Raycast Grid/Detail proof. Never launches an app or changes a product build.
// Reuses the existing Tailwind builder, owned-CDP binding, geometry and PNG validators.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { deflateSync } from 'node:zlib'
import { build, stop } from 'esbuild'
import { buildTailwindCss } from './tailwind.mjs'
import { pngDimensions, resolvePlaywrightBinding, validateState } from './capture-tocktutor.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (root, name, value) => writeFileSync(join(root, name), typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2), { mode: 0o600, flag: 'wx' })
const runtimeInputs = ['src/user-raycast-grid-content.ts', 'src/user-raycast-image-assets.ts', 'src/user-raycast-svg.ts', 'src/user-raycast-svg-content.ts', 'src/trusted-raycast-compat-api.ts', 'src/user-raycast-child.ts', 'src/user-raycast-manager.ts', 'src/user-raycast-renderer.ts', 'tests/user-raycast-grid-content.test.ts', 'tests/user-raycast-grid-images.test.ts', 'tests/user-raycast-svg.test.ts', 'tests/user-raycast-build.test.ts', 'tests/user-raycast-runtime.test.ts', 'scripts/user-raycast-build.mjs', 'scripts/user-raycast-grid-proof.mjs'].map(name => join(repo, name))
// Original geometric fixture, not imported extension artwork. Standard PNG chunks keep it dependency-free.
const artwork = accent => {
  const width = 120, height = 80, pixels = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const offset = y * (width * 4 + 1) + 1 + x * 4
    const shape = x > 8 && x < 112 && y > 8 && y < 72, inset = x > 30 && x < 90 && y > 22 && y < 58
    pixels.set(inset ? [245, 247, 250, 255] : shape ? [...accent, 255] : [30, 34, 43, 255], offset)
  }
  const chunk = (name, payload) => {
    const type = Buffer.from(name), length = Buffer.alloc(4), checksum = Buffer.alloc(4)
    length.writeUInt32BE(payload.length); let crc = 0xffffffff
    for (const byte of Buffer.concat([type, payload])) { crc ^= byte; for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0) }
    checksum.writeUInt32BE((crc ^ 0xffffffff) >>> 0); return Buffer.concat([length, type, payload, checksum])
  }
  const header = Buffer.alloc(13); header.writeUInt32BE(width); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
  return `data:image/png;base64,${png.toString('base64')}`
}
const sourcePins = scope => {
  const inputs = scope.previewDetail === true ? [...runtimeInputs, ...['tests/user-raycast-detail-api.test.ts', 'tests/user-raycast-detail-limits.test.ts', 'tests/user-raycast-detail-renderer.test.ts', 'tests/user-raycast-detail-proof.test.ts'].map(name => join(repo, name))] : runtimeInputs
  const pins = scope.sourceReadonlyPins.filter(pin => inputs.includes(pin.path))
  assert.equal(new Set(pins.map(pin => pin.path)).size, inputs.length, 'Freeze every current preview source, test and proof/build helper')
  return pins.map(pin => {
    const actual = hash(readFileSync(pin.path)); assert.equal(actual, pin.sha256, `Frozen input changed: ${pin.path}`)
    return { path: pin.path, sha256: actual }
  })
}
const budget = scope => assert.ok(Date.now() + 15000 < scope.workEnd, 'No approved work headroom')

export async function prepareGridPreview(root, scope) {
  budget(scope); sourcePins(scope)
  const scene = join(root, `scene-${Date.now()}-${process.pid}`); assert.equal(existsSync(scene), false); mkdirSync(scene, { mode: 0o700 })
  const require = createRequire(join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json'))
  const react = pathToFileURL(require.resolve('react')).href
  const hooks = registerHooks({ resolve(specifier, context, next) { return specifier === 'react' ? { url: react, shortCircuit: true } : next(specifier, context) } })
  const api = await import('../src/trusted-raycast-compat-api.ts').finally(() => hooks.deregister())
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID; process.env.TOCKTEAM_USER_RAYCAST_ID = 'grid-colors'
  const tile = (id, title, content, subtitle) => {
    const element = api.Grid.Item({ id, title, content, subtitle })
    return { type: String(element.type), props: Object.fromEntries(Object.entries(element.props).filter(([, value]) => value === null || ['string', 'number', 'boolean'].includes(typeof value))), children: [] }
  }
  let tree
  try {
    tree = { type: 'root', props: {}, children: [{ type: 'raycast-grid', props: { columns: 4, aspectRatio: '4/3', inset: 'md' }, children: [
      tile('literal', 'Literal Color', { value: { color: '#e35b63' }, tooltip: '<img src="https://example.invalid/" onerror="alert(1)">' }, 'Literal Tooltip · 10% Inset'),
      tile('dynamic', 'Appearance-Aware Color', { color: { light: '#258754', dark: '#647ee5', adjustContrast: false } }, 'Dark Blue · Light Green'),
      tile('alpha', 'Transparent Color', { color: 'rgb(221 149 68 / 70%)' }, 'RGB with Alpha'),
      tile('primary', 'Primary Text Color', { color: api.Color.PrimaryText }, 'Inherited Application Color'),
      { type: 'raycast-section', props: { title: 'Section Insets', columns: 4, aspectRatio: '16/9', inset: 'sm' }, children: [
        tile('secondary', 'Secondary Text Color', { color: api.Color.SecondaryText }, 'Semantic Color · 5% Inset'),
        tile('named', 'Named Color', { color: 'rebeccapurple' }, 'Section Aspect Ratio · 16:9'),
      ] },
    ] }] }
    if (scope.previewImages === true) {
      const { canonicalUserRaycastSVG } = scope.previewSVG === true ? await import('../src/user-raycast-svg.ts') : {}
      const vector = accent => canonicalUserRaycastSVG(`data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><defs><linearGradient id="paint"><stop offset="0" stop-color="rgb(${accent.join(' ')})"/><stop offset="1" stop-color="rgb(${accent.join(' ')})"/></linearGradient><path id="shape" d="M9 9H112V72H9Z"/></defs><rect width="120" height="80" fill="rgb(30 34 43)"/><use href="#shape" fill="url(#paint)"/><rect x="31" y="23" width="59" height="35" fill="rgb(245 247 250)"/></svg>`).toString('base64')}`)
      const picture = scope.previewSVG === true ? vector : artwork
      const source = { dark: picture([100, 126, 229]), light: picture([37, 135, 84]) }, grid = tree.children[0]
      const format = scope.previewSVG === true ? 'SVG' : 'PNG'
      grid.children.splice(2, 2,
        tile('contain', scope.previewSVG === true ? 'Vector Artwork' : 'Raster Artwork', { source }, `120 × 80 ${format} · Grid Fit`),
        tile('fill', 'Appearance-Aware Artwork', { source }, `120 × 80 ${format} · Grid Fit`))
      grid.children.at(-1).children.push(
        tile('masked', 'Circle Mask', { source, mask: api.Image.Mask.Circle }, 'Live Appearance · Circle'),
        tile('rounded', 'Rounded Mask', { value: { source, mask: api.Image.Mask.RoundedRectangle }, tooltip: 'Original Geometric Artwork' }, 'Live Appearance · Rounded'))
      grid.props.fit = 'contain'; grid.children.at(-1).props.fit = 'contain'
    }
    if (scope.previewDetail === true) {
      let action = 0
      const project = element => ({ type: String(element.type), props: { ...Object.fromEntries(Object.entries(element.props).filter(([key, value]) => key !== 'children' && (value === null || ['string', 'number', 'boolean'].includes(typeof value)))), ...(typeof element.props.onAction === 'function' ? { actionEventId: `action-${action++}` } : {}) }, children: [element.props.children].flat().filter(child => child != null).map(child => typeof child === 'string' ? child : project(child)) })
      const metadata = api.Detail.Metadata({ children: [api.Detail.Metadata.Label({ title: 'Callback State', text: 'Private First-Party Fixture' }), api.Detail.Metadata.Label({ title: 'Literal Label', text: '<script>Not Executable</script>' }), api.Detail.Metadata.Separator({}), api.Detail.Metadata.TagList({ title: 'Tags', children: [api.Detail.Metadata.TagList.Item({ text: 'Count Tag', onAction() {} }), api.Detail.Metadata.TagList.Item({ text: 'Retry Tag', onAction() {} }), api.Detail.Metadata.TagList.Item({ text: 'Static <b>Tag</b>' })] })] })
      tree = { type: 'root', props: {}, children: [project(api.Detail({ markdown: 'Tag activations: 0\nRetry attempts: 0', metadata, actions: api.ActionPanel({ children: [api.Action({ title: 'Show Item Detail', onAction() {} })] }) }))] }
    }
  } finally { if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = previous }
  const fixture = scope.previewDetail === true ? detailFixture(tree) : `import { createUserRaycastView } from './src/user-raycast-renderer.ts';
const tree=${JSON.stringify(tree)}; let listener, revision=-1;
const proof=window.gridColorProof={events:[],tree,mode:'isolated-grid-component',disposed:false};
const emit=next=>listener?.({type:++revision?'patch':'ready',extensionId:'grid-colors',sessionId:'fixture-session',revision,root:next});
const bridge={userRaycastState:async()=>({installed:true,enabled:true,digest:'a'.repeat(64),hasPrevious:false}),userRaycastOpen:async()=>emit(tree),userRaycastClose:async()=>{},userRaycastEvent:async event=>{proof.events.push(event)},onUserRaycastView:fn=>{listener=fn;return()=>{listener=undefined}}};
const view=createUserRaycastView(document,bridge,()=>{proof.closed=true});document.querySelector('main').append(view.element);
proof.dispose=()=>{view.dispose();proof.disposed=true};proof.patch=emit;
document.body.dataset.proofMode=proof.mode;`
  let result
  try { result = await build({ stdin: { contents: fixture, resolveDir: repo, loader: 'ts' }, bundle: true, format: 'iife', platform: 'browser', write: false, metafile: true }) }
  finally { stop() }
  const inputPins = Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => {
    const path = resolve(repo, name), bytes = readFileSync(path); return { path, sha256: hash(bytes), bytes: bytes.length }
  })
  const css = await buildTailwindCss(repo, [{ base: join(repo, 'src'), pattern: 'user-raycast-renderer.ts', negated: false }])
  for (const utility of scope.previewDetail === true ? ['.bg-surface', '.text-foreground', '.border-border', '.rounded-md', '.flex-wrap'] : ['.p-2', 'background-color:var(--dsw-alias-bg-layer-3,color-mix(', '.text-accent-foreground', '.grid{display:grid}', '.box-border', '.w-full']) assert.ok(css.includes(utility), `Renderer-only CSS discovery: ${utility}`)
  const themePath = join(repo, '.stage/dsh-runtime/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js')
  const themeBytes = readFileSync(themePath), themeSheets = [...themeBytes.toString().matchAll(/^\s*var \w+_css_default = (".*");$/gm)].map(([, literal]) => JSON.parse(literal))
  assert.equal(themeSheets.length, 6, 'Require all six actual staged DSH theme sheets')
  const runtime = JSON.parse(readFileSync(join(repo, '.stage/dsh-runtime/package.json'), 'utf8'))
  const pin = JSON.parse(readFileSync(join(repo, 'dsh-source.json'), 'utf8')); assert.equal(runtime.version, pin.version, 'Staged runtime must match the DSH pin')
  save(scene, 'fixture.js', Buffer.from(result.outputFiles[0].contents)); save(scene, 'theme.css', themeSheets.join('\n') + '\n' + css)
  const title = scope.previewDetail === true ? 'Detail Tag Callback Preview' : 'Grid Artwork Preview'
  save(scene, 'fixture.html', `<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self' data:; img-src 'self' data:; connect-src 'none'"><title>${title}</title><link rel="icon" href="data:,"><link rel="stylesheet" href="./theme.css"></head><body data-ds-dark-theme class="m-0 bg-background text-foreground"><h1 class="m-0 p-4 text-base font-semibold">${title}</h1><p class="m-0 p-4 text-sm text-muted-foreground">${scope.previewDetail === true ? 'Isolated Detail controls with simulated first-party handlers. Markdown, images and native effects are not included.' : scope.previewSVG === true ? 'Isolated passive SVG and color preview. Original geometric artwork; no external resources or native symbols.' : scope.previewImages === true ? 'Isolated raster and color preview. Original geometric artwork; no remote images or native symbols.' : 'Isolated color-content preview. Images and automatic contrast adjustment are not included.'}</p><main></main><script src="./fixture.js"></script></body></html>`)
  const files = ['fixture.js', 'theme.css', 'fixture.html'].map(name => { const bytes = readFileSync(join(scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  sourcePins(scope); budget(scope)
  const prepared = { producer: { pid: process.pid, ppid: process.ppid }, scene: realpathSync(scene), previewDetail: scope.previewDetail === true, previewImages: scope.previewImages === true, previewSVG: scope.previewSVG === true, files, inputPins, publicApiProjection: tree, theme: { path: themePath, sha256: hash(themeBytes), sheets: 6, stagedDSH: runtime.version, pinnedDSH: pin.version }, CSSDiscovery: 'src/user-raycast-renderer.ts only', sourcePins: sourcePins(scope), browserReactImports: false, extensionCodeExecuted: false }
  save(root, 'prepared.json', prepared)
  console.log(JSON.stringify({ prepared: join(root, 'prepared.json'), files, browserInputs: inputPins.length, theme: prepared.theme }))
}

function detailFixture(tree) {
  return `import { createUserRaycastView } from './src/user-raycast-renderer.ts';
const base=${JSON.stringify(tree)}; let listener,revision=-1,pending,attempts=0,screen='standalone';
const counts={standalone:0,first:0,second:0},proof=window.detailTagProof={events:[],mode:'isolated-detail-component',disposed:false,counts};
const detail=(key='standalone')=>{const node=structuredClone(base.children[0]);node.props.markdown='Tag activations: '+counts[key]+'\\nRetry attempts: '+attempts;const tags=node.children[0].children.at(-1).children;tags[0].props.actionEventId=key==='first'?'action-10':key==='second'?'action-20':'action-0';if(key!=='standalone')node.children.splice(1);return node};
const current=()=>screen==='standalone'?{type:'root',props:{},children:[detail()]}:{type:'root',props:{navigationKey:1,navigationDepth:1,navigationEventId:'back'},children:[{type:'raycast-list',props:{isShowingDetail:true},children:['first','second'].map(id=>({type:'raycast-list-item',props:{id,title:id==='first'?'First Item':'Second Item'},children:[detail(id)]}))}]};
const emit=()=>listener?.({type:++revision?'patch':'ready',extensionId:'detail-tags',sessionId:'fixture-session',revision,root:current()});
const outcome=e=>listener?.({type:'outcome',extensionId:'detail-tags',sessionId:e.sessionId,revision:e.revision,eventId:e.eventId,succeeded:true,message:''});
proof.patchCurrent=emit;proof.complete=()=>{if(!pending)throw Error('No pending fixture callback');const value=pending;pending=undefined;counts[value.key]++;emit();outcome(value.event);value.resolve()};
const bridge={userRaycastState:async()=>({installed:true,enabled:true,digest:'a'.repeat(64),hasPrevious:false}),userRaycastOpen:async()=>emit(),userRaycastClose:async()=>{},onUserRaycastView:fn=>{listener=fn;return()=>{listener=undefined}},userRaycastEvent:async event=>{
 if(event.sessionId!=='fixture-session'||event.revision!==revision)throw Error('Stale fixture event');proof.events.push(event);
 if(event.eventId==='back'&&screen==='items'){screen='standalone';emit();outcome(event);return}
 if(event.eventId==='action-2'&&screen==='standalone'){screen='items';emit();outcome(event);return}
 if(event.eventId==='action-1'){attempts++;emit();if(attempts===1)throw Error('Fixture Retry Failure');outcome(event);return}
 const key=event.eventId==='action-0'&&screen==='standalone'?'standalone':event.eventId==='action-10'&&screen==='items'?'first':event.eventId==='action-20'&&screen==='items'?'second':undefined;
 if(!key||pending)throw Error('Retired or duplicate fixture callback');await new Promise(resolve=>{pending={event,key,resolve}});
}};
const view=createUserRaycastView(document,bridge,()=>{proof.closed=true});document.querySelector('main').append(view.element);proof.dispose=()=>{view.dispose();proof.disposed=true};document.body.dataset.proofMode=proof.mode;`
}

/** Main-module adapter for extended_display; the run-specific entry contains only this input path. */
export async function openGridPreview(input) {
  assert.ok(isAbsolute(input))
  const root = realpathSync(input), prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
  const scope = JSON.parse(readFileSync(join(root, 'scope.json'), 'utf8')); budget(scope); sourcePins(scope)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const { app, BrowserWindow } = await import('electron')
  await app.whenReady()
  const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href
  const window = new BrowserWindow({ show: false, width: 1512, height: 949, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  window.webContents.session.setPermissionCheckHandler(() => false)
  window.webContents.on('will-navigate', (event, target) => { if (target !== url) event.preventDefault() })
  app.on('window-all-closed', () => app.quit())
  await window.loadURL(url); window.showInactive()
}

export async function captureGridPreview(root, scope) {
  if (scope.previewDetail === true) return captureDetailPreview(root, scope)
  const plan = JSON.parse(readFileSync(join(root, 'plan.json'), 'utf8')), prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
  budget(scope); sourcePins(scope)
  assert.ok(plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid) && Number.isSafeInteger(plan.owned.displayId))
  const endpoint = new URL(plan.owned.cdpEndpoint); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.search && !endpoint.hash && !endpoint.username && !endpoint.password)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < scope.workEnd && plan.captureDeadline - plan.launchedAt <= 420000)
  assert.ok(isAbsolute(prepared.scene) && relative(realpathSync(root), prepared.scene).startsWith('scene'))
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], requests = [], witnesses = [], observations = []
  const output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: `${prepared.previewSVG ? 'Passive-SVG-and-color' : prepared.previewImages ? 'Raster-and-color' : 'Color-only'} inert renderer preview; emulated CSS geometry, not full-app/Host transport/SDK/installed/native or human acceptance`, owned: plan.owned, sourcePins: sourcePins(scope), prepared, playwrightBinding: binding.proof, errors, requests, witnesses, observations, cleanupPending: true, captureChecksPassed: false, publication: false }
  let browser, cdp, page, deadline, failure
  const checkBudget = () => assert.ok(Date.now() < plan.captureDeadline, 'Preview deadline exceeded')
  const sample = () => page.evaluate(async () => {
    await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    await Promise.all([...document.querySelectorAll('[data-slot="grid-content"] img')].map(image => image.decode()))
    const rect = el => { const b = el.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height, bottom: b.bottom } }
    const rows = [...document.querySelectorAll('[data-item-id]')].map(row => {
      const content = row.querySelector('[data-slot="grid-content"]'), swatch = content?.querySelector('[role="img"], img'), title = row.querySelector('[data-slot="item-title"]'), image = content?.querySelector('img')
      let pixels
      if (image) { const canvas = document.createElement('canvas'); canvas.width = 120; canvas.height = 80; const context = canvas.getContext('2d'); context.drawImage(image, 0, 0, 120, 80); pixels = [[16, 16], [60, 40], [2, 2]].map(([x, y]) => [...context.getImageData(x, y, 1, 1).data]) }
      return { id: row.dataset.itemId, row: rect(row), content: content && rect(content), swatch: swatch && rect(swatch), title: title && rect(title), padding: content && parseFloat(getComputedStyle(content).paddingTop), aspectRatio: content?.style.aspectRatio, color: swatch && getComputedStyle(swatch).backgroundColor, tooltip: swatch?.title, image: image && { complete: image.complete, naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight, source: image.src, fit: image.style.objectFit, mask: image.style.borderRadius, clip: image.style.clipPath, pixels }, visible: row.getBoundingClientRect().bottom > 0 && row.getBoundingClientRect().top < innerHeight }
    })
    const reference = document.createElement('div'); reference.style.backgroundColor = 'var(--dsw-alias-label-secondary)'; document.body.append(reference); const secondary = getComputedStyle(reference).backgroundColor; reference.remove()
    return { geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, fontsReady: document.fonts.status === 'loaded', route: location.pathname, mode: document.body.dataset.proofMode, text: document.body.innerText, rows, secondary, selected: document.querySelector('[data-item-id][aria-selected="true"]')?.getAttribute('data-item-id'), focused: document.activeElement?.getAttribute('data-item-id'), activeHTML: document.querySelector('main iframe, main svg, main script, main img:not([data-grid-image-light])') !== null }
  })
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    deadline = setTimeout(() => { void browser.close().catch(() => {}) }, plan.captureDeadline - Date.now())
    const pages = browser.contexts().flatMap(context => context.pages()); page = pages.find(p => p.url() === pathToFileURL(join(prepared.scene, 'fixture.html')).href)
    assert.ok(page, 'Only the owned fixture page may be controlled'); page.setDefaultTimeout(10000)
    page.on('pageerror', e => errors.push(String(e))); page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) }); page.on('requestfailed', r => requests.push({ url: r.url(), error: r.failure()?.errorText }))
    const resourceTasks = []; page.on('response', response => {
      if (response.url() !== pathToFileURL(join(prepared.scene, 'fixture.js')).href) return
      resourceTasks.push(response.body().then(bytes => { witnesses.push({ url: response.url(), sha256: hash(bytes), bytes: bytes.length }); assert.equal(hash(bytes), prepared.files.find(f => f.name === 'fixture.js').sha256) }).catch(e => errors.push(String(e))))
    })
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'load' }); await page.locator('[data-user-raycast-action="open"]').click(); await page.locator('[data-slot="grid-content"]').first().waitFor(); await Promise.all(resourceTasks)
    assert.equal(witnesses.length, 1, 'Observe the exact full built JavaScript bytes after reload')
    await page.locator('[data-item-id="literal"]').focus()
    const dark = await sample(); observations.push({ appearance: 'dark', state: dark })
    validateState(dark, { route: new URL(page.url()).pathname, mode: 'isolated-grid-component', text: ['Literal Color', 'Section Insets'] })
    assert.equal(dark.activeHTML, false); assert.equal(dark.rows.length, prepared.previewImages ? 8 : 6)
    for (const row of dark.rows) {
      assert.ok(row.content && row.swatch && row.title); const ratio = ['secondary', 'named', 'masked', 'rounded'].includes(row.id) ? 16 / 9 : 4 / 3
      assert.ok(Math.abs(row.content.width / row.content.height - ratio) < 0.01, 'Native content aspect ratio: ' + JSON.stringify(row))
      assert.ok(row.swatch.width > 100 && row.swatch.height > 30 && Math.abs(row.swatch.width - (row.content.width - 2 * row.padding)) < 2 && Math.abs(row.swatch.height - (row.content.height - 2 * row.padding)) < 2, 'Native tile-sized swatch/inset: ' + JSON.stringify(row))
      assert.ok(row.title.y >= row.content.bottom, 'Captions belong outside content: ' + JSON.stringify(row))
    }
    assert.equal(dark.rows.find(r => r.id === 'secondary').color, dark.secondary, 'SecondaryText must use the actual semantic color, not an unresolved transparent variable')
    assert.equal(dark.rows.find(r => r.id === 'literal').tooltip, '<img src="https://example.invalid/" onerror="alert(1)">')
    assert.equal(dark.rows.find(r => r.id === 'dynamic').color, 'rgb(100, 126, 229)')
    if (prepared.previewImages) for (const id of ['contain', 'fill', 'masked', 'rounded']) {
      const image = dark.rows.find(row => row.id === id).image
      assert.ok(image?.complete && image.naturalWidth === 120 && image.naturalHeight === 80, `Decoded owned ${prepared.previewSVG ? 'SVG' : 'PNG'}: ${id}`)
      assert.equal(image.fit, 'contain')
      assert.equal(image.mask, id === 'masked' ? '50%' : id === 'rounded' ? '12%' : '')
      if (id === 'masked') assert.ok(['circle(closest-side)', 'circle()'].includes(image.clip), 'Chromium may serialize the default closest-side radius as circle()')
      else assert.equal(image.clip, '')
      assert.deepEqual(image.pixels, [[100, 126, 229, 255], [245, 247, 250, 255], [30, 34, 43, 255]], 'Native decoding must paint the original shapes and local SVG references')
    }
    if (prepared.previewImages) {
      await page.evaluate(() => { const proof = window.gridColorProof; proof.tree.children[0].props.fit = 'fill'; proof.patch(proof.tree) })
      const filled = await sample(); observations.push({ appearance: 'dark-fill', state: filled })
      for (const id of ['contain', 'fill']) assert.equal(filled.rows.find(row => row.id === id).image.fit, 'cover')
      for (const id of ['masked', 'rounded']) assert.equal(filled.rows.find(row => row.id === id).image.fit, 'contain', 'Section override remains contained')
      await page.locator('[data-item-id="literal"]').focus()
    }
    await page.evaluate(() => { document.documentElement.style.colorScheme = 'light'; document.body.removeAttribute('data-ds-dark-theme') }); await page.emulateMedia({ colorScheme: 'dark' })
    const light = await sample(); observations.push({ appearance: 'light-app/dark-system', state: light })
    assert.equal(light.rows.find(r => r.id === 'dynamic').color, 'rgb(37, 135, 84)'); assert.equal(light.focused, 'literal'); assert.equal(light.rootSkin, null); assert.equal(light.bodySkin, null)
    assert.equal(light.rows.find(r => r.id === 'secondary').color, light.secondary, 'SecondaryText must follow the application’s light semantic color')
    if (prepared.previewImages) for (const id of ['contain', 'fill', 'masked', 'rounded']) {
      assert.notEqual(light.rows.find(row => row.id === id).image.source, dark.rows.find(row => row.id === id).image.source)
      assert.deepEqual(light.rows.find(row => row.id === id).image.pixels, [[37, 135, 84, 255], [245, 247, 250, 255], [30, 34, 43, 255]])
    }
    await page.evaluate(() => { document.documentElement.style.colorScheme = 'dark'; document.body.setAttribute('data-ds-dark-theme', '') }); await page.emulateMedia({ colorScheme: 'light' })
    const opposite = await sample(); observations.push({ appearance: 'dark-app/light-system', state: opposite }); assert.equal(opposite.rows.find(r => r.id === 'dynamic').color, 'rgb(100, 126, 229)')
    assert.equal(opposite.rows.find(r => r.id === 'secondary').color, opposite.secondary, 'SecondaryText must follow the application’s dark semantic color')
    await page.locator('[data-item-id="literal"]').press('ArrowRight'); assert.equal(await page.locator('[data-item-id][aria-selected="true"]').getAttribute('data-item-id'), 'dynamic')
    await page.emulateMedia({ colorScheme: 'dark' }); await page.locator('[data-item-id="literal"]').click(); await page.locator('[data-item-id="literal"]').focus()
    await page.locator('[data-item-id="secondary"]').scrollIntoViewIfNeeded()
    const visible = await sample(); assert.ok(visible.rows.every(row => row.visible), 'All artwork tiles must be visible in the final view')
    assert.ok(visible.rows.find(row => row.id === 'secondary').title.bottom <= 949, 'The corrected tile caption must be visible')
    assert.deepEqual(errors, []); assert.deepEqual(requests, []); proof.captureChecksPassed = true
  } catch (error) { failure = String(error); proof.failure = failure }
  finally {
    if (page && cdp) try {
      checkBudget(); const state = await sample(); validateState(state, { route: new URL(page.url()).pathname, mode: 'isolated-grid-component', text: ['Literal Color'] })
      const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'); assert.deepEqual(pngDimensions(png), [3024, 1898]); assert.ok(png.length <= 8 * 1024 * 1024)
      const file = failure ? 'grid-artwork-failure.png' : prepared.previewSVG ? 'grid-vector-preview.png' : prepared.previewImages ? 'grid-artwork-preview.png' : 'grid-color-preview.png'; save(output, file, png); proof.capture = { file, sha256: hash(png), bytes: png.length, pixels: pngDimensions(png), state, rendererGeometryEmulated: true, nativeAcceptance: false }
    } catch (error) { proof.captureFailure = String(error); proof.captureChecksPassed = false }
    clearTimeout(deadline); await cdp?.detach().catch(e => errors.push(String(e))); await browser?.close().catch(e => errors.push(String(e))); sourcePins(scope)
    proof.captureChecksPassed = proof.captureChecksPassed && errors.length === 0 && requests.length === 0; proof.finishedAt = Date.now(); save(output, 'proof.json', proof)
  }
  console.log(JSON.stringify({ output, captureChecksPassed: proof.captureChecksPassed, failure: proof.failure, captureFailure: proof.captureFailure, cleanupPending: true })); if (!proof.captureChecksPassed) process.exitCode = 1
}

async function captureDetailPreview(root, scope) {
  const plan = JSON.parse(readFileSync(join(root, 'plan.json'), 'utf8')), prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
  budget(scope); sourcePins(scope)
  assert.ok(plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid) && plan.owned.rootPid > 1 && Number.isSafeInteger(plan.owned.displayId) && plan.owned.displayId > 0, 'An owned extended_display receipt is required')
  const endpoint = new URL(plan.owned.cdpEndpoint)
  assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.search && !endpoint.hash && !endpoint.username && !endpoint.password)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < scope.workEnd && plan.captureDeadline - plan.launchedAt <= 420000)
  assert.ok(isAbsolute(prepared.scene) && relative(realpathSync(root), prepared.scene).startsWith('scene'))
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], requests = [], unexpectedRequests = [], witnesses = [], observations = []
  const output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: 'Detail Tag renderer-only preview with simulated first-party handlers; not real child/Host/full-app/SDK/installed/native-effect or human acceptance', owned: plan.owned, prepared, sourcePins: sourcePins(scope), playwrightBinding: binding.proof, errors, requests, unexpectedRequests, witnesses, observations, cleanupPending: true, captureChecksPassed: false, publication: false }
  let browser, cdp, page, deadline, failure
  const sample = () => page.evaluate(async () => {
    await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const detail = document.querySelector('[aria-label="Extension Detail"]'), metadata = detail?.querySelector('[aria-label="Detail Metadata"]'), rect = el => { const r = el.getBoundingClientRect(); return { x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom } }
    return { geometry:[innerWidth,innerHeight,devicePixelRatio],colorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,fontsReady:document.fonts.status==='loaded',route:location.pathname,mode:document.body.dataset.proofMode,text:document.body.innerText,activeHTML:document.querySelector('main script,main img,main iframe,main svg,main a')!==null,counts:{...window.detailTagProof.counts},events:window.detailTagProof.events.map(event=>({...event})),controls:[...metadata.querySelectorAll('button')].map(button=>({text:button.textContent,disabled:button.disabled,type:button.type,tabIndex:button.tabIndex,bounds:rect(button),focused:document.activeElement===button,outline:getComputedStyle(button).outlineWidth})),staticTag:metadata.querySelector('[role="listitem"]:not(:has(button))')?.textContent,detailBounds:rect(detail),metadataBounds:rect(metadata),selected:document.querySelector('[data-item-id][aria-selected="true"]')?.dataset.itemId??null }
  })
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout:10000 }); deadline=setTimeout(()=>{void browser.close().catch(()=>{})},plan.captureDeadline-Date.now())
    const url=pathToFileURL(join(prepared.scene,'fixture.html')).href
    page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url()===url);assert.ok(page,'Only the owned fixture page may be controlled');page.setDefaultTimeout(10000)
    page.on('pageerror',error=>errors.push(String(error)));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});page.on('requestfailed',request=>requests.push({url:request.url(),error:request.failure()?.errorText}))
    page.on('request',request=>{if(!prepared.files.some(file=>request.url()===pathToFileURL(join(prepared.scene,file.name)).href)&&!request.url().startsWith('data:'))unexpectedRequests.push(request.url())})
    const resourceTasks=[];page.on('response',response=>{if(response.url()!==pathToFileURL(join(prepared.scene,'fixture.js')).href)return;resourceTasks.push(response.body().then(bytes=>{witnesses.push({url:response.url(),sha256:hash(bytes),bytes:bytes.length});assert.equal(hash(bytes),prepared.files.find(file=>file.name==='fixture.js').sha256)}).catch(error=>errors.push(String(error))))})
    cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false});await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await page.reload({waitUntil:'load'})
    await page.locator('[data-user-raycast-action="open"]').click();await page.getByRole('button',{name:'Count Tag',exact:true}).waitFor();await Promise.all(resourceTasks);assert.equal(witnesses.length,1)
    const tag=()=>page.getByRole('button',{name:'Count Tag',exact:true}), retry=()=>page.getByRole('button',{name:'Retry Tag',exact:true})
    await retry().focus();await retry().press('Shift+Tab');assert.equal(await tag().evaluate(button=>document.activeElement===button),true,'Native Tab order reaches the callback tag')
    await page.evaluate(()=>window.detailTagProof.patchCurrent());assert.equal(await tag().evaluate(button=>document.activeElement===button),true,'Current Tag focus survives a content-only patch')
    const initial=await sample();observations.push({phase:'standalone',state:initial});validateState(initial,{route:new URL(url).pathname,mode:'isolated-detail-component',text:['Tag activations: 0','Static <b>Tag</b>','<script>Not Executable</script>']});assert.equal(initial.activeHTML,false);assert.equal(initial.staticTag,'Static <b>Tag</b>');assert.ok(initial.controls.every(control=>control.type==='button'&&control.tabIndex===0))
    await tag().press('Enter');await page.waitForFunction(()=>window.detailTagProof.events.length===1);assert.equal(await tag().isDisabled(),true);await page.evaluate(()=>document.querySelector('[aria-label="Detail Metadata"] button').click());assert.equal((await sample()).events.length,1,'Pending native control cannot dispatch twice')
    await page.evaluate(()=>window.detailTagProof.complete());await page.waitForFunction(()=>window.detailTagProof.counts.standalone===1);assert.equal(await tag().isEnabled(),true)
    await retry().focus();await retry().press('Space');await page.getByRole('alert').filter({hasText:'Fixture Retry Failure'}).waitFor();assert.equal(await retry().isEnabled(),true);observations.push({phase:'recovered-failure',state:await sample()})
    await retry().press('Enter');await page.waitForFunction(()=>document.querySelector('[data-slot="detail-text"]').textContent.includes('Retry attempts: 2'));assert.equal(await retry().isEnabled(),true)
    await page.getByRole('button',{name:'Show Item Detail',exact:true}).click();await page.locator('[aria-label="Selected Item Detail"]').waitFor();assert.equal((await sample()).selected,'first');await page.evaluate(()=>{window.detailTagProof.retired=document.querySelector('[aria-label="Detail Metadata"] button')})
    await page.locator('[data-item-id="second"]').click();assert.equal((await sample()).selected,'second');const before=(await sample()).events.length;await page.evaluate(()=>window.detailTagProof.retired.click());assert.equal((await sample()).events.length,before,'Detached selected-row Tag never dispatches')
    await tag().focus();await tag().press('Space');await page.waitForFunction(()=>window.detailTagProof.events.at(-1)?.eventId==='action-20');assert.equal(await tag().isDisabled(),true);await page.evaluate(()=>window.detailTagProof.complete());await page.waitForFunction(()=>window.detailTagProof.counts.second===1);observations.push({phase:'selected-row',state:await sample()})
    await page.getByRole('button',{name:'Back',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[aria-label="Selected Item Detail"]')===null);await tag().focus()
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:480,height:949,deviceScaleFactor:2,mobile:false});const narrow=await sample();observations.push({phase:'narrow',state:narrow});assert.ok(narrow.controls.every(control=>control.bounds.right<=480),'Tags fit the narrow panel')
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false});await page.emulateMedia({colorScheme:'light'});const dark=await sample();observations.push({phase:'explicit-dark/light-system',state:dark});validateState(dark,{route:new URL(url).pathname,mode:'isolated-detail-component',text:['Tag activations: 1']});await page.emulateMedia({colorScheme:'dark'});await tag().focus()
    assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.deepEqual(unexpectedRequests,[]);proof.captureChecksPassed=true
  } catch(error) { failure=String(error);proof.failure=failure }
  finally {
    if(page&&cdp)try {
      assert.ok(Date.now()<plan.captureDeadline);const state=await sample();validateState(state,{route:new URL(page.url()).pathname,mode:'isolated-detail-component',text:['Tags']});const png=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64');assert.deepEqual(pngDimensions(png),[3024,1898]);assert.ok(png.length<=8*1024*1024);const file=failure?'detail-tag-failure.png':'detail-tag-preview.png';save(output,file,png);proof.capture={file,sha256:hash(png),bytes:png.length,pixels:pngDimensions(png),state,rendererGeometryEmulated:true,nativeEffectAcceptance:false};await page.evaluate(()=>window.detailTagProof.dispose());proof.disposed=await page.evaluate(()=>window.detailTagProof.disposed)
    } catch(error) { proof.captureFailure=String(error);proof.captureChecksPassed=false }
    clearTimeout(deadline);await cdp?.detach().catch(error=>errors.push(String(error)));await browser?.close().catch(error=>errors.push(String(error)));sourcePins(scope);proof.captureChecksPassed=proof.captureChecksPassed&&errors.length===0&&requests.length===0&&unexpectedRequests.length===0;proof.finishedAt=Date.now();save(output,'proof.json',proof)
  }
  console.log(JSON.stringify({output,captureChecksPassed:proof.captureChecksPassed,failure:proof.failure,captureFailure:proof.captureFailure,cleanupPending:true}));if(!proof.captureChecksPassed)process.exitCode=1
}

async function main() {
  const [mode, flag, input] = process.argv.slice(2); assert.ok(['prepare', 'capture'].includes(mode) && flag === '--evidence' && isAbsolute(input))
  const root = realpathSync(input), scope = JSON.parse(readFileSync(join(root, 'scope.json'), 'utf8'))
  if (mode === 'prepare') await prepareGridPreview(root, scope); else await captureGridPreview(root, scope)
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(error => { stop(); console.error(error); process.exitCode = 1 })
