// Fixed first-party external AX/PSN proof. Preparing it never launches an application.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { argumentMainBindings, prepareArgumentPreview } from './user-raycast-argument-proof.mjs'
import { searchDropdownThemeFixture } from './user-raycast-search-dropdown-proof.mjs'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'
import { snapshotUserRaycastSelectionTarget } from '../src/user-raycast-selected-text.ts'
import { readOwnedExternalReceiverPreparation } from './raycast-owned-external-receiver-runtime.mjs'
import {
  LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE,
  OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT,
  OWNED_EXTERNAL_EFFECTS_SELECTION_CASE,
  OWNED_EXTERNAL_EFFECTS_PASTE_CASE,
  ownedExternalEffectsFixtureFiles,
} from './raycast-owned-external-effects-scene.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }

export function assertOwnedExternalEffectsApproval(value) {
  assert.ok(value?.approved === true && value.kind === 'external-selection-paste' && typeof value.text === 'string' && value.text.trim()
    && typeof value.date === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value.date) && !Number.isNaN(Date.parse(value.date)), 'Fresh external selection/Paste approval is required')
}

// Serialized into the supervised, signed app's Main process. No renderer or SDK channel.
async function installedExternalAccess(pid, executable) {
  if (process.pid !== pid || process.execPath !== executable || process.type !== 'browser' || process.platform !== 'darwin'
    || process.env.TOCKTEAM_PACKAGED_SMOKE !== '1' || !process.argv.includes('--use-mock-keychain')
    || !process.argv.includes('--tockteam-launcher-packaged-smoke')) throw Error('Expected the installed test app')
  const { join } = process.getBuiltinModule('path')
  const { execFile } = process.getBuiltinModule('child_process')
  const require = process.getBuiltinModule('module').createRequire(executable)
  const root = join(process.resourcesPath, 'app.asar.unpacked', 'dist', 'user-raycast')
  const stdout = await new Promise((resolve, reject) => {
    const child = execFile(join(root, 'applications-helper'), ['--check-selection-access'],
      { shell: false, timeout: 8000, killSignal: 'SIGKILL', maxBuffer: 1024, encoding: 'utf8' },
      (error, result) => error ? reject(error) : resolve(result))
    child.stdin.end()
  })
  if (stdout !== 'true\n' && stdout !== 'false\n') throw Error('Invalid selection access result')
  const bridge = require(join(root, 'clipboard-native.node'))
  if (bridge.pasteAbiVersion !== 1) throw Error('Invalid Paste bridge')
  return { pid, selection: stdout === 'true\n', paste: bridge.hasPasteAccess() }
}

export function installedExternalAccessExpression(pid, executable) {
  assert.ok(Number.isSafeInteger(pid) && pid > 1 && isAbsolute(executable))
  return `(${installedExternalAccess.toString()})(${pid},${JSON.stringify(executable)})`
}

/** Only offer the attended check after both processes have reported effective access. */
export async function confirmInstalledExternalEffects({ pid, executable, evaluate, onCheck, confirm }) {
  const expression = installedExternalAccessExpression(pid, executable)
  const allowed = async () => {
    const { pid: actual, selection, paste } = await evaluate(expression)
    assert.equal(actual, pid)
    assert.equal(typeof selection, 'boolean')
    assert.equal(typeof paste, 'boolean')
    await onCheck({ pid, selection, paste })
    return selection && paste
  }
  if (!await allowed()) return 'Blocked'
  const choice = await confirm()
  assert.ok(['Run Check', 'Cancel', 'Expired'].includes(choice))
  if (choice === 'Run Check' && !await allowed()) return 'Blocked'
  return choice
}

export function ownedExternalEffectsScope(values) {
  const approval = { approved: values['external-effects-approved'], kind: 'external-selection-paste', text: values['native-authorization-text'], date: values['native-authorization-date'] }
  assertOwnedExternalEffectsApproval(approval)
  const inputs = {}
  for (const key of ['native', 'preparer', 'selection-helper', 'receiver']) {
    const path = values['external-' + key + '-path'], sha256 = values['external-' + key + '-sha256']
    assert.ok(typeof path === 'string' && isAbsolute(path) && /^[a-f0-9]{64}$/u.test(sha256 ?? ''), 'Expected reviewed external inputs')
    inputs[key] = { path, sha256 }
  }
  assert.ok(values['external-paste-only'] === undefined || typeof values['external-paste-only'] === 'boolean', 'Invalid external case selector')
  return { externalEffectsApproval: approval, externalEffectInputs: inputs, externalEffectCaseIndexes: values['external-paste-only'] === true ? [1] : [0, 1] }
}

