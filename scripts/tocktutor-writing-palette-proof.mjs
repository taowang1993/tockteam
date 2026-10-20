// Connect-only writing command proof. Launch/stop exclusively through extended_display.
// Reuses the frozen creation preparer and shared capture validators, not a user vault.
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
const inside = (root, path) => { const part = relative(root, path); return part !== '' && part !== '..' && !part.startsWith(`..${sep}`) && !isAbsolute(part) }
export const writingScreenshots = ['writing-preferences.png', 'wide-reading.png', 'last-note-focus.png', 'current-tab-note.png']
export const editorToolsScreenshots = ['editor-tools.png', 'multiple-cursors.png', 'reading-default.png']
export const supportScreenshots = ['insert-new-base.png', 'help.png', 'release-notes.png', 'diagnostics.png']

export function prepareWritingProof(inputs) {
  assert.ok(inputs.batch === undefined || ['writing', 'editor-tools', 'support'].includes(inputs.batch), 'Unknown command batch')
  const editorTools = inputs.batch === 'editor-tools', support = inputs.batch === 'support'
  assert.deepEqual(inputs.screenshots, support ? supportScreenshots : editorTools ? editorToolsScreenshots : writingScreenshots, 'Explicit exact screenshot allowlist required')
  const result = prepareCreationProof({ ...inputs, screenshots: creationScreenshots })
  const prepared = JSON.parse(readFileSync(result.preparedPath))
  const sources = ['settings.ts', 'session.ts', 'source-editor.tsx', 'source-editor-runtime.tsx', 'editor-surface.tsx', 'live-preview-editor.tsx', 'live-preview-editor-runtime.tsx']
    .map(name => join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src', name))
  sources.push(fileURLToPath(import.meta.url), join(repo, 'scripts/tocktutor-creation-palette-proof.mjs'), join(repo, 'scripts/capture-tocktutor.mjs'))
  if (support) {
    sources.push(...['support-dialog.tsx', 'markdown-palette.ts', 'live-preview-authored-history.ts'].map(name => join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench/src', name)))
    sources.push(...['src/client.ts', 'src/tocktutor-diagnostics.ts', 'src/tocktutor-diagnostics-command.tsx', 'client.d.ts', 'plugins/sidebar/src/client/tocktutor-route.ts'].map(name => join(repo, name)))
    const packageId = '@tockteam/desktop', rawPath = join(prepared.artifact, 'resources/dsh-runtime/node_modules', packageId, 'dist/client.js'), raw = readFileSync(rawPath)
    const normalized = raw.toString('utf8').replace(/(?:\r?\n)?\/\/# sourceURL=([^\r\n]+)(?:\r?\n)?$/, '').replace(/(?:\r?\n)?\/\/# sourceMappingURL=[^\r\n]*(?:\r?\n)?$/, '') + '\n'
    const prefix = `window.__ModuleLoader__.load({ id: ${JSON.stringify(packageId)}, factory: (require) => { var module = { exports: {} }; var exports = module.exports;\n`, footer = 'return module.exports; } });\n'
    assert.ok(normalized.startsWith(prefix) && normalized.endsWith(footer), 'Review a changed Desktop module frame')
    const body = Buffer.from(normalized.slice(prefix.length, -footer.length)), path = join(prepared.artifact, 'desktop.normalized-body.js')
    writeFileSync(path, body, { mode: 0o600, flag: 'wx' })
    prepared.clients.push({ packageId, path, sha256: sha(body), framePrefix: prefix, frameSuffix: footer + ';\n', rawPath, rawSha256: sha(raw), identity: 'Exact current Desktop client including diagnostics' })
  }
  const plan = { ...prepared, approvedSurfaces: [support ? 'support' : editorTools ? 'editor-tools' : 'writing'], screenshots: inputs.screenshots,
    sourcePins: { ...prepared.sourcePins, ...Object.fromEntries(sources.map(path => [path, sha(readFileSync(path))])) } }
  const preparedPath = join(inputs.privateRoot, 'writing-prepared.json'); json(preparedPath, plan)
  return { ...result, preparedPath }
}

function pins(plan) {
  for (const [path, hash] of Object.entries({ ...plan.sourcePins, ...plan.runtimePins })) assert.equal(sha(readFileSync(path)), hash, `Input changed: ${path}`)
  for (const client of plan.clients) { assert.equal(sha(readFileSync(client.path)), client.sha256); assert.equal(sha(readFileSync(client.rawPath)), client.rawSha256) }
  assert.equal(sha(readFileSync(join(repo, 'scripts/tocktutor-graph-proof.mjs'))), plan.immutableGraphHelperSha256)
  assert.equal(sha(readFileSync(join(plan.artifact, 'desktop/dist/main.js'))), plan.currentMainSha256)
}

export function classifyWritingCancellation(requestUrl, error, step, ownedOrigin) {
  const url = new URL(requestUrl)
  if (url.origin !== ownedOrigin || error !== 'net::ERR_ABORTED') return null
  if (url.pathname === '/api/tocktutorWorkbench/listTree' && ['note-navigation', 'note-current', 'reload', 'appearance-navigation'].includes(step)) return 'tree'
  // assistant-panel.tsx owns these read-only requests and aborts them on unmount.
  if (step === 'note-navigation' && ['/api/tocktutorAssistant/audit', '/api/tocktutorAssistant/listProposals'].includes(url.pathname)) return 'assistant'
  return null
}

async function palette(page, name, preserveSelection = false) {
  // Settle owned reads before navigation can unmount their component owner.
  await page.waitForLoadState('networkidle')
  if (!preserveSelection) await page.locator('.tocktutor-workbench').click({ position: { x: 500, y: 100 } })
  await page.keyboard.press('Meta+p')
  const input = page.getByRole('combobox', { name: 'Search Commands', exact: true }); await input.waitFor()
  if (name) { await input.fill(name); await page.getByRole('option', { name, exact: true }).click() }
}

async function mode(page, desired) {
  await page.waitForLoadState('networkidle')
  const reading = page.getByRole('button', { name: 'Switch to Editing View', exact: true }).filter({ visible: true }).first()
  if (desired === 'reading') {
    if (!await reading.isVisible()) await page.getByRole('button', { name: 'Switch to Reading View', exact: true }).filter({ visible: true }).first().click()
    await page.locator('.tocktutor-reading:visible').first().waitFor(); return
  }
  if (await reading.isVisible()) await reading.click()
  await page.getByRole('button', { name: 'More Note Actions', exact: true }).filter({ visible: true }).first().click()
  const source = page.getByRole('menuitemcheckbox', { name: 'Source Mode', exact: true })
  if ((await source.getAttribute('aria-checked') === 'true') !== (desired === 'source')) await source.click(); else await page.keyboard.press('Escape')
  await page.locator(desired === 'source' ? '.cm-content:visible' : '.ProseMirror:visible').first().waitFor()
}

async function editorToolsChecks(page, plan, proof, capture, source, text, original, setMutation) {
  const session = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('tocktutor.workbench.v1.')))).session)
  const settings = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('tocktutor.settings.v1.')))))
  const draft = 'Checkpoint one\nCheckpoint two\nCheckpoint six\n'
  await source.fill(draft); assert.equal(await text(), draft)
  await palette(page, 'Toggle Line Numbers')
  const gutter = page.locator('.cm-lineNumbers:visible').first(); await gutter.waitFor()
  assert.equal((await settings()).lineNumbers, true)
  await source.click(); await page.keyboard.press('Meta+z'); assert.equal(await text(), original)
  await page.keyboard.press('Meta+Shift+z'); assert.equal(await text(), draft)
  assert.equal(await gutter.isVisible(), true); proof.lineNumbersRetainedUndo = true
  await palette(page)
  const labels = (await page.getByRole('option').allTextContents()).map(value => value.trim())
  assert.equal(labels.length, 97); assert.equal(new Set(labels).size, 97)
  assert.deepEqual(labels, [...labels].sort((left, right) => left.localeCompare(right)))
  for (const label of ['Toggle Line Numbers', 'Toggle Default Mode for New Tabs', 'Add Cursor Above', 'Add Cursor Below']) assert.ok(labels.includes(label))
  proof.commandCount = labels.length
  await page.getByRole('combobox', { name: 'Search Commands', exact: true }).fill('Toggle')
  await capture('editor-tools.png', 'comparison.md', ['Toggle Line Numbers', 'Toggle Default Mode for New Tabs', 'Checkpoint'])
  await page.keyboard.press('Escape')
  // Real native column geometry: position the caret three characters into the second line.
  await source.click(); await page.keyboard.press('Meta+ArrowUp'); await page.keyboard.press('ArrowDown')
  for (let index = 0; index < 3; index++) await page.keyboard.press('ArrowRight')
  await palette(page, 'Add Cursor Above', true)
  await page.waitForFunction(() => document.activeElement?.classList.contains('cm-content') && document.querySelectorAll('.cm-cursorLayer .cm-cursor').length === 2)
  await palette(page, 'Add Cursor Below', true)
  await page.waitForFunction(() => document.activeElement?.classList.contains('cm-content') && document.querySelectorAll('.cm-cursorLayer .cm-cursor').length === 3)
  assert.equal(await text(), draft)
  await page.keyboard.type('X')
  const multiple = draft.replace(/^(.{3})/gmu, '$1X')
  assert.equal(await text(), multiple)
  await page.keyboard.press('Meta+z'); assert.equal(await text(), draft)
  await page.keyboard.press('Meta+Shift+z'); assert.equal(await text(), multiple)
  assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), original)
  proof.nativeCursorColumnsTypingAndUndo = { columns: 3, cursors: 3, expected: multiple, originalVaultBytesUnchanged: true }
  await capture('multiple-cursors.png', 'comparison.md', ['CheXckpoint one', 'CheXckpoint two', 'CheXckpoint six'])
  await page.keyboard.press('Escape')
  await palette(page, 'Toggle Default Mode for New Tabs')
  assert.equal((await settings()).defaultViewMode, 'reading'); assert.equal(await text(), multiple)
  assert.equal(await source.isVisible(), true)
  setMutation('note-navigation'); await palette(page, 'New Tab')
  await page.getByRole('heading', { name: 'No File Is Open', exact: true }).waitFor()
  const blank = await session(), group = blank.groups.find(group => group.id === blank.focusedGroupId), tab = group.tabs.find(tab => tab.id === group.activeTabId)
  assert.equal(tab.path, null); assert.equal(tab.mode, 'reading')
  setMutation('note-current'); await palette(page, 'New Note in Current Tab')
  const dialog = page.getByRole('dialog', { name: 'New Note in Current Tab', exact: true })
  await dialog.getByRole('textbox', { name: 'Note Path', exact: true }).fill('Reading.md')
  await dialog.getByRole('button', { name: 'New Note in Current Tab', exact: true }).click(); await dialog.waitFor({ state: 'hidden' })
  await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/Reading.md')
  await page.locator('.tocktutor-reading:visible').waitFor()
  const reading = await session(), opened = reading.groups.find(group => group.id === reading.focusedGroupId).tabs.find(candidate => candidate.id === tab.id)
  assert.equal(opened.path, 'Reading.md'); assert.equal(opened.mode, 'reading')
  assert.equal(readFileSync(join(plan.fixtureRoot, 'Reading.md'), 'utf8'), '')
  assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), original)
  const active = page.locator('[role="tab"][aria-selected="true"]:is([title="Reading.md"],[data-tockteam-button-title="Reading.md"])')
  assert.equal(await active.count(), 1); assert.ok(!(await active.innerText()).includes('Unsaved'))
  await palette(page, 'Toggle Default Mode for New Tabs')
  assert.equal((await settings()).defaultViewMode, 'editing'); assert.equal(await page.locator('.tocktutor-reading:visible').count(), 1)
  await palette(page)
  for (const label of ['Add Cursor Above', 'Add Cursor Below']) assert.equal(await page.getByRole('option', { name: label, exact: true }).getAttribute('aria-disabled'), 'true')
  await page.keyboard.press('Escape')
  await capture('reading-default.png', 'Reading.md', ['Reading'])
  proof.defaultModeAffectsOnlyNewTabs = { blank, reading, existingSourceAndDraftRetained: true, readingTabDidNotChangeWhenDefaultChanged: true }
  setMutation('reload'); await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
  await page.locator('.tocktutor-reading:visible').waitFor()
  assert.equal((await settings()).lineNumbers, true); assert.equal((await settings()).defaultViewMode, 'editing')
  setMutation('note-navigation')
  await page.locator('[role="tab"]:is([title="comparison.md"],[data-tockteam-button-title="comparison.md"])').filter({ visible: true }).first().click()
  await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/comparison.md')
  await source.waitFor(); assert.equal(await text(), multiple); await gutter.waitFor()
  assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), original)
  proof.preferencesAndPerTabModesSurvivedReload = true; setMutation(null)
  proof.finalFiles = Object.fromEntries(['comparison.md', 'Reading.md'].map(file => [file, sha(readFileSync(join(plan.fixtureRoot, file)))]))
}

