// First-party child/Manager/inert-renderer proof. Native responses are simulated.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { buildUserRaycast } from './user-raycast-build.mjs'
import { prepareDetailLinkPreview } from './user-raycast-detail-link-proof.mjs'
import { resolvePlaywrightBinding, validateState, pngDimensions } from './capture-tocktutor.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (root, name, value) => writeFileSync(join(root, name), typeof value === 'string' || value instanceof Uint8Array ? value : JSON.stringify(value, null, 2), { mode: 0o600, flag: 'wx' })
export { save as writeProofFile }
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); assert.ok(scope.sourceReadonlyPins.some(pin => pin.path === join(repo, 'scripts/user-raycast-proof-waits.mjs')), 'Freeze the Host proof wait helper'); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }

export function openActionCommand(grouped = false) {
  const openGroups = grouped ? "React.createElement(ActionPanel.Submenu,{title:'More'},React.createElement(ActionPanelSubmenu,{title:'Older'}," : '', closeGroups = grouped ? '))' : ''
  return `const React=require('react');const {Detail,Action,ActionPanel,OpenAction,OpenInBrowserAction${grouped ? ',ActionPanelSubmenu' : ''}}=require('@raycast/api');${grouped ? "\nif(ActionPanelSubmenu!==ActionPanel.Submenu)throw Error('Missing public submenu alias');" : ''}
global.fetch=()=>{throw Error('Network prohibited')};
exports.default=()=>{const [state,setState]=React.useState({count:0,last:'Not Called'});const callback=(name,original)=>target=>{if(target!==original)throw Error('Original callback target changed');setState(old=>({count:old.count+1,last:name}))};return React.createElement(Detail,{markdown:'# Website Actions\\n\\nAn isolated first-party command. Browser responses are simulated.',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(state.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:state.last})),actions:React.createElement(ActionPanel,null,${openGroups}
React.createElement(Action.Open,{title:'Open Website',target:'HTTP://EXAMPLE.INVALID/open#original',onOpen:callback('Open','HTTP://EXAMPLE.INVALID/open#original')}),
React.createElement(OpenAction,{title:'Legacy Open',target:'HTTP://EXAMPLE.INVALID/legacy#original',onOpen:callback('Legacy Open','HTTP://EXAMPLE.INVALID/legacy#original')}),
React.createElement(Action.OpenInBrowser,{title:'Browser Action',url:'HTTP://EXAMPLE.INVALID/browser#original',onOpen:callback('Browser','HTTP://EXAMPLE.INVALID/browser#original')}),
React.createElement(OpenInBrowserAction,{title:'Legacy Browser',url:'HTTP://EXAMPLE.INVALID/old-browser#original',onOpen:callback('Legacy Browser','HTTP://EXAMPLE.INVALID/old-browser#original')}),
React.createElement(Action.OpenInBrowser,{title:'Callback Error',url:'https://example.invalid/callback-error',onOpen:async()=>{throw Error('Fixture callback rejected')}})${closeGroups})})};`
}

export function shortcutActionCommand() {
  return `const React=require('react');const {Detail,Action,ActionPanel,ActionPanelItem,useNavigation}=require('@raycast/api');
global.fetch=()=>{throw Error('Network prohibited')};
let state={count:0,last:'Not Called'},rootMounts=0;const listeners=new Set();const useState=()=>React.useSyncExternalStore(listener=>{listeners.add(listener);return()=>listeners.delete(listener)},()=>state);
const metadata=(current,mount)=>React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(current.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:current.last}),React.createElement(Detail.Metadata.Label,{title:'Root Mount',text:String(mount)}));
const callback=name=>async(...args)=>{if(args.length!==0)throw Error('Keyboard callback arguments changed');await new Promise(resolve=>setTimeout(resolve,20));state={count:state.count+1,last:name};for(const listener of listeners)listener();if(name==='Error')throw Error('Keyboard Callback Failed')};
function Target({rootMount}){const current=useState(),navigation=useNavigation();return React.createElement(Detail,{markdown:'# Shortcut Child\\n\\nNo native effect is requested.',metadata:metadata(current,rootMount),actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Return to Root',shortcut:{modifiers:['cmd'],key:'return'},onAction:navigation.pop}))})}
exports.default=()=>{const current=useState(),[mount]=React.useState(()=>++rootMounts);return React.createElement(Detail,{markdown:'# Keyboard Actions\\n\\nAn isolated first-party command. No native effects are used.',metadata:metadata(current,mount),actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Run Current',shortcut:{modifiers:['cmd'],key:'k'},onAction:callback('Current')}),React.createElement(ActionPanelItem,{title:'Run Legacy',shortcut:{modifiers:['opt'],key:'l'},onAction:callback('Legacy')}),React.createElement(Action.Push,{title:'Push Child',shortcut:{modifiers:['ctrl'],key:'p'},target:React.createElement(Target,{rootMount:mount}),onPop:callback('Returned')}),React.createElement(Action,{title:'Callback Error',shortcut:{modifiers:['cmd'],key:'e'},onAction:callback('Error')}))})};`
}

export function commonShortcutActionCommand() {
  return `Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
const React=require('react');const{List,Form,Action,ActionPanel,Keyboard}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};let mounts=0;
const names=Object.keys(Keyboard.Shortcut.Common);if(names.length!==17)throw Error('Missing common shortcuts');
exports.default=function CommonShortcuts(){const[index,setIndex]=React.useState(0),[count,setCount]=React.useState(0),[last,setLast]=React.useState('Not Called'),[form,setForm]=React.useState(false),[mount]=React.useState(()=>++mounts),name=names[index];
const actions=React.createElement(ActionPanel,null,React.createElement(Action,{title:'Run '+name,shortcut:Keyboard.Shortcut.Common[name],onAction:async(...args)=>{if(args.length)throw Error('Unexpected callback arguments');await new Promise(resolve=>setTimeout(resolve,20));setCount(old=>old+1);setLast(name)}}),React.createElement(Action,{title:'Next Shortcut',onAction:()=>setIndex(old=>(old+1)%names.length)}),React.createElement(Action,{title:form?'Show List':'Show Form',onAction:()=>setForm(old=>!old)}),React.createElement(Action,{title:'Fail Callback',onAction:()=>{throw Error('Common Shortcut Callback Failed')}}));
const values={'Current Shortcut':name,'Callback Count':String(count),'Last Callback':last,'Root Mount':String(mount)};
return form?React.createElement(Form,{actions},React.createElement(Form.TextField,{id:'entry',title:'Entry',defaultValue:'Untouched'}),...Object.entries(values).map(([title,text])=>React.createElement(Form.Description,{key:title,title,text}))):React.createElement(List,{filtering:false,searchBarPlaceholder:'Keep Focus Here',actions},...Object.entries(values).map(([title,subtitle])=>React.createElement(List.Item,{key:title,id:title,title,subtitle})))};`
}

export function styleActionCommand() {
  const source = shortcutActionCommand(), target = "title:'Callback Error',shortcut:"
  assert.equal(source.split(target).length, 2)
  return source.replace(target, "title:'Callback Error',style:Action.Style.Destructive,shortcut:")
}

export function finderActionCommand() {
  return `const React=require('react');const {Detail,Action,ActionPanel,ShowInFinderAction,showInFinder}=require('@raycast/api');
global.fetch=()=>{throw Error('Network prohibited')};let rootMounts=0;
const current=new URL('file:///tmp/tockteam-fake-finder-current.txt'),legacy=Buffer.from('/tmp/tockteam-fake-finder-legacy.txt'),direct='/tmp/tockteam-fake-finder-api.txt';
const text=path=>path instanceof URL?path.href:Buffer.isBuffer(path)?path.toString('utf8'):path;
exports.default=()=>{const[state,setState]=React.useState({count:0,last:'Not Called'}),[mount]=React.useState(()=>++rootMounts);const callback=(name,original)=>async path=>{if(text(path)!==text(original))throw Error('Finder callback target changed');setState(old=>({count:old.count+1,last:name}))};return React.createElement(Detail,{markdown:'# Finder Actions\\n\\nAn isolated first-party command. Finder responses are simulated; Finder is never opened.',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(state.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:state.last}),React.createElement(Detail.Metadata.Label,{title:'Root Mount',text:String(mount)})),actions:React.createElement(ActionPanel,null,React.createElement(Action.ShowInFinder,{path:current,shortcut:{modifiers:['cmd'],key:'f'},onShow:callback('Current',current)}),React.createElement(ShowInFinderAction,{title:'Legacy Finder',path:legacy,onShow:callback('Legacy',legacy)}),React.createElement(Action,{title:'Finder API',onAction:async()=>{await showInFinder(direct);await callback('API',direct)(direct)}}),React.createElement(Action.ShowInFinder,{title:'Callback Error',path:'/tmp/tockteam-fake-finder-error.txt',shortcut:{modifiers:['cmd'],key:'e'},onShow:async()=>{throw Error('Finder Callback Failed')}}))})};`
}

