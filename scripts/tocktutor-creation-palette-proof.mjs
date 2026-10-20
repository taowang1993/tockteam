// Connect-only command proof. Launch/stop exclusively through extended_display.
// Reuses the released real-Desktop preparer; no Gallery or personal clipboard access.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, cpSync, existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { prepareGraphProof } from './tocktutor-graph-proof.mjs'
import { bootstrap, pngDimensions, resolvePlaywrightBinding, validatePlan, validateState, verifyInputs, witnessClient } from './capture-tocktutor.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const inside = (root, path) => { const value = relative(root, path); return value !== '' && value !== '..' && !value.startsWith(`..${sep}`) && !isAbsolute(value) }
export const creationScreenshots = ['creation-commands.png', 'new-folder.png', 'new-canvas.png', 'new-note-to-right.png']

export function prepareCreationProof(inputs) {
  assert.deepEqual(inputs.screenshots, creationScreenshots, 'Explicit exact screenshot allowlist required')
  const result = prepareGraphProof(inputs), prepared = JSON.parse(readFileSync(result.preparedPath))
  // Only replace this fresh preparer's own hash-matching scene, never a user vault.
  for (const [file, hash] of Object.entries(prepared.files)) {
    assert.equal(sha(readFileSync(join(result.fixtureRoot, file))), hash)
    if (file !== 'comparison.md') rmSync(join(result.fixtureRoot, file))
  }
  const comparison = Buffer.from('# Workshop Notes\n\nKeep this note draft while trying the new commands.\n')
  writeFileSync(join(result.fixtureRoot, 'comparison.md'), comparison, { mode: 0o600 })
  prepared.files['comparison.md'] = sha(comparison)
  const target = join(prepared.artifact, 'resources/dsh-runtime/node_modules/tockbot-note-runtime')
  assert.ok(inside(realpathSync(inputs.privateRoot), realpathSync(target)))
  const runtime = join(repo, 'plugins/tocktutor/packages/tockbot-note-runtime')
  cpSync(join(runtime, 'package.json'), join(target, 'package.json'))
  cpSync(join(runtime, 'lib'), join(target, 'lib'), { recursive: true, mode: constants.COPYFILE_FICLONE })
  const sourceFiles = ['src/desktop-native-policy.ts', 'scripts/tocktutor-creation-palette-proof.mjs',
    'plugins/tocktutor/packages/tockbot-note-runtime/src/index.ts',
    ...['route.tsx', 'host-read.ts', 'types.ts', 'note-link.ts'].map(name => `plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/${name}`)]
  const sourcePins = Object.fromEntries(sourceFiles.map(path => [join(repo, path), sha(readFileSync(join(repo, path)))]))
  const runtimePins = Object.fromEntries(['index.js', 'index.d.ts'].map(name => [join(target, 'lib', name), sha(readFileSync(join(runtime, 'lib', name)))]))
  const plan = { ...prepared, files: { 'comparison.md': prepared.files['comparison.md'] }, approvedSurfaces: ['creation'],
    screenshots: inputs.screenshots, sourcePins, runtimePins, immutableGraphHelperSha256: sha(readFileSync(join(repo, 'scripts/tocktutor-graph-proof.mjs'))) }
  const path = join(inputs.privateRoot, 'creation-prepared.json'); json(path, plan)
  return { ...result, preparedPath: path }
}

function pins(plan) {
  verifyInputs(plan)
  for (const [path, hash] of Object.entries({ ...plan.sourcePins, ...plan.runtimePins })) assert.equal(sha(readFileSync(path)), hash, `Input changed: ${path}`)
  assert.equal(sha(readFileSync(join(repo, 'scripts/tocktutor-graph-proof.mjs'))), plan.immutableGraphHelperSha256)
  assert.equal(sha(readFileSync(join(plan.artifact, 'desktop/dist/main.js'))), plan.currentMainSha256)
}

async function palette(page, name) {
  await page.locator('.tocktutor-workbench').click({ position: { x: 500, y: 100 } })
  await page.keyboard.press('Meta+p')
  const input = page.getByRole('combobox', { name: 'Search Commands', exact: true })
  await input.waitFor()
  if (name) { await input.fill(name); await page.getByRole('option', { name, exact: true }).click() }
}