// Pinned CodeMirror's EditorView.findFromDOM uses this same DocTile -> view seam.
// Read only: embed widgets are display text, never evidence of authored document bytes.
export function sourceDocumentText(element) {
  const view = element?.cmTile?.root?.view
  if (typeof view?.state?.doc?.toString !== 'function') throw new Error('Could not read the native Source document')
  return view.state.doc.toString()
}

async function supportChecks(page, plan, proof, capture, source, text, original, setMutation, cdp, budget) {
  const draft = original + '\nKeep this unpublished draft.\n'
  await source.fill(draft); await source.click(); await page.keyboard.press('Meta+End')
  const before = await page.evaluate(() => { globalThis.__supportEditor = document.querySelector('.cm-content'); return JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('tocktutor.workbench.v1.')))).session })
  await page.evaluate(() => { globalThis.__supportClipboard = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => { globalThis.__supportClipboard.push(text) } } }) })
  setMutation('note-current')
  await palette(page, 'Insert New Base', true)
  await page.waitForFunction(() => document.querySelector('.cm-content')?.cmTile?.root?.view?.state.doc.toString().includes('![[Untitled.base]]'))
  assert.equal(readFileSync(join(plan.fixtureRoot, 'Untitled.base'), 'utf8'), 'views:\n  - type: table\n    name: Table\n')
  assert.equal(await text(), draft + '![[Untitled.base]]\n')
  assert.equal(await page.evaluate(() => document.querySelector('.cm-content') === globalThis.__supportEditor), true)
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('tocktutor.workbench.v1.')))).session)
  assert.deepEqual(after.groups.map(group => [group.id, group.activeTabId, group.tabs.map(tab => tab.id)]), before.groups.map(group => [group.id, group.activeTabId, group.tabs.map(tab => tab.id)]))
  assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), original)
  await capture('insert-new-base.png', 'comparison.md', ['Keep this unpublished draft.', 'Untitled.base', 'Table'])
  await page.keyboard.press('Meta+z'); assert.equal(await text(), draft)
  await page.keyboard.press('Meta+Shift+z'); assert.equal(await text(), draft + '![[Untitled.base]]\n')
  assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), original)
  proof.separateBaseAndNativeUndo = { before, after, sameEditor: true, originalVaultBytesUnchanged: true, undoDoesNotDeleteBase: true }
  setMutation(null)
  const cases = [['Open Help', 'TockTutor Help', 'help.png'], ['Show Release Notes', 'Release Notes', 'release-notes.png'], ['Copy Diagnostics', 'Copy Diagnostics', 'diagnostics.png']]
  for (const [command, title, file] of cases) {
    await palette(page, command, true)
    const dialog = page.getByRole('dialog', { name: title, exact: true }); await dialog.waitFor()
    if (command === 'Copy Diagnostics') await dialog.getByRole('status').filter({ hasText: 'Diagnostics copied.' }).waitFor()
    await capture(file, 'comparison.md', [title])
    await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' })
    await page.waitForFunction(() => document.activeElement?.classList.contains('cm-content'))
    assert.equal(await text(), draft + '![[Untitled.base]]\n')
  }
  const copied = JSON.parse(await page.evaluate(() => globalThis.__supportClipboard[0]))
  assert.deepEqual(Object.keys(copied).sort(), ['app', 'appearance', 'platform', 'preview', 'runtime', 'surface', 'version'])
  assert.deepEqual(Object.keys(copied.runtime).sort(), ['bundledPluginCount', 'status']); assert.equal(copied.appearance.colorScheme, 'dark'); assert.equal(copied.appearance.skin, 'None')
  const bytes = JSON.stringify(copied)
  for (const secret of [plan.privateRoot, plan.fixtureRoot, 'runtimeUrl', 'logTail', 'profile', 'appDataPath', 'dshHome']) assert.equal(bytes.includes(secret), false)
  proof.diagnostics = { allowlisted: copied, clipboard: 'Owned-renderer interceptor only; no system clipboard read or write' }
  proof.appearances = []
  setMutation('appearance-navigation')
  for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
    budget(); await page.waitForLoadState('networkidle'); await page.getByRole('button', { name: 'Settings', exact: true }).click()
    const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
    await settings.getByRole('radio', { name, exact: true }).click(); await settings.getByRole('button', { name: theme, exact: true }).click()
    const skin = name === 'Default' ? null : `tockteam-skin-${name.toLowerCase()}`
    await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme })
    await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' })
    await page.keyboard.press('Escape'); await settings.waitFor({ state: 'hidden' })
    await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await source.waitFor(); await source.click()
    for (const [command, title] of cases) {
      await palette(page, command, true); const dialog = page.getByRole('dialog', { name: title, exact: true }); await dialog.waitFor()
      if (command === 'Copy Diagnostics') await dialog.getByRole('status').filter({ hasText: 'Diagnostics copied.' }).waitFor()
      const sample = await dialog.evaluate(element => {
        const style = getComputedStyle(element), box = element.getBoundingClientRect(), canvas = document.createElement('canvas'), context = canvas.getContext('2d'); canvas.width = canvas.height = 1
        const rgb = color => { context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) }
        const luma = color => rgb(color).map(value => { value /= 255; return value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4 }).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0)
        const background = luma(style.backgroundColor), contrasts = [element, ...element.querySelectorAll('[data-slot="dialog-description"],section p,section li')].map(node => { const foreground = luma(getComputedStyle(node).color); return (Math.max(background, foreground) + .05) / (Math.min(background, foreground) + .05) })
        return { geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, skin: document.body.dataset.tockteamSkin ?? null, contrasts, focusInside: element.contains(document.activeElement), overflow: element.scrollWidth > element.clientWidth, insideViewport: box.left >= 0 && box.top >= 40 && box.right <= innerWidth && box.bottom <= innerHeight }
      })
      assert.deepEqual(sample.geometry, [1512, 949, 2]); assert.equal(sample.colorScheme, theme.toLowerCase()); assert.equal(sample.skin, skin)
      assert.ok(sample.contrasts.every(value => value >= 4.5)); assert.equal(sample.focusInside, true); assert.equal(sample.overflow, false); assert.equal(sample.insideViewport, true)
      proof.appearances.push({ name, theme, command, ...sample })
      await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' }); await page.waitForFunction(() => document.activeElement?.classList.contains('cm-content'))
    }
  }
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 780, height: 949, deviceScaleFactor: 2, mobile: false })
  await palette(page, 'Open Help', true)
  const narrow = page.getByRole('dialog', { name: 'TockTutor Help', exact: true })
  proof.narrow = await narrow.evaluate(element => ({ geometry: [innerWidth, innerHeight, devicePixelRatio], overflow: element.scrollWidth > element.clientWidth, insideViewport: element.getBoundingClientRect().left >= 0 && element.getBoundingClientRect().right <= innerWidth }))
  assert.deepEqual(proof.narrow.geometry, [780, 949, 2]); assert.equal(proof.narrow.overflow, false); assert.equal(proof.narrow.insideViewport, true)
  await page.mouse.click(20, 400); await narrow.waitFor({ state: 'hidden' }); await page.waitForFunction(() => document.activeElement?.classList.contains('cm-content'))
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
  assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), original)
  proof.finalFiles = Object.fromEntries(['comparison.md', 'Untitled.base'].map(file => [file, sha(readFileSync(join(plan.fixtureRoot, file)))]))
}

