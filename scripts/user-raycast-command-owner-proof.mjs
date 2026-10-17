// Selected production Desktop ownership, IPC and inert UI; attach only to an owned guarded Electron endpoint.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareArgumentPreview, argumentMainBindings } from './user-raycast-argument-proof.mjs'
import { searchDropdownThemeFixture } from './user-raycast-search-dropdown-proof.mjs'
import { measureMetadata } from './user-raycast-command-metadata-proof.mjs'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (path, value) => writeFileSync(path, Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }
const pins = result => Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })

export function commandOwnerCommands() {
  // Keep every child observable by the owned native journal; these fixture delays are not latency measurements.
  const prefix = `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};`
  const intent = name => `{name:'${name}',type:api.LaunchType.${name === 'background' ? 'Background' : 'UserInitiated'},arguments:{query:'  Target 李  '},context:{source:'Owned',nested:[false,0,null]},fallbackText:'Fallback 文'}`
  const inputs = `if(props.arguments.query!=='  Target 李  '||props.fallbackText!=='Fallback 文'||JSON.stringify(props.launchContext)!==JSON.stringify({source:'Owned',nested:[false,0,null]})||!Object.isFrozen(props.launchContext.nested))throw Error('Target inputs changed');`
  return {
    'show.js': prefix + `exports.default=function Source(props){const[state,setState]=React.useState('Ready for a Sibling');return React.createElement(api.List,{actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Start Background',onAction:async()=>{await api.launchCommand(${intent('background')});setState('Background Started');await api.updateCommandMetadata({subtitle:'Background Started — Source Still Active'})}}),React.createElement(api.Action,{title:'Open Sibling View',onAction:async()=>{await api.launchCommand(${intent('target')});await api.updateCommandMetadata({subtitle:'RETIRED SOURCE RESUMED'})}}))},React.createElement(api.List.Item,{id:'source',title:'Source Command',subtitle:state}),React.createElement(api.List.Item,{id:'query',title:'Primary Query',subtitle:JSON.stringify(props.arguments.query)}))}`,
    'target.js': prefix + `const starting=api.updateCommandMetadata({subtitle:'Opened From Source — 李'});starting.catch(()=>{});exports.default=function Target(props){${inputs}if(props.launchType!=='userInitiated'||api.environment.commandName!=='target')throw Error('Wrong view identity');return React.createElement(api.Form,null,React.createElement(api.Form.TextField,{id:'draft',title:'Draft',defaultValue:'New Target Draft',info:'The source command has stopped. This draft belongs only to the target.',onChange:value=>api.updateCommandMetadata({subtitle:'Target Draft: '+value})}),React.createElement(api.Form.Description,{title:'Owned Handoff',text:'Approved sibling command, exact inputs and a new runtime. The saved primary command is unchanged.'}))}`,
    'background.js': prefix + `exports.default=async props=>{${inputs}if(props.launchType!=='background'||api.environment.commandName!=='background')throw Error('Wrong background identity');await new Promise(resolve=>setTimeout(resolve,8000));await api.updateCommandMetadata({subtitle:'Background Finished'})}`,
  }
}

