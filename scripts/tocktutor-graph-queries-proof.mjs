// Connect-only production Desktop proof. Launch and full-tree stop belong to extended_display.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { classifyGraphCancellation, graphFilterScreenshots, prepareGraphFilterProof } from './tocktutor-graph-filters-proof.mjs'
import { bootstrap, pngDimensions, resolvePlaywrightBinding, validatePlan, validateState, verifyInputs, witnessClient } from './capture-tocktutor.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const inside = (root, path) => { const value = relative(root, path); return value !== '' && value !== '..' && !value.startsWith(`..${sep}`) && !isAbsolute(value) }
export const graphQueryScreenshots = ['graph-path-query.png', 'graph-color-groups.png', 'linked-graph-color-groups.png', 'graph-query-error.png']

export function validateGraphQueryCapture(file, state, text) {
  const index = graphQueryScreenshots.indexOf(file)
  assert.ok(index >= 0, 'Unapproved Graph query capture')
  validateState(state, { path: 'Hub.md', text,
    mode: index < 2 ? 'live-preview-with-graph' : 'source-with-graph' })
  assert.deepEqual(state.graphScope,
    [index === 2 ? 'Local Graph Canvas' : 'Global Graph Canvas'], 'Wrong graph scope')
}

// Receipt consistency and freshness are data checks, not current kernel-liveness proof.
export function validateGraphOwnedStatus(plan, now = Date.now()) {
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
  const pid = value => Number.isSafeInteger(value) && value > 0
  const birth = value => typeof value === 'string' && value.trim().length > 0 && value.length <= 128 && !/[\u0000-\u001f\u007f]/u.test(value)
  const rectangle = value => record(value) && ['x', 'y', 'width', 'height'].every(key => Number.isFinite(value[key])) && value.width > 0 && value.height > 0
  assert.ok(record(plan) && record(plan.owned), 'An owned extended_display receipt is required')
  const { owned } = plan, { launch, status } = owned
  assert.ok(record(launch) && record(status), 'Raw owned extended_display launch and status receipts required')
  assert.ok(typeof owned.id === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/u.test(owned.id), 'Valid owned run ID required')
  assert.ok(pid(owned.rootPid) && pid(owned.displayId), 'Valid owned root PID and display ID required')
  assert.equal(launch.id, owned.id, 'Launch ownership changed'); assert.equal(launch.rootPid, owned.rootPid, 'Launch root PID changed')
  assert.equal(status.id, owned.id, 'Status ownership changed'); assert.equal(status.pid, owned.rootPid, 'Status root PID changed')
  assert.ok(status.ready === true && status.error === undefined, 'Owned app status must be ready and error-free')
  assert.ok(Number.isSafeInteger(status.port) && status.port > 0 && status.port <= 65535, 'Valid owned CDP port required')
  assert.equal(launch.cdp, `http://127.0.0.1:${status.port}`, 'Launch CDP must be the exact returned loopback endpoint')
  assert.equal(owned.cdpEndpoint, launch.cdp, 'Owned CDP endpoint changed')
  assert.ok(record(launch.display) && rectangle(launch.display.bounds) && rectangle(launch.display.workArea)
    && Number.isFinite(launch.display.scaleFactor) && launch.display.scaleFactor > 0, 'Valid raw launch display required')
  assert.equal(launch.display.id, owned.displayId, 'Launch display ID changed'); assert.deepEqual(status.display, launch.display, 'Raw status display changed')
  assert.ok(typeof owned.expectedRunnerRevision === 'string' && /^[a-f0-9]{64}$/u.test(owned.expectedRunnerRevision), 'Caller-reviewed runner revision required')
  const snapshot = status.processSnapshot
  assert.ok(record(snapshot), 'Raw owned process snapshot required'); assert.equal(snapshot.version, 1, 'Unsupported process snapshot version')
  assert.equal(snapshot.runnerRevision, owned.expectedRunnerRevision, 'Owned runner revision changed'); assert.equal(snapshot.rootPid, owned.rootPid, 'Snapshot root PID changed')
  assert.ok(birth(snapshot.rootBirth), 'Valid opaque root birth required')
  assert.ok(Array.isArray(snapshot.processes) && snapshot.processes.length > 0, 'Owned process rows required')
  const seen = new Set()
  for (const row of snapshot.processes) {
    assert.ok(record(row) && pid(row.pid) && Number.isSafeInteger(row.parent) && row.parent >= 0 && pid(row.group) && birth(row.birth), 'Invalid owned process row')
    assert.ok(!seen.has(row.pid), 'Duplicate owned process PID'); seen.add(row.pid)
  }
  const root = snapshot.processes.find(row => row.pid === owned.rootPid)
  assert.ok(root, 'Exactly one owned root row required'); assert.equal(root.birth, snapshot.rootBirth, 'Owned root birth changed'); assert.equal(root.group, owned.rootPid, 'Owned root group changed')
  const observed = Date.parse(snapshot.observedAt), launched = Date.parse(plan.launchedAt), deadline = Date.parse(plan.workDeadline)
  assert.ok(typeof snapshot.observedAt === 'string' && [observed, launched, deadline, now].every(Number.isFinite)
    && new Date(observed).toISOString() === snapshot.observedAt, 'Valid owned observation and proof times required')
  assert.ok(launched <= observed && observed <= now && now - observed <= 5000, 'Owned process observation must be fresh and within this run')
  assert.ok(now < deadline, 'Query proof deadline exceeded')
  return status
}

