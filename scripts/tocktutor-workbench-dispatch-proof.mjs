import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { lstat, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { realpathSync } from 'node:fs'
import { build, stop } from 'esbuild'
import { focusProofDescendants } from './trusted-raycast-focus-proof-client.ts'
import { stopChildProcess } from './process-cleanup.mjs'
import { buildTailwindCss } from './tailwind.mjs'

const repo = resolve(import.meta.dirname, '..')
const packageRoot = join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench')
const defaultScenarios = ['split-after-save-navigation', 'overwrite-after-read-navigation', 'valid-append']
const sourceDefaultScenario = 'source-default-canvas-base'
const availableScenarios = [...defaultScenarios, sourceDefaultScenario]
const deferred = `const gate = () => { let resolve; const promise = new Promise(done => { resolve = done }); return { promise, resolve } };
const gates = { read: gate(), save: gate() };
const vaults = [{ id:'vault:${'a'.repeat(64)}', generation:1 }, { id:'vault:${'e'.repeat(64)}', generation:2 }];
const files = new Map([['One.md','# One\\n'],['Two.md','# Two\\n'],['Three.md','# Three\\n'],['Existing.md','# Existing original\\n']]);
if (localStorage.getItem('tockteam.dispatch-proof.source-default') === 'enabled') {
 files.set('Canvas.canvas','{"nodes":[],"edges":[]}\\n');
 files.set('Tasks.base','views:\\n  - type: table\\n    name: Tasks\\n');
}
let activeVault = vaults[0], delayedRead = false, delayedSave = false, saveCalls = 0;
const ok = value => Promise.resolve({ ok:true, value });
const remote = { $on:() => () => {}, tocktutorWorkbench: {
 currentVault:() => ok({ displayPath:'~/Dispatch Fixture', generation:activeVault.generation, name:'Dispatch Fixture', vault:activeVault }),
 listTree:() => ok({ complete:true,cursor:null,entries:[...files].map(([path,content])=>({kind:'document',path,revision:'file:${'b'.repeat(64)}',size:content.length})),generation:activeVault.generation,scan:{entries:files.size},truncated:false,truncationReason:null,warnings:[] }),
 openDocument:async (path,vault) => { if(path==='Existing.md' && delayedRead) { delayedRead=false; window.proof.readStarted=true; const result=await gates.read.promise; return result } return {ok:true,value:{content:files.get(path)??'',digest:'sha256:${'d'.repeat(64)}',generation:vault.generation,path,revision:'file:${'b'.repeat(64)}'}} },
 readDraft:({expectedVault})=>ok({draft:null,generation:expectedVault.generation}), saveDraft:({expectedVault})=>ok({generation:expectedVault.generation}), clearDraft:({expectedVault})=>ok({generation:expectedVault.generation}),
 saveDocument:async request=>{ saveCalls++; if(delayedSave){delayedSave=false;window.proof.saveStarted=true;await gates.save.promise} files.set(request.path,request.content); return {ok:true,value:{generation:request.expectedVault.generation,path:request.path,revision:'file:${'c'.repeat(64)}',snapshotId:'dispatch-proof',status:'saved'}} },
 createDocument:({path,content,expectedVault})=>{files.set(path,content);return ok({generation:expectedVault.generation,path,revision:'file:${'c'.repeat(64)}',status:'created'})},
 outline:({path,expectedVault})=>ok({generation:expectedVault.generation,path,headings:[]}),
 links:({path,expectedVault})=>ok({generation:expectedVault.generation,path,backlinks:[],outgoing:[],complete:true,truncated:false,warnings:[]}),
 }};
window.proof={files,gates,vaults,remote,get saveCalls(){return saveCalls},delayRead(){delayedRead=true},delaySave(){delayedSave=true},setVault(vault){activeVault=vault},readStarted:false,saveStarted:false,dispatch:null,pendingResult:null};
function Fixture(){ const [path,setPath]=React.useState(location.pathname); window.proof.navigate=(next)=>{history.pushState({},'',next);setPath(next)}; React.useEffect(()=>{const pop=()=>setPath(location.pathname);window.addEventListener('popstate',pop);return()=>window.removeEventListener('popstate',pop)},[]); const renderSlot=(name,owner)=>{if(name==='tockteam.tocktutor.workbench.native-actions')window.proof.dispatch=owner.handleDispatch;return null}; return <TockTutorRoute location={{pathname:path,search:'',hash:''}} remote={remote} navigate={window.proof.navigate} renderSlot={renderSlot}/> }
createRoot(document.querySelector('main')).render(<Fixture/>);`

const fixture = `import React from 'react'; import {createRoot} from 'react-dom/client'; import {TockTutorRoute} from './src/route.tsx';\n${deferred}`

function processCensus() {
  const output=execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000})
  const rows=output.split(/\r?\n/u).flatMap(line=>{
    const match=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    return match?[{pid:Number(match[1]),ppid:Number(match[2]),pgid:Number(match[3]),startedAt:match[4],command:match[5]}]:[]
  })
  assert.ok(rows.length>0,'The process census must return parseable process identities')
  return rows
}

