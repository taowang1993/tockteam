
import assert from 'node:assert/strict'
import childProcess, { spawnSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire, syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { chromium } from '/Users/taowang/Library/pnpm/store/v11/links/@/playwright-core/1.64.0-alpha-1790635538000/70d0f1f8762c8b1934f02393382c2719914d9137e05b3daf770e4c8ba223e2ac/node_modules/playwright-core/index.mjs'
import { hasOwnedChildRetired, observeOwnedChild, stopOwnedChild, trackOwnedChild } from './trusted-raycast-process.mjs'
import { isUserRaycastViewMessage } from '/Users/taowang/projects/tockteam/src/user-raycast-contract.ts'
import { parseLauncherSurfaceSettings } from '/Users/taowang/projects/tockteam/src/launcher-contract.ts'
import { launcherOriginalThemeTokens } from '/Users/taowang/projects/tockteam/src/launcher-theme.ts'
import { observeActionsKeyboard } from './actions-keyboard-observer.mjs'

const root = import.meta.dirname
const plan = JSON.parse(readFileSync(join(root, 'file-only-plan.json')))
const { archive } = plan.package
const sha = bytes => hash('sha256', bytes)
assert.equal(sha(readFileSync(archive.path)), archive.sha256)
assert.equal(process.env.HOME, '/Users/taowang')
const browserPath = '/Users/taowang/Library/Caches/ms-playwright/chromium_headless_shell-1247/chrome-headless-shell-mac-arm64/chrome-headless-shell'
assert.equal(sha(readFileSync(browserPath)), 'b1d31c829102c02c86f7d2613e9a6e561aae24fb378589a8d34361100a624a36')
const require = createRequire('/Users/taowang/projects/tockteam/package.json')
const asar = createRequire(require.resolve('electron-builder'))('@electron/asar')
const assets = new Map([
  ['launcher.html','text/html'],['launcher.css','text/css'],['launcher.js','text/javascript'],
].map(([name,type]) => ['/'+name,{body:asar.extractFile(archive.path,'dist/'+name),type}]))
const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false,
  historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', searchResultLayout: 'compact' })
const identity = { installationId:'legacy',extensionId:'installed-action-ime-proof',command:'composition',digest:'a'.repeat(64) }
const owner = { extensionId:identity.extensionId,sessionId:'action-operator-rehearsal' }
const action = (id,title) => ({type:'raycast-action',props:{title,actionEventId:id},children:[]})
const submenu = {type:'raycast-action-submenu',props:{title:'Continue Later',submenuEventId:'later',filtering:true,searchable:true,hasOnOpen:false},children:[action('child','Child Action')]}
const initial=[action('previous','Open Current'),submenu]
const refreshed=[action('home','Open Home'),action('current','日本語を開く'),submenu]
const returned=[action('home','Open Home'),action('current','日本語を開く'),action('parent','Continue Task')]
const tree = (actions,receipt) => ({type:'root',props:{},children:[{
  type:'raycast-detail',props:{markdown:'# Actions Search\n\nResults '+receipt},children:[
    {type:'raycast-action-panel',props:{},children:actions},
  ],
}]})
function noSecurityAgent(){
  const result=spawnSync('/usr/bin/pgrep',['-x','SecurityAgent'],{timeout:3000,stdio:'ignore'})
  assert.ifError(result.error)
  assert.equal(result.status,1,'SecurityAgent is present')
}

test('the observer waits for live composition, verifies both changes and rejects a retired owner', {timeout:50_000}, async t=>{
  const run=mkdtempSync(join(root,'observer-rehearsal-')), inode=lstatSync(run).ino
  const profile=join(run,'profile'),scratch=join(run,'tmp')
  mkdirSync(scratch,{mode:0o700})
  const original=childProcess.spawn
  let browserChild, context, result
  const spy=t.mock.method(childProcess,'spawn',function(file,args,options){
    const child=Reflect.apply(original,this,[file,args,options])
    if(file===browserPath && args.includes('--user-data-dir='+profile) && args.includes('--use-mock-keychain')){
      trackOwnedChild(child,{detached:options?.detached===true})
      browserChild=child
    }
    return child
  })
  syncBuiltinESMExports()
  const gatePaths={refresh:join(run,'refresh-actions'),remove:join(run,'remove-submenu')}
  const phases=[]
  const controller=new AbortController()
  let observation
  try{
    noSecurityAgent()
    context=await chromium.launchPersistentContext(profile,{
      executablePath:browserPath,headless:true,viewport:{width:750,height:475},locale:'en-US',colorScheme:'dark',
      serviceWorkers:'block',timeout:10_000,
      args:['--use-mock-keychain','--disable-background-networking','--disable-component-update','--disable-sync',
        '--disable-extensions','--host-resolver-rules=MAP * ~NOTFOUND'],
      env:{...process.env,TMPDIR:scratch,TMP:scratch,TEMP:scratch},
    })
    assert(browserChild)
    await observeOwnedChild(browserChild)
    noSecurityAgent()
    const origin='http://127.0.0.1:18754'
    const requests=[],errors=[],actions=[]
    await context.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url())
      const asset=url.origin===origin && request.method()==='GET' && !url.search && assets.get(url.pathname)
      if(asset) return route.fulfill({status:200,contentType:asset.type,body:asset.body})
      requests.push([url.pathname,request.method()])
      await route.abort()
    })
    const [page]=context.pages()
    page.setDefaultTimeout(4500)
    page.on('pageerror',error=>errors.push(error.message))
    await page.exposeBinding('mockFixtureAction',(_source, event)=>{ actions.push(event) })
    await page.addInitScript(({settings,tokens,identity})=>{
      const listeners=new Set()
      window.fixture={publish:msg=>{for(const listener of [...listeners]) listener(msg)}}
      window.tockteamLauncher={
        onTheme(){},onLocale(){},onTrustedRaycastView(){},
        onUserRaycastView(listener){listeners.add(listener);return()=>listeners.delete(listener)},
        onUserRaycastPreferencesView(){return()=>{}},
        getTheme:async()=>({mode:'dark',skinId:null,tokens,revision:1}),
        getSurfaceSettings:async()=>settings,recordSearch:async()=>settings,
        search:async()=>({before:[],after:[],sections:[],resultSetId:'launcher-results:1',status:{indexedItemCount:0,rescanStatus:'idle'}}),
        userRaycastClose:async()=>{},dismiss:async()=>{},
        userRaycastState:async()=>({selectedId:identity.installationId,digest:identity.digest,enabled:true}),
        userRaycastEvent:event=>window.mockFixtureAction(event),
      }
    },{settings,tokens:launcherOriginalThemeTokens('dark'),identity})
    await page.goto(origin+'/launcher.html')
    await page.waitForFunction(()=>document.documentElement.dataset.launcherReady==='true')
    const publish=msg=>{
      assert.ok(isUserRaycastViewMessage(msg),'The rehearsal view message must match the production validator')
      return page.evaluate(msg=>window.fixture.publish(msg),msg)
    }
    await publish({...owner,revision:0,mode:'view',type:'launching',launch:{digest:identity.digest,command:identity.command,title:'Installed Actions Search Check',arguments:[]}})
    await publish({...owner,revision:1,type:'ready',root:tree(initial,'0 0 0 0 0')})
    const trigger=page.getByRole('button',{name:'Actions',exact:true})
    await trigger.waitFor()
    const options={page,gates:gatePaths,identity,activeChildren:()=>['the-owned-command'],
      phase:stage=>phases.push(stage),signal:controller.signal,waitMs:15_000}
    await assert.rejects(observeActionsKeyboard({...options,activeChildren:()=>[]}), /owned command/i)
    assert.equal(existsSync(gatePaths.refresh),false)
    observation=observeActionsKeyboard(options)
    let observerFailure
    void observation.catch(error=>{observerFailure=error})
    const waitFor=async predicate=>{
      const until=performance.now()+4500
      while(!predicate()){
        if(observerFailure) throw observerFailure
        assert(performance.now()<until,'Observer rehearsal did not reach the expected stage after '+phases.join(', '))
        await delay(15)
      }
    }
    await waitFor(()=>phases.includes('actions-keyboard-ready'))
    await trigger.click()
    const search=page.getByRole('combobox',{name:'Search Actions',exact:true})
    await search.fill('Open')
    await search.dispatchEvent('compositionstart',{data:''})
    await search.dispatchEvent('compositionupdate',{data:'にほん'})
    assert.equal(existsSync(gatePaths.refresh),false)
    const cdp=await context.newCDPSession(page)
    async function compose(field,replaced){
      await field.evaluate(input=>input.setSelectionRange(0,input.value.length))
      await cdp.send('Input.imeSetComposition',{text:'にほん',selectionStart:1,selectionEnd:2,replacementStart:0,replacementEnd:replaced})
    }
    await compose(search,4)
    await waitFor(()=>existsSync(gatePaths.refresh))
    await publish({...owner,revision:2,type:'patch',root:tree(refreshed,'1 0 0 0 0')})
    await waitFor(()=>phases.includes('actions-keyboard-refresh-observed'))
    await cdp.send('Input.insertText',{text:'日本'})
    await search.press('Enter')
    await waitFor(()=>actions.some(event=>event.eventId==='current'))
    await publish({...owner,revision:3,type:'patch',root:tree(refreshed,'1 0 0 1 0')})
    await publish({...owner,revision:3,type:'outcome',eventId:'current',succeeded:true,message:''})
    await waitFor(()=>phases.includes('actions-keyboard-current-invoked'))
    await trigger.click()
    await search.fill('Continue')
    await search.press('Enter')
    const childSearch=page.getByRole('combobox',{name:'Search Continue Later',exact:true})
    await childSearch.waitFor()
    await compose(childSearch,0)
    await waitFor(()=>existsSync(gatePaths.remove))
    await publish({...owner,revision:4,type:'patch',root:tree(returned,'1 1 0 1 0')})
    await waitFor(()=>phases.includes('actions-keyboard-parent-restored'))
    await cdp.send('Input.imeSetComposition',{text:'',selectionStart:0,selectionEnd:0})
    await search.press('Enter')
    await waitFor(()=>actions.some(event=>event.eventId==='parent'))
    await publish({...owner,revision:5,type:'patch',root:tree(returned,'1 1 0 1 1')})
    await publish({...owner,revision:5,type:'outcome',eventId:'parent',succeeded:true,message:''})
    result=await observation
    assert.deepEqual(result.callbacks,{previous:0,current:1,parent:1})
    assert.deepEqual(actions.map(event=>[event.revision,event.eventId]),[[2,'current'],[4,'parent']])
    assert.equal(result.draftAndSelectionPreserved,true)
    assert.equal(result.parentQueryRestored,true)
    assert.deepEqual(requests,[])
    assert.deepEqual(errors,[])
  } finally {
    controller.abort(new Error('Rehearsal ended'))
    await observation?.catch(()=>{})
    try{ await context?.close() }
    finally { if(browserChild) await stopOwnedChild(browserChild,350,true) }
    assert.ok(browserChild && hasOwnedChildRetired(browserChild,{group:true}),'Expected the original owned Chromium group to retire')
    assert.equal(lstatSync(run).ino,inode)
    rmSync(run,{recursive:true})
    assert(!existsSync(run))
    spy.mock.restore()
    syncBuiltinESMExports()
  }
  noSecurityAgent()
  writeFileSync(join(root,'observer-browser-rehearsal.json'),JSON.stringify({
    product:plan.source,archiveSha256:archive.sha256,rendererSha256:sha(assets.get('/launcher.js').body),
    result,phases,retiredBrowserGroups:1,browserProfileRemoved:true,physicalKeyboardObserved:false,
    launchedTockTeam:false,syntheticCompositionOnly:true,staleOwnerRefused:true,
  },null,2)+'\n',{mode:0o600,flag:'wx'})
})