export async function runWritingProof(plan) {
  const editorTools = plan.approvedSurfaces?.includes('editor-tools') === true, support = plan.approvedSurfaces?.includes('support') === true
  validatePlan(plan, [{ id: support ? 'support' : editorTools ? 'editor-tools' : 'writing' }]); assert.deepEqual(plan.screenshots, support ? supportScreenshots : editorTools ? editorToolsScreenshots : writingScreenshots); verifyInputs(plan); pins(plan); process.kill(plan.owned.rootPid, 0)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], failedRequests = [], cancelledTreeReads = [], cancelledAssistantReads = [], tasks = [], resources = []
  const proof = { ownedId: plan.owned.id, rootPid: plan.owned.rootPid, startedAt: new Date().toISOString(), captures: [], errors, failedRequests, cancelledTreeReads, cancelledAssistantReads,
    sourcePins: plan.sourcePins, runtimePins: plan.runtimePins, loadedClients: [], binding: binding.proof,
    scope: support ? 'Real isolated Desktop separate Base creation and native Source insertion/undo, Help/Release dialogs and allowlisted diagnostics through the real bridge; clipboard intercepted on this owned renderer only. CSS geometry emulated. No system clipboard, installed/full-suite/SDK or human acceptance.' : editorTools ? 'Real isolated Desktop line numbers/default new-tab mode and native Source multi-cursor typing/undo/reload; emulated CSS geometry. No installed/full-suite/SDK or human acceptance.' : 'Real isolated Desktop writing commands, preferences, reload, save and pane focus; emulated CSS geometry. No native spelling accuracy, clipboard, shortcut registration, installed/full-suite/SDK or human acceptance.',
    cancellationScope: 'Only exact owned-origin listTree ERR_ABORTED during explicit file creation/reload or Settings appearance navigation, and assistant audit/listProposals ERR_ABORTED during the explicit create-pane/last-note focus sequence. assistant-panel.tsx:336-346 aborts these read-only requests when the prior panel unmounts. Every cancellation remains recorded; all other failures, including any save/create request, are fatal.',
    cleanupPending: true, publication: false, verifiedFixtureAtStart: true }
  const budget = () => assert.ok(Date.now() < Date.parse(plan.workDeadline), 'Owned writing proof deadline exceeded')
  let browser, cdp, deadline, mutation = null
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    deadline = setTimeout(() => { errors.push({ type: 'deadline' }); void browser.close().catch(() => {}) }, Date.parse(plan.workDeadline) - Date.now())
    const listen = page => {
      page.setDefaultTimeout(12000)
      page.on('pageerror', error => errors.push({ type: 'pageerror', message: error.message }))
      page.on('console', message => { if (message.type() === 'error') errors.push({ type: 'console', message: message.text() }) })
      page.on('requestfailed', request => {
        const url = new URL(request.url()), failure = { url: url.origin + url.pathname, error: request.failure()?.errorText, mutation }
        const classification = classifyWritingCancellation(request.url(), failure.error, mutation, new URL(page.url()).origin)
        if (classification === 'tree') cancelledTreeReads.push(failure)
        else if (classification === 'assistant') cancelledAssistantReads.push(failure)
        else failedRequests.push(failure)
      })
    }
    for (const context of browser.contexts()) { context.on('page', listen); for (const page of context.pages()) listen(page) }
    let page
    while (!page) { budget(); page = browser.contexts().flatMap(context => context.pages()).find(item => /^http:\/\/(127\.0\.0\.1|localhost):\d+\//u.test(item.url())); if (!page) await new Promise(resolve => setTimeout(resolve, 100)) }
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true })
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
    const origin = new URL(page.url()).origin
    page.on('response', response => {
      if (new URL(response.url()).origin !== origin || response.status() !== 200 || !/javascript/u.test(response.headers()['content-type'] ?? '')) return
      tasks.push(response.body().then(bytes => { assert.ok(bytes.length <= 64 * 1024 * 1024); resources.push({ url: response.url(), origin, bytes }) }).catch(error => errors.push({ type: 'resource', message: String(error) })))
    })
    await page.reload({ waitUntil: 'domcontentloaded' }); await bootstrap(page); await Promise.all(tasks)
    for (const client of plan.clients) {
      const compiled = readFileSync(client.path), framed = Buffer.concat([Buffer.from(client.framePrefix), compiled, Buffer.from(client.frameSuffix)])
      const observed = resources.find(resource => resource.bytes.includes(framed)); assert.ok(observed, `Current client not loaded: ${client.packageId}`)
      const witness = witnessClient(compiled, client, observed); const url = new URL(witness.loadedUrl); witness.loadedUrl = url.origin + url.pathname; proof.loadedClients.push(witness)
    }
    const showFiles = page.getByRole('button', { name: 'Show Files', exact: true }); if (await showFiles.isVisible()) await showFiles.click()
    await page.getByRole('button', { name: 'comparison.md', exact: true }).click()
    await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/comparison.md')
    await mode(page, 'source')
    const source = page.locator('.cm-content:visible').first(), original = readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8')
    const text = async () => support ? await source.evaluate(sourceDocumentText) : (await source.locator('.cm-line').allTextContents()).join('\n')
    assert.equal(await text(), original); assert.equal(await source.getAttribute('spellcheck'), 'true')
    const width = async selector => page.locator(selector).filter({ visible: true }).first().evaluate(element => ({ width: element.getBoundingClientRect().width, maxWidth: getComputedStyle(element).maxWidth }))
    proof.defaultSourceWidth = await width('.cm-content'); assert.equal(proof.defaultSourceWidth.maxWidth, '768px')
    const capture = async (file, path, visible) => {
      budget(); assert.ok(plan.screenshots.includes(file))
      const state = await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return {
        geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null, fontsReady: document.fonts.status === 'loaded', route: location.pathname, phase: document.querySelector('.tocktutor-workbench')?.getAttribute('data-phase'),
        visibleModes: [...document.querySelectorAll('.cm-content,.ProseMirror,.tocktutor-reading')].filter(el => el.getBoundingClientRect().width > 0).map(el => el.classList.contains('cm-content') ? 'source' : el.classList.contains('ProseMirror') ? 'live-preview' : 'reading'), text: document.body.innerText } })
      if (support) state.mode = state.visibleModes.includes('source') ? 'source' : 'other'
      validateState(state, { path, text: visible, ...(support ? { mode: 'source' } : {}) }); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, [])
      const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64')
      assert.deepEqual(pngDimensions(png), [3024, 1898]); const output = join(plan.privateRoot, file)
      writeFileSync(output, png, { mode: 0o600, flag: 'wx' }); proof.captures.push({ file, path: output, sha256: sha(png), pixels: pngDimensions(png), state })
    }
    if (support) await supportChecks(page, plan, proof, capture, source, text, original, value => { mutation = value }, cdp, budget)
    else if (editorTools) await editorToolsChecks(page, plan, proof, capture, source, text, original, value => { mutation = value })
    else {
    const draft = original + '\nEditor draft stays safe.\n'
    await source.fill(draft); assert.equal(await text(), draft)
    await palette(page, 'Toggle Spellcheck'); await page.waitForFunction(() => document.querySelector('.cm-content')?.getAttribute('spellcheck') === 'false')
    await palette(page, 'Toggle Readable Line Length')
    await source.click(); await page.keyboard.press('Meta+z'); assert.equal(await text(), original)
    await page.keyboard.press('Meta+Shift+z'); assert.equal(await text(), draft); proof.sourceUndoRetained = true
    proof.wideSource = await width('.cm-content'); proof.wideTitle = await width('.tocktutor-source-title')
    assert.equal(proof.wideSource.maxWidth, 'none'); assert.equal(proof.wideTitle.maxWidth, 'none'); assert.ok(proof.wideSource.width > proof.defaultSourceWidth.width)
    await palette(page)
    const labels = (await page.getByRole('option').allTextContents()).map(value => value.trim())
    assert.equal(labels.length, 97); assert.equal(new Set(labels).size, 97)
    for (const label of ['Toggle Spellcheck', 'Toggle Readable Line Length', 'New Note in Current Tab', 'Focus on Last Note']) assert.ok(labels.includes(label))
    proof.commandCount = labels.length
    await page.getByRole('combobox', { name: 'Search Commands', exact: true }).fill('Toggle')
    await capture('writing-preferences.png', 'comparison.md', ['Toggle Spellcheck', 'Toggle Readable Line Length']); await page.keyboard.press('Escape')
    await mode(page, 'reading'); proof.wideReading = await width('.tocktutor-reading'); assert.equal(proof.wideReading.maxWidth, 'none')
    await capture('wide-reading.png', 'comparison.md', ['Editor draft stays safe.'])
    await mode(page, 'live-preview'); proof.wideLivePreview = await width('.ProseMirror'); assert.equal(proof.wideLivePreview.maxWidth, 'none')
    assert.equal(await page.locator('.ProseMirror:visible').first().getAttribute('spellcheck'), 'false')
    await mode(page, 'source'); mutation = 'note-navigation'
    await palette(page, 'New Note to the Right')
    let dialog = page.getByRole('dialog', { name: 'New Note to the Right', exact: true })
    await dialog.getByRole('textbox', { name: 'Note Path', exact: true }).fill('Companion.md')
    await dialog.getByRole('button', { name: 'New Note to the Right', exact: true }).click(); await dialog.waitFor({ state: 'hidden' })
    await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/Companion.md')
    await palette(page, 'Focus on Last Note'); await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/comparison.md')
    await page.waitForFunction(() => document.activeElement?.classList.contains('cm-content'))
    assert.equal(await text(), draft); assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), original)
    proof.lastNoteReturnedToPriorPaneWithDraft = true
    await capture('last-note-focus.png', 'comparison.md', ['Editor draft stays safe.', 'Companion'])
    mutation = 'note-current'
    const session = () => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find(key => key.startsWith('tocktutor.workbench.v1.')))).session)
    const before = await session(), group = before.groups.find(group => group.id === before.focusedGroupId)
    await palette(page, 'New Note in Current Tab'); dialog = page.getByRole('dialog', { name: 'New Note in Current Tab', exact: true })
    await dialog.getByRole('textbox', { name: 'Note Path', exact: true }).fill('Current.md')
    await capture('current-tab-note.png', 'comparison.md', ['New Note in Current Tab', 'Note Path'])
    await dialog.getByRole('button', { name: 'New Note in Current Tab', exact: true }).click(); await dialog.waitFor({ state: 'hidden' })
    await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/Current.md')
    const after = await session(), replaced = after.groups.find(candidate => candidate.id === group.id)
    assert.equal(after.groups.length, before.groups.length); assert.equal(replaced.tabs.length, group.tabs.length); assert.equal(replaced.activeTabId, group.activeTabId)
    assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), draft); assert.equal(readFileSync(join(plan.fixtureRoot, 'Current.md'), 'utf8'), '')
    assert.equal(replaced.tabs.find(tab => tab.id === group.activeTabId).dirty, false)
    const active = page.locator('[role="tab"][aria-selected="true"]:is([title="Current.md"],[data-tockteam-button-title="Current.md"])')
    assert.equal(await active.count(), 1); assert.ok(!(await active.innerText()).includes('Unsaved'))
    proof.savedDraftExactlyAndReusedCurrentTab = true; proof.sessions = { before, after }
    mutation = 'reload'; await page.reload({ waitUntil: 'domcontentloaded' }); await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
    await page.locator('.ProseMirror:visible').first().waitFor()
    assert.equal(await page.locator('.ProseMirror:visible').first().getAttribute('spellcheck'), 'false'); assert.equal((await width('.ProseMirror')).maxWidth, 'none')
    proof.preferencesSurvivedReload = true; mutation = null
    }
    if (!support) {
    proof.appearances = []
    mutation = 'appearance-navigation'
    for (const name of ['Default', 'Navy', 'Jade', 'Ember']) for (const theme of ['Light', 'Dark']) {
      budget(); await page.waitForLoadState('networkidle'); mutation = 'appearance-navigation'; await page.getByRole('button', { name: 'Settings', exact: true }).click()
      const settings = page.getByRole('dialog', { name: 'Settings', exact: true })
      await settings.getByRole('radio', { name, exact: true }).click(); await settings.getByRole('button', { name: theme, exact: true }).click()
      const skin = name === 'Default' ? null : `tockteam-skin-${name.toLowerCase()}`
      await page.waitForFunction(({ skin, theme }) => (document.body.dataset.tockteamSkin ?? null) === skin && document.documentElement.style.colorScheme === theme.toLowerCase(), { skin, theme })
      await page.emulateMedia({ colorScheme: theme === 'Dark' ? 'light' : 'dark', reducedMotion: 'reduce' })
      await page.getByRole('button', { name: 'TockTutor', exact: true }).click(); await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
      let dialog
      if (editorTools) { await mode(page, 'source'); await palette(page); dialog = page.getByRole('dialog', { name: 'Command Palette', exact: true }) }
      else { await palette(page, 'New Note in Current Tab'); dialog = page.getByRole('dialog', { name: 'New Note in Current Tab', exact: true }) }
      await page.waitForFunction(() => document.activeElement === document.querySelector('[role="dialog"] input'))
      const sample = await dialog.evaluate((element, editorTools) => {
        const style = getComputedStyle(element), input = element.querySelector('input'), box = element.getBoundingClientRect()
        const canvas = document.createElement('canvas'), context = canvas.getContext('2d'); canvas.width = canvas.height = 1
        const colors = (value, background) => { context.clearRect(0, 0, 1, 1); context.fillStyle = background; context.fillRect(0, 0, 1, 1); context.fillStyle = value; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data].slice(0, 3) }
        const luma = color => color.map(v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4 }).reduce((sum, v, i) => sum + v * [.2126, .7152, .0722][i], 0)
        const contrast = (foreground, background) => { const a = luma(colors(foreground, background)), b = luma(colors(background, background)); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }
        const gutter = editorTools ? document.querySelector('.cm-lineNumbers') : null, gutterStyle = gutter && getComputedStyle(gutter), gutterBackground = gutter && getComputedStyle(gutter.parentElement).backgroundColor
        return { geometry: [innerWidth, innerHeight, devicePixelRatio], scheme: document.documentElement.style.colorScheme, skin: document.body.dataset.tockteamSkin ?? null,
          contrast: contrast(style.color, style.backgroundColor), focus: document.activeElement === input,
          gutterContrast: gutter ? contrast(gutterStyle.color, gutterBackground) : null, gutterVisible: gutter ? gutter.getBoundingClientRect().width > 0 : null,
          overflow: element.scrollWidth > element.clientWidth, insideViewport: box.left >= 0 && box.top >= 40 && box.right <= innerWidth && box.bottom <= innerHeight }
      }, editorTools)
      assert.deepEqual(sample.geometry, [1512, 949, 2]); assert.equal(sample.scheme, theme.toLowerCase()); assert.equal(sample.skin, skin)
      assert.ok(sample.contrast >= 4.5); assert.equal(sample.focus, true); assert.equal(sample.overflow, false); assert.equal(sample.insideViewport, true)
      if (editorTools) { assert.ok(sample.gutterContrast >= 4.5); assert.equal(sample.gutterVisible, true) }
      proof.appearances.push({ name, theme, ...sample }); await page.keyboard.press('Escape'); await dialog.waitFor({ state: 'hidden' }); await page.waitForLoadState('networkidle')
    }
    if (editorTools) {
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 780, height: 949, deviceScaleFactor: 2, mobile: false })
      await palette(page)
      proof.narrow = await page.getByRole('dialog', { name: 'Command Palette', exact: true }).evaluate(element => ({ geometry: [innerWidth, innerHeight, devicePixelRatio], overflow: element.scrollWidth > element.clientWidth, insideViewport: element.getBoundingClientRect().left >= 0 && element.getBoundingClientRect().right <= innerWidth, gutterVisible: document.querySelector('.cm-lineNumbers')?.getBoundingClientRect().width > 0 }))
      assert.deepEqual(proof.narrow.geometry, [780, 949, 2]); assert.equal(proof.narrow.overflow, false); assert.equal(proof.narrow.insideViewport, true); assert.equal(proof.narrow.gutterVisible, true)
      await page.keyboard.press('Escape'); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    } else proof.finalFiles = Object.fromEntries(['comparison.md', 'Companion.md', 'Current.md'].map(file => [file, sha(readFileSync(join(plan.fixtureRoot, file)))]))
    if (editorTools) {
      mutation = 'note-current'
      assert.equal(await text(), proof.nativeCursorColumnsTypingAndUndo.expected)
      await palette(page, 'New Note in Current Tab')
      const dialog = page.getByRole('dialog', { name: 'New Note in Current Tab', exact: true })
      await dialog.getByRole('textbox', { name: 'Note Path', exact: true }).fill('Saved.md')
      await dialog.getByRole('button', { name: 'New Note in Current Tab', exact: true }).click(); await dialog.waitFor({ state: 'hidden' })
      await page.waitForURL(url => decodeURIComponent(url.pathname) === '/tocktutor/Saved.md')
      const active = page.locator('[role="tab"][aria-selected="true"]:is([title="Saved.md"],[data-tockteam-button-title="Saved.md"])')
      assert.equal(await active.count(), 1); assert.ok(!(await active.innerText()).includes('Unsaved'))
      assert.equal(readFileSync(join(plan.fixtureRoot, 'comparison.md'), 'utf8'), proof.nativeCursorColumnsTypingAndUndo.expected)
      assert.equal(readFileSync(join(plan.fixtureRoot, 'Saved.md'), 'utf8'), '')
      proof.savedMultiCursorTextExactly = true
      proof.finalFiles['comparison.md'] = sha(readFileSync(join(plan.fixtureRoot, 'comparison.md')))
      proof.finalFiles['Saved.md'] = sha(readFileSync(join(plan.fixtureRoot, 'Saved.md')))
    }
    await page.waitForLoadState('networkidle')
    }
    pins(plan); assert.deepEqual(errors, []); assert.deepEqual(failedRequests, []); proof.checksPassed = true
  } catch (error) { proof.checksPassed = false; proof.failure = String(error); proof.stack = error.stack }
  finally {
    clearTimeout(deadline); await cdp?.detach().catch(error => errors.push({ type: 'detach', message: String(error) })); await browser?.close().catch(error => errors.push({ type: 'disconnect', message: String(error) }))
    proof.endedAt = new Date().toISOString(); proof.checksPassed = proof.checksPassed === true && errors.length === 0 && failedRequests.length === 0
    json(join(plan.privateRoot, 'writing-proof.json'), proof)
  }
  return proof
}

