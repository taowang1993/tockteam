// Connect-only Local Graph proof. The caller owns extended_display launch/stop.
// Reuse the released isolated Desktop preparer without changing frozen helpers.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { creationScreenshots, prepareCreationProof } from './tocktutor-creation-palette-proof.mjs'
import { bootstrap, pngDimensions, resolvePlaywrightBinding, validatePlan, validateState, verifyInputs, witnessClient } from './capture-tocktutor.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const inside = (root, path) => { const value = relative(root, path); return value !== '' && value !== '..' && !value.startsWith(`..${sep}`) && !isAbsolute(value) }
export const graphFilterScreenshots = ['local-directions.png', 'local-neighbors.png', 'linked-local-graph.png', 'filtered-orphans.png']

export function prepareGraphFilterProof(inputs) {
  assert.deepEqual(inputs.screenshots, graphFilterScreenshots, 'Explicit exact screenshot allowlist required')
  const result = prepareCreationProof({ ...inputs, screenshots: creationScreenshots }), prepared = JSON.parse(readFileSync(result.preparedPath))
  const notes = {
    'Hub.md': '# Hub\n\n[[Alpha]] [[Beta]]\n\nA small map for testing saved note connections.\n',
    'Alpha.md': '# Alpha\n\n[[Beta]] [[Gamma]]\n',
    'Beta.md': '# Beta\n\n[[Hub]]\n',
    'Inbound.md': '# Inbound\n\n[[Hub]]\n',
    'Archive/Hidden.md': '# Hidden\n\n[[Hub]]\n',
    'Gamma.md': '# Gamma\n\n[[Alpha]]\n',
    'Folder/Nested.md': '# Nested\n\n[[Alpha]]\n',
    'Island.md': '# Island\n\nThis note has no connections.\n',
    'Self.md': '# Self\n\n[[Self]]\n',
    'Background.canvas': '{"nodes":[],"edges":[]}\n',
  }
  for (const [file, text] of Object.entries(notes)) {
    const path = join(result.fixtureRoot, file), bytes = Buffer.from(text)
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' }); prepared.files[file] = sha(bytes)
  }
  const sources = ['settings.ts', 'graph.ts', 'route.tsx', 'note-graph.tsx', 'linked-note-pane.tsx'].map(name => join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src', name))
  sources.push(fileURLToPath(import.meta.url))
  const plan = { ...prepared, approvedSurfaces: ['graph-filters'], screenshots: inputs.screenshots,
    sourcePins: { ...prepared.sourcePins, ...Object.fromEntries(sources.map(path => [path, sha(readFileSync(path))])) } }
  const path = join(inputs.privateRoot, 'filters-prepared.json'); json(path, plan)
  return { ...result, preparedPath: path }
}

function pins(plan) {
  verifyInputs(plan)
  for (const [path, hash] of Object.entries({ ...plan.sourcePins, ...plan.runtimePins })) assert.equal(sha(readFileSync(path)), hash, `Input changed: ${path}`)
  assert.equal(sha(readFileSync(join(repo, 'scripts/tocktutor-graph-proof.mjs'))), plan.immutableGraphHelperSha256)
  assert.equal(sha(readFileSync(join(plan.artifact, 'desktop/dist/main.js'))), plan.currentMainSha256)
}

export function classifyGraphCancellation(requestUrl, error, step, ownedOrigin) {
  const url = new URL(requestUrl)
  if (url.origin !== ownedOrigin || error !== 'net::ERR_ABORTED') return null
  if (url.pathname === '/api/tocktutorWorkbench/graph' && ['direction', 'depth', 'note-navigation', 'reload', 'appearance'].includes(step)) return 'superseded-graph-read'
  if (url.pathname === '/api/tocktutorWorkbench/listTree' && ['note-navigation', 'reload', 'appearance'].includes(step)) return 'superseded-tree-read'
  // loadRelationships aborts its previous read-only links/outline pair (route.tsx).
  if (['/api/tocktutorWorkbench/links', '/api/tocktutorWorkbench/outline'].includes(url.pathname) && step === 'note-navigation') return 'superseded-note-inspection'
  return null
}

async function palette(page, name) {
  await page.locator('.tocktutor-workbench').click({ position: { x: 500, y: 100 } })
  await page.keyboard.press('Meta+p')
  const input = page.getByRole('combobox', { name: 'Search Commands', exact: true })
  await input.waitFor(); await input.fill(name); await page.getByRole('option', { name, exact: true }).click()
}
const graphRegion = page => page.getByRole('region', { name: 'Graph View', exact: true }).filter({ visible: true }).filter({ has: page.getByRole('button', { name: 'Global', exact: true }) })
const disclosure = graph => graph.locator('details:has(> summary[aria-label="Graph Settings"])')
async function settings(graph, open = true) {
  const details = disclosure(graph)
  if ((await details.getAttribute('open') !== null) !== open) await details.locator('summary').click()
}
async function checked(control, value) { if ((await control.getAttribute('aria-checked') === 'true') !== value) await control.click() }
async function counts(graph, nodes, edges) {
  await graph.locator('summary').filter({ hasText: new RegExp(`^Graph Nodes \\(${nodes}\\)$`, 'u') }).waitFor()
  await graph.evaluate(async element => { while (element.getAttribute('aria-busy') === 'true') await new Promise(resolve => requestAnimationFrame(resolve)) })
  assert.equal(await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').count(), nodes)
  assert.equal(await graph.locator('[data-graph-edge]').count(), edges)
  assert.equal(await graph.locator('details button[aria-label^="Open Note "]').count(), nodes, 'Accessible graph list differs from the canvas')
  return { nodes, edges }
}

// Measured controls, not token-name assertions. The panel is the compositing fill.
async function sampleControls(graph) {
  return graph.locator('div[aria-label="Graph Settings"]').evaluate(panel => {
    const fill = getComputedStyle(panel).backgroundColor, canvas = document.createElement('canvas'), context = canvas.getContext('2d'); canvas.width = canvas.height = 1
    const color = (value, background = fill) => { context.clearRect(0, 0, 1, 1); context.fillStyle = background; context.fillRect(0, 0, 1, 1); context.fillStyle = value; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) }
    const luma = rgb => rgb.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
    const ratio = (a, b) => { a = luma(a); b = luma(b); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }
    const select = panel.querySelector('[aria-label="Local Links"]'), neighbor = [...panel.querySelectorAll('[role="checkbox"]')].find(el => el.closest('label')?.textContent.includes('Neighbor Links'))
    const selectStyle = getComputedStyle(select), label = neighbor.closest('label'), help = document.getElementById(neighbor.getAttribute('aria-describedby'))
    const icon = neighbor.querySelector('svg'), checkboxStyle = getComputedStyle(neighbor), iconStyle = icon && getComputedStyle(icon)
    const box = panel.getBoundingClientRect(), pane = panel.closest('[aria-label="Graph View"]').getBoundingClientRect()
    const controlBoxes = [select, neighbor, label, help].map(el => { const rect = el.getBoundingClientRect(); return { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom } })
    return { geometry: [innerWidth, innerHeight, devicePixelRatio], scheme: document.documentElement.style.colorScheme,
      skin: document.body.dataset.tockteamSkin ?? null, rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
      systemDark: matchMedia('(prefers-color-scheme: dark)').matches, reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      value: select.value, focused: document.activeElement === neighbor, focusVisible: neighbor.matches(':focus-visible'),
      focusStyle: { outlineStyle: checkboxStyle.outlineStyle, outlineWidth: checkboxStyle.outlineWidth, boxShadow: checkboxStyle.boxShadow }, help: help.textContent,
      selectContrast: ratio(color(selectStyle.color, selectStyle.backgroundColor), color(selectStyle.backgroundColor)),
      labelContrast: ratio(color(getComputedStyle(label).color), color(fill)), helpContrast: ratio(color(getComputedStyle(help).color), color(fill)),
      checkedMarkContrast: icon ? ratio(color(iconStyle.color, checkboxStyle.backgroundColor), color(checkboxStyle.backgroundColor)) : null,
      overflow: panel.scrollWidth > panel.clientWidth,
      insidePane: box.left >= pane.left && box.right <= pane.right && box.top >= pane.top && box.bottom <= pane.bottom,
      controlsInsidePanel: controlBoxes.every(rect => rect.left >= box.left && rect.right <= box.right && rect.top >= box.top && rect.bottom <= box.bottom) }
  })
}

export async function runGraphFilterProof(plan) {
  validatePlan(plan, [{ id: 'graph-filters' }]); assert.deepEqual(plan.screenshots, graphFilterScreenshots); pins(plan); process.kill(plan.owned.rootPid, 0)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], failedRequests = [], cancellations = [], resources = [], tasks = []
  const proof = { ownedId: plan.owned.id, rootPid: plan.owned.rootPid, startedAt: new Date().toISOString(), sourcePins: plan.sourcePins, runtimePins: plan.runtimePins,
    currentMainSha256: plan.currentMainSha256, binding: binding.proof, captures: [], errors, failedRequests, cancellations, loadedClients: [],
    scope: 'Real private Desktop graph controls and Host graph service, exact loaded client bytes; CSS geometry emulated. No bridge/DTO mocks, installed/native-window/full SDK or human acceptance.',
    cancellationScope: 'Exact owned-origin graph/listTree read ERR_ABORTED only during the listed direction, depth, note navigation, reload or appearance changes; exact links/outline ERR_ABORTED only during note navigation, where loadRelationships aborts its prior pair. All cancellations remain recorded. No save or other mutation failure is exempt.', cleanupPending: true, publication: false }
  let browser, cdp, deadline, step = null
  const budget = () => assert.ok(Date.now() < Date.parse(plan.workDeadline), 'Owned graph-filter proof deadline exceeded')
  const clean = value => { const url = new URL(value); return url.origin + url.pathname }
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    deadline = setTimeout(() => { errors.push({ type: 'deadline' }); void browser.close().catch(() => {}) }, Date.parse(plan.workDeadline) - Date.now())
    const listen = page => {
      page.setDefaultTimeout(10000)
      page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message }))
      page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text() }) })
      page.on('requestfailed', request => {
        const failure = { url: clean(request.url()), error: request.failure()?.errorText, step }, classification = classifyGraphCancellation(request.url(), failure.error, step, new URL(page.url()).origin)
        if (classification) cancellations.push({ ...failure, classification }); else failedRequests.push(failure)
      })
    }
    for (const context of browser.contexts()) { context.on('page', listen); for (const page of context.pages()) listen(page) }
    let page
    while (!page) { budget(); page = browser.contexts().flatMap(context => context.pages()).find(item => /^http:\/\/(127\.0\.0\.1|localhost):\d+\//u.test(item.url())); if (!page) await new Promise(resolve => setTimeout(resolve, 100)) }
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    const metrics = width => cdp.send('Emulation.setDeviceMetricsOverride', { width, height: 949, deviceScaleFactor: 2, mobile: false })
    await metrics(1512); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    const origin = new URL(page.url()).origin
    page.on('response', response => {
      if (new URL(response.url()).origin !== origin || response.status() !== 200 || !/javascript/u.test(response.headers()['content-type'] ?? '')) return
      tasks.push(response.body().then(bytes => { assert.ok(bytes.length <= 64 * 1024 * 1024); resources.push({ url: response.url(), origin, bytes }) }).catch(error => errors.push({ type: 'resource', message: String(error) })))
    })
    step = 'reload'; await page.reload({ waitUntil: 'domcontentloaded' }); await bootstrap(page); await Promise.all(tasks)
    for (const client of plan.clients) {
      const compiled = readFileSync(client.path), framed = Buffer.concat([Buffer.from(client.framePrefix), compiled, Buffer.from(client.frameSuffix)])
      const observed = resources.find(resource => resource.bytes.includes(framed)); assert.ok(observed, `Current client not loaded: ${client.packageId}`)
      const witness = witnessClient(compiled, client, observed); witness.loadedUrl = clean(witness.loadedUrl); proof.loadedClients.push(witness)
    }
    const openNote = async path => {
      budget(); step = 'note-navigation'
      const show = page.getByRole('button', { name: 'Show Files', exact: true }); if (await show.isVisible()) await show.click()
      await page.getByRole('button', { name: path, exact: true }).click()
      await page.waitForURL(url => decodeURIComponent(url.pathname) === `/tocktutor/${path}`)
    }
    const openGraph = async () => { budget(); await palette(page, 'Graph View'); const graph = graphRegion(page); await graph.waitFor(); await graph.getByRole('group', { name: /^(Global|Local) Graph Canvas$/u }).waitFor(); await graph.getByRole('button', { name: 'Local', exact: true }).click(); await settings(graph); await graph.getByRole('button', { name: 'Reset Graph Viewport', exact: true }).click(); await graph.getByRole('button', { name: 'Zoom Graph Out', exact: true }).click(); await graph.getByRole('button', { name: 'Zoom Graph Out', exact: true }).click(); return graph }
    const direction = async (graph, value) => { budget(); step = 'direction'; const select = graph.getByRole('combobox', { name: 'Local Links', exact: true }); await select.focus(); await select.selectOption(value) }
    const depth = async (graph, value) => { budget(); step = 'depth'; await graph.getByRole('combobox', { name: 'Local Depth', exact: true }).selectOption(String(value)) }
    const neighbors = (graph, value) => checked(graph.getByRole('checkbox', { name: 'Neighbor Links', exact: true }), value)
    const capture = async (file, graph, expectedCounts, visible) => {
      budget(); assert.ok(plan.screenshots.includes(file)); await counts(graph, ...expectedCounts); await page.mouse.move(20, 20)
      const state = await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return {
        geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null, fontsReady: document.fonts.status === 'loaded', route: location.pathname, phase: document.querySelector('.tocktutor-workbench')?.getAttribute('data-phase'),
        mode: [...document.querySelectorAll('.cm-content')].some(el => el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden') ? 'source-with-linked-graph' : 'graph', text: document.body.innerText } })
      validateState(state, { path: 'Hub.md', text: visible }); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, [])
      const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64')
      assert.deepEqual(pngDimensions(png), [3024, 1898]); const path = join(plan.privateRoot, file); writeFileSync(path, png, { mode: 0o600, flag: 'wx' })
      proof.captures.push({ file, path, sha256: sha(png), pixels: pngDimensions(png), state, nodes: expectedCounts[0], edges: expectedCounts[1] })
    }
    await openNote('Hub.md'); let graph = await openGraph(); await depth(graph, 1); await neighbors(graph, false)
    await direction(graph, 'both'); proof.bothWithoutNeighbors = await counts(graph, 5, 5)
    await direction(graph, 'backlinks'); proof.incomingWithoutNeighbors = await counts(graph, 4, 3)
    await capture('local-directions.png', graph, [4, 3], ['Local Links', 'Incoming Links', 'Neighbor Links'])
    await direction(graph, 'outgoing'); proof.outgoingWithoutNeighbors = await counts(graph, 3, 2)
    await neighbors(graph, true); proof.outgoingWithNeighbors = await counts(graph, 3, 3)
    await direction(graph, 'both'); proof.bothWithNeighbors = await counts(graph, 5, 6)
    await capture('local-neighbors.png', graph, [5, 6], ['Local Links', 'Both Directions', 'Neighbor Links'])
    await direction(graph, 'outgoing'); await neighbors(graph, false); await settings(graph, false)
    await page.getByRole('button', { name: 'Close Utility Panel', exact: true }).click()
    await palette(page, 'Open Local Graph')
    const linked = page.locator('[data-linked-kind="graph"]:visible'), linkedGraph = linked.getByRole('region', { name: 'Graph View', exact: true })
    await linked.getByRole('heading', { name: 'Local Graph · Hub.md', exact: true }).waitFor(); await counts(linkedGraph, 3, 2)
    await settings(linkedGraph); await direction(linkedGraph, 'backlinks'); await counts(linkedGraph, 4, 3)
    assert.equal(await linkedGraph.getByRole('combobox', { name: 'Local Links', exact: true }).evaluate(el => el === document.activeElement), true)
    await direction(linkedGraph, 'outgoing'); await counts(linkedGraph, 3, 2)
    await neighbors(linkedGraph, true); await counts(linkedGraph, 3, 3); await neighbors(linkedGraph, false); await counts(linkedGraph, 3, 2)
    await settings(linkedGraph, false); proof.linkedDirectionFocusAndNeighborControl = true
    await openNote('Alpha.md'); await linked.getByRole('heading', { name: 'Local Graph · Alpha.md', exact: true }).waitFor(); await counts(linkedGraph, 3, 2)
    await openNote('Hub.md'); await linked.getByRole('heading', { name: 'Local Graph · Hub.md', exact: true }).waitFor(); await counts(linkedGraph, 3, 2)
    proof.linkedFollowsExactOwner = true
    await linked.getByRole('button', { name: 'Pin', exact: true }).click()
    assert.equal(await linked.getByRole('button', { name: 'Unpin', exact: true }).getAttribute('aria-pressed'), 'true')
    // Ordinary note navigation intentionally saves a dirty note (route.tsx).
    // Check owner following/pinning before making the independently tested draft.
    await openNote('Beta.md'); await linked.getByRole('heading', { name: 'Local Graph · Hub.md', exact: true }).waitFor(); await counts(linkedGraph, 3, 2)
    proof.pinnedLinkedOwnerRetained = true
    const hubTab = page.getByRole('tab').and(page.locator(':is([title="Hub.md"],[data-tockteam-button-title="Hub.md"])')).filter({ visible: true })
    await hubTab.click(); await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/Hub.md')
    const draftIntact = async () => {
      assert.equal(await hubTab.getAttribute('aria-selected'), 'true')
      assert.equal(await hubTab.locator('[aria-label="Unsaved"]').count(), 1, 'The original draft was silently saved or lost')
      assert.equal(sha(readFileSync(join(plan.fixtureRoot, 'Hub.md'))), plan.files['Hub.md'], 'Graph verification changed the saved note')
    }
    await page.getByRole('button', { name: 'More Note Actions', exact: true }).filter({ visible: true }).first().click()
    const sourceMode = page.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true })
    if (await sourceMode.getAttribute('aria-checked') !== 'true') await sourceMode.click(); else await page.keyboard.press('Escape')
    const editor = page.locator('.cm-content:visible').first(); await editor.click(); await editor.press('Meta+End'); await editor.press('Enter'); await page.keyboard.insertText('Unpublished graph-filter draft.')
    await linked.getByRole('status').filter({ hasText: 'Relationships reflect the saved note.' }).waitFor()
    await draftIntact(); await settings(linkedGraph, false); await capture('linked-local-graph.png', linkedGraph, [3, 2], ['Local Graph · Hub.md', 'Unpublished graph-filter draft.', 'Graph Nodes (3)'])
    assert.ok((await editor.innerText()).includes('Unpublished graph-filter draft.'))
    graph = await openGraph(); await depth(graph, 2); proof.depthTwoTraversalAndCycle = await counts(graph, 4, 5)
    await depth(graph, 1); await counts(graph, 3, 2); await draftIntact(); await settings(graph, false)
    await page.getByRole('button', { name: 'Close Utility Panel', exact: true }).click()
    step = 'reload'; await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
    assert.ok((await page.locator('.cm-content:visible').first().innerText()).includes('Unpublished graph-filter draft.')); await draftIntact()
    graph = await openGraph(); assert.equal(await graph.getByRole('combobox', { name: 'Local Links', exact: true }).inputValue(), 'outgoing')
    assert.equal(await graph.getByRole('combobox', { name: 'Local Depth', exact: true }).inputValue(), '1')
    assert.equal(await graph.getByRole('checkbox', { name: 'Neighbor Links', exact: true }).getAttribute('aria-checked'), 'false'); await counts(graph, 3, 2)
    proof.preferencesAndDraftSurviveReload = true
    proof.appearances = []
    for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
      budget(); step = 'appearance'; await settings(graph, false)
      await page.getByRole('button', { name: 'Settings', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Settings', exact: true })
      await dialog.getByRole('radio', { name, exact: true }).click(); await dialog.getByRole('button', { name: theme, exact: true }).click()
      const skin = name === 'Default' ? null : `tockteam-skin-${name.toLowerCase()}`
      await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme })
      await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' })
      await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
      graph = await openGraph(); await graph.getByRole('combobox', { name: 'Local Links', exact: true }).focus(); await page.keyboard.press('Tab')
      assert.equal(await graph.getByRole('checkbox', { name: 'Neighbor Links', exact: true }).evaluate(el => el === document.activeElement), true)
      await page.keyboard.press('Space'); await counts(graph, 3, 3)
      const sample = await sampleControls(graph); assert.deepEqual(sample.geometry, [1512, 949, 2]); assert.equal(sample.scheme, theme.toLowerCase()); assert.equal(sample.skin, skin)
      assert.equal(sample.systemDark, theme === 'Light'); assert.equal(sample.reducedMotion, true); assert.equal(sample.focused, true); assert.equal(sample.focusVisible, true)
      assert.ok(sample.focusStyle.boxShadow !== 'none' || sample.focusStyle.outlineStyle !== 'none' && parseFloat(sample.focusStyle.outlineWidth) > 0)
      assert.ok(sample.selectContrast >= 4.5 && sample.labelContrast >= 4.5 && sample.helpContrast >= 4.5); assert.ok(sample.checkedMarkContrast >= 3)
      assert.equal(sample.overflow, false); assert.equal(sample.insidePane, true); assert.equal(sample.controlsInsidePanel, true)
      proof.appearances.push({ name, theme, ...sample }); await page.keyboard.press('Space'); await counts(graph, 3, 2); await draftIntact()
    }
    step = 'appearance'; await settings(graph, false); await page.getByRole('button', { name: 'Settings', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Settings', exact: true }); await dialog.getByRole('radio', { name: 'Default', exact: true }).click(); await dialog.getByRole('button', { name: 'Dark', exact: true }).click()
    await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); graph = await openGraph()
    await metrics(780); await graph.getByRole('combobox', { name: 'Local Links', exact: true }).focus(); await page.keyboard.press('Tab')
    proof.narrow = await sampleControls(graph); assert.deepEqual(proof.narrow.geometry, [780, 949, 2]); assert.equal(proof.narrow.overflow, false); assert.equal(proof.narrow.insidePane, true); assert.equal(proof.narrow.controlsInsidePanel, true)
    await metrics(1512); await graph.getByRole('button', { name: 'Global', exact: true }).click()
    assert.equal(await graph.getByRole('combobox', { name: 'Local Links', exact: true }).count(), 0)
    const query = graph.getByRole('searchbox', { name: 'Filter Graph Note Paths', exact: true }), orphans = graph.getByRole('checkbox', { name: 'Orphans', exact: true })
    await query.fill('Island.md'); await checked(orphans, false); proof.hiddenFilteredOrphan = await counts(graph, 0, 0)
    await graph.getByText('No graph nodes match these filters.', { exact: true }).waitFor()
    await checked(orphans, true); proof.restoredFilteredOrphan = await counts(graph, 1, 0)
    await checked(orphans, false); await capture('filtered-orphans.png', graph, [0, 0], ['Filter Note Paths', 'No graph nodes match these filters.'])
    await query.fill('Self.md'); proof.selfLinkIsConnection = await counts(graph, 1, 1)
    await draftIntact(); pins(plan); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []); proof.originalVaultBytesUnchanged = true; proof.unsavedDraftPreserved = true; proof.checksPassed = true
  } catch (error) { proof.checksPassed = false; proof.failure = String(error); proof.stack = error.stack }
  finally {
    clearTimeout(deadline); await cdp?.detach().catch(error => errors.push({ type: 'detach', message: String(error) })); await browser?.close().catch(error => errors.push({ type: 'disconnect', message: String(error) }))
    proof.endedAt = new Date().toISOString(); proof.checksPassed = proof.checksPassed === true && errors.length === 0 && failedRequests.length === 0
    json(join(plan.privateRoot, 'filters-proof.json'), proof)
  }
  return proof
}

