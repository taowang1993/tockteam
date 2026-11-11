// First-party AppKit readback and local-event proof; never posts global input.
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, closeSync, constants as fsConstants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'
import { build, stop } from 'esbuild'
import { userRaycastMacToolchain } from './user-raycast-applications-build.mjs'
import { hasOwnedChildRetired, spawnOwnedChild, watchTrackedChild } from './trusted-raycast-process.mjs'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'

const repo=resolve(import.meta.dirname,'..'),hash=b=>createHash('sha256').update(b).digest('hex'),read=p=>JSON.parse(readFileSync(p)),save=(p,x)=>writeFileSync(p,JSON.stringify(x,null,2)+'\n',{mode:0o600,flag:'wx'})
const exec=promisify(execFile)

export async function buildNativeMenuObserver(root){
  assert.ok(resolve(root)===root,'Observer build root must be canonical')
  const rootInfo=lstatSync(root,{bigint:true})
  assert.ok(rootInfo.isDirectory()&&!rootInfo.isSymbolicLink()&&rootInfo.uid===BigInt(process.getuid())&&(Number(rootInfo.mode)&0o077)===0,
    'Observer build root must be owned and private')
  assert.equal(realpathSync(root),root)
  const source=join(repo,'scripts/raycast-native-menu-observer.mm'),observer=join(root,'native-menu-observer.node')
  assert.throws(()=>lstatSync(observer,{bigint:true}),{code:'ENOENT'},'Observer output already exists')
  const sourceBytes=readFileSync(source),sourceSha256=hash(sourceBytes)
  const [compiler,sdk]=userRaycastMacToolchain(),headers=join(repo,'.stage/node-runtime/include/node')
  const args=['-arch',process.arch,'-mmacosx-version-min=12.0','-isysroot',sdk,'-std=c++17','-O2','-fobjc-arc','-Wall','-Wextra','-Werror',
    '-bundle','-undefined','dynamic_lookup','-I',headers,'-framework','AppKit','-framework','CoreGraphics',source,'-o',observer]
  const child=spawnOwnedChild(compiler+'++',args,{cwd:root,shell:false,detached:true,stdio:['ignore','pipe','pipe'],
    env:{...process.env,TMPDIR:root,CLANG_MODULE_CACHE_PATH:join(root,'clang-cache')}})
  const retire=watchTrackedChild(child)
  let diagnostics='',outputBytes=0,overflowFailure,rejectOverflow
  const overflow=new Promise((_,reject)=>{rejectOverflow=reject})
  const collect=chunk=>{
    outputBytes+=chunk.length
    if(outputBytes>1024*1024){overflowFailure??=new Error('Native menu observer compiler output exceeded its bound');rejectOverflow(overflowFailure)}
    else diagnostics+=chunk.toString('utf8')
  }
  child.stdout.on('data',collect);child.stderr.on('data',collect)
  const closed=new Promise((resolveClose,rejectClose)=>{
    child.once('error',rejectClose)
    child.once('close',(code,signal)=>resolveClose({code,signal}))
  })
  let timer,compileError
  try{
    const result=await Promise.race([closed,overflow,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Native menu observer compilation timed out')),60000)})])
    if(result.code!==0||result.signal!==null)throw new Error(`Native menu observer compiler failed (${result.code}, ${result.signal}): ${diagnostics}`)
  }catch(error){compileError=overflowFailure??error}
  finally{
    clearTimeout(timer)
    try{await retire(250)}catch(error){compileError=compileError?new AggregateError([compileError,error],'Observer compiler failed and retirement was incomplete'):error}
  }
  const compilerRetired=hasOwnedChildRetired(child,{group:true})
  if(!compilerRetired)compileError=compileError??new Error('Native menu observer compiler retirement was not verified')
  if(compileError)throw compileError
  assert.equal(hash(readFileSync(source)),sourceSha256,'Native menu observer source changed during compilation')
  chmodSync(observer,0o600)
  const before=lstatSync(observer,{bigint:true})
  assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===BigInt(process.getuid())&&(Number(before.mode)&0o077)===0,
    'Compiled observer must be an owned private regular file')
  assert.equal(realpathSync(observer),observer)
  const identity=stat=>['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>String(stat[key]))
  const fd=openSync(observer,fsConstants.O_RDONLY|fsConstants.O_NOFOLLOW|fsConstants.O_NONBLOCK)
  let bytes
  try{
    assert.deepEqual(identity(fstatSync(fd,{bigint:true})),identity(before))
    bytes=readFileSync(fd)
    assert.deepEqual(identity(fstatSync(fd,{bigint:true})),identity(before))
  }finally{closeSync(fd)}
  assert.deepEqual(identity(lstatSync(observer,{bigint:true})),identity(before))
  assert.ok(bytes.length>0&&bytes.length<=8*1024*1024,'Compiled observer exceeds its bounded size')
  return {path:observer,sha256:hash(bytes),bytes:bytes.length,sourceSha256,compilerRetired}
}

export function inspectFinderMenuObserver(path,expectedSha256,operation,appearance){
  const fs=process.getBuiltinModule('fs'),paths=process.getBuiltinModule('path'),crypto=process.getBuiltinModule('crypto'),modules=process.getBuiltinModule('module')
  const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
  if(typeof path!=='string'||!paths.isAbsolute(path)||paths.basename(path)!=='native-menu-observer.node')
    throw Error('Invalid private native menu observer path')
  if(typeof expectedSha256!=='string'||! /^[a-f0-9]{64}$/u.test(expectedSha256))throw Error('Invalid native menu observer digest')
  if(!['install','sample','inspect','restore'].includes(operation))throw Error('Native menu observer operation is not admitted')
  if(operation==='sample'&&appearance!=='dark'&&appearance!=='light')throw Error('Native menu sample appearance is not admitted')
  if(operation!=='sample'&&appearance!==undefined)throw Error('Unexpected native menu observer appearance')
  const before=fs.lstatSync(path,{bigint:true})
  if(!before.isFile()||before.isSymbolicLink()||before.uid!==BigInt(process.getuid())||(Number(before.mode)&0o077)!==0||before.size<=0n||before.size>8n*1024n*1024n)
    throw Error('Native menu observer must be an owned private regular file')
  if(fs.realpathSync(path)!==path)throw Error('Native menu observer path is not canonical')
  const fd=fs.openSync(path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK)
  let bytes
  try{
    const opened=fs.fstatSync(fd,{bigint:true});if(JSON.stringify(full(opened))!==JSON.stringify(full(before)))throw Error('Native menu observer identity changed')
    bytes=fs.readFileSync(fd)
    if(JSON.stringify(full(fs.fstatSync(fd,{bigint:true})))!==JSON.stringify(full(before)))throw Error('Native menu observer changed while reading')
  }finally{fs.closeSync(fd)}
  if(JSON.stringify(full(fs.lstatSync(path,{bigint:true})))!==JSON.stringify(full(before))||crypto.createHash('sha256').update(bytes).digest('hex')!==expectedSha256)
    throw Error('Native menu observer pin changed')
  const observer=modules.createRequire(process.execPath)(path)
  const descriptor=Object.getOwnPropertyDescriptor(observer,operation==='sample'?'sampleFinderArtwork':operation)
  if(!descriptor||typeof descriptor.value!=='function')throw Error('Pinned native menu observer operation is unavailable')
  const serialized=operation==='sample'?descriptor.value(appearance):descriptor.value()
  if(typeof serialized!=='string'||Buffer.byteLength(serialized)>131072)throw Error('Native menu observer result exceeded its bound')
  return {succeeded:true,pid:process.pid,executable:process.execPath,snapshot:JSON.parse(serialized)}
}
export function nativeMenuCases(){return[{name:'Base Command',key:'k',code:40,flags:1,eventId:'action-0'},{name:'Option Alternate',key:'k',code:40,flags:5,eventId:'action-1',alternate:true},...[
  ['Return','enter',36],['Backspace','delete',51],['Forward Delete','deleteforward',117],['Tab','tab',48],['Escape','escape',53],['Home','home',115],['End','end',119],['Page Up','pageup',116],['Page Down','pagedown',121],['Left Arrow','arrowleft',123],['Right Arrow','arrowright',124],['Down Arrow','arrowdown',125],['Up Arrow','arrowup',126],
].map(([name,key,code],index)=>({name,key,code,flags:1,eventId:'action-'+(index+2)}))]}

export async function prepareNativeMenuPreview(root,scope){
  assert.ok(Date.now()+15000<scope.workEnd)
  for(const pin of scope.sourceReadonlyPins)assert.equal(hash(readFileSync(pin.path)),pin.sha256)
  const scene=join(root,'native-menu-scene');mkdirSync(scene,{mode:0o700})
  const nativePath=join(repo,'dist/user-raycast/menu-native.node'),observerInfo=await buildNativeMenuObserver(root),observer=observerInfo.path
  const html='<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>Native Mac Menu Checks</title><style>body{margin:32px;background:#151515;color:#f5f5f5;font:16px -apple-system,sans-serif}h1{font-size:24px}li{margin:7px 0}p{color:#c4c4c4}pre{white-space:pre-wrap}</style></head><body data-proof-mode="isolated-native-menu"><h1>Native Mac Menu Checks</h1><p>Checking this app’s menu and local key events. No keys are sent to other apps.</p><div id="result">Waiting for Native Checks…</div></body></html>'
  writeFileSync(join(scene,'fixture.html'),html,{mode:0o600,flag:'wx'})
  const prepared={scene,deadline:Math.min(scope.captureEnd,scope.workEnd-30000),mode:'isolated-native-menu',nativePath,nativeSha256:hash(readFileSync(nativePath)),observer,observerSha256:observerInfo.sha256,observerBytes:observerInfo.bytes,observerSourceSha256:observerInfo.sourceSha256,observerCompilerRetired:observerInfo.compilerRetired,cases:nativeMenuCases(),files:[{name:'fixture.html',sha256:hash(Buffer.from(html))}],projectionMethod:'Actual first-party production native module and Desktop menu controller; process-local AppKit observer, native object readback and locally constructed, never posted, keyboard events. Inert first-party tree; no extension, global input, Accessibility, clipboard, account, full Desktop or installed claim.'}
  const main=`import assert from 'node:assert/strict';import{readFileSync,writeFileSync}from'node:fs';import{createHash}from'node:crypto';import{createRequire}from'node:module';import{app,BrowserWindow,nativeTheme}from'electron';import{createUserRaycastMacMenu}from'./src/user-raycast-mac-menu.ts';import{createUserRaycastDesktopMenu}from'./src/user-raycast-desktop-menu.ts';
const root=${JSON.stringify(root)},p=${JSON.stringify(prepared)},sha=b=>createHash('sha256').update(b).digest('hex'),delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function run(){await app.whenReady();nativeTheme.themeSource='dark';assert.ok(app.commandLine.hasSwitch('use-mock-keychain'));for(const [file,digest]of[[p.nativePath,p.nativeSha256],[p.observer,p.observerSha256]])assert.equal(sha(readFileSync(file)),digest);const window=new BrowserWindow({show:false,width:1512,height:949,focusable:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});window.webContents.setWindowOpenHandler(()=>({action:'deny'}));window.webContents.session.setPermissionRequestHandler((_w,_p,reply)=>reply(false));window.webContents.session.setPermissionCheckHandler(()=>false);await window.loadURL(${JSON.stringify(pathToFileURL(join(scene,'fixture.html')).href)});window.showInactive();
const proof={scope:p.projectionMethod,keys:[],events:[],errors:[],checksPassed:false,closed:false,restored:false},probe=createRequire(import.meta.url)(p.observer),owner={webContentsId:window.webContents.id};let native,controller;const snapshot=()=>JSON.parse(probe.inspect());
try{proof.observer=JSON.parse(probe.install());assert.deepEqual(snapshot().records,[]);controller=createUserRaycastDesktopMenu({createNative:(click,tracking)=>native=createUserRaycastMacMenu(p.nativePath,click,tracking),icon:()=>readFileSync(${JSON.stringify(join(repo,'assets/icons/16x16.png'))}),send:(actual,event)=>{assert.deepEqual(actual,owner);proof.events.push(event)},onError:error=>proof.errors.push(String(error))});
const items=p.cases.map(c=>({type:'raycast-menu-item',props:{title:c.name,actionEventId:c.eventId,shortcut:JSON.stringify({key:c.key,modifiers:c.flags===5?['cmd','opt']:['cmd']}),...(c.alternate?{isAlternate:true}:{})},children:[]}));items.push({type:'raycast-menu-separator',props:{},children:[]},{type:'raycast-menu-submenu',props:{title:'Nested Menu'},children:[{type:'raycast-menu-item',props:{title:'Nested Action',actionEventId:'action-20'},children:[]}]});
const message={type:'ready',sessionId:'native-fixture',extensionId:'native-menu-proof',revision:1,root:{type:'root',props:{},children:[{type:'raycast-menu-bar',props:{title:'TT Menu Proof',tooltip:'Owned Native Menu Verification'},children:items}]}};controller.accept(owner,message);await delay(100);proof.initial=snapshot();assert.equal(proof.initial.records.length,1);const initial=proof.initial.records[0];assert.equal(initial.title,'TT Menu Proof');assert.equal(initial.tooltip,'Owned Native Menu Verification');assert.equal(initial.menuAttached,true);assert.equal(initial.autoenablesItems,false);assert.ok(initial.length>=24&&initial.length<=240);assert.equal(initial.imagePresent,true);assert.equal(initial.rows[1].alternate,true);assert.ok(initial.rows[1].modifiers&524288);assert.equal(initial.rows.at(-1).children[0].title,'Nested Action');
for(const c of p.cases){const before=proof.events.length,actual=JSON.parse(probe.key(c.code,c.flags));const deadline=Date.now()+500;while(actual.handled&&proof.events.length===before&&Date.now()<deadline)await delay(10);const events=proof.events.slice(before);proof.keys.push({case:c,actual,events,passed:actual.handled&&events.length===1&&events[0].eventId===c.eventId&&events[0].kind==='menuAction'&&events[0].clickType==='left-click'});if(events.length===1)controller.accept(owner,{type:'outcome',extensionId:message.extensionId,sessionId:message.sessionId,revision:1,eventId:events[0].eventId,succeeded:true})}
const beforeInvalid=snapshot();assert.throws(()=>native.update('{}'),/Invalid native menu snapshot/);assert.deepEqual(snapshot(),beforeInvalid);proof.invalidSnapshotPreserved=true;
controller.accept(owner,{...message,type:'patch',revision:2,root:{...message.root,children:[{...message.root.children[0],props:{title:'Updated Native Menu',tooltip:'Updated Tooltip'},children:items.slice(0,2)}]}});proof.updated=snapshot();assert.equal(proof.updated.records.length,1);assert.equal(proof.updated.records[0].title,'Updated Native Menu');assert.equal(proof.updated.records[0].rows.length,2);
await delay(1500);proof.settled=snapshot();controller.accept(owner,{...message,type:'patch',revision:3,root:{...message.root,children:[{...message.root.children[0],props:{title:'',tooltip:'Native Interaction Proof'},children:items.slice(0,2)}]}});await delay(1500);proof.compact=snapshot();assert.equal(proof.compact.records.length,1);assert.equal(proof.compact.records[0].title,'');assert.equal(proof.compact.records[0].imagePresent,true);assert.equal(proof.compact.records[0].length,32);assert.equal(proof.compact.records[0].geometry.screenFrame.length,4);proof.checksPassed=proof.keys.every(x=>x.passed)&&proof.errors.length===0;
}catch(error){proof.failure=String(error)}finally{try{controller?.close();await delay(100);proof.afterClose=snapshot();assert.ok(proof.afterClose.records.every(x=>x.removed&&!x.windowVisible));const count=proof.events.length;proof.retiredKey=JSON.parse(probe.key(40,1));await delay(50);assert.equal(proof.events.length,count);proof.retiredCallbacksBlocked=true;proof.closed=true;proof.restoration=JSON.parse(probe.restore());proof.restored=proof.restoration.restored}catch(error){proof.cleanupFailure=String(error);proof.checksPassed=false}writeFileSync(root+'/native-proof.json',JSON.stringify(proof,null,2)+'\\n',{mode:0o600,flag:'wx'});await window.webContents.executeJavaScript('('+${JSON.stringify(`function(p){const host=document.getElementById('result');host.replaceChildren();const state=document.createElement('p');state.textContent=p.checksPassed?'Native Menu Checks Passed':'Native Menu Checks Need Attention';host.append(state);const list=document.createElement('ul');for(const row of p.keys){const li=document.createElement('li');li.textContent=row.case.name+': '+(row.passed?'Passed':'Failed')+' · Local Event';list.append(li)}host.append(list);const summary=document.createElement('p');summary.textContent='Native Menu Closed: '+p.closed+' · Observer Restored: '+p.restored;host.append(summary);document.body.dataset.checksPassed=String(p.checksPassed)}`)}+')('+JSON.stringify(proof)+')');}setTimeout(()=>app.quit(),Math.max(1,p.deadline-Date.now()));app.on('window-all-closed',()=>app.quit())}void run().catch(error=>{console.error(error);app.exit(1)});`
  const result=await build({stdin:{contents:main,resolveDir:repo,loader:'ts'},bundle:true,platform:'node',format:'esm',external:['electron'],write:false,metafile:true}).finally(()=>stop())
  writeFileSync(join(root,'entry.mjs'),result.outputFiles[0].contents,{mode:0o600,flag:'wx'});prepared.entrySha256=hash(result.outputFiles[0].contents);prepared.inputPins=Object.keys(result.metafile.inputs).filter(x=>x!=='<stdin>').map(x=>({path:resolve(repo,x),sha256:hash(readFileSync(resolve(repo,x)))}));save(join(root,'prepared.json'),prepared)
}

export async function captureNativeMenuPreview(root,scope){
  const prepared=read(join(root,'prepared.json')),plan=read(join(root,'capture-plan.json')),binding=resolvePlaywrightBinding(plan.playwrightModule),output=join(root,'unpublished');mkdirSync(output,{mode:0o700})
  const proof={scope:prepared.projectionMethod,owned:plan.owned,playwright:binding.proof,captures:[],themes:[],errors:[],requests:[],captureChecksPassed:false,managerClosed:false,publication:false};let browser,cdp
  try{for(const pin of [...scope.sourceReadonlyPins,...prepared.inputPins])assert.equal(hash(readFileSync(pin.path)),pin.sha256);assert.equal(hash(readFileSync(join(root,'entry.mjs'))),prepared.entrySha256);browser=await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint,{timeout:10000});const page=browser.contexts().flatMap(x=>x.pages()).find(x=>x.url()===pathToFileURL(join(prepared.scene,'fixture.html')).href);assert.ok(page);page.on('pageerror',e=>proof.errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')proof.errors.push(m.text())});page.setDefaultTimeout(15000);await page.waitForFunction(()=>document.body.dataset.checksPassed!==undefined);proof.native=read(join(root,'native-proof.json'));assert.equal(proof.native.closed,true);assert.equal(proof.native.restored,true);proof.managerClosed=true;cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false});const state=await page.evaluate(async()=>{await document.fonts.ready;return{geometry:[innerWidth,innerHeight,devicePixelRatio],route:location.pathname,mode:document.body.dataset.proofMode,colorScheme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,node:typeof window.require,text:document.body.innerText}});assert.deepEqual(state.geometry,[1512,949,2]);assert.equal(state.mode,prepared.mode);assert.equal(state.colorScheme,'dark');assert.equal(state.skin,null);assert.equal(state.node,'undefined');const bytes=await page.screenshot({type:'png',animations:'disabled',scale:'device'});assert.deepEqual(pngDimensions(bytes),[3024,1898]);writeFileSync(join(output,'native-menu-checks.png'),bytes,{mode:0o600,flag:'wx'});proof.captures.push({file:'native-menu-checks.png',sha256:hash(bytes),pixels:[3024,1898],state,geometryEmulated:true});assert.deepEqual(proof.errors,[]);assert.equal(proof.native.checksPassed,true,JSON.stringify(proof.native.keys.filter(x=>!x.passed)));proof.captureChecksPassed=true
  }catch(error){proof.failure=String(error);throw error}finally{await cdp?.detach().catch(()=>{});await browser?.close().catch(()=>{});save(join(output,'proof.json'),proof)}return proof
}
if(resolve(process.argv[1]??'')===import.meta.filename){const[operation,root]=process.argv.slice(2),scope=read(join(root,'scope.json'));try{if(operation==='capture')await captureNativeMenuPreview(root,scope);else throw Error('Use the authorized main-display supervisor')}finally{stop()}}