export function commandOwnerMain(root, prepared) {
  const binding = argumentMainBindings({ commandOwner: true })
  return `import assert from 'node:assert/strict';import{readFileSync,writeFileSync}from'node:fs';import{createHash}from'node:crypto';import{join}from'node:path';import{app,BrowserWindow,ipcMain}from'electron';
import{UserRaycastInstall}from'./src/user-raycast-install.ts';import{UserRaycastManager as Engine}from'./src/user-raycast-manager.ts';import{UserRaycastCommandOwner}from'./src/user-raycast-command-owner.ts';import{registerUserRaycastIpcHandlers}from'./src/user-raycast-ipc.ts';import{USER_RAYCAST_IPC}from'./src/user-raycast-contract.ts';import{createLauncherIpcGuard,createLauncherUrlPolicy,applyLauncherSessionPolicy}from'./src/launcher-security.ts';
async function run(){const root=${JSON.stringify(root)},prepared=${JSON.stringify(prepared)};assert.ok(process.argv.includes('--use-mock-keychain'));assert.ok(Date.now()<prepared.deadline);for(const file of prepared.files)assert.equal(createHash('sha256').update(readFileSync(join(prepared.scene,file.name))).digest('hex'),file.sha256);
assert.equal(createHash('sha256').update(readFileSync(prepared.nodePath)).digest('hex'),prepared.nodeSha256);
const trustedCandidateRoot=join(root,'production'),runtimePaths=()=>({nodeBinary:prepared.nodePath}),userRaycastInstall=new UserRaycastInstall(join(root,'owner-installed')),selected=userRaycastInstall.prepare(join(root,'command'),'show');assert.equal(selected.digest,prepared.commandDigest);userRaycastInstall.approve(selected.digest);userRaycastInstall.enable();
const proof={rootPid:process.pid,groups:[],messages:[],completed:[],errors:[],occupancy:[],maxCommands:0,nativeCalls:0,cleanup:false},write=()=>writeFileSync(join(root,'manager-proof.json'),JSON.stringify(proof,null,2),{mode:0o600});let userRaycast,userRaycastRegistry,userRaycastSourceBusy=false,appearance='dark',quitting=false;const userRaycastApplications={forSession:()=>async()=>{throw Error('Application reads are prohibited in this proof')}};const destroyUserRaycastMenu=()=>{},trustedRaycastDenyEffectsProofEnabled=true,launcherThemeProjector={get:()=>({mode:appearance})},deny=()=>{proof.nativeCalls++;write();throw Error('Native effects prohibited')},clipboard={writeText:deny,readText:deny},shell={openExternal:deny,openPath:deny,trashItem:deny,showItemInFolder:deny};
class UserRaycastManager extends Engine{constructor(options){super({...options,onMessage:(actual,message)=>{if(message.type==='outcome'&&message.eventId==='run'){proof.completed.push({sessionId:message.sessionId,succeeded:message.succeeded});write()}options.onMessage(actual,message)}})}start(...args){const pending=super.start(...args);if(this.childPid&&!proof.groups.includes(this.childPid))proof.groups.push(this.childPid);proof.maxCommands=Math.max(proof.maxCommands,userRaycast.liveCommandCount);proof.occupancy.push({phase:'start',command:args[3],count:userRaycast.liveCommandCount,pid:this.childPid});write();return pending}}
const appendLog=(_channel,message)=>{proof.errors.push(message);write()};await app.whenReady();writeFileSync(join(app.getPath('userData'),'skins.json'),JSON.stringify({activeId:null,fallbackTheme:'dark'}),{flag:'wx',mode:0o600});
const window=new BrowserWindow({show:false,width:1512,height:949,webPreferences:{preload:join(prepared.scene,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}}),owner={role:'launcher',webContentsId:window.webContents.id},urlPolicy=createLauncherUrlPolicy({launcherHtmlPath:join(prepared.scene,'fixture.html')}),guard=createLauncherIpcGuard({launcherSession:window.webContents.session,resolveWindow:sender=>sender===window.webContents?window:null,roleOf:()=> 'launcher',urlPolicy});
const launcherWindowRegistry={roleOf:actual=>actual===window?'launcher':undefined},launcherController={show:async()=>{assert.ok(!window.isDestroyed());window.showInactive()}};
userRaycast=${binding.owner};const send=window.webContents.send.bind(window.webContents);window.webContents.send=(channel,...args)=>{if(channel===USER_RAYCAST_IPC.view){proof.messages.push(args[0]);write()}return send(channel,...args)};
const userRaycastState=${binding.state},open=${binding.open},mutate=${binding.mutate},close=${binding.close},unavailable=async()=>{throw Error('Not available in this isolated proof')};
const dispose=registerUserRaycastIpcHandlers({guard,ipcMain,getState:userRaycastState,choose:unavailable,sourcePrepare:unavailable,sourceBuild:unavailable,approve:unavailable,mutate,open,send:(actual,event)=>userRaycast.send(actual,event),close});
ipcMain.handle('argument-proof',async(event,operation)=>{guard.assert(event);if(operation==='snapshot')return{groups:proof.groups,completed:proof.completed,errors:proof.errors,nativeCalls:proof.nativeCalls,maxCommands:proof.maxCommands,count:userRaycast.liveCommandCount,messages:proof.messages.map(({type,command,subtitle,sessionId,launch})=>({type,command,subtitle,sessionId,target:launch?.command})),primary:userRaycastInstall.launchInfo().command};if(operation==='close-owner'){await userRaycast.close();proof.cleanup=true;write();return}if(operation==='light'||operation==='dark'){appearance=operation;return}throw Error('Invalid proof operation')});
window.webContents.setWindowOpenHandler(()=>({action:'deny'}));applyLauncherSessionPolicy(window.webContents.session);window.webContents.on('will-navigate',(event,target)=>{if(target!==urlPolicy.entryUrl)event.preventDefault()});const timer=setTimeout(()=>app.quit(),Math.max(1,prepared.deadline-Date.now()));app.on('window-all-closed',()=>app.quit());app.on('before-quit',event=>{if(quitting)return;event.preventDefault();quitting=true;clearTimeout(timer);void userRaycast.close().then(()=>{proof.cleanup=true;write();dispose();app.exit(0)},error=>{proof.errors.push(String(error));write();app.exit(1)})});await window.loadURL(urlPolicy.entryUrl);window.showInactive();write()};void run().catch(error=>{console.error(error);app.exit(1)});`
}