export function publishWritingProof(plan, proof, cleanup, destination) {
  assert.ok(proof.checksPassed && cleanup.stopped && cleanup.id === plan.owned.id && cleanup.rootPid === plan.owned.rootPid)
  assert.deepEqual(cleanup.remaining, []); assert.deepEqual(proof.captures.map(capture => capture.file), plan.approvedSurfaces?.includes('support') ? supportScreenshots : plan.approvedSurfaces?.includes('editor-tools') ? editorToolsScreenshots : writingScreenshots); pins(plan)
  for (const [file, hash] of Object.entries(proof.finalFiles)) assert.equal(sha(readFileSync(join(plan.fixtureRoot, file))), hash)
  const root = join(repo, '.beads/reports'); assert.ok(inside(root, resolve(destination)) && !existsSync(destination))
  const parent = realpathSync(dirname(destination)), reports = realpathSync(root)
  assert.ok(parent === reports || inside(reports, parent), 'Proof destination escapes the reports directory')
  const pending = destination + `.pending-${process.pid}`; assert.ok(!existsSync(pending)); mkdirSync(pending, { mode: 0o700 })
  try {
    for (const capture of proof.captures) { const bytes = readFileSync(capture.path); assert.equal(sha(bytes), capture.sha256); assert.deepEqual(pngDimensions(bytes), [3024, 1898]); writeFileSync(join(pending, capture.file), bytes, { mode: 0o600, flag: 'wx' }) }
    json(join(pending, 'proof.json'), { ...proof, captures: proof.captures.map(capture => ({ ...capture, publishedPath: join(destination, capture.file) })), cleanupPending: false, cleanup, publication: true, publishedAt: new Date().toISOString() }); renameSync(pending, destination)
  } catch (error) { rmSync(pending, { recursive: true, force: true }); throw error }
  return destination
}

async function main() {
  const { values } = parseArgs({ options: { prepare: { type: 'boolean' }, batch: { type: 'string' }, root: { type: 'string' }, resources: { type: 'string' }, 'playwright-module': { type: 'string' }, screenshots: { type: 'string' }, plan: { type: 'string' } } })
  if (values.prepare) return console.log(JSON.stringify(prepareWritingProof({ batch: values.batch, privateRoot: values.root, resources: values.resources, playwrightModule: values['playwright-module'], screenshots: values.screenshots?.split(',') })))
  assert.ok(values.plan, 'Supply fresh owned --plan or --prepare inputs. Caller MUST extended_display.stop and verify the full tree before publication.')
  const plan = JSON.parse(readFileSync(values.plan)), proof = await runWritingProof(plan)
  console.log(JSON.stringify({ checksPassed: proof.checksPassed, proof: join(plan.privateRoot, 'writing-proof.json'), failure: proof.failure, cleanupPending: true, publication: false }))
  if (!proof.checksPassed) process.exitCode = 1
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(error => { console.error(error); process.exitCode = 1 })
