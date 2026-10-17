// Reuse owned first-party child/Manager, theme, capture and publication seams. No GUI is launched here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { build, stop } from 'esbuild'
import ts from 'typescript'
import { prepareOpenWithPreview } from './user-raycast-open-with-proof.mjs'
import { openActionMain, openActionRenderer } from './user-raycast-open-action-proof.mjs'
import { buildTailwindCss } from './tailwind.mjs'
import { resolvePlaywrightBinding, validateState, pngDimensions } from './capture-tocktutor.mjs'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (path, value) => writeFileSync(path, Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2)+'\n', { flag: 'wx', mode: 0o600 })
const check = scope => { assert.ok(Date.now()+5000 < scope.workEnd); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }
export function searchDropdownCommand() {
  return String.raw`Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
const React=require('react');const{List,Grid,Detail,Action,ActionPanel}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};let mounts=0;
exports.default=function Filters(){const[state,setState]=React.useState({changes:0,selection:'Not Selected',query:'',grid:false,loading:false,empty:false}),[mount]=React.useState(()=>++mounts),Collection=state.grid?Grid:List;
const dropdown=Collection.Dropdown({id:'category',tooltip:'Category',defaultValue:'notes',storeValue:true,filtering:true,isLoading:state.loading,placeholder:'Find a Category',onChange:async value=>{await Promise.resolve();if(value==='refuse')throw Error('Fixture Filter Rejected');setState(old=>({...old,changes:old.changes+1,selection:value}))},onSearchTextChange:async value=>{await new Promise(resolve=>setTimeout(resolve,40));setState(old=>({...old,query:value}))},children:state.empty?[]:[React.createElement(Collection.Dropdown.Section,{key:'popular',title:'Popular'},React.createElement(Collection.Dropdown.Item,{value:'notes',title:'Notes',keywords:['Writing']}),React.createElement(Collection.Dropdown.Item,{value:'code',title:'Code',keywords:['Programming']}),React.createElement(Collection.Dropdown.Item,{value:'refuse',title:'Rejected Choice'})),React.createElement(Collection.Dropdown.Section,{key:'more',title:'More Categories'},...Array.from({length:128},(_,i)=>React.createElement(Collection.Dropdown.Item,{key:i,value:'category-'+i,title:'Category '+i})))]});
return React.createElement(Collection,{searchBarPlaceholder:'Search Results…',searchBarAccessory:dropdown,actions:React.createElement(ActionPanel,null,React.createElement(Action,{title:state.grid?'Switch to List':'Switch to Grid',onAction:()=>setState(old=>({...old,grid:!old.grid}))}),React.createElement(Action.Push,{title:'Push Child',target:React.createElement(Detail,{markdown:'# Child View\n\nBack restores the mounted collection filter.'})}),React.createElement(Action,{title:state.loading?'Hide Loading':'Show Loading',onAction:()=>setState(old=>({...old,loading:!old.loading}))}),React.createElement(Action,{title:state.empty?'Restore Options':'Show Empty Options',onAction:()=>setState(old=>({...old,empty:!old.empty}))}))},...Object.entries({'Current Selection':state.selection,'Callback Count':String(state.changes),'Filter Query':state.query||'Empty','Root Mount':String(mount)}).map(([title,subtitle])=>React.createElement(Collection.Item,{key:title,id:title,title,subtitle})))}`
}
export function searchDropdownThemeFixture(title = 'Collection Filters') {
  const source = ts.createSourceFile('launcher.ts', readFileSync(join(repo, 'src/launcher.ts'), 'utf8'), ts.ScriptTarget.ES2024, true)
  const owners = source.statements.filter(node => ts.isFunctionDeclaration(node) && node.name?.text === 'applyLauncherTheme')
  assert.equal(owners.length, 1, 'Reuse the actual launcher theme projection, not a second theme loader')
  return `import { TOCKTEAM_SKINS, tockTeamSkin } from './plugins/skins/src/skins.ts';
import { launcherOriginalThemeTokens } from './src/launcher-theme.ts';
let appliedThemeTokens=new Set(),appliedBodyTokens=new Set(),appliedThemeRevision=-1,appliedThemeMode='dark',launcherThemeRerender;
${owners[0].getText(source)}
window.collectionFilterThemes={variants:[...['dark','light'].map(mode=>({mode,skinId:null,label:'Built-In '+(mode==='dark'?'Dark':'Light'),file:'builtin-'+mode})),...TOCKTEAM_SKINS.flatMap(skin=>['dark','light'].map(mode=>({mode,skinId:skin.id,label:skin.displayName+' '+(mode==='dark'?'Dark':'Light'),file:skin.displayName.toLowerCase()+'-'+mode})))].map(theme=>({...theme,foreground:(theme.skinId===null?launcherOriginalThemeTokens(theme.mode):tockTeamSkin(theme.skinId).palettes[theme.mode].tokens)['--dsw-alias-label-primary'],background:theme.skinId===null?null:tockTeamSkin(theme.skinId).palettes[theme.mode].tokens['--dsw-alias-bg-base']})),
apply:theme=>{document.body.toggleAttribute('data-ds-dark-theme',theme.mode==='dark');delete document.body.dataset.tockteamSkin;for(const key of appliedBodyTokens)document.body.style.removeProperty(key);applyLauncherTheme({...theme,revision:appliedThemeRevision+1});
// The reusable fixture loads DSH body-scoped sheets; project the actual launcher's root tokens onto that existing scope, as the Settings proof does.
for(const key of appliedThemeTokens)document.body.style.setProperty(key,document.documentElement.style.getPropertyValue(key));appliedBodyTokens=new Set(appliedThemeTokens);window.collectionFilterThemes.current=theme;document.querySelector('h1').textContent=${JSON.stringify(title + ' — No Native Effects · ')}+theme.label}};`
}
export async function prepareSearchDropdownPreview(root, scope) {
  check(scope); await prepareOpenWithPreview(root, scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), command = join(root, 'command')
  writeFileSync(join(command, 'package.json'), JSON.stringify({ name: 'search-dropdown-proof', title: 'Offline Collection Filters', commands: [{ name: 'show', mode: 'view' }] }), { mode: 0o600 })
  writeFileSync(join(command, 'show.js'), searchDropdownCommand(), { mode: 0o600 })
  const { UserRaycastInstall } = await import('../src/user-raycast-install.ts')
  prepared.commandDigest = new UserRaycastInstall(join(root, 'filter-metadata')).prepare(command, 'show').digest
  const renderer = await build({ stdin: { contents: openActionRenderer(false, 'push')+"\ndocument.body.dataset.proofMode='isolated-search-dropdown';\n"+searchDropdownThemeFixture(), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents, { mode: 0o600 })
  const css = await buildTailwindCss(repo)
  for (const selector of ['.shadow-md', '.z-50']) assert.ok(css.includes(selector), selector)
  writeFileSync(join(prepared.scene, 'theme.css'), readFileSync(join(prepared.scene, 'theme.css'), 'utf8')+'\n'+css, { mode: 0o600 })
  let html = readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Open With — Simulated Responses', 'Collection Filters — No Native Effects')
  html = html.replace(/<p class="m-0 p-4 text-sm text-muted-foreground">[^<]*<\/p>/, '<p class="m-0 p-4 text-sm text-muted-foreground">Isolated first-party List and Grid filters. No clipboard, files, accounts, or applications are changed.</p>')
  writeFileSync(join(prepared.scene, 'fixture.html'), html, { mode: 0o600 })
  prepared.CSSDiscovery = 'Existing shared browser registry, including launcher-*.{ts,tsx}; no private field source addition'
  prepared.themeProjection = 'Actual applyLauncherTheme source extracted without modification; canonical catalog and pinned DSH sheets; not full product ThemeService composition'
  prepared.mode = 'isolated-search-dropdown'; prepared.openWithActions = false; prepared.applicationOpenActions = false; prepared.fakeApplicationOpen = false; prepared.fakeBrowser = false; prepared.searchDropdown = true
  prepared.projectionMethod = 'Actual first-party public List/Grid.Dropdown child, Manager and inert renderer; private fixture storage only, zero native effects, not product Main or installed acceptance'
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  prepared.inputPins = Object.keys(renderer.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
  const main = await build({ stdin: { contents: openActionMain(root, prepared, prepared.deadline), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), main.outputFiles[0].contents, { mode: 0o600 })
  prepared.mainInputPins = Object.keys(main.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name); return { path, sha256: hash(readFileSync(path)) } })
  prepared.entrySha256 = hash(main.outputFiles[0].contents); prepared.commandPins = ['package.json', 'show.js'].map(name => ({ name, sha256: hash(readFileSync(join(command, name))) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2)+'\n', { mode: 0o600 }); check(scope)
}
export async function captureSearchDropdownPreview(root, scope) {
  check(scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'))), plan = JSON.parse(readFileSync(join(root, 'capture-plan.json')))
  assert.ok(prepared.searchDropdown && plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid))
  const endpoint = new URL(plan.owned.cdpEndpoint); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now()<plan.captureDeadline && plan.captureDeadline<prepared.deadline && prepared.deadline<scope.workEnd)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding=resolvePlaywrightBinding(plan.playwrightModule), output=join(root,'unpublished'); mkdirSync(output,{mode:0o700})
  const errors=[],requests=[],captures=[],observations=[],themes=[],proof={scope:prepared.projectionMethod,owned:plan.owned,playwright:binding.proof,errors,requests,captures,observations,themes,captureChecksPassed:false,cleanupPending:true,publication:false}
  let browser,page,cdp,timer
  try {
    browser=await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint,{timeout:10000});timer=setTimeout(()=>{void browser.close().catch(()=>{})},Math.max(1,plan.captureDeadline-Date.now()))
    const url=pathToFileURL(join(prepared.scene,'fixture.html')).href;page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url()===url);assert.ok(page);page.setDefaultTimeout(8000)
    page.on('pageerror',error=>errors.push(String(error)));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});page.on('requestfailed',request=>errors.push(request.failure()?.errorText));page.on('request',request=>{if(!prepared.files.some(file=>request.url()===pathToFileURL(join(prepared.scene,file.name)).href)&&!request.url().startsWith('data:'))requests.push(request.url())})
    cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false});await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await page.reload({waitUntil:'load'})
    const button=name=>page.getByRole('button',{name,exact:true}),trigger=()=>button('Category'),query=()=>page.getByRole('searchbox',{name:'Search Category',exact:true}),snapshot=()=>page.evaluate(()=>window.fixtureProof.snapshot())
    const closed=async()=>{assert.equal(await trigger().getAttribute('aria-expanded'),'false');assert.equal(await page.getByRole('listbox',{name:'Category',exact:true,includeHidden:true}).isVisible(),false,'A closed filter must not overlay the current actions')}
    const measureFilter=()=>page.evaluate(()=>{
      const trigger=document.querySelector('button[aria-haspopup="listbox"]'),list=document.getElementById(trigger.getAttribute('aria-controls')),panel=list.parentElement,query=panel.querySelector('input'),svg=trigger.querySelector('svg')
      const context=document.createElement('canvas').getContext('2d',{willReadFrequently:true});context.canvas.width=context.canvas.height=1
      const rgba=color=>{context.clearRect(0,0,1,1);context.fillStyle='transparent';context.fillStyle=color;context.fillRect(0,0,1,1);return[...context.getImageData(0,0,1,1).data]}
      const over=(front,back)=>{const alpha=front[3]/255;return front.slice(0,3).map((value,index)=>value*alpha+back[index]*(1-alpha)).concat(255)}
      const background=element=>{const layers=[];for(let at=element;at;at=at.parentElement)layers.push(rgba(getComputedStyle(at).backgroundColor));return layers.reverse().reduce((back,front)=>over(front,back),[255,255,255,255])}
      // Same WCAG sRGB luminance formula as the existing Settings proof; Canvas resolves modern CSS colors.
      const luminance=color=>color.slice(0,3).map(value=>value/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0)
      const contrast=(one,two)=>{const left=luminance(one),right=luminance(two);return(Math.max(left,right)+.05)/(Math.min(left,right)+.05)}
      const bounds=element=>{const box=element.getBoundingClientRect();return{x:box.x,y:box.y,width:box.width,height:box.height,right:box.right,bottom:box.bottom}}
      const colors=element=>{const style=getComputedStyle(element),bg=background(element),fg=over(rgba(style.color),bg);return{text:element.textContent,color:style.color,foreground:fg,background:bg,contrast:contrast(fg,bg),bounds:bounds(element)}}
      const style=getComputedStyle(query),queryBackground=background(query),outline=rgba(style.outlineColor),status=panel.querySelector('[role="status"]'),error=document.querySelector('[role="alert"]')
      const shown=element=>element&&element.textContent&&element.getBoundingClientRect().height>0?colors(element):null
      return{expectedForeground:rgba(window.collectionFilterThemes.current.foreground),expectedBackground:window.collectionFilterThemes.current.background?rgba(window.collectionFilterThemes.current.background):null,status:shown(status),error:shown(error),viewport:[innerWidth,innerHeight],trigger:colors(trigger),query:colors(query),icon:colors(svg),options:[...list.querySelectorAll('[role="option"]')].slice(0,2).map(colors),selectionMarks:[...list.querySelectorAll('[role="option"][aria-selected="true"] svg')].map(colors),
        focus:{focused:document.activeElement===query,visible:query.matches(':focus-visible'),width:parseFloat(style.outlineWidth),contrast:contrast(over(outline,queryBackground),queryBackground)},
        panel:{...bounds(panel),background:background(panel),boxSizing:getComputedStyle(panel).boxSizing,display:getComputedStyle(panel).display,inlineDisplay:panel.style.display,inlinePosition:panel.style.position},
        animations:panel.getAnimations({subtree:true}).filter(animation=>animation.playState==='running').length,iconHidden:svg.getAttribute('aria-hidden')}
    })
    const checkFilter=(value,theme)=>{
      assert.deepEqual(value.trigger.foreground,value.expectedForeground,`${theme.label}: the actual catalog/launcher foreground must reach the control`)
      if(value.expectedBackground)assert.deepEqual(value.panel.background,value.expectedBackground,`${theme.label}: the catalog background must reach the popup`)
      for(const control of [value.trigger,value.query,...value.options,value.status,value.error].filter(Boolean))assert.ok(control.contrast>=4.5,`${theme.label}: text contrast ${JSON.stringify(control)}`)
      assert.ok(value.icon.contrast>=3,`${theme.label}: chevron contrast`);for(const mark of value.selectionMarks)assert.ok(mark.contrast>=3,`${theme.label}: selected mark contrast`);if(value.options.some(option=>option.text==='Notes'))assert.equal(value.selectionMarks.length,1);assert.equal(value.iconHidden,'true');assert.equal(value.focus.focused,true);assert.equal(value.focus.visible,true);assert.ok(value.focus.width>=2)
      assert.ok(value.focus.contrast>=3,`${theme.label}: focus contrast ${value.focus.contrast}`)
      assert.ok(value.panel.x>=0&&value.panel.right<=value.viewport[0]+1&&value.panel.y>=0&&value.panel.bottom<=value.viewport[1]+1,`${theme.label}: popup overflow ${JSON.stringify(value.panel)}`)
      assert.equal(value.panel.boxSizing,'border-box');assert.equal(value.panel.display,'flex');assert.equal(value.panel.inlineDisplay,'');assert.equal(value.panel.inlinePosition,'');assert.equal(value.animations,0)
    }
    const waitValue=async(title,value)=>{await page.waitForFunction(([title,value])=>[...document.querySelectorAll('[data-item-id]')].some(row=>row.querySelector('[data-slot="item-title"]')?.textContent===title&&row.textContent===title+value),[title,value])}
    const state=()=>page.evaluate(async()=>{await document.fonts.ready;await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));return{fontsReady:document.fonts.status==='loaded',fontFamily:getComputedStyle(document.body).fontFamily,geometry:[innerWidth,innerHeight,devicePixelRatio],colorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,mode:document.body.dataset.proofMode,route:location.pathname,text:document.body.innerText,node:typeof window.require,systemDark:matchMedia('(prefers-color-scheme:dark)').matches,reducedMotion:matchMedia('(prefers-reduced-motion:reduce)').matches}})
    const record=async phase=>observations.push({phase,state:await state(),host:await snapshot()})
    const capture=async(name,theme)=>{const visible=await state();if(!theme)validateState(visible,{route:new URL(url).pathname,mode:prepared.mode,text:['Collection Filters','No Native Effects']});else{assert.deepEqual(visible.geometry,[1512,949,2]);assert.equal(visible.colorScheme,theme.mode);assert.equal(visible.rootSkin,theme.skinId);assert.equal(visible.bodySkin,null);assert.equal(visible.fontsReady,true);assert.equal(visible.route,new URL(url).pathname);assert.equal(visible.mode,prepared.mode);assert.ok(visible.text.includes(theme.label)&&visible.text.includes('No Native Effects'))}assert.equal(visible.node,'undefined');assert.ok(visible.fontFamily.includes('sans'));const bytes=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64');assert.deepEqual(pngDimensions(bytes),[3024,1898]);assert.ok(bytes.length<=8*1024*1024);save(join(output,name),bytes);captures.push({file:name,sha256:hash(bytes),bytes:bytes.length,pixels:pngDimensions(bytes),state:visible,geometryEmulated:true})}
    await page.locator('[data-user-raycast-action="open"]').click();await trigger().waitFor();await waitValue('Current Selection','notes');await waitValue('Callback Count','1');await closed()
    await page.getByRole('searchbox',{name:'Search Extension',exact:true}).focus();await page.keyboard.press('Meta+p');await query().waitFor();assert.equal(await trigger().getAttribute('aria-expanded'),'true')
    if(scope.allThemes===true){
      const variants=await page.evaluate(()=>window.collectionFilterThemes.variants);assert.equal(variants.length,8)
      for(const theme of variants){
        await page.emulateMedia({colorScheme:theme.mode==='dark'?'light':'dark',reducedMotion:'reduce'});await page.evaluate(theme=>window.collectionFilterThemes.apply(theme),theme)
        const visible=await state();assert.equal(visible.systemDark,theme.mode==='light');assert.equal(visible.reducedMotion,true)
        const measurement=await measureFilter();const evidence={theme,measurement,state:visible};themes.push(evidence);checkFilter(measurement,theme);await capture('collection-filter-'+theme.file+'.png',theme)
        await query().fill('No Such Category');await page.getByText('No Matching Options',{exact:true}).waitFor();evidence.empty=await measureFilter();checkFilter(evidence.empty,theme)
        await query().fill('Rejected Choice');await page.getByRole('option',{name:'Rejected Choice',exact:true}).click();await page.getByRole('alert').filter({hasText:'Fixture Filter Rejected'}).waitFor()
        await trigger().click();evidence.failure=await measureFilter();checkFilter(evidence.failure,theme)
        await query().fill('Writing');await page.getByRole('option',{name:'Notes',exact:true}).click();await page.getByRole('alert').filter({hasText:'Fixture Filter Rejected'}).waitFor({state:'hidden'})
        await trigger().click();await query().fill('');await page.getByRole('option',{name:'Notes',exact:true}).waitFor();evidence.recovered=await measureFilter();checkFilter(evidence.recovered,theme)
        const outside=page.getByRole('searchbox',{name:'Search Extension',exact:true});await outside.click();await closed();assert.equal(await outside.evaluate(element=>document.activeElement===element),true);evidence.outsideDismissed=true
        await trigger().focus();await page.keyboard.press('Enter');await query().waitFor();evidence.syntheticCompositionPreserved=await query().evaluate(element=>{const event=new KeyboardEvent('keydown',{key:'ArrowDown',isComposing:true,bubbles:true,cancelable:true});element.dispatchEvent(event);return!event.defaultPrevented});assert.equal(evidence.syntheticCompositionPreserved,true)
        await query().press('Escape');await closed();assert.equal(await trigger().evaluate(element=>document.activeElement===element),true);evidence.escapeFocusRestored=true;await button('Show Loading').click();await button('Hide Loading').waitFor();await trigger().click();await page.getByText('Loading Options…',{exact:true}).waitFor();evidence.loading=await measureFilter();checkFilter(evidence.loading,theme);assert.equal(await query().getAttribute('aria-busy'),'true')
        await query().press('Escape');await closed();await button('Hide Loading').click();await button('Show Loading').waitFor();await button('Show Empty Options').click();await button('Restore Options').waitFor();await trigger().click();await page.getByText('No Options',{exact:true}).waitFor();evidence.noOptions=await measureFilter();checkFilter(evidence.noOptions,theme);assert.equal(await page.getByRole('option').count(),0)
        await query().press('Escape');await closed();await button('Restore Options').click();await button('Show Empty Options').waitFor();await trigger().click();await query().fill('');await page.getByRole('option',{name:'Notes',exact:true}).waitFor()
      }
      await page.evaluate(theme=>window.collectionFilterThemes.apply(theme),variants[0]);await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'})
      await query().press('Escape');await closed();await cdp.send('Emulation.setDeviceMetricsOverride',{width:320,height:949,deviceScaleFactor:2,mobile:false});await trigger().click();await query().focus();const narrow=await measureFilter();checkFilter(narrow,variants[0]);observations.push({phase:'narrow-320-css-filter-contained',measurement:narrow})
      await query().press('Escape');await closed();await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
      await button('Back to Search').click();await page.locator('[data-user-raycast-action="open"]').click();await trigger().waitFor();await waitValue('Current Selection','notes');await waitValue('Callback Count','1');await closed();await trigger().click()
    }
    await capture('collection-filter-list.png')
    await query().fill('Programming');await page.getByRole('option',{name:'Code',exact:true}).waitFor();assert.equal(await page.getByRole('option').count(),1);await query().press('Enter');await waitValue('Current Selection','code');await waitValue('Callback Count','2');await record('keyboard-query-selection-no-native-effect')
    await trigger().click();await query().fill('');await button('Next Options').click();assert.ok(await page.getByRole('option').count()<=64);await query().fill('Category 127');await page.getByRole('option',{name:'Category 127',exact:true}).waitFor();await record('bounded-options-searches-complete-list');await query().press('Escape');await query().press('Escape')
    await trigger().click();await query().fill('Rejected Choice');await page.getByRole('option',{name:'Rejected Choice',exact:true}).click();await page.getByRole('alert').filter({hasText:'Fixture Filter Rejected'}).waitFor();await capture('collection-filter-error.png')
    await trigger().click();await query().fill('Writing');await page.getByRole('option',{name:'Notes',exact:true}).click();await waitValue('Current Selection','notes');await page.getByRole('alert').filter({hasText:'Fixture Filter Rejected'}).waitFor({state:'hidden'});await record('owned-failure-recovered')
    await trigger().click();await query().fill('Writing');await query().press('Escape');await query().press('Escape');await button('Push Child').click();await button('Back').waitFor();await button('Back').click();await trigger().waitFor();await waitValue('Callback Count','3');await waitValue('Root Mount','1');await closed();await record('mounted-back-without-duplicate-initialization')
    await button('Switch to Grid').click();await button('Switch to List').waitFor();await waitValue('Current Selection','notes');await waitValue('Callback Count','4');await trigger().click();await query().fill('Programming');await capture('collection-filter-grid.png');await page.getByRole('option',{name:'Code',exact:true}).click();await waitValue('Current Selection','code');await waitValue('Callback Count','5')
    await button('Back to Search').click();await page.locator('[data-user-raycast-action="open"]').click();await trigger().waitFor();await waitValue('Current Selection','code');await waitValue('Callback Count','1');await record('cold-choice-restored-from-private-storage')
    assert.equal((await snapshot()).calls,0);assert.deepEqual((await snapshot()).errors,[]);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);proof.captureChecksPassed=true;proof.nativeCalls=0
  } catch(error) { proof.failure=String(error); if(page)try{proof.failureVisibleText=await page.locator('body').innerText()}catch{} }
  finally {
    if(page)try{await page.evaluate(async()=>{await window.fixtureProof.closeOwner();window.openActionProof.dispose()});proof.managerClosed=true}catch(error){proof.cleanupFailure=String(error);proof.captureChecksPassed=false}
    clearTimeout(timer);await cdp?.detach().catch(error=>errors.push(String(error)));await browser?.close().catch(error=>errors.push(String(error)));check(scope);proof.captureChecksPassed=proof.captureChecksPassed&&errors.length===0&&requests.length===0;save(join(output,'proof.json'),proof)
  }
  console.log(JSON.stringify({output,captureChecksPassed:proof.captureChecksPassed,failure:proof.failure,cleanupPending:true}));if(!proof.captureChecksPassed)process.exitCode=1
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const[operation,root]=process.argv.slice(2),scope=JSON.parse(readFileSync(join(root,'scope.json')));assert.ok(['prepare','capture'].includes(operation))
  try{if(operation==='prepare')await prepareSearchDropdownPreview(root,scope);else await captureSearchDropdownPreview(root,scope)}finally{stop()}
}
