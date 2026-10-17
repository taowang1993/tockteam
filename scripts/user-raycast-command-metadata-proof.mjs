// Owned first-party command data proof. Reuse the selected Main, private child, theme and capture seams; never launch a GUI here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareArgumentPreview, argumentMain } from './user-raycast-argument-proof.mjs'
import { searchDropdownThemeFixture } from './user-raycast-search-dropdown-proof.mjs'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); assert.ok(scope.sourceReadonlyPins.some(pin => pin.path === join(repo, 'scripts/user-raycast-proof-waits.mjs')), 'Freeze the Host proof wait helper'); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }
const save = (path, value) => writeFileSync(path, Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const pins = result => Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
export const metadataNoViewCommand = () => String.raw`const{environment,updateCommandMetadata}=require('@raycast/api'),fs=require('node:fs'),path=require('node:path');global.fetch=()=>{throw Error('Network prohibited')};
const counter=path.join(environment.supportPath,'first-party-metadata-run-count');let count=0;try{count=Number(fs.readFileSync(counter,'utf8'))}catch(error){if(error.code!=='ENOENT')throw error}if(!Number.isSafeInteger(count)||count<0||count>=64)throw Error('Invalid fixture run count');fs.writeFileSync(counter,String(++count),{mode:0o600});
const pending=updateCommandMetadata({subtitle:'Startup '+count});pending.catch(()=>{});exports.default=async()=>{await pending;await new Promise(resolve=>setTimeout(resolve,1500))};`
// Keep each fixture child observable by the owned native process journal; this is not a latency benchmark.
export const metadataCommand = () => String.raw`Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);const React=require('react'),{Form,Action,ActionPanel,updateCommandMetadata,Clipboard}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};
exports.default=function Metadata(){return React.createElement(Form,{actions:React.createElement(ActionPanel,null,
...Object.entries({'Save Subtitle':{subtitle:'Saved Subtitle — 李'},'Clear Subtitle':{subtitle:null},'Empty Subtitle':{subtitle:''},'No-Op Metadata':{},'Literal Subtitle':{subtitle:'Literal <img src=x> Subtitle'},'Long Subtitle':{subtitle:'Long '+ '字'.repeat(160)}}).map(([title,metadata])=>React.createElement(Action,{key:title,title,onAction:()=>updateCommandMetadata(metadata)})))},
React.createElement(Form.TextField,{id:'draft',title:'Draft',defaultValue:'Untouched Draft',info:'Subtitle updates preserve this draft and its focus.',onChange:async value=>{await updateCommandMetadata({subtitle:'Typing: '+value});let denied=false;try{await Clipboard.copy('No borrowed action authority')}catch{denied=true}if(!denied)throw Error('Borrowed native authority')}}),
React.createElement(Form.Description,{title:'Command Details',text:'Subtitles belong to this command. Clearing restores its manifest subtitle; drafts are not saved.'}))};`

export async function prepareMetadataPreview(root, scope) {
  check(scope); assert.ok(scope.metadataMode === undefined || ['view', 'no-view'].includes(scope.metadataMode)); await prepareArgumentPreview(root, scope)
  const noView = scope.metadataMode === 'no-view'
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), command = join(root, 'command')
  writeFileSync(join(command, 'package.json'), JSON.stringify({ name: 'command-metadata-proof', title: 'Offline Command Metadata', commands: [{ name: 'show', title: 'Metadata Fixture', subtitle: 'Manifest Subtitle', mode: noView ? 'no-view' : 'view' }] }), { mode: 0o600 })
  writeFileSync(join(command, 'show.js'), noView ? metadataNoViewCommand() : metadataCommand(), { mode: 0o600 })
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  prepared.commandDigest = new UserRaycastInstall(join(root, 'metadata-admission')).prepare(command, 'show').digest
  const renderer = await build({ stdin: { contents: `import{createUserRaycastView}from'./src/user-raycast-renderer.ts';let view;const mount=()=>{view=createUserRaycastView(document,window.fixtureBridge,()=>{view.dispose();view.element.remove();mount()});document.querySelector('main').append(view.element)};mount();window.metadataView={dispose:()=>view.dispose()};document.body.dataset.proofMode=${JSON.stringify(noView ? 'isolated-command-metadata-no-view' : 'isolated-command-metadata')};\n` + searchDropdownThemeFixture('Command Metadata'), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 })
  writeFileSync(join(prepared.scene, 'fixture.html'), readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Command Inputs — No Native Effects', 'Command Metadata — No Native Effects').replace('Isolated first-party command inputs. No passwords are saved and no clipboard, files, accounts, or applications are changed.', 'First-party command subtitles in an isolated profile. No native effects or personal data access.'), { mode: 0o600 })
  prepared.commandMetadata = true; prepared.noViewMetadata = noView; prepared.argumentInputs = false; prepared.mode = noView ? 'isolated-command-metadata-no-view' : 'isolated-command-metadata'; prepared.inputPins = pins(renderer)
  prepared.projectionMethod = 'Actual first-party updateCommandMetadata child and private persistence, selected production Main state/open/mutate functions, production preload/IPC/guard, Manager and inert renderer; not full Desktop, native-effect, third-party, root-search, installed or human acceptance.'
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  const main = await build({ stdin: { contents: argumentMain(root, prepared), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), main.outputFiles[0].contents, { mode: 0o600 }); prepared.mainInputPins = [...pins(main), { path: join(repo, 'src/main.ts'), sha256: hash(readFileSync(join(repo, 'src/main.ts'))) }]
  prepared.entrySha256 = hash(main.outputFiles[0].contents); prepared.commandPins = ['package.json', 'show.js'].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2) + '\n', { mode: 0o600 }); check(scope)
}

export function measureMetadata() {
  const label = document.querySelector('[data-user-raycast-command-subtitle]'), input = document.querySelector('input[aria-label="Draft"]'), canvas = document.createElement('canvas'), context = canvas.getContext('2d', { willReadFrequently: true }); canvas.width = canvas.height = 1
  const rgba = color => { context.clearRect(0, 0, 1, 1); context.fillStyle = 'transparent'; context.fillStyle = color; context.fillRect(0, 0, 1, 1); return [...context.getImageData(0, 0, 1, 1).data] }
  const over = (front, back) => front.slice(0, 3).map((value, index) => value * front[3] / 255 + back[index] * (1 - front[3] / 255)).concat(255)
  const background = element => { const layers = []; for (let at = element; at; at = at.parentElement) layers.push(rgba(getComputedStyle(at).backgroundColor)); return layers.reverse().reduce((back, front) => over(front, back), [255, 255, 255, 255]) }
  const luminance = color => color.slice(0, 3).map(value => value / 255).map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4).reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0)
  const contrast = (front, back) => { const a = luminance(over(rgba(front), back)), b = luminance(back); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05) }
  const box = element => { const bounds = element.getBoundingClientRect(); return { x: bounds.x, y: bounds.y, right: bounds.right, bottom: bounds.bottom, width: bounds.width, height: bounds.height, clientWidth: element.clientWidth, scrollWidth: element.scrollWidth } }
  const style = getComputedStyle(label), inputStyle = input ? getComputedStyle(input) : null, inputBackground = input ? background(input) : null
  return { viewport: [innerWidth, innerHeight], dpr: devicePixelRatio, systemDark: matchMedia('(prefers-color-scheme:dark)').matches, reducedMotion: matchMedia('(prefers-reduced-motion:reduce)').matches,
    subtitle: { text: label.textContent, role: label.getAttribute('role'), hidden: label.hidden, bounds: box(label), font: style.fontFamily, inheritedFont: getComputedStyle(label.parentElement).fontFamily, foreground: rgba(style.color), expectedForeground: rgba(style.getPropertyValue('--dsw-alias-label-secondary')), contrast: contrast(style.color, background(label)) },
    input: input ? { value: input.value, focused: input === document.activeElement, focusVisible: input.matches(':focus-visible'), outlineWidth: parseFloat(inputStyle.outlineWidth), focusContrast: contrast(inputStyle.outlineColor, inputBackground), bounds: box(input) } : null, animations: label.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length }
}

