// First-party renderer component proof; launches only through extended_display's existing window adapter.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { isAbsolute, join, resolve, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareDetailMarkdownPreview, openGridPreview } from './user-raycast-detail-markdown-proof.mjs'
import { resolvePlaywrightBinding, validateState, pngDimensions } from './capture-tocktutor.mjs'
export { openGridPreview }
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (root, name, value) => writeFileSync(join(root, name), Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2), { flag: 'wx', mode: 0o600 })
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }

export function detailLinkFixture(tree) {
  return `import { createUserRaycastView } from './src/user-raycast-renderer.ts';
const base=${JSON.stringify(tree)};let listener,revision=-1,screen='standalone',pending;
const proof=window.detailLinkProof={events:[],mode:'isolated-detail-links',disposed:false};
const detail=id=>{const node=structuredClone(base.children[0]);const link=node.children[0].children.at(-1);link.props.actionEventId=id==='first'?'action-10':id==='second'?'action-20':'action-0';if(id!=='standalone')node.children.splice(1);return node};
const current=()=>screen==='standalone'?{type:'root',props:{},children:[detail('standalone')]}:{type:'root',props:{navigationKey:1,navigationDepth:1},children:[{type:'raycast-list',props:{isShowingDetail:true},children:['first','second'].map(id=>({type:'raycast-list-item',props:{id,title:id==='first'?'First Item':'Second Item'},children:[detail(id)]}))}]};
const emit=()=>listener?.({type:++revision?'patch':'ready',extensionId:'detail-links',sessionId:'fixture-session',revision,root:current()});
proof.patch=emit;proof.items=()=>{screen='items';emit()};proof.standalone=()=>{screen='standalone';emit()};proof.complete=succeeded=>{if(!pending)throw Error('No pending Link');const event=pending;pending=undefined;listener?.({type:'outcome',extensionId:'detail-links',sessionId:event.sessionId,revision:event.revision,eventId:event.eventId,succeeded,message:succeeded?'':'Fixture Browser Unavailable'})};
const bridge={userRaycastState:async()=>({installed:true,enabled:true,digest:'a'.repeat(64),hasPrevious:false}),userRaycastOpen:async()=>emit(),userRaycastClose:async()=>{},onUserRaycastView:fn=>{listener=fn;return()=>{listener=undefined}},userRaycastEvent:async event=>{if(event.sessionId!=='fixture-session'||event.revision!==revision||pending)throw Error('Stale or duplicate fixture event');proof.events.push({...event});pending=event}};
const view=createUserRaycastView(document,bridge,()=>{});document.querySelector('main').append(view.element);proof.dispose=()=>{view.dispose();proof.disposed=true};document.body.dataset.proofMode=proof.mode;`
}

export async function prepareDetailLinkPreview(root, scope) {
  check(scope); await prepareDetailMarkdownPreview(root, scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8')), tree = prepared.publicApiProjection
  // The frozen Grid helper already resolves the API's React binding. No extension or effect is invoked.
  const api = await import('../src/trusted-raycast-compat-api.ts'), previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  let link
  try { process.env.TOCKTEAM_USER_RAYCAST_ID = 'detail-links'; link = api.Detail.Metadata.Link({ title: 'Website', text: 'Open the Example Website', target: 'https://example.invalid' }) }
  finally { if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID; else process.env.TOCKTEAM_USER_RAYCAST_ID = previous }
  assert.equal(typeof link.props.onAction, 'function')
  tree.children[0].children[0].children.push({ type: String(link.type), props: { title: link.props.title, text: link.props.text, actionEventId: 'action-0' }, children: [] })
  assert.equal(JSON.stringify(tree).includes('target'), false)
  const result = await build({ stdin: { contents: detailLinkFixture(tree), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true }).finally(() => stop())
  writeFileSync(join(prepared.scene, 'fixture.js'), result.outputFiles[0].contents, { mode: 0o600 })
  const html = readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('CommonMark Detail Preview', 'Detail Website Link Preview')
  writeFileSync(join(prepared.scene, 'fixture.html'), html, { mode: 0o600 })
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  prepared.previewWebLinks = true; prepared.projectionMethod = 'Current public Metadata.Link title/text plus fixture-owned handle, with simulated bridge and outcome; no real Host/child/native effects'
  prepared.inputPins = Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name), bytes = readFileSync(path); return { path, sha256: hash(bytes), bytes: bytes.length } })
  assert.equal(prepared.inputPins.some(pin => /(?:^|\/)react(?:-dom)?(?:\/|@)/.test(pin.path)), false)
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2), { mode: 0o600 }); check(scope)
}

