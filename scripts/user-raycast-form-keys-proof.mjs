// Reuse the owned offline child, picker renderer, themes and display supervisor.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareSearchDropdownPreview, searchDropdownThemeFixture } from './user-raycast-search-dropdown-proof.mjs'
import { openActionMain, openActionRenderer } from './user-raycast-open-action-proof.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'

const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const pins = result => Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => ({ path: resolve(repo, name), sha256: hash(readFileSync(resolve(repo, name))) }))
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256) }

export function formHorizontalKeysCommand() {
  return `const React=require('react');const{Form,Action,ActionPanel}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};
exports.default=function(){const[language,setLanguage]=React.useState('en'),[colors,setColors]=React.useState(['blue','red']);return React.createElement(Form,{actions:React.createElement(ActionPanel,null,React.createElement(Action.SubmitForm,{title:'Submit Form',onSubmit:()=>true}))},React.createElement(Form.Dropdown,{id:'language',title:'Language',value:language,onChange:setLanguage},React.createElement(Form.Dropdown.Item,{value:'en',title:'English'}),React.createElement(Form.Dropdown.Item,{value:'fr',title:'French'})),React.createElement(Form.TagPicker,{id:'colors',title:'Colors',value:colors,onChange:setColors},React.createElement(Form.TagPicker.Item,{value:'red',title:'Red'}),React.createElement(Form.TagPicker.Item,{value:'blue',title:'Blue'})),React.createElement(Form.Description,{text:'Language: '+language+'; Selected Tags: '+colors.join(', ')}))}`
}

export async function prepareFormKeysPreview(root, scope) {
  check(scope); await prepareSearchDropdownPreview(root, scope)
  const prepared = read(join(root, 'prepared.json')), command = join(root, 'command')
  writeFileSync(join(command, 'package.json'), JSON.stringify({ name: 'form-keys-proof', title: 'Offline Form Keyboard', commands: [{ name: 'show', mode: 'view' }] }))
  writeFileSync(join(command, 'show.js'), formHorizontalKeysCommand())
  prepared.commandDigest = new UserRaycastInstall(join(root, 'form-key-metadata')).prepare(command, 'show').digest
  prepared.mode = 'isolated-form-horizontal-keys'; prepared.fakeBrowser = false
  prepared.projectionMethod = 'Offline first-party Form, real child/Manager/renderer and app-scoped keyboard; no native effects, product Main or installed acceptance.'
  const renderer = await build({ stdin: { contents: openActionRenderer(false, 'push') + "\ndocument.body.dataset.proofMode='isolated-form-horizontal-keys';\n" + searchDropdownThemeFixture('Form Keyboard'), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents)
  prepared.inputPins = pins(renderer)
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, bytes: bytes.length, sha256: hash(bytes) } })
  const main = await build({ stdin: { contents: openActionMain(root, prepared, prepared.deadline), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), main.outputFiles[0].contents)
  prepared.mainInputPins = pins(main); prepared.entrySha256 = hash(main.outputFiles[0].contents)
  prepared.commandPins = ['package.json', 'show.js'].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2) + '\n'); check(scope)
}