export function localOpenActionCommand() {
  return `const React=require('react');const {Detail,Action,ActionPanel,OpenAction,open}=require('@raycast/api');
global.fetch=()=>{throw Error('Network prohibited')};let rootMounts=0;
const current='file:///tmp/tockteam-fake-local-open-current%20file.txt',legacy='/tmp/tockteam-fake-local-open-legacy-folder',direct='/tmp/tockteam-fake-local-open-api-folder';
exports.default=()=>{const[state,setState]=React.useState({count:0,last:'Not Called'}),[mount]=React.useState(()=>++rootMounts);const callback=(name,original)=>async target=>{if(target!==original)throw Error('File callback target changed');await Promise.resolve();setState(old=>({count:old.count+1,last:name}))};return React.createElement(Detail,{markdown:'# Local File Actions\\n\\nAn isolated first-party command. File-opening responses are simulated; files and applications are never opened.',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(state.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:state.last}),React.createElement(Detail.Metadata.Label,{title:'Root Mount',text:String(mount)})),actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open Local File',target:current,shortcut:{modifiers:['cmd'],key:'o'},onOpen:callback('Current',current)}),React.createElement(OpenAction,{title:'Legacy Local Open',target:legacy,onOpen:callback('Legacy',legacy)}),React.createElement(Action,{title:'Open API',onAction:async()=>{await open(direct);await callback('API',direct)(direct)}}),React.createElement(Action.Open,{title:'Callback Error',target:'/tmp/tockteam-fake-local-open-error.txt',shortcut:{modifiers:['cmd'],key:'e'},onOpen:async()=>{await Promise.resolve();throw Error('File Callback Failed')}}))})};`
}

export function applicationOpenActionCommand() {
  return `const React=require('react');const {Detail,Action,ActionPanel,OpenAction,open}=require('@raycast/api');
global.fetch=()=>{throw Error('Network prohibited')};let rootMounts=0;
const current='file:///tmp/tockteam-fake-application-open-current%20file.txt',currentApp={name:'TockTeam Fake',path:'/Applications/TockTeam Fake.app'},legacy='HTTP://EXAMPLE.INVALID/application-open#original',legacyApp='com.example.TockTeamFake',direct='./tockteam-fake-application-open-api.txt',directApp='TockTeam Fake';
exports.default=()=>{const[state,setState]=React.useState({count:0,last:'Not Called'}),[mount]=React.useState(()=>++rootMounts);const callback=(name,original)=>async target=>{if(target!==original)throw Error('Application callback target changed');await Promise.resolve();setState(old=>({count:old.count+1,last:name}))};return React.createElement(Detail,{markdown:'# Application Open Actions\\n\\nAn isolated first-party command. Chosen-application responses are simulated; files and applications are never opened.',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(state.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:state.last}),React.createElement(Detail.Metadata.Label,{title:'Root Mount',text:String(mount)})),actions:React.createElement(ActionPanel,null,React.createElement(Action.Open,{title:'Open With Chosen App',target:current,application:currentApp,shortcut:{modifiers:['cmd'],key:'o'},onOpen:callback('Current',current)}),React.createElement(OpenAction,{title:'Legacy Application Open',target:legacy,application:legacyApp,onOpen:callback('Legacy',legacy)}),React.createElement(Action,{title:'Application Open API',onAction:async()=>{await open(direct,directApp);await callback('API',direct)(direct)}}),React.createElement(Action.Open,{title:'Callback Error',target:'https://example.invalid/application-open-error',application:'/Applications/TockTeam Fake.app',shortcut:{modifiers:['cmd'],key:'e'},onOpen:async()=>{await Promise.resolve();throw Error('Application Callback Failed')}}))})};`
}

export function openWithActionCommand() {
  return String.raw`const React=require('react');const{Detail,Action,ActionPanel,OpenWithAction}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};let mounts=0;
const path='file:///private/tockteam-fake-open-with-file.txt';
exports.default=()=>{const[state,setState]=React.useState({count:0,last:'Not Called'}),[mount]=React.useState(()=>++mounts);const callback=label=>async value=>{if(value!==path)throw Error('Original callback path changed');setState(old=>({count:old.count+1,last:label}))};return React.createElement(Detail,{markdown:'# Open With\n\nApplication lookup and opening responses are simulated. Files and applications are never opened.',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(state.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:state.last}),React.createElement(Detail.Metadata.Label,{title:'Root Mount',text:String(mount)})),actions:React.createElement(ActionPanel,null,React.createElement(Action.OpenWith,{path,shortcut:{modifiers:['cmd','shift'],key:'o'},onOpen:callback('Current')}),React.createElement(OpenWithAction,{title:'Legacy Open With',path,onOpen:callback('Legacy')}),React.createElement(Action.OpenWith,{title:'Callback Error',path,onOpen:async()=>{throw Error('Open With Callback Failed')}}))})};`
}

export function trashActionCommand() {
  return `const React=require('react');const {Detail,Action,ActionPanel,TrashAction,trash}=require('@raycast/api');
global.fetch=()=>{throw Error('Network prohibited')};let rootMounts=0;
const current=[new URL('file:///tmp/tockteam-fake-trash-current%20file.txt'),Buffer.from('/tmp/tockteam-fake-trash-current-folder')],legacy=Buffer.from('/tmp/tockteam-fake-trash-legacy.txt'),direct=['/tmp/tockteam-fake-trash-api-file.txt','/tmp/tockteam-fake-trash-api-folder'];
const value=paths=>Array.isArray(paths)?paths.map(value):paths instanceof URL?['URL',paths.href]:Buffer.isBuffer(paths)?['Buffer',paths.toString('utf8')]:['string',paths];
exports.default=()=>{const[state,setState]=React.useState({count:0,last:'Not Called'}),[mount]=React.useState(()=>++rootMounts);const callback=(name,original)=>async paths=>{if(JSON.stringify(value(paths))!==JSON.stringify(value(original)))throw Error('Trash callback targets changed');await Promise.resolve();setState(old=>({count:old.count+1,last:name}))};return React.createElement(Detail,{markdown:'# Trash Actions\\n\\nAn isolated first-party command. Trash batch responses are simulated; files are never moved or deleted.',metadata:React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(state.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:state.last}),React.createElement(Detail.Metadata.Label,{title:'Root Mount',text:String(mount)})),actions:React.createElement(ActionPanel,null,React.createElement(Action.Trash,{paths:current,shortcut:{modifiers:['cmd'],key:'t'},onTrash:callback('Current',current)}),React.createElement(TrashAction,{title:'Legacy Trash',paths:legacy,onTrash:callback('Legacy',legacy)}),React.createElement(Action,{title:'Trash API',style:Action.Style.Destructive,onAction:async()=>{await trash(direct);await callback('API',direct)(direct)}}),React.createElement(Action.Trash,{title:'Callback Error',paths:'/tmp/tockteam-fake-trash-error.txt',shortcut:{modifiers:['cmd'],key:'e'},onTrash:async()=>{await Promise.resolve();throw Error('Trash Callback Failed')}}))})};`
}

export function pushActionCommand() { return navigationActionCommand('push') }
export function popActionCommand() { return navigationActionCommand('pop') }
function navigationActionCommand(kind) {
  const callbackProp = kind === 'pop' ? 'onPop' : 'onPush', label = kind === 'pop' ? 'Return' : 'Push'
  return `const React=require('react');const {Detail,Action,ActionPanel,PushAction,useNavigation}=require('@raycast/api');
global.fetch=()=>{throw Error('Network prohibited')};
let state={count:0,last:'Not Called'},rootMounts=0,targetMounts=0;const listeners=new Set();const useState=()=>React.useSyncExternalStore(listener=>{listeners.add(listener);return()=>listeners.delete(listener)},()=>state);
const metadata=(current,rootMount,targetMount)=>React.createElement(Detail.Metadata,null,React.createElement(Detail.Metadata.Label,{title:'Callback Count',text:String(current.count)}),React.createElement(Detail.Metadata.Label,{title:'Last Callback',text:current.last}),React.createElement(Detail.Metadata.Label,{title:'Root Mount',text:String(rootMount)}),targetMount===undefined?null:React.createElement(Detail.Metadata.Label,{title:'Target Mount',text:String(targetMount)}));
const callback=name=>async(...args)=>{if(args.length!==0)throw Error('${label} callback arguments changed');await new Promise(resolve=>setTimeout(resolve,20));state={count:state.count+1,last:name};for(const listener of listeners)listener();if(name==='Error')throw Error('${label} Callback Failed')};
function Target({rootMount}){const current=useState(),[mount]=React.useState(()=>++targetMounts),navigation=useNavigation();return React.createElement(Detail,{markdown:'# Pushed View\\n\\nThe target is mounted once. No native effect is requested.',metadata:metadata(current,rootMount,mount),actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:'Return to Root',onAction:navigation.pop}))})}
exports.default=()=>{const current=useState(),[mount]=React.useState(()=>++rootMounts)${kind === 'pop' ? ',navigation=useNavigation()' : ''};return React.createElement(Detail,{markdown:'# ${kind === 'pop' ? 'Return Callbacks' : 'Push Actions'}\\n\\nAn isolated first-party command. No native effects are used.',metadata:metadata(current,mount),actions:React.createElement(ActionPanel,null,React.createElement(Action.Push,{title:'Push Current',target:React.createElement(Target,{rootMount:mount}),${callbackProp}:callback('Current')}),React.createElement(PushAction,{title:'Push Legacy',target:React.createElement(Target,{rootMount:mount}),${callbackProp}:callback('Legacy')}),React.createElement(Action.Push,{title:'Callback Error',target:React.createElement(Target,{rootMount:mount}),${callbackProp}:callback('Error')})${kind === 'pop' ? ",React.createElement(Action,{title:'Push Hook',onAction:()=>navigation.push(React.createElement(Target,{rootMount:mount}),callback('Hook'))})" : ''})})};`
}

