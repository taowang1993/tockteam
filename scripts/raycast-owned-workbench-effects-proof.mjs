// First-party owned-document selection/Paste proof. Preparation never launches Electron.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { argumentMainBindings, prepareArgumentPreview } from './user-raycast-argument-proof.mjs'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'
import {
  LAUNCHER_OWNED_WORKBENCH_EFFECTS_FIXTURE,
  OWNED_WORKBENCH_EFFECTS_CASES,
  OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT,
  OWNED_WORKBENCH_EFFECTS_SELECTION_CASE,
  ownedWorkbenchEffectsFixtureFiles,
} from './raycast-owned-workbench-effects-scene.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const check = scope => {
  assert.ok(Date.now() + 5000 < scope.workEnd)
  for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path)
}

export function assertOwnedWorkbenchEffectsApproval(value) {
  assert.ok(value?.approved === true && typeof value.text === 'string' && value.text.trim()
    && typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value.date)
    && !Number.isNaN(Date.parse(value.date)), 'Fresh selection/Paste effect approval is required')
}

export function ownedWorkbenchEffectsScope(values) {
  const approval = { approved: values['workbench-effects-approved'], text: values['native-authorization-text'], date: values['native-authorization-date'] }
  assertOwnedWorkbenchEffectsApproval(approval)
  const inputs = {}
  for (const key of ['native', 'preparer']) {
    const path = values['workbench-' + key + '-path'], sha256 = values['workbench-' + key + '-sha256']
    assert.ok(typeof path === 'string' && isAbsolute(path) && /^[a-f0-9]{64}$/u.test(sha256 ?? ''), 'Expected reviewed workbench native inputs')
    inputs[key] = { path, sha256 }
  }
  return { workbenchEffectsApproval: approval, workbenchNativeInputs: inputs }
}

