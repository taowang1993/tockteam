// First-party FilePicker proof, using the existing argument/Main/theme/capture ownership seams. No GUI launch here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareArgumentPreview, argumentMain } from './user-raycast-argument-proof.mjs'
import { searchDropdownThemeFixture } from './user-raycast-search-dropdown-proof.mjs'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'
import { waitForHostFunction } from './user-raycast-proof-waits.mjs'
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const check = scope => { assert.ok(Date.now()+5000<scope.workEnd); assert.ok(scope.sourceReadonlyPins.some(pin=>pin.path===join(repo,'scripts/user-raycast-proof-waits.mjs')),'Freeze the Host proof wait helper'); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)),pin.sha256,pin.path) }
const save = (path,value) => writeFileSync(path,Buffer.isBuffer(value)||typeof value==='string'?value:JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'})
const pins = result => Object.keys(result.metafile.inputs).filter(name=>name!=='<stdin>').map(name=>{const path=resolve(repo,name);return {path,sha256:hash(readFileSync(path))}})
export const fileFieldCommand = () => String.raw`Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,1500);
const React=require('react'),{Form,Action,ActionPanel}=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};
const expected=['/private/file-field-fixture/Étude 李.md','/private/file-field-fixture/back\\slash.txt'];
const privateValues=paths=>{if(!Array.isArray(paths)||paths.some(path=>typeof path!=='string'||!path.startsWith('/private/file-field-fixture/')))throw Error('Invalid private file callback');paths.push('/private/callback-copy-only')};
exports.default=function FileField(){const ref=React.useRef(null),[invalid,setInvalid]=React.useState(false),[saved,setSaved]=React.useState(0);return React.createElement(Form,{actions:React.createElement(ActionPanel,null,
React.createElement(Action.SubmitForm,{title:'Submit Files',onSubmit:values=>{if(!values.files.length){setInvalid(true);return false}if(JSON.stringify(values.files)!==JSON.stringify(expected))throw Error('Private selected values were changed');values.files.push('/private/submission-copy-only');setInvalid(false);setSaved(value=>value+1)}}),
React.createElement(Action,{title:'Reset Files',onAction:()=>{ref.current.reset();setInvalid(false)}}))},
React.createElement(Form.FilePicker,{id:'files',title:'Attachments',info:'Only filenames are shown. Selected paths stay private.',defaultValue:[],storeValue:true,ref,error:invalid?'Choose a file before submitting.':undefined,onChange:paths=>{privateValues(paths);setInvalid(false)},onFocus:event=>privateValues(event.target.value),onBlur:event=>privateValues(event.target.value)}),
React.createElement(Form.Description,{title:'Submission',text:'Saved Submissions: '+saved}))};`

export async function prepareFileFieldPreview(root,scope) {
  check(scope); await prepareArgumentPreview(root,scope)
  const prepared=JSON.parse(readFileSync(join(root,'prepared.json'))),command=join(root,'command')
  writeFileSync(join(command,'package.json'),JSON.stringify({name:'file-field-proof',title:'Offline File Field',commands:[{name:'show',title:'File Field Fixture',mode:'view'}]}),{mode:0o600})
  writeFileSync(join(command,'show.js'),fileFieldCommand(),{mode:0o600})
  const {UserRaycastInstall}=await import('../src/user-raycast-install.ts')
  prepared.commandDigest=new UserRaycastInstall(join(root,'file-field-metadata')).prepare(command,'show').digest
  const renderer=await build({stdin:{contents:`import{createUserRaycastView}from'./src/user-raycast-renderer.ts';let view;const mount=()=>{view=createUserRaycastView(document,window.fixtureBridge,()=>{view.dispose();view.element.remove();mount()});document.querySelector('main').append(view.element)};mount();window.fileFieldView={dispose:()=>view.dispose()};document.body.dataset.proofMode='isolated-file-field';\n`+searchDropdownThemeFixture('File Fields'),resolveDir:repo,loader:'ts'},bundle:true,platform:'browser',format:'iife',write:false,metafile:true})
  writeFileSync(join(prepared.scene,'fixture.js'),renderer.outputFiles[0].contents,{mode:0o600})
  writeFileSync(join(prepared.scene,'fixture.html'),readFileSync(join(prepared.scene,'fixture.html'),'utf8').replaceAll('Command Inputs — No Native Effects','File Fields — No Native Effects').replace('Isolated first-party command inputs. No passwords are saved and no clipboard, files, accounts, or applications are changed.','First-party file fields with simulated selections. No native dialogs open and no personal files or accounts are accessed.'),{mode:0o600})
  prepared.filePicker=true;prepared.argumentInputs=false;prepared.mode='isolated-file-field';prepared.inputPins=pins(renderer)
  prepared.projectionMethod='Actual first-party public FilePicker child, selected production Main state/open/mutate/chooseFiles bindings, native selection validation, preload/IPC/guard, Manager and inert renderer; simulated dialog replies only. Not actual native-dialog, full Desktop, third-party, installed or human acceptance.'
  prepared.files=prepared.files.map(({name})=>{const bytes=readFileSync(join(prepared.scene,name));return{name,sha256:hash(bytes),bytes:bytes.length}})
  const main=await build({stdin:{contents:argumentMain(root,prepared),resolveDir:repo,loader:'ts'},bundle:true,platform:'node',format:'esm',external:['electron'],write:false,metafile:true})
  writeFileSync(join(root,'entry.mjs'),main.outputFiles[0].contents,{mode:0o600});prepared.mainInputPins=[...pins(main),{path:join(repo,'src/main.ts'),sha256:hash(readFileSync(join(repo,'src/main.ts')))}]
  prepared.entrySha256=hash(main.outputFiles[0].contents);prepared.commandPins=['package.json','show.js'].map(name=>({name,sha256:hash(readFileSync(join(command,name)))}))
  writeFileSync(join(root,'prepared.json'),JSON.stringify(prepared,null,2)+'\n',{mode:0o600});check(scope)
}

function measureField() {
  const button=document.querySelector('[data-user-raycast-file-field]'),row=button.closest('[data-slot="field"]'),canvas=document.createElement('canvas'),context=canvas.getContext('2d',{willReadFrequently:true});canvas.width=canvas.height=1
  const rgba=color=>{context.clearRect(0,0,1,1);context.fillStyle='transparent';context.fillStyle=color;context.fillRect(0,0,1,1);return [...context.getImageData(0,0,1,1).data]}
  const over=(front,back)=>front.slice(0,3).map((value,index)=>value*front[3]/255+back[index]*(1-front[3]/255)).concat(255)
  const background=element=>{const layers=[];for(let at=element;at;at=at.parentElement)layers.push(rgba(getComputedStyle(at).backgroundColor));return layers.reverse().reduce((back,front)=>over(front,back),[255,255,255,255])}
  const luminance=color=>color.slice(0,3).map(value=>value/255).map(value=>value<=.04045?value/12.92:((value+.055)/1.055)**2.4).reduce((sum,value,index)=>sum+value*[.2126,.7152,.0722][index],0)
  const contrast=element=>{const back=background(element),front=over(rgba(getComputedStyle(element).color),back),a=luminance(front),b=luminance(back);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)}
  const bounds=element=>{const box=element.getBoundingClientRect();return{x:box.x,y:box.y,width:box.width,height:box.height,right:box.right,bottom:box.bottom}}
  const style=getComputedStyle(button),back=background(button),outline=luminance(over(rgba(style.outlineColor),back)),base=luminance(back)
  return{viewport:[innerWidth,innerHeight],deviceScale:devicePixelRatio,expectedFont:getComputedStyle(button.parentElement).fontFamily,systemDark:matchMedia('(prefers-color-scheme: dark)').matches,button:{type:button.type,text:button.textContent,disabled:button.disabled,bounds:bounds(button),font:style.fontFamily,boxSizing:style.boxSizing,contrast:contrast(button),foreground:rgba(style.color),focusVisible:button.matches(':focus-visible'),focused:document.activeElement===button,outlineWidth:parseFloat(style.outlineWidth),focusContrast:(Math.max(outline,base)+.05)/(Math.min(outline,base)+.05)},expectedForeground:rgba(window.collectionFilterThemes.current.foreground),row:bounds(row),descriptions:(button.getAttribute('aria-describedby')||'').split(' ').filter(Boolean).map(id=>document.getElementById(id)).map(element=>({text:element.textContent,contrast:contrast(element),bounds:bounds(element)})),labels:[...button.labels].map(label=>label.textContent),names:[...row.querySelectorAll('ul li')].map(element=>element.textContent),animations:row.getAnimations({subtree:true}).filter(animation=>animation.playState==='running').length,privatePathsVisible:document.body.textContent.includes('/private/')}
}

