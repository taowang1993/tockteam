// Bounded, human-authorized private macOS package verification; never installs in /Applications.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { constants, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { captureRun, classifyCaptureCancellation, executeSurface, resolvePlaywrightBinding, selectSurfaces } from './capture-tocktutor.mjs'
import { collectMainDisplayProcesses, superviseMainDisplayCapture } from './tocktutor-main-display-proof.mjs'
import { replaceMacBundle, validateMacBundle } from './install-mac.mjs'
import { freePort, launchPackaged } from './launcher-packaged-smoke.mjs'
import { stopChildProcess } from './process-cleanup.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = value => createHash('sha256').update(value).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const inside = (root, path) => { const part = relative(root, path); return part !== '' && part !== '..' && !part.startsWith('../') && !isAbsolute(part) }
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const census = () => execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,lstart=,command='], { encoding: 'utf8', timeout: 5000, env: { ...process.env, LC_ALL: 'C' } }).split('\n').flatMap(line => {
  const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
  return match ? [{ pid: +match[1], parent: +match[2], group: +match[3], birth: match[4], command: match[5] }] : []
})
const identity = row => `${row.pid}:${row.birth}`

export function selectInstalledTockTutorSurfaces(selection) {
  const selected = selectSurfaces(selection)
  assert.ok(selected.every(surface => !['marketplace', 'web-viewer'].includes(surface.id)), 'Only offline TockTutor scenes are authorized by this proof')
  return selected
}

