// Isolated headless component proof for the live Workbench graph and route controller.
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { execFile as execFileCallback } from 'node:child_process'
import { createServer } from 'node:http'
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile, stat } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { parseArgs, promisify } from 'node:util'
import { build, stop } from 'esbuild'
import { buildTailwindCss } from './tailwind.mjs'
import { pngDimensions } from './capture-tocktutor.mjs'
import { focusProofDescendants } from './trusted-raycast-focus-proof-client.ts'
import { graphReviewProcessIdentity, readGraphReviewProcessSnapshot, selectObservedGraphReviewProcesses, signalObservedGraphReviewProcesses } from './tocktutor-graph-review-processes.mjs'

const repo = resolve(import.meta.dirname, '..')
const workbench = join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench')
const session = `tocktutor-graph-review-${process.pid}-${randomBytes(4).toString('hex')}`
const root = await mkdtemp(join(tmpdir(), 'tocktutor-graph-review-'))
const { values: options } = parseArgs({ options: { output: { type: 'string' } }, strict: true })
if (options.output) assert.ok(isAbsolute(options.output), '--output must be an absolute path')
const execFile = promisify(execFileCallback)
const observed = new Map()
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const files = new Map([
  ['One.md', '# One\n[[Two#First]] [[Two#Second]] [Two](Two.md)\n'],
  ['Two.md', '# Two\n\n## First\n\n## Second\n'],
  ['Three.md', ''],
])
const revision = `file:${'a'.repeat(64)}`
const vault = { id: `vault:${'f'.repeat(64)}`, generation: 1 }
const ok = value => ({ ok: true, value })
const entries = () => [...files].map(([path, content]) => ({ path, size: Buffer.byteLength(content), createdMs: 0, modifiedMs: 0, kind: 'document' })).sort((a, b) => a.path.localeCompare(b.path))

const observationInput = {
  list: async () => ({ entries: entries(), cursor: null, complete: true, truncated: false, truncationReason: null, warnings: [] }),
  read: async path => ({ path, content: files.get(path) ?? null }),
}
const inspectorBundle = await import('../plugins/tocktutor/packages/tockbot-note-vault/inspection.js')
const inspection = inspectorBundle.createVaultInspection(observationInput, { maxReadBytes: 65536, maxSearchBytes: 1048576, maxSearchEntries: 1000, maxSearchFileBytes: 65536, maxSearchResults: 1000 })
let server
let js
let css
let themeSheets
let proof
let browserOpened = false

async function observe() {
  const rows = await readGraphReviewProcessSnapshot()
  for (const row of rows.filter(item => item.command.includes(session) || item.command.includes(root))) {
    for (const owned of [row, ...focusProofDescendants(rows, row.pid)]) observed.set(graphReviewProcessIdentity(owned), owned)
  }
}

async function cli(...args) {
  try {
    const { stdout, stderr } = await execFile('playwright-cli', [`-s=${session}`, ...args], { cwd: root, timeout: 60000, maxBuffer: 2 * 1024 * 1024 })
    if (stdout.includes('### Error')) throw new Error(stdout)
    return stdout + stderr
  } finally { await observe() }
}

function parseCliResult(output) {
  const resultHeading = output.indexOf('### Result')
  const section = resultHeading >= 0 ? output.slice(resultHeading + '### Result'.length) : output
  const start = section.indexOf('{')
  assert.notEqual(start, -1, 'playwright-cli run-code must return an object result')
  let depth = 0, quoted = false, escaped = false
  for (let index = start; index < section.length; index += 1) {
    const character = section[index]
    if (quoted) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === '"') quoted = false
    } else if (character === '"') quoted = true
    else if (character === '{') depth += 1
    else if (character === '}' && --depth === 0) return JSON.parse(section.slice(start, index + 1))
  }
  throw new Error('Could not parse playwright-cli result object')
}

