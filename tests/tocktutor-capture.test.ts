import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { EventEmitter } from 'node:events'
// Runtime-loaded JavaScript CLI: no declaration/build artifacts are generated.
const { surfaces, selectSurfaces, validatePlan, validateState, pngDimensions, witnessClient, bootstrap, executeSurface, resolvePlaywrightBinding, classifyCaptureCancellation, collectClientResources, selectedNoteIsSaved }
  = await import(new URL('../scripts/capture-tocktutor.mjs', import.meta.url).href)
const { graphQueryScreenshots } = await import(new URL('../scripts/tocktutor-graph-queries-proof.mjs', import.meta.url).href)
type Surface = { id: string; files: string[] }

function savedTabs(tabs: { title: string | null; metadata?: string; dirty?: boolean }[]) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { configurable: true, value: {
    querySelectorAll: (selector: string) => {
      assert.equal(selector, '[role="tab"][aria-selected="true"]')
      return tabs.map(tab => ({
        getAttribute: (name: string) => name === 'title' ? tab.title : tab.metadata ?? null,
        innerText: `${tab.dirty ? '•' : ''}comparison.md`,
        querySelector: (marker: string) => { assert.equal(marker, '[aria-label="Unsaved"]'); return tab.dirty ? {} : null },
      }))
    },
  } })
  try { return selectedNoteIsSaved('comparison.md') }
  finally { if (prior) Object.defineProperty(globalThis, 'document', prior); else Reflect.deleteProperty(globalThis, 'document') }
}

test('save verification recognizes the exact selected path after button titles are blanked', () => {
  assert.equal(savedTabs([{ title: '', metadata: 'comparison.md' }]), true)
  assert.equal(savedTabs([{ title: 'comparison.md' }]), true)
  assert.equal(savedTabs([]), false)
  assert.equal(savedTabs([{ title: '', metadata: 'other.md' }]), false)
})

test('save verification rejects the aria-labeled dirty marker on any matching selected tab', () => {
  assert.equal(savedTabs([{ title: 'comparison.md', dirty: true }]), false)
  assert.equal(savedTabs([{ title: 'other.md' }, { title: 'comparison.md', dirty: true }]), false)
  assert.equal(savedTabs([{ title: 'comparison.md' }, { title: '', metadata: 'comparison.md', dirty: true }]), false)
})

test('startup byte witnessing drains admitted bodies and detaches before later scene responses', async () => {
  const page=new EventEmitter(),errors:unknown[]=[],origin='http://127.0.0.1:1234'
  let release!:(bytes:Buffer)=>void,lateReads=0
  const response=(body:()=>Promise<Buffer>,url=origin+'/plugins/')=>({url:()=>url,status:()=>200,headers:()=>({'content-type':'application/javascript'}),body})
  const witness=collectClientResources(page,origin,errors)
  page.emit('response',response(()=>new Promise<Buffer>(resolve=>{release=resolve})))
  const finishing=witness.finish()
  page.emit('response',response(async()=>{lateReads++;throw Error('transient scene target closed')}))
  release(Buffer.from('full startup bytes'))
  assert.deepEqual((await finishing).map((r:{bytes:Buffer})=>r.bytes.toString()),['full startup bytes'])
  assert.equal(lateReads,0);assert.deepEqual(errors,[])
  const startupErrors:{message:string}[]=[]
  const failing=collectClientResources(page,origin,startupErrors)
  page.emit('response',response(async()=>{throw Error('startup body missing')}))
  await failing.finish()
  assert.ok(startupErrors[0]);assert.match(startupErrors[0].message,/startup body missing/u)
})