export function graphAppearanceContrastFailures(appearances) {
  return appearances.filter(({ textContrast, inputContrast }) => ![textContrast, inputContrast].every(value => Number.isFinite(value) && value >= 4.5))
}

export function prepareGraphQueryProof(inputs) {
  assert.deepEqual(inputs.screenshots, graphQueryScreenshots, 'Explicit exact screenshot allowlist required')
  const result = prepareGraphFilterProof({ ...inputs, screenshots: graphFilterScreenshots }), prepared = JSON.parse(readFileSync(result.preparedPath))
  const file = 'Research Notes/Topic.md', bytes = Buffer.from('# Topic\n\n[[Hub]]\n')
  mkdirSync(dirname(join(result.fixtureRoot, file)), { recursive: true, mode: 0o700 }); writeFileSync(join(result.fixtureRoot, file), bytes, { mode: 0o600, flag: 'wx' })
  const sources = [fileURLToPath(import.meta.url), join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/graph-settings.tsx')]
  const plan = { ...prepared, files: { ...prepared.files, [file]: sha(bytes) }, approvedSurfaces: ['graph-queries'], screenshots: inputs.screenshots,
    sourcePins: { ...prepared.sourcePins, ...Object.fromEntries(sources.map(path => [path, sha(readFileSync(path))])) } }
  const path = join(inputs.privateRoot, 'queries-prepared.json'); json(path, plan)
  return { ...result, preparedPath: path }
}

function pins(plan) {
  verifyInputs(plan)
  for (const [path, hash] of Object.entries({ ...plan.sourcePins, ...plan.runtimePins })) assert.equal(sha(readFileSync(path)), hash, `Input changed: ${path}`)
  assert.equal(sha(readFileSync(join(repo, 'scripts/tocktutor-graph-proof.mjs'))), plan.immutableGraphHelperSha256)
  assert.equal(sha(readFileSync(join(plan.artifact, 'desktop/dist/main.js'))), plan.currentMainSha256)
}
const graphRegion = page => page.getByRole('region', { name: 'Graph View', exact: true }).filter({ visible: true }).filter({ has: page.getByRole('button', { name: 'Global', exact: true }) })
const rows = graph => graph.getByRole('group', { name: /^Color Group \d+$/u })
async function settings(graph, open = true) {
  const details = graph.locator('details:has(> summary[aria-label="Graph Settings"])')
  if ((await details.getAttribute('open') !== null) !== open) await details.locator('summary').click()
}
async function graphQueryState(graph) {
  return graph.evaluate(element => ({
    mode: [...element.querySelectorAll('[aria-label="Graph Scope"] button')].find(button => button.getAttribute('aria-pressed') === 'true')?.textContent ?? null,
    busy: element.getAttribute('aria-busy'),
    query: element.querySelector('[aria-label="Filter Graph Note Paths"]')?.value ?? null,
    checkboxes: [...element.querySelectorAll('[role="checkbox"]')].map(control => ({ name: control.getAttribute('aria-label') ?? control.closest('label')?.textContent, checked: control.getAttribute('aria-checked') })),
    nodeSummary: [...element.querySelectorAll('summary')].find(summary => /^Graph Nodes/u.test(summary.textContent))?.textContent ?? null,
    nodes: [...element.querySelectorAll('[data-graph-layer] button')].map(node => node.getAttribute('aria-label')),
    errors: [...element.querySelectorAll('[role="alert"]')].map(alert => alert.textContent),
  }))
}

// Reset each query case independently of the preceding scope and filter state.
export async function establishGlobalQueryCase(graph) {
  await graph.getByRole('button', { name: 'Global', exact: true }).click()
  await settings(graph)
  await graph.getByRole('searchbox', { name: 'Filter Graph Note Paths', exact: true }).fill('')
  const orphans = graph.getByRole('checkbox', { name: 'Orphans', exact: true })
  if (await orphans.getAttribute('aria-checked') !== 'true') await orphans.click()
  await graph.getByRole('group', { name: 'Global Graph Canvas', exact: true }).waitFor()
  return await graphQueryState(graph)
}

async function counts(graph, nodes, edges) {
  await graph.locator('summary').filter({ hasText: new RegExp(`^Graph Nodes \\(${nodes}\\)$`, 'u') }).waitFor()
  await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').first().waitFor({ state: nodes ? 'visible' : 'hidden' })
  assert.equal(await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').count(), nodes)
  assert.equal(await graph.locator('[data-graph-edge]').count(), edges)
  assert.equal(await graph.locator('details button[aria-label^="Open Note "]').count(), nodes)
}
async function palette(page, name) {
  await page.locator('.tocktutor-workbench').click({ position: { x: 500, y: 100 } }); await page.keyboard.press('Meta+p')
  await page.getByRole('combobox', { name: 'Search Commands', exact: true }).fill(name)
  await page.getByRole('option', { name, exact: true }).click()
}
async function topology(graph) {
  return graph.locator('[data-graph-layer]').evaluate(layer => ({ transform: layer.style.transform, nodes: [...layer.querySelectorAll('button')].map(node => [node.getAttribute('aria-label'), node.style.left, node.style.top]), edges: [...layer.querySelectorAll('line')].map(edge => [...edge.attributes].map(attr => [attr.name, attr.value])) }))
}
async function color(graph, path) { return graph.getByRole('button', { name: `${path} Graph Node`, exact: true }).locator('span').first().evaluate(element => element.style.backgroundColor) }
async function sample(graph) {
  return graph.locator('div[aria-label="Graph Settings"]').evaluate(panel => {
    const style = getComputedStyle(panel), canvas = document.createElement('canvas'), context = canvas.getContext('2d'); canvas.width = canvas.height = 1
    const rgb = (value, fill = style.backgroundColor) => { context.clearRect(0, 0, 1, 1); context.fillStyle = style.backgroundColor; context.fillRect(0, 0, 1, 1); context.fillStyle = fill; context.fillRect(0, 0, 1, 1); context.fillStyle = value; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) }
    const luma = values => values.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
    const contrast = (a, b) => { a = luma(a); b = luma(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }
    const field = panel.querySelector('[aria-label="Filter Graph Note Paths"]'), fs = getComputedStyle(field), box = panel.getBoundingClientRect(), pane = panel.closest('[aria-label="Graph View"]').getBoundingClientRect()
    const texts = [...panel.querySelectorAll('label,[data-slot="field-description"],[data-slot="field-error"]')].map(element => {
      const foreground = getComputedStyle(element).color
      return { text: element.textContent, foreground, background: style.backgroundColor, foregroundRgb: rgb(foreground), backgroundRgb: rgb(style.backgroundColor), contrast: contrast(rgb(foreground), rgb(style.backgroundColor)) }
    })
    return { geometry: [innerWidth, innerHeight, devicePixelRatio], scheme: document.documentElement.style.colorScheme, skin: document.body.dataset.tockteamSkin ?? null,
      rootSkin: document.documentElement.dataset.tockteamSkin ?? null, systemDark: matchMedia('(prefers-color-scheme: dark)').matches, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      focused: document.activeElement === field, focusVisible: field.matches(':focus-visible'), focus: fs.boxShadow, textSamples: texts, textContrast: Math.min(...texts.map(text => text.contrast)), inputContrast: contrast(rgb(fs.color, fs.backgroundColor), rgb(fs.backgroundColor)),
      overflow: panel.scrollWidth > panel.clientWidth, insidePane: box.left >= pane.left && box.right <= pane.right && box.top >= pane.top && box.bottom <= pane.bottom,
      controlOverflow: [...panel.querySelectorAll('input,button')].some(el => { const r = el.getBoundingClientRect(); return r.left < box.left || r.right > box.right }) }
  })
}

export async function runGraphQueryProof(plan) {
  const ownedStatus = validateGraphOwnedStatus(plan)
  validatePlan(plan, [{ id: 'graph-queries' }]); assert.deepEqual(plan.screenshots, graphQueryScreenshots); pins(plan)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], failedRequests = [], cancellations = [], resources = [], tasks = [], requests = []
  const proof = { ownedId: plan.owned.id, rootPid: plan.owned.rootPid, ownedStatus, launchDisplay: plan.owned.launch.display, startedAt: new Date().toISOString(), sourcePins: plan.sourcePins, runtimePins: plan.runtimePins, captures: [], loadedClients: [], errors, failedRequests, cancellations,
    scope: 'Real isolated production Desktop and Host graph. CSS geometry emulated; no DTO/bridge mock, native chooser, installed/full SDK or human visual acceptance.', cleanupPending: true, publication: false }
  let browser, cdp, deadline, page, step = null
  const budget = () => assert.ok(Date.now() < Date.parse(plan.workDeadline), 'Query proof deadline exceeded')
  const clean = value => { const url = new URL(value); return url.origin + url.pathname }
  try {
    proof.ownedStatus = validateGraphOwnedStatus(plan)
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    deadline = setTimeout(() => { errors.push({ type: 'deadline' }); void browser.close().catch(() => {}) }, Date.parse(plan.workDeadline) - Date.now())
    const listen = page => {
      page.setDefaultTimeout(10000)
      page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message }))
      page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text() }) })
      page.on('request', request => { if (new URL(request.url()).pathname === '/api/tocktutorWorkbench/graph') requests.push({ step }) })
      page.on('requestfailed', request => {
        const failure = { url: clean(request.url()), error: request.failure()?.errorText, step }, classification = classifyGraphCancellation(request.url(), failure.error, step, new URL(page.url()).origin)
        if (classification) cancellations.push({ ...failure, classification }); else failedRequests.push(failure)
      })
    }
    for (const context of browser.contexts()) { context.on('page', listen); for (const page of context.pages()) listen(page) }
    while (!page) { budget(); page = browser.contexts().flatMap(context => context.pages()).find(item => /^http:\/\/(127\.0\.0\.1|localhost):\d+\//u.test(item.url())); if (!page) await new Promise(resolve => setTimeout(resolve, 100)) }
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    const metrics = width => cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 949, deviceScaleFactor: 2, mobile: false })
    await metrics(1512); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    const origin = new URL(page.url()).origin
    page.on('response', response => {
      if (new URL(response.url()).origin !== origin || response.status() !== 200 || !/javascript/u.test(response.headers()['content-type'] ?? '')) return
      tasks.push(response.body().then(bytes => resources.push({ url: response.url(), origin, bytes })).catch(error => errors.push({ type: 'resource', message: String(error) })))
    })
    step = 'reload'; await page.reload({ waitUntil: 'domcontentloaded' }); await bootstrap(page); await Promise.all(tasks)
    for (const client of plan.clients) {
      const compiled = readFileSync(client.path), framed = Buffer.concat([Buffer.from(client.framePrefix), compiled, Buffer.from(client.frameSuffix)]), observed = resources.find(item => item.bytes.includes(framed))
      assert.ok(observed, `Current client not loaded: ${client.packageId}`); const witness = witnessClient(compiled, client, observed); witness.loadedUrl = clean(witness.loadedUrl); proof.loadedClients.push(witness)
    }
    const openNote = async path => {
      step = 'note-navigation'; const show = page.getByRole('button', { name: 'Show Files', exact: true }); if (await show.isVisible()) await show.click()
      await page.getByRole('button', { name: path, exact: true }).click(); await page.waitForURL(url => decodeURIComponent(url.pathname) === `/tocktutor/${path}`)
    }
    const openGraph = async () => { budget(); await palette(page, 'Graph View'); const graph = graphRegion(page); await graph.waitFor(); await settings(graph); return graph }
    const capture = async (file, graph, text) => {
      budget(); assert.ok(plan.screenshots.includes(file)); await page.mouse.move(20, 20)
      const state = await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return { geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme,
        rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, fontsReady: document.fonts.status === 'loaded', route: location.pathname, phase: document.querySelector('.tocktutor-workbench')?.getAttribute('data-phase'), mode: [...document.querySelectorAll('.cm-content')].some(el => el.getClientRects().length) ? 'source-with-graph' : [...document.querySelectorAll('.ProseMirror')].some(el => el.getClientRects().length) ? 'live-preview-with-graph' : 'other-with-graph',
        query: [...document.querySelectorAll('[aria-label="Filter Graph Note Paths"]')].filter(el => el.getClientRects().length).map(el => el.value), groupFields: [...document.querySelectorAll('[role="group"][aria-label^="Color Group "]')].filter(el => el.getClientRects().length).map(el => [...el.querySelectorAll('input')].map(input => input.value)), text: document.body.innerText } })
      state.graphScope = await graph.getByRole('group', { name: /^(?:Global|Local) Graph Canvas$/u })
        .filter({ visible: true }).evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')))
      validateGraphQueryCapture(file, state, text); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, [])
      const bytes = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'); assert.deepEqual(pngDimensions(bytes), [3024, 1898])
      const path = join(plan.privateRoot, file); writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' }); proof.captures.push({ file, path, sha256: sha(bytes), pixels: pngDimensions(bytes), state,
        nodes: await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').count(), edges: await graph.locator('[data-graph-edge]').count() })
    }
    await openNote('Hub.md'); let graph = await openGraph()
    await graph.getByRole('group', { name: 'Global Graph Canvas', exact: true }).waitFor()
    step = 'reload'; proof.initialQueryCase = await establishGlobalQueryCase(graph)
    const query = () => graph.getByRole('searchbox', { name: 'Filter Graph Note Paths', exact: true })
    await query().fill('path:Folder'); await counts(graph, 1, 0); await capture('graph-path-query.png', graph, ['Filter Graph', 'path:Folder', 'Graph Nodes (1)'])
    await graph.getByRole('checkbox', { name: 'Orphans', exact: true }).click(); await counts(graph, 0, 0)
    await graph.getByRole('checkbox', { name: 'Orphans', exact: true }).click(); await counts(graph, 1, 0)
    await query().fill('path:"Research Notes"'); await counts(graph, 1, 0); await graph.getByRole('button', { name: 'Research Notes/Topic.md Graph Node', exact: true }).waitFor()
    await query().fill(''); await graph.getByRole('button', { name: 'Hub.md Graph Node', exact: true }).waitFor()
    const original = await topology(graph), scans = requests.length
    const add = async (expression, hex) => { await graph.getByRole('button', { name: 'Add Group', exact: true }).click(); const row = rows(graph).last(); await row.getByRole('textbox', { name: 'Query', exact: true }).fill(expression); await row.getByRole('textbox', { name: 'Color', exact: true }).fill(hex) }
    await add('path:Archive', '#ff8800'); await add('Hidden', '#0066ff'); assert.equal(await color(graph, 'Archive/Hidden.md'), 'rgb(255, 136, 0)')
    await rows(graph).nth(1).getByRole('button', { name: 'Move Up', exact: true }).click(); assert.equal(await color(graph, 'Archive/Hidden.md'), 'rgb(0, 102, 255)')
    assert.equal(await rows(graph).first().getByRole('textbox', { name: 'Query', exact: true }).evaluate(el => el === document.activeElement), true)
    await rows(graph).first().getByRole('textbox', { name: 'Color', exact: true }).fill('#000000'); assert.equal(await color(graph, 'Archive/Hidden.md'), 'rgb(0, 0, 0)')
    await rows(graph).first().getByRole('button', { name: 'Delete Group', exact: true }).click(); assert.equal(await color(graph, 'Archive/Hidden.md'), 'rgb(255, 136, 0)')
    await graph.getByRole('button', { name: 'Undo Delete', exact: true }).click(); assert.equal(await color(graph, 'Archive/Hidden.md'), 'rgb(0, 0, 0)')
    await rows(graph).first().getByRole('textbox', { name: 'Color', exact: true }).fill('#0066ff')
    assert.deepEqual(await topology(graph), original); assert.equal(requests.length, scans); proof.appearanceOnly = true
    assert.ok((await graph.getByRole('button', { name: 'Archive/Hidden.md Graph Node', exact: true }).getAttribute('aria-description')).includes('Hidden'))
    await rows(graph).first().getByRole('textbox', { name: 'Color', exact: true }).scrollIntoViewIfNeeded(); await capture('graph-color-groups.png', graph, ['Color Groups', 'Move Up', 'Delete Group'])
    await add('path:Hub', '#ff0000'); await settings(graph, false); await page.getByRole('button', { name: 'Close Utility Panel', exact: true }).click(); await palette(page, 'Open Local Graph')
    const linked = page.locator('[data-linked-kind="graph"]:visible'), linkedGraph = linked.getByRole('region', { name: 'Graph View', exact: true })
    await linked.getByRole('heading', { name: 'Local Graph · Hub.md', exact: true }).waitFor(); await linkedGraph.getByRole('button', { name: 'Hub.md Graph Node', exact: true }).waitFor()
    assert.equal(await color(linkedGraph, 'Hub.md'), 'var(--tt-accent)'); assert.equal(await color(linkedGraph, 'Archive/Hidden.md'), 'rgb(0, 102, 255)')
    await linked.getByRole('button', { name: 'Pin', exact: true }).click(); assert.equal(await linked.getByRole('button', { name: 'Unpin', exact: true }).getAttribute('aria-pressed'), 'true')
    await page.getByRole('button', { name: 'More Note Actions', exact: true }).filter({ visible: true }).first().click(); const source = page.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true })
    if (await source.getAttribute('aria-checked') !== 'true') await source.click(); else await page.keyboard.press('Escape')
    const draftRecovery = page.waitForResponse(response => new URL(response.url()).origin === origin && new URL(response.url()).pathname === '/api/tocktutorWorkbench/saveDraft' && (response.request().postData() ?? '').includes('Unpublished graph-query draft.'))
    const editor = page.locator('.cm-content:visible').first(); await editor.click(); await editor.press('Meta+End'); await editor.press('Enter'); await page.keyboard.insertText('Unpublished graph-query draft.')
    const hubTab = page.getByRole('tab').and(page.locator(':is([title="Hub.md"],[data-tockteam-button-title="Hub.md"])')).filter({ visible: true })
    const intact = async () => { assert.equal(await hubTab.getAttribute('aria-selected'), 'true'); assert.equal(await hubTab.locator('[aria-label="Unsaved"]').count(), 1); assert.equal(sha(readFileSync(join(plan.fixtureRoot, 'Hub.md'))), plan.files['Hub.md']) }
    await intact(); await settings(linkedGraph); await rows(linkedGraph).first().getByRole('textbox', { name: 'Color', exact: true }).fill('#0066ff')
    await settings(linkedGraph, false); await capture('linked-graph-color-groups.png', linkedGraph, ['Local Graph · Hub.md', 'Unpublished graph-query draft.']); await intact()
    const recoveryResponse = await draftRecovery; assert.equal(recoveryResponse.status(), 200); proof.draftRecoveryResponse = await recoveryResponse.json()
    step = 'reload'; await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
    await page.locator('.cm-content:visible').first().filter({ hasText: 'Unpublished graph-query draft.' }).waitFor(); await hubTab.locator('[aria-label="Unsaved"]').waitFor(); await intact()
    graph = await openGraph(); await rows(graph).first().getByRole('textbox', { name: 'Query', exact: true }).waitFor(); assert.equal(await rows(graph).first().getByRole('textbox', { name: 'Query', exact: true }).inputValue(), 'Hidden')
    proof.orderAndDraftSurviveReload = true; proof.appearances = []
    for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
      budget(); step = 'appearance'; await settings(graph, false); await page.getByRole('button', { name: 'Settings', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Settings', exact: true }); await dialog.getByRole('radio', { name, exact: true }).click(); await dialog.getByRole('button', { name: theme, exact: true }).click()
      const skin = name === 'Default' ? null : `tockteam-skin-${name.toLowerCase()}`
      await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme })
      await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' }); graph = await openGraph()
      await query().focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await query().fill('path:'); const result = await sample(graph); proof.appearances.push({ name, theme, ...result })
      assert.deepEqual(result.geometry, [1512, 949, 2]); assert.equal(result.scheme, theme.toLowerCase()); assert.equal(result.skin, skin); assert.equal(result.systemDark, theme === 'Light')
      assert.ok(result.focused && result.focusVisible && result.focus !== 'none')
      assert.ok(!result.overflow && !result.controlOverflow && result.insidePane)
      await query().fill(''); await intact(); await query().press('Escape'); assert.equal(await graph.locator('summary[aria-label="Graph Settings"]').evaluate(el => el === document.activeElement), true)
    }
    await page.getByRole('button', { name: 'Settings', exact: true }).click(); const dialog = page.getByRole('dialog', { name: 'Settings', exact: true }); await dialog.getByRole('radio', { name: 'Default', exact: true }).click(); await dialog.getByRole('button', { name: 'Dark', exact: true }).click()
    await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); graph = await openGraph()
    await metrics(780); await query().focus(); proof.narrow = await sample(graph); assert.ok(proof.narrow.insidePane && !proof.narrow.overflow && !proof.narrow.controlOverflow); await metrics(1512)
    proof.finalQueryCase = { inherited: await graphQueryState(graph), established: await establishGlobalQueryCase(graph) }
    step = 'final-query'; await query().fill('path:Folder'); await counts(graph, 1, 0); await query().fill('path:'); await graph.getByRole('alert').filter({ hasText: 'Enter a path' }).waitFor(); await counts(graph, 1, 0)
    proof.finalQueryCase.invalidDraft = await graphQueryState(graph)
    await capture('graph-query-error.png', graph, ['The last applied filter is unchanged.', 'Graph Nodes (1)']); await intact(); pins(plan)
    proof.originalVaultBytesUnchanged = true; proof.unsavedDraftPreserved = true
    proof.appearanceContrastFailures = graphAppearanceContrastFailures(proof.appearances)
    assert.deepEqual(proof.appearanceContrastFailures, [], 'All eight appearances must meet 4.5:1 text and input contrast; a failed appearance never permits publication')
    assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []); proof.checksPassed = true
  } catch (error) {
    proof.checksPassed = false; proof.failure = String(error); proof.stack = error.stack; proof.failureStep = step
    if (page) proof.failureGraphState = await graphQueryState(graphRegion(page)).catch(stateError => ({ unavailable: String(stateError) }))
  }
  finally { clearTimeout(deadline); await cdp?.detach().catch(error => errors.push({ type: 'detach', message: String(error) })); await browser?.close().catch(error => errors.push({ type: 'disconnect', message: String(error) })); proof.endedAt = new Date().toISOString(); proof.checksPassed = proof.checksPassed === true && errors.length === 0 && failedRequests.length === 0; json(join(plan.privateRoot, 'queries-proof.json'), proof) }
  return proof
}