async function appearances(page, budget) {
  const results = []
  for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
    budget()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
    await settings.getByRole('radio', { name, exact: true }).click()
    await settings.getByRole('button', { name: theme, exact: true }).click()
    const skin = name === 'Default' ? null : `tockteam-skin-${name.toLowerCase()}`
    await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme })
    await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' })
    await page.getByRole('button', { name: 'TockTutor', exact: true }).click()
    await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
    await palette(page, 'New Folder')
    const dialog = page.getByRole('dialog', { name: 'New Folder', exact: true })
    await dialog.waitFor()
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Folder Path' || document.activeElement?.id === document.querySelector('[role="dialog"] input')?.id)
    const sample = await dialog.evaluate(element => {
      const style = getComputedStyle(element), input = element.querySelector('input'), inputStyle = getComputedStyle(input), box = element.getBoundingClientRect()
      const canvas = document.createElement('canvas'), context = canvas.getContext('2d'); canvas.width = canvas.height = 1
      const colors = (value, background = style.backgroundColor) => { context.clearRect(0, 0, 1, 1); context.fillStyle = background; context.fillRect(0, 0, 1, 1); context.fillStyle = value; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) }
      const luma = color => color.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
      const ratio = (a, b) => { a = luma(colors(a, b)); b = luma(colors(b)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }
      return { scheme: document.documentElement.style.colorScheme, skin: document.body.dataset.tockteamSkin ?? null,
        geometry: [innerWidth, innerHeight, devicePixelRatio], systemDark: matchMedia('(prefers-color-scheme: dark)').matches,
        textContrast: ratio(style.color, style.backgroundColor), inputContrast: ratio(inputStyle.color, inputStyle.backgroundColor),
        focused: document.activeElement === input, overflow: element.scrollWidth > element.clientWidth,
        insideViewport: box.left >= 0 && box.top >= 40 && box.right <= innerWidth && box.bottom <= innerHeight }
    })
    assert.deepEqual(sample.geometry, [1512, 949, 2]); assert.equal(sample.scheme, theme.toLowerCase()); assert.equal(sample.skin, skin)
    assert.ok(sample.textContrast >= 4.5 && sample.inputContrast >= 4.5); assert.equal(sample.focused, true); assert.equal(sample.overflow, false); assert.equal(sample.insideViewport, true)
    results.push({ name, theme, ...sample })
    await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' })
    assert.equal(await page.getByRole('combobox', { name: 'Search Commands', exact: true }).count(), 0)
  }
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
  await settings.getByRole('radio', { name: 'Default', exact: true }).click(); await settings.getByRole('button', { name: 'Dark', exact: true }).click()
  await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  return results
}