const processIdentity = row => `${row.pid}:${row.pgid}:${row.startedAt}`

function parseArgs(args) {
  const options = { evidence: undefined, timeout: 60000, scenarios: defaultScenarios }
  for (let i = 0; i < args.length; i++) {
    const value = args[i]
    if (value === '--evidence') options.evidence = args[++i]
    else if (value === '--timeout') options.timeout = Number(args[++i])
    else if (value === '--scenario') options.scenarios = (args[++i] ?? '').split(',').filter(Boolean)
    else if (value === '--help') return { help: true }
    else throw new Error(`Unknown argument: ${value}`)
  }
  assert.ok(Number.isSafeInteger(options.timeout) && options.timeout >= 1000 && options.timeout <= 300000, 'Timeout must be 1000..300000 ms')
  assert.ok(options.scenarios.length > 0 && options.scenarios.every(name => availableScenarios.includes(name)), 'Use supported scenario names')
  if (options.evidence !== undefined) {
    const evidence=resolve(options.evidence), parent=realpathSync.native(dirname(evidence))
    const roots=[tmpdir(),'/tmp','/private/tmp'].map(path=>realpathSync.native(path))
    assert.ok(isAbsolute(options.evidence) && roots.some(root=>{const rel=relative(root,parent);return rel===''||rel!== '..'&&!rel.startsWith(`..${sep}`)&&!isAbsolute(rel)}), 'Evidence must be a fresh directory under an approved temporary root')
    assert.ok(evidence!==parent&&resolve(evidence)===evidence,'Evidence must name a new child directory')
    assert.ok(evidence!==repo&&!evidence.startsWith(`${repo}/`),'Evidence must be outside the repository')
  }
  return options
}

const stateExpression = `async page=>JSON.stringify(await page.evaluate(()=>{const root=document.querySelector('.tocktutor-workbench');const seat=root?.querySelector('[data-pane-id]');const editor=seat?.querySelector('.cm-content, .ProseMirror, section[aria-label="Reading View"]');const mode=editor?.matches('.cm-content')?'source':editor?.matches('.ProseMirror')?'live-preview':editor?'reading':null;const leaf=decodeURIComponent(location.pathname).split('/').at(-1);const selected=Array.from(document.querySelectorAll('button')).find(button=>button.title===leaf&&button.getBoundingClientRect().x>280&&button.getBoundingClientRect().y<40);return {geometry:[innerWidth,innerHeight,devicePixelRatio],colorScheme:getComputedStyle(document.documentElement).colorScheme,inlineColorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,route:decodeURIComponent(location.pathname),phase:root?.getAttribute('data-phase')??null,panes:root?.querySelectorAll('[data-pane-id]').length??0,seatId:seat?.getAttribute('data-pane-id')??null,mode,tab:selected?.title??null,unsaved:selected?.innerText?.trim().startsWith('•')??false,headings:editor?Array.from(editor.querySelectorAll('h1,h2,h3')).map(node=>node.innerText):[],source:editor?.innerText??null,text:root?.innerText??''}}))`