export function openActionRenderer(grouped = false, kind = 'open') {
  if (!['open', 'push', 'pop', 'shortcut', 'style', 'finder', 'local-open', 'trash', 'application-open'].includes(kind) || grouped && kind !== 'open') throw new Error('Invalid action proof mode')
  return `import {createUserRaycastView} from './src/user-raycast-renderer.ts';
const view=createUserRaycastView(document,window.fixtureBridge,()=>{});document.querySelector('main').append(view.element);
window.openActionProof={dispose:()=>view.dispose()};document.body.dataset.proofMode=${kind === 'application-open' ? "'isolated-application-open-actions'" : kind === 'trash' ? "'isolated-trash-actions'" : kind === 'local-open' ? "'isolated-local-open-actions'" : kind === 'finder' ? "'isolated-finder-actions'" : kind === 'style' ? "'isolated-action-styles'" : kind === 'shortcut' ? "'isolated-action-shortcuts'" : kind === 'pop' ? "'isolated-return-callbacks'" : kind === 'push' ? "'isolated-push-actions'" : grouped ? "'isolated-static-action-submenus'" : "'isolated-open-actions'"};`
}

export function openActionPreload() {
  return `const {contextBridge,ipcRenderer}=require('electron');
contextBridge.exposeInMainWorld('fixtureBridge',Object.freeze({
userRaycastState:()=>ipcRenderer.invoke('fixture-state'),userRaycastOpen:()=>ipcRenderer.invoke('fixture-open'),userRaycastClose:()=>ipcRenderer.invoke('fixture-close'),userRaycastEvent:event=>ipcRenderer.invoke('fixture-event',event),
onUserRaycastView:listener=>{const receive=(_event,message)=>listener(message);ipcRenderer.on('fixture-view',receive);return()=>ipcRenderer.removeListener('fixture-view',receive)}}));
contextBridge.exposeInMainWorld('fixtureProof',Object.freeze({snapshot:()=>ipcRenderer.invoke('fixture-proof','snapshot'),succeed:()=>ipcRenderer.invoke('fixture-proof','succeed'),fail:()=>ipcRenderer.invoke('fixture-proof','fail'),closeOwner:()=>ipcRenderer.invoke('fixture-proof','close-owner'),stale:()=>ipcRenderer.invoke('fixture-proof','stale'),lookup:mode=>{if(!['ready','fail','empty'].includes(mode))throw Error('Invalid fixture lookup mode');return ipcRenderer.invoke('fixture-proof','lookup-'+mode)}}));`
}

export function openActionMain(root, prepared, deadline) {
  const fileKind = prepared.localOpenActions ? 'openFile' : prepared.finderActions ? 'showInFinder' : undefined
  const fileAdapter = fileKind ? `,${fileKind}:async(o,target,isCurrent)=>{assert.deepEqual(o,owner);assert.equal(isCurrent(),true);assert.equal(pending,undefined);proof.calls.push(target);write();await new Promise((resolve,reject)=>{pending={resolve,reject}});assert.equal(isCurrent(),true)}` : ''
  const trashAdapter = prepared.trashActions ? `,trashPaths:async(o,targets,isCurrent)=>{assert.deepEqual(o,owner);assert.equal(isCurrent(),true);assert.equal(pending,undefined);proof.calls.push([...targets]);write();await new Promise((resolve,reject)=>{pending={resolve,reject}});assert.equal(isCurrent(),true)}` : ''
  const applicationReadAdapter = prepared.openWithActions ? `,applicationLookup:async(o,request,isCurrent,signal)=>{assert.deepEqual(o,owner);assert.equal(isCurrent(),true);assert.equal(signal.aborted,false);assert.deepEqual(request,{kind:'suitable',path:'/private/tockteam-fake-open-with-file.txt'});proof.lookups.push({...request});write();if(lookupMode==='fail')throw Error('Private fixture lookup diagnostic');if(lookupMode==='empty')return[];const apps=[{name:'Cobalt Editor',path:'/Applications/Fake Cobalt Editor.app'},{name:'Saffron Notes',path:'/Applications/Fake Saffron Notes.app'}];if(lookupMode==='hold'){let abort;try{await new Promise((resolve,reject)=>{pendingLookup={resolve,reject};abort=()=>reject(Error('Fixture owner closed'));signal.addEventListener('abort',abort,{once:true})})}finally{signal.removeEventListener('abort',abort);pendingLookup=undefined}await new Promise(resolve=>setTimeout(resolve,1500))}assert.equal(isCurrent(),true);return apps}` : ''
  const applicationAdapter = prepared.applicationOpenActions ? `,openApplication:async(o,target,application,isCurrent)=>{assert.deepEqual(o,owner);assert.equal(isCurrent(),true);assert.equal(pending,undefined);proof.calls.push({target,application:{...application}});write();await new Promise((resolve,reject)=>{pending={resolve,reject}});assert.equal(isCurrent(),true)}` : ''
  return `import assert from 'node:assert/strict';import{readFileSync,writeFileSync,mkdirSync}from'node:fs';import{createHash}from'node:crypto';import{join}from'node:path';import{pathToFileURL}from'node:url';import{app,BrowserWindow,ipcMain}from'electron';
import{UserRaycastInstall}from'./src/user-raycast-install.ts';import{UserRaycastManager}from'./src/user-raycast-manager.ts';
async function run(){
const root=${JSON.stringify(root)},prepared=${JSON.stringify(prepared)},deadline=${deadline};assert.ok(process.argv.includes('--use-mock-keychain'));assert.ok(Date.now()<deadline);
for(const file of prepared.files)assert.equal(createHash('sha256').update(readFileSync(join(prepared.scene,file.name))).digest('hex'),file.sha256);
for(const pin of prepared.inputPins)assert.equal(createHash('sha256').update(readFileSync(pin.path)).digest('hex'),pin.sha256);
const proof={kind:${prepared.applicationOpenActions ? "'Independent first-party child/Manager/renderer with simulated chosen-application responses; zero actual app/file/browser/OS effects'" : prepared.trashActions ? "'Independent first-party child/Manager/renderer with simulated Trash batch responses; zero actual Trash/filesystem mutation effects'" : prepared.localOpenActions ? "'Independent first-party child/Manager/renderer with simulated file-opening responses; zero actual file/application effects'" : prepared.finderActions ? "'Independent first-party child/Manager/renderer with simulated Finder responses; zero actual Finder effects'" : "'Independent first-party child/Manager/renderer with fake browser adapter only'"},rootPid:process.pid,groups:[],calls:[],lookups:[],events:[],messages:[],errors:[],cleanup:false},write=()=>writeFileSync(join(root,'manager-proof.json'),JSON.stringify(proof,null,2),{mode:0o600});
let window,owner,pending,pendingLookup,manager,quitting=false,lookupMode='hold';const url=pathToFileURL(join(prepared.scene,'fixture.html')).href;
const install=new UserRaycastInstall(join(root,'installed'));const chosen=install.prepare(join(root,'command'),'show');assert.equal(chosen.digest,prepared.commandDigest);install.approve(chosen.digest);install.enable();
const remember=()=>{if(manager.childPid&&!proof.groups.includes(manager.childPid))proof.groups.push(manager.childPid)};
const close=async()=>{pending?.reject(Error('Fixture owner closed'));pending=undefined;pendingLookup?.reject(Error('Fixture owner closed'));pendingLookup=undefined;await manager.closeOwner(owner);proof.cleanup=true;write()};
await app.whenReady();window=new BrowserWindow({show:false,width:1512,height:949,webPreferences:{preload:join(prepared.scene,'preload.cjs'),contextIsolation:true,sandbox:true,nodeIntegration:false}});owner={webContentsId:window.webContents.id};
manager=new UserRaycastManager({install,runtime:join(root,'runtime'),nodePath:prepared.nodePath,artifact:prepared.artifact,copyText:()=>{throw Error('Clipboard prohibited')},openWebURL:async(o,target)=>{assert.deepEqual(o,owner);assert.equal(pending,undefined);proof.calls.push(target);write();await new Promise((resolve,reject)=>{pending={resolve,reject}})}${fileAdapter}${trashAdapter}${applicationAdapter}${applicationReadAdapter},onMessage:(o,message)=>{assert.deepEqual(o,owner);remember();proof.messages.push(message);write();if(!window.isDestroyed())window.webContents.send('fixture-view',message)},onError:(_o,error)=>{proof.errors.push(String(error));write()}});
const owned=e=>{assert.equal(e.sender.id,owner.webContentsId);assert.equal(e.senderFrame?.url,url)};
ipcMain.handle('fixture-state',e=>{owned(e);return install.status()});
ipcMain.handle('fixture-open',async e=>{owned(e);const opening=manager.start(owner);remember();await opening;write()});
ipcMain.handle('fixture-close',async e=>{owned(e);await close()});
ipcMain.handle('fixture-event',(e,event)=>{owned(e);proof.events.push(event);const completion=manager.send(owner,event);write();return completion});
ipcMain.handle('fixture-proof',async(e,op)=>{owned(e);if(op==='snapshot')return{calls:proof.calls.length,pending:Boolean(pending),lookups:proof.lookups.length,lookupPending:Boolean(pendingLookup),events:proof.events.length,messages:proof.messages.map(m=>({type:m.type,succeeded:m.succeeded,message:m.message})),errors:[...proof.errors],cleanup:proof.cleanup};if(prepared.openWithActions&&['lookup-ready','lookup-fail','lookup-empty'].includes(op)){lookupMode=op.slice(7);if(pendingLookup){const held=pendingLookup;pendingLookup=undefined;if(lookupMode==='fail')held.reject(Error('Private fixture lookup diagnostic'));else held.resolve()}return}if(op==='close-owner'){await close();return}if(op==='stale'){const event=proof.events.at(-1);assert.ok(event);assert.throws(()=>manager.send(owner,event),/stale/);return true}assert.ok(op==='succeed'||op==='fail');assert.ok(pending);const held=pending;pending=undefined;if(op==='succeed')held.resolve();else held.reject(Error(${prepared.applicationOpenActions ? "'Fixture Application Opening Unavailable'" : prepared.trashActions ? "'Fixture Trash Unavailable'" : prepared.localOpenActions ? "'Fixture File Opening Unavailable'" : prepared.finderActions ? "'Fixture Finder Unavailable'" : "'Fixture Browser Unavailable'"}))});
window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.session.setPermissionRequestHandler((_w,_p,callback)=>callback(false));window.webContents.session.setPermissionCheckHandler(()=>false);window.webContents.on('will-navigate',(e,target)=>{if(target!==url)e.preventDefault()});
const timer=setTimeout(()=>app.quit(),Math.max(1,deadline-Date.now()));app.on('window-all-closed',()=>app.quit());app.on('before-quit',e=>{if(quitting)return;e.preventDefault();quitting=true;clearTimeout(timer);void close().then(()=>app.exit(0),error=>{proof.errors.push(String(error));write();app.exit(1)})});
await window.loadURL(url);window.showInactive();write();}
void run().catch(error=>{console.error(error);app.exit(1)});`
}