async function jsonBody(request) {
  let raw = ''
  for await (const chunk of request) { raw += chunk; assert.ok(raw.length <= 65536, 'Fixture request body bound exceeded') }
  return raw.length ? JSON.parse(raw) : {}
}

async function verifyGraph(page, paths) {
  const errors = []
  page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message }))
  page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text() }) })
  page.on('requestfailed', request => errors.push({ type: 'requestfailed', url: request.url(), failure: request.failure()?.errorText }))
  await page.reload()
  const graph = page.getByRole('region', { name: 'Graph View', exact: true })
  const ready = async (mode, nodes, edges) => {
    await graph.getByRole('group', { name: `${mode} Graph Canvas`, exact: true }).waitFor()
    await page.waitForFunction(() => document.querySelector('[aria-label="Graph View"]')?.getAttribute('aria-busy') === 'false')
    const counts = await graph.evaluate(element => [element.querySelectorAll('[data-graph-layer] button[aria-label$=" Graph Node"]').length, element.querySelectorAll('[data-graph-edge]').length])
    if (counts[0] !== nodes || counts[1] !== edges) throw Error(`Unexpected graph counts ${JSON.stringify(counts)}`)
  }
  const facts = () => page.evaluate(() => {
    const snapshot = window.proof.controller.getSnapshot()
    return { geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme,
      rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null,
      route: location.pathname, controllerPath: snapshot.path, component: 'NoteGraphPanel', content: document.body.innerText,
      graphMode: snapshot.graphMode, editorMode: snapshot.mode, saveStatus: snapshot.saveStatus }
  })
  await page.getByRole('heading', { name: 'Graph Review Fixture', exact: true }).waitFor()
  await ready('Global', 3, 3)
  const settings = graph.locator('summary[aria-label="Graph Settings"]')
  await settings.click()
  const filter = page.getByRole('searchbox', { name: 'Filter Graph Note Paths', exact: true })
  await filter.fill('Missing.md')
  await page.waitForFunction(() => document.querySelectorAll('[data-graph-layer] button[aria-label$=" Graph Node"]').length === 0)
  await filter.fill('')
  await ready('Global', 3, 3)
  const editor = page.getByRole('textbox', { name: 'Fixture Note Source', exact: true })
  await editor.fill('# One\n[[Three]]\n')
  await page.getByRole('button', { name: 'Save Fixture Note', exact: true }).click()
  // Do not reload the graph manually: that would conceal a missing save invalidation.
  await page.waitForFunction(() => {
    const snapshot = window.proof.controller.getSnapshot()
    return snapshot.saveStatus === 'saved' && !snapshot.graphLoading
      && snapshot.graph?.edges.some(edge => edge.sourcePath === 'One.md' && edge.targetPath === 'Three.md')
  })
  await ready('Global', 3, 1)
  const text = await graph.getByRole('group', { name: 'Global Graph Canvas', exact: true }).textContent()
  if (!text.includes('One.md links to Three.md') || text.includes('One.md links to Two.md')) throw Error('Saved graph links are stale')
  if (await graph.getByRole('button', { name: 'Two.md Graph Node', exact: true }).count() !== 1) throw Error('Global graph must retain orphan Two.md')
  if (await settings.getAttribute('open') !== null) await settings.click()
  await page.evaluate(async () => { await document.fonts.ready })
  const states = []
  for (const [index, mode, nodes] of [[0, 'Global', 3], [1, 'Local', 2]]) {
    if (mode === 'Local') await graph.getByRole('button', { name: mode, exact: true }).click()
    await ready(mode, nodes, 1)
    const state = await facts()
    if (JSON.stringify(state.geometry) !== '[1512,949,2]' || state.colorScheme !== 'dark' || state.rootSkin !== null || state.bodySkin !== null
      || state.route !== '/' || state.controllerPath !== 'One.md' || state.graphMode !== mode.toLowerCase() || state.saveStatus !== 'saved') throw Error(`Capture state mismatch ${JSON.stringify(state)}`)
    states.push(state)
    await page.screenshot({ path: paths[index], fullPage: false })
  }
  if (errors.length) throw Error(JSON.stringify(errors))
  return { errors, states, globalBefore: [3, 3], filterQuery: 'Missing.md', filteredNodes: 0,
    globalAfter: [3, 1], localAfter: [2, 1], savedSource: await editor.inputValue(), saveStatus: await page.getByRole('status').textContent() }
}

