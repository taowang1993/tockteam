import assert from 'node:assert/strict'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { EventEmitter, once } from 'node:events'
import test from 'node:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stopChildProcess } from '../scripts/process-cleanup.mjs'
// @ts-expect-error The proof-runner observation helpers are implemented in JavaScript.
import { hasOwnedChildRetired, observeOwnedChild, spawnOwnedChild, stopTrackedChild, watchTrackedChild } from '../scripts/trusted-raycast-process.mjs'
import { LauncherOverlayController, resolveLauncherBounds } from '../src/launcher-window-controller.ts'

test('owned inspector arms a real private Node child before its first entry side effect', {timeout:15000}, async context => {
  const { armInstalledBeforeEntry } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root=mkdtempSync(join(tmpdir(),'tocktutor-pre-entry-')),entry=join(root,'entry.cjs'),marker=join(root,'marker')
  writeFileSync(entry,`require('node:fs').writeFileSync(${JSON.stringify(marker)},String(globalThis.beforeEntry));`)
  const port=0,child: ChildProcess=process.platform==='win32'
    ? spawn(process.execPath,['--inspect-brk=127.0.0.1:0',entry],{detached:true,stdio:['ignore','pipe','pipe']})
    : spawnOwnedChild(process.execPath,['--inspect-brk=127.0.0.1:0',entry],{detached:true,stdio:['ignore','pipe','pipe']})
  const retire=process.platform==='win32'?undefined:watchTrackedChild(child)
  const cleanup=async()=>{if(retire){await retire(5000);assert.ok(hasOwnedChildRetired(child,{group:true}))}else await stopChildProcess(child)}
  context.after(async()=>{await cleanup();rmSync(root,{recursive:true,force:true})})
  const closed=new Promise(resolve=>child.once('close',(code,signal)=>resolve({code,signal})))
  assert.equal(existsSync(marker),false)
  assert.equal(await armInstalledBeforeEntry(child,port,"globalThis.beforeEntry = 'armed'; 'armed'",{signal:context.signal,onFailure:cleanup}),'armed')
  assert.deepEqual(await closed,{code:0,signal:null})
  if(retire)await cleanup()
  assert.equal(readFileSync(marker,'utf8'),'armed')
})

