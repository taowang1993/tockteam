// Exact approved commands in the existing Main/Manager/renderer scene. Never launches a GUI here.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { stringify } from 'node:querystring'
import { build, stop } from 'esbuild'
import { prepareCommandOwnerPreview, commandOwnerMain } from './user-raycast-command-owner-proof.mjs'
import { searchDropdownThemeFixture } from './user-raycast-search-dropdown-proof.mjs'
import { readFiles, digestFiles } from '../src/user-raycast-install.ts'
import { writeUserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { resolvePlaywrightBinding, pngDimensions } from './capture-tocktutor.mjs'

const repo = resolve(import.meta.dirname, '..'), hash = bytes => createHash('sha256').update(bytes).digest('hex')
const proofSha = '2e409e9e12e6f853a5140a3f4e0064ce6cc93204fec59b626d61c7f5b0beaa2b'
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, Buffer.isBuffer(value) || typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const pins = result => Object.keys(result.metafile.inputs).filter(name => name !== '<stdin>').map(name => ({ path: resolve(repo, name), sha256: hash(readFileSync(resolve(repo, name))) }))
const check = scope => { assert.ok(Date.now() + 5000 < scope.workEnd); for (const pin of scope.sourceReadonlyPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256, pin.path) }

export function reviewedTranslationResponses() {
  const url = (sl, tl) => 'https://translate.google.com/translate_a/single?' + stringify({ client: 'dict-chrome-ex', sl, tl, hl: tl, dt: ['at', 'bd', 'ex', 'ld', 'md', 'qca', 'rw', 'rm', 'ss', 't'], ie: 'UTF-8', oe: 'UTF-8', otf: 1, ssel: 0, tsel: 0, kc: 7, q: 'hello' })
  const response = (sl, tl, text) => ({ url: url(sl, tl), body: JSON.stringify([[[text, 'hello', null, null, 1]], null, sl, null, null, null, null, null, [[sl]]]), contentType: 'application/json', ignoreToken: true, tokenPrefix: 'hello104101108108111' })
  return [{ url: 'https://translate.google.com', body: `tkk:'${Math.floor(Date.now() / 3600000)}.123456'`, contentType: 'text/html' }, response('en', 'zh-CN', '你好'), response('zh-CN', 'en', 'hello')]
}

export function reviewedPreviewSelection(options) {
  assert.equal(options?.approved, true, 'Requires separate reviewed runtime approval')
  assert.ok(isAbsolute(options.proof))
  assert.equal(hash(readFileSync(options.proof)), proofSha, 'Exact reviewed output proof changed')
  const row = read(options.proof).admissionReceipt.results.find(row => row.success && row.folder === options.folder)
  assert.ok(row && row.selectedCommands.some(command => command.command === options.command && command.mode === 'view'), 'Choose an approved view command')
  assert.ok(['google-chrome', 'google-translate', 'kill-process', 'visual-studio-code-recent-projects'].includes(row.folder), 'Choose a supported reviewed view scene')
  assert.equal(digestFiles(readFiles(row.built)), row.digest)
  return row
}

export async function prepareReviewedCommandPreview(root, scope) {
  check(scope)
  const row = reviewedPreviewSelection(scope.reviewed), command = scope.reviewed.command
  let processFixtures = []
  if (row.folder === 'google-chrome') {
    assert.ok(isAbsolute(scope.reviewed.chromeFixtures))
    const metadata = read(scope.reviewed.chromeFixtures)
    processFixtures = metadata.fixtures
    assert.equal(processFixtures.length, 3)
    for (const fixture of processFixtures) {
      assert.equal(fixture.method, 'execFile'); assert.equal(fixture.file, 'osascript'); assert.equal(fixture.verifiedAgainstBundle, true)
      assert.equal(hash(readFileSync(join(repo, fixture.source.path))), fixture.source.sha256)
    }
  }
  await prepareCommandOwnerPreview(root, scope)
  const prepared = read(join(root, 'prepared.json'))
  // Replace only the disposable first-party fixture tree created above, retaining every approved file.
  rmSync(join(root, 'command'), { recursive: true }); writeUserRaycastFiles(join(root, 'command'), readFiles(row.built))
  assert.equal(digestFiles(readFiles(join(root, 'command'))), row.digest)
  const wrapper = join(root, 'controlled-node'), preload = join(root, 'controlled-preload.cjs')
  const fakePrefix = join(root, 'fixture-brew')
  if (row.folder === 'kill-process') processFixtures.push({ method: 'execFile', file: 'ps', args: ['-eo', 'pid,ppid,pcpu,rss,comm'], stdout: 'PID PPID %CPU RSS COMM\n900001 1 0.0 64 FixtureProcess\n' })
  processFixtures.push({ method: 'execSync', file: 'brew --prefix', args: [], stdout: fakePrefix + '\n' })
  const seed = row.folder === 'visual-studio-code-recent-projects' ? `const fs=require('node:fs'),path=require('node:path');if(fs.existsSync('/Applications/Visual Studio Code.app/Contents/Resources/app/product.json'))throw Error('Uncontrolled installed product metadata');const home=fs.realpathSync(process.env.HOME);if(!home.includes('/tockteam-user-raycast-')||!fs.lstatSync(home).isDirectory())throw Error('Expected private child HOME');fs.mkdirSync(path.join(home,'Fixture Project'),{mode:0o700});const storage=path.join(home,'Library/Application Support/Code/User/globalStorage');fs.mkdirSync(storage,{recursive:true,mode:0o700});fs.writeFileSync(path.join(storage,'storage.json'),JSON.stringify({backupWorkspaces:{folders:[{folderUri:'file://'+home+'/Fixture%20Project'}]}}),{flag:'wx',mode:0o600});` : ''
  const httpResponses = row.folder === 'google-translate' ? reviewedTranslationResponses() : undefined
  save(preload, seed + `require(${JSON.stringify(join(repo, 'scripts/user-raycast-controlled-runtime.cjs'))}).installControlledRuntime({journal:${JSON.stringify(root)}+'/controls-'+process.pid+'.jsonl',processes:${JSON.stringify(processFixtures)},httpResponses:${JSON.stringify(httpResponses)}})`)
  const quote = value => "'" + value.replaceAll("'", "'\\''") + "'"
  save(wrapper, `#!/bin/sh\nexec ${quote(prepared.nodePath)} --require ${quote(preload)} "$@"\n`)
  // The wrapper is first-party, private and executable; original extension modes and bytes stay unchanged.
  const { chmodSync } = await import('node:fs'); chmodSync(wrapper, 0o700)
  prepared.originalNode = { path: prepared.nodePath, sha256: prepared.nodeSha256 }
  prepared.nodePath = wrapper; prepared.nodeSha256 = hash(readFileSync(wrapper))
  prepared.runtimeControlPins = [wrapper, preload, prepared.originalNode.path, join(repo, 'scripts/user-raycast-controlled-runtime.cjs'), join(repo, 'scripts/user-raycast-controlled-http.cjs')].map(path => ({ path, sha256: hash(readFileSync(path)) }))
  if (row.folder === 'google-chrome') prepared.chromeFixture = { path: scope.reviewed.chromeFixtures, sha256: hash(readFileSync(scope.reviewed.chromeFixtures)) }
  prepared.commandDigest = row.digest; prepared.reviewed = { folder: row.folder, command, digest: row.digest, proofSha256: proofSha }
  if (row.folder === 'kill-process') prepared.systemImageFixture = { path: '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.icns', result: 'unavailable', realNativeReader: false, scope: 'Controlled absence; the actual public system-image helper is verified separately.' }
  prepared.mode = 'isolated-reviewed-command'; prepared.projectionMethod = 'Exact approved extension, controlled process/network calls, selected unchanged production Main ownership/IPC/preload, real Manager/Node child and inert renderer; no real apps/accounts/native effects or installed/human acceptance.'
  const renderer = await build({ stdin: { contents: `import{createUserRaycastView}from'./src/user-raycast-renderer.ts';const view=createUserRaycastView(document,window.fixtureBridge,()=>{});document.querySelector('main').append(view.element);window.argumentView={dispose:()=>view.dispose()};document.body.dataset.proofMode='isolated-reviewed-command';\n` + searchDropdownThemeFixture('Reviewed Extension'), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'browser', format: 'iife', write: false, metafile: true })
  writeFileSync(join(prepared.scene, 'fixture.js'), renderer.outputFiles[0].contents)
  writeFileSync(join(prepared.scene, 'fixture.html'), readFileSync(join(prepared.scene, 'fixture.html'), 'utf8').replaceAll('Command Ownership — No Native Effects', 'Reviewed Extension — Test Data').replace('First-party sibling commands in an isolated profile. No third-party code, native effects, accounts, or personal data.', 'Reviewed extension with test data and controlled effects in a disposable profile.'))
  prepared.inputPins = pins(renderer)
  prepared.files = prepared.files.map(({ name }) => { const bytes = readFileSync(join(prepared.scene, name)); return { name, bytes: bytes.length, sha256: hash(bytes) } })
  let main = commandOwnerMain(root, prepared)
  if (row.folder === 'kill-process') {
    const unavailableRead = "forSession:()=>async()=>{throw Error('Application reads are prohibited in this proof')}"
    assert.equal(main.split(unavailableRead).length, 2)
    main = main.replace(unavailableRead, "forSession:()=>async(request,current,signal)=>{assert.ok(current()&&!signal.aborted);assert.equal(request.kind,'system-icon');assert.equal(request.path,'/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.icns');proof.applicationReads++;write();throw Error('Controlled missing system image')}")
    const denyMode = 'trustedRaycastDenyEffectsProofEnabled=!prepared.installationSelection'
    assert.equal(main.split(denyMode).length, 2)
    main = main.replace(denyMode, 'trustedRaycastDenyEffectsProofEnabled=false')
    const managerClass = 'class UserRaycastManager extends Engine{async close()'
    assert.equal(main.split(managerClass).length, 2)
    main = main.replace(managerClass, "class UserRaycastManager extends Engine{send(owner,event){if(event.kind==='fieldChanged'){proof.fieldTrace??=[];if(proof.fieldTrace.length<16)proof.fieldTrace.push({kind:event.kind,revision:event.revision,eventId:event.eventId,latestRevision:proof.messages.at(-1)?.revision});write()}return super.send(owner,event)}async close()")
  }
  if (row.folder === 'visual-studio-code-recent-projects') {
    const unavailableRead = "forSession:()=>async()=>{throw Error('Application reads are prohibited in this proof')}"
    assert.equal(main.split(unavailableRead).length, 2)
    main = main.replace(unavailableRead, "forSession:()=>async(request,current,signal)=>{assert.ok(current()&&!signal.aborted);proof.applicationReads++;write();if(request.kind==='all')return[{name:'Visual Studio Code',path:join(root,'Fixture.app'),bundleId:'com.microsoft.VSCode'}];assert.equal(request.kind,'file-icon');assert.ok(request.path===join(root,'Fixture.app')||request.path.includes('/tockteam-user-raycast-'));throw Error('Controlled missing fixture artwork')}")
    const application = "application:async(path,current,signal)=>{assert.ok(prepared.installationSelection&&current()&&!signal.aborted);assert.equal(path,'/Applications/Preference Fixture.app');proof.applicationReads++;write();return{name:'Preference Fixture',path,bundleId:'test.preference.fixture'}}"
    assert.equal(main.split(application).length, 2)
    main = main.replace(application, "application:async(path,current,signal)=>{assert.ok(current()&&!signal.aborted);assert.equal(path,join(root,'Fixture.app'));proof.applicationReads++;write();return{name:'Fixture Application',path,bundleId:'test.fixture.application'}}")
    const denyMode = 'trustedRaycastDenyEffectsProofEnabled=!prepared.installationSelection'
    assert.equal(main.split(denyMode).length, 2); main = main.replace(denyMode, 'trustedRaycastDenyEffectsProofEnabled=false')
    const managerClass = 'class UserRaycastManager extends Engine{async close()'
    assert.equal(main.split(managerClass).length, 2)
    main = main.replace(managerClass, "class UserRaycastManager extends Engine{send(owner,event){if(event.kind==='fieldChanged'){proof.fieldTrace??=[];if(proof.fieldTrace.length<16)proof.fieldTrace.push({kind:event.kind,revision:event.revision,eventId:event.eventId,initialSelection:event.initialSelection===true,latestRevision:proof.messages.at(-1)?.revision});write()}return super.send(owner,event)}async close()")
  }
  const files = 'for(const file of prepared.files)'
  assert.equal(main.split(files).length, 2)
  main = main.replace(files, 'for(const pin of prepared.runtimeControlPins)assert.equal(createHash(\'sha256\').update(readFileSync(pin.path)).digest(\'hex\'),pin.sha256);' + files)
  const selection = "userRaycastInstall.prepare(join(root,'command'),'show')"
  assert.equal(main.split(selection).length, 2); main = main.replace(selection, `userRaycastInstall.prepare(join(root,'command'),${JSON.stringify(command)})`)
  if (row.folder === 'google-translate') {
    const enabled = 'userRaycastInstall.approve(selected.digest);userRaycastInstall.enable();'
    assert.equal(main.split(enabled).length, 2)
    main = main.replace(enabled, enabled + `const prefs=userRaycastInstall.preferences(${JSON.stringify(command)},selected.digest);userRaycastInstall.updatePreferences(${JSON.stringify(command)},selected.digest,prefs.revision,{autoInput:false,langFrom:'en',lang1:'zh-CN',lang2:'fr',proxy:''});`)
    const clipboard = 'clipboard={writeText:deny,readText:deny}'
    assert.equal(main.split(clipboard).length, 2)
    main = main.replace(clipboard, "clipboard={writeText:text=>{assert.equal(text,'你好');proof.controlledCopies??=[];proof.controlledCopies.push(text);write()},readText:()=>proof.controlledCopies?.at(-1)}")
    const denyMode = 'trustedRaycastDenyEffectsProofEnabled=!prepared.installationSelection'
    assert.equal(main.split(denyMode).length, 2); main = main.replace(denyMode, 'trustedRaycastDenyEffectsProofEnabled=false')
  }
  if (row.folder === 'visual-studio-code-recent-projects') {
    const enabled = 'userRaycastInstall.approve(selected.digest);userRaycastInstall.enable();'
    assert.equal(main.split(enabled).length, 2)
    main = main.replace(enabled, enabled + `const prefs=userRaycastInstall.preferences(${JSON.stringify(command)},selected.digest);userRaycastInstall.updatePreferences(${JSON.stringify(command)},selected.digest,prefs.revision,{showGitBranch:false,terminalApp:join(root,'Fixture.app')});`)
  }
  const bundled = await build({ stdin: { contents: main, resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true })
  writeFileSync(join(root, 'entry.mjs'), bundled.outputFiles[0].contents)
  prepared.mainInputPins = [...pins(bundled), { path: join(repo, 'src/main.ts'), sha256: hash(readFileSync(join(repo, 'src/main.ts'))) }]
  prepared.entrySha256 = hash(bundled.outputFiles[0].contents)
  prepared.commandPins = [...readFiles(join(root, 'command'))].map(([name, bytes]) => ({ name, sha256: hash(bytes) }))
  writeFileSync(join(root, 'prepared.json'), JSON.stringify(prepared, null, 2) + '\n')
  check(scope)
}

export async function captureReviewedCommandPreview(root, scope) {
  check(scope)
  const prepared = read(join(root, 'prepared.json')), plan = read(join(root, 'capture-plan.json'))
  assert.equal(prepared.mode, 'isolated-reviewed-command'); assert.ok(plan.owned?.id && Number.isSafeInteger(plan.owned.rootPid))
  const endpoint = new URL(plan.owned.cdpEndpoint)
  assert.ok(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1' && endpoint.port && endpoint.pathname === '/' && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash)
  assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline && prepared.deadline < scope.workEnd)
  assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256)
  for (const pin of prepared.runtimeControlPins) assert.equal(hash(readFileSync(pin.path)), pin.sha256)
  for (const file of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, file.name))), file.sha256)
  const binding = resolvePlaywrightBinding(plan.playwrightModule), output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { scope: prepared.projectionMethod, owned: plan.owned, reviewed: prepared.reviewed, errors: [], requests: [], captures: [], themes: [], captureChecksPassed: false, managerClosed: false }
  let browser, page, cdp, timer
  try {
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    timer = setTimeout(() => { void browser.close().catch(() => {}) }, Math.max(1, plan.captureDeadline - Date.now()))
    const url = pathToFileURL(join(prepared.scene, 'fixture.html')).href
    page = browser.contexts().flatMap(context => context.pages()).find(page => page.url() === url); assert.ok(page); page.setDefaultTimeout(10000)
    page.on('pageerror', error => proof.errors.push(String(error))); page.on('console', message => { if (message.type() === 'error') proof.errors.push(message.text()) })
    page.on('requestfailed', request => proof.errors.push(request.failure()?.errorText))
    page.on('request', request => { if (!prepared.files.some(file => request.url() === pathToFileURL(join(prepared.scene, file.name)).href) && !request.url().startsWith('data:')) proof.requests.push(request.url()) })
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' }); await page.reload({ waitUntil: 'load' })
    await page.evaluate(() => window.collectionFilterThemes.apply(window.collectionFilterThemes.variants.find(theme => theme.mode === 'dark' && theme.skinId === null)))
    await page.locator('[data-user-raycast-action="open"]').click()
    const button = name => page.getByRole('button', { name, exact: true })
    if (prepared.reviewed.folder === 'google-chrome') await page.getByText('Fixture Tab', { exact: true }).first().waitFor()
    else if (prepared.reviewed.folder === 'google-translate') {
      await button('Language Set').waitFor()
      await page.getByRole('searchbox', { name: 'Search Extension', exact: true }).fill('hello')
      await page.getByText('你好', { exact: true }).first().waitFor()
    }
    else await page.getByText(prepared.reviewed.folder === 'kill-process' ? 'FixtureProcess' : 'Fixture Project', { exact: true }).waitFor()
    const capture = async file => {
      const state = await page.evaluate(async () => { await document.fonts.ready; await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); return { geometry: [innerWidth, innerHeight, devicePixelRatio], colorScheme: document.documentElement.style.colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, mode: document.body.dataset.proofMode, route: location.pathname, text: document.body.innerText, node: typeof window.require } })
      assert.deepEqual(state.geometry, [1512, 949, 2]); assert.equal(state.colorScheme, 'dark'); assert.equal(state.rootSkin, null); assert.equal(state.mode, prepared.mode); assert.equal(state.route, new URL(url).pathname); assert.equal(state.node, 'undefined')
      assert.ok(!/Field event is stale or busy|Error invoking remote method/.test(state.text), 'Command startup must not show an event failure')
      const bytes = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64')
      assert.deepEqual(pngDimensions(bytes), [3024, 1898]); assert.ok(bytes.length < 8 * 1024 * 1024); save(join(output, file), bytes)
      proof.captures.push({ file, sha256: hash(bytes), bytes: bytes.length, pixels: pngDimensions(bytes), state })
    }
    await capture('command-dark.png')
    if (prepared.reviewed.folder === 'google-chrome') {
      await button('Actions').click(); await page.getByRole('option', { name: 'Create Quicklink', exact: true }).click()
      await page.getByRole('alert').filter({ hasText: 'Action.CreateQuicklink is unavailable in TockTeam' }).waitFor()
      await capture('unavailable-action-dark.png')
    } else if (prepared.reviewed.folder === 'google-translate') {
      await button('Copy Translation').first().click()
      const deadline = Date.now() + 5000
      while (Date.now() < deadline && !read(join(root, 'manager-proof.json')).messages.some(message => message.type === 'outcome')) await new Promise(resolve => setTimeout(resolve, 25))
      const result = read(join(root, 'manager-proof.json'))
      assert.deepEqual(result.controlledCopies, ['你好']); assert.equal(result.messages.findLast(message => message.type === 'outcome')?.succeeded, true)
      proof.controlledCopies = result.controlledCopies
      await capture('copy-dark.png')
    } else if (prepared.reviewed.folder === 'kill-process') {
      assert.equal((await page.locator('body').innerText()).includes('/System/'), false)
      await button('Actions').click()
      await page.getByRole('option', { name: 'Kill', exact: true }).waitFor()
      await page.getByRole('option', { name: 'Reload', exact: true }).waitFor()
      await capture('actions-dark.png')
    } else {
      await button('Actions').click()
      await page.getByRole('option', { name: /^Open in Code/ }).first().waitFor()
      await capture('actions-dark.png')
    }
    proof.manager = await page.evaluate(() => window.argumentProof.snapshot())
    if (prepared.reviewed.folder === 'kill-process') assert.equal(proof.manager.applicationReads, 1)
    assert.equal(proof.manager.nativeCalls, 0); assert.deepEqual(proof.manager.errors, []); assert.deepEqual(proof.errors, []); assert.deepEqual(proof.requests, [])
    proof.themes.push({ mode: 'dark', skinId: null }); proof.captureChecksPassed = true
  } catch (error) { proof.failure = String(error); if (page && !page.isClosed()) proof.failureState = await page.locator('body').innerText().catch(() => null); throw error }
  finally {
    if (page && !page.isClosed()) try { await page.evaluate(async () => { await window.argumentProof.closeOwner(); window.argumentView.dispose() }); proof.managerClosed = true } catch (error) { proof.cleanupFailure = String(error); proof.captureChecksPassed = false }
    clearTimeout(timer); await cdp?.detach().catch(() => {}); await browser?.close().catch(() => {}); save(join(output, 'proof.json'), proof)
  }
  check(scope); return proof
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) {
  const [operation, root] = process.argv.slice(2), scope = read(join(root, 'scope.json'))
  try { if (operation === 'capture') await captureReviewedCommandPreview(root, scope); else throw Error('Use the owned main-display supervisor to prepare and launch') } finally { stop() }
}