export function buildSharedGraphQueryProof(proof, cleanup, destination, publishedAt) {
  const sharedProof = { ...proof }; delete sharedProof.ownedStatus; delete sharedProof.launchDisplay
  return { ...sharedProof, captures: proof.captures.map(capture => ({ ...capture, publishedPath: join(destination, capture.file) })), cleanupPending: false, cleanup, publication: true, publishedAt }
}

export function publishGraphQueryProof(plan, proof, cleanup, destination) {
  assert.ok(proof.checksPassed && cleanup.stopped && cleanup.id === plan.owned.id && cleanup.rootPid === plan.owned.rootPid, 'Require passing checks and verified owned cleanup')
  assert.deepEqual(cleanup.remaining, [], 'Owned processes remaining'); assert.deepEqual(proof.captures.map(capture => capture.file), graphQueryScreenshots); pins(plan)
  const root = join(repo, '.beads/reports'); assert.ok(inside(root, resolve(destination)) && !existsSync(destination))
  const parent = realpathSync(dirname(destination)), reports = realpathSync(root); assert.ok(parent === reports || inside(reports, parent))
  const pending = destination + `.pending-${process.pid}`; assert.ok(!existsSync(pending)); mkdirSync(pending, { mode: 0o700 })
  try {
    for (const capture of proof.captures) { const bytes = readFileSync(capture.path); assert.equal(sha(bytes), capture.sha256); assert.deepEqual(pngDimensions(bytes), [3024, 1898]); writeFileSync(join(pending, capture.file), bytes, { mode: 0o600, flag: 'wx' }) }
    json(join(pending, 'proof.json'), buildSharedGraphQueryProof(proof, cleanup, destination, new Date().toISOString())); renameSync(pending, destination)
  } catch (error) { rmSync(pending, { recursive: true, force: true }); throw error }
  return destination
}

async function main() {
  const { values } = parseArgs({ options: { prepare: { type: 'boolean' }, root: { type: 'string' }, resources: { type: 'string' }, 'playwright-module': { type: 'string' }, screenshots: { type: 'string' }, plan: { type: 'string' } } })
  if (values.prepare) return console.log(JSON.stringify(prepareGraphQueryProof({ privateRoot: values.root, resources: values.resources, playwrightModule: values['playwright-module'], screenshots: values.screenshots?.split(',') })))
  assert.ok(values.plan, 'Supply a fresh owned --plan. Caller MUST extended_display.stop and verify the full tree before publication.')
  const plan = JSON.parse(readFileSync(values.plan)), proof = await runGraphQueryProof(plan)
  console.log(JSON.stringify({ checksPassed: proof.checksPassed, proof: join(plan.privateRoot, 'queries-proof.json'), failure: proof.failure, cleanupPending: true, publication: false })); if (!proof.checksPassed) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1 })