/** A helper result is usable only while its original receiver child and private pipe remain live. */
export function assertOwnedExternalTarget(value, receiver, captured) {
  const target = snapshotUserRaycastSelectionTarget(value)
  assert.ok(receiver.alive === true && receiver.connected === true && target && target.pid === receiver.pid
    && target.bundleId === receiver.bundleId && target.path === receiver.path
    && (!captured || target.pid === captured.pid && target.startedAt === captured.startedAt && target.bundleId === captured.bundleId && target.path === captured.path), 'The original external receiver is unavailable')
  return target
}

export function ownedExternalSelectionDiagnostic(value) {
  if (typeof value === 'string' && value !== OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT) throw Error('External diagnostic text did not match')
  return { matchesExpected: value === OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT,
    ...(value && typeof value === 'object' && ['permission', 'target', 'no-selection', 'unavailable'].includes(value.unavailable) ? { unavailable: value.unavailable } : {}) }
}

export function ownedExternalAxQueryResult(value) {
  if (!value || typeof value !== 'object' || !('axDiagnostic' in value)) return { result: value }
  const invalid = () => { throw Error('Invalid owned AX diagnostic') }
  const fields = (object, keys) => {
    if (!object || typeof object !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(object))
      || Reflect.ownKeys(object).length !== keys.length) invalid()
    const result = {}
    for (const key of keys) {
      const property = Object.getOwnPropertyDescriptor(object, key)
      if (!property?.enumerable || !Object.hasOwn(property, 'value')) invalid()
      result[key] = property.value
    }
    return result
  }
  const outer = fields(value, ['unavailable', 'axDiagnostic']), diagnostic = fields(outer.axDiagnostic, ['stage', 'status'])
  if (outer.unavailable !== 'unavailable' || !['application', 'application-timeout', 'focused-element', 'focused-element-value',
    'focused-timeout', 'selected-text', 'selected-text-value', 'text-encoding'].includes(diagnostic.stage)
    || !Number.isSafeInteger(diagnostic.status) || diagnostic.status < -100000 || diagnostic.status > 0) invalid()
  return { result: { unavailable: 'unavailable' }, diagnostic }
}

