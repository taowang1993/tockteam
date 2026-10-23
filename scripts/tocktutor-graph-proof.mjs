// Prepare an isolated real Desktop fixture or CONNECT to an extended_display receipt.
// This helper never launches Electron, publishes a Gallery, or opens a user vault.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, cpSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import * as os from 'node:os'
import childProcess from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { bootstrap, executeSurface, pngDimensions, resolvePlaywrightBinding, selectSurfaces, validatePlan, validateState, verifyInputs, witnessClient } from './capture-tocktutor.mjs'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const inside = (root, path) => { const part = relative(resolve(root), resolve(path)); return part !== '' && part !== '..' && !part.startsWith(`..${sep}`) && !isAbsolute(part) }
const temporary = path => [realpathSync('/tmp'), realpathSync(os.tmpdir())].some(root => inside(root, realpathSync(path)))

export function prepareGraphProof({ privateRoot, resources, playwrightModule, allowCurrentStage = false }) {
  assert.ok(isAbsolute(privateRoot) && temporary(privateRoot), 'Use a fresh isolated temporary directory')
  assert.ok(isAbsolute(resources) && (temporary(resources) || (allowCurrentStage === true && realpathSync(resources) === realpathSync(join(repo, '.stage')))), 'Resources must be a copied temporary runtime, not an installed user app')
  const pin = JSON.parse(readFileSync(join(repo, 'dsh-source.json')))
  assert.equal(JSON.parse(readFileSync(join(resources, 'dsh-runtime/package.json'))).version, pin.version)
  const artifact = join(privateRoot, 'artifact'), fixtureRoot = join(privateRoot, 'vault'), desktop = join(artifact, 'desktop')
  assert.ok(!existsSync(artifact) && !existsSync(fixtureRoot), 'Never overwrite a prior run')
  mkdirSync(desktop, { recursive: true, mode: 0o700 })
  mkdirSync(fixtureRoot, { mode: 0o700 })
  cpSync(resources, join(artifact, 'resources'), { recursive: true, mode: constants.COPYFILE_FICLONE })
  cpSync(join(repo, 'dist'), join(desktop, 'dist'), { recursive: true, mode: constants.COPYFILE_FICLONE })
  cpSync(join(repo, 'package.json'), join(desktop, 'package.json'))
  const modules = join(artifact, 'resources/dsh-runtime/node_modules')
  const copyPackage = (source, target) => {
    assert.ok(inside(realpathSync(privateRoot), realpathSync(target)), 'Copied package escapes the owned run')
    cpSync(join(source, 'package.json'), join(target, 'package.json'))
    cpSync(join(source, 'dist'), join(target, 'dist'), { recursive: true, mode: constants.COPYFILE_FICLONE })
  }
  copyPackage(repo, join(modules, '@tockteam/desktop'))
  copyPackage(join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench'), join(modules, '@tockteam/tocktutor-workbench'))
  for (const name of ['skins', 'sidebar', 'panel-controls', 'pinned-summary', 'save-as-image', 'plugin-marketplace', 'better-sidebar-runtime', 'tui', 'trusted-raycast']) {
    const target = join(modules, '@tockteam', name), generated = join(repo, 'dist/plugins', name)
    if (!existsSync(target) || !existsSync(generated)) continue
    assert.ok(inside(realpathSync(privateRoot), realpathSync(target)))
    cpSync(generated, join(target, 'dist'), { recursive: true, mode: constants.COPYFILE_FICLONE })
  }
  const inspection = 'tockbot-note-vault/inspection.js'
  assert.equal(sha(readFileSync(join(modules, inspection))), sha(readFileSync(join(repo, 'plugins/tocktutor/packages', inspection))), 'The real vault inspector must match current source')
  const files = {}, writeNote = (name, text) => { const bytes = Buffer.from(text); writeFileSync(join(fixtureRoot, name), bytes, { mode: 0o600, flag: 'wx' }); files[name] = sha(bytes) }
  writeNote('comparison.md', '# Markdown Rendering Lab\n\nGraph reliability: highlighting, and inline code in one paragraph.\n\n[[Z000]] [[Z002]] ![[pic.png]]\n\n#review\n')
  writeNote('Orphan.md', '# An Unlinked Note\n')
  for (let index = 0; index < 178; index += 1) writeNote(`Z${String(index).padStart(3, '0')}.md`, `# Graph Note ${index}\n\n[[${index === 177 ? 'comparison' : `Z${String(index + 1).padStart(3, '0')}`}]]\n`)
  const image = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  writeFileSync(join(fixtureRoot, 'pic.png'), image, { mode: 0o600, flag: 'wx' }); files['pic.png'] = sha(image)
  const loader = readFileSync(join(modules, '@deepseek-ai/dsh-client-modules/lib/index.js'), 'utf8')
  assert.ok(loader.includes('source.replace(SOURCE_URL_TRAILER, "").replace(SOURCE_MAP_TRAILER, "")') && loader.includes('`${prepared.source};\\n`'), 'Review a changed pinned module loader before witnessing its bytes')
  const clients = ['skins', 'tocktutor-workbench'].map(name => {
    const id = `@tockteam/${name}`, rawPath = join(modules, id, 'dist/client.js'), raw = readFileSync(rawPath)
    const normalized = raw.toString('utf8').replace(/(?:\r?\n)?\/\/# sourceURL=([^\r\n]+)(?:\r?\n)?$/, '').replace(/(?:\r?\n)?\/\/# sourceMappingURL=[^\r\n]*(?:\r?\n)?$/, '') + '\n'
    const prefix = `window.__ModuleLoader__.load({ id: ${JSON.stringify(id)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;\n`, footer = 'return module.exports; } });\n'
    assert.ok(normalized.startsWith(prefix) && normalized.endsWith(footer), 'Unexpected actual compiled registration')
    const body = Buffer.from(normalized.slice(prefix.length, -footer.length)), path = join(artifact, `${name}.normalized-body.js`)
    writeFileSync(path, body, { mode: 0o600, flag: 'wx' })
    return { packageId: id, path, sha256: sha(body), framePrefix: prefix, frameSuffix: footer + ';\n', rawPath, rawSha256: sha(raw), loaderSha256: sha(Buffer.from(loader)), identity: 'All executable bytes after the actual pinned debug-trailer normalization' }
  })
  const entry = join(privateRoot, 'entry.mjs'), preparedPath = join(privateRoot, 'prepared.json')
  writeFileSync(entry, `import { bootGraphProof } from ${JSON.stringify(pathToFileURL(fileURLToPath(import.meta.url)).href)};\nbootGraphProof(${JSON.stringify(preparedPath)});\n`, { mode: 0o600, flag: 'wx' })
  const prepared = { privateRoot, fixtureRoot, entry, artifact, files, clients, approvedSurfaces: ['graph'], playwrightModule,
    realHome: process.env.HOME, pinnedRuntime: pin, sourceHashes: Object.fromEntries(['graph.ts', 'route.tsx', 'note-graph.tsx'].map(name => [name, sha(readFileSync(join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src', name)))])),
    currentMainSha256: sha(readFileSync(join(desktop, 'dist/main.js'))), generatedMainSha256: sha(readFileSync(join(repo, 'dist/main.js'))) }
  assert.equal(prepared.currentMainSha256, prepared.generatedMainSha256)
  json(preparedPath, prepared)
  return { privateRoot, entry, preparedPath, fixtureRoot }
}

// Called by an owned extended-display entry or the explicitly authorized main-display supervisor.
export function bootGraphProof(preparedPath, launch = {}) {
  if (launch.electron !== undefined) assert.equal(launch.authorization, 'user-approved-main-display', 'An alternate launch requires explicit human main-display authorization')
  const plan = JSON.parse(readFileSync(preparedPath)), electron = launch.electron ?? globalThis[Symbol.for('pi.extended-display.electron')]
  assert.ok(process.versions.electron && electron, 'Require an owned extended_display or explicitly approved main-display launch')
  assert.ok(electron.app.commandLine.hasSwitch('use-mock-keychain') && electron.app.commandLine.hasSwitch('user-data-dir'))
  assert.equal(process.env.HOME, plan.realHome, 'Never replace the real HOME environment')
  const data = electron.app.getPath('userData')
  assert.ok(temporary(data), 'Require an isolated owned user-data directory')
  const projectedHome = join(plan.privateRoot, 'fixture-home'), appData = join(plan.privateRoot, 'fixture-app-data')
  for (const directory of [projectedHome, appData, join(data, 'tocktutor/vault-state'), join(data, 'launcher')]) mkdirSync(directory, { recursive: true, mode: 0o700 })
  // Keep incidental default workspaces/catalogue discovery inside this fixture, not the user's home.
  os.default.homedir = () => projectedHome; syncBuiltinESMExports()
  electron.app.setPath('home', projectedHome); electron.app.setPath('appData', appData)
  assert.equal(homedir(), projectedHome)
  electron.globalShortcut.register = () => false; electron.globalShortcut.unregister = () => {}
  if (!childProcess.execFile[promisify.custom]) Object.defineProperty(childProcess.execFile, promisify.custom, { value: (...args) => new Promise((resolve, reject) => childProcess.execFile(...args, (error, stdout, stderr) => error ? reject(error) : resolve({ stdout, stderr }))) })
  json(join(data, 'skins.json'), { activeId: null, fallbackTheme: 'dark' })
  json(join(data, 'tocktutor/vault-state/selection.json'), { activeRoot: plan.fixtureRoot, recents: [] })
  json(join(data, 'launcher/settings.json'), { 'extensions.enabledExtensionIds': [], 'general.hotkey.enabled': false, 'general.tray.showIcon': false, 'appearance.showAppIconInDock': false, 'window.showOnStartup': false, 'window.visibleOnAllWorkspaces': false, 'window.alwaysOnTop': false, 'advanced.rescanExtensionsOnStartup': false })
  process.env.TOCKTEAM_RESOURCES_ROOT = join(plan.artifact, 'resources')
  process.chdir(plan.fixtureRoot)
  const quit = setTimeout(() => electron.app.quit(), 420000), hard = setTimeout(() => electron.app.exit(1), 480000)
  electron.app.on('will-quit', () => { clearTimeout(quit); clearTimeout(hard) })
  json(join(plan.privateRoot, 'app-root.json'), { rootPid: process.pid, parentPid: process.ppid, startedAt: new Date().toISOString(), preservedHome: process.env.HOME, projectedHome, userData: data, launchProvider: launch.electron ? 'user-authorized-main-display' : 'extended-display', nativeShortcutAcceptance: false, noBridgeOrDtoMocks: true })
  void import(pathToFileURL(join(plan.artifact, 'desktop/dist/main.js')).href).catch(error => { console.error(error); electron.app.exit(1) })
}

export async function checkGraphControls(page, budget) {
  const graph = page.getByRole('region', { name: 'Graph View', exact: true }).filter({ visible: true }).first()
  const settings = graph.locator('details').filter({ has: page.locator('summary[aria-label="Graph Settings"]') })
  const ready = async mode => { budget(); await graph.getByRole('group', { name: `${mode} Graph Canvas`, exact: true }).waitFor(); await page.waitForFunction(() => [...document.querySelectorAll('[aria-label="Graph View"]')].every(el => el.getAttribute('aria-busy') !== 'true')) }
  await ready('Global')
  if (await settings.getAttribute('open') === null) await settings.locator('summary').click()
  const orphan = () => graph.getByRole('button', { name: 'Orphan.md Graph Node', exact: true })
  await orphan().waitFor(); await graph.getByRole('checkbox', { name: 'Orphans', exact: true }).click(); await orphan().waitFor({ state: 'hidden' })
  await graph.getByRole('checkbox', { name: 'Orphans', exact: true }).click(); await orphan().waitFor()
  await graph.getByRole('checkbox', { name: 'Tags', exact: true }).click(); await ready('Global')
  await graph.getByRole('button', { name: 'tag:review Graph Node', exact: true }).waitFor()
  await graph.getByRole('status').filter({ hasText: 'incomplete' }).waitFor()
  await graph.getByRole('checkbox', { name: 'Attachments', exact: true }).click(); await ready('Global')
  await graph.getByRole('button', { name: 'pic.png Graph Node', exact: true }).waitFor()
  await graph.getByRole('checkbox', { name: 'Tags', exact: true }).click(); await ready('Global')
  await graph.getByRole('button', { name: 'tag:review Graph Node', exact: true }).waitFor({ state: 'hidden' })
  await graph.getByRole('checkbox', { name: 'Attachments', exact: true }).click(); await ready('Global')
  await graph.getByRole('button', { name: 'pic.png Graph Node', exact: true }).waitFor({ state: 'hidden' })
  await graph.getByRole('button', { name: 'Local', exact: true }).click(); await ready('Local')
  assert.ok(await graph.getByRole('checkbox', { name: 'Tags', exact: true }).isDisabled())
  assert.ok(await graph.getByRole('checkbox', { name: 'Attachments', exact: true }).isDisabled())
  const depth = graph.getByRole('combobox', { name: /Local Depth/ })
  await depth.selectOption('1'); await ready('Local')
  const one = await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').count()
  await depth.selectOption('3'); await ready('Local')
  const three = await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').count()
  assert.ok(three > one, `Depth did not update immediately: ${one} -> ${three}`)
  await depth.selectOption('2'); await ready('Local')
  if (await settings.getAttribute('open') !== null) await settings.locator('summary').click()
  return { orphansImmediatelyHiddenAndRestored: true, tagsImmediatelyAddedAndRemoved: true, attachmentsImmediatelyAddedAndRemoved: true,
    cappedOutputVisiblyIncomplete: true, localUnsupportedControlsDisabled: true, depthOneNodes: one, depthThreeNodes: three, localDepthImmediatelyRefreshed: true }
}

export async function checkGraphStatusAppearances(page, budget) {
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
    await page.locator('.tocktutor-workbench').click({ position: { x: 500, y: 100 } }); await page.keyboard.press('Meta+p')
    await page.getByRole('combobox', { name: 'Search Commands', exact: true }).fill('Graph View')
    await page.getByRole('option', { name: 'Graph View', exact: true }).click()
    const graph = page.getByRole('region', { name: 'Graph View', exact: true }).filter({ visible: true }).first()
    await graph.getByRole('button', { name: 'Global', exact: true }).click()
    await graph.getByRole('group', { name: 'Global Graph Canvas', exact: true }).waitFor()
    const disclosure = graph.locator('details').filter({ has: page.locator('summary[aria-label="Graph Settings"]') })
    if (await disclosure.getAttribute('open') === null) await disclosure.locator('summary').click()
    const tags = graph.getByRole('checkbox', { name: 'Tags', exact: true })
    if (await tags.getAttribute('aria-checked') !== 'true') await tags.click()
    const status = graph.getByRole('status').filter({ hasText: 'incomplete' }); await status.waitFor()
    const state = await status.evaluate(element => {
      const style = getComputedStyle(element), canvas = document.createElement('canvas'), context = canvas.getContext('2d')
      canvas.width = canvas.height = 1
      context.fillStyle = style.backgroundColor; context.fillRect(0, 0, 1, 1); const fill = [...context.getImageData(0, 0, 1, 1).data]
      context.fillStyle = style.color; context.fillRect(0, 0, 1, 1); const text = [...context.getImageData(0, 0, 1, 1).data]
      const luminance = color => color.slice(0, 3).map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
      const a = luminance(text), b = luminance(fill), box = element.getBoundingClientRect()
      return { text, fill, contrast: (Math.max(a, b) + .05) / (Math.min(a, b) + .05), geometry: [innerWidth, innerHeight, devicePixelRatio], scheme: document.documentElement.style.colorScheme,
        skin: document.body.dataset.tockteamSkin ?? null, systemDark: matchMedia('(prefers-color-scheme: dark)').matches, insideViewport: box.left >= 0 && box.top >= 40 && box.right <= innerWidth && box.bottom <= innerHeight }
    })
    assert.deepEqual(state.geometry, [1512, 949, 2]); assert.equal(state.scheme, theme.toLowerCase()); assert.equal(state.skin, skin); assert.ok(state.contrast >= 4.5); assert.equal(state.insideViewport, true)
    results.push({ name, theme, ...state })
  }
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
  await settings.getByRole('radio', { name: 'Default', exact: true }).click(); await settings.getByRole('button', { name: 'Dark', exact: true }).click()
  await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  return results
}

export async function runGraphProof(plan) {
  const selected = selectSurfaces('graph'); validatePlan(plan, selected); verifyInputs(plan); process.kill(plan.owned.rootPid, 0)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], failedRequests = [], captures = [], resources = [], pending = []
  const proof = { ownedId: plan.owned.id, rootPid: plan.owned.rootPid, startedAt: new Date().toISOString(), selectedSurfaces: ['graph'], sourceHashes: plan.sourceHashes,
    currentMainSha256: plan.currentMainSha256, playwrightBinding: binding.proof, errors, failedRequests, captures, loadedClients: [], cleanupPending: true, publication: false,
    scope: 'Real Desktop graph fixture; CSS geometry emulated; not installed/native-window/shortcut/full-suite/human acceptance.' }
  const budget = () => assert.ok(Date.now() < Date.parse(plan.workDeadline), 'Owned work deadline exceeded')
  const clean = value => { try { const url = new URL(value); return url.origin + url.pathname } catch { return String(value) } }
  let browser, cdp, deadline
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    deadline = setTimeout(() => { errors.push({ type: 'deadline' }); void browser.close().catch(() => {}) }, Date.parse(plan.workDeadline) - Date.now())
    const listen = page => {
      page.setDefaultTimeout(15000)
      page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message }))
      page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text() }) })
      page.on('requestfailed', request => failedRequests.push({ url: clean(request.url()), error: request.failure()?.errorText }))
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
      pending.push(response.body().then(bytes => { assert.ok(bytes.length <= 64 * 1024 * 1024); resources.push({ url: response.url(), origin, bytes }) }).catch(error => errors.push({ type: 'resource', message: String(error) })))
    })
    await page.reload({ waitUntil: 'domcontentloaded' }); await bootstrap(page); await Promise.all(pending)
    for (const client of plan.clients) {
      const compiled = readFileSync(client.path), framed = Buffer.concat([Buffer.from(client.framePrefix), compiled, Buffer.from(client.frameSuffix)])
      const observed = resources.find(resource => resource.bytes.includes(framed)); assert.ok(observed, `Current executable client not observed: ${client.packageId}`)
      const witness = witnessClient(compiled, client, observed); witness.loadedUrl = clean(witness.loadedUrl); proof.loadedClients.push(witness)
    }
    const capture = async (surface, file, expected, extra) => {
      budget(); assert.ok(selected.includes(surface) && surface.files.includes(file))
      const graph = page.getByRole('region', { name: 'Graph View', exact: true }).filter({ visible: true }).first()
      await graph.getByRole('group', { name: `${extra.graphMode === 'global' ? 'Global' : 'Local'} Graph Canvas`, exact: true }).waitFor()
      await page.mouse.move(20, 20)
      const state = await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return {
        geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null, fontsReady: document.fonts.status === 'loaded', route: location.pathname, phase: document.querySelector('.tocktutor-workbench')?.getAttribute('data-phase'),
        mode: document.querySelector('.ProseMirror') ? 'live-preview' : 'other', text: document.body.innerText } })
      validateState(state, expected)
      const nodes = await graph.locator('[data-graph-layer] button[aria-label$=" Graph Node"]').count(), edges = await graph.locator('[data-graph-edge]').count()
      assert.ok(nodes > 0 && nodes <= 180 && edges > 0 && edges <= 512)
      if (extra.graphMode === 'global') { assert.equal(nodes, 180); assert.equal(edges, 180); assert.equal(await graph.getByRole('status').count(), 0) }
      assert.deepEqual(errors, []); assert.deepEqual(failedRequests, [])
      const bytes = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64')
      assert.deepEqual(pngDimensions(bytes), [3024, 1898]); budget()
      const path = join(plan.privateRoot, file); writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' })
      captures.push({ file, path, sha256: sha(bytes), pixels: pngDimensions(bytes), state, nodes, edges, ...extra })
    }
    await executeSurface(page, selected[0], { plan, capture, budget })
    proof.settings = await checkGraphControls(page, budget)
    proof.appearances = await checkGraphStatusAppearances(page, budget)
    verifyInputs(plan); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []); proof.checksPassed = true
  } catch (error) { proof.checksPassed = false; proof.failure = String(error); proof.stack = error.stack }
  finally {
    clearTimeout(deadline); await cdp?.detach().catch(error => errors.push({ type: 'detach', message: String(error) })); await browser?.close().catch(error => errors.push({ type: 'disconnect', message: String(error) }))
    proof.endedAt = new Date().toISOString(); proof.checksPassed = proof.checksPassed === true && errors.length === 0 && failedRequests.length === 0
    json(join(plan.privateRoot, 'graph-proof.json'), proof)
  }
  return proof
}

async function main() {
  const { values } = parseArgs({ options: { prepare: { type: 'boolean' }, root: { type: 'string' }, resources: { type: 'string' }, 'playwright-module': { type: 'string' }, plan: { type: 'string' } } })
  if (values.prepare) return console.log(JSON.stringify(prepareGraphProof({ privateRoot: values.root, resources: values.resources, playwrightModule: values['playwright-module'] })))
  assert.ok(values.plan, 'Use --prepare --root <fresh tmp directory> --resources <private runtime resources> --playwright-module <installed manifest>, or --plan <fresh owned receipt plan>. Owner MUST stop with extended_display in finally and verify the full tree before publication.')
  const proof = await runGraphProof(JSON.parse(readFileSync(values.plan)))
  console.log(JSON.stringify({ checksPassed: proof.checksPassed, proof: join(JSON.parse(readFileSync(values.plan)).privateRoot, 'graph-proof.json'), failure: proof.failure, cleanupPending: true, publication: false }))
  if (!proof.checksPassed) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1 })
