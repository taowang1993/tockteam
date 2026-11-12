// Independent first-party installs; reuse the existing scene, themes and selected Main owner. Never launch a GUI here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareCommandOwnerPreview, commandOwnerMain } from './user-raycast-command-owner-proof.mjs'
import { searchDropdownThemeFixture } from './user-raycast-search-dropdown-proof.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (path, value) => writeFileSync(path, Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }
const pins = result => Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
export async function prepareInstallationPreview(root, scope) {
  check(scope); await prepareCommandOwnerPreview(root, scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), second = join(root, 'second-command'); mkdirSync(second, { mode: 0o700 })
  const prefix = `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,500);const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};`
  const source = prefix + `exports.default=function Source(){const[state,setState]=React.useState('Ready');return React.createElement(api.List,{actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Launch Installed Target',onAction:async()=>{try{await api.launchCommand({name:'show',extensionName:'independent-target',ownerOrAuthorName:'Target Author',type:api.LaunchType.UserInitiated,context:{private:'Never Show This Context'}})}catch{setState('Launch Declined')}} }))},React.createElement(api.List.Item,{id:'source',title:'First Installed Extension',subtitle:state}))}`
  const target = prefix + `exports.default=function Target(){const[value,setValue]=React.useState('Reading');React.useEffect(()=>{api.LocalStorage.getItem('Keep').then(setValue)},[]);const prefs=api.getPreferenceValues();return React.createElement(api.Form,null,React.createElement(api.Form.TextField,{id:'draft',title:'Target Draft',defaultValue:'Independent Draft'}),React.createElement(api.Form.Description,{title:'Private Installation Data',text:String(value)}),React.createElement(api.Form.Description,{title:'Owned Command',text:api.environment.commandName}),React.createElement(api.Form.Description,{title:'Saved Preference',text:prefs.display}),React.createElement(api.Form.Description,{title:'Application Preference',text:JSON.stringify(prefs.application)}))}`
  writeFileSync(join(root, 'command', 'package.json'), JSON.stringify({ name: 'command-owner-proof', title: 'First Installed Extension', author: 'Fixture Author', commands: [{ name: 'show', title: 'First Command', mode: 'view', arguments: [{ name: 'query', type: 'text', placeholder: 'Primary Query' }] }] }), { mode: 0o600 })
  writeFileSync(join(root, 'command', 'show.js'), source, { mode: 0o600 })
  const longTitle = 'Second Installed Extension — Étude 李 — ' + 'Long Name '.repeat(8)
  save(join(second, 'package.json'), JSON.stringify({ name: 'independent-target', title: longTitle, author: 'Target Author', preferences: [
    { name: 'display', type: 'textfield', title: 'Display Name', description: 'Only this first-party fixture reads this setting.', default: 'Default Display' },
    { name: 'secret', type: 'password', title: 'Test Password', default: 'Not a Real Password' },
    { name: 'flag', type: 'checkbox', title: 'Fixture Option', label: 'Use Fixture Option', default: true },
    { name: 'choice', type: 'dropdown', title: 'Fixture Choice', default: '', data: [{ title: 'Automatic', value: '' }, { title: 'Explicit', value: 'one' }] },
    { name: 'file', type: 'file', title: 'Fixture File' }, { name: 'directory', type: 'directory', title: 'Fixture Folder' },
    { name: 'application', type: 'appPicker', title: 'Fixture Application' },
  ], commands: [{ name: 'show', title: 'Second Command', mode: 'view' }] })); save(join(second, 'show.js'), target)
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  prepared.commandDigest = new UserRaycastInstall(join(root, 'installation-admission')).prepare(join(root, 'command'), 'show').digest
  prepared.secondDigest = new UserRaycastInstall(join(root, 'second-admission')).prepare(second, 'show').digest
  prepared.installationSelection = true; prepared.mode = 'isolated-installation-selection'; prepared.commandOwner = false
  prepared.projectionMethod = 'Two actual independently stored first-party installs through unchanged selected production catalog/selection/command-owner constructors, state/select/preferencesGet/preferencesUpdate/preferencesPick/open/mutate/close, production preload/IPC/guard, real Node children and inert renderer. Preference chooser replies and application metadata are controlled first-party fixtures, alongside simulated permissions and close refusals. No actual native dialog, dismissal or application read, full Desktop/root search/menu, third-party, installed or human acceptance.'
  const renderer = await build({ stdin: { contents: `import{createUserRaycastView}from'./src/user-raycast-renderer.ts';const view=createUserRaycastView(document,window.fixtureBridge,()=>{});document.querySelector('main').append(view.element);window.argumentView={dispose:()=>view.dispose()};document.body.dataset.proofMode='isolated-installation-selection';\n` + searchDropdownThemeFixture('Installed Extensions'), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 }); prepared.inputPins = pins(renderer)
  const preload = await build({ stdin: { contents: `import{contextBridge,ipcRenderer}from'electron';import{createLauncherPreloadBridge}from'./src/launcher-preload-bridge.ts';contextBridge.exposeInMainWorld('fixtureBridge',createLauncherPreloadBridge({invoke:(channel,args)=>args===undefined?ipcRenderer.invoke(channel):ipcRenderer.invoke(channel,args),on:(channel,listener)=>ipcRenderer.on(channel,listener),removeListener:(channel,listener)=>ipcRenderer.removeListener(channel,listener)}));contextBridge.exposeInMainWorld('argumentProof',{snapshot:()=>ipcRenderer.invoke('argument-proof','snapshot'),closeOwner:()=>ipcRenderer.invoke('argument-proof','close-owner'),appearance:mode=>{if(!['light','dark'].includes(mode))throw Error('Invalid appearance');return ipcRenderer.invoke('argument-proof',mode)},operation:name=>{if(!['hold-close','fail-close','release-close','allow-once','cancel-consent','preference-file','preference-folder','preference-application','preference-cancel','preference-failure'].includes(name))throw Error('Invalid proof operation');return ipcRenderer.invoke('argument-proof',name)}});`, resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'preload.cjs'), preload.outputFiles[0].contents, { mode: 0o600 }); prepared.preloadInputPins = pins(preload)
  writeFileSync(join(prepared.scene, 'fixture.html'), readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Command Ownership — No Native Effects', 'Installed Extensions — Simulated Permission Replies').replace('First-party sibling commands in an isolated profile. No third-party code, native effects, accounts, or personal data.', 'Two first-party installations in an isolated profile. Permission replies are simulated; no real dialogs, accounts, clipboard, or personal data.'), { mode: 0o600 })
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  const main = await build({ stdin: { contents: commandOwnerMain(root, prepared), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), main.outputFiles[0].contents, { mode: 0o600 }); prepared.mainInputPins = [...pins(main), { path: join(repo, 'src/main.ts'), sha256: hash(readFileSync(join(repo, 'src/main.ts'))) }]; prepared.entrySha256 = hash(main.outputFiles[0].contents)
  prepared.commandPins = ['command/package.json', 'command/show.js', 'second-command/package.json', 'second-command/show.js'].map(name => ({ name, sha256: hash(readFileSync(join(root, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2) + '\n', { mode: 0o600 }); check(scope)
}

export function measureInstallations(selector = '[data-user-raycast-installations]') {
  const root = document.querySelector(selector), canvas = document.createElement('canvas'), context = canvas.getContext('2d', { willReadFrequently: true }); canvas.width = canvas.height = 1
  const rgba = color => { context.clearRect(0, 0, 1, 1); context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data] }
  const over = (a, b) => a.slice(0, 3).map((value, index) => value * a[3] / 255 + b[index] * (1 - a[3] / 255)).concat(255)
  const background = element => { const layers = []; for (let at = element; at; at = at.parentElement) layers.push(rgba(getComputedStyle(at).backgroundColor)); return layers.reverse().reduce((back, front) => over(front, back), [255, 255, 255, 255]) }
  const light = color => color.slice(0, 3).map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0)
  const contrast = (a, b) => (Math.max(light(a), light(b)) + .05) / (Math.min(light(a), light(b)) + .05)
  const bounds = element => { const box = element.getBoundingClientRect(); return { x: box.x, right: box.right, width: box.width, height: box.height, scroll: element.scrollWidth, client: element.clientWidth } }
  return { viewport: [innerWidth, innerHeight], bounds: bounds(root), busy: root.getAttribute('aria-busy'), systemDark: matchMedia('(prefers-color-scheme:dark)').matches, reducedMotion: matchMedia('(prefers-reduced-motion:reduce)').matches,
    controls: [...root.querySelectorAll('input,select,button,label,p')].map(element => { const style = getComputedStyle(element), bg = background(element); return { tag: element.tagName, type: element.getAttribute('type'), name: element.getAttribute('aria-label') ?? element.getAttribute('name') ?? element.textContent?.slice(0, 80) ?? '', bounds: bounds(element), disabled: element.matches(':disabled'), font: style.fontFamily, inheritedFont: getComputedStyle(root).fontFamily, contrast: contrast(over(rgba(style.color), bg), bg), focused: document.activeElement === element, focusVisible: element.matches(':focus-visible'), outline: parseFloat(style.outlineWidth), focusContrast: contrast(over(rgba(style.outlineColor), bg), bg) } }) }
}

export function installationMeasurementFailures(measurement, { narrow = false } = {}) {
  const failures = [], record = (control, check, actual) => failures.push({ control: { tag: control.tag, type: control.type ?? null, name: control.name ?? '' }, check, actual })
  if (narrow) {
    assert.equal(measurement.viewport[0], 320, 'Narrow measurement needs the intended CSS viewport')
    const root = measurement.bounds
    assert.ok(root.x >= 0 && root.right <= 321 && root.scroll <= root.client + 1, 'Narrow installation container overflow')
  }
  for (const control of measurement.controls) {
    if (narrow) {
      const bounds = control.bounds
      assert.ok(bounds.x >= 0 && bounds.right <= 321, 'Narrow installation control box escaped the viewport')
      const scrollableText = control.tag === 'INPUT' && ['text', 'password'].includes(control.type)
      if (!scrollableText && !(bounds.scroll <= bounds.client + 1)) record(control, 'overflow', { scroll: bounds.scroll, client: bounds.client })
    } else {
      if (control.font !== control.inheritedFont) record(control, 'font', { font: control.font, inheritedFont: control.inheritedFont })
      if (!control.disabled && !(control.contrast >= 4.5)) record(control, 'contrast', control.contrast)
      if (control.focused && !(control.focusVisible && control.outline >= 2 && control.focusContrast >= 3)) record(control, 'focus', { visible: control.focusVisible, outline: control.outline, contrast: control.focusContrast })
    }
  }
  return failures
}

export async function captureInstallationPreview(root, scope) {
  check(scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), plan = JSON.parse(readFileSync(join(root, 'capture-plan.json'))), endpoint = new URL(plan.owned.cdpEndpoint)
  assert.ok(prepared.installationSelection && plan.owned.id && Number.isSafeInteger(plan.owned.rootPid)); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.search && !endpoint.hash && !endpoint.username && !endpoint.password)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline && prepared.deadline < scope.workEnd)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const pin of [...prepared.inputPins, ...prepared.preloadInputPins, ...prepared.mainInputPins]) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: prepared.projectionMethod, owned: plan.owned, playwright: binding.proof, errors: [], requests: [], captures: [], themes: [], observations: [], measurementFailures: [], captureChecksPassed: false, cleanupPending: true, publication: false }
  let browser, page, cdp, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 }); timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href; page = browser.contexts().flatMap(context => context.pages()).find(page => page.url() === url); assert.ok(page); page.setDefaultTimeout(10000)
    page.on('pageerror', error => proof.errors.push(String(error))); page.on('console', message => { if (message.type() === 'error') proof.errors.push(message.text()) }); page.on('requestfailed', request => proof.errors.push(request.failure()?.errorText)); page.on('request', request => { if (!prepared.files.some(file => request.url() === pathToFileURL(join(prepared.scene, file.name)).href) && !request.url().startsWith('data:')) proof.requests.push(request.url()) })
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }); await page.reload({ waitUntil: 'load' })
    const button = name => page.getByRole('button', { name, exact: true }), picker = () => page.getByRole('combobox', { name: 'Installed Extension', exact: true }), select = () => page.locator('[data-user-raycast-action="select-installation"]'), snapshot = () => page.evaluate(() => window.argumentProof.snapshot()), operation = name => page.evaluate(name => window.argumentProof.operation(name), name)
    const wait = async (predicate, argument) => waitForHostFunction(page, predicate, argument, plan.captureDeadline)
    const recordMeasurement = (measurement, theme, phase, narrow = false) => proof.measurementFailures.push(...installationMeasurementFailures(measurement, { narrow }).map(failure => ({ theme: theme.file, phase, ...failure })))
    const shot = async (file, theme) => {
      await page.evaluate(() => document.fonts.ready)
      const state = await page.evaluate(() => ({ css: [innerWidth, innerHeight], dpr: devicePixelRatio, route: location.pathname, mode: document.body.dataset.proofMode, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, node: typeof window.require, text: document.body.innerText }))
      assert.deepEqual(state.css, [1512, 949]); assert.equal(state.dpr, 2); assert.equal(state.route, new URL(url).pathname); assert.equal(state.mode, prepared.mode); assert.equal(state.colorScheme, theme.mode); assert.equal(state.skin, theme.skinId); assert.equal(state.bodySkin, null); assert.equal(state.node, 'undefined'); assert.ok(state.text.includes('Installed Extensions') && state.text.includes('No Native Effects'))
      const bytes = await page.screenshot({ type: 'png', fullPage: false, animations: 'disabled', scale: 'device' }); assert.deepEqual(pngDimensions(bytes), [3024, 1898]); assert.ok(bytes.length <= 8 * 1024 * 1024)
      const afterScreenshot = await page.evaluate(() => ({ css: [innerWidth, innerHeight], dpr: devicePixelRatio, text: document.body.innerText }))
      save(join(output, file), bytes); const capture = { file, sha256: hash(bytes), bytes: bytes.length, pixels: [3024, 1898], geometryEmulated: true, state, afterScreenshot }; proof.captures.push(capture)
      // Keep this owned-page emulation in place for later controls without resizing the native window.
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
      capture.restoredViewport = await page.evaluate(() => ({ css: [innerWidth, innerHeight], dpr: devicePixelRatio })); assert.deepEqual(capture.restoredViewport.css, [1512, 949]); assert.equal(capture.restoredViewport.dpr, 2)
      assert.doesNotMatch(state.text + '\n' + afterScreenshot.text, /Error invoking remote method 'user-raycast:event'|Extension event is stale or busy/u, 'Unexpected event failure feedback')
    }
    await picker().waitFor(); const initial = await snapshot(), custody = initial.custody, targetId = initial.targetId; assert.equal(initial.state.installations.length, 2); assert.equal(initial.state.selectedId, 'legacy'); assert.equal(initial.count, 0)
    const variants = await page.evaluate(() => window.collectionFilterThemes.variants); assert.equal(variants.length, 8)
    for (const theme of variants) {
      check(scope); await page.emulateMedia({ colorScheme: theme.mode === 'dark' ? 'light' : 'dark', reducedMotion: 'reduce' }); await page.evaluate(async theme => { window.collectionFilterThemes.apply(theme); await window.argumentProof.appearance(theme.mode) }, theme)
      await picker().focus(); const measurement = await page.evaluate(measureInstallations)
      proof.observations.push({ phase: 'installation-controls', theme: theme.file, measurement })
      assert.equal(measurement.systemDark, theme.mode !== 'dark'); assert.equal(measurement.reducedMotion, true)
      recordMeasurement(measurement, theme, 'installation-controls')
      await picker().selectOption(targetId); assert.equal((await snapshot()).state.selectedId, 'legacy'); await select().focus(); await select().press('Enter'); await button('Enable').waitFor()
      let host = await snapshot(); assert.equal(host.state.selectedId, targetId); assert.equal(host.state.enabled, false); assert.equal(host.count, 0); assert.equal(await page.locator('[data-user-raycast-action="open"]').count(), 0)
      await shot('installed-extension-' + theme.file + '.png', theme)
      const settings = page.locator('[data-user-raycast-preferences]'), display = settings.getByRole('textbox', { name: 'Display Name', exact: true }), password = settings.getByLabel('Test Password', { exact: true }), savedDisplay = 'Saved Preference — ' + theme.file
      await button('Edit Preferences').click(); await display.waitFor(); assert.equal(await settings.locator('[data-preference-name]').count(), 7)
      assert.equal(await password.inputValue(), ''); assert.equal(await password.getAttribute('placeholder'), 'Saved Password'); assert.equal(await settings.getByRole('textbox', { name: 'Fixture Application', exact: true }).getAttribute('readonly'), '')
      assert.equal(await settings.getByRole('combobox', { name: 'Fixture Choice', exact: true }).locator('option:checked').innerText(), 'Automatic')
      await display.fill(savedDisplay); await password.fill('Not a Real Replacement Password')
      for (const [field, response, path] of [['file', 'preference-file', '/private/preference-fixture/Étude 李.md'], ['directory', 'preference-folder', '/private/preference-fixture/Folder'], ['application', 'preference-application', '/Applications/Preference Fixture.app']]) {
        const choose = settings.locator('[data-user-raycast-preference-pick="' + field + '"]')
        await choose.click(); await wait(async () => (await window.argumentProof.snapshot()).pickerPending)
        assert.equal(await picker().isDisabled(), true); assert.equal(await display.isDisabled(), true); assert.equal(await button('Save Preferences').isDisabled(), true)
        await operation(response); await wait(async () => !(await window.argumentProof.snapshot()).pickerPending)
        await wait(() => !document.querySelector('[data-user-raycast-preferences]').matches('[aria-busy="true"]'))
        assert.equal(await settings.locator('[data-preference-name="' + field + '"]').inputValue(), path)
        assert.equal(await display.inputValue(), savedDisplay); assert.equal(await password.inputValue(), 'Not a Real Replacement Password')
      }
      if (theme.file === 'builtin-dark') {
        const file = settings.locator('[data-preference-name="file"]'), choose = settings.locator('[data-user-raycast-preference-pick="file"]'), previous = await file.inputValue()
        await choose.click(); await wait(async () => (await window.argumentProof.snapshot()).pickerPending); await operation('preference-cancel'); await settings.getByRole('status').filter({ hasText: 'Selection cancelled.' }).waitFor(); assert.equal(await file.inputValue(), previous)
        await choose.click(); await wait(async () => (await window.argumentProof.snapshot()).pickerPending); await operation('preference-failure'); await settings.getByRole('alert').filter({ hasText: 'Your changes are still here.' }).waitFor(); assert.equal(await file.inputValue(), previous)
        await operation('hold-close'); await operation('fail-close'); await button('Save Preferences').click(); await wait(async () => (await window.argumentProof.snapshot()).closePending)
        assert.equal(await picker().isDisabled(), true); assert.equal(await display.isDisabled(), true); await shot('installed-preferences-pending.png', theme)
        await operation('release-close'); await settings.getByRole('alert').filter({ hasText: 'Your changes are still here.' }).waitFor(); assert.equal(await display.inputValue(), savedDisplay); assert.equal(await password.inputValue(), 'Not a Real Replacement Password')
      }
      await button('Save Preferences').click(); await settings.getByRole('status').filter({ hasText: 'Saved. Open the command again' }).waitFor()
      assert.equal((await snapshot()).state.enabled, false); assert.equal((await snapshot()).count, 0)
      await button('Close Preferences').click(); await button('Edit Preferences').click(); await display.waitFor(); assert.equal(await display.inputValue(), savedDisplay); assert.equal(await password.inputValue(), '')
      await display.focus(); await page.keyboard.press('Tab'); const preferenceMeasurement = await page.evaluate(measureInstallations, '[data-user-raycast-preferences]')
      proof.observations.push({ phase: 'persisted-preferences', theme: theme.file, measurement: preferenceMeasurement, passwordsRedacted: true, disabledInstallStayedDisabled: true })
      recordMeasurement(preferenceMeasurement, theme, 'persisted-preferences')
      await shot('installed-preferences-' + theme.file + '.png', theme)
      if (theme.file === 'builtin-dark') {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 949, deviceScaleFactor: 2, mobile: false }); const narrow = await page.evaluate(measureInstallations, '[data-user-raycast-preferences]')
        proof.observations.push({ phase: '320-css-pixel-preferences', measurement: narrow })
        recordMeasurement(narrow, theme, '320-css-pixel-preferences', true)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
      }
      await button('Close Preferences').click()
      if (theme.file === 'builtin-dark') {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 949, deviceScaleFactor: 2, mobile: false }); const narrow = await page.evaluate(measureInstallations)
        proof.observations.push({ phase: '320-css-pixel-long-installation-name', measurement: narrow })
        recordMeasurement(narrow, theme, '320-css-pixel-long-installation-name', true)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
      }
      await button('Enable').click(); await picker().selectOption('legacy'); await select().click(); await button('Open Command').click(); await button('Launch Installed Target').waitFor()
      const before = (await snapshot()).consents.length; await button('Launch Installed Target').click(); await wait(async () => (await window.argumentProof.snapshot()).consentPending)
      host = await snapshot(); assert.equal(host.count, 1); assert.equal(host.consents.length, before + 1); assert.doesNotMatch(JSON.stringify(host.consents.at(-1)), /Never Show This Context/); await operation('cancel-consent'); await page.getByText('First Installed ExtensionLaunch Declined', { exact: true }).waitFor()
      await button('Launch Installed Target').click(); await wait(async () => (await window.argumentProof.snapshot()).consentPending); assert.equal((await snapshot()).consents.length, before + 2); await operation('allow-once'); await page.getByRole('textbox', { name: 'Target Draft', exact: true }).waitFor(); await page.getByText('Second Only', { exact: true }).waitFor()
      await page.getByText(savedDisplay, { exact: true }).waitFor()
      await page.getByText(JSON.stringify({ name: 'Preference Fixture', path: '/Applications/Preference Fixture.app', bundleId: 'test.preference.fixture' }), { exact: true }).waitFor()
      host = await snapshot(); assert.equal(host.state.selectedId, 'legacy'); assert.equal(host.count, 1); assert.deepEqual(host.custody, custody); assert.equal(host.nativeCalls, 0); assert.deepEqual(host.errors, []); assert.equal(host.messages.some(message => message.subtitle === 'RETIRED SOURCE RESUMED'), false)
      proof.themes.push({ theme, measurement, host }); if (theme.file === 'builtin-dark') await shot('installed-command-handoff.png', theme)
      await button('Disable').click(); await button('Enable').waitFor(); assert.equal((await snapshot()).count, 0); await button('Enable').click()
      // Keep target enablement independent; selecting it above never granted execution.
      await picker().selectOption(targetId); await select().click(); await button('Disable').click(); await picker().selectOption('legacy'); await select().click()
    }
    await page.evaluate(theme => window.collectionFilterThemes.apply(theme), variants[0]); await button('Open Command').click(); await button('Launch Installed Target').waitFor()
    const draft = page.getByRole('textbox', { name: 'Primary Query', exact: true }); await draft.fill('Keep My Draft 李'); await operation('hold-close'); await operation('fail-close'); await picker().selectOption(targetId); await select().click(); await wait(async () => (await window.argumentProof.snapshot()).closePending)
    assert.equal(await picker().isDisabled(), true); assert.equal(await select().isDisabled(), true); await shot('installed-selection-pending.png', variants[0]); await operation('release-close'); await page.getByRole('alert').filter({ hasText: 'Could not finish switching extensions.' }).waitFor()
    assert.equal(await picker().inputValue(), 'legacy'); assert.equal(await draft.inputValue(), 'Keep My Draft 李'); assert.equal((await snapshot()).state.selectedId, 'legacy'); assert.equal((await snapshot()).count, 1); await shot('installed-selection-refused.png', variants[0])
    await picker().selectOption(targetId); await select().click(); await button('Enable').waitFor(); assert.equal((await snapshot()).count, 0); assert.deepEqual((await snapshot()).custody, custody)
    assert.deepEqual(proof.errors, []); assert.deepEqual(proof.requests, []); assert.deepEqual(proof.measurementFailures, [], 'Installation visual checks failed'); proof.manager = await snapshot(); proof.captureChecksPassed = true
  } catch (error) { proof.failure = String(error); if (page && !page.isClosed()) proof.failureState = await page.locator('body').innerText().catch(() => null); throw error }
  finally {
    if (page && !page.isClosed()) try { await page.evaluate(async () => { await window.argumentProof.closeOwner(); window.argumentView.dispose() }); proof.managerClosed = true } catch (error) { proof.cleanupFailure = String(error); proof.captureChecksPassed = false }
    clearTimeout(timer); await cdp?.detach().catch(() => {}); await browser?.close().catch(() => {}); save(join(output, 'proof.json'), proof)
  }
  check(scope); return proof
}
if (process.argv[1] === import.meta.filename) { const [operation, root] = process.argv.slice(2), scope = JSON.parse(readFileSync(join(root, 'scope.json'))); try { if (operation === 'prepare') await prepareInstallationPreview(root, scope); else if (operation === 'capture') await captureInstallationPreview(root, scope); else throw Error('Use prepare or capture') } finally { stop() } }