export function ownedExternalEffectsMain(root, prepared) {
  const bindings = argumentMainBindings({ workbenchEffects: true })
  return `import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {app,BrowserWindow,ipcMain} from 'electron';
import {isOwnedExternalEffectsPasteRequest,OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT} from './scripts/raycast-owned-external-effects-scene.mjs';
import {startOwnedExternalReceiver} from './scripts/raycast-owned-external-receiver-runtime.mjs';
import {createUserRaycastApplicationHelper} from './src/user-raycast-application-helper.ts';
import {createUserRaycastSelectedTextReader,snapshotUserRaycastSelectionTarget} from './src/user-raycast-selected-text.ts';
import {TrustedRaycastOrigin} from './src/trusted-raycast-native.ts';
import {pasteUserRaycastMacClipboard as productionPaste} from './src/user-raycast-paste.ts';
import {userRaycastMacClipboardBridge} from './src/user-raycast-mac-clipboard.ts';
import {createUserRaycastClipboardPreparer} from './src/user-raycast-clipboard-preparer.ts';
import {UserRaycastInstall} from './src/user-raycast-install.ts';
import {UserRaycastManager} from './src/user-raycast-manager.ts';
import {registerUserRaycastIpcHandlers} from './src/user-raycast-ipc.ts';
import {USER_RAYCAST_IPC} from './src/user-raycast-contract.ts';
import {createLauncherIpcGuard,createLauncherUrlPolicy,applyLauncherSessionPolicy} from './src/launcher-security.ts';
${assertOwnedExternalEffectsApproval.toString()}
${assertOwnedExternalTarget.toString()}
${ownedExternalSelectionDiagnostic.toString()}
${ownedExternalAxQueryResult.toString()}
let emergencyStop=async()=>{};
async function run(){
  const root=${JSON.stringify(root)},prepared=${JSON.stringify(prepared)};
  assertOwnedExternalEffectsApproval(prepared.externalEffectsApproval);
  assert.ok(process.argv.includes('--use-mock-keychain'));assert.equal(process.env.HOME,prepared.home);
  assert.equal(app.getPath('userData'),join(root,'user-data'));assert.ok(Date.now()<prepared.deadline);
  for(const pin of [...prepared.effectInputPins,...prepared.externalInputPins])assert.equal(createHash('sha256').update(readFileSync(pin.path)).digest('hex'),pin.sha256);
  for(const file of prepared.files)assert.equal(createHash('sha256').update(readFileSync(join(prepared.scene,file.name))).digest('hex'),file.sha256);
  for(const file of prepared.commandPins)assert.equal(createHash('sha256').update(readFileSync(join(root,'command',file.name))).digest('hex'),file.sha256);
  const install=new UserRaycastInstall(join(root,'external-installed')),candidate=install.prepare(join(root,'command'),'show');
  assert.equal(candidate.digest,prepared.commandDigest);install.approve(candidate.digest);install.enable();
  const proof={rootPid:process.pid,groups:[],sessions:[],outcomes:[],statusTexts:[],requests:[],selections:[],targets:[],helperQueries:[],errors:[],unrelatedCalls:0,captures:0,retirements:0,cleanup:false,nativePermissionPreflightPassed:false};
  const write=()=>writeFileSync(join(root,'manager-proof.json'),JSON.stringify(proof,null,2),{mode:0o600});
  const deny=()=>{proof.unrelatedCalls++;write();throw Error('Unrelated effects are prohibited')};
  let quitting=false,manager,receiver,opening=false,step=(prepared.externalEffectCaseIndexes?.[0]??0)-1,captured;
  const command={mode:'view',launchType:'userInitiated'},trustedRaycastDenyEffectsProofEnabled=false;
  const trustedRaycastOrigin=new TrustedRaycastOrigin(),lifetime=new AbortController();
  const trustedCandidateRoot=join(root,'production');
  const helper=createUserRaycastApplicationHelper(join(trustedCandidateRoot,'user-raycast','applications-helper'));
  const userRaycastSelections=createUserRaycastSelectedTextReader({helperPath:join(trustedCandidateRoot,'user-raycast','applications-helper'),query:async()=>forbid(),captureSelection:async(excludeProcessId,signal)=>{
    assert.ok(receiver&&!quitting);receiver.inspect();assert.ok(trustedRaycastOrigin.current===undefined);
    assert.equal(excludeProcessId,process.pid);assert.ok(step===0||step===1);
    const lease=await helper.captureSelection(excludeProcessId,signal);
    const target=assertOwnedExternalTarget(lease.target,receiver.identity(),captured);captured??=target;
    proof.helperQueries.push({kind:'selection-target',step,targetMatches:true,retainedField:true});write();
    return {target,read:async(readSignal)=>{
      assert.equal(step,0);receiver.inspect();assert.ok(trustedRaycastOrigin.current===undefined);
      assertOwnedExternalTarget(target,receiver.identity(),captured);
      const observed=ownedExternalAxQueryResult(await lease.read(readSignal)),result=observed.result;
      assertOwnedExternalTarget(target,receiver.identity(),captured);
      proof.helperQueries.push({kind:'selected-text',step,retainedField:true,matchesExpected:result===OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT,
        ...(result&&typeof result==='object'&&typeof result.unavailable==='string'?{unavailable:result.unavailable}:{} ),
        ...(observed.diagnostic?{axDiagnostic:observed.diagnostic}:{})});write();return result;
    }};
  }});
  const userRaycastClipboardPreparer=createUserRaycastClipboardPreparer({nodePath:prepared.nodePath,workerPath:join(trustedCandidateRoot,'user-raycast','clipboard-preparer.mjs')});
  const expectedTexts=new Set([prepared.selectionCase.successStatus,prepared.pasteCase.successStatus]);
  await app.whenReady();
  const window=new BrowserWindow({show:false,width:1512,height:949,title:'External Selection and Paste Check',...(process.platform==='darwin'?{type:'panel'}:{}),webPreferences:{preload:join(prepared.scene,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}});
  const owner={role:'launcher',webContentsId:window.webContents.id};
  const launcherWindowRegistry={roleOf:actual=>actual===window?'launcher':undefined};
  const urlPolicy=createLauncherUrlPolicy({launcherHtmlPath:join(prepared.scene,'fixture.html')});
  const guard=createLauncherIpcGuard({launcherSession:window.webContents.session,resolveWindow:sender=>sender===window.webContents?window:null,roleOf:()=> 'launcher',urlPolicy});
  const fixedCurrent=()=>!quitting&&receiver&&receiver.identity().alive&&receiver.identity().connected&&!window.isDestroyed()&&!window.webContents.isDestroyed()&&window.webContents.getURL()===urlPolicy.entryUrl&&install.status().digest===prepared.commandDigest&&trustedRaycastOrigin.current===undefined;
  const pasteUserRaycastMacClipboard=async(path,request,target,current,hide,preparer)=>{
    assert.equal(path,join(trustedCandidateRoot,'user-raycast','clipboard-native.node'));assert.equal(step,1);
    assert.ok(isOwnedExternalEffectsPasteRequest(candidate,request));assert.equal(typeof target,'function');
    assertOwnedExternalTarget(captured,receiver.identity(),captured);
    const receipt={step,sessionId:proof.sessions.at(-1),externalNativeTarget:true,succeeded:false};proof.requests.push(receipt);write();
    await productionPaste(path,request,target,current,hide,preparer);
    receipt.succeeded=true;receipt.launcherHidden=!window.isVisible();write();
  };
  const selectionFactory=${bindings.workbenchSelectionRead};
  const pasteFactory=${bindings.workbenchPasteClipboard};
  manager=new UserRaycastManager({install,runtime:join(root,'runtime'),nodePath:prepared.nodePath,artifact:prepared.artifact,
    copyText:deny,writeClipboard:deny,clipboardRead:deny,openWebURL:deny,showInFinder:deny,openFile:deny,openApplication:deny,trashPaths:deny,chooseFiles:deny,
    selectionReadForSession:(actual,mode,type)=>{
      assert.deepEqual(actual,owner);assert.equal(mode,'view');assert.equal(type,'userInitiated');assert.equal(trustedRaycastOrigin.current,undefined);
      const read=selectionFactory(actual,mode,type);
      return async(actual,request,current,signal)=>{assert.equal(step,0);assert.deepEqual(request,{kind:'text'});assert.ok(fixedCurrent());
        const value=await read(actual,request,()=>fixedCurrent()&&current(),signal);assert.ok(value===OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT,'External selected test text did not match');
        proof.selections.push({step,sessionId:proof.sessions.at(-1),externalAxTarget:true,matchesExpected:true});write();return value;};
    },
    pasteClipboardForSession:(actual,mode,type)=>{assert.deepEqual(actual,owner);assert.equal(mode,'view');assert.equal(type,'userInitiated');assert.equal(trustedRaycastOrigin.current,undefined);
      const paste=pasteFactory(actual,mode,type);return(actual,request,current)=>paste(actual,request,()=>fixedCurrent()&&current());},
    onSession:(_owner,id)=>{proof.sessions.push(id);if(manager.childPid&&!proof.groups.includes(manager.childPid))proof.groups.push(manager.childPid);write()},
    onMessage:(actual,message)=>{assert.deepEqual(actual,owner);
      if(message.type==='outcome')proof.outcomes.push({sessionId:message.sessionId,eventId:message.eventId,revision:message.revision,succeeded:message.succeeded,messageEmpty:!message.message});
      if(message.type==='ready'||message.type==='patch'){const source=JSON.stringify(message.root);for(const text of expectedTexts)if(source.includes(text)&&!proof.statusTexts.some(v=>v.sessionId===message.sessionId&&v.text===text))proof.statusTexts.push({sessionId:message.sessionId,text})}
      assert.ok(proof.outcomes.length<=2&&proof.sessions.length<=2&&proof.requests.length<=1);write();if(!window.isDestroyed())window.webContents.send(USER_RAYCAST_IPC.view,message);
    },onError:(_owner,error)=>{proof.errors.push(String(error).slice(0,512));write()}});
  const close=async()=>{await manager.closeOwner(owner);trustedRaycastOrigin.clear();userRaycastSelections.clear()};
  emergencyStop=async()=>{lifetime.abort();const results=await Promise.allSettled([close(),userRaycastSelections.close(),helper.close(),userRaycastClipboardPreparer.close(),...(receiver?[receiver.stop(250)]:[])]);if(results.some(r=>r.status==='rejected'))throw Error('External proof cleanup could not be confirmed')};
  const unavailable=async()=>{throw Error('Not available in this isolated proof')};
  const dispose=registerUserRaycastIpcHandlers({guard,ipcMain,getState:async()=>({...install.status(),launch:install.launchInfo()}),choose:unavailable,sourcePrepare:unavailable,sourceBuild:unavailable,approve:unavailable,mutate:unavailable,
    open:async(actual,request)=>{assert.deepEqual(actual,owner);assert.ok(!opening&&fixedCurrent()&&captured);opening=true;assert.equal(request.digest,prepared.commandDigest);try{await manager.start(owner,{arguments:{}},request.digest,'show')}finally{opening=false}},
    send:(actual,event)=>manager.send(actual,event),close});
  ipcMain.handle('external-effects-proof',async(event,operation)=>{
    guard.assert(event);assert.ok(fixedCurrent());receiver.inspect();
    if(operation==='capture-next'){
      assert.ok(!opening&&manager.childPid===undefined&&step<1);step++;
      const armed=await receiver.command(step===0?'arm-selection':prepared.externalEffectCaseIndexes?.length===1?'arm-paste-only':'arm-paste');assert.ok(armed.visible&&armed.focused);
      await userRaycastSelections.capture();
      const selected=await userRaycastSelections.targetForSession('view','userInitiated')(()=>fixedCurrent(),lifetime.signal);
      const target=assertOwnedExternalTarget(selected.target,receiver.identity(),captured);proof.targets.push({step,...target});
      // This checks both native permissions without prompting, writing a clipboard item, activating, or posting events.
      const native=userRaycastMacClipboardBridge(join(trustedCandidateRoot,'user-raycast','clipboard-native.node'));
      assert.equal(native.pasteAbiVersion,1);const token=native.preparePasteTarget(JSON.stringify(target));try{proof.nativePermissionPreflightPassed=true}finally{native.discardPasteTarget(token)}
      if(step===0){
        assert.ok(fixedCurrent());assertOwnedExternalTarget(target,receiver.identity(),captured);
        const observed=ownedExternalAxQueryResult(await helper.query({kind:'selected-text',target},lifetime.signal)),value=observed.result;
        assert.ok(fixedCurrent());assertOwnedExternalTarget(target,receiver.identity(),captured);
        proof.preFocusSelection={...ownedExternalSelectionDiagnostic(value),...(observed.diagnostic?{axDiagnostic:observed.diagnostic}:{})};
      }
      proof.captures++;proof.receiver=receiver.evidence();write();window.show();window.focus();return{step};
    }
    if(operation==='snapshot'){const state=await receiver.command('snapshot');proof.receiver=receiver.evidence();write();return{...proof,receiverState:state,launcherVisible:window.isVisible(),launcherFocused:window.isFocused(),childPid:manager.childPid}}
    if(operation==='show-result'){window.showInactive();return}
    if(operation==='retire'){await close();assert.equal(manager.childPid,undefined);proof.retirements++;write();return}
    if(operation==='finish'){await close();await userRaycastSelections.close();await helper.close();await userRaycastClipboardPreparer.close();proof.receiver=await receiver.quit();proof.cleanup=true;write();setTimeout(()=>app.quit(),25);return}
    throw Error('Invalid external proof operation');
  });
  window.on('blur',()=>trustedRaycastOrigin.clear());window.on('hide',()=>trustedRaycastOrigin.clear());
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));applyLauncherSessionPolicy(window.webContents.session);
  window.webContents.on('will-navigate',(event,target)=>{if(target!==urlPolicy.entryUrl)event.preventDefault()});
  const timer=setTimeout(()=>app.quit(),Math.max(1,prepared.deadline-Date.now()));
  app.on('window-all-closed',()=>app.quit());
  app.on('before-quit',event=>{if(quitting)return;event.preventDefault();quitting=true;lifetime.abort();clearTimeout(timer);
    void (async()=>{await emergencyStop();
      proof.cleanup=true;proof.receiver=receiver?.evidence();write();dispose();app.exit(0)})().catch(error=>{proof.errors.push(String(error).slice(0,512));write();app.exit(1)});
  });
  receiver=await startOwnedExternalReceiver({prepared:prepared.receiverPreparation,approved:prepared.externalEffectsApproval.approved,onSpawn:child=>{proof.receiverPid=child.pid;write()},signal:lifetime.signal});
  proof.receiver=receiver.evidence();write();await window.loadURL(urlPolicy.entryUrl);window.showInactive();write();
}
void run().catch(async error=>{console.error(error);try{await emergencyStop()}catch(cleanup){console.error(cleanup)}app.exit(1)});`
}