async function main() {
  const { values } = parseArgs({ options: {
    'main-display-authorized': { type: 'boolean' }, 'package-proof': { type: 'string' }, 'package-proof-sha256': { type: 'string' },
    'fixture-result': { type: 'string' }, 'playwright-module': { type: 'string' }, surface: { type: 'string', default: 'reading,live-preview,source,new-note,recovery' },
  } })
  assert.equal(values['main-display-authorized'], true, 'Requires direct human main-display authorization')
  assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64')
  const selected = selectInstalledTockTutorSurfaces(values.surface)
  const binding = resolvePlaywrightBinding(values['playwright-module'])
  assert.match(values['package-proof-sha256'] ?? '', /^[a-f0-9]{64}$/u)
  assert.equal(hash(readFileSync(values['package-proof'])), values['package-proof-sha256'], 'Approved package proof changed')
  const packageProof = read(values['package-proof']), sourceApp = realpathSync(packageProof.privateApp)
  assert.ok(inside(join(repo, '.cache'), sourceApp), 'Use the sealed private package, never a user installed app')
  const asarPath = join(sourceApp, 'Contents/Resources/app.asar'), asarSha256 = packageProof.inspection.archive.sha256
  assert.equal(hash(readFileSync(asarPath)), asarSha256)
  const fixtureResult = read(values['fixture-result'])
  assert.equal(fixtureResult.checksPassed, true); assert.equal(fixtureResult.cleanupPassed, true)
  assert.match(fixtureResult.privateRoot, /^\/private\/tmp\/tocktutor-main-display\.noindex-/u)
  const previous = read(join(fixtureResult.privateRoot, 'plan.json'))
  const privateRoot = realpathSync(mkdtempSync('/tmp/tocktutor-installed-proof.noindex-'))
  const cache = join(privateRoot, 'cache.noindex'), app = join(cache, 'Applications/TockTeam Desktop.app'), userData = join(cache, 'user-data'), fixtureRoot = join(privateRoot, 'vault')
  for (const path of [dirname(app), userData, fixtureRoot]) mkdirSync(path, { recursive: true, mode: 0o700 })
  process.env.TOCKTEAM_INSTALLED_SMOKE_TEMP_ROOT = cache
  const plan = { ...previous, privateRoot, fixtureRoot, clients: [], files: { ...previous.files }, approvedSurfaces: selected.map(surface => surface.id) }
  for (const [path, expected] of Object.entries(plan.files)) {
    assert.ok(inside(previous.fixtureRoot, resolve(previous.fixtureRoot, path)) && inside(fixtureRoot, resolve(fixtureRoot, path)))
    const value = readFileSync(join(previous.fixtureRoot, path)); assert.equal(hash(value), expected)
    mkdirSync(dirname(join(fixtureRoot, path)), { recursive: true }); writeFileSync(join(fixtureRoot, path), value, { mode: 0o600, flag: 'wx' })
  }
  for (const client of previous.clients) {
    const path = join(privateRoot, client.packageId.split('/').at(-1) + '.normalized-body.js'), value = readFileSync(client.path)
    assert.ok(inside(previous.privateRoot, realpathSync(client.path))); assert.equal(hash(value), client.sha256)
    writeFileSync(path, value, { mode: 0o600, flag: 'wx' }); plan.clients.push({ ...client, path })
  }
  for (const path of ['tocktutor/vault-state', 'launcher']) mkdirSync(join(userData, path), { recursive: true })
  save(join(userData, 'skins.json'), { activeId: null, fallbackTheme: 'dark' })
  save(join(userData, 'tocktutor/vault-state/selection.json'), { activeRoot: fixtureRoot, recents: [] })
  save(join(userData, 'launcher/settings.json'), { 'extensions.enabledExtensionIds': [], 'general.hotkey.enabled': false, 'general.tray.showIcon': false, 'appearance.showAppIconInDock': false, 'window.showOnStartup': false, 'window.visibleOnAllWorkspaces': false, 'window.alwaysOnTop': false, 'advanced.rescanExtensionsOnStartup': false })
  const outputs = [...read(join(repo, '.beads/reports/2026-10-21-tocktutor-current-root-reproducibility.json')).outputs, ...read(join(repo, '.beads/reports/2026-10-20-tocktutor-final-nested-rebuild.json')).reproducible.files]
  for (const output of outputs) assert.equal(hash(readFileSync(join(repo, output.path))), output.sha256)
  const report = { startedAt: new Date().toISOString(), sourceRevision: execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(), privateRoot, cache, sourceApp, app, asarSha256, selected: plan.approvedSurfaces,
    authorization: 'Direct human: You can launch electron in the main display.', installedInUserApplications: false, launchServicesRegistrationCommandUsed: false, published: false,
    qualifications: ['Private installed package; no user app/profile/account/clipboard/Keychain or extension actions.', 'Existing authenticated first-use fixture mode; mock Keychain precedes private HOME. Native shortcuts/protocol registration are suppressed.', 'Renderer geometry emulated; no native-dialog or human visual acceptance.'], sessions: [], checksPassed: false, cleanupPassed: false }
  const observed = new Map(), knownRoots = new WeakSet(), baselineSecurity = new Set(census().filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command)).map(identity))
  const workDeadline = Date.now() + 540000
  let child, launched, securityAgentAppeared = false
  const inspect = () => {
    const rows = census()
    assert.ok(Date.now() < workDeadline, 'Installed verification work deadline exceeded')
    if (child && !knownRoots.has(child)) {
      const root = rows.find(row => row.pid === child.pid && row.parent === process.pid && row.group === child.pid)
      assert.ok(root, 'Fresh installed Electron parent/group identity was not observed'); observed.set(identity(root), root); knownRoots.add(child)
    }
    collectMainDisplayProcesses(rows, observed)
    if (rows.some(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !baselineSecurity.has(identity(row)))) { securityAgentAppeared = true; throw Error('SecurityAgent appeared; stop and inspect the owned tree') }
  }
  const stop = async () => { if (child && child.exitCode === null && child.signalCode === null) await stopChildProcess(child, 500, 500) }
  const executable = join(app, 'Contents/MacOS/TockTeam Desktop')
  const start = async signal => {
    const port = await freePort()
    launched = await launchPackaged(executable, userData, port, [], { flag: '--tockteam-launcher-installed-smoke', env: { TOCKTEAM_INSTALLED_SMOKE: '1' }, inactiveVisualProof: true, authorization: 'user-approved-main-display', workbenchOnly: true,
      onSpawn: value => { child = value; inspect(); signal.throwIfAborted() } })
    signal.throwIfAborted()
    const session = { rootPid: child.pid, args: child.spawnargs.slice(1), startedAt: new Date().toISOString() }; report.sessions.push(session)
    assert.equal(session.args[0], '--use-mock-keychain'); assert.ok(!session.args.includes('--toggle'))
    assert.equal(launched.launcher, undefined)
    const displayData = JSON.parse(execFileSync('/usr/sbin/system_profiler',['SPDisplaysDataType','-json'],{encoding:'utf8',timeout:30000}))
    const primary = displayData.SPDisplaysDataType.flatMap(gpu => gpu.spdisplays_ndrvs ?? []).find(display => display.spdisplays_main === 'spdisplays_yes')
    const size = primary?._spdisplays_resolution?.match(/^(\d+) x (\d+)/u); assert.ok(size, 'Primary display dimensions missing')
    const native = await launched.workbench.call('Browser.getWindowForTarget')
    await launched.workbench.call('Browser.setWindowBounds', { windowId: native.windowId, bounds: { left: 0, top: 40, width: 1280, height: 840 } })
    const bounds = (await launched.workbench.call('Browser.getWindowBounds',{windowId:native.windowId})).bounds
    assert.ok(bounds.left >= 0 && bounds.top >= 0 && bounds.left + bounds.width <= +size[1] && bounds.top + bounds.height <= +size[2])
    session.placement = { primaryDisplayId: parseInt(primary._spdisplays_displayID,16), primarySize: [+size[1],+size[2]], nativeBounds: bounds, focus: await launched.focus.checkpoint('before-tocktutor') }
    return { port, session }
  }
  const shutdown = async session => {
    launched.workbench.close(); await launched.focus.shutdownAndWait()
    const deadline = Date.now() + 5000
    while(collectMainDisplayProcesses(census(),observed).length){assert.ok(Date.now()<deadline,'Owned descendants remain after clean quit');await wait(50)}
    session.cleanQuit = true; session.exit = { code: child.exitCode, signal: child.signalCode }; launched = undefined
  }
  const browserEvidence = page => {
    const evidence = { errors:[],warnings:[],failedRequests:[],expectedCancellations:[] }, origin=new URL(page.url()).origin
    let transition=null
    page.on('pageerror',error=>evidence.errors.push(error.message))
    page.on('console',message=>{if(message.type()==='error')evidence.errors.push(message.text());else if(message.type()==='warning')evidence.warnings.push(message.text())})
    page.on('requestfailed',request=>{
      const url=new URL(request.url()),error=request.failure()?.errorText,classification=classifyCaptureCancellation(request.url(),error,transition?.kind,origin)
      const record={url:url.origin+url.pathname,error,transition}
      if(classification)evidence.expectedCancellations.push(record);else evidence.failedRequests.push(record)
    })
    return { evidence, navigate:value=>{transition=value}, async check(){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert.deepEqual(evidence.errors,[]);assert.deepEqual(evidence.failedRequests,[])} }
  }
  console.log(JSON.stringify({ phase: 'preparing-private-install', privateRoot, app }))
  try {
    await replaceMacBundle({ source: sourceApp, destination: app, backupDirectory: join(cache, 'backups'), copyBundle: async (from,to) => cpSync(from,to,{recursive:true,mode:constants.COPYFILE_FICLONE}), validateBundle: validateMacBundle })
    assert.equal(hash(readFileSync(join(app,'Contents/Resources/app.asar'))),asarSha256)
    report.validatedPrivateInstall = true
    await superviseMainDisplayCapture({ inspect, stop, capture: async signal => {
      const { port, session } = await start(signal), launchedAt = new Date().toISOString()
      Object.assign(plan,{owned:{id:`private-installed-${child.pid}`,rootPid:child.pid,cdpEndpoint:`http://127.0.0.1:${port}/`,entry:executable,displayId:session.placement.primaryDisplayId,provider:'user-authorized-main-display'},launchedAt,workDeadline:new Date(Date.now()+360000).toISOString(),cleanupDeadline:new Date(Date.now()+480000).toISOString(),playwrightBinding:binding.proof})
      save(join(privateRoot,'plan.json'),plan)
      console.log(JSON.stringify({phase:'capturing-private-install',privateRoot,rootPid:child.pid}))
      const capture = await captureRun(plan,selected,binding.chromium,{signal})
      report.capture = { proof:join(capture.output,'proof.json'),screenshots:capture.proof.captures.length }
      assert.equal(capture.proof.captureChecksPassed,true,capture.proof.failure)
      const original = readFileSync(join(fixtureRoot,'comparison.md'),'utf8'), intended = original + '\nInstalled reopen verification.\n'
      const interact = async operation => {
        const browser = await binding.chromium.connectOverCDP(`http://127.0.0.1:${port}/`,{timeout:10000})
        const abort = () => { void browser.close().catch(()=>{}) }; signal.addEventListener('abort',abort,{once:true})
        try { signal.throwIfAborted(); const page=browser.contexts().flatMap(context=>context.pages()).find(page=>/^http:\/\/127\.0\.0\.1:/u.test(page.url())); assert.ok(page);page.setDefaultTimeout(10000);await operation(page) }
        finally { signal.removeEventListener('abort',abort);await browser.close() }
      }
      await interact(async page => {
        const observer=browserEvidence(page);session.editBrowser=observer.evidence
        await executeSurface(page,selectSurfaces('source')[0],{plan,budget:()=>signal.throwIfAborted(),capture:async()=>{},onNavigation:observer.navigate})
        const editor=page.locator('.tocktutor-source-surface .cm-content:visible').first();await editor.focus();await editor.press('Meta+a');await page.keyboard.insertText(intended)
        observer.navigate({kind:'save-note',path:'comparison.md'});await page.keyboard.press('Meta+s')
        const deadline=Date.now()+10000
        while(readFileSync(join(fixtureRoot,'comparison.md'),'utf8')!==intended){signal.throwIfAborted();assert.ok(Date.now()<deadline,'Exact installed save bytes missing');await wait(50)}
        await page.waitForFunction(()=>[...document.querySelectorAll('[role="tab"][aria-selected="true"]')].some(tab=>(tab.getAttribute('title')??tab.getAttribute('data-tockteam-button-title'))==='comparison.md'&&!tab.innerText.includes('Unsaved')))
        await observer.check();observer.navigate(null)
      })
      report.saved = { originalSha256:hash(Buffer.from(original)),intendedSha256:hash(Buffer.from(intended)),exactBytesSaved:true }
      await shutdown(session)
      const reopened=await start(signal)
      const browser=await binding.chromium.connectOverCDP(`http://127.0.0.1:${reopened.port}/`,{timeout:10000})
      const abort=()=>{void browser.close().catch(()=>{})};signal.addEventListener('abort',abort,{once:true})
      try {
        const page=browser.contexts().flatMap(context=>context.pages()).find(page=>/^http:\/\/127\.0\.0\.1:/u.test(page.url()));assert.ok(page);page.setDefaultTimeout(10000)
        const observer=browserEvidence(page);reopened.session.reopenBrowser=observer.evidence
        await page.getByRole('button',{name:'TockTutor',exact:true}).click()
        await executeSurface(page,selectSurfaces('source')[0],{plan,budget:()=>signal.throwIfAborted(),capture:async()=>{},onNavigation:observer.navigate})
        await page.locator('.tocktutor-source-surface .cm-content:visible').getByText('Installed reopen verification.',{exact:false}).waitFor()
        assert.equal(readFileSync(join(fixtureRoot,'comparison.md'),'utf8'),intended)
        assert.deepEqual(await page.evaluate(()=>({scheme:document.documentElement.style.colorScheme,rootSkin:document.documentElement.dataset.tockteamSkin??null,bodySkin:document.body.dataset.tockteamSkin??null})),{scheme:'dark',rootSkin:null,bodySkin:null})
        await observer.check()
        report.reopened={exactBytes:true,renderedSavedMarker:true,sha256:hash(Buffer.from(intended)),focus:await launched.focus.checkpoint('after-reopen')}
      } finally { signal.removeEventListener('abort',abort);await browser.close() }
      await shutdown(reopened.session)
      report.checksPassed=true
    } })
  } catch(error) { report.failure=error.stack??String(error) }
  finally {
    try {
      launched?.workbench.close();await stop()
      for(let phase=0;phase<3;phase++){const rows=collectMainDisplayProcesses(census(),observed);if(!rows.length)break;for(const row of rows){try{process.kill(row.pid,phase<2?'SIGTERM':'SIGKILL')}catch(error){if(error.code!=='ESRCH')throw error}}await wait(phase<2?800:300)}
      report.observedProcessTree=[...observed.values()];const rows=census();report.remainingOwned=collectMainDisplayProcesses(rows,observed);report.unownedMarkerMatches=rows.filter(row=>!observed.has(identity(row))&&row.command.includes(privateRoot));report.cleanupPassed=report.remainingOwned.length===0&&report.unownedMarkerMatches.length===0
    } catch(error){report.cleanupFailure=String(error);report.cleanupPassed=false}
    report.securityAgentAppeared=securityAgentAppeared;report.changedOutputs=outputs.filter(output=>hash(readFileSync(join(repo,output.path)))!==output.sha256);report.sourcePackageAsarUnchanged=hash(readFileSync(asarPath))===asarSha256;report.installedPackageAsarUnchanged=existsSync(join(app,'Contents/Resources/app.asar'))&&hash(readFileSync(join(app,'Contents/Resources/app.asar')))===asarSha256;report.endedAt=new Date().toISOString();save(join(privateRoot,'result.json'),report)
    console.log(JSON.stringify({phase:'terminal',report:join(privateRoot,'result.json'),checksPassed:report.checksPassed,cleanupPassed:report.cleanupPassed,failure:report.failure}))
  }
  if(!report.checksPassed||!report.cleanupPassed||report.changedOutputs.length||!report.sourcePackageAsarUnchanged||!report.installedPackageAsarUnchanged)process.exitCode=1
}
if(resolve(process.argv[1]??'')===import.meta.filename)main().catch(error=>{console.error(error);process.exitCode=1})