export async function captureFormKeysPreview(root, scope) {
  check(scope)
  const prepared = read(join(root, 'prepared.json')), plan = read(join(root, 'capture-plan.json')), endpoint = new URL(plan.owned.cdpEndpoint)
  assert.equal(prepared.mode, 'isolated-form-horizontal-keys'); assert.ok(plan.owned.id && Number.isSafeInteger(plan.owned.rootPid))
  assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished')
  mkdirSync(output, { mode: 0o700 })
  const proof = { scope: prepared.projectionMethod, owned: plan.owned, themes: [], captures: [], errors: [], requests: [], captureChecksPassed: false, managerClosed: false }
  let browser, page, cdp, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href
    page = browser.contexts().flatMap(context => context.pages()).find(page => page.url() === url); assert.ok(page); page.setDefaultTimeout(10000)
    page.on('pageerror', error => proof.errors.push(String(error))); page.on('console', message => { if (message.type() === 'error') proof.errors.push(message.text()) })
    page.on('requestfailed', request => proof.errors.push(request.failure()?.errorText))
    page.on('request', request => { if (!prepared.files.some(file => request.url() === pathToFileURL(join(prepared.scene, file.name)).href) && !request.url().startsWith('data:')) proof.requests.push(request.url()) })
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'load' })
    await page.evaluate(() => window.collectionFilterThemes.apply(window.collectionFilterThemes.variants.find(theme => theme.file === 'builtin-dark')))
    await page.locator('[data-user-raycast-action="open"]').click()
    const form = page.getByRole('form', { name: 'Extension Form', exact: true })
    const language = form.getByRole('combobox', { name: 'Language', exact: true })
    const colors = form.getByRole('combobox', { name: 'Colors', exact: true })
    await language.waitFor(); await language.focus(); await language.press('ArrowRight')
    await page.waitForFunction(() => document.body.innerText.includes('Language: fr;'))
    assert.equal(await language.inputValue(), 'French'); assert.equal(await language.getAttribute('aria-expanded'), 'false')
    await language.press('ArrowLeft'); await page.waitForFunction(() => document.body.innerText.includes('Language: en;'))
    assert.equal(await language.inputValue(), 'English')
    await colors.focus(); await colors.press('ArrowLeft')
    const red = page.getByRole('button', { name: 'Remove Red', exact: true }), blue = page.getByRole('button', { name: 'Remove Blue', exact: true })
    assert.equal(await red.evaluate(element => document.activeElement === element), true)
    await red.press('ArrowLeft'); assert.equal(await blue.evaluate(element => document.activeElement === element), true)
    const capture = async (file, focused) => {
      const state = await page.evaluate(async () => { await document.fonts.ready; return { geometry: [innerWidth, innerHeight, devicePixelRatio], route: location.pathname, mode: document.body.dataset.proofMode, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null, node: typeof window.require, focused: document.activeElement?.getAttribute('aria-label'), text: document.body.innerText } })
      assert.deepEqual(state.geometry, [1512, 949, 2]); assert.equal(state.mode, prepared.mode); assert.equal(state.route, new URL(url).pathname); assert.equal(state.colorScheme, 'dark'); assert.equal(state.skin, null); assert.equal(state.node, 'undefined'); assert.equal(state.focused, focused)
      const bytes = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'); assert.deepEqual(pngDimensions(bytes), [3024, 1898])
      save(join(output, file), bytes); proof.captures.push({ file, sha256: hash(bytes), pixels: [3024, 1898], state, geometryEmulated: true })
    }
    await capture('form-horizontal-keys-dark.png', 'Remove Blue')
    await blue.press('ArrowRight'); await red.press('ArrowRight'); assert.equal(await colors.evaluate(element => document.activeElement === element), true)
    assert.equal(await colors.getAttribute('aria-expanded'), 'false')
    await colors.press('ArrowLeft'); await red.press('Backspace')
    await page.waitForFunction(() => document.body.innerText.includes('Selected Tags: blue') && !document.body.innerText.includes('Selected Tags: blue, red'))
    assert.equal(await red.count(), 0); assert.equal(await colors.evaluate(element => document.activeElement === element), true)
    const trigger = page.getByRole('button', { name: 'Show Language Choices', exact: true })
    await trigger.focus(); await trigger.press('Backspace'); assert.equal(await language.count(), 1)
    await colors.focus(); await capture('form-tag-backspace-dark.png', 'Colors')
    proof.tagBackspace = { removed: 'red', retained: ['blue'], queryFocusRestored: true, triggerKeptForm: true }
    await language.click(); await language.fill('eng'); await language.press('ArrowLeft'); assert.equal(await language.inputValue(), 'eng')
    assert.equal(await language.getAttribute('aria-expanded'), 'true'); await language.press('Escape'); await language.press('Escape')
    await page.evaluate(() => window.fixtureProof.closeOwner()); const host = await page.evaluate(() => window.fixtureProof.snapshot())
    assert.equal(host.cleanup, true); assert.equal(host.calls, 0); assert.deepEqual(host.errors, [])
    proof.host = host; proof.managerClosed = true; assert.deepEqual(proof.errors, []); assert.deepEqual(proof.requests, []); proof.captureChecksPassed = true
  } catch (error) { proof.failure = error.stack ?? String(error); throw error }
  finally {
    if (page && !proof.managerClosed) await page.evaluate(() => window.fixtureProof.closeOwner()).then(() => { proof.managerClosed = true }).catch(() => {})
    clearTimeout(timer); await cdp?.detach().catch(() => {}); await browser?.close().catch(() => {}); save(join(output, 'proof.json'), proof)
  }
}

if (process.argv[2] === 'capture') captureFormKeysPreview(process.argv[3], read(join(process.argv[3], 'scope.json'))).catch(error => { console.error(error); process.exitCode = 1 }).finally(stop)