export async function prepareOwnedExternalEffectsPreview(root, scope) {
  check(scope)
  const inputPins = Object.values(scope.externalEffectInputs ?? {})
  assert.equal(inputPins.length, 4, 'Expected four reviewed external inputs')
  for (const pin of inputPins) { assert.equal(realpathSync(pin.path), pin.path); assert.equal(hash(readFileSync(pin.path)), pin.sha256) }
  const receiverPin = scope.externalEffectInputs.receiver
  const receiver = readOwnedExternalReceiverPreparation(receiverPin.path, receiverPin.sha256)
  await prepareArgumentPreview(root, scope)
  const prepared = read(join(root, 'prepared.json')), command = join(root, 'command')
  for (const [name, bytes] of ownedExternalEffectsFixtureFiles()) writeFileSync(join(command, name), bytes, { mode: 0o600 })
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  const candidate = new UserRaycastInstall(join(root, 'external-admission')).prepare(command, 'show')
  assert.equal(candidate.digest, LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE.digest)
  const nativeRoot = join(root, 'production', 'user-raycast'); mkdirSync(nativeRoot, { recursive: true, mode: 0o700 })
  prepared.effectInputPins = []
  for (const [key, basename] of [['native', 'clipboard-native.node'], ['preparer', 'clipboard-preparer.mjs'], ['selection-helper', 'applications-helper']]) {
    const pin = scope.externalEffectInputs[key], bytes = readFileSync(pin.path); assert.equal(hash(bytes), pin.sha256)
    const destination = join(nativeRoot, basename); writeFileSync(destination, bytes, { flag: 'wx', mode: key === 'selection-helper' ? 0o700 : 0o600 })
    prepared.effectInputPins.push({ path: destination, bytes: bytes.length, sha256: pin.sha256 })
  }
  prepared.externalInputPins = inputPins.map(pin => ({ ...pin, bytes: readFileSync(pin.path).length }))
  prepared.receiverPreparation = receiver
  prepared.commandDigest = candidate.digest
  prepared.commandPins = [...ownedExternalEffectsFixtureFiles().keys()].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  prepared.selectionCase = OWNED_EXTERNAL_EFFECTS_SELECTION_CASE; prepared.pasteCase = OWNED_EXTERNAL_EFFECTS_PASTE_CASE
  prepared.externalEffectCaseIndexes = scope.externalEffectCaseIndexes ?? [0, 1]
  prepared.externalEffectsApproval = scope.externalEffectsApproval ?? { approved: false, kind: 'external-selection-paste' }
  prepared.home = process.env.HOME; prepared.mode = 'owned-external-selection-paste'
  prepared.projectionMethod = 'Separate owned application, exact selected Main factories, SDK/Manager, production AX helper and native captured-process/PSN Paste. Not full Desktop, installed, Finder or human acceptance.'
  const rendererSource = `import{createUserRaycastView}from'./src/user-raycast-renderer.ts';let view;const mount=()=>{view=createUserRaycastView(document,window.fixtureBridge,()=>{view.dispose();view.element.remove();mount()});document.querySelector('main').append(view.element)};mount();document.body.dataset.proofMode='owned-external-selection-paste';\n`
    + searchDropdownThemeFixture('External Selection and Paste Check')
    + `\nconst originalApply=window.collectionFilterThemes.apply;window.collectionFilterThemes.apply=theme=>{originalApply(theme);document.querySelector('h1').textContent='External Selection and Paste Check · '+theme.label};`
  const renderer = await build({ stdin: { contents: rendererSource, resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 })
  const preloader = await build({ stdin: { contents: `import{contextBridge,ipcRenderer}from'electron';import{createLauncherPreloadBridge}from'./src/launcher-preload-bridge.ts';contextBridge.exposeInMainWorld('fixtureBridge',createLauncherPreloadBridge({invoke:(channel,args)=>args===undefined?ipcRenderer.invoke(channel):ipcRenderer.invoke(channel,args),on:(channel,listener)=>ipcRenderer.on(channel,listener),removeListener:(channel,listener)=>ipcRenderer.removeListener(channel,listener)}));contextBridge.exposeInMainWorld('externalProof',{captureNext:()=>ipcRenderer.invoke('external-effects-proof','capture-next'),snapshot:()=>ipcRenderer.invoke('external-effects-proof','snapshot'),showResult:()=>ipcRenderer.invoke('external-effects-proof','show-result'),retire:()=>ipcRenderer.invoke('external-effects-proof','retire'),finish:()=>ipcRenderer.invoke('external-effects-proof','finish')});`, resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'cjs', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'preload.cjs'), preloader.outputFiles[0].contents, { mode: 0o600 })
  const html = readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Command Inputs — No Native Effects', 'External Selection and Paste Check').replace(/<p class="m-0 p-4 text-sm text-muted-foreground">[^<]*<\/p>/u, '<p class="m-0 p-4 text-sm text-muted-foreground">This approved check reads and pastes fixed test text in a separate temporary application.</p>')
  writeFileSync(join(prepared.scene, 'fixture.html'), html, { mode: 0o600 })
  prepared.files = prepared.files.map(({ name }) => ({ name, bytes: readFileSync(join(prepared.scene, name)).length, sha256: hash(readFileSync(join(prepared.scene, name))) }))
  const result = await build({ stdin: { contents: ownedExternalEffectsMain(root, prepared), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), result.outputFiles[0].contents, { mode: 0o600 }); prepared.entrySha256 = hash(result.outputFiles[0].contents)
  const pins = result => Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => ({ path: resolve(repo, name), sha256: hash(readFileSync(resolve(repo, name))) }))
  prepared.mainInputPins = [...pins(result), ...['src/main.ts', 'scripts/user-raycast-argument-proof.mjs', 'scripts/raycast-owned-external-effects-proof.mjs'].map(name => ({ path: join(repo, name), sha256: hash(readFileSync(join(repo, name))) }))]
  prepared.preloadInputPins = pins(preloader); prepared.inputPins = pins(renderer)
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2) + '\n', { mode: 0o600 }); check(scope)
}

