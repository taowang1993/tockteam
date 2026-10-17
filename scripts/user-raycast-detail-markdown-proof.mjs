// Renderer-only Markdown proof. No app launch, product build, extension code or native effects.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { isAbsolute, join, resolve, relative } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { prepareGridPreview, openGridPreview } from './user-raycast-grid-proof.mjs'
import { buildTailwindCss } from './tailwind.mjs'
import { resolvePlaywrightBinding, validateState, pngDimensions } from './capture-tocktutor.mjs'
export { openGridPreview }
const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (root, name, value) => writeFileSync(join(root, name), typeof value === 'string' || Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2), { flag: 'wx', mode: 0o600 })
const required = ['src/user-raycast-detail-markdown.ts', 'tests/user-raycast-detail-markdown.test.ts', 'scripts/user-raycast-detail-markdown-proof.mjs', 'tests/user-raycast-detail-markdown-proof.test.ts'].map(name => join(repo, name))
const check = scope => {
  assert.ok(Date.now() + 5000 < scope.workEnd)
  for (const path of required) assert.ok(scope.sourceReadonlyPins.some(pin => pin.path === path), 'Freeze the Markdown source and proof inputs')
  for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path)
}
const markdown = '# Readable Detail\n\n**Bold** and *Italic* with `literal <script>`.\n\n> A quoted note.\n\n3. First item\n   - Nested item\n4. Second item\n\n```ts\nconst value = "<script>Not Executable</script>";\n```\n\n---\n\n[Website](https://example.invalid) and ![Preview](https://example.invalid/image)\n\n<img src="https://example.invalid/x" onerror="alert(1)">'

export async function prepareDetailMarkdownPreview(root, scope) {
  check(scope); await prepareGridPreview(root, scope)
  const prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
  save(root, 'tag-foundation.json', prepared)
  const tree = prepared.publicApiProjection, detail = tree.children[0]
  detail.props.markdown = markdown; detail.children.splice(1)
  detail.children[0].children.splice(2)
  detail.children[0].children[0].props = { title: 'Source', text: 'Isolated First-Party Component' }
  const fixture = `import { createUserRaycastView } from './src/user-raycast-renderer.ts';
const tree=${JSON.stringify(tree)};let listener,revision=-1;
const proof=window.detailMarkdownProof={events:[],mode:'isolated-detail-markdown',disposed:false};
const emit=()=>listener?.({type:++revision?'patch':'ready',extensionId:'detail-markdown',sessionId:'fixture-session',revision,root:tree});
const bridge={userRaycastState:async()=>({installed:true,enabled:true,digest:'a'.repeat(64),hasPrevious:false}),userRaycastOpen:async()=>emit(),userRaycastClose:async()=>{},userRaycastEvent:async event=>proof.events.push(event),onUserRaycastView:fn=>{listener=fn;return()=>{listener=undefined}}};
const view=createUserRaycastView(document,bridge,()=>{});document.querySelector('main').append(view.element);
proof.patch=markdown=>{tree.children[0].props.markdown=markdown;emit()};proof.reset=()=>proof.patch(${JSON.stringify(markdown)});proof.dispose=()=>{view.dispose();proof.disposed=true};document.body.dataset.proofMode=proof.mode;`
  let result
  try { result = await build({ stdin: { contents: fixture, resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true }) }
  finally { stop() }
  const css = await buildTailwindCss(repo, [{ base: join(repo, 'src'), pattern: 'user-raycast-detail-markdown.ts', negated: false }])
  for (const utility of ['.list-decimal', '.list-disc', '.font-mono', '.text-xl', '.border-l-2']) assert.ok(css.includes(utility), 'Markdown CSS discovery: ' + utility)
  writeFileSync(join(prepared.scene, 'fixture.js'), result.outputFiles[0].contents, { mode: 0o600 })
  writeFileSync(join(prepared.scene, 'theme.css'), readFileSync(join(prepared.scene, 'theme.css'), 'utf8') + '\n' + css, { mode: 0o600 })
  writeFileSync(join(prepared.scene, 'fixture.html'), '<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'self\'; style-src \'self\' \'unsafe-inline\'; font-src \'self\' data:; img-src \'self\' data:; connect-src \'none\'"><title>CommonMark Detail Preview</title><link rel="icon" href="data:,"><link rel="stylesheet" href="./theme.css"></head><body data-ds-dark-theme class="m-0 bg-background text-foreground"><h1 class="m-0 p-4 text-base font-semibold">CommonMark Detail Preview</h1><main></main><script src="./fixture.js"></script></body></html>', { mode: 0o600 })
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, sha256: hash(bytes), bytes: bytes.length } })
  prepared.previewMarkdown = true; prepared.CSSDiscovery = 'Current renderer plus CommonMark helper'; prepared.projectionMethod = 'Existing public Detail shape with first-party fixture-owned Markdown and metadata values; simulated bridge only'
  prepared.inputPins = Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => { const path = resolve(repo, name), bytes = readFileSync(path); return { path, sha256: hash(bytes), bytes: bytes.length } })
  assert.equal(prepared.inputPins.some(pin => /(?:^|\/)react(?:-dom)?(?:\/|@)/.test(pin.path)), false)
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2), { mode: 0o600 }); check(scope)
}