export async function prepareOpenActionPreview(root, scope) {
  assert.ok([scope.pushActions, scope.popActions, scope.staticSubmenu, scope.shortcutActions, scope.styleActions, scope.finderActions, scope.localOpenActions, scope.trashActions, scope.applicationOpenActions].filter(value => value === true).length <= 1); check(scope); await prepareDetailLinkPreview(root, { ...scope, previewDetail: true })
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
  await buildUserRaycast(join(root, 'runtime'))
  const command = join(root, 'command'); mkdirSync(command, { mode: 0o700 })
  save(command, 'package.json', { name: 'open-action-proof', title: scope.applicationOpenActions === true ? 'Simulated Application Open Proof' : scope.trashActions === true ? 'Simulated Trash Proof' : scope.localOpenActions === true ? 'Simulated Local Open Proof' : scope.finderActions === true ? 'Simulated Finder Proof' : scope.styleActions === true ? 'Action Style Proof' : scope.shortcutActions === true ? 'Keyboard Action Proof' : scope.popActions === true ? 'Return Callback Proof' : 'Website Action Proof', commands: [{ name: 'show', mode: 'view' }] }); save(command, 'show.js', scope.applicationOpenActions === true ? applicationOpenActionCommand() : scope.trashActions === true ? trashActionCommand() : scope.localOpenActions === true ? localOpenActionCommand() : scope.finderActions === true ? finderActionCommand() : scope.styleActions === true ? styleActionCommand() : scope.shortcutActions === true ? shortcutActionCommand() : scope.popActions === true ? popActionCommand() : scope.pushActions === true ? pushActionCommand() : openActionCommand(scope.staticSubmenu === true))
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  const install = new UserRaycastInstall(join(root, 'metadata-review')); prepared.commandDigest = install.prepare(command, 'show').digest
  const renderer = await build({ stdin: { contents: openActionRenderer(scope.staticSubmenu === true, scope.applicationOpenActions === true ? 'application-open' : scope.trashActions === true ? 'trash' : scope.localOpenActions === true ? 'local-open' : scope.finderActions === true ? 'finder' : scope.styleActions === true ? 'style' : scope.shortcutActions === true ? 'shortcut' : scope.popActions === true ? 'pop' : scope.pushActions === true ? 'push' : 'open'), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 }); save(prepared.scene, 'preload.cjs', openActionPreload())
  writeFileSync(join(prepared.scene, 'fixture.html'), readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Detail Website Link Preview', scope.applicationOpenActions === true ? 'Application Open Actions — Simulated Responses' : scope.trashActions === true ? 'Trash Actions — Simulated Responses' : scope.localOpenActions === true ? 'Local File Actions — Simulated Responses' : scope.finderActions === true ? 'Finder Actions — Simulated Responses' : scope.styleActions === true ? 'Action Styles — No Native Effects' : scope.shortcutActions === true ? 'Keyboard Actions — No Native Effects' : scope.popActions === true ? 'Return Callbacks — No Native Effects' : scope.pushActions === true ? 'Push Actions — No Native Effects' : scope.staticSubmenu === true ? 'Static Action Groups — Simulated Browser' : 'Website Actions — Simulated Browser'), { mode: 0o600 })
  prepared.files.push({ name: 'preload.cjs' }); prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  prepared.inputPins = Object.keys(renderer.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name), bytes = readFileSync(path); return { path, sha256: hash(bytes), bytes: bytes.length } })
  prepared.nodePath = join(repo, '.stage/node-runtime/bin/node'); prepared.artifact = join(repo, 'plugins/trusted-raycast/vendor/google-translate.tar'); prepared.fakeBrowser = scope.applicationOpenActions !== true && scope.trashActions !== true && scope.finderActions !== true && scope.localOpenActions !== true; if (scope.applicationOpenActions === true) { prepared.applicationOpenActions = true; prepared.fakeApplicationOpen = true } if (scope.trashActions === true) { prepared.trashActions = true; prepared.fakeTrash = true } if (scope.localOpenActions === true) { prepared.localOpenActions = true; prepared.fakeFileOpen = true } if (scope.finderActions === true) { prepared.finderActions = true; prepared.fakeFinder = true } prepared.firstPartyCommand = true; prepared.staticSubmenu = scope.staticSubmenu === true; prepared.pushActions = scope.pushActions === true; if (scope.popActions === true) prepared.popActions = true; if (scope.shortcutActions === true) prepared.shortcutActions = true; if (scope.styleActions === true) prepared.styleActions = true; prepared.mode = prepared.applicationOpenActions ? 'isolated-application-open-actions' : prepared.trashActions ? 'isolated-trash-actions' : prepared.localOpenActions ? 'isolated-local-open-actions' : prepared.finderActions ? 'isolated-finder-actions' : prepared.styleActions ? 'isolated-action-styles' : prepared.shortcutActions ? 'isolated-action-shortcuts' : prepared.popActions ? 'isolated-return-callbacks' : prepared.pushActions ? 'isolated-push-actions' : prepared.staticSubmenu ? 'isolated-static-action-submenus' : 'isolated-open-actions'
  prepared.deadline = Math.min(scope.captureEnd ?? Date.now() + 8 * 60000, scope.workEnd - 30000)
  const main = await build({ stdin: { contents: openActionMain(root, prepared, prepared.deadline), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  save(root, 'entry.mjs', main.outputFiles[0].contents)
  prepared.mainInputPins = Object.keys(main.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name), bytes = readFileSync(path); return { path, sha256: hash(bytes), bytes: bytes.length } })
  prepared.entrySha256 = hash(main.outputFiles[0].contents); prepared.commandPins = ['package.json', 'show.js'].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  prepared.runtimePins = ['api.mjs', 'child.mjs'].map(name => ({ name, sha256: hash(readFileSync(join(root, 'runtime', name))) }))
  prepared.projectionMethod = prepared.applicationOpenActions ? 'Actual first-party public API child + current Manager + existing inert renderer through finite fixture IPC; simulated explicit-application acknowledgement only, zero actual app/file/browser/OS calls, no product Main/full-app/installed acceptance' : prepared.trashActions ? 'Actual first-party public API child + current Manager + existing inert renderer through finite fixture IPC; simulated complete-batch Trash acknowledgement only, zero actual Trash/native/filesystem mutation calls, no product Main/full-app/installed acceptance' : prepared.localOpenActions ? 'Actual first-party public API child + current Manager + existing inert renderer through finite fixture IPC; simulated local-file acknowledgement only, zero actual file/application/OS calls, no product Main/full-app/installed acceptance' : prepared.finderActions ? 'Actual first-party public API child + current Manager + existing inert renderer through finite fixture IPC; simulated Finder acknowledgement only, zero actual Finder/OS calls, no product Main/full-app/installed acceptance' : prepared.shortcutActions || prepared.styleActions ? 'Actual first-party public API child + current Manager + existing inert renderer through finite fixture IPC; keyboard actions only, no Host/native calls, product main or installed app' : prepared.pushActions || prepared.popActions ? 'Actual first-party public API child + current Manager + existing inert renderer through finite fixture IPC; navigation only, no Host/native calls, product main or installed app' : 'Actual first-party public API child + current Manager + existing inert renderer through finite fixture IPC; fake Host acknowledgement only, no product main or real browser'
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2), { mode: 0o600 }); mkdirSync(join(root, 'isolated-settings'), { mode: 0o700 }); save(join(root, 'isolated-settings'), 'skins.json', { activeId: null, fallbackTheme: 'dark' }); check(scope)
}