export function ownedWorkbenchEffectsMain(root, prepared) {
  const bindings = argumentMainBindings({ workbenchEffects: true })
  return `import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {app,BrowserWindow,ipcMain} from 'electron';
import {isOwnedWorkbenchEffectsPasteRequest,OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT} from './scripts/raycast-owned-workbench-effects-scene.mjs';
import {captureTrustedRaycastPriorApp,TrustedRaycastOrigin} from './src/trusted-raycast-native.ts';
import {pasteUserRaycastMacClipboard as productionPaste} from './src/user-raycast-paste.ts';
import {createUserRaycastClipboardPreparer} from './src/user-raycast-clipboard-preparer.ts';
import {UserRaycastInstall} from './src/user-raycast-install.ts';
import {UserRaycastManager} from './src/user-raycast-manager.ts';
import {registerUserRaycastIpcHandlers} from './src/user-raycast-ipc.ts';
import {USER_RAYCAST_IPC} from './src/user-raycast-contract.ts';
import {createLauncherIpcGuard,createLauncherUrlPolicy,applyLauncherSessionPolicy} from './src/launcher-security.ts';
${assertOwnedWorkbenchEffectsApproval.toString()}

async function run() {
  const root=${JSON.stringify(root)}, prepared=${JSON.stringify(prepared)};
  assertOwnedWorkbenchEffectsApproval(prepared.workbenchEffectsApproval);
  assert.ok(process.argv.includes('--use-mock-keychain'));
  assert.equal(process.env.HOME,prepared.home);
  assert.equal(app.getPath('userData'),join(root,'user-data'));
  assert.ok(Date.now()<prepared.deadline);
  for(const pin of prepared.effectInputPins) assert.equal(createHash('sha256').update(readFileSync(pin.path)).digest('hex'),pin.sha256);
  for(const file of prepared.files) assert.equal(createHash('sha256').update(readFileSync(join(prepared.scene,file.name))).digest('hex'),file.sha256);
  for(const file of prepared.commandPins) assert.equal(createHash('sha256').update(readFileSync(join(root,'command',file.name))).digest('hex'),file.sha256);
  const install=new UserRaycastInstall(join(root,'workbench-installed'));
  const candidate=install.prepare(join(root,'command'),'show');
  assert.equal(candidate.digest,prepared.commandDigest); install.approve(candidate.digest); install.enable();
  const proof={rootPid:process.pid,groups:[],sessions:[],outcomes:[],statusTexts:[],requests:[],selections:[],errors:[],unrelatedCalls:0,captures:0,retirements:0,cleanup:false};
  const write=()=>writeFileSync(join(root,'manager-proof.json'),JSON.stringify(proof,null,2),{mode:0o600});
  const deny=()=>{proof.unrelatedCalls++;write();throw Error('Unrelated effects are prohibited')};
  let quitting=false,manager,opening=false,step=-1;
  const command={mode:'view',launchType:'userInitiated'},trustedRaycastDenyEffectsProofEnabled=false;
  const trustedRaycastOrigin=new TrustedRaycastOrigin();
  const userRaycastSelections={forSession:()=>deny,targetForSession:deny};
  const trustedCandidateRoot=join(root,'production');
  const userRaycastClipboardPreparer=createUserRaycastClipboardPreparer({nodePath:prepared.nodePath,workerPath:join(trustedCandidateRoot,'user-raycast','clipboard-preparer.mjs')});
  const expectedTexts=new Set([...prepared.pasteCases.map(c=>c.successStatus),prepared.selectionCase.successStatus]);
  await app.whenReady();
  const window=new BrowserWindow({show:false,width:1512,height:949,title:'Workbench Selection and Paste Check',webPreferences:{preload:join(prepared.scene,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}});
  const workbench=new BrowserWindow({show:false,width:760,height:440,title:'Owned Test Document',webPreferences:{contextIsolation:true,sandbox:true,nodeIntegration:false}});
  const owner={role:'launcher',webContentsId:window.webContents.id},contents=workbench.webContents,documentUrl=prepared.receiverUrl;
  const launcherWindowRegistry={roleOf:actual=>actual===window?'launcher':undefined};
  const urlPolicy=createLauncherUrlPolicy({launcherHtmlPath:join(prepared.scene,'fixture.html')});
  const guard=createLauncherIpcGuard({launcherSession:window.webContents.session,resolveWindow:sender=>sender===window.webContents?window:null,roleOf:()=> 'launcher',urlPolicy});
  const priorDeps={ownAppNames:['Owned Workbench Check'],execFile:deny,readClipboard:deny,writeClipboard:deny,readClipboardFormats:deny,readClipboardBuffer:deny,writeClipboardBuffer:deny};
  const pasteUserRaycastMacClipboard=async(path,request,target,current,hide,preparer)=>{
    assert.equal(path,join(trustedCandidateRoot,'user-raycast','clipboard-native.node'));
    assert.ok(step>0 && isOwnedWorkbenchEffectsPasteRequest(candidate,request));
    assert.equal(request.content.text,prepared.pasteCases[step-1].text);
    const receipt={step,sessionId:proof.sessions.at(-1),succeeded:false};proof.requests.push(receipt);write();
    await productionPaste(path,request,target,current,hide,preparer);
    receipt.succeeded=true;receipt.launcherHidden=!window.isVisible();write();
  };
  const selectionFactory=${bindings.workbenchSelectionRead};
  const pasteFactory=${bindings.workbenchPasteClipboard};
  const fixedCurrent=()=>!quitting&&!contents.isDestroyed()&&workbench.webContents===contents&&contents.getURL()===documentUrl&&install.status().digest===prepared.commandDigest;
  manager=new UserRaycastManager({install,runtime:join(root,'runtime'),nodePath:prepared.nodePath,artifact:prepared.artifact,
    copyText:deny,writeClipboard:deny,clipboardRead:deny,openWebURL:deny,showInFinder:deny,openFile:deny,openApplication:deny,trashPaths:deny,chooseFiles:deny,
    selectionReadForSession:(actual,mode,type)=>{
      assert.deepEqual(actual,owner);assert.equal(mode,'view');assert.equal(type,'userInitiated');assert.ok(trustedRaycastOrigin.current?.insertText);
      const read=selectionFactory(actual,mode,type);
      return async(actual,request,current,signal)=>{
        assert.equal(step,0);assert.deepEqual(request,{kind:'text'});assert.ok(fixedCurrent());
        const value=await read(actual,request,()=>fixedCurrent()&&current(),signal);
        assert.equal(value,OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT);
        proof.selections.push({step,sessionId:proof.sessions.at(-1),matchesExpected:true});write();return value;
      };
    },
    pasteClipboardForSession:(actual,mode,type)=>{
      assert.deepEqual(actual,owner);assert.equal(mode,'view');assert.equal(type,'userInitiated');assert.ok(trustedRaycastOrigin.current?.insertText);
      const paste=pasteFactory(actual,mode,type);
      return(actual,request,current)=>paste(actual,request,()=>fixedCurrent()&&current());
    },
    onSession:(_owner,id)=>{proof.sessions.push(id);if(manager.childPid&&!proof.groups.includes(manager.childPid))proof.groups.push(manager.childPid);write()},
    onMessage:(actual,message)=>{
      assert.deepEqual(actual,owner);
      if(message.type==='outcome')proof.outcomes.push({sessionId:message.sessionId,eventId:message.eventId,revision:message.revision,succeeded:message.succeeded,messageEmpty:!message.message});
      if(message.type==='ready'||message.type==='patch'){
        const source=JSON.stringify(message.root);for(const text of expectedTexts)if(source.includes(text)&&!proof.statusTexts.some(v=>v.sessionId===message.sessionId&&v.text===text))proof.statusTexts.push({sessionId:message.sessionId,text});
      }
      assert.ok(proof.outcomes.length<=6&&proof.sessions.length<=6&&proof.requests.length<=5);
      write();if(!window.isDestroyed())window.webContents.send(USER_RAYCAST_IPC.view,message);
    },onError:(_owner,error)=>{proof.errors.push(String(error).slice(0,512));write()}});
  const unavailable=async()=>{throw Error('Not available in this isolated proof')};
  const close=async()=>{await manager.closeOwner(owner);trustedRaycastOrigin.clear()};
  const dispose=registerUserRaycastIpcHandlers({guard,ipcMain,getState:async()=>({...install.status(),launch:install.launchInfo()}),choose:unavailable,sourcePrepare:unavailable,sourceBuild:unavailable,approve:unavailable,mutate:unavailable,open:async(actual,request)=>{
    assert.deepEqual(actual,owner);assert.ok(!opening&&fixedCurrent()&&trustedRaycastOrigin.current?.insertText);opening=true;
    assert.equal(request.digest,prepared.commandDigest);
    try{await manager.start(owner,{arguments:{}},request.digest,'show')}finally{opening=false}
  },send:(actual,event)=>manager.send(actual,event),close});
  window.on('blur',()=>trustedRaycastOrigin.clear());window.on('hide',()=>trustedRaycastOrigin.clear());
  const receiverValue=()=>contents.executeJavaScript("document.getElementById('owned-target').value",false);
  ipcMain.handle('workbench-effects-proof',async(event,operation)=>{
    guard.assert(event);assert.ok(fixedCurrent());
    if(operation==='capture-next'){
      assert.ok(!opening&&manager.childPid===undefined&&step<5);step++;
      workbench.show();workbench.focus();
      const end=Date.now()+2000;while(!workbench.isFocused()){assert.ok(Date.now()<end,'Owned receiver did not gain focus');await new Promise(r=>setTimeout(r,10))}
      const text=step===0?'Before ['+OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT+'] After':'';
      await contents.executeJavaScript('(()=>{const e=document.getElementById("owned-target");e.value='+JSON.stringify(text)+';e.focus();'+(step===0?'e.setSelectionRange(8,8+'+OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT.length+');':'e.setSelectionRange(0,0);')+'})()',false);
      await trustedRaycastOrigin.capture(()=>captureTrustedRaycastPriorApp(priorDeps,workbench));
      assert.ok(trustedRaycastOrigin.current?.insertText&&trustedRaycastOrigin.current?.readSelectedText);
      proof.captures++;write();window.show();window.focus();return{step};
    }
    if(operation==='snapshot')return{...proof,receiverValue:await receiverValue(),receiverUrlMatches:contents.getURL()===documentUrl,launcherVisible:window.isVisible(),childPid:manager.childPid};
    if(operation==='show-result'){window.showInactive();return}
    if(operation==='retire'){await close();assert.equal(manager.childPid,undefined);proof.retirements++;write();return}
    if(operation==='finish'){await close();await userRaycastClipboardPreparer.close();proof.cleanup=true;write();setTimeout(()=>app.quit(),25);return}
    throw Error('Invalid workbench proof operation');
  });
  for(const actual of[window,workbench]){actual.webContents.setWindowOpenHandler(()=>({action:'deny'}));applyLauncherSessionPolicy(actual.webContents.session)}
  window.webContents.on('will-navigate',(event,target)=>{if(target!==urlPolicy.entryUrl)event.preventDefault()});
  contents.on('will-navigate',(event,target)=>{if(target!==documentUrl)event.preventDefault()});
  const timer=setTimeout(()=>app.quit(),Math.max(1,prepared.deadline-Date.now()));
  app.on('window-all-closed',()=>app.quit());app.on('before-quit',event=>{
    if(quitting)return;event.preventDefault();quitting=true;clearTimeout(timer);
    void close().then(()=>userRaycastClipboardPreparer.close()).then(()=>{proof.cleanup=true;write();dispose();app.exit(0)},error=>{proof.errors.push(String(error).slice(0,512));write();app.exit(1)});
  });
  await contents.loadURL(documentUrl);await window.loadURL(urlPolicy.entryUrl);window.showInactive();write();
}
void run().catch(error=>{console.error(error);app.exit(1)});`
}