export async function captureDetailMarkdownPreview(root, scope) {
  check(scope)
  const plan = JSON.parse(readFileSync(join(root, 'plan.json'), 'utf8')), prepared = JSON.parse(readFileSync(join(root, 'prepared.json'), 'utf8'))
  assert.ok(prepared.previewMarkdown && plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid) && plan.owned.rootPid > 1 && Number.isSafeInteger(plan.owned.displayId) && plan.owned.displayId > 0)
  const endpoint = new URL(plan.owned.cdpEndpoint); assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.search && !endpoint.hash && !endpoint.username && !endpoint.password)
  assert.ok(plan.launchedAt <= Date.now() && Date.now() < plan.captureDeadline && plan.captureDeadline < scope.workEnd && plan.captureDeadline - plan.launchedAt <= 420000)
  assert.ok(isAbsolute(prepared.scene) && relative(realpathSync(root), prepared.scene).startsWith('scene-'))
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), errors = [], requests = [], witnesses = [], observations = [], output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: 'First-party Markdown renderer component with simulated bridge; not Host/child/full app/SDK/installed/native-effect/human acceptance', owned: plan.owned, prepared, sourcePins: scope.sourceReadonlyPins, playwrightBinding: binding.proof, errors, requests, witnesses, observations, cleanupPending: true, captureChecksPassed: false, publication: false }
  let browser, page, cdp, timer
  const sample = () => page.evaluate(async () => {
    await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const region = document.querySelector('[aria-label="Extension Detail"]'), body = region.querySelector('[data-slot="detail-text"]'), rect = element => { const r = element.getBoundingClientRect(); return { x:r.x,y:r.y,width:r.width,height:r.height,right:r.right,bottom:r.bottom } }
    return { geometry:[innerWidth,innerHeight,devicePixelRatio],colorScheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null,fontsReady:document.fonts.status==='loaded',route:location.pathname,mode:document.body.dataset.proofMode,text:document.body.innerText,activeHTML:region.querySelector('script,img,a,iframe,svg,[href],[src],[onerror]')!==null,heading:body.querySelector('h1')?.textContent,headingSize:body.querySelector('h1')&&getComputedStyle(body.querySelector('h1')).fontSize,bodySize:getComputedStyle(body).fontSize,bold:body.querySelector('strong')?.textContent,italic:body.querySelector('em')?.textContent,quote:body.querySelector('blockquote')?.textContent,orderedStart:body.querySelector('ol')?.start,orderedStyle:body.querySelector('ol')&&getComputedStyle(body.querySelector('ol')).listStyleType,nested:body.querySelector('ol ul li')?.textContent,code:body.querySelector('pre code')?.textContent,codeFont:body.querySelector('pre')&&getComputedStyle(body.querySelector('pre')).fontFamily,codeOverflow:body.querySelector('pre')&&getComputedStyle(body.querySelector('pre')).overflowX,rule:body.querySelectorAll('hr').length,metadata:region.querySelector('[aria-label="Detail Metadata"]')?.textContent,alert:body.getAttribute('role'),bodyBounds:rect(body),bounds:rect(region) }
  })
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout:10000 }); timer = setTimeout(() => { void browser.close().catch(() => {}) }, plan.captureDeadline-Date.now())
    const url = pathToFileURL(join(prepared.scene,'fixture.html')).href; page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url()===url);assert.ok(page,'Only the owned prepared fixture may be controlled');page.setDefaultTimeout(10000)
    page.on('pageerror',error=>errors.push(String(error)));page.on('console',message=>{if(message.type()==='error')errors.push(message.text())});page.on('requestfailed',request=>errors.push(request.failure()?.errorText));page.on('request',request=>{if(!prepared.files.some(file=>request.url()===pathToFileURL(join(prepared.scene,file.name)).href)&&!request.url().startsWith('data:'))requests.push(request.url())})
    const resourceTasks=[];page.on('response',response=>{if(response.url()!==pathToFileURL(join(prepared.scene,'fixture.js')).href)return;resourceTasks.push(response.body().then(bytes=>{assert.equal(hash(bytes),prepared.files.find(file=>file.name==='fixture.js').sha256);witnesses.push({sha256:hash(bytes),bytes:bytes.length})}).catch(error=>errors.push(String(error))))})
    cdp=await page.context().newCDPSession(page);await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false});await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});await page.reload({waitUntil:'load'});await page.locator('[data-user-raycast-action="open"]').click();await page.locator('[data-slot="detail-text"] h1').waitFor();await Promise.all(resourceTasks);assert.equal(witnesses.length,1)
    const state=await sample();observations.push({phase:'semantic-dark',state});validateState(state,{route:new URL(url).pathname,mode:'isolated-detail-markdown',text:['Readable Detail','Image Unavailable','Link Unavailable']});assert.equal(state.activeHTML,false);assert.equal(state.heading,'Readable Detail');assert.ok(parseFloat(state.headingSize)>parseFloat(state.bodySize));assert.equal(state.bold,'Bold');assert.equal(state.italic,'Italic');assert.equal(state.orderedStart,3);assert.equal(state.orderedStyle,'decimal');assert.equal(state.nested,'Nested item');assert.ok(state.code.includes('<script>Not Executable</script>'));assert.ok(/mono/i.test(state.codeFont));assert.equal(state.codeOverflow,'auto');assert.equal(state.rule,1)
    await page.evaluate(()=>window.detailMarkdownProof.patch('> '.repeat(40)+'Deep'));const invalid=await sample();observations.push({phase:'bounded-error',state:invalid});assert.equal(invalid.alert,'alert');assert.ok(invalid.text.includes('This Markdown could not be displayed.'));assert.ok(invalid.metadata.includes('Isolated First-Party Component'));await page.evaluate(()=>window.detailMarkdownProof.reset())
    await cdp.send('Emulation.setDeviceMetricsOverride',{width:480,height:949,deviceScaleFactor:2,mobile:false});const narrow=await sample();observations.push({phase:'narrow',state:narrow});assert.ok(narrow.bounds.right<=480&&narrow.bodyBounds.right<=480);await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
    await page.emulateMedia({colorScheme:'light'});const opposite=await sample();observations.push({phase:'explicit-dark/light-system',state:opposite});validateState(opposite,{route:new URL(url).pathname,mode:'isolated-detail-markdown',text:['Readable Detail']});await page.emulateMedia({colorScheme:'dark'});await page.locator('[data-slot="detail-text"] h1').scrollIntoViewIfNeeded();assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);proof.captureChecksPassed=true
  } catch(error) { proof.failure=String(error) }
  finally {
    if(page&&cdp)try { assert.ok(Date.now()<plan.captureDeadline);const state=await sample();validateState(state,{route:new URL(page.url()).pathname,mode:'isolated-detail-markdown',text:['Readable Detail']});const png=Buffer.from((await cdp.send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false})).data,'base64');assert.deepEqual(pngDimensions(png),[3024,1898]);assert.ok(png.length<=8*1024*1024);const file=proof.captureChecksPassed?'detail-markdown-preview.png':'detail-markdown-failure.png';save(output,file,png);proof.capture={file,sha256:hash(png),bytes:png.length,pixels:pngDimensions(png),state,rendererGeometryEmulated:true};await page.evaluate(()=>window.detailMarkdownProof.dispose());proof.disposed=await page.evaluate(()=>window.detailMarkdownProof.disposed) } catch(error) { proof.captureFailure=String(error);proof.captureChecksPassed=false }
    clearTimeout(timer);await cdp?.detach().catch(error=>errors.push(String(error)));await browser?.close().catch(error=>errors.push(String(error)));check(scope);proof.captureChecksPassed=proof.captureChecksPassed&&errors.length===0&&requests.length===0;proof.finishedAt=Date.now();save(output,'proof.json',proof)
  }
  console.log(JSON.stringify({output,captureChecksPassed:proof.captureChecksPassed,failure:proof.failure,captureFailure:proof.captureFailure,cleanupPending:true}));if(!proof.captureChecksPassed)process.exitCode=1
}
async function main() { const [mode,flag,input]=process.argv.slice(2);assert.ok(['prepare','capture'].includes(mode)&&flag==='--evidence'&&isAbsolute(input));const root=realpathSync(input),scope=JSON.parse(readFileSync(join(root,'scope.json'),'utf8'));if(mode==='prepare')await prepareDetailMarkdownPreview(root,scope);else await captureDetailMarkdownPreview(root,scope) }
if(process.argv[1]===fileURLToPath(import.meta.url))main().catch(error=>{stop();console.error(error);process.exitCode=1})