export async function verifyPushActionFlow(page, sample, snapshot, observations) {
  const button = title => page.getByRole('button', { name: title, exact: true })
  const value = title => page.locator('[aria-label="Detail Metadata"] dl').filter({ has: page.locator('dt').filter({ hasText: new RegExp('^' + title + '$') }) }).locator('dd').innerText()
  const waitValue = async (title, expected) => {
    await page.waitForFunction(([title, expected]) => [...document.querySelectorAll('[aria-label="Detail Metadata"] dl')].some(row => row.querySelector('dt')?.textContent === title && row.querySelector('dd')?.textContent === expected), [title, expected])
    assert.equal(await value(title), expected)
  }
  let outcomes = 0
  const outcome = async succeeded => {
    await waitForHostFunction(page, async ({ count, succeeded }) => { const messages = (await window.fixtureProof.snapshot()).messages.filter(message => message.type === 'outcome'); return messages.length === count && messages.at(-1)?.succeeded === succeeded }, { count: ++outcomes, succeeded })
    const host = await snapshot(); assert.equal(host.calls, 0); assert.deepEqual(host.errors, []); return host
  }
  const initial = await sample(); assert.ok(initial.text.includes('Push Actions')); await waitValue('Callback Count', '0'); await waitValue('Last Callback', 'Not Called'); await waitValue('Root Mount', '1')
  observations.push({ phase: 'initial-no-callback', state: initial, host: await snapshot() })
  let count = 0
  for (const [title, last] of [['Push Current', 'Current'], ['Push Legacy', 'Legacy'], ['Callback Error', 'Error'], ['Push Current', 'Current']]) {
    await button(title).focus(); await button(title).press('Enter'); await button('Back').waitFor()
    await waitValue('Callback Count', String(++count)); await waitValue('Last Callback', last); await waitValue('Root Mount', '1'); await waitValue('Target Mount', String(count))
    const host = await outcome(last !== 'Error'); assert.ok((await sample()).text.includes('Pushed View'))
    if (last === 'Error') { await page.getByRole('alert').filter({ hasText: 'Push Callback Failed' }).waitFor(); assert.equal(await page.evaluate(() => window.fixtureProof.stale()), true) }
    observations.push({ phase: last === 'Error' ? 'callback-error-target-retained-no-replay' : title, state: await sample(), host })
    await button('Back').focus(); await button('Back').press('Space'); await button('Push Current').waitFor(); await outcome(true)
    await waitValue('Callback Count', String(count)); await waitValue('Root Mount', '1'); assert.equal(await page.locator('[aria-label="Detail Metadata"]').innerText().then(text => text.includes('Target Mount')), false)
    observations.push({ phase: 'root-restored-' + count, state: await sample(), host: await snapshot() })
  }
  assert.equal((await snapshot()).calls, 0); await button('Push Current').focus()
  return { callbacks: count, rootMounts: 1, targetMounts: count, staleActionRejected: true, nativeCalls: 0 }
}

export async function verifyPopActionFlow(page, sample, snapshot, observations) {
  const button = title => page.getByRole('button', { name: title, exact: true })
  const waitValue = async (title, expected) => {
    await page.waitForFunction(([title, expected]) => [...document.querySelectorAll('[aria-label="Detail Metadata"] dl')].some(row => row.querySelector('dt')?.textContent === title && row.querySelector('dd')?.textContent === expected), [title, expected])
  }
  let outcomes = 0, callbacks = 0, targets = 0
  const outcome = async succeeded => {
    await waitForHostFunction(page, async ({ count, succeeded }) => { const messages = (await window.fixtureProof.snapshot()).messages.filter(message => message.type === 'outcome'); return messages.length === count && messages.at(-1)?.succeeded === succeeded }, { count: ++outcomes, succeeded })
    const host = await snapshot(); assert.equal(host.calls, 0); assert.deepEqual(host.errors, []); return host
  }
  await waitValue('Callback Count', '0'); await waitValue('Root Mount', '1'); assert.ok((await sample()).text.includes('Return Callbacks'))
  observations.push({ phase: 'initial-no-return-callback', state: await sample(), host: await snapshot() })
  for (const [title, last, returning] of [['Push Current', 'Current', 'Back'], ['Push Legacy', 'Legacy', 'Return to Root'], ['Push Hook', 'Hook', 'Back'], ['Callback Error', 'Error', 'Return to Root'], ['Push Current', 'Current', 'Back']]) {
    await button(title).focus(); await button(title).press('Enter'); await button('Back').waitFor(); await outcome(true)
    await waitValue('Callback Count', String(callbacks)); await waitValue('Target Mount', String(++targets)); await waitValue('Root Mount', '1')
    observations.push({ phase: 'push-without-return-callback-' + last, state: await sample(), host: await snapshot() })
    await button(returning).focus(); await button(returning).press(returning === 'Back' ? 'Space' : 'Enter'); await button('Push Current').waitFor()
    await waitValue('Callback Count', String(++callbacks)); await waitValue('Last Callback', last); await waitValue('Root Mount', '1'); const host = await outcome(last !== 'Error')
    assert.ok((await sample()).text.includes('Return Callbacks')); assert.equal(await page.locator('[aria-label="Detail Metadata"]').innerText().then(text => text.includes('Target Mount')), false)
    if (last === 'Error') { await page.getByRole('alert').filter({ hasText: 'Return Callback Failed' }).waitFor(); assert.equal(await page.evaluate(() => window.fixtureProof.stale()), true) }
    observations.push({ phase: last === 'Error' ? 'return-error-root-retained-no-replay' : 'returned-' + last, state: await sample(), host })
  }
  await button('Push Current').focus()
  return { callbacks, rootMounts: 1, targetMounts: targets, currentLegacyHook: true, keyboardBack: true, explicitPop: true, staleActionRejected: true, nativeCalls: 0 }
}