export async function runCreationProof(plan) {
  validatePlan(plan, [{ id: 'creation' }]); assert.deepEqual(plan.screenshots, creationScreenshots); pins(plan); process.kill(plan.owned.rootPid, 0)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], failedRequests = [], supersededTreeReads = [], resourceTasks = [], resources = []
  let mutation = null
  const proof = { ownedId: plan.owned.id, rootPid: plan.owned.rootPid, startedAt: new Date().toISOString(), captures: [], errors, failedRequests, supersededTreeReads,
    cancellationScope: 'Only owned-origin listTree ERR_ABORTED during these explicit creation workflows; refreshTree cancels superseded reads. All other request failures remain fatal. Fresh rendered files and actual final vault bytes must still match.',
    loadedClients: [], sourcePins: plan.sourcePins, runtimePins: plan.runtimePins, currentMainSha256: plan.currentMainSha256, binding: binding.proof,
    scope: 'Real isolated Desktop command/Host flows. CSS geometry emulated. Clipboard write is intercepted ONLY on the owned renderer; no native clipboard, OS protocol handoff, shortcuts, installed/full-suite or human acceptance.', cleanupPending: true, publication: false }
  const budget = () => assert.ok(Date.now() < Date.parse(plan.workDeadline), 'Owned command proof deadline exceeded')
  const clean = value => { try { const url = new URL(value); return url.origin + url.pathname } catch { return String(value) } }
  let browser, cdp, deadline
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    deadline = setTimeout(() => { errors.push({ type: 'deadline' }); void browser.close().catch(() => {}) }, Date.parse(plan.workDeadline) - Date.now())
    const listen = page => {
      page.setDefaultTimeout(12000)
      page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message }))
      page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text() }) })
      page.on('requestfailed', request => {
        const failure = { url: clean(request.url()), error: request.failure()?.errorText, mutation }
        const url = new URL(request.url())
        if (mutation !== null && url.origin === new URL(page.url()).origin && url.pathname === '/api/tocktutorWorkbench/listTree' && failure.error === 'net::ERR_ABORTED') supersededTreeReads.push(failure)
        else failedRequests.push(failure)
      })
    }
    for (const context of browser.contexts()) { context.on('page', listen); for (const page of context.pages()) listen(page) }
    let page
    while (!page) { budget(); page = browser.contexts().flatMap(context => context.pages()).find(item => /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(item.url())); if (!page) await new Promise(resolve => setTimeout(resolve, 100)) }
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    const origin = new URL(page.url()).origin
    page.on('response', response => {
      if (new URL(response.url()).origin !== origin || response.status() !== 200 || !/javascript/.test(response.headers()['content-type'] ?? '')) return
      resourceTasks.push(response.body().then(bytes => { assert.ok(bytes.length <= 64 * 1024 * 1024); resources.push({ url: response.url(), origin, bytes }) }).catch(error => errors.push({ type: 'resource', message: String(error) })))
    })
    await page.reload({ waitUntil: 'domcontentloaded' }); await bootstrap(page); await Promise.all(resourceTasks)
    for (const client of plan.clients) {
      const compiled = readFileSync(client.path), framed = Buffer.concat([Buffer.from(client.framePrefix), compiled, Buffer.from(client.frameSuffix)])
      const observed = resources.find(resource => resource.bytes.includes(framed)); assert.ok(observed, `Current client not loaded: ${client.packageId}`)
      const witness = witnessClient(compiled, client, observed); witness.loadedUrl = clean(witness.loadedUrl); proof.loadedClients.push(witness)
    }
    proof.appearances = await appearances(page, budget)
    const showFiles = page.getByRole('button', { name: 'Show Files', exact: true })
    if (await showFiles.isVisible()) await showFiles.click()
    await page.getByRole('button', { name: 'comparison.md', exact: true }).click()
    await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/comparison.md')
    const source = page.locator('.cm-content:visible').first()
    await page.getByRole('button', { name: 'More Note Actions', exact: true }).filter({ visible: true }).first().click()
    const sourceMode = page.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true })
    if (await sourceMode.getAttribute('aria-checked') !== 'true') await sourceMode.click(); else await page.keyboard.press('Escape')
    await source.waitFor(); await source.click(); await page.keyboard.press('Meta+End'); await page.keyboard.type('\nUnpublished original draft.\n')
    const originalBytes = readFileSync(join(plan.fixtureRoot, 'comparison.md'))
    await page.evaluate(() => { globalThis.__creationClipboard = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { globalThis.__creationClipboard.push(text) } } }) })
    const capture = async (file, path, visible) => {
      budget(); assert.ok(plan.screenshots.includes(file))
      const state = await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return {
        geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null, fontsReady: document.fonts.status === 'loaded', route: location.pathname, phase: document.querySelector('.tocktutor-workbench')?.getAttribute('data-phase'),
        visibleModes: [document.querySelector('.cm-content:focus') ? 'focused-source' : null, document.querySelector('.cm-content') ? 'source' : null, document.querySelector('.ProseMirror') ? 'live-preview' : null, document.querySelector('[aria-label="Canvas Board"]') ? 'canvas' : null].filter(Boolean),
        activePath: decodeURIComponent(location.pathname).slice('/tocktutor/'.length), inputs: [...document.querySelectorAll('[role="dialog"] input')].map(input => ({ label: input.getAttribute('aria-label'), value: input.value })), text: document.body.innerText } })
      validateState(state, { path, text: visible }); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, [])
      const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64')
      assert.deepEqual(pngDimensions(png), [3024, 1898]); const output = join(plan.privateRoot, file)
      writeFileSync(output, png, { mode: 0o600, flag: 'wx' }); proof.captures.push({ file, path: output, sha256: sha(png), pixels: pngDimensions(png), state })
    }
    await palette(page)
    const labels = (await page.getByRole('option').allTextContents()).map(value => value.trim())
    assert.equal(labels.length, 89); assert.equal(new Set(labels).size, 89)
    for (const label of ['New Folder', 'New Canvas', 'New Note to the Right', 'Copy TockTutor Note Link']) assert.ok(labels.includes(label))
    proof.commandCount = labels.length
    await page.getByRole('combobox', { name: 'Search Commands', exact: true }).fill('New')
    await capture('creation-commands.png', 'comparison.md', ['Commands', 'New Folder', 'New Canvas', 'New Note to the Right'])
    await page.keyboard.press('Escape')
    mutation = 'folder'
    await palette(page, 'New Folder')
    let dialog = page.getByRole('dialog', { name: 'New Folder', exact: true })
    await dialog.getByRole('textbox', { name: 'Folder Path', exact: true }).fill('Palette Notes')
    assert.equal(await dialog.getByRole('textbox', { name: 'Folder Path', exact: true }).inputValue(), 'Palette Notes')
    await capture('new-folder.png', 'comparison.md', ['New Folder', 'Folder Path'])
    await dialog.getByRole('button', { name: 'New Folder', exact: true }).click(); await dialog.waitFor({ state: 'hidden' })
    assert.equal(statSync(join(plan.fixtureRoot, 'Palette Notes')).isDirectory(), true)
    mutation = 'canvas'
    await palette(page, 'New Canvas')
    dialog = page.getByRole('dialog', { name: 'New Canvas', exact: true })
    await dialog.getByRole('textbox', { name: 'Canvas Path', exact: true }).fill('Palette Notes/Map.canvas')
    await dialog.getByRole('button', { name: 'New Canvas', exact: true }).click(); await dialog.waitFor({ state: 'hidden' })
    await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/Palette Notes/Map.canvas')
    assert.deepEqual(JSON.parse(readFileSync(join(plan.fixtureRoot, 'Palette Notes/Map.canvas'))), { nodes: [], edges: [] })
    await page.getByRole('region', { name: 'Canvas Board', exact: true }).waitFor()
    assert.equal(await page.getByRole('button', { name: 'Add Text Card', exact: true }).isEnabled(), true)
    proof.canvasBoardEditable = true
    await capture('new-canvas.png', 'Palette Notes/Map.canvas', ['Map'])
    await page.getByRole('tab').filter({ hasText: 'comparison' }).filter({ visible: true }).first().click()
    await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/comparison.md')
    assert.ok((await page.locator('.cm-content:visible').first().innerText()).includes('Unpublished original draft.'))
    mutation = null
    await palette(page, 'Copy TockTutor Note Link')
    await page.waitForFunction(() => globalThis.__creationClipboard.length === 1)
    const copied = await page.evaluate(() => globalThis.__creationClipboard[0]), url = new URL(copied)
    assert.equal(url.protocol, 'tocktutor:'); assert.equal(url.hostname, 'open'); assert.match(url.searchParams.get('vault'), /^vault:[0-9a-f]{64}$/); assert.equal(url.searchParams.get('file'), 'comparison.md')
    assert.deepEqual([...url.searchParams.keys()].sort(), ['file', 'vault']); proof.copiedLink = copied
    mutation = 'note-right'
    await palette(page, 'New Note to the Right')
    dialog = page.getByRole('dialog', { name: 'New Note to the Right', exact: true })
    await dialog.getByRole('textbox', { name: 'Note Path', exact: true }).fill('Palette Notes/Companion.md')
    await dialog.getByRole('button', { name: 'New Note to the Right', exact: true }).click(); await dialog.waitFor({ state: 'hidden' })
    await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/Palette Notes/Companion.md')
    assert.equal(readFileSync(join(plan.fixtureRoot, 'Palette Notes/Companion.md'), 'utf8'), '')
    assert.ok((await page.locator('.cm-content:visible').allTextContents()).some(text => text.includes('Unpublished original draft.')))
    assert.deepEqual(readFileSync(join(plan.fixtureRoot, 'comparison.md')), originalBytes)
    await capture('new-note-to-right.png', 'Palette Notes/Companion.md', ['Companion', 'Unpublished original draft.'])
    proof.draftPreserved = true; proof.realHostFolderAndDocumentCreation = true
    pins(plan); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []); proof.checksPassed = true
  } catch (error) { proof.checksPassed = false; proof.failure = String(error); proof.stack = error.stack }
  finally {
    clearTimeout(deadline); await cdp?.detach().catch(error => errors.push({ type: 'detach', message: String(error) })); await browser?.close().catch(error => errors.push({ type: 'disconnect', message: String(error) }))
    proof.endedAt = new Date().toISOString(); proof.checksPassed = proof.checksPassed === true && errors.length === 0 && failedRequests.length === 0
    json(join(plan.privateRoot, 'creation-proof.json'), proof)
  }
  return proof
}