export function publishGraphFilterProof(plan, proof, cleanup, destination) {
  assert.ok(proof.checksPassed && cleanup.stopped && cleanup.id === plan.owned.id && cleanup.rootPid === plan.owned.rootPid, 'Require passing checks and verified owned cleanup')
  assert.deepEqual(cleanup.remaining, [], 'Owned processes remaining'); assert.deepEqual(proof.captures.map(capture => capture.file), graphFilterScreenshots); pins(plan)
  const root = join(repo, '.beads/reports'); assert.ok(inside(root, resolve(destination)) && !existsSync(destination))
  const parent = realpathSync(dirname(destination)), reports = realpathSync(root)
  assert.ok(parent === reports || inside(reports, parent), 'Publication parent escapes reports')
  const pending = destination + `.pending-${process.pid}`; assert.ok(!existsSync(pending)); mkdirSync(pending, { mode: 0o700 })
  try {
    for (const capture of proof.captures) { const bytes = readFileSync(capture.path); assert.equal(sha(bytes), capture.sha256); assert.deepEqual(pngDimensions(bytes), [3024, 1898]); writeFileSync(join(pending, capture.file), bytes, { mode: 0o600, flag: 'wx' }) }
    json(join(pending, 'proof.json'), { ...proof, captures: proof.captures.map(capture => ({ ...capture, publishedPath: join(destination, capture.file) })), cleanupPending: false, cleanup, publication: true, publishedAt: new Date().toISOString() })
    renameSync(pending, destination)
  } catch (error) { rmSync(pending, { recursive: true, force: true }); throw error }
  return destination
}

async function main() {
  const { values } = parseArgs({ options: { prepare: { type: 'boolean' }, root: { type: 'string' }, resources: { type: 'string' }, 'playwright-module': { type: 'string' }, screenshots: { type: 'string' }, plan: { type: 'string' } } })
  if (values.prepare) return console.log(JSON.stringify(prepareGraphFilterProof({ privateRoot: values.root, resources: values.resources, playwrightModule: values['playwright-module'], screenshots: values.screenshots?.split(',') })))
  assert.ok(values.plan, 'Supply a fresh owned --plan. Caller MUST extended_display.stop and verify the full tree before publication.')
  const plan = JSON.parse(readFileSync(values.plan)), proof = await runGraphFilterProof(plan)
  console.log(JSON.stringify({ checksPassed: proof.checksPassed, proof: join(plan.privateRoot, 'filters-proof.json'), failure: proof.failure, cleanupPending: true, publication: false }))
  if (!proof.checksPassed) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1 })
