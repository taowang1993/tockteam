// First-party-only common-shortcut proof using the existing owned preview/capture seams.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareOpenActionPreview, commonShortcutActionCommand, openActionRenderer, openActionMain } from './user-raycast-open-action-proof.mjs'
import { buildTailwindCss } from './tailwind.mjs'
import { resolvePlaywrightBinding, validateState, pngDimensions } from './capture-tocktutor.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'
import { userRaycastCommonShortcuts } from '../src/user-raycast-common-shortcuts.ts'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (path, value) => writeFileSync(path, Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2)+'\n', { flag: 'wx', mode: 0o600 })
const check = scope => { assert.ok(Date.now()+5000 < scope.workEnd); assert.ok(scope.sourceReadonlyPins.some(pin=>pin.path===join(repo,'scripts/user-raycast-proof-waits.mjs')),'Freeze the Host proof wait helper'); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }
export async function prepareCommonShortcutsPreview(root, scope) {
  check(scope); await prepareOpenActionPreview(root, { ...scope, shortcutActions: true })
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), command = join(root, 'command')
  writeFileSync(join(command, 'package.json'), JSON.stringify({ name: 'common-shortcut-proof', title: 'Offline Common Shortcuts', commands: [{ name: 'show', mode: 'view' }] }), { mode: 0o600 })
  writeFileSync(join(command, 'show.js'), commonShortcutActionCommand(), { mode: 0o600 })
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  prepared.commandDigest = new UserRaycastInstall(join(root, 'common-metadata')).prepare(command, 'show').digest
  const renderer = await build({ stdin: { contents: openActionRenderer(false, 'shortcut')+"\ndocument.body.dataset.proofMode='isolated-common-shortcuts';", resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 })
  const css = await buildTailwindCss(repo, [{ base: join(repo, 'src'), pattern: 'launcher-user-raycast-fields.ts', negated: false }, { base: join(repo, 'src'), pattern: 'launcher.html', negated: false }])
  assert.ok(css.includes('.font-sans'))
  writeFileSync(join(prepared.scene, 'theme.css'), readFileSync(join(prepared.scene, 'theme.css'), 'utf8')+'\n'+css, { mode: 0o600 })
  const html = readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Keyboard Actions — No Native Effects', 'Common Shortcuts — No Native Effects')
    .replace('<body data-ds-dark-theme class="', '<body data-ds-dark-theme class="font-sans ')
    .replace(/<p class="m-0 p-4 text-sm text-muted-foreground">[^<]*<\/p>/, '<p class="m-0 p-4 text-sm text-muted-foreground">Isolated first-party common shortcuts. No clipboard, files, applications, or accounts are changed.</p>')
  assert.ok(html.includes('<body data-ds-dark-theme class="font-sans '))
  writeFileSync(join(prepared.scene, 'fixture.html'), html, { mode: 0o600 })
  prepared.mode = 'isolated-common-shortcuts'; prepared.commonShortcuts = true; prepared.fakeBrowser = false
  prepared.projectionMethod = 'Actual first-party public common-shortcut command, child, Manager and inert renderer; synthesized DOM keys for all 17 plus safe app-scoped keyboard samples; zero native effects; not full product Main or installed acceptance'
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  prepared.inputPins = Object.keys(renderer.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
  const main = await build({ stdin: { contents: openActionMain(root, prepared, prepared.deadline), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), main.outputFiles[0].contents, { mode: 0o600 })
  prepared.mainInputPins = Object.keys(main.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
  prepared.entrySha256 = hash(main.outputFiles[0].contents); prepared.commandPins = ['package.json', 'show.js'].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2)+'\n', { mode: 0o600 }); check(scope)
}
export async function captureCommonShortcutsPreview(root, scope) {
  check(scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), plan = JSON.parse(readFileSync(join(root, 'capture-plan.json')))
  assert.ok(prepared.commonShortcuts && plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid))
  const endpoint = new URL(plan.owned.cdpEndpoint); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now()<plan.captureDeadline && plan.captureDeadline<prepared.deadline && prepared.deadline<scope.workEnd)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const errors = [], requests = [], captures = [], observations = [], proof = { scope: prepared.projectionMethod, owned: plan.owned, playwright: binding.proof, errors, requests, captures, observations, captureChecksPassed: false, cleanupPending: true, publication: false }
  let browser, page, cdp, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 }); timer = setTimeout(() => { void browser.close().catch(()=>{}) }, Math.max(1,plan.captureDeadline-Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href; page = browser.contexts().flatMap(context => context.pages()).find(page => page.url()===url); assert.ok(page); page.setDefaultTimeout(8000)
    page.on('pageerror', error => errors.push(String(error))); page.on('console', message => { if(message.type()==='error') errors.push(message.text()) }); page.on('requestfailed', request => errors.push(request.failure()?.errorText)); page.on('request', request => { if(!prepared.files.some(file => request.url()===pathToFileURL(join(prepared.scene,file.name)).href)&&!request.url().startsWith('data:')) requests.push(request.url()) })
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true}); await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false}); await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'}); await page.reload({waitUntil:'load'})
    const button = name => page.getByRole('button',{name,exact:true}), search = () => page.getByRole('searchbox',{name:'Search Extension',exact:true}), snapshot = () => page.evaluate(()=>window.fixtureProof.snapshot())
    const value = async(title,expected) => page.waitForFunction(([title,expected]) => [...document.querySelectorAll('[data-item-id]')].some(row => row.querySelector('[data-slot="item-title"]')?.textContent===title&&row.textContent===title+expected)
      || [...document.querySelectorAll('[data-slot="form-description"]')].some(row => row.querySelector('span')?.textContent===title&&row.querySelector('p')?.textContent===expected),[title,expected])
    const sample = () => page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return{geometry:[innerWidth,innerHeight,devicePixelRatio],colorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,fontsReady:document.fonts.status==='loaded',fontFamily:getComputedStyle(document.body).fontFamily,mode:document.body.dataset.proofMode,route:location.pathname,text:document.body.innerText,node:typeof window.require}})
    const ready = async name => page.waitForFunction(name => [...document.querySelectorAll('button[aria-label]')].some(button => button.getAttribute('aria-label')===name&&!button.disabled),name)
    const record = async phase => observations.push({phase,state:await sample(),host:await snapshot()})
    const capture = async name => {const state=await sample();validateState(state,{route:new URL(url).pathname,mode:prepared.mode,text:['Common Shortcuts','No Native Effects']});assert.equal(state.node,'undefined');assert.ok(state.fontFamily.includes('sans'));const bytes=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64');assert.deepEqual(pngDimensions(bytes),[3024,1898]);assert.ok(bytes.length<=8*1024*1024);save(join(output,name),bytes);captures.push({file:name,sha256:hash(bytes),bytes:bytes.length,pixels:pngDimensions(bytes),state,geometryEmulated:true})}
    let count = 0, outcomes = 0
    const settled = async (succeeded=true) => {await waitForHostFunction(page,async({count,succeeded})=>{const messages=(await window.fixtureProof.snapshot()).messages.filter(message=>message.type==='outcome');return messages.length===count&&messages.at(-1)?.succeeded===succeeded},{count:++outcomes,succeeded},plan.captureDeadline)}
    await page.locator('[data-user-raycast-action="open"]').click(); await button('Run Copy').waitFor(); await search().fill('Keep This Text'); await value('Current Shortcut','Copy')
    for (const [name, shortcut] of Object.entries(userRaycastCommonShortcuts)) {
      await value('Current Shortcut',name); await ready('Run '+name); await search().focus()
      const prevented = await search().evaluate((input,shortcut)=>{const mods=shortcut.modifiers,key=shortcut.key,physical=/^[a-z]$/i.test(key)?'Key'+key.toUpperCase():key.startsWith('arrow')?'Arrow'+key.slice(5):'';const event=new KeyboardEvent('keydown',{key:nameForKey(key),code:physical,metaKey:mods.includes('cmd'),ctrlKey:mods.includes('ctrl'),altKey:mods.includes('opt')||mods.includes('alt'),shiftKey:mods.includes('shift'),bubbles:true,cancelable:true});function nameForKey(key){return key==='arrowUp'?'ArrowUp':key==='arrowDown'?'ArrowDown':key}input.dispatchEvent(event);return event.defaultPrevented},shortcut.macOS)
      assert.equal(prevented,true,name); await value('Callback Count',String(++count)); await value('Last Callback',name); await settled(); assert.equal(await search().inputValue(),'Keep This Text')
      if(name==='Copy') await capture('common-shortcut-search.png')
      await record('synthesized-current-'+name); await button('Next Shortcut').click(); await settled()
    }
    await value('Current Shortcut','Copy'); await ready('Run Copy'); await search().focus(); await search().press('Meta+Shift+c'); await value('Callback Count',String(++count)); await settled(); await record('app-scoped-copy-keyboard')
    await button('Show Form').click(); await button('Show List').waitFor(); await ready('Run Copy'); await settled(); const entry=page.getByRole('textbox',{name:'Entry',exact:true}); await entry.focus(); await entry.press('Meta+Shift+c'); await value('Callback Count',String(++count)); await settled(); assert.equal(await entry.inputValue(),'Untouched'); await capture('common-shortcut-form.png'); await record('focused-form-common-copy')
    const before = count; await button('Fail Callback').click(); await settled(false); await page.getByRole('alert').filter({hasText:'Common Shortcut Callback Failed'}).waitFor(); await value('Callback Count',String(before)); await capture('common-shortcut-error.png'); await record('owned-callback-error-no-success')
    await entry.focus(); await entry.press('Meta+Shift+c'); await value('Callback Count',String(++count)); await settled(); await page.getByRole('alert').filter({hasText:'Common Shortcut Callback Failed'}).waitFor({state:'hidden'}); await record('callback-recovered-without-native-effect')
    assert.equal((await snapshot()).calls,0); assert.deepEqual((await snapshot()).errors,[]); assert.deepEqual(errors,[]); assert.deepEqual(requests,[]); proof.captureChecksPassed=true; proof.nativeCalls=0; proof.synthesizedShortcuts=17; proof.appScopedKeyboardSamples=3; proof.callbacks=count
  } catch(error) {proof.failure=String(error);if(page)try{proof.failureVisibleText=await page.locator('body').innerText()}catch{}}
  finally {
    if(page)try{
      // The controller takes fresh native child rows, then stops the whole owned app before its unchanged deadline.
      if(scope.nativeObservationBeforeStop===true&&proof.captureChecksPassed)proof.nativeObservationPending=true
      else{await page.evaluate(async()=>{await window.fixtureProof.closeOwner();window.openActionProof.dispose()});proof.managerClosed=true}
    }catch(error){proof.cleanupFailure=String(error);proof.captureChecksPassed=false}
    clearTimeout(timer);await cdp?.detach().catch(error=>errors.push(String(error)));await browser?.close().catch(error=>errors.push(String(error)));check(scope);proof.captureChecksPassed=proof.captureChecksPassed&&errors.length===0&&requests.length===0;save(join(output,'proof.json'),proof)
  }
  console.log(JSON.stringify({output,captureChecksPassed:proof.captureChecksPassed,failure:proof.failure,cleanupPending:true}));if(!proof.captureChecksPassed)process.exitCode=1
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const[operation,root]=process.argv.slice(2),scope=JSON.parse(readFileSync(join(root,'scope.json')));assert.ok(['prepare','capture'].includes(operation))
  try{if(operation==='prepare')await prepareCommonShortcutsPreview(root,scope);else await captureCommonShortcutsPreview(root,scope)}finally{stop()}
}