const html = () => `<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>${themeSheets.join('\n')}</style><style>body{margin:0;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#27272a);font:var(--dsw-font-s-14)}button,textarea{font:inherit;color:inherit}main.tocktutor-workbench{height:100vh;display:grid;grid-template-rows:auto auto auto auto minmax(0,1fr);gap:12px;padding:20px;box-sizing:border-box;background:var(--tt-bg);color:var(--tt-text);--tt-accent:var(--dsw-alias-brand-primary,#533afd);--tt-bg:var(--dsw-alias-bg-base,#fff);--tt-border:var(--dsw-alias-border-l1,var(--dsw-alias-border-subtle,#e1e3e7));--tt-footer-height:28px;--tt-muted:var(--dsw-alias-label-secondary,#71717a);--tt-panel:var(--dsw-alias-bg-layer-1,#fff);--tt-selected:color-mix(in_srgb,var(--tt-accent)_14%,var(--tt-panel));--tt-text:var(--dsw-alias-label-primary,#27272a);font:14px/1.45 ui-sans-serif,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif}header{font-size:20px;font-weight:600}header h1{font:inherit;margin:0}label{display:grid;gap:4px}textarea{min-height:72px;background:var(--tt-panel);border:1px solid var(--tt-border);padding:8px}#graph{min-height:0;border:1px solid var(--tt-border);border-radius:8px;position:relative}</style><style>${css}</style></head><body data-ds-dark-theme><main class="tocktutor-workbench tocktutor-icons"></main><script type="module" src="/fixture.js"></script></body></html>`