export async function captureFileFieldPreview(root,scope) {
  check(scope)
  const prepared=JSON.parse(readFileSync(join(root,'prepared.json'))),plan=JSON.parse(readFileSync(join(root,'capture-plan.json'))),endpoint=new URL(plan.owned.cdpEndpoint)
  assert.ok(prepared.filePicker&&plan.owned.id&&Number.isSafeInteger(plan.owned.rootPid));assert.ok(endpoint.protocol==='http:'&&endpoint.hostname==='127.0.0.1'&&endpoint.port&&endpoint.pathname==='/'&&!endpoint.username&&!endpoint.password&&!endpoint.search&&!endpoint.hash)
  assert.ok(Date.now()<plan.captureDeadline&&plan.captureDeadline<prepared.deadline&&prepared.deadline<scope.workEnd);assert.equal(hash(readFileSync(join(root,'entry.mjs'))),prepared.entrySha256)
  for(const file of prepared.files)assert.equal(hash(readFileSync(join(prepared.scene,file.name))),file.sha256)
  const binding=resolvePlaywrightBinding(plan.playwrightModule),output=join(root,'unpublished'),errors=[],requests=[],captures=[],themes=[],observations=[];mkdirSync(output,{mode:0o700})
  const proof={scope:prepared.projectionMethod,owned:plan.owned,playwright:binding.proof,errors,requests,captures,themes,observations,captureChecksPassed:false,cleanupPending:true,publication:false}
  let browser,page,cdp,timer
  try {
    browser=await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint,{timeout:10000});timer=setTimeout(()=>{void browser.close().catch(()=>{})},Math.max(1,plan.captureDeadline-Date.now()))
    const url=pathToFileURL(join(prepared.scene,'fixture.html')).href;page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url()===url);assert.ok(page);page.setDefaultTimeout(8000)
    page.on('pageerror',error=>errors.push(String(error)));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});page.on('requestfailed',request=>errors.push(request.failure()?.errorText));page.on('request',request=>{if(!prepared.files.some(file=>request.url()===pathToFileURL(join(prepared.scene,file.name)).href)&&!request.url().startsWith('data:'))requests.push(request.url())})
    cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false});await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await page.reload({waitUntil:'load'})
    const button=name=>page.getByRole('button',{name,exact:true}),field=()=>button('Attachments'),open=()=>button('Open Command'),snapshot=()=>page.evaluate(()=>window.argumentProof.snapshot())
    const waitChoice=()=>waitForHostFunction(page,async()=>Boolean((await window.argumentProof.snapshot()).filePending),undefined,plan.captureDeadline)
    const waitIdle=()=>page.waitForFunction(()=>{const input=document.querySelector('[data-user-raycast-file-field]');return input&&!input.disabled})
    const names=()=>page.locator('[data-slot="field"] ul li').allTextContents()
    const shot=async name=>{const file=name+'.png';assert.ok(!captures.some(item=>item.file===file));await page.evaluate(()=>document.fonts.ready);const state=await page.evaluate(()=>({route:location.pathname,mode:document.body.dataset.proofMode,colorScheme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,node:typeof window.require,fontsReady:document.fonts.status==='loaded'}));assert.equal(state.route,new URL(url).pathname);assert.equal(state.mode,'isolated-file-field');assert.equal(state.node,'undefined');assert.equal(state.fontsReady,true);const bytes=await page.screenshot({type:'png',fullPage:false,animations:'disabled',scale:'device'});assert.deepEqual(pngDimensions(bytes),[3024,1898]);assert.ok(bytes.length<=8*1024*1024);save(join(output,file),bytes);captures.push({file,sha256:hash(bytes),bytes:bytes.length,css:[1512,949],pixels:[3024,1898],url:page.url(),state,mode:'isolated-file-field'})}
    const variants=await page.evaluate(()=>window.collectionFilterThemes.variants);assert.equal(variants.length,8)
    for(const theme of variants) {
      check(scope);await page.emulateMedia({colorScheme:theme.mode==='dark'?'light':'dark',reducedMotion:'reduce'});await page.evaluate(theme=>{document.documentElement.classList.toggle('dark',theme.mode!=='dark');window.collectionFilterThemes.apply(theme)},theme);await page.evaluate(mode=>window.argumentProof.appearance(mode),theme.mode)
      await open().waitFor();await open().click();await field().waitFor();await button('Reset Files').click();await page.getByText('No Files Selected',{exact:true}).waitFor()
      await button('Submit Files').click();await page.getByText('Choose a file before submitting.',{exact:true}).waitFor();const invalid=await page.evaluate(measureField);assert.equal(invalid.privatePathsVisible,false);assert.ok(invalid.descriptions.some(item=>item.text==='Choose a file before submitting.'&&item.contrast>=4.5))
      if(theme.file==='builtin-dark') {
        await shot('file-picker-required');await field().press('Space');await waitChoice();assert.equal(await field().isDisabled(),true);assert.equal(await field().getAttribute('aria-busy'),'true');assert.equal(await field().textContent(),'Choosing Files…');await page.evaluate(()=>window.argumentProof.fileFailure());await waitIdle();await page.getByText(/File selection is unavailable or no longer current\./).waitFor();assert.deepEqual(await names(),['No Files Selected']);await shot('file-picker-refused')
        await field().press('Enter');await waitChoice();await page.evaluate(()=>window.argumentProof.fileCancel());await waitIdle();assert.deepEqual(await names(),['No Files Selected']);observations.push('Refusal and cancellation preserve the empty field and allow retry without source onChange.')
      }
      await field().press('Space');await waitChoice();await field().evaluate(button=>button.click());const pending=await snapshot();assert.equal(pending.filePending,true);await page.evaluate(()=>window.argumentProof.fileSuccess());await page.getByText('Étude 李.md',{exact:true}).waitFor();await waitIdle();assert.deepEqual(await names(),['Étude 李.md','back\\slash.txt'])
      await button('Submit Files').click();await page.getByText('Saved Submissions: 1',{exact:true}).waitFor();await waitIdle();await field().focus();await field().press('Backspace');assert.equal(await field().count(),1);await field().press('Meta+Enter');await page.getByText('Saved Submissions: 2',{exact:true}).waitFor()
      assert.equal((await snapshot()).selections,pending.selections);await field().focus();const measure=await page.evaluate(measureField);assert.deepEqual(measure.viewport,[1512,949]);assert.equal(measure.deviceScale,2);assert.equal(measure.systemDark,theme.mode!=='dark');assert.deepEqual(measure.labels,['Attachments']);assert.equal(measure.button.font,measure.expectedFont);assert.equal(measure.privatePathsVisible,false);assert.deepEqual(measure.button.foreground,measure.expectedForeground);assert.ok(measure.button.contrast>=4.5);assert.ok(measure.descriptions.every(item=>item.contrast>=4.5));assert.ok(measure.button.focused&&measure.button.focusVisible&&measure.button.outlineWidth>=1&&measure.button.focusContrast>=3);assert.equal(measure.animations,0)
      if(theme.file==='builtin-dark'){const appearance=await page.evaluate(()=>({colorScheme:document.documentElement.style.colorScheme,skin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null}));assert.deepEqual(appearance,{colorScheme:'dark',skin:null,bodySkin:null})}
      await shot('file-picker-'+theme.file);themes.push({theme,invalid,measure})
      if(theme.file==='builtin-dark') {
        const before=(await snapshot()).selections;await button('Back to Search').click();await open().click();await field().waitFor();await page.getByText('Étude 李.md',{exact:true}).waitFor();assert.deepEqual(await names(),['Étude 李.md','back\\slash.txt']);await button('Submit Files').click();await page.getByText('Saved Submissions: 1',{exact:true}).waitFor();assert.equal((await snapshot()).selections,before);observations.push('Accepted paths restore in a fresh child without exposing paths or opening another simulated dialog.')
      }
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:320,height:949,deviceScaleFactor:2,mobile:false});const narrow=await page.evaluate(measureField);assert.ok(narrow.row.x>=0&&narrow.row.right<=320.5);assert.ok(narrow.button.bounds.right<=320.5);assert.ok(narrow.descriptions.every(item=>item.bounds.right<=320.5));themes.at(-1).narrow=narrow;await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
      await button('Back to Search').click()
    }
    await page.evaluate(()=>{window.fileFieldView.dispose();return window.argumentProof.closeOwner()});const final=await snapshot();assert.equal(final.nativeCalls,0);assert.deepEqual(final.errors,[]);assert.equal(final.cleanup,true);assert.equal(final.filePending,false);assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);assert.equal(captures.length,10)
    proof.manager=final;proof.captureChecksPassed=true;proof.observations.push('All eight canonical launcher palettes, exact capture geometry, keyboard/queue/reset/required/retry/private persistence/narrow-container behavior; zero actual native dialogs or external requests.')
  } catch (error) {
    proof.failure=String(error);if(page&&!page.isClosed())proof.failureState=await page.evaluate(()=>({mode:document.body.dataset.proofMode,text:document.body.innerText.slice(0,3000),buttons:[...document.querySelectorAll('button')].map(button=>({text:button.textContent,name:button.getAttribute('aria-label'),disabled:button.disabled})).slice(0,24)})).catch(()=>null)
    throw error
  } finally {
    clearTimeout(timer);await cdp?.detach().catch(()=>{});await browser?.close().catch(()=>{});save(join(output,'proof.json'),proof);stop()
  }
  check(scope);return proof
}
if(process.argv[1]===import.meta.filename){const[operation,root,scopePath]=process.argv.slice(2),scope=JSON.parse(readFileSync(scopePath));try{if(operation==='prepare')await prepareFileFieldPreview(root,scope);else if(operation==='capture')await captureFileFieldPreview(root,scope);else throw Error('Use prepare or capture')}finally{stop()}}