test('capture accounts only for owned readonly cancellations during explicit note navigation', () => {
  const origin = 'http://127.0.0.1:43210'
  for (const path of ['listTree', 'previewAttachment']) for (const transition of ['open-note', 'create-note', 'save-note', 'restore-note']) {
    assert.equal(classifyCaptureCancellation(`${origin}/api/tocktutorWorkbench/${path}`, 'net::ERR_ABORTED', transition, origin), 'superseded-note-navigation-read')
  }
  for (const path of ['openDocument', 'links', 'outline', 'readDraft']) assert.equal(classifyCaptureCancellation(`${origin}/api/tocktutorWorkbench/${path}`, 'net::ERR_ABORTED', 'restore-note', origin), 'superseded-note-navigation-read')
  for (const path of ['links', 'outline', 'graph']) assert.equal(classifyCaptureCancellation(`${origin}/api/tocktutorWorkbench/${path}`, 'net::ERR_ABORTED', 'save-note', origin), 'superseded-note-navigation-read')
  assert.equal(classifyCaptureCancellation(`${origin}/api/tocktutorWorkbench/graph`, 'net::ERR_ABORTED', 'graph-mode', origin), 'superseded-note-navigation-read')
  for (const [url, error, transition] of [
    [`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_FAILED', 'open-note'],
    [`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_ABORTED', null],
    [`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_ABORTED', 'unscoped-refresh'],
    [`${origin}/api/tocktutorWorkbench/saveDocument`, 'net::ERR_ABORTED', 'create-note'],
    [`${origin}/api/tocktutorWorkbench/saveDocument`, 'net::ERR_ABORTED', 'save-note'],
    [`${origin}/api/tocktutorWorkbench/openDocument`, 'net::ERR_ABORTED', 'save-note'],
    [`${origin}/api/tocktutorWorkbench/links?unexpected=1`, 'net::ERR_ABORTED', 'save-note'],
    [`${origin}/api/tocktutorWorkbench/outline#unexpected`, 'net::ERR_ABORTED', 'save-note'],
    ['http://127.0.0.1:43211/api/tocktutorWorkbench/graph', 'net::ERR_ABORTED', 'save-note'],
    [`${origin}/api/tocktutorWorkbench/openDocument`, 'net::ERR_ABORTED', 'open-note'],
    [`${origin}/api/tocktutorWorkbench/graph`, 'net::ERR_ABORTED', 'open-note'],
    [`${origin}/api/tocktutorWorkbench/listTree`, 'net::ERR_ABORTED', 'graph-mode'],
    ['http://127.0.0.1:43211/api/tocktutorWorkbench/listTree', 'net::ERR_ABORTED', 'open-note'],
    [`${origin}/api/tocktutorWorkbench/listTree?unexpected=1`, 'net::ERR_ABORTED', 'open-note'],
  ]) assert.equal(classifyCaptureCancellation(url, error, transition, origin), null)
})

const root = fileURLToPath(new URL('../', import.meta.url))
const script = fileURLToPath(new URL('../scripts/capture-tocktutor.mjs', import.meta.url))

test('one capture command lists every numbered gallery surface without starting an app', () => {
  const result = spawnSync(process.execPath, [script, '--list'], { cwd: root, encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 0, result.stderr)
  const surfaces = JSON.parse(result.stdout)
  const html = readFileSync(new URL('../.agents/uiux/tocktutor/tocktutor.html', import.meta.url), 'utf8')
  const sections = [...html.matchAll(/<section class="surface" id="([^"]+)">([\s\S]*?)<\/section>/gu)]
  assert.equal(sections.length, 29)
  assert.deepEqual(surfaces.map((surface: { id: string }) => surface.id), sections.map(section => section[1]))
  for (const [index, section] of sections.entries()) {
    const images = [...section[2]!.matchAll(/<figure class="tocktutor">[\s\S]*?<img[^>]*src="([^"?]+)(?:\?[^"]*)?"/gu)]
      .map(image => image[1]!.split('/').at(-1)).sort()
    const specializedFiles = section[1] === 'graph' ? graphQueryScreenshots : []
    assert.deepEqual([...surfaces[index].files.filter((name: string) => name !== 'tocktutor-web-viewer-reader.png'), ...specializedFiles].sort(), images, section[1])
  }
})

const now = Date.parse('2026-10-06T15:00:00Z')
const plan = () => ({
  owned: { id: 'owned-fixture', rootPid: 12345, cdpEndpoint: 'http://127.0.0.1:43210', entry: '/private/tmp/tocktutor-unit/entry.mjs', displayId: 44 },
  privateRoot: '/private/tmp/tocktutor-unit', fixtureRoot: '/private/tmp/tocktutor-unit/vault',
  launchedAt: new Date(now - 1000).toISOString(), workDeadline: new Date(now + 60000).toISOString(), cleanupDeadline: new Date(now + 120000).toISOString(),
  approvedSurfaces: ['reading'], files: { 'comparison.md': 'a'.repeat(64) },
  clients: [{ packageId: '@tockteam/tocktutor-workbench', path: '/private/tmp/tocktutor-unit/resources/client.js', sha256: 'b'.repeat(64), framePrefix: 'define("@tockteam/tocktutor-workbench",()=>{', frameSuffix: '});' },
    { packageId: '@tockteam/skins', path: '/private/tmp/tocktutor-unit/resources/skins.js', sha256: 'c'.repeat(64), framePrefix: 'define("@tockteam/skins",()=>{', frameSuffix: '});' }],
})

test('surface selection supports gallery numbers, names and explicit all, without duplicates', () => {
  assert.deepEqual(selectSurfaces('1,reading,29').map((surface: Surface) => surface.id), ['reading', 'new-tab'])
  assert.equal(selectSurfaces('all').length, 29)
  assert.throws(() => selectSurfaces(''), /surface/i)
  assert.throws(() => selectSurfaces('typo'), /unknown/i)
})

test('capture requires a fresh finite owned run and explicit approval for each selected surface', () => {
  assert.equal(validatePlan(plan(), selectSurfaces('reading'), now).owned.rootPid, 12345)
  for (const change of [
    { owned: { ...plan().owned, cdpEndpoint: 'http://example.com:43210' } },
    { owned: { ...plan().owned, cdpEndpoint: 'http://127.0.0.1:43210/another-user' } },
    { owned: { ...plan().owned, cdpEndpoint: 'http://secret@127.0.0.1:43210' } },
    { owned: { ...plan().owned, rootPid: 0 } },
    { owned: { ...plan().owned, displayId: 0 } },
    { workDeadline: new Date(now - 1).toISOString() },
    { launchedAt: new Date(now - 600000).toISOString() },
    { cleanupDeadline: new Date(now + 600000).toISOString() },
    { privateRoot: root, fixtureRoot: root + '/vault' },
    { fixtureRoot: '/Users/person/real-vault' },
    { owned: { ...plan().owned, entry: '/Users/person/entry.mjs' } },
    { files: { '../user.md': 'a'.repeat(64) } },
    { clients: [] },
  ]) assert.throws(() => validatePlan({ ...plan(), ...change }, selectSurfaces('reading'), now))
  assert.throws(() => validatePlan(plan(), selectSurfaces('all'), now), /approval/i)
})

test('a screenshot is rejected unless actual geometry, theme, mode, path and visible content agree', () => {
  const state = { geometry: [1512, 949, 2], colorScheme: 'dark', rootSkin: null, bodySkin: null,
    route: '/tocktutor/comparison.md', mode: 'reading', fontsReady: true, text: 'Markdown Rendering Lab', phase: 'ready' }
  const expected = { path: 'comparison.md', mode: 'reading', text: ['Markdown Rendering Lab'] }
  assert.doesNotThrow(() => validateState(state, expected))
  for (const change of [{ geometry: [1512, 949, 1] }, { colorScheme: 'light' }, { rootSkin: 'navy' },
    { bodySkin: 'jade' }, { mode: 'source' }, { route: '/tocktutor/Other.md' }, { fontsReady: false },
    { text: 'loading' }, { phase: 'loading' }]) assert.throws(() => validateState({ ...state, ...change }, expected))
  const png = Buffer.alloc(33)
  Buffer.from('89504e470d0a1a0a', 'hex').copy(png)
  png.writeUInt32BE(13, 8); png.write('IHDR', 12); png.writeUInt32BE(3024, 16); png.writeUInt32BE(1898, 20)
  assert.deepEqual(pngDimensions(png), [3024, 1898])
  assert.throws(() => pngDimensions(Buffer.from('not a screenshot')), /PNG/)
})

test('current client proof binds full bytes and actual observed owned-origin module framing', () => {
  const compiled = Buffer.from('compiled client;\n')
  const client = { packageId: '@tockteam/test', framePrefix: 'define("@tockteam/test",()=>{\n', frameSuffix: '\n});' }
  const loaded = Buffer.concat([Buffer.from(client.framePrefix), compiled, Buffer.from(client.frameSuffix)])
  const observed = { url: 'http://127.0.0.1:1234/plugins/aggregate', origin: 'http://127.0.0.1:1234', bytes: loaded }
  assert.equal(witnessClient(compiled, client, observed).exactFullBytesLoaded, true)
  assert.throws(() => witnessClient(compiled, client, { ...observed, bytes: Buffer.from(loaded.toString().replace('client;\n','client;')) }), /full bytes|framing/i)
  assert.throws(() => witnessClient(compiled, client, { ...observed, url: 'https://another.example/plugins/' }), /origin/i)
  assert.throws(() => witnessClient(compiled, { ...client, framePrefix: '' }, observed), /framing/i)
})

test('Playwright preflight refuses unrelated modules and records exact physical API dependencies', () => {
  assert.throws(() => resolvePlaywrightBinding('relative.js'), /installed/i)
  assert.throws(() => resolvePlaywrightBinding(fileURLToPath(new URL('../package.json', import.meta.url))), /non-Playwright/i)
  if (!process.env.TOCKTEAM_CAPTURE_PLAYWRIGHT_MODULE) return
  const binding = resolvePlaywrightBinding(process.env.TOCKTEAM_CAPTURE_PLAYWRIGHT_MODULE)
  assert.equal(typeof binding.chromium.connectOverCDP, 'function')
  assert.ok(binding.proof.bindings.some((item: { name: string }) => item.name === 'playwright-core'))
  for (const item of binding.proof.bindings) {
    assert.ok(item.path.startsWith('/')); assert.match(item.sha256, /^[a-f0-9]{64}$/u)
    assert.ok(item.version.length > 0)
  }
})

test('public onboarding waits for a delayed workspace dialog and dismisses it before using the rail', async () => {
  let workspaceVisible = false, skipped = false, tutorOpened = false
  const workspace = {
    or: () => ({ first: () => ({ waitFor: async () => { workspaceVisible = true } }) }),
    waitFor: async (options?: { state: string }) => { if (options?.state === 'hidden') workspaceVisible = false; else workspaceVisible = true },
    getByRole: () => ({ waitFor: async () => {}, click: async () => { assert.equal(workspaceVisible, true); skipped = true } }),
  }
  const page = {
    getByRole: (_role: string, options: { name: string }) => options.name === 'Choose a Workspace' ? workspace
      : options.name === 'Internal Testing Notice' ? { isVisible: async () => false }
        : { waitFor: async () => {}, click: async () => { assert.ok(skipped && !workspaceVisible); tutorOpened = true } },
    locator: () => ({ waitFor: async () => {} }),
  }
  await bootstrap(page)
  assert.ok(tutorOpened)
})

test('readiness-only bootstrap awaits the initial dialog without dismissing or navigating', async () => {
  let release!: () => void, waiting = false, settled = false
  const gate = new Promise<void>(resolve => { release = resolve })
  const dialog = { or: () => ({ first: () => ({ waitFor: async () => { waiting = true; await gate } }) }) }
  const page = { getByRole: (role: string) => { assert.equal(role, 'dialog'); return dialog } }
  const pending = bootstrap(page, { readinessOnly: true }).then(() => { settled = true })
  assert.equal(waiting, true)
  assert.equal(settled, false)
  release()
  await pending
  assert.equal(settled, true)
})

test('all non-edit/save recipes emit their own gallery allowlist through the browser boundary', async () => {
  // A fake external Playwright boundary exercises recipe routing only. It is NOT
  // DOM, screenshot, renderer, native, or whole-app proof. Edit/save recipes need
  // real isolated files and remain for the separately coordinated Desktop check.
  for (const surface of surfaces.filter((surface: Surface) => !['new-note', 'recovery', 'new-tab'].includes(surface.id))) {
    let route = '/tocktutor/comparison.md'
    let catalogSettled = surface.id !== 'marketplace'
    const locator = (name = ''): any => ({
      filter: () => locator(name), first: () => locator(name), last: () => locator(name),
      getByRole: (_role: string, options: { name: string } = { name: _role }) => locator(options.name),
      getByText: (text: string) => locator(text), locator: (selector: string) => locator(selector),
      waitFor: async (options?: { state: string }) => { if (name === 'Loading the plugin catalog…' && options?.state === 'hidden') catalogSettled = true }, isVisible: async () => false, isEnabled: async () => true,
      getAttribute: async () => null, textContent: async () => '', allTextContents: async () => ['A Command'],
      evaluate: async () => {}, evaluateAll: async () => ['240', '120', '96'], count: async () => 1,
      fill: async () => {}, focus: async () => {}, hover: async () => {}, press: async () => {},
      or: () => locator(name),
      click: async () => { if (name === 'Settings') route = '/settings'; else if (typeof name === 'string' && /\.(md|base|canvas)$/u.test(name)) route = '/tocktutor/' + name },
    })
    const page: any = { getByRole: (_role: string, options: { name: string } = { name: _role }) => locator(options.name),
      locator, getByLabel: locator, url: () => 'http://127.0.0.1:1234' + route, evaluate: async () => {},
      waitForURL: async () => {}, waitForFunction: async () => {}, keyboard: { press: async () => {}, insertText: async () => {} } }
    const fixtureNames = ['comparison.md', 'Viewer.md', 'Images.md', 'Diagrams.md', 'Bases/Lessons.base', 'Boards/Lesson.canvas', 'Notes/Welcome.md']
    const run = { ...plan(), files: Object.fromEntries(fixtureNames.map(name => [name, 'a'.repeat(64)])) }
    const files: string[] = []
    await executeSurface(page, surface, { plan: run, budget: () => {}, capture: async (_surface: unknown, file: string) => { assert.equal(catalogSettled, true, 'Marketplace capture must await its catalog result'); files.push(file) } })
    assert.deepEqual(files, surface.files, surface.id)
  }
})