export async function prepareOwnedWorkbenchEffectsPreview(root, scope) {
  check(scope)
  await prepareArgumentPreview(root, scope)
  const prepared = read(join(root, 'prepared.json')), command = join(root, 'command')
  for (const [name, bytes] of ownedWorkbenchEffectsFixtureFiles()) {
    if (name.includes('/')) mkdirSync(join(command, name.slice(0, name.lastIndexOf('/'))), { recursive: true, mode: 0o700 })
    writeFileSync(join(command, name), bytes, { mode: 0o600 })
  }
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  const candidate = new UserRaycastInstall(join(root, 'workbench-admission')).prepare(command, 'show')
  assert.equal(candidate.digest, LAUNCHER_OWNED_WORKBENCH_EFFECTS_FIXTURE.digest)
  const nativeRoot = join(root, 'production', 'user-raycast'); mkdirSync(nativeRoot, { recursive: true, mode: 0o700 })
  prepared.effectInputPins = []
  for (const [key, basename] of [['native', 'clipboard-native.node'], ['preparer', 'clipboard-preparer.mjs']]) {
    const pin = scope.workbenchNativeInputs?.[key]
    assert.ok(pin && /^[a-f0-9]{64}$/u.test(pin.sha256)); assert.equal(realpathSync(pin.path), pin.path)
    const bytes = readFileSync(pin.path); assert.equal(hash(bytes), pin.sha256)
    const destination = join(nativeRoot, basename); save(destination, bytes)
    prepared.effectInputPins.push({ path: destination, bytes: bytes.length, sha256: pin.sha256 })
  }
  prepared.commandDigest = candidate.digest
  prepared.commandPins = [...ownedWorkbenchEffectsFixtureFiles().keys()].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  copyFileSync(join(command, 'assets/owned-target.html'), join(prepared.scene, 'owned-target.html'))
  prepared.receiverUrl = pathToFileURL(join(prepared.scene, 'owned-target.html')).href
  prepared.pasteCases = OWNED_WORKBENCH_EFFECTS_CASES
  prepared.selectionCase = OWNED_WORKBENCH_EFFECTS_SELECTION_CASE
  prepared.workbenchEffectsApproval = scope.workbenchEffectsApproval ?? { approved: false }
  prepared.home = process.env.HOME
  prepared.mode = 'owned-workbench-selection-paste'
  prepared.projectionMethod = 'Actual owned BrowserWindow selection/insertion, unchanged selected Main factories, SDK/Manager and production clipboard/Paste adapters. Not full Desktop, installed, external AX/PSN, Finder, or human acceptance.'
  const preloader = await build({ stdin: { contents: `import{contextBridge,ipcRenderer}from'electron';import{createLauncherPreloadBridge}from'./src/launcher-preload-bridge.ts';contextBridge.exposeInMainWorld('fixtureBridge',createLauncherPreloadBridge({invoke:(channel,args)=>args===undefined?ipcRenderer.invoke(channel):ipcRenderer.invoke(channel,args),on:(channel,listener)=>ipcRenderer.on(channel,listener),removeListener:(channel,listener)=>ipcRenderer.removeListener(channel,listener)}));contextBridge.exposeInMainWorld('workbenchProof',{captureNext:()=>ipcRenderer.invoke('workbench-effects-proof','capture-next'),snapshot:()=>ipcRenderer.invoke('workbench-effects-proof','snapshot'),showResult:()=>ipcRenderer.invoke('workbench-effects-proof','show-result'),retire:()=>ipcRenderer.invoke('workbench-effects-proof','retire'),finish:()=>ipcRenderer.invoke('workbench-effects-proof','finish')});`, resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'preload.cjs'), preloader.outputFiles[0].contents, { mode: 0o600 })
  writeFileSync(join(prepared.scene, 'fixture.html'), readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Command Inputs — No Native Effects', 'Workbench Selection and Paste Check').replace('Isolated first-party command inputs. No passwords are saved and no clipboard, files, accounts, or applications are changed.', 'This approved check reads selected test text and pastes fixed messages into the temporary test document.'), { mode: 0o600 })
  prepared.files = [...prepared.files.map(({ name }) => name), 'owned-target.html'].map(name => ({ name, bytes: readFileSync(join(prepared.scene, name)).length, sha256: hash(readFileSync(join(prepared.scene, name))) }))
  const result = await build({ stdin: { contents: ownedWorkbenchEffectsMain(root, prepared), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), result.outputFiles[0].contents, { mode: 0o600 })
  prepared.entrySha256 = hash(result.outputFiles[0].contents)
  prepared.mainInputPins = Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => ({ path: resolve(repo, name), sha256: hash(readFileSync(resolve(repo, name))) }))
  prepared.mainInputPins.push({ path: join(repo, 'src/main.ts'), sha256: hash(readFileSync(join(repo, 'src/main.ts'))) })
  for (const path of [import.meta.filename, join(repo, 'scripts/user-raycast-argument-proof.mjs')]) prepared.mainInputPins.push({ path, sha256: hash(readFileSync(path)) })
  prepared.preloadInputPins = Object.keys(preloader.metafile.inputs).filter(name => name !== '<stdin>').map(name => ({ path: resolve(repo, name), sha256: hash(readFileSync(resolve(repo, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2) + '\n', { mode: 0o600 }); check(scope)
}

export async function captureOwnedWorkbenchEffectsPreview(root, scope) {
  assertOwnedWorkbenchEffectsApproval(scope.workbenchEffectsApproval)
  const prepared = read(join(root, 'prepared.json')), plan = read(join(root, 'capture-plan.json'))
  assert.deepEqual(prepared.workbenchEffectsApproval, scope.workbenchEffectsApproval)
  for (const pin of [...scope.sourceReadonlyPins, ...prepared.effectInputPins, ...prepared.mainInputPins, ...prepared.preloadInputPins]) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { mode: prepared.mode, scope: prepared.projectionMethod, themes: [{ mode: 'dark', skinId: null }], captures: [], steps: [], errors: [], requests: [], managerClosed: false, captureChecksPassed: false, originalClipboardSavedOrRestored: false, independentClipboardRead: false, publication: false }
  let browser, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href
    const page = browser.contexts().flatMap(c => c.pages()).find(p => p.url() === url); assert.ok(page); page.setDefaultTimeout(15000)
    page.on('pageerror', e => proof.errors.push(String(e))); page.on('requestfailed', r => proof.errors.push(r.failure()?.errorText))
    page.on('request', r => { if (!prepared.files.some(f => r.url() === pathToFileURL(join(prepared.scene, f.name)).href)) proof.requests.push(r.url()) })
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.evaluate(() => { const theme = window.collectionFilterThemes.variants.find(t => t.file === 'builtin-dark'); if (!theme) throw Error('Dark fixture theme is unavailable'); window.collectionFilterThemes.apply(theme) })
    const snapshot = () => page.evaluate(() => window.workbenchProof.snapshot())
    for (let index = 0; index < 6; index++) {
      check(scope); await page.evaluate(() => window.workbenchProof.captureNext())
      await page.locator('[data-user-raycast-action="open"]').click()
      const item = index === 0 ? OWNED_WORKBENCH_EFFECTS_SELECTION_CASE : OWNED_WORKBENCH_EFFECTS_CASES[index - 1]
      await page.locator('[data-item-id="' + item.id + '"]').click()
      await page.getByRole('button', { name: 'Actions', exact: true }).click()
      await page.getByRole('dialog', { name: 'Extension Actions', exact: true }).getByRole('option', { name: item.actionTitle, exact: true }).click()
      await waitForHostFunction(page, ({ index, status }) => window.workbenchProof.snapshot().then(s => s.outcomes.length === index + 1 && s.outcomes.at(-1).succeeded && s.statusTexts.some(v => v.sessionId === s.sessions.at(-1) && v.text === status)), { index, status: item.successStatus }, plan.captureDeadline)
      await waitForHostFunction(page, ({ index, text }) => window.workbenchProof.snapshot().then(s => index === 0 || s.receiverValue === text), { index, text: item.text }, plan.captureDeadline)
      const state = await snapshot(); assert.equal(state.receiverUrlMatches, true); assert.equal(state.unrelatedCalls, 0); assert.deepEqual(state.errors, [])
      assert.equal(state.outcomes.length, index + 1); assert.equal(state.outcomes.at(-1).sessionId, state.sessions.at(-1))
      assert.equal(state.outcomes.at(-1).succeeded, true)
      assert.ok(state.statusTexts.some(value => value.sessionId === state.sessions.at(-1) && value.text === item.successStatus))
      if (index > 0) { assert.equal(state.receiverValue, item.text); assert.equal(state.requests.at(-1).succeeded, true); assert.equal(state.requests.at(-1).launcherHidden, true) }
      else assert.equal(state.selections.at(-1).matchesExpected, true)
      proof.steps.push({ index, title: item.title, sessionId: state.sessions.at(-1), outcome: state.outcomes.at(-1), receiverMatches: true, native: index > 0 ? state.requests.at(-1) : state.selections.at(-1) })
      await page.evaluate(() => window.workbenchProof.showResult())
      if (index === 0 || index === 5) {
        await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
        await page.waitForFunction(() => innerWidth === 1512 && innerHeight === 949 && devicePixelRatio === 2)
        await page.evaluate(() => document.fonts.ready)
        const visible = await page.evaluate(() => ({ geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, text: document.body.innerText }))
        assert.deepEqual(visible.geometry, [1512, 949, 2]); assert.equal(visible.colorScheme, 'dark'); assert.equal(visible.skin, null); assert.equal(visible.bodySkin, null)
        const file = index === 0 ? 'owned-workbench-selection-dark.png' : 'owned-workbench-paste-dark.png'
        const bytes = await page.screenshot({ type: 'png', fullPage: false, animations: 'disabled', scale: 'device' }); assert.deepEqual(pngDimensions(bytes), [3024, 1898])
        save(join(output, file), bytes); proof.captures.push({ file, bytes: bytes.length, sha256: hash(bytes), visible, geometryEmulated: true })
      }
      await page.evaluate(() => window.workbenchProof.retire())
      await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    }
    const final = await snapshot(); assert.equal(new Set(final.sessions).size, 6); assert.equal(final.retirements, 6); assert.equal(final.requests.length, 5); assert.equal(final.selections.length, 1)
    proof.commandChildGroups = final.groups
    assert.deepEqual(proof.errors, []); assert.deepEqual(proof.requests, [])
    proof.managerClosed = true; proof.captureChecksPassed = true
    save(join(output, 'proof.json'), proof)
    await page.evaluate(() => window.workbenchProof.finish())
  } finally { clearTimeout(timer); await browser?.close().catch(() => {}) }
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) {
  const [operation, root] = process.argv.slice(2)
  try { assert.equal(operation, 'capture'); await captureOwnedWorkbenchEffectsPreview(root, read(join(root, 'scope.json'))) }
  catch (error) { console.error(error); process.exitCode = 1 }
  finally { stop() }
}