export async function verifyShortcutActionFlow(page, sample, snapshot, observations) {
  const button = title => page.getByRole('button', { name: title, exact: true })
  const waitValue = async (title, expected) => { await page.waitForFunction(([title, expected]) => [...document.querySelectorAll('[aria-label="Detail Metadata"] dl')].some(row => row.querySelector('dt')?.textContent === title && row.querySelector('dd')?.textContent === expected), [title, expected]) }
  let outcomes = 0
  const outcome = async succeeded => {
    await waitForHostFunction(page, async ({ count, succeeded }) => { const messages = (await window.fixtureProof.snapshot()).messages.filter(message => message.type === 'outcome'); return messages.length === count && messages.at(-1)?.succeeded === succeeded }, { count: ++outcomes, succeeded })
    const host = await snapshot(); assert.equal(host.calls, 0); assert.deepEqual(host.errors, []); return host
  }
  await waitValue('Callback Count', '0'); await waitValue('Root Mount', '1')
  assert.equal(await button('Run Current').getAttribute('aria-keyshortcuts'), 'Meta+K'); assert.equal(await button('Run Current').locator('kbd').getAttribute('aria-hidden'), 'true')
  observations.push({ phase: 'initial-keyboard-bindings', state: await sample(), host: await snapshot() })
  const invokeCurrentFromMenu = async (count, previous) => {
    const before = await snapshot()
    await button('Run Current').focus()
    await button('Run Current').press('Meta+k')
    const search = page.getByRole('combobox', { name: 'Search Actions', exact: true })
    await search.waitFor()
    const current = page.getByRole('option', { name: 'Run Current', exact: true })
    assert.equal(await current.getAttribute('aria-selected'), 'true')
    await waitValue('Callback Count', String(count - 1))
    await waitValue('Last Callback', previous)
    const opened = await snapshot()
    assert.equal(opened.events, before.events)
    assert.equal(opened.calls, 0)
    assert.deepEqual(opened.messages, before.messages)
    await search.press('Enter')
    await waitValue('Callback Count', String(count))
    await waitValue('Last Callback', 'Current')
    await outcome(true)
  }
  await invokeCurrentFromMenu(1, 'Not Called')
  const before = (await snapshot()).events; await button('Run Current').press('Meta+Shift+K'); await sample(); assert.equal((await snapshot()).events, before)
  observations.push({ phase: 'command-k-menu-selection-and-extra-modifier-rejection', state: await sample(), host: await snapshot() })
  await button('Run Legacy').focus(); await button('Run Legacy').press('Alt+l'); await waitValue('Callback Count', '2'); await waitValue('Last Callback', 'Legacy'); await outcome(true)
  observations.push({ phase: 'legacy-option-shortcut', state: await sample(), host: await snapshot() })
  await button('Push Child').focus(); await button('Push Child').press('Control+p'); await button('Return to Root').waitFor(); await outcome(true); await waitValue('Callback Count', '2'); await waitValue('Root Mount', '1')
  observations.push({ phase: 'keyboard-push-without-return-callback', state: await sample(), host: await snapshot() })
  await button('Return to Root').focus(); await button('Return to Root').press('Meta+Enter'); await button('Run Current').waitFor(); await waitValue('Callback Count', '3'); await waitValue('Last Callback', 'Returned'); await outcome(true); await waitValue('Root Mount', '1')
  observations.push({ phase: 'keyboard-return-keeps-root', state: await sample(), host: await snapshot() })
  await button('Callback Error').focus(); await button('Callback Error').press('Meta+e'); await waitValue('Callback Count', '4'); await outcome(false); await page.getByRole('alert').filter({ hasText: 'Keyboard Callback Failed' }).waitFor(); assert.equal(await page.evaluate(() => window.fixtureProof.stale()), true)
  observations.push({ phase: 'keyboard-callback-error-no-replay', state: await sample(), host: await snapshot() })
  await invokeCurrentFromMenu(5, 'Error'); await waitValue('Root Mount', '1')
  const draft = page.getByRole('textbox', { name: 'Public Extension', exact: true }); await draft.fill('Draft Value'); await draft.press('Meta+a'); const selection = await draft.evaluate(input => [input.selectionStart, input.selectionEnd, input.value]); assert.deepEqual(selection, [0, 11, 'Draft Value']); assert.equal((await snapshot()).events, 6)
  observations.push({ phase: 'native-draft-selection-and-recovery', state: await sample(), host: await snapshot(), selection }); await button('Run Current').focus()
  return { callbacks: 5, rootMounts: 1, currentAndLegacy: true, commandKOpensActions: true, modifiedKeyboardOnly: true, pushAndReturn: true, ordinaryDraftSelection: true, staleActionRejected: true, nativeCalls: 0 }
}

export async function verifyActionStyleFlow(page, sample, snapshot, observations) {
  const caution = page.getByRole('button', { name: 'Callback Error', exact: true })
  const measure = async () => {
    const state = await caution.evaluate(control => {
      const css = getComputedStyle(control), regular = document.querySelector('[aria-label="Run Current"]')
      const probe = document.createElement('span'); probe.style.color = 'var(--dsw-alias-state-error-primary)'; probe.hidden = true; control.append(probe)
      const semantic = getComputedStyle(probe).color; probe.remove()
      const backgrounds = []; for (let element = control; element; element = element.parentElement) backgrounds.push(getComputedStyle(element).backgroundColor)
      return { color: css.color, semantic, regular: getComputedStyle(regular).color, backgrounds, description: control.getAttribute('aria-description'), name: control.getAttribute('aria-label'), shortcut: control.getAttribute('aria-keyshortcuts') }
    })
    assert.equal(state.color, state.semantic); assert.notEqual(state.color, state.regular); assert.equal(state.description, 'Destructive Action'); assert.equal(state.name, 'Callback Error'); assert.equal(state.shortcut, 'Meta+E')
    const rgb = value => { const match = /^rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)(?:,\s*(\d+(?:\.\d+)?))?\)$/.exec(value); assert.ok(match, value); return [...match.slice(1, 4).map(Number), match[4] === undefined ? 1 : Number(match[4])] }
    const foreground = rgb(state.color); assert.equal(foreground[3], 1)
    let background
    for (const value of state.backgrounds.reverse()) { const next = rgb(value); if (next[3] === 1) background = next.slice(0, 3); else if (next[3] > 0) { assert.ok(background); background = next.slice(0, 3).map((channel, index) => channel * next[3] + background[index] * (1 - next[3])) } }
    assert.ok(background, 'No opaque measured action background')
    const luminance = channels => channels.map(channel => channel / 255).map(channel => channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4).reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0)
    const a = luminance(foreground.slice(0, 3)), b = luminance(background), contrast = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); assert.ok(contrast >= 4.5, `Caution text contrast ${contrast}`)
    return { ...state, background, contrast }
  }
  const initial = await measure(); observations.push({ phase: 'initial-caution-style', state: await sample(), style: initial })
  const shortcuts = await verifyShortcutActionFlow(page, sample, snapshot, observations), recovered = await measure()
  assert.equal(recovered.color, initial.color); observations.push({ phase: 'recovered-caution-style', state: await sample(), style: recovered })
  return { shortcuts, initial, recovered, nativeCalls: 0, colorScheme: 'dark', skinId: null, measuredDarkPaletteOnly: true }
}