export async function captureMetadataPreview(root, scope) {
  check(scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), plan = JSON.parse(readFileSync(join(root, 'capture-plan.json'))), endpoint = new URL(plan.owned.cdpEndpoint)
  assert.ok(prepared.commandMetadata && plan.owned.id && Number.isSafeInteger(plan.owned.rootPid)); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline && prepared.deadline < scope.workEnd); assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'), errors = [], requests = [], captures = [], themes = [], observations = []; mkdirSync(output, { mode: 0o700 })
  const proof = { scope: prepared.projectionMethod, owned: plan.owned, playwright: binding.proof, errors, requests, captures, themes, observations, captureChecksPassed: false, cleanupPending: true, publication: false }
  let browser, page, cdp, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 }); timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href; page = browser.contexts().flatMap(context => context.pages()).find(page => page.url() === url); assert.ok(page); page.setDefaultTimeout(8000)
    page.on('pageerror', error => errors.push(String(error))); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) }); page.on('requestfailed', request => errors.push(request.failure()?.errorText)); page.on('request', request => { if (!prepared.files.some(file => request.url() === pathToFileURL(join(prepared.scene, file.name)).href) && !request.url().startsWith('data:')) requests.push(request.url()) })
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }); await page.reload({ waitUntil: 'load' })
    const button = name => page.getByRole('button', { name, exact: true }), subtitle = () => page.locator('[data-user-raycast-command-subtitle]'), field = () => page.getByRole('textbox', { name: 'Draft', exact: true }), open = () => button('Open Command')
    const waitSubtitle = text => page.waitForFunction(text => document.querySelector('[data-user-raycast-command-subtitle]')?.textContent === text, text)
    const act = async name => { await button(name).click(); await page.waitForFunction(name => [...document.querySelectorAll('button')].some(button => button.textContent === name && !button.disabled), name) }
    const shot = async (file, theme) => {
      await page.evaluate(() => document.fonts.ready); const state = await page.evaluate(() => ({ css: [innerWidth, innerHeight], dpr: devicePixelRatio, route: location.pathname, mode: document.body.dataset.proofMode, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, node: typeof window.require, fontsReady: document.fonts.status === 'loaded', text: document.body.innerText }))
      assert.deepEqual(state.css, [1512, 949]); assert.equal(state.dpr, 2); assert.equal(state.route, new URL(url).pathname); assert.equal(state.mode, prepared.mode); assert.equal(state.colorScheme, theme.mode); assert.equal(state.skin, theme.skinId); assert.equal(state.bodySkin, null); assert.equal(state.node, 'undefined'); assert.equal(state.fontsReady, true); assert.ok(state.text.includes('Command Metadata') && state.text.includes('No Native Effects'))
      const bytes = await page.screenshot({ type: 'png', fullPage: false, animations: 'disabled', scale: 'device' }); assert.deepEqual(pngDimensions(bytes), [3024, 1898]); assert.ok(bytes.length <= 8 * 1024 * 1024); save(join(output, file), bytes); captures.push({ file, sha256: hash(bytes), bytes: bytes.length, pixels: [3024, 1898], state, geometryEmulated: true })
    }
    const variants = await page.evaluate(() => window.collectionFilterThemes.variants); assert.equal(variants.length, 8)
    for (const theme of variants) {
      check(scope); await page.emulateMedia({ colorScheme: theme.mode === 'dark' ? 'light' : 'dark', reducedMotion: 'reduce' }); await page.evaluate(async theme => { document.documentElement.classList.toggle('dark', theme.mode !== 'dark'); window.collectionFilterThemes.apply(theme); await window.argumentProof.appearance(theme.mode) }, theme)
      if (prepared.noViewMetadata) {
        const run = button('Run Command')
        for (let repeat = 0; repeat < 2; repeat++) {
          await run.waitFor(); const before = await page.evaluate(() => window.argumentProof.snapshot()); await run.click(); await waitSubtitle('Startup ' + (before.launches + 1)); await waitForHostFunction(page, async count => { const state = await window.argumentProof.snapshot(); return state.outcomes.length === count + 1 && state.outcomes.at(-1).succeeded }, before.outcomes.length, plan.captureDeadline); await page.getByText('Command Complete', { exact: true }).waitFor(); await page.evaluate(() => window.argumentProof.closeOwner())
        }
        const measurement = await page.evaluate(measureMetadata); assert.equal(measurement.subtitle.text, 'Startup ' + ((themes.length + 1) * 2)); assert.equal(measurement.subtitle.font, measurement.subtitle.inheritedFont); assert.deepEqual(measurement.subtitle.foreground, measurement.subtitle.expectedForeground); assert.ok(measurement.subtitle.contrast >= 4.5); assert.equal(measurement.systemDark, theme.mode !== 'dark'); assert.equal(measurement.reducedMotion, true)
        await shot('command-metadata-no-view-' + theme.file + '.png', theme); themes.push({ theme, measurement, repeatedStartupMetadataBeforeReady: true }); continue
      }
      await open().waitFor(); if (theme.file === 'builtin-dark') { await waitSubtitle('Manifest Subtitle'); await shot('command-metadata-default.png', theme) }
      await open().click(); await field().waitFor(); await act('Clear Subtitle'); await waitSubtitle('Manifest Subtitle')
      const id = await field().getAttribute('id'); await field().fill('Edited 李'); await waitSubtitle('Typing: Edited 李'); await page.waitForFunction(() => !document.querySelector('input[aria-label="Draft"]').disabled)
      assert.equal(await field().evaluate(element => element === document.activeElement), true); assert.equal(await field().getAttribute('id'), id); assert.equal(await field().inputValue(), 'Edited 李')
      await act('Save Subtitle'); await waitSubtitle('Saved Subtitle — 李'); await act('No-Op Metadata'); assert.equal(await subtitle().textContent(), 'Saved Subtitle — 李')
      await act('Empty Subtitle'); await waitSubtitle(''); assert.equal(await subtitle().isHidden(), true); await act('Clear Subtitle'); await waitSubtitle('Manifest Subtitle')
      if (theme.file === 'builtin-dark') { await act('Literal Subtitle'); await waitSubtitle('Literal <img src=x> Subtitle'); assert.equal(await page.locator('img').count(), 0); await shot('command-metadata-literal.png', theme) }
      await act('Save Subtitle'); await waitSubtitle('Saved Subtitle — 李'); await field().focus(); await field().press('ArrowLeft'); const measurement = await page.evaluate(measureMetadata)
      observations.push({ phase: 'subtitle-and-focus-measurement', theme, measurement })
      assert.deepEqual(measurement.viewport, [1512, 949]); assert.equal(measurement.dpr, 2); assert.equal(measurement.systemDark, theme.mode !== 'dark'); assert.equal(measurement.reducedMotion, true); assert.equal(measurement.subtitle.role, 'status'); assert.equal(measurement.subtitle.font, measurement.subtitle.inheritedFont); assert.deepEqual(measurement.subtitle.foreground, measurement.subtitle.expectedForeground); assert.ok(measurement.subtitle.contrast >= 4.5); assert.ok(measurement.input.focused && measurement.input.focusVisible && measurement.input.outlineWidth >= 1 && measurement.input.focusContrast >= 3, JSON.stringify(measurement.input)); assert.equal(measurement.animations, 0)
      await shot('command-metadata-' + theme.file + '.png', theme)
      await act('Long Subtitle'); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 949, deviceScaleFactor: 2, mobile: false }); const narrow = await page.evaluate(measureMetadata); assert.ok(narrow.subtitle.text.startsWith('Long ')); assert.ok(narrow.subtitle.bounds.x >= 0 && narrow.subtitle.bounds.right <= 320.5 && narrow.subtitle.bounds.scrollWidth <= narrow.subtitle.bounds.clientWidth + 1); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }); themes.push({ theme, measurement, narrow })
      await act('Save Subtitle'); await waitSubtitle('Saved Subtitle — 李'); await button('Back to Search').click(); await open().waitFor(); await waitSubtitle('Saved Subtitle — 李')
      if (theme.file === 'builtin-dark') { await open().click(); await field().waitFor(); assert.equal(await field().inputValue(), 'Untouched Draft'); await waitSubtitle('Saved Subtitle — 李'); await button('Back to Search').click(); await open().waitFor(); observations.push('A fresh child and newly mounted management view retain command metadata without saving form drafts.') }
    }
    const host = await page.evaluate(() => window.argumentProof.snapshot()); assert.equal(host.launches, prepared.noViewMetadata ? 16 : 9); assert.equal(host.groups.length, prepared.noViewMetadata ? 16 : 9); assert.equal(host.nativeCalls, 0); assert.deepEqual(host.errors, []); assert.equal(captures.length, prepared.noViewMetadata ? 8 : 10); assert.deepEqual(errors, []); assert.deepEqual(requests, [])
    proof.manager = host; proof.captureChecksPassed = true; observations.push(prepared.noViewMetadata ? 'Two actual no-view runs per canonical palette in one mounted view, startup metadata before ready, owned support counters only; awaited real completion and child cleanup between runs, not a rapid-relaunch performance test; zero native effects.' : 'Eight canonical palettes, opposing system appearance, bounded long text, literal markup, null/empty/no-op values and focus/draft preservation; zero native effects.')
  } catch (error) {
    proof.failure = String(error); if (page && !page.isClosed()) proof.failureState = await page.locator('body').innerText().catch(() => null); throw error
  } finally {
    if (page && !page.isClosed()) try { await page.evaluate(async () => { await window.argumentProof.closeOwner(); window.metadataView.dispose() }); proof.managerClosed = true } catch (error) { proof.cleanupFailure = String(error); proof.captureChecksPassed = false }
    clearTimeout(timer); await cdp?.detach().catch(() => {}); await browser?.close().catch(() => {}); save(join(output, 'proof.json'), proof); stop()
  }
  check(scope); return proof
}
if (process.argv[1] === import.meta.filename) { const [operation, root] = process.argv.slice(2), scope = JSON.parse(readFileSync(join(root, 'scope.json'))); try { if (operation === 'prepare') await prepareMetadataPreview(root, scope); else if (operation === 'capture') await captureMetadataPreview(root, scope); else throw Error('Use prepare or capture') } finally { stop() } }