export async function waitForOwnedExternalEffectsStep(page, index, status, timeoutMs = 15000) {
  assert.ok(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= 15000)
  const deadline = Date.now() + timeoutMs
  // Two steps and the final read use at most 59 of the receiver's 60 snapshots.
  // Playwright's waitForFunction treats a Promise as truthy before it resolves.
  for (let attempt = 0; attempt < 29; attempt++) {
    let state, timer
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw Error('External action did not complete before its deadline')
    try {
      state = await Promise.race([
        page.evaluate(() => window.externalProof.snapshot()),
        new Promise((_, reject) => { timer = setTimeout(() => reject(Error('External action did not complete before its deadline')), remaining) }),
      ])
    } finally { clearTimeout(timer) }
    if (Date.now() >= deadline) throw Error('External action did not complete before its deadline')
    assert.equal(state.unrelatedCalls, 0); assert.deepEqual(state.errors, [])
    assert.ok(state.outcomes.length <= index + 1, 'Unexpected external action outcome')
    if (state.outcomes.length === index + 1) {
      const outcome = state.outcomes.at(-1), sessionId = state.sessions.at(-1)
      assert.ok(state.sessions.length === index + 1 && outcome.sessionId === sessionId, 'External action session did not match')
      assert.equal(outcome.succeeded, true, 'External action did not succeed')
      if (state.receiverState.fieldMatches && state.statusTexts.some(v => v.sessionId === sessionId && v.text === status)) return state
    }
    if (attempt === 28 || Date.now() + 500 >= deadline) break
    await page.waitForTimeout(500)
  }
  throw Error('External action did not complete with its receiver readback')
}