export async function captureDetailLinkPreview(root, scope) {
  check(scope)
  const plan = JSON.parse(readFileSync(join(root, 'plan.json'), 'utf8')), prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
  assert.ok(prepared.previewWebLinks && plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid) && plan.owned.rootPid > 1 && Number.isSafeInteger(plan.owned.displayId) && plan.owned.displayId > 0)
  const endpoint = new URL(plan.owned.cdpEndpoint); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.search && !endpoint.hash && !endpoint.username && !endpoint.password)
  assert.ok(plan.launchedAt <= Date.now() && Date.now() < plan.captureDeadline && plan.captureDeadline < scope.workEnd && plan.captureDeadline - plan.launchedAt <= 420000)
  assert.ok(isAbsolute(prepared.scene) && relative(realpathSync(root), prepared.scene).startsWith('scene-'))
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], requests = [], witnesses = [], observations = [], output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: 'First-party Link renderer component; simulated bridge/outcomes; not full app/child/Host/native browser/installed/SDK/human acceptance', owned: plan.owned, prepared, sourcePins: scope.sourceReadonlyPins, playwrightBinding: binding.proof, errors, requests, witnesses, observations, cleanupPending: true, captureChecksPassed: false, publication: false }
  let browser, page, cdp, timer
  const sample = () => page.evaluate(async () => {
    await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const region=document.querySelector('[aria-label="Extension Detail"]'),metadata=region.querySelector('[aria-label="Detail Metadata"]'),button=metadata.querySelector('button'),rect=element=>{const r=element.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom}}
    return {geometry:[innerWidth,innerHeight,devicePixelRatio],colorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,fontsReady:document.fonts.status==='loaded',route:location.pathname,mode:document.body.dataset.proofMode,text:document.body.innerText,activeHTML:region.querySelector('a,img,script,iframe,[href],[src],[onerror]')!==null,events:window.detailLinkProof.events.map(event=>({...event})),control:{text:button.textContent,type:button.type,tabIndex:button.tabIndex,disabled:button.disabled,focused:document.activeElement===button,outline:getComputedStyle(button).outlineWidth,bounds:rect(button)},bounds:rect(region),metadataBounds:rect(metadata)}
  })
  try {
    browser=await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint,{timeout:10000});timer=setTimeout(()=>{void browser.close().catch(()=>{})},plan.captureDeadline-Date.now())
    const url=pathToFileURL(join(prepared.scene,'fixture.html')).href;page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url()===url);assert.ok(page,'Only the owned prepared fixture may be controlled');page.setDefaultTimeout(10000)
    page.on('pageerror',error=>errors.push(String(error)));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});page.on('requestfailed',request=>errors.push(request.failure()?.errorText));page.on('request',request=>{if(!prepared.files.some(file=>request.url()===pathToFileURL(join(prepared.scene,file.name)).href)&&!request.url().startsWith('data:'))requests.push(request.url())})
    const resources=[];page.on('response',response=>{if(response.url()!==pathToFileURL(join(prepared.scene,'fixture.js')).href)return;resources.push(response.body().then(bytes=>{assert.equal(hash(bytes),prepared.files.find(file=>file.name==='fixture.js').sha256);witnesses.push({sha256:hash(bytes),bytes:bytes.length})}).catch(error=>errors.push(String(error))))})
    cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false});await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await page.reload({waitUntil:'load'});await page.locator('[data-user-raycast-action="open"]').click();await page.getByRole('button',{name:'Open the Example Website',exact:true}).waitFor();await Promise.all(resources);assert.equal(witnesses.length,1)
    const control=()=>page.getByRole('button',{name:'Open the Example Website',exact:true})
    await page.getByRole('button',{name:'Open the Example Website',exact:true}).focus();await control().press('Tab');await page.keyboard.press('Shift+Tab');assert.equal((await sample()).control.focused,true,'Native Tab returns to the Link')
    await page.evaluate(()=>window.detailLinkProof.patch());assert.equal((await sample()).control.focused,true,'Content-only patch preserves Link focus')
    const initial=await sample();observations.push({phase:'keyboard-ready',state:initial});validateState(initial,{route:new URL(url).pathname,mode:'isolated-detail-links',text:['Readable Detail','Open the Example Website']});assert.equal(initial.activeHTML,false);assert.equal(initial.control.type,'button');assert.equal(initial.control.tabIndex,0);assert.ok(parseFloat(initial.control.outline)>=2)
    await control().press('Enter');await page.waitForFunction(()=>window.detailLinkProof.events.length===1);assert.equal(await control().isDisabled(),true);await page.evaluate(()=>document.querySelector('[aria-label="Detail Metadata"] button').click());assert.equal((await sample()).events.length,1)
    await page.evaluate(()=>window.detailLinkProof.complete(false));await page.getByRole('alert').filter({hasText:'Fixture Browser Unavailable'}).waitFor();assert.equal(await control().isEnabled(),true);observations.push({phase:'failed-adapter-recovered',state:await sample()})
    await control().focus();await control().press('Space');await page.waitForFunction(()=>window.detailLinkProof.events.length===2);await page.evaluate(()=>window.detailLinkProof.complete(true));assert.equal(await control().isEnabled(),true)
    await page.evaluate(()=>window.detailLinkProof.items());await page.locator('[aria-label="Selected Item Detail"]').waitFor();await page.evaluate(()=>{window.detailLinkProof.retired=document.querySelector('[aria-label="Detail Metadata"] button')});await page.locator('[data-item-id="second"]').click();const before=(await sample()).events.length;await page.evaluate(()=>window.detailLinkProof.retired.click());assert.equal((await sample()).events.length,before)
    await control().click();await page.waitForFunction(()=>window.detailLinkProof.events.at(-1)?.eventId==='action-20');await page.evaluate(()=>window.detailLinkProof.complete(true));observations.push({phase:'selected-detail',state:await sample()});await page.evaluate(()=>window.detailLinkProof.standalone())
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:480,height:949,deviceScaleFactor:2,mobile:false});const narrow=await sample();observations.push({phase:'narrow',state:narrow});assert.ok(narrow.bounds.right<=480&&narrow.control.bounds.right<=480);await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
    await page.emulateMedia({colorScheme:'light'});const opposite=await sample();observations.push({phase:'explicit-dark/light-system',state:opposite});validateState(opposite,{route:new URL(url).pathname,mode:'isolated-detail-links',text:['Open the Example Website']});await page.emulateMedia({colorScheme:'dark'});await control().focus();assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);proof.captureChecksPassed=true
  } catch(error) { proof.failure=String(error) }
  finally {
    if(page&&cdp)try { assert.ok(Date.now()<plan.captureDeadline);const state=await sample();validateState(state,{route:new URL(page.url()).pathname,mode:'isolated-detail-links',text:['Open the Example Website']});const png=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64');assert.deepEqual(pngDimensions(png),[3024,1898]);assert.ok(png.length<=8*1024*1024);const file=proof.captureChecksPassed?'detail-links-preview.png':'detail-links-failure.png';save(output,file,png);proof.capture={file,sha256:hash(png),bytes:png.length,pixels:pngDimensions(png),state,rendererGeometryEmulated:true,nativeAcceptance:false};await page.evaluate(()=>window.detailLinkProof.dispose());proof.disposed=await page.evaluate(()=>window.detailLinkProof.disposed) } catch(error) { proof.captureFailure=String(error);proof.captureChecksPassed=false }
    clearTimeout(timer);await cdp?.detach().catch(error=>errors.push(String(error)));await browser?.close().catch(error=>errors.push(String(error)));check(scope);proof.captureChecksPassed=proof.captureChecksPassed&&errors.length===0&&requests.length===0;proof.finishedAt=Date.now();save(output,'proof.json',proof)
  }
  console.log(JSON.stringify({output,captureChecksPassed:proof.captureChecksPassed,failure:proof.failure,captureFailure:proof.captureFailure,cleanupPending:true}));if(!proof.captureChecksPassed)process.exitCode=1
}
async function main() { const [mode,flag,input]=process.argv.slice(2);assert.ok(['prepare','capture'].includes(mode)&&flag==='--evidence'&&isAbsolute(input));const root=realpathSync(input),scope=JSON.parse(readFileSync(join(root,'scope.json'),'utf8'));if(mode==='prepare')await prepareDetailLinkPreview(root,scope);else await captureDetailLinkPreview(root,scope) }
if(process.argv[1]===fileURLToPath(import.meta.url))main().catch(error=>{stop();console.error(error);process.exitCode=1})