export function verifyFinderActionFlow(page, sample, snapshot, observations) { return verifyFileActionFlow(page, sample, snapshot, observations, 'finder') }
export function verifyLocalOpenActionFlow(page, sample, snapshot, observations) { return verifyFileActionFlow(page, sample, snapshot, observations, 'local-open') }
export function verifyApplicationOpenActionFlow(page, sample, snapshot, observations) { return verifyFileActionFlow(page, sample, snapshot, observations, 'application-open') }
export async function verifyTrashActionFlow(page, sample, snapshot, observations) {
  const flow = await verifyFileActionFlow(page, sample, snapshot, observations, 'trash')
  const style = await page.getByRole('button', { name: 'Move to Trash', exact: true }).evaluate(control => {
    const probe = document.createElement('span'); probe.style.color = 'var(--dsw-alias-state-error-primary)'; probe.hidden = true; control.append(probe)
    const semantic = getComputedStyle(probe).color; probe.remove()
    return { color: getComputedStyle(control).color, semantic, description: control.getAttribute('aria-description') }
  })
  assert.equal(style.color, style.semantic); assert.equal(style.description, 'Destructive Action')
  observations.push({ phase: 'trash-destructive-presentation', style })
  return { ...flow, destructivePresentation: true }
}
async function verifyFileActionFlow(page, sample, snapshot, observations, kind) {
  const localOpen = kind === 'local-open', trash = kind === 'trash', applicationOpen = kind === 'application-open'
  const currentTitle = applicationOpen ? 'Open With Chosen App' : trash ? 'Move to Trash' : localOpen ? 'Open Local File' : 'Show in Finder', legacyTitle = applicationOpen ? 'Legacy Application Open' : trash ? 'Legacy Trash' : localOpen ? 'Legacy Local Open' : 'Legacy Finder', apiTitle = applicationOpen ? 'Application Open API' : trash ? 'Trash API' : localOpen ? 'Open API' : 'Finder API', key = applicationOpen || localOpen ? 'o' : trash ? 't' : 'f', marker = applicationOpen ? 'tockteam-fake-application-open' : trash ? 'tockteam-fake-trash' : localOpen ? 'tockteam-fake-local-open' : 'tockteam-fake-finder'
  const button = title => page.getByRole('button', { name: title, exact: true })
  const waitValue = async (title, expected) => { await page.waitForFunction(([title, expected]) => [...document.querySelectorAll('[aria-label="Detail Metadata"] dl')].some(row => row.querySelector('dt')?.textContent === title && row.querySelector('dd')?.textContent === expected), [title, expected]) }
  let outcomes = 0, calls = 0, callbacks = 0
  const outcome = async succeeded => {
    await waitForHostFunction(page, async ({ count, succeeded }) => { const messages = (await window.fixtureProof.snapshot()).messages.filter(message => message.type === 'outcome'); return messages.length === count && messages.at(-1)?.succeeded === succeeded }, { count: ++outcomes, succeeded })
    const host = await snapshot(); assert.equal(host.calls, calls); assert.deepEqual(host.errors, []); return host
  }
  const pending = async () => { await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending); assert.equal((await snapshot()).calls, ++calls); await waitValue('Callback Count', String(callbacks)); assert.equal(await button(currentTitle).isDisabled(), true) }
  await waitValue('Callback Count', '0'); await waitValue('Root Mount', '1'); assert.ok((await sample()).text.includes(applicationOpen ? 'Chosen-application responses are simulated' : trash ? 'Trash batch responses are simulated' : localOpen ? 'File-opening responses are simulated' : 'Finder responses are simulated')); assert.equal((await sample()).text.includes(marker), false)
  assert.equal(await button(currentTitle).getAttribute('aria-keyshortcuts'), 'Meta+' + key.toUpperCase())
  await button(currentTitle).focus(); await button(currentTitle).press('Enter'); await pending()
  await button(currentTitle).evaluate(control => control.click()); assert.equal((await snapshot()).calls, calls)
  observations.push({ phase: 'pending-no-callback-duplicate-blocked', state: await sample(), host: await snapshot() })
  await page.evaluate(() => window.fixtureProof.fail()); await outcome(false); await page.getByRole('alert').filter({ hasText: applicationOpen ? 'Fixture Application Opening Unavailable' : trash ? 'Fixture Trash Unavailable' : localOpen ? 'Fixture File Opening Unavailable' : 'Fixture Finder Unavailable' }).waitFor(); await waitValue('Callback Count', '0'); assert.equal(await button(currentTitle).isEnabled(), true)
  observations.push({ phase: applicationOpen ? 'simulated-application-open-refusal-retry-ready' : trash ? 'simulated-trash-batch-refusal-retry-ready' : localOpen ? 'simulated-file-open-refusal-retry-ready' : 'simulated-finder-refusal-retry-ready', state: await sample(), host: await snapshot() })
  for (const [title, activation, last] of [[currentTitle, 'Meta+' + key, 'Current'], [legacyTitle, 'Enter', 'Legacy'], [apiTitle, 'Space', 'API']]) {
    await button(title).focus(); await button(title).press(activation); await pending(); await page.evaluate(() => window.fixtureProof.succeed()); await outcome(true); await waitValue('Callback Count', String(++callbacks)); await waitValue('Last Callback', last); await waitValue('Root Mount', '1')
    observations.push({ phase: title, state: await sample(), host: await snapshot() })
  }
  await button('Callback Error').focus(); await button('Callback Error').press('Meta+e'); await pending(); await page.evaluate(() => window.fixtureProof.succeed()); await outcome(false); await page.getByRole('alert').filter({ hasText: applicationOpen ? 'Application Callback Failed' : trash ? 'Trash Callback Failed' : localOpen ? 'File Callback Failed' : 'Finder Callback Failed' }).waitFor(); await waitValue('Callback Count', String(callbacks))
  observations.push({ phase: 'callback-error-without-request-replay', state: await sample(), host: await snapshot() })
  await button(currentTitle).focus(); await button(currentTitle).press('Meta+' + key); await pending(); await page.evaluate(() => window.fixtureProof.succeed()); await outcome(true); await waitValue('Callback Count', String(++callbacks)); await waitValue('Last Callback', 'Current'); await waitValue('Root Mount', '1'); await button(currentTitle).focus()
  const state = await sample(); assert.equal(state.text.includes(marker), false)
  if (applicationOpen) for (const privateSelector of ['TockTeam Fake', 'com.example.TockTeamFake', '/Applications/']) assert.equal(state.text.includes(privateSelector), false)
  observations.push({ phase: 'recovered-root-and-private-targets', state, host: await snapshot() })
  return { callbacks, [applicationOpen ? 'fakeApplicationOpenRequests' : trash ? 'fakeTrashRequests' : localOpen ? 'fakeFileOpenRequests' : 'fakeFinderRequests']: calls, nativeCalls: 0, currentLegacyAndApi: true, pendingNoCallback: true, failureRecovery: true, shortcutActivation: true, targetsPrivate: true, ...(applicationOpen ? { selectorsPrivate: true } : {}), rootMounts: 1 }
}