export async function captureOwnedExternalEffectsPreview(root, scope) {
  assertOwnedExternalEffectsApproval(scope.externalEffectsApproval)
  const prepared = read(join(root, 'prepared.json')), plan = read(join(root, 'capture-plan.json'))
  assert.deepEqual(prepared.externalEffectsApproval, scope.externalEffectsApproval)
  assert.deepEqual(prepared.externalEffectCaseIndexes, scope.externalEffectCaseIndexes)
  assert.ok(JSON.stringify(prepared.externalEffectCaseIndexes) === '[0,1]' || JSON.stringify(prepared.externalEffectCaseIndexes) === '[1]', 'Invalid external case selector')
  for (const pin of [...scope.sourceReadonlyPins, ...prepared.effectInputPins, ...prepared.externalInputPins, ...prepared.mainInputPins, ...prepared.preloadInputPins, ...prepared.inputPins]) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  const endpoint = new URL(plan.owned.cdpEndpoint)
  assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { mode: prepared.mode, scope: prepared.projectionMethod, testedCaseIndexes: prepared.externalEffectCaseIndexes, themes: [{ mode: 'dark', skinId: null }], captures: [], steps: [], errors: [], requests: [], managerClosed: false, captureChecksPassed: false, originalClipboardSavedOrRestored: false, independentClipboardRead: false, publication: false }
  let browser, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href
    const page = browser.contexts().flatMap(c => c.pages()).find(p => p.url() === url); assert.ok(page); page.setDefaultTimeout(15000)
    page.on('pageerror', e => proof.errors.push(String(e))); page.on('requestfailed', r => proof.errors.push(r.failure()?.errorText))
    page.on('request', r => { if (!prepared.files.some(f => r.url() === pathToFileURL(join(prepared.scene, f.name)).href)) proof.requests.push(r.url()) })
    const cdp = await page.context().newCDPSession(page)
    await page.evaluate(() => { const theme = window.collectionFilterThemes.variants.find(t => t.file === 'builtin-dark'); if (!theme) throw Error('Dark fixture theme is unavailable'); window.collectionFilterThemes.apply(theme) })
    const snapshot = () => page.evaluate(() => window.externalProof.snapshot())
    for (const [ordinal, index] of prepared.externalEffectCaseIndexes.entries()) {
      const item = [OWNED_EXTERNAL_EFFECTS_SELECTION_CASE, OWNED_EXTERNAL_EFFECTS_PASTE_CASE][index]
      check(scope); await page.evaluate(() => window.externalProof.captureNext())
      await page.locator('[data-user-raycast-action="open"]').click()
      await page.locator('[data-item-id="' + item.id + '"]').click()
      await page.getByRole('button', { name: 'Actions', exact: true }).click()
      await page.getByRole('dialog', { name: 'Extension Actions', exact: true }).getByRole('option', { name: item.actionTitle, exact: true }).click()
      const state = await waitForOwnedExternalEffectsStep(page, ordinal, item.successStatus); assert.equal(state.unrelatedCalls, 0); assert.deepEqual(state.errors, [])
      assert.equal(state.outcomes.at(-1).succeeded, true); assert.equal(state.receiverState.fieldMatches, true); assert.equal(state.nativePermissionPreflightPassed, true)
      if (index === 0) { assert.equal(state.selections.at(-1).externalAxTarget, true); assert.equal(state.launcherFocused, true) }
      else { assert.equal(state.requests.at(-1).externalNativeTarget, true); assert.equal(state.requests.at(-1).launcherHidden, true) }
      proof.steps.push({ index, title: item.title, sessionId: state.sessions.at(-1), outcome: state.outcomes.at(-1), target: state.targets.at(-1), receiver: state.receiverState, native: index === 0 ? state.selections.at(-1) : state.requests.at(-1) })
      await page.evaluate(() => window.externalProof.showResult())
      await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
      await page.waitForFunction(() => innerWidth === 1512 && innerHeight === 949 && devicePixelRatio === 2)
      const row = page.locator('[data-item-id="' + item.id + '"]'); await row.scrollIntoViewIfNeeded()
      const bounds = await row.boundingBox(); assert.ok(bounds && bounds.y >= 0 && bounds.y + bounds.height <= 949)
      await page.evaluate(() => document.fonts.ready)
      const visible = await page.evaluate(() => ({ geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, mode: document.body.dataset.proofMode, heading: document.querySelector('h1')?.textContent, text: document.body.innerText }))
      assert.deepEqual(visible.geometry, [1512, 949, 2]); assert.equal(visible.colorScheme, 'dark'); assert.equal(visible.skin, null); assert.equal(visible.bodySkin, null)
      assert.equal(visible.mode, prepared.mode); assert.equal(visible.heading, 'External Selection and Paste Check · Built-In Dark')
      assert.ok(await page.getByText(item.successStatus, { exact: true }).isVisible())
      const file = index === 0 ? 'owned-external-selection-dark.png' : 'owned-external-paste-dark.png'
      const bytes = await page.screenshot({ type: 'png', fullPage: false, animations: 'disabled', scale: 'device' }); assert.deepEqual(pngDimensions(bytes), [3024, 1898])
      save(join(output, file), bytes); proof.captures.push({ file, bytes: bytes.length, sha256: hash(bytes), visible, rowBounds: bounds, geometryEmulated: true })
      await page.evaluate(() => window.externalProof.retire())
      await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    }
    const final = await snapshot(); assert.equal(new Set(final.sessions).size, prepared.externalEffectCaseIndexes.length); assert.equal(final.retirements, prepared.externalEffectCaseIndexes.length); assert.equal(final.requests.length, 1); assert.equal(final.selections.length, prepared.externalEffectCaseIndexes.includes(0) ? 1 : 0)
    proof.commandChildGroups = final.groups; assert.deepEqual(proof.errors, []); assert.deepEqual(proof.requests, [])
    await page.evaluate(() => window.externalProof.finish())
    const terminal = read(join(root, 'manager-proof.json')); assert.equal(terminal.cleanup, true); assert.deepEqual(terminal.receiver.exit, { code: 0, signal: null }); assert.equal(terminal.receiver.closed, true)
    proof.receiver = terminal.receiver; proof.managerClosed = true; proof.captureChecksPassed = true
    save(join(output, 'proof.json'), proof)
  } finally { clearTimeout(timer); await browser?.close().catch(() => {}) }
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) {
  const [operation, root] = process.argv.slice(2)
  try { assert.equal(operation, 'capture'); await captureOwnedExternalEffectsPreview(root, read(join(root, 'scope.json'))) }
  catch (error) { console.error(error); process.exitCode = 1 }
  finally { stop() }
}