export function publishCreationProof(plan, proof, cleanup, destination) {
  assert.ok(proof.checksPassed && cleanup.stopped && cleanup.id === plan.owned.id && cleanup.rootPid === plan.owned.rootPid)
  assert.deepEqual(cleanup.remaining, []); assert.deepEqual(proof.captures.map(capture => capture.file), creationScreenshots); pins(plan)
  const root = join(repo, '.beads/reports'); assert.ok(inside(root, resolve(destination)) && !existsSync(destination))
  const parent = realpathSync(dirname(destination)), reports = realpathSync(root)
  assert.ok(parent === reports || inside(reports, parent), 'Proof destination escapes the reports directory')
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
  if (values.prepare) return console.log(JSON.stringify(prepareCreationProof({ privateRoot: values.root, resources: values.resources, playwrightModule: values['playwright-module'], screenshots: values.screenshots?.split(',') })))
  assert.ok(values.plan, 'Supply fresh owned --plan or --prepare inputs. Caller MUST extended_display.stop and verify the full tree before publication.')
  const plan = JSON.parse(readFileSync(values.plan)), proof = await runCreationProof(plan)
  console.log(JSON.stringify({ checksPassed: proof.checksPassed, proof: join(plan.privateRoot, 'creation-proof.json'), failure: proof.failure, cleanupPending: true, publication: false }))
  if (!proof.checksPassed) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1 })