function sourceDefaultStateExpression(settingsKey, session) {
  return `async page=>JSON.stringify(await page.evaluate(()=>{const root=document.querySelector('.tocktutor-workbench');const path=decodeURIComponent(location.pathname.slice('/tocktutor/'.length));const status=Array.from(root?.querySelectorAll('.tocktutor-statusbar span')??[]).map(node=>node.textContent?.trim());const label=status.find(value=>value==='Reading'||value==='Live Preview'||value==='Source')??null;const mode=label==='Reading'?'reading':label==='Source'?'source':label==='Live Preview'?'live-preview':null;const leaf=path.split('/').at(-1);const selected=Array.from(document.querySelectorAll('button')).find(button=>button.title===leaf&&button.getBoundingClientRect().x>280&&button.getBoundingClientRect().y<40);const canvasRegion=root?.querySelector('[role="region"][aria-label="Canvas Board"]');const canvasToolbar=root?.querySelector('[role="toolbar"][aria-label="Canvas Actions"]');const baseRegion=root?.querySelector('section[aria-label="Executable Base"]');const sourceEditor=root?.querySelector('.cm-content');const readingView=root?.querySelector('section[aria-label="Reading View"]');const visible=node=>!!node&&node.getBoundingClientRect().width>0&&node.getBoundingClientRect().height>0&&getComputedStyle(node).visibility==='visible';const settings=JSON.parse(localStorage.getItem(${JSON.stringify(settingsKey)})??'{}');const errors=JSON.parse(sessionStorage.getItem(${JSON.stringify(session)})??'[]');return {geometry:[innerWidth,innerHeight,devicePixelRatio],colorScheme:getComputedStyle(document.documentElement).colorScheme,inlineColorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,route:decodeURIComponent(location.pathname),path,phase:root?.getAttribute('data-phase')??null,documentKind:/\\.canvas$/iu.test(path)?'canvas':/\\.base$/iu.test(path)?'base':'markdown',mode,tab:selected?.title??null,canvasRegionVisible:visible(canvasRegion),canvasToolbarVisible:visible(canvasToolbar),baseRegionVisible:visible(baseRegion),sourceEditorVisible:visible(sourceEditor),readingViewVisible:visible(readingView),settingsDefaultEditingMode:settings.defaultEditingMode??null,storedContent:window.proof.files.get(path)??null,text:root?.innerText??'',runtimeErrors:errors}}))`
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) { console.log('Usage: node scripts/tocktutor-workbench-dispatch-proof.mjs [--evidence /tmp/owned-dir] [--timeout 60000] [--scenario split-after-save-navigation,overwrite-after-read-navigation,valid-append,source-default-canvas-base]'); return }
  const sourceDefaultRun = options.scenarios.includes(sourceDefaultScenario)
  const ownedRoot = options.evidence ? resolve(options.evidence) : await mkdtemp(join(tmpdir(), 'tocktutor-dispatch-proof-'))
  if (options.evidence) await mkdir(ownedRoot,{mode:0o700})
  const ownedStat=await lstat(ownedRoot)
  assert.ok(ownedStat.isDirectory()&&!ownedStat.isSymbolicLink()&&ownedStat.uid===process.getuid()&&(ownedStat.mode&0o777)===0o700,'Evidence directory must be owned, nonsymlinked, and mode 0700')
  const session = `tocktutor-dispatch-${process.pid}`
  const sourceSettingsKey = `tocktutor.settings.v1.vault:${'a'.repeat(64)}`
  const sourceWorkbenchStateKey = `tocktutor.workbench.v1.vault:${'a'.repeat(64)}`
  const baseline = processCensus()
  const rootProcess = baseline.find(row=>row.pid===process.pid)
  const observed = new Map()
  const observe = () => {
    const rows = processCensus()
    for (const root of rows.filter(row => row.command.includes(session))) for (const row of [root, ...focusProofDescendants(rows, root.pid)]) observed.set(processIdentity(row), row)
    return rows.filter(row=>row.command.includes(session)).length
  }
  const cli = async (...args) => {
    const child = spawn('playwright-cli', [`-s=${session}`, ...args], { cwd:ownedRoot, env:process.env, detached:true, stdio:['ignore','pipe','pipe'] })
    let stdout='', stderr='', timedOut=false
    child.stdout.setEncoding('utf8').on('data',chunk=>{stdout+=chunk})
    child.stderr.setEncoding('utf8').on('data',chunk=>{stderr+=chunk})
      const closed = new Promise((resolveClose,rejectClose)=>{child.once('error',rejectClose);child.once('close',(code,signal)=>code===0?resolveClose():rejectClose(new Error(`playwright-cli failed (${code ?? signal}): ${stdout}${stderr}`)))})
    const timer=setTimeout(()=>{timedOut=true;void stopChildProcess(child,250,500).catch(()=>{})},options.timeout)
    try { await closed } finally { clearTimeout(timer) }
    if(timedOut) throw new Error(`playwright-cli timed out after ${options.timeout}ms`)
    observe()
    await writeFile(join(ownedRoot, 'playwright-output.txt'), stdout + stderr, { flag: 'a', mode: 0o600 })
    if (stdout.includes('### Error')) throw new Error(stdout)
    return stdout
  }
  let server, stopped = false, browserOpened = false
  const result = { rootPid:process.pid, rootProcessGroup:rootProcess?.pgid??null, session, evidence:ownedRoot, scenarios:options.scenarios, geometry:[1512,949,2], theme:'dark', skin:null, screenshot:null, ...(sourceDefaultRun ? { screenshots:[] } : {}), states:[], cleanup:{verified:false,remaining:[]} }
  console.log(JSON.stringify({ event:'proof-start', rootPid:process.pid, session, evidence:ownedRoot }))
  try {
    await writeFile(join(ownedRoot, 'playwright.json'), JSON.stringify({ browser:{browserName:'chromium',launchOptions:{channel:'chromium',headless:true,args:['--use-mock-keychain']},contextOptions:{viewport:{width:1512,height:949},deviceScaleFactor:2,colorScheme:'dark'}} }), {mode:0o600,flag:'wx'})
    const css = await buildTailwindCss(repo,[{base:packageRoot,pattern:'src/**/*.{ts,tsx}',negated:false}])
    const themeSource = await readFile(join(repo,'.stage/dsh-runtime/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js'),'utf8')
    const themeSheets = [...themeSource.matchAll(/^\s*var \w+_css_default = (".*");$/gm)].map(([,literal])=>JSON.parse(literal))
    assert.equal(themeSheets.length,6,'Load all six pinned DSH theme sheets')
    let js
    const html = `<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>${themeSheets.join('\n')}</style><style>${css}</style></head><body data-ds-dark-theme style="margin:0"><main style="box-sizing:border-box;height:100vh;padding-top:40px"></main><script type="module" src="/fixture.js"></script></body></html>`
    server = createServer((request,response)=>{ if(request.url==='/fixture.js'){response.setHeader('Content-Type','text/javascript');response.end(js);return} response.setHeader('Content-Type','text/html');response.end(html) })
    const built = await build({stdin:{contents:fixture,resolveDir:packageRoot,loader:'tsx'},bundle:true,format:'esm',platform:'browser',write:false,loader:{'.svg':'dataurl','.woff2':'dataurl'}})
    js = built.outputFiles[0].contents
    stop(); stopped=true
    await new Promise((resolveListen,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolveListen)})
    await cli('open',`http://127.0.0.1:${server.address().port}/tocktutor/One.md`,`--config=${join(ownedRoot,'playwright.json')}`)
    browserOpened=true
    assert.ok(observe()>0,'The owned Playwright browser must be visible in the process census')
    await cli('run-code',`async page => {
      await page.addInitScript(({key})=>{const read=()=>{try{return JSON.parse(sessionStorage.getItem(key)??'[]')}catch{return []}};const record=entry=>{const entries=read();entries.push({...entry,at:new Date().toISOString(),url:location.pathname});sessionStorage.setItem(key,JSON.stringify(entries))};addEventListener('error',event=>record({type:'error',message:event.message,source:event.filename,line:event.lineno}));addEventListener('unhandledrejection',event=>record({type:'unhandledrejection',message:String(event.reason)}));const original=console.error.bind(console);console.error=(...args)=>{record({type:'console.error',message:args.map(String).join(' ')});original(...args)}},{key:${JSON.stringify(session)}});
      ${sourceDefaultRun ? `await page.addInitScript(({settingsKey,workbenchStateKey,fixtureKey})=>{localStorage.setItem(settingsKey,JSON.stringify({defaultEditingMode:'source'}));localStorage.removeItem(workbenchStateKey);localStorage.setItem(fixtureKey,'enabled')},{settingsKey:${JSON.stringify(sourceSettingsKey)},workbenchStateKey:${JSON.stringify(sourceWorkbenchStateKey)},fixtureKey:'tockteam.dispatch-proof.source-default'});` : ''}
      await page.reload({waitUntil:'domcontentloaded'});
      const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor();
      const showFiles=page.getByRole('button',{name:'Show Files',exact:true});if(await showFiles.isVisible())await showFiles.click();
      await page.getByRole('button',{name:'Three.md',exact:true}).waitFor();
      await page.waitForFunction(()=>typeof window.proof.dispatch==='function');
      await page.locator(${JSON.stringify(sourceDefaultRun ? '.tocktutor-workbench .cm-content:visible' : '.tocktutor-workbench .ProseMirror:visible')}).first().waitFor();
      const state=await page.evaluate(()=>{const root=document.querySelector('.tocktutor-workbench');const seat=root?.querySelector('[data-pane-id]');const editor=seat?.querySelector('.cm-content, .ProseMirror, section[aria-label="Reading View"]');const mode=editor?.matches('.cm-content')?'source':editor?.matches('.ProseMirror')?'live-preview':editor?'reading':null;const selected=Array.from(document.querySelectorAll('button')).find(button=>button.title==='One.md'&&button.getBoundingClientRect().x>280&&button.getBoundingClientRect().y<40);return {geometry:[innerWidth,innerHeight,devicePixelRatio],theme:getComputedStyle(document.documentElement).colorScheme,inlineColorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,route:decodeURIComponent(location.pathname),panes:root?.querySelectorAll('[data-pane-id]').length??0,seatId:seat?.dataset.paneId??null,mode,tab:selected?.title??null,headings:editor?Array.from(editor.querySelectorAll('h1,h2,h3')).map(node=>node.innerText):[]}});
      const expectedInitialMode=${JSON.stringify(sourceDefaultRun ? 'source' : 'live-preview')};const expectedHeadings=${JSON.stringify(sourceDefaultRun ? [] : ['One'])};
      if(JSON.stringify(state.geometry)!=='[1512,949,2]'||state.theme!=='dark'||state.inlineColorScheme!=='dark'||state.rootSkin!==null||state.bodySkin!==null||state.route!=='/tocktutor/One.md'||state.panes!==1||state.mode!==expectedInitialMode||state.seatId===null||state.tab!=='One.md'||JSON.stringify(state.headings)!==JSON.stringify(expectedHeadings))throw Error('Initial rendered route/theme/editor state mismatch: '+JSON.stringify(state));
      if(errors.length)throw Error('Browser errors: '+errors.join('; '));
    }`)
    const initial = await snapshotStateAfter(cli)
    if (!sourceDefaultRun) result.states.push({name:'initial',...initial})
    if (sourceDefaultRun) {
      const captureSourceDefaultState = async (name, expected) => {
        const state = extractJSON(await cli('run-code',sourceDefaultStateExpression(sourceSettingsKey,session)))
        assert.deepEqual(state.geometry,[1512,949,2],`${name}: viewport and DPR`)
        assert.equal(state.colorScheme,'dark',`${name}: computed color scheme`)
        assert.equal(state.inlineColorScheme,'dark',`${name}: inline color scheme`)
        assert.equal(state.rootSkin,null,`${name}: root skin`)
        assert.equal(state.bodySkin,null,`${name}: body skin`)
        assert.equal(state.route,`/tocktutor/${expected.path}`,`${name}: route`)
        assert.equal(state.path,expected.path,`${name}: decoded content path`)
        assert.equal(state.phase,'ready',`${name}: ready phase`)
        assert.equal(state.documentKind,expected.kind,`${name}: document kind`)
        assert.equal(state.mode,expected.mode,`${name}: editor mode`)
        assert.equal(state.settingsDefaultEditingMode,'source',`${name}: persisted Source preference`)
        assert.equal(state.storedContent,expected.content,`${name}: fixture content`)
        assert.equal(state.canvasRegionVisible,expected.canvasRegion,`${name}: Canvas Board visibility`)
        assert.equal(state.canvasToolbarVisible,expected.canvasToolbar,`${name}: Canvas Actions visibility`)
        assert.equal(state.baseRegionVisible,expected.baseRegion,`${name}: Executable Base visibility`)
        assert.equal(state.sourceEditorVisible,expected.kind==='markdown',`${name}: Source editor visibility`)
        assert.deepEqual(state.runtimeErrors,[],`${name}: runtime errors`)
        const screenshotPath=join(ownedRoot,`workbench-${name}.png`)
        assert.ok(screenshotPath.startsWith(`${ownedRoot}${sep}`),'Screenshot path must remain under the owned temporary evidence directory')
        await cli('run-code',`async page=>{await page.screenshot({path:${JSON.stringify(screenshotPath)},scale:'device'})}`)
        const bytes=await readFile(screenshotPath)
        assert.equal(bytes.toString('ascii',12,16),'IHDR',`${name}: PNG signature`)
        const pixels=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)]
        assert.deepEqual(pixels,[3024,1898],`${name}: screenshot dimensions`)
        result.screenshots.push({name,path:screenshotPath,sha256:createHash('sha256').update(bytes).digest('hex'),pixels})
        result.states.push({name,...state})
        return state
      }
      const sourceInitial=await captureSourceDefaultState('markdown-source',{path:'One.md',kind:'markdown',mode:'source',content:'# One\n',canvasRegion:false,canvasToolbar:false,baseRegion:false})
      result.states[0]={name:'initial',...sourceInitial}
      await cli('run-code',`async page=>{await page.getByRole('button',{name:'Search Notes',exact:true}).click();await page.getByRole('dialog',{name:'Search Notes'}).waitFor({state:'visible'});await page.getByRole('button',{name:'Commands',exact:true}).click();await page.getByRole('dialog',{name:'Command Palette'}).waitFor({state:'visible'});await page.getByRole('option',{name:'New Canvas',exact:true}).click();const dialog=page.getByRole('dialog',{name:'New Canvas'});await dialog.getByRole('textbox',{name:'Canvas Path'}).fill('Created.canvas');await dialog.getByRole('button',{name:'New Canvas',exact:true}).click();await page.waitForFunction(()=>decodeURIComponent(location.pathname)==='/tocktutor/Created.canvas')}`)
      await captureSourceDefaultState('palette-created-canvas',{path:'Created.canvas',kind:'canvas',mode:'reading',content:'{"nodes":[],"edges":[]}\n',canvasRegion:true,canvasToolbar:true,baseRegion:false})
      await cli('run-code',`async page=>{await page.getByRole('button',{name:'Canvas.canvas',exact:true}).click({button:'right'});await page.getByRole('menuitem',{name:'Open in New Tab',exact:true}).click();await page.waitForFunction(()=>decodeURIComponent(location.pathname)==='/tocktutor/Canvas.canvas')}`)
      await captureSourceDefaultState('files-existing-canvas',{path:'Canvas.canvas',kind:'canvas',mode:'reading',content:'{"nodes":[],"edges":[]}\n',canvasRegion:true,canvasToolbar:true,baseRegion:false})
      await cli('run-code',`async page=>{await page.getByRole('button',{name:'Tasks.base',exact:true}).click({button:'right'});await page.getByRole('menuitem',{name:'Open in New Tab',exact:true}).click();await page.waitForFunction(()=>decodeURIComponent(location.pathname)==='/tocktutor/Tasks.base')}`)
      await captureSourceDefaultState('files-existing-base',{path:'Tasks.base',kind:'base',mode:'reading',content:'views:\n  - type: table\n    name: Tasks\n',canvasRegion:false,canvasToolbar:false,baseRegion:true})
    }
    if (options.scenarios.includes('split-after-save-navigation')) {
      await cli('run-code',`async page=>{ await page.locator('.tocktutor-workbench [data-pane-id] .ProseMirror:visible').first().fill('One edited in browser'); const state=await page.evaluate(()=>{const seat=document.querySelector('.tocktutor-workbench [data-pane-id]');const editor=seat?.querySelector('.cm-content, .ProseMirror');const active=Array.from(document.querySelectorAll('button')).find(button=>button.title==='One.md'&&button.getBoundingClientRect().x>280&&button.getBoundingClientRect().y<40);return {route:decodeURIComponent(location.pathname),seatId:seat?.dataset.paneId??null,mode:editor?.matches('.ProseMirror')?'live-preview':editor?.matches('.cm-content')?'source':'unknown',tab:active?.title??null,unsaved:active?.innerText?.trim().startsWith('•')??false}});if(state.mode!=='live-preview'||state.tab!=='One.md'||state.unsaved!==true)throw Error('Dirty editor state mismatch: '+JSON.stringify(state));await page.evaluate(value=>{window.proof.dirtyState=value},state);await page.evaluate(()=>{window.proof.delaySave();window.proof.pendingResult=window.proof.dispatch({kind:'protocol',operationId:'proof-split',request:{action:'open',file:'Two.md',paneType:'split'}})}); await page.waitForFunction(()=>window.proof.saveStarted); }`)
      const dirtyState = extractJSON(await cli('run-code',`async page=>JSON.stringify(await page.evaluate(()=>window.proof.dirtyState))`))
      result.states.push({name:'dirty-before-split',...dirtyState})
      await cli('run-code',`async page=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.getByRole('button',{name:'Three.md',exact:true}).click();await page.evaluate(()=>window.proof.gates.save.resolve());await page.waitForURL(url=>decodeURIComponent(url.pathname)==='/tocktutor/Three.md');await page.waitForTimeout(100);const outcome=await page.evaluate(async()=>({result:await window.proof.pendingResult,two:window.proof.files.get('Two.md'),three:window.proof.files.get('Three.md')}));if(outcome.result!=='stale')throw Error('Superseded split dispatch result: '+outcome.result);if(outcome.two!=='# Two\\n'||outcome.three!=='# Three\\n')throw Error('Stale split changed fixture bytes');if(errors.length)throw Error('Browser errors: '+errors.join('; '));}`)
      const state = await snapshotStateAfter(cli)
      assert.equal(state.route,'/tocktutor/Three.md'); assert.equal(state.panes,1); assert.equal(state.mode,'live-preview'); assert.equal(state.tab,'Three.md'); assert.deepEqual(state.headings,['Three'])
      result.states.push({name:'split-after-save-navigation',...state})
    }
    if (options.scenarios.includes('overwrite-after-read-navigation')) {
      await cli('run-code',`async page=>{const path=await page.evaluate(()=>location.pathname);if(path!=='/tocktutor/One.md'){await page.getByRole('button',{name:'One.md',exact:true}).click();await page.waitForURL(url=>decodeURIComponent(url.pathname)==='/tocktutor/One.md')}}`)
      await cli('run-code',`async page=>{await page.evaluate(()=>{window.proof.delayRead();window.proof.pendingResult=window.proof.dispatch({kind:'protocol',operationId:'proof-overwrite',request:{action:'new',file:'Existing.md',content:'# Stale replacement\\n',ifExists:'overwrite'}})});await page.waitForFunction(()=>window.proof.readStarted);}`)
      await cli('run-code',`async page=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});await page.getByRole('button',{name:'Three.md',exact:true}).click();await page.waitForURL(url=>decodeURIComponent(url.pathname)==='/tocktutor/Three.md');await page.evaluate(()=>{window.proof.gates.read.resolve({ok:true,value:{content:'# Existing original\\n',digest:'sha256:${'d'.repeat(64)}',generation:1,path:'Existing.md',revision:'file:${'b'.repeat(64)}'}})});await page.waitForTimeout(100);const outcome=await page.evaluate(async()=>({result:await window.proof.pendingResult,existing:window.proof.files.get('Existing.md')}));if(outcome.result!=='stale')throw Error('Superseded overwrite result: '+outcome.result);if(outcome.existing!=='# Existing original\\n')throw Error('Stale overwrite changed fixture bytes');if(errors.length)throw Error('Browser errors: '+errors.join('; '));}`)
      const state = await snapshotStateAfter(cli)
      assert.equal(state.route,'/tocktutor/Three.md'); assert.equal(state.panes,1); assert.equal(state.mode,'live-preview'); assert.equal(state.tab,'Three.md'); assert.deepEqual(state.headings,['Three'])
      const bytes = extractJSON(await cli('run-code',`async page=>JSON.stringify(await page.evaluate(()=>({existing:window.proof.files.get('Existing.md'),route:location.pathname})))`))
      assert.equal(bytes.existing,'# Existing original\n')
      result.states.push({name:'overwrite-after-read-navigation',...state,existingBytes:'# Existing original\n'})
    }
    if (options.scenarios.includes('valid-append')) {
      const response = extractJSON(await cli('run-code',`async page=>JSON.stringify(await page.evaluate(async()=>({result:await window.proof.dispatch({kind:'protocol',operationId:'proof-valid-append',request:{action:'new',file:'Existing.md',content:'# Appended\\n',ifExists:'append'}}),path:location.pathname})))`))
      assert.equal(response.result,'handled')
      await cli('run-code',`async page=>page.waitForURL(url=>decodeURIComponent(url.pathname)==='/tocktutor/Existing.md')`)
      const state = await snapshotStateAfter(cli)
      assert.equal(state.route,'/tocktutor/Existing.md'); assert.equal(state.panes,1); assert.equal(state.mode,'live-preview'); assert.equal(state.tab,'Existing.md'); assert.deepEqual(state.headings,['Existing original','Appended'])
      const bytes = extractJSON(await cli('run-code',`async page=>JSON.stringify(await page.evaluate(()=>window.proof.files.get('Existing.md')))`))
      assert.equal(bytes,'# Existing original\n# Appended\n')
      result.states.push({name:'valid-append',...state,existingBytes:bytes})
    }
    const consoleErrors=extractJSON(await cli('run-code',`async page=>JSON.stringify(await page.evaluate(()=>JSON.parse(sessionStorage.getItem(${JSON.stringify(session)})??'[]')))`))
    result.consoleErrors=consoleErrors
    await writeFile(join(ownedRoot,'playwright-console-errors.json'),JSON.stringify(consoleErrors,null,2)+'\n',{mode:0o600,flag:'wx'})
    assert.deepEqual(consoleErrors,[],'Browser console/error log must be empty')
    if (sourceDefaultRun) result.screenshot=result.screenshots.at(-1)?.path ?? null
    else {
      result.screenshot=join(ownedRoot,'workbench-dispatch-proof.png')
      await cli('run-code',`async page=>{await page.screenshot({path:${JSON.stringify(result.screenshot)},scale:'device'})}`)
      const screenshot=await readFile(result.screenshot)
      assert.equal(screenshot.toString('ascii',12,16),'IHDR','Screenshot must be PNG')
      assert.deepEqual([screenshot.readUInt32BE(16),screenshot.readUInt32BE(20)],[3024,1898],'Screenshot must be 3024x1898 pixels')
    }
    result.passed=true
  } catch (error) {
    result.passed=false; result.failure=String(error); result.stack=error.stack
    if(browserOpened) {
      const failureScreenshot=join(ownedRoot,'failure-state.png')
      try { await cli('screenshot',`--filename=${failureScreenshot}`); result.failureScreenshot=failureScreenshot } catch(screenshotError) { result.failureScreenshotError=String(screenshotError) }
    }
    throw error
  } finally {
    if (!stopped) { stop(); stopped=true }
    if(browserOpened)try { await cli('close') } catch (error) { result.cleanup.closeError=String(error) }
    if (server?.listening) await new Promise(resolveClose=>{server.closeAllConnections?.();server.close(()=>resolveClose())})
    try {
      let rows=processCensus()
      for(const root of rows.filter(row=>row.command.includes(session)))for(const row of [root,...focusProofDescendants(rows,root.pid)])observed.set(processIdentity(row),row)
      const survivors=()=>[...observed.values()].filter(before=>rows.some(after=>processIdentity(after)===processIdentity(before)))
      for(const row of survivors())try{process.kill(row.pid,'SIGTERM')}catch(error){if(error.code!=='ESRCH')throw error}
      if(observed.size)await new Promise(resolveWait=>setTimeout(resolveWait,400))
      rows=processCensus()
      for(const row of survivors())try{process.kill(row.pid,'SIGKILL')}catch(error){if(error.code!=='ESRCH')throw error}
      if(observed.size)await new Promise(resolveWait=>setTimeout(resolveWait,400))
      rows=processCensus()
      const remaining=survivors()
      result.cleanup.remaining=remaining.map(({pid,ppid,pgid,startedAt,command})=>({pid,ppid,pgid,startedAt,command}))
      result.cleanup.observed=[...observed.values()].map(({pid,ppid,pgid,startedAt,command})=>({pid,ppid,pgid,startedAt,command}))
      result.cleanup.baselineSessionRows=baseline.filter(row=>row.command.includes(session)).length
      result.cleanup.censusRows=rows.length
      result.cleanup.inMemoryEsbuildStopped=stopped
      result.cleanup.localHttpServerStopped=server?.listening!==true
      const neverOpened=observed.size===0&&baseline.filter(row=>row.command.includes(session)).length===0&&!rows.some(row=>row.command.includes(session))
      result.cleanup.verified=(observed.size>0||neverOpened)&&result.cleanup.remaining.length===0&&!result.cleanup.closeError&&stopped&&server?.listening!==true
    } catch(error) {
      result.cleanup.censusError=String(error)
      result.cleanup.verified=false
    }
    result.passed=result.passed===true&&result.cleanup.verified
    await writeFile(join(ownedRoot,'proof.json'),JSON.stringify(result,null,2)+'\n',{mode:0o600})
    if (!result.cleanup.verified) throw new Error(`Browser cleanup was not verified: ${JSON.stringify(result.cleanup)}`)
    console.log(JSON.stringify({event:'proof-end',rootPid:process.pid,passed:result.passed===true,cleanup:result.cleanup.verified,evidence:ownedRoot}))
  }
}

async function snapshotStateAfter(cli) {
  return extractJSON(await cli('run-code',stateExpression))
}

function extractJSON(output) {
  const line=String(output).split(/\r?\n/u).find(value=>value.startsWith('{')||value.startsWith('"'))
  assert.ok(line,'Playwright did not return JSON state')
  const parsed=JSON.parse(line)
  if(typeof parsed==='string') {
    try { return JSON.parse(parsed) } catch { return parsed }
  }
  return parsed
}

if (process.argv[1] === new URL(import.meta.url).pathname) main().catch(error=>{console.error(String(error));process.exitCode=1})