test('pre-entry arming accepts the owned inspector announcement buffered during observation', { timeout: 15000 }, async context => {
  const { armInstalledBeforeEntry } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root = mkdtempSync(join(tmpdir(), 'tocktutor-pre-entry-buffered-'))
  const entry = join(root, 'entry.cjs'), marker = join(root, 'marker')
  writeFileSync(entry, `require('node:fs').writeFileSync(${JSON.stringify(marker)}, String(globalThis.beforeEntry));`)
  const child: ChildProcess = spawnOwnedChild(process.execPath, ['--inspect-brk=127.0.0.1:0', entry], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  context.after(async () => {
    await stopTrackedChild(child)
    assert.ok(hasOwnedChildRetired(child, { group: true }))
    rmSync(root, { recursive: true, force: true })
  })
  const closed = new Promise(resolve => child.once('close', (code, signal) => resolve({ code, signal })))
  assert.ok(child.stderr)
  let bufferedStderr = ''
  while (!/Debugger listening on ws:\/\/127\.0\.0\.1:\d+\/[-a-f0-9]+\n/u.test(bufferedStderr)) {
    const [chunk] = await once(child.stderr, 'data', { signal: context.signal })
    bufferedStderr = (bufferedStderr + chunk).slice(-16000)
  }
  await observeOwnedChild(child)
  assert.equal(existsSync(marker), false)
  const signal = AbortSignal.any([context.signal, AbortSignal.timeout(3000)])
  const result = await armInstalledBeforeEntry(child, 0, "globalThis.beforeEntry = 'armed'; 'armed'", {
    signal, bufferedStderr, onFailure: () => stopTrackedChild(child),
  }).catch((error: unknown) => {
    throw new Error(`Buffered inspector arming failed: ${String(error)}`, { cause: error })
  })
  assert.equal(result, 'armed')
  assert.deepEqual(await closed, { code: 0, signal: null })
  assert.equal(readFileSync(marker, 'utf8'), 'armed')
})

test('a rejected pre-entry hook stops the paused child before disconnect can run the entry', {timeout:15000}, async context => {
  const { armInstalledBeforeEntry } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root=mkdtempSync(join(tmpdir(),'tocktutor-pre-entry-failure-')),entry=join(root,'entry.cjs'),marker=join(root,'marker')
  writeFileSync(entry,`require('node:fs').writeFileSync(${JSON.stringify(marker)},'must not run');`)
  const port=0,child: ChildProcess=process.platform==='win32'
    ? spawn(process.execPath,['--inspect-brk=127.0.0.1:0',entry],{detached:true,stdio:['ignore','pipe','pipe']})
    : spawnOwnedChild(process.execPath,['--inspect-brk=127.0.0.1:0',entry],{detached:true,stdio:['ignore','pipe','pipe']})
  const retire=process.platform==='win32'?undefined:watchTrackedChild(child)
  const cleanup=async()=>{if(retire){await retire(5000);assert.ok(hasOwnedChildRetired(child,{group:true}))}else await stopChildProcess(child)}
  context.after(async()=>{await cleanup();rmSync(root,{recursive:true,force:true})})
  await assert.rejects(armInstalledBeforeEntry(child,port,"(()=>{throw Error('refuse hook')})()",{signal:context.signal,onFailure:cleanup}),/placement hook failed/u)
  if(retire)assert.ok(hasOwnedChildRetired(child,{group:true}))
  assert.equal(existsSync(marker),false)
})

test('an unsuccessful stop leaves an unarmed entry paused until owned cleanup succeeds', {timeout:15000}, async context => {
  const { armInstalledBeforeEntry } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root=mkdtempSync(join(tmpdir(),'tocktutor-pre-entry-stop-')),entry=join(root,'entry.cjs'),marker=join(root,'marker')
  writeFileSync(entry,`require('node:fs').writeFileSync(${JSON.stringify(marker)},'must not run');`)
  const port=0,child: ChildProcess=process.platform==='win32'
    ? spawn(process.execPath,['--inspect-brk=127.0.0.1:0',entry],{detached:true,stdio:['ignore','pipe','pipe']})
    : spawnOwnedChild(process.execPath,['--inspect-brk=127.0.0.1:0',entry],{detached:true,stdio:['ignore','pipe','pipe']})
  const retire=process.platform==='win32'?undefined:watchTrackedChild(child)
  const cleanup=async()=>{if(retire){await retire(5000);assert.ok(hasOwnedChildRetired(child,{group:true}))}else await stopChildProcess(child)}
  context.after(async()=>{await cleanup();rmSync(root,{recursive:true,force:true})})
  await assert.rejects(armInstalledBeforeEntry(child,port,"(()=>{throw Error('refuse hook')})()",{signal:context.signal,onFailure:async()=>{throw Error('stop unavailable')}}),/stop unavailable/u)
  await new Promise(resolve=>setTimeout(resolve,50))
  assert.equal(child.exitCode,null)
  assert.equal(existsSync(marker),false)
})

test('inspector bind failure rejects immediately and requests owned cleanup', async () => {
  const { armInstalledBeforeEntry } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const stderr=new EventEmitter();let stopped=false
  const pending=armInstalledBeforeEntry({stderr},0,'must not evaluate',{onFailure:async()=>{stopped=true}})
  stderr.emit('data','Starting inspector on127.0.0.1:0 failed: address already in use')
  await assert.rejects(pending,/could not bind/u);assert.equal(stopped,true)
})

test('primary placement is installed before windows and moves a hidden window before show', async () => {
  const { installInstalledPrimaryPlacement } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const app=new EventEmitter(),bounds={x:1600,y:0,width:1280,height:840},primary={id:1,workArea:{x:0,y:33,width:1512,height:949}};let visible=false
  const window=Object.assign(new EventEmitter(),{id:7,setFocusable:()=>{},isFocusable:()=>false,isVisible:()=>visible,setPosition:(x:number,y:number)=>Object.assign(bounds,{x,y}),setBounds:(next:Partial<typeof bounds>)=>Object.assign(bounds,next),getBounds:()=>bounds,hide:()=>{visible=false},destroy:()=>{},show:()=>{visible=true},showInactive:()=>{visible=true}})
  const electron={app,BrowserWindow:{getAllWindows:()=>[]},screen:{getPrimaryDisplay:()=>primary,getDisplayMatching:()=>({id:bounds.x===0?1:2})}}
  try {
    let proof:any
    assert.deepEqual(installInstalledPrimaryPlacement(electron,(value:any)=>{proof=structuredClone(value)}),{armedBeforeWindows:true})
    app.emit('browser-window-created',{},window)
    assert.deepEqual(bounds,{x:0,y:33,width:1280,height:840})
    window.emit('ready-to-show')
    window.showInactive() // Deliberately emits no show event, as the actual inactive path did.
    assert.deepEqual(proof.windows[0].firstShow,{displayId:1,bounds:{x:0,y:33,width:1280,height:840}})
    visible=false
    assert.throws(()=>app.emit('browser-window-created',{}, {...window,isVisible:()=>true}),/visible before/u)
    assert.throws(()=>installInstalledPrimaryPlacement({...electron,BrowserWindow:{getAllWindows:()=>[window]}}),/before any window/u)
    bounds.width=1600;let destroyed=false
    assert.throws(()=>app.emit('browser-window-created',{}, {...window,destroy:()=>{destroyed=true}}),/frame does not fit/u)
    assert.equal(destroyed,true)
  } finally {delete (globalThis as Record<string,unknown>).__tocktutorInstalledPlacement}
})

test('primary placement preserves an already contained passive panel position', async () => {
  const { installInstalledPrimaryPlacement } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const app = new EventEmitter(), primary = { id: 1, workArea: { x: 0, y: 33, width: 1512, height: 949 } }
  const bounds = { x: 436, y: 428, width: 640, height: 160 }, expected = { ...bounds }
  let visible = false, focusable = true
  const window = Object.assign(new EventEmitter(), { id: 8,
    setFocusable: (value: boolean) => { focusable = value }, isFocusable: () => focusable, isVisible: () => visible,
    setPosition: (x: number, y: number) => Object.assign(bounds, { x, y }),
    setBounds: (next: Partial<typeof bounds>) => Object.assign(bounds, next), getBounds: () => bounds,
    hide: () => { visible = false }, destroy() {}, show: () => { visible = true }, showInactive: () => { visible = true },
  })
  const electron = { app, BrowserWindow: { getAllWindows: () => [] }, screen: { getPrimaryDisplay: () => primary, getDisplayMatching: () => primary } }
  try {
    installInstalledPrimaryPlacement(electron)
    app.emit('browser-window-created', {}, window)
    assert.deepEqual(bounds, expected, 'The proof guard must preserve the product panel position inside the authorized display')
    window.emit('ready-to-show')
    window.showInactive()
    assert.deepEqual(bounds, expected)
    assert.equal(focusable, false)
    visible = false
    bounds.x = 2000
    window.showInactive()
    assert.deepEqual(bounds, { ...expected, x: primary.workArea.x, y: primary.workArea.y })
  } finally { delete (globalThis as Record<string, unknown>).__tocktutorInstalledPlacement }
})

test('secondary native proof windows cannot take focus when the app shows them', async () => {
  const { installInstalledPrimaryPlacement } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const app=new EventEmitter(),primary={id:1,workArea:{x:0,y:33,width:1512,height:949}}
  const electron={app,BrowserWindow:{getAllWindows:()=>[]},screen:{getPrimaryDisplay:()=>primary,getDisplayMatching:()=>primary}}
  try {
    installInstalledPrimaryPlacement(electron)
    for(const id of [1,2]) {
      let focusable=true,visible=false,focused=false
      const bounds={x:0,y:33,width:840,height:720}
      const window=Object.assign(new EventEmitter(),{id,setFocusable:(value:boolean)=>{focusable=value},isFocusable:()=>focusable,isVisible:()=>visible,setPosition:()=>{},setBounds:(next:Partial<typeof bounds>)=>Object.assign(bounds,next),getBounds:()=>bounds,hide:()=>{},destroy:()=>{},show:()=>{visible=true;focused=focusable},showInactive:()=>{visible=true}})
      app.emit('browser-window-created',{},window);window.show()
      assert.equal(focusable,false);assert.equal(focused,false)
    }
  } finally {delete (globalThis as Record<string,unknown>).__tocktutorInstalledPlacement}
})

test('primary placement accepts a late ready event after a verified inactive show', async () => {
  const { installInstalledPrimaryPlacement } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const app=new EventEmitter(),primary={id:1,workArea:{x:0,y:33,width:1512,height:949}},bounds={x:0,y:33,width:840,height:720}
  let visible=false,destroyed=false,moves=0,proof:any
  const window=Object.assign(new EventEmitter(),{id:7,setFocusable:()=>{},isFocusable:()=>false,isVisible:()=>visible,setPosition:()=>{moves++},setBounds:(next:Partial<typeof bounds>)=>Object.assign(bounds,next),getBounds:()=>bounds,hide:()=>{visible=false},destroy:()=>{destroyed=true},show:()=>{visible=true},showInactive:()=>{visible=true}})
  const electron={app,BrowserWindow:{getAllWindows:()=>[]},screen:{getPrimaryDisplay:()=>primary,getDisplayMatching:()=>primary}}
  try {
    installInstalledPrimaryPlacement(electron,(value:any)=>{proof=structuredClone(value)})
    app.emit('browser-window-created',{},window);window.showInactive()
    const beforeReady=moves
    assert.doesNotThrow(()=>window.emit('ready-to-show'))
    assert.equal(moves,beforeReady);assert.equal(destroyed,false);assert.equal(proof.windows[0].readyToShow,true)
    bounds.x=1600
    assert.throws(()=>window.showInactive(),/primary display/u)
    assert.equal(destroyed,true)
  } finally {delete (globalThis as Record<string,unknown>).__tocktutorInstalledPlacement}
})

test('primary placement keeps a visible Launcher on the authorized display when shown again', async () => {
  const { installInstalledPrimaryPlacement } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const app = new EventEmitter()
  const primary = { id: 1, workArea: { x: 0, y: 33, width: 1512, height: 949 } }
  const secondary = { id: 2, workArea: { x: 1512, y: 33, width: 1920, height: 1047 } }
  let workArea = primary.workArea
  let bounds = { x: 0, y: 33, width: 750, height: 475 }
  let visible = false, destroyed = false
  const applied: (typeof bounds)[] = []
  const events = new EventEmitter()
  const window = Object.assign(events, {
    id: 7, webContents: Object.assign(new EventEmitter(), { id: 7, send: () => {} }),
    setFocusable: () => {}, isFocusable: () => false, isFocused: () => false, isVisible: () => visible,
    isDestroyed: () => destroyed, destroy: () => { destroyed = true; events.emit('closed') },
    setPosition: (x: number, y: number) => { bounds = { ...bounds, x, y } },
    setBounds: (next: Partial<typeof bounds>) => { bounds = { ...bounds, ...next }; applied.push(bounds) },
    getBounds: () => ({ ...bounds }), setAlwaysOnTop: () => {}, setVisibleOnAllWorkspaces: () => {},
    hide: () => { visible = false }, show: () => assert.fail('proof window should show inactive'),
    focus: () => assert.fail('proof window must stay inactive'),
    showInactive: () => { visible = true }, loadURL: async () => {},
  })
  const electron = { app, BrowserWindow: { getAllWindows: () => [] }, screen: {
    getPrimaryDisplay: () => primary, getDisplayMatching: (frame: typeof bounds) => frame.x >= secondary.workArea.x ? secondary : primary,
  } }
  const controller = new LauncherOverlayController({
    createWindow: () => { app.emit('browser-window-created', {}, window); return window },
    getDisplayWorkArea: () => workArea, globalShortcut: { register: () => false, unregister: () => {} },
    loadWindow: async () => {}, platform: 'darwin', showInactive: true, registerWindow: () => {},
  })
  let proof: any
  try {
    installInstalledPrimaryPlacement(electron, (value: any) => { proof = structuredClone(value) })
    await controller.show()
    const first = window.getBounds()
    workArea = secondary.workArea
    await controller.show()
    assert.equal(controller.getState().visible, true)
    assert.equal(destroyed, false)
    assert.deepEqual(applied, [resolveLauncherBounds(primary.workArea), first])
    assert.deepEqual(proof.windows[0].firstShow, { displayId: primary.id, bounds: first })
    assert.deepEqual(proof.windows[0].constrainedBounds, { requested: resolveLauncherBounds(secondary.workArea), applied: first })
    assert.throws(() => window.setBounds({ width: primary.workArea.width + 1 }), /frame does not fit the primary work area/u)
    assert.equal(destroyed, true)
    assert.equal(applied.length, 2, 'oversized bounds must never reach the native window')
  } finally {
    controller.dispose()
    delete (globalThis as Record<string, unknown>).__tocktutorInstalledPlacement
  }
})

test('installed placement accepts only a complete window and available screen inside the primary display', async () => {
  const { validateInstalledWindowPlacement } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const geometry = {left:116,top:71,width:1280,height:840,screen:{width:1512,height:982,availLeft:0,availTop:33,availWidth:1512,availHeight:949}}
  assert.deepEqual(validateInstalledWindowPlacement(geometry,[1512,982]),{left:116,top:71,width:1280,height:840})
  assert.throws(()=>validateInstalledWindowPlacement({...geometry,screen:{...geometry.screen,width:1920}},[1512,982]),/different display/u)
  assert.throws(()=>validateInstalledWindowPlacement({...geometry,screen:{...geometry.screen,availLeft:1512}},[1512,982]),/screen.*outside/u)
  for(const width of [NaN,0,1600]) assert.throws(()=>validateInstalledWindowPlacement({...geometry,width},[1512,982]),/incomplete|frame.*outside/u)
})

test('installed TockTutor proof refuses app preparation before direct main-display authorization', () => {
  const result = spawnSync(process.execPath, ['scripts/tocktutor-installed-proof.mjs'], { encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /direct human main-display authorization/u)
})

test('installed TockTutor proof rejects network/account scenes before app preparation', async () => {
  const { selectInstalledTockTutorSurfaces } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  assert.deepEqual(selectInstalledTockTutorSurfaces('reading,source').map((surface: { id: string }) => surface.id), ['reading','source'])
  for (const selection of ['marketplace','web-viewer','all']) assert.throws(() => selectInstalledTockTutorSurfaces(selection), /offline/u)
})

test('online scenes require a separate explicit opt-in and use only the selected recipes', async () => {
  const { selectInstalledTockTutorSurfaces } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  assert.deepEqual(selectInstalledTockTutorSurfaces('web-viewer,marketplace', { allowOnline: true }).map((surface: { id: string }) => surface.id), ['web-viewer','marketplace'])
  assert.throws(() => selectInstalledTockTutorSurfaces('web-viewer', { allowOnline: false }), /offline/u)
})

test('a later root build receipt requires an external digest and bounded output paths', async context => {
  const { readInstalledRootOutputs } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const { createHash } = await import('node:crypto')
  const root = mkdtempSync(join(tmpdir(),'tocktutor-output-receipt-'))
  context.after(()=>rmSync(root,{recursive:true,force:true}))
  const path = join(root,'build.json'), outputs = [{path:'dist/main.js',sha256:'a'.repeat(64)}, {path:'dist/user-raycast/third-party-notices/micromark@4.0.2.LICENSE',sha256:'c'.repeat(64)}]
  const put = (value: unknown) => { const bytes=JSON.stringify(value);writeFileSync(path,bytes);return createHash('sha256').update(bytes).digest('hex') }
  const digest = put({outputs})
  assert.deepEqual(readInstalledRootOutputs(path,digest),outputs)
  assert.throws(()=>readInstalledRootOutputs(path),/digest/u)
  assert.throws(()=>readInstalledRootOutputs(path,'b'.repeat(64)),/changed/u)
  for(const entry of [{path:'../private',sha256:'a'.repeat(64)},{path:'dist/../private',sha256:'a'.repeat(64)},{path:'dist/main.js',sha256:'invalid'}]) {
    const digest=put({outputs:[entry]});assert.throws(()=>readInstalledRootOutputs(path,digest),/output/u)
  }
})

test('a private installed copy preserves Framework-relative links and independent file contents', async context => {
  const { copyInstalledTockTutorBundle } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root = mkdtempSync(join(tmpdir(),'tocktutor-installed-copy-'))
  context.after(()=>rmSync(root,{recursive:true,force:true}))
  const source=join(root,'source'),target=join(root,'target')
  mkdirSync(join(source,'Versions/A'),{recursive:true})
  writeFileSync(join(source,'Versions/A/payload'),'original')
  symlinkSync('A',join(source,'Versions/Current'))
  await copyInstalledTockTutorBundle(source,target)
  assert.equal(readlinkSync(join(target,'Versions/Current')),'A')
  writeFileSync(join(target,'Versions/Current/payload'),'copy')
  assert.equal(readFileSync(join(source,'Versions/A/payload'),'utf8'),'original')
})

test('installed fixture admission rejects outside roots and files linked outside the recorded run', async context => {
  const { validateInstalledFixturePlan } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root=realpathSync(mkdtempSync('/tmp/tocktutor-main-display.noindex-')),outside=mkdtempSync(join(tmpdir(),'tocktutor-outside-'))
  context.after(()=>{rmSync(root,{recursive:true,force:true});rmSync(outside,{recursive:true,force:true})})
  mkdirSync(join(root,'vault'));writeFileSync(join(outside,'private.md'),'outside sentinel')
  const result={privateRoot:root,checksPassed:true,cleanupPassed:true},plan={privateRoot:root,fixtureRoot:outside,files:{'private.md':'a'.repeat(64)}}
  assert.throws(()=>validateInstalledFixturePlan(result,plan),/fixture.*(outside|escape)/iu)
  symlinkSync(join(outside,'private.md'),join(root,'vault/private.md'))
  assert.throws(()=>validateInstalledFixturePlan(result,{...plan,fixtureRoot:join(root,'vault')}),/fixture.*(outside|escape)/iu)
})

test('a private installed copy rejects a link to data outside the bundle before creating the copy', async context => {
  const { copyInstalledTockTutorBundle } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root=mkdtempSync(join(tmpdir(),'tocktutor-installed-copy-'))
  context.after(()=>rmSync(root,{recursive:true,force:true}))
  mkdirSync(join(root,'source'));writeFileSync(join(root,'outside'),'sentinel')
  symlinkSync('../outside',join(root,'source/link'))
  await assert.rejects(copyInstalledTockTutorBundle(join(root,'source'),join(root,'copy')),/link escapes/u)
  assert.equal(readFileSync(join(root,'outside'),'utf8'),'sentinel')
})

test('known native group ownership retains fast reparented members and cleans after root exit', async () => {
  const { collectInstalledProcesses, stopInstalledChild } = await import(new URL('../scripts/tocktutor-installed-proof.mjs', import.meta.url).href)
  const root={pid:10,parent:1,group:10,birth:'original',command:'owned'},helper={pid:11,parent:1,group:10,birth:'helper',command:'reparented helper'}
  const observed=new Map([['10:original',root]])
  assert.deepEqual(collectInstalledProcesses([root,helper],observed),[root,helper])
  const calls:unknown[]=[]
  await stopInstalledChild({pid:10,exitCode:1,signalCode:null},observed,[helper],async (...args:unknown[])=>{calls.push(args)})
  assert.equal(calls.length,1)
  const foreign={...root,birth:'reused',command:'foreign'}
  const old=new Map([['10:original',root]])
  assert.deepEqual(collectInstalledProcesses([foreign],old),[])
  await assert.rejects(stopInstalledChild({pid:10,exitCode:1,signalCode:null},old,[foreign],async()=>{throw Error('must not signal')}),/unowned.*group/iu)
})