export async function prepareCommandOwnerPreview(root, scope) {
  check(scope); await prepareArgumentPreview(root, scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), command = join(root, 'command'), commands = commandOwnerCommands()
  writeFileSync(join(command, 'package.json'), JSON.stringify({ name: 'command-owner-proof', title: 'Offline Command Ownership', author: 'Fixture Author', commands: [
    { name: 'show', title: 'Primary Command', mode: 'view', arguments: [{ name: 'query', type: 'text', placeholder: 'Primary Query', required: true }, { name: 'secret', type: 'password', placeholder: 'Primary Password', required: true }] },
    ...['target', 'background'].map(name => ({ name, title: name === 'target' ? 'Target Command' : 'Background Command', mode: name === 'target' ? 'view' : 'no-view', arguments: [{ name: 'query', type: 'text', required: true }] })),
  ] }), { mode: 0o600 })
  for (const [name, source] of Object.entries(commands)) writeFileSync(join(command, name), source, { mode: 0o600 })
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  prepared.commandDigest = new UserRaycastInstall(join(root, 'owner-admission')).prepare(command, 'show').digest
  mkdirSync(join(root, 'production', 'trusted-raycast'), { recursive: true, mode: 0o700 }); cpSync(join(root, 'runtime'), join(root, 'production', 'user-raycast'), { recursive: true }); cpSync(prepared.artifact, join(root, 'production', 'trusted-raycast', 'artifact.tar'))
  const renderer = await build({ stdin: { contents: `import{createUserRaycastView}from'./src/user-raycast-renderer.ts';const view=createUserRaycastView(document,window.fixtureBridge,()=>{});document.querySelector('main').append(view.element);window.argumentView={dispose:()=>view.dispose()};document.body.dataset.proofMode='isolated-command-owner';\n` + searchDropdownThemeFixture('Command Ownership'), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 })
  writeFileSync(join(prepared.scene, 'fixture.html'), readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Command Inputs — No Native Effects', 'Command Ownership — No Native Effects').replace('Isolated first-party command inputs. No passwords are saved and no clipboard, files, accounts, or applications are changed.', 'First-party sibling commands in an isolated profile. No third-party code, native effects, accounts, or personal data.'), { mode: 0o600 })
  prepared.commandOwner = true; prepared.argumentInputs = false; prepared.mode = 'isolated-command-owner'; prepared.inputPins = pins(renderer); prepared.nodeSha256 = hash(readFileSync(prepared.nodePath))
  prepared.projectionMethod = 'Actual first-party SDK sibling launches through the unchanged selected production Main owner constructor, state/open/mutate/close, production preload/IPC/guard, real Manager/Node children and inert renderer; inactive fixture window controller and native-deny policy. Not full Desktop, root search, generic menu, inter-extension, third-party, native-effect, installed or human acceptance.'
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  const main = await build({ stdin: { contents: commandOwnerMain(root, prepared), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), main.outputFiles[0].contents, { mode: 0o600 }); prepared.mainInputPins = [...pins(main), { path: join(repo, 'src/main.ts'), sha256: hash(readFileSync(join(repo, 'src/main.ts'))) }]; prepared.entrySha256 = hash(main.outputFiles[0].contents)
  prepared.commandPins = ['package.json', ...Object.keys(commands)].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2) + '\n', { mode: 0o600 }); check(scope)
}

export async function waitForCommandOwnerBackground(page, completed) {
  // The installed Playwright predicate poller treats a Promise itself as truthy; await Host reads explicitly.
  await page.evaluate(async expected => {
    const deadline = Date.now() + 12000
    while (Date.now() < deadline) {
      const state = await window.argumentProof.snapshot()
      if (state.completed.length === expected && state.completed.at(-1)?.succeeded === true) return
      await new Promise(resolve => setTimeout(resolve, 40))
    }
    throw Error('Owned background completion timed out')
  }, completed)
}

export async function captureCommandOwnerPreview(root, scope) {
  check(scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), plan = JSON.parse(readFileSync(join(root, 'capture-plan.json'))), endpoint = new URL(plan.owned.cdpEndpoint)
  assert.ok(prepared.commandOwner && plan.owned.id && Number.isSafeInteger(plan.owned.rootPid)); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline && prepared.deadline < scope.workEnd); assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const pin of [...prepared.inputPins, ...prepared.preloadInputPins, ...prepared.mainInputPins]) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: prepared.projectionMethod, owned: plan.owned, playwright: binding.proof, captures: [], themes: [], errors: [], requests: [], captureChecksPassed: false, cleanupPending: true, publication: false }
  let browser, page, cdp, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 }); timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href; page = browser.contexts().flatMap(context => context.pages()).find(page => page.url() === url); assert.ok(page); page.setDefaultTimeout(15000)
    page.on('pageerror', error => proof.errors.push(String(error))); page.on('console', message => { if (message.type() === 'error') proof.errors.push(message.text()) }); page.on('requestfailed', request => proof.errors.push(request.failure()?.errorText)); page.on('request', request => { if (!prepared.files.some(file => request.url() === pathToFileURL(join(prepared.scene, file.name)).href) && !request.url().startsWith('data:')) proof.requests.push(request.url()) })
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }); await page.reload({ waitUntil: 'load' })
    const button = name => page.getByRole('button', { name, exact: true }), snapshot = () => page.evaluate(() => window.argumentProof.snapshot()), query = () => page.getByRole('textbox', { name: 'Primary Query', exact: true }), password = () => page.getByLabel('Primary Password', { exact: true })
    const shot = async (file, theme) => {
      await page.evaluate(() => document.fonts.ready); const state = await page.evaluate(() => ({ css: [innerWidth, innerHeight], dpr: devicePixelRatio, route: location.pathname, mode: document.body.dataset.proofMode, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, node: typeof window.require, text: document.body.innerText }))
      assert.deepEqual(state.css, [1512, 949]); assert.equal(state.dpr, 2); assert.equal(state.route, new URL(url).pathname); assert.equal(state.mode, prepared.mode); assert.equal(state.colorScheme, theme.mode); assert.equal(state.skin, theme.skinId); assert.equal(state.bodySkin, null); assert.equal(state.node, 'undefined'); assert.ok(state.text.includes('Command Ownership') && state.text.includes('No Native Effects'))
      const bytes = await page.screenshot({ type: 'png', fullPage: false, animations: 'disabled', scale: 'device' }); assert.deepEqual(pngDimensions(bytes), [3024, 1898]); assert.ok(bytes.length <= 8 * 1024 * 1024); save(join(output, file), bytes); proof.captures.push({ file, sha256: hash(bytes), bytes: bytes.length, pixels: [3024, 1898], state, geometryEmulated: true })
    }
    const variants = await page.evaluate(() => window.collectionFilterThemes.variants); assert.equal(variants.length, 8)
    for (const theme of variants) {
      check(scope); await page.emulateMedia({ colorScheme: theme.mode === 'dark' ? 'light' : 'dark', reducedMotion: 'reduce' }); await page.evaluate(async theme => { window.collectionFilterThemes.apply(theme); await window.argumentProof.appearance(theme.mode) }, theme)
      await query().fill('Primary Draft Only'); await password().fill('Not a Real Password'); await page.locator('[data-user-raycast-action="open"]').click(); await button('Start Background').waitFor()
      await button('Start Background').click(); await page.waitForFunction(() => document.querySelector('[data-item-id="source"]')?.textContent === 'Source CommandBackground Started'); assert.equal((await snapshot()).count, 2)
      const background = await snapshot(); assert.equal(background.primary, 'show'); assert.equal(background.count, 2); assert.equal(background.messages.filter(message => message.command === 'background' && message.subtitle === 'Background Finished').length, proof.themes.length)
      await shot('command-background-' + theme.file + '.png', theme)
      await button('Open Sibling View').click(); const draft = page.getByRole('textbox', { name: 'Draft', exact: true }); await draft.waitFor(); assert.equal(await page.getByRole('heading', { name: 'Target Command', exact: true }).count(), 1); assert.equal(await button('Start Background').count(), 0); assert.equal(await password().inputValue(), ''); assert.equal(await query().inputValue(), 'Primary Draft Only')
      const id = await draft.getAttribute('id'); await draft.fill('Target Only 李'); await page.getByText('Target Draft: Target Only 李', { exact: true }).waitFor(); await page.waitForFunction(() => !document.querySelector('input[aria-label="Draft"]').disabled); await draft.focus(); await draft.press('ArrowLeft')
      const measurement = await page.evaluate(measureMetadata); assert.equal(await draft.getAttribute('id'), id); assert.equal(measurement.subtitle.font, measurement.subtitle.inheritedFont); assert.deepEqual(measurement.subtitle.foreground, measurement.subtitle.expectedForeground); assert.ok(measurement.subtitle.contrast >= 4.5); assert.equal(measurement.systemDark, theme.mode !== 'dark'); assert.equal(measurement.reducedMotion, true); assert.ok(measurement.input.focused && measurement.input.focusVisible && measurement.input.outlineWidth >= 1 && measurement.input.focusContrast >= 3); assert.equal(measurement.animations, 0)
      await shot('command-handoff-' + theme.file + '.png', theme)
      if (theme.file === 'builtin-dark') {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 320, height: 949, deviceScaleFactor: 2, mobile: false })
        const narrow = await page.evaluate(measureMetadata); assert.ok(narrow.subtitle.bounds.x >= 0 && narrow.subtitle.bounds.right <= 321 && narrow.subtitle.bounds.scrollWidth <= narrow.subtitle.bounds.clientWidth + 1); assert.ok(narrow.input.bounds.x >= 0 && narrow.input.bounds.right <= 321)
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }); measurement.narrow = narrow
      }
      // The cleared required password must be visibly editable without losing the target screen.
      await button('Open Primary Command').click(); await password().focus(); assert.equal(await password().getAttribute('aria-invalid'), 'true'); assert.equal(await password().isEnabled(), true); assert.equal(await draft.inputValue(), 'Target Only 李')
      await waitForCommandOwnerBackground(page, proof.themes.length + 1)
      const host = await snapshot(); assert.equal(host.maxCommands, 2); assert.equal(host.primary, 'show'); assert.equal(host.messages.some(message => message.subtitle === 'RETIRED SOURCE RESUMED'), false); assert.deepEqual(host.errors, []); assert.equal(host.nativeCalls, 0)
      proof.themes.push({ theme, background, measurement, host, requiredPrimaryEditorVisible: true }); await button('Disable').click(); await button('Enable').waitFor(); assert.equal((await snapshot()).count, 0); await button('Enable').click(); await query().waitFor()
    }
    proof.manager = await snapshot(); assert.equal(proof.manager.groups.length, 24); assert.deepEqual(proof.errors, []); assert.deepEqual(proof.requests, []); proof.captureChecksPassed = true
  } catch (error) { proof.failure = String(error); if (page && !page.isClosed()) proof.failureState = await page.locator('body').innerText().catch(() => null); throw error }
  finally {
    if (page && !page.isClosed()) try { await page.evaluate(async () => { await window.argumentProof.closeOwner(); window.argumentView.dispose() }); proof.managerClosed = true } catch (error) { proof.cleanupFailure = String(error); proof.captureChecksPassed = false }
    clearTimeout(timer); await cdp?.detach().catch(() => {}); await browser?.close().catch(() => {}); save(join(output, 'proof.json'), proof)
  }
  check(scope); return proof
}
if (process.argv[1] === import.meta.filename) { const [operation, root] = process.argv.slice(2), scope = JSON.parse(readFileSync(join(root, 'scope.json'))); try { if (operation === 'prepare') await prepareCommandOwnerPreview(root, scope); else if (operation === 'capture') await captureCommandOwnerPreview(root, scope); else throw Error('Use prepare or capture') } finally { stop() } }