try {
  css = await buildTailwindCss(repo)
  const themeSource = await readFile(join(repo, '.stage/dsh-runtime/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js'), 'utf8')
  themeSheets = [...themeSource.matchAll(/^\s*var \w+_css_default = (".*");$/gm)].map(([, literal]) => JSON.parse(literal))
  assert.equal(themeSheets.length, 6, 'Load the six pinned DSH theme sheets')
  const entry = `
import React, {useSyncExternalStore} from 'react';
import {createRoot} from 'react-dom/client';
import {WorkbenchRouteController} from './src/route.tsx';
import {NoteGraphPanel} from './src/note-graph.tsx';
const fixtureVault={id:${JSON.stringify(vault.id)},generation:1}, revision=${JSON.stringify(revision)};
const ok=value=>({ok:true,value});
const request=async(path,body)=>{const response=await fetch(path,{method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});if(!response.ok)throw Error('Fixture request failed: '+response.status);return response.json()};
const remote={ $on:()=>()=>{}, tocktutorWorkbench:{
 currentVault:async()=>ok({displayPath:'~/Fixture',generation:1,name:'Fixture',vault:fixtureVault}),
 listTree:async()=>ok(await request('/api/tree')),
 openDocument:async(path)=>ok(await request('/api/open?path='+encodeURIComponent(path))),
 readDraft:async()=>ok({draft:null,generation:1}), saveDraft:async()=>ok({generation:1}), clearDraft:async()=>ok({generation:1}),
 saveDocument:async(value)=>ok(await request('/api/save',value)),
 outline:async({path})=>ok({generation:1,path,headings:[]}),
 links:async({path})=>ok({generation:1,path,backlinks:[],outgoing:[],outgoingDetails:[],backlinkDetails:[],unlinkedMentions:[],complete:true,truncated:false,warnings:[]}),
 graph:async(value)=>ok(await request('/api/graph',value)),
 }};
const values=new Map(), storage={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value),removeItem:key=>values.delete(key)};
const controller=new WorkbenchRouteController(remote,()=>{},()=>new Date(1),storage);window.proof={controller};
function App(){const snapshot=useSyncExternalStore(controller.subscribe,controller.getSnapshot);return <><header><h1>Graph Review Fixture</h1></header><label>Fixture Note Source<textarea aria-label="Fixture Note Source" value={snapshot.source} onChange={event=>controller.edit(event.target.value)}/></label><button type="button" onClick={()=>void controller.save()}>Save Fixture Note</button><span role="status">{snapshot.saveStatus??''}</span><div id="graph"><NoteGraphPanel snapshot={snapshot} onLoadGraph={mode=>{void controller.loadGraph(mode)}} onOpenGraphNode={path=>{if(path)void controller.select(path,true)}} onSettingsChange={change=>controller.updateSettings(change)}/></div></>}
createRoot(document.querySelector('main')).render(<App/>);
await controller.syncLocation('/tocktutor/One.md');await controller.loadGraph('global');
`
  const result = await build({ stdin: { contents: entry, resolveDir: workbench, loader: 'tsx', sourcefile: 'graph-review-fixture.tsx' }, bundle: true, format: 'esm', platform: 'browser', write: false, jsx: 'automatic', loader: { '.woff2': 'dataurl' } })
  js = result.outputFiles[0].contents
  stop()
  server = createServer(async (request, response) => {
    try {
      const url = new URL(request.url, 'http://127.0.0.1')
      if (url.pathname === '/') { response.writeHead(200, { 'content-type': 'text/html' }).end(html()); return }
      if (url.pathname === '/fixture.js') { response.writeHead(200, { 'content-type': 'text/javascript' }).end(js); return }
      if (url.pathname === '/api/tree' && request.method === 'GET') { response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ complete: true, cursor: null, entries: entries().map(item => ({ ...item, revision, createdAt: 0, modifiedAt: 0 })), generation: 1, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] })); return }
      if (url.pathname === '/api/open' && request.method === 'GET') { const path = url.searchParams.get('path'); response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision })); return }
      if (url.pathname === '/api/save' && request.method === 'POST') { const data = await jsonBody(request); files.set(data.path, data.content); response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ generation: 1, path: data.path, revision: `file:${sha(Buffer.from(data.content))}`, status: 'saved' })); return }
      if (url.pathname === '/api/graph' && request.method === 'POST') { const data = await jsonBody(request); const { expectedVault, ...args } = data; const graph = await inspection.graph(args); response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ...graph, generation: expectedVault.generation })); return }
      response.writeHead(404).end()
    } catch (error) { response.writeHead(500, { 'content-type': 'application/json' }).end(JSON.stringify({ error: String(error) })) }
  })
  await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen))
  const config = join(root, 'playwright.json')
  const profile = join(root, 'browser-profile')
  await mkdir(profile, { mode: 0o700 })
  await writeFile(config, JSON.stringify({ browser: { browserName: 'chromium', launchOptions: { channel: 'chromium', headless: true, args: ['--use-mock-keychain'] }, contextOptions: { viewport: { width: 1512, height: 949 }, deviceScaleFactor: 2, colorScheme: 'dark' } } }), { mode: 0o600, flag: 'wx' })
  console.log(JSON.stringify({ rootPid: process.pid, browserSession: session, privateRoot: root, url: `http://127.0.0.1:${server.address().port}/` }))
  await cli('open', `http://127.0.0.1:${server.address().port}/`, `--config=${config}`, `--profile=${profile}`)
  browserOpened = true
  const interactions = `async page => (${verifyGraph.toString()})(page, ${JSON.stringify([join(root, 'global-after-save.png'), join(root, 'local-after-save.png')])})`
  const output = await cli('run-code', interactions)
  await writeFile(join(root, 'interaction-output.txt'), output, { mode: 0o600, flag: 'wx' })
  const source = files.get('One.md')
  assert.equal(source, '# One\n[[Three]]\n', 'Save route must update the in-memory fixture bytes')
  const resultData = parseCliResult(output)
  assert.deepEqual(resultData.errors, [])
  assert.equal(resultData.saveStatus, 'saved')
  const captures = []
  for (const name of ['global-after-save.png', 'local-after-save.png']) {
    const bytes = await readFile(join(root, name))
    assert.deepEqual(pngDimensions(bytes), [3024, 1898])
    captures.push({ file: name, sha256: sha(bytes), pixels: pngDimensions(bytes) })
  }
  await cli('run-code', 'async page => await page.evaluate(() => window.proof.controller.dispose())')
  proof = { kind: 'isolated component fixture; no real Desktop or gallery parity claim', rootPid: process.pid, session, sourceHashes: {}, facts: resultData, captures, cleanup: null }
  for (const file of ['scripts/sidebar-settings-browser-proof.mjs', 'scripts/tailwind.mjs', 'scripts/capture-tocktutor.mjs', 'scripts/trusted-raycast-focus-proof-client.ts', 'scripts/tocktutor-graph-review-processes.mjs', 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/route.tsx', 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/note-graph.tsx', 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/graph.ts', 'plugins/tocktutor/packages/tockbot-note-vault/inspection.js']) proof.sourceHashes[file] = sha(await readFile(join(repo, file)))
  proof.sourceHashes['scripts/tocktutor-graph-review-proof.mjs'] = sha(await readFile(new URL(import.meta.url)))
  proof.sourceHashes.compiledComponentBundle = sha(js)
  proof.sourceHashes.compiledTailwindCss = sha(css)
  proof.sourceHashes.pinnedTheme = sha(themeSource)
  proof.fixtureFiles = Object.fromEntries([...files].map(([path, content]) => [path, sha(Buffer.from(content))]))
} finally {
  await observe().catch(() => undefined)
  if (browserOpened || observed.size > 0) await cli('close').catch(() => undefined)
  server?.closeAllConnections()
  if (server) await new Promise(resolveClose => server.close(resolveClose))
  stop()
  await new Promise(resolveDelay => setTimeout(resolveDelay, 300))
  const observedRows = [...observed.values()]
  const remaining = selectObservedGraphReviewProcesses(observedRows, await readGraphReviewProcessSnapshot())
  signalObservedGraphReviewProcesses(observedRows, remaining, (pid, signal) => { try { process.kill(pid, signal) } catch {} })
  await new Promise(resolveDelay => setTimeout(resolveDelay, 200))
  const residue = selectObservedGraphReviewProcesses(observedRows, await readGraphReviewProcessSnapshot())
  assert.deepEqual(residue, [], 'Owned browser process tree must stop')
  if (proof) {
    proof.cleanup = { browserSessionClosed: true, serverClosed: true, bundlerStopped: true, ownedResidue: residue }
    proof.proofPath = join(root, 'proof.json')
    await writeFile(proof.proofPath, JSON.stringify(proof, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
  }
  console.log(JSON.stringify({ cleanup: 'verified', rootPid: process.pid, browserSession: session, residue: [] }))
}

if (options.output) {
  const output = resolve(options.output)
  try { await stat(output); throw new Error(`Refusing existing output destination: ${output}`) } catch (error) { if (error.code !== 'ENOENT') throw error }
  const stage = join(dirname(output), `.${output.split('/').at(-1)}.${process.pid}.staging`)
  await mkdir(stage, { mode: 0o700 })
  try {
    for (const name of ['global-after-save.png', 'local-after-save.png', 'proof.json']) await copyFile(join(root, name), join(stage, name))
    await rename(stage, output)
  } catch (error) { await rm(stage, { recursive: true, force: true }); throw new Error(`Could not publish private graph proof to ${output}: ${error.message}`) }
  console.log(JSON.stringify({ output, files: ['global-after-save.png', 'local-after-save.png', 'proof.json'] }))
}