export async function captureOpenActionPreview(root, scope) {
  check(scope)
  const plan = JSON.parse(readFileSync(join(root, 'plan.json'), 'utf8')), prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8')), expectedMode = prepared.applicationOpenActions ? 'isolated-application-open-actions' : prepared.trashActions ? 'isolated-trash-actions' : prepared.localOpenActions ? 'isolated-local-open-actions' : prepared.finderActions ? 'isolated-finder-actions' : prepared.styleActions ? 'isolated-action-styles' : prepared.shortcutActions ? 'isolated-action-shortcuts' : prepared.popActions ? 'isolated-return-callbacks' : prepared.pushActions ? 'isolated-push-actions' : prepared.staticSubmenu ? 'isolated-static-action-submenus' : 'isolated-open-actions'
  assert.ok(prepared.firstPartyCommand && (prepared.fakeBrowser || prepared.fakeFinder || prepared.fakeFileOpen || prepared.fakeTrash || prepared.fakeApplicationOpen) && plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid) && Number.isSafeInteger(plan.owned.displayId))
  const endpoint = new URL(plan.owned.cdpEndpoint); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline && prepared.deadline < scope.workEnd)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], requests = [], observations = [], witnesses = [], output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: prepared.projectionMethod, nativeAcceptance: false, installedAcceptance: false, fullAppAcceptance: false, owned: plan.owned, prepared, playwrightBinding: binding.proof, errors, requests, witnesses, observations, cleanupPending: true, captureChecksPassed: false, publication: false }
  let browser, page, cdp, timer
  const snapshot = () => page.evaluate(() => window.fixtureProof.snapshot())
  const sample = () => page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return { geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null, fontsReady: document.fonts.status === 'loaded', route: location.pathname, mode: document.body.dataset.proofMode, text: document.body.innerText, activeHTML: document.querySelector('main a,main iframe,main script,main [href],main [src]') !== null, buttons: [...document.querySelectorAll('main button')].map(button => ({ text: button.textContent, disabled: button.disabled, focused: document.activeElement === button, type: button.type })) } })
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 }); timer = setTimeout(() => { void browser.close().catch(() => {}) }, plan.captureDeadline - Date.now())
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href; page = browser.contexts().flatMap(context => context.pages()).find(page => page.url() === url); assert.ok(page, 'Only the owned fixture may be driven'); page.setDefaultTimeout(10000)
    page.on('pageerror', error => errors.push(String(error))); page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) }); page.on('requestfailed', request => errors.push(request.failure()?.errorText)); page.on('request', request => { if (!prepared.files.some(file => request.url() === pathToFileURL(join(prepared.scene, file.name)).href) && !request.url().startsWith('data:')) requests.push(request.url()) })
    const resources = []; page.on('response', response => { if (response.url() !== pathToFileURL(join(prepared.scene, 'fixture.js')).href) return; resources.push(response.body().then(bytes => { assert.equal(hash(bytes), prepared.files.find(file => file.name === 'fixture.js').sha256); witnesses.push({ bytes: bytes.length, sha256: hash(bytes) }) }).catch(error => errors.push(String(error)))) })
    cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false }); await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'load' })
    await page.locator('[data-user-raycast-action="open"]').click(); await page.getByRole('button', { name: prepared.applicationOpenActions ? 'Open With Chosen App' : prepared.trashActions ? 'Move to Trash' : prepared.localOpenActions ? 'Open Local File' : prepared.finderActions ? 'Show in Finder' : prepared.shortcutActions || prepared.styleActions ? 'Run Current' : prepared.pushActions || prepared.popActions ? 'Push Current' : 'Open Website', exact: true }).waitFor(); await Promise.all(resources); assert.equal(witnesses.length, 1)
    if (prepared.staticSubmenu) {
      const manager = JSON.parse(readFileSync(join(root, 'manager-proof.json'), 'utf8')), tree = manager.messages.find(message => message.type === 'ready').root
      const visit = node => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : visit(child))], sections = visit(tree).filter(node => node.type === 'raycast-action-section')
      assert.deepEqual(sections.map(node => node.props.title), ['More', 'Older']); assert.ok(sections.every(node => !Object.hasOwn(node.props, 'actionEventId')))
      assert.deepEqual(visit(tree).filter(node => node.type === 'raycast-action').map(node => node.props.title), ['Open Website', 'Legacy Open', 'Browser Action', 'Legacy Browser', 'Callback Error'])
      proof.staticSubmenuProjection = { titles: sections.map(node => node.props.title), effectHandles: false, flattenedActionCount: 5 }; observations.push({ phase: 'static-grouping-projection', projection: proof.staticSubmenuProjection })
    }
    const button = title => page.getByRole('button', { name: title, exact: true })
    const metadata = () => page.locator('[aria-label="Detail Metadata"]')
    let expectedCalls = 0
    if (prepared.applicationOpenActions) { proof.applicationOpenActionFlow = await verifyApplicationOpenActionFlow(page, sample, snapshot, observations); expectedCalls = proof.applicationOpenActionFlow.fakeApplicationOpenRequests }
    else if (prepared.trashActions) { proof.trashActionFlow = await verifyTrashActionFlow(page, sample, snapshot, observations); expectedCalls = proof.trashActionFlow.fakeTrashRequests }
    else if (prepared.localOpenActions) { proof.localOpenActionFlow = await verifyLocalOpenActionFlow(page, sample, snapshot, observations); expectedCalls = proof.localOpenActionFlow.fakeFileOpenRequests }
    else if (prepared.finderActions) { proof.finderActionFlow = await verifyFinderActionFlow(page, sample, snapshot, observations); expectedCalls = proof.finderActionFlow.fakeFinderRequests }
    else if (prepared.styleActions) proof.actionStyleFlow = await verifyActionStyleFlow(page, sample, snapshot, observations)
    else if (prepared.shortcutActions) proof.shortcutActionFlow = await verifyShortcutActionFlow(page, sample, snapshot, observations)
    else if (prepared.popActions) proof.popActionFlow = await verifyPopActionFlow(page, sample, snapshot, observations)
    else if (prepared.pushActions) proof.pushActionFlow = await verifyPushActionFlow(page, sample, snapshot, observations)
    else {
    const initial = await sample(); validateState(initial, { route: new URL(url).pathname, mode: expectedMode, text: ['Website Actions', 'Callback Count', 'Not Called'] }); assert.equal(initial.activeHTML, false); assert.equal(initial.text.includes('example.invalid'), false)
    await button('Open Website').focus(); await button('Open Website').press('Enter'); await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending, undefined, plan.captureDeadline); assert.equal((await snapshot()).calls, 1); assert.equal(await button('Open Website').isDisabled(), true); assert.ok((await metadata().innerText()).includes('0'))
    await page.evaluate(() => document.querySelector('[aria-label="Extension Detail"] button').click()); assert.equal((await snapshot()).calls, 1); observations.push({ phase: 'pending-no-callback', state: await sample(), host: await snapshot() })
    await page.evaluate(() => window.fixtureProof.fail()); await page.getByRole('alert').filter({ hasText: 'Fixture Browser Unavailable' }).waitFor(); assert.equal(await button('Open Website').isEnabled(), true); assert.ok((await metadata().innerText()).includes('0')); observations.push({ phase: 'failed-retry-ready', state: await sample(), host: await snapshot() })
    expectedCalls = 1; let expectedCallbacks = 0
    for (const title of ['Open Website', 'Legacy Open', 'Browser Action', 'Legacy Browser']) {
      await button(title).focus(); await button(title).press('Space'); await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending, undefined, plan.captureDeadline); assert.equal((await snapshot()).calls, ++expectedCalls); assert.ok((await metadata().innerText()).includes(String(expectedCallbacks)))
      await page.evaluate(() => window.fixtureProof.succeed()); expectedCallbacks++; await page.waitForFunction(count => document.querySelector('[aria-label="Detail Metadata"]').textContent.includes(String(count)), expectedCallbacks); await waitForHostFunction(page, async count => { const messages = (await window.fixtureProof.snapshot()).messages.filter(message => message.type === 'outcome'); return messages.length === count && messages.at(-1)?.succeeded === true }, expectedCalls, plan.captureDeadline); assert.equal((await snapshot()).messages.at(-1).succeeded, true)
      observations.push({ phase: title, state: await sample(), host: await snapshot() })
    }
    await button('Callback Error').click(); await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending, undefined, plan.captureDeadline); assert.equal((await snapshot()).calls, ++expectedCalls); await page.evaluate(() => window.fixtureProof.succeed()); await page.getByRole('alert').filter({ hasText: 'Fixture callback rejected' }).waitFor(); await waitForHostFunction(page, async count => { const messages = (await window.fixtureProof.snapshot()).messages.filter(message => message.type === 'outcome'); return messages.length === count && messages.at(-1)?.succeeded === false }, expectedCalls, plan.captureDeadline); assert.equal((await snapshot()).calls, expectedCalls); assert.ok((await metadata().innerText()).includes('4')); observations.push({ phase: 'callback-error-no-effect-replay', state: await sample(), host: await snapshot() })
    // Capture the recovered, successful state, not the intentional error alert.
    await button('Open Website').click(); await waitForHostFunction(page, async () => (await window.fixtureProof.snapshot()).pending, undefined, plan.captureDeadline); expectedCalls++; await page.evaluate(() => window.fixtureProof.succeed()); await page.waitForFunction(() => document.querySelector('[aria-label="Detail Metadata"]').textContent.includes('5')); await waitForHostFunction(page, async count => { const messages = (await window.fixtureProof.snapshot()).messages.filter(message => message.type === 'outcome'); return messages.length === count && messages.at(-1)?.succeeded === true }, expectedCalls, plan.captureDeadline); await button('Open Website').focus()
    }
    const state = await sample(); validateState(state, { route: new URL(url).pathname, mode: expectedMode, text: prepared.applicationOpenActions ? ['Application Open Actions', 'simulated', 'Callback Count', 'Current', 'Root Mount'] : prepared.trashActions ? ['Trash Actions', 'simulated', 'Callback Count', 'Current', 'Root Mount'] : prepared.localOpenActions ? ['Local File Actions', 'simulated', 'Callback Count', 'Current', 'Root Mount'] : prepared.finderActions ? ['Finder Actions', 'simulated', 'Callback Count', 'Current', 'Root Mount'] : prepared.shortcutActions || prepared.styleActions ? ['Keyboard Actions', 'Callback Count', 'Current', 'Root Mount'] : prepared.popActions ? ['Return Callbacks', 'Callback Count', 'Current', 'Root Mount'] : prepared.pushActions ? ['Push Actions', 'Callback Count', 'Current', 'Root Mount'] : ['Website Actions', 'Callback Count', 'Open'] }); assert.deepEqual(errors, []); assert.deepEqual(requests, []); assert.deepEqual((await snapshot()).errors, [])
    const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64'); assert.deepEqual(pngDimensions(png), [3024, 1898]); assert.ok(png.length <= 8 * 1024 * 1024); save(output, 'open-actions-preview.png', png); proof.capture = { file: 'open-actions-preview.png', sha256: hash(png), bytes: png.length, pixels: pngDimensions(png), state, rendererGeometryEmulated: true }
    await page.evaluate(() => window.fixtureProof.closeOwner()); assert.equal(await page.evaluate(() => window.fixtureProof.stale()), true); assert.equal((await snapshot()).calls, expectedCalls); assert.equal((await snapshot()).cleanup, true); observations.push({ phase: 'owner-closed-stale-action-blocked', host: await snapshot() }); proof.captureChecksPassed = true
  } catch (error) { proof.failure = String(error) }
  finally {
    if (page) try { await page.evaluate(async () => { await window.fixtureProof.closeOwner(); window.openActionProof.dispose() }); proof.fixtureClosed = true } catch (error) { proof.cleanupFailure = String(error); proof.captureChecksPassed = false }
    clearTimeout(timer); await cdp?.detach().catch(error => errors.push(String(error))); await browser?.close().catch(error => errors.push(String(error))); check(scope); proof.captureChecksPassed = proof.captureChecksPassed && errors.length === 0 && requests.length === 0; proof.finishedAt = Date.now(); save(output, 'proof.json', proof)
  }
  console.log(JSON.stringify({ output, captureChecksPassed: proof.captureChecksPassed, failure: proof.failure, cleanupFailure: proof.cleanupFailure, cleanupPending: true })); if (!proof.captureChecksPassed) process.exitCode = 1
}

async function main() { const [mode, flag, input] = process.argv.slice(2); assert.ok(['prepare', 'capture'].includes(mode) && flag === '--evidence' && isAbsolute(input)); const root = realpathSync(input), scope = JSON.parse(readFileSync(join(root, 'scope.json'), 'utf8')); try { if (mode === 'prepare') await prepareOpenActionPreview(root, scope); else await captureOpenActionPreview(root, scope) } finally { stop() } }
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(error => { stop(); console.error(error); process.exitCode = 1 })
