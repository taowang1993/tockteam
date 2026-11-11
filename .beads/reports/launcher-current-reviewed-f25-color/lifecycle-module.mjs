// Bounded, human-authorized private macOS package verification; never installs in /Applications.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { constants, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { captureRun, classifyCaptureCancellation, executeSurface, resolvePlaywrightBinding, selectSurfaces, selectedNoteIsSaved } from './capture-tocktutor.mjs'
import { collectMainDisplayProcesses, superviseMainDisplayCapture } from './tocktutor-main-display-proof.mjs'
import { replaceMacBundle, validateMacBundle } from './install-mac.mjs'
import { CdpPage, freePort, launchPackaged } from './launcher-packaged-smoke.mjs'
import { stopChildProcess } from './process-cleanup.mjs'
import { installNativeExportChoices, verifyInstalledNativeActions, verifyInstalledCredentialIpc } from './tocktutor-native-flow-proof.mjs'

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

export async function armInstalledBeforeEntry(child, port, expression, { signal, onFailure, excludedPorts = [], bufferedStderr = '' } = {}) {
  assert.equal(typeof onFailure,'function','Pre-entry failure requires owned-child cleanup before debugger disconnect')
  const controller = new AbortController(), budget = AbortSignal.any([controller.signal, AbortSignal.timeout(60000), ...(signal ? [signal] : [])])
  let client, abort, listener, stopPromise, stopped = false, resumed = false
  const stopOnce = () => stopPromise ??= Promise.resolve().then(onFailure).then(()=>{stopped=true})
  try {
    const fault = new Promise((_resolve,reject)=>{
      abort = () => reject(budget.reason)
      budget.addEventListener('abort',abort,{once:true});if(budget.aborted)abort()
    })
    return await Promise.race([fault,(async()=>{
    const endpoint = await new Promise((resolve,reject) => {
      let output = ''
      listener = chunk => {
        output = (output + chunk).slice(-32000)
        if(/Starting inspector.*failed|address already in use/iu.test(output)){reject(Error('Pre-entry inspector could not bind'));return}
        const match = output.match(/Debugger listening on (ws:\/\/127\.0\.0\.1:\d+\/[-a-f0-9]+)/u)
        if (match) resolve(match[1])
      }
      child.stderr.on('data', listener)
      listener(bufferedStderr)
    })
    budget.throwIfAborted()
    const actualPort = Number(new URL(endpoint).port)
    assert.ok(actualPort>0 && actualPort<=65535 && !excludedPorts.includes(actualPort),'Pre-entry inspector port conflicts with the renderer')
    if(port!==0)assert.equal(actualPort,port)
    const listeners = execFileSync('/usr/sbin/lsof',['-nP','-a','-p',String(child.pid),`-iTCP:${actualPort}`,'-sTCP:LISTEN','-Fpn'],{encoding:'utf8',timeout:5000})
    assert.ok(listeners.includes(`p${child.pid}\n`) && listeners.includes(`n127.0.0.1:${actualPort}\n`),'Pre-entry inspector listener is not owned by the fresh child')
    client = await CdpPage.connect(endpoint)
    if(budget.aborted){await stopOnce();client.close();budget.throwIfAborted()}
    const paused = client.waitForEvent('Debugger.paused')
    void paused.catch(()=>{})
    await client.call('Debugger.enable')
    await client.call('Runtime.runIfWaitingForDebugger')
    const {callFrames} = await paused
    assert.ok(callFrames?.[0]?.callFrameId,'Initial debugger pause has no execution frame')
    const response = await client.call('Debugger.evaluateOnCallFrame',{callFrameId:callFrames[0].callFrameId,expression,returnByValue:true})
    assert.equal(response.exceptionDetails,undefined,'Pre-entry placement hook failed')
    const armed = response.result?.value
    budget.throwIfAborted()
    resumed = true
    await client.call('Debugger.resume')
    return armed
    })()])
  } catch(error) {
    await stopOnce()
    throw error
  } finally {
    controller.abort();if(listener)child.stderr.removeListener('data',listener);budget.removeEventListener('abort',abort)
    // A failed stop must leave the unarmed entry paused until the supervisor
    // finishes cleanup. Disconnecting a debugger can otherwise resume it.
    if(resumed || stopped)client?.close()
  }
}

export function installInstalledPrimaryPlacement(electron, writeProof) {
  if(electron.BrowserWindow.getAllWindows().length)throw Error('Placement must be installed before any window')
  const proof = globalThis.__tocktutorInstalledPlacement = { armedBeforeWindows:true, windows:[] }
  writeProof?.(proof)
  electron.app.prependListener('browser-window-created',(_event,window)=>{
    const primary = electron.screen.getPrimaryDisplay()
    const area = primary.workArea
    const inside = bounds => bounds.x>=area.x && bounds.y>=area.y && bounds.width>0 && bounds.height>0 && bounds.x+bounds.width<=area.x+area.width && bounds.y+bounds.height<=area.y+area.height
    const onPrimary = bounds => inside(bounds) && electron.screen.getDisplayMatching(bounds).id===primary.id
    const refuse = message => {window.hide();window.destroy();throw Error(message)}
    const place = () => {
      if(window.isVisible())refuse('Window became visible before primary placement')
      if(!onPrimary(window.getBounds()))window.setPosition(area.x,area.y)
      if(!onPrimary(window.getBounds()))refuse('Complete window frame does not fit the primary work area')
    }
    place()
    window.setFocusable(false)
    if(window.isFocusable())refuse('Private proof window can take focus')
    const record={id:window.id,visibleBeforePlacement:false,focusable:window.isFocusable(),primaryDisplayId:primary.id,displayId:primary.id,bounds:window.getBounds()}
    const setBounds = window.setBounds.bind(window)
    window.setBounds = (bounds, ...options) => {
      const current = window.getBounds()
      const requested = { ...current, ...bounds }
      // The Launcher recalculates its bounds from the pointer display on every show.
      const permitted = inside(requested) ? requested : {
        ...requested,
        x: Math.min(Math.max(current.x, area.x), area.x + area.width - requested.width),
        y: Math.min(Math.max(current.y, area.y), area.y + area.height - requested.height),
      }
      if (!onPrimary(permitted)) refuse('Requested window frame does not fit the primary work area')
      const result = setBounds(permitted, ...options)
      const applied = window.getBounds()
      if (!onPrimary(applied)) refuse('Window bounds left the verified primary display')
      if (permitted !== requested) {
        record.constrainedBounds = { requested, applied }
        writeProof?.(proof)
      }
      return result
    }
    window.prependOnceListener('ready-to-show',()=>{
      if(window.isVisible()) {
        if(!record.firstShow || !onPrimary(window.getBounds()))refuse('Ready window left the verified primary display')
      } else place()
      record.readyToShow=true;writeProof?.(proof)
    })
    proof.windows.push(record);writeProof?.(proof)
    let visibilityTimer
    window.once('closed',()=>{clearInterval(visibilityTimer);record.closed=true;writeProof?.(proof)})
    const observeShown = () => {
      if(!window.isVisible())return
      clearInterval(visibilityTimer)
      const bounds = window.getBounds()
      if(!onPrimary(bounds))refuse('Shown window left the primary display')
      if(!record.firstShow) {
        record.firstShow={displayId:primary.id,bounds};writeProof?.(proof)
      }
    }
    const inactiveShow=window.showInactive.bind(window)
    for(const method of ['show','showInactive']) {
      window[method] = (...args) => {
        if(!window.isVisible())place()
        const value=inactiveShow(...args)
        record.showAttempt={method:'showInactive',requestedMethod:method,visibleAfterReturn:window.isVisible(),bounds:window.getBounds()};writeProof?.(proof)
        observeShown()
        if(!record.firstShow && !visibilityTimer) {
          const deadline=Date.now()+5000
          visibilityTimer=setInterval(()=>{if(Date.now()>=deadline)clearInterval(visibilityTimer);else observeShown()},50)
          visibilityTimer.unref?.()
        }
        return value
      }
    }
    window.once('show',observeShown)
  })
  return {armedBeforeWindows:true}
}

export function validateInstalledWindowPlacement(geometry, primarySize) {
  const { left, top, width, height, screen } = geometry
  assert.ok([left, top, width, height, screen.width, screen.height, screen.availLeft, screen.availTop, screen.availWidth, screen.availHeight, ...primarySize].every(Number.isFinite), 'Installed window geometry is incomplete')
  assert.deepEqual([screen.width, screen.height], primarySize, 'Installed window is on a different display')
  assert.ok(screen.availLeft >= 0 && screen.availTop >= 0 && screen.availWidth > 0 && screen.availHeight > 0 && screen.availLeft + screen.availWidth <= primarySize[0] && screen.availTop + screen.availHeight <= primarySize[1], 'Installed window screen is outside the primary display')
  assert.ok(width > 0 && height > 0 && left >= 0 && top >= 0 && left + width <= primarySize[0] && top + height <= primarySize[1], 'Installed window frame is outside the primary display')
  return { left, top, width, height }
}

export function selectInstalledTockTutorSurfaces(selection, { allowOnline = false } = {}) {
  const selected = selectSurfaces(selection)
  assert.ok(allowOnline === true || selected.every(surface => !['marketplace', 'web-viewer'].includes(surface.id)), 'Only offline TockTutor scenes are authorized by this proof')
  return selected
}

export function readInstalledRootOutputs(path, expectedSha256) {
  assert.match(expectedSha256 ?? '', /^[a-f0-9]{64}$/u, 'A later build needs an external digest')
  assert.equal(hash(readFileSync(path)), expectedSha256, 'Pinned root build receipt changed')
  const outputs = read(path).outputs
  assert.ok(Array.isArray(outputs) && outputs.length > 0, 'Root output list is empty')
  const seen = new Set()
  for (const output of outputs) {
    assert.ok(typeof output.path === 'string' && (output.path === 'host.d.ts' || output.path.startsWith('dist/') && output.path.split('/').every(part => /^[A-Za-z0-9_.@-]+$/u.test(part) && part !== '.' && part !== '..')), 'Invalid root output path')
    assert.match(output.sha256 ?? '', /^[a-f0-9]{64}$/u, 'Invalid root output digest')
    assert.equal(seen.has(output.path), false, 'Duplicate root output'); seen.add(output.path)
  }
  return outputs
}

export async function copyInstalledTockTutorBundle(from, to) {
  assert.equal(existsSync(to), false, 'Never overwrite an existing app copy')
  const verifyLinks = root => {
    const visit = path => {
      const stat = lstatSync(path)
      if(stat.isSymbolicLink()) {
        assert.ok(!isAbsolute(readlinkSync(path)) && inside(root, realpathSync(path)), 'App copy link escapes its bundle')
      } else if(stat.isDirectory()) for(const name of readdirSync(path)) visit(join(path,name))
      else assert.ok(stat.isFile(), 'Unexpected app bundle entry')
    }
    visit(root)
  }
  verifyLinks(realpathSync(from))
  cpSync(from, to, { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE })
  verifyLinks(realpathSync(to))
}

export function validateInstalledFixturePlan(result, plan) {
  assert.equal(result.checksPassed, true); assert.equal(result.cleanupPassed, true)
  assert.match(result.privateRoot, /^\/private\/tmp\/tocktutor-main-display\.noindex-/u)
  const root=realpathSync(result.privateRoot)
  assert.equal(root,result.privateRoot,'Recorded fixture root escapes its canonical temporary path')
  assert.equal(plan.privateRoot,root,'Fixture plan belongs to a different run')
  assert.ok(inside(root,realpathSync(plan.fixtureRoot)),'Fixture directory is outside the recorded run')
  for(const path of Object.keys(plan.files)) {
    assert.ok(inside(plan.fixtureRoot,resolve(plan.fixtureRoot,path)) && inside(root,realpathSync(join(plan.fixtureRoot,path))), 'Fixture file escapes the recorded run')
  }
  return plan
}

export function collectInstalledProcesses(rows, observed) {
  const previousGroups=new Map([...observed].map(([key,row])=>[key,row.group]))
  const live=collectMainDisplayProcesses(rows,observed)
  // A birth-matched live actor anchors the lifetime of its kernel process group.
  // Path text and a group number left over after every known actor exits grant no ownership.
  const anchoredGroups=new Set(live.filter(row=>row.group===row.pid || previousGroups.get(identity(row))===row.group).map(row=>row.group))
  for(const row of rows) if(anchoredGroups.has(row.group)) observed.set(identity(row),row)
  return collectMainDisplayProcesses(rows,observed)
}

export async function stopInstalledChild(child, observed, rows, stopChild) {
  if(!child)return
  const anchored=collectInstalledProcesses(rows,observed).some(row=>row.group===child.pid)
  if(anchored)await stopChild(child,500,500)
  else assert.ok(!rows.some(row=>row.group===child.pid),'Unowned process group remains; refusing a stale group signal')
}

async function main() {
  const { values } = parseArgs({ options: {
    'main-display-authorized': { type: 'boolean' }, 'package-proof': { type: 'string' }, 'package-proof-sha256': { type: 'string' },
    'fixture-result': { type: 'string' }, 'fixture-result-sha256': { type: 'string' }, 'fixture-plan-sha256': { type: 'string' }, 'root-output-proof':{type:'string'}, 'root-output-proof-sha256':{type:'string'}, 'playwright-module': { type: 'string' }, 'native-actions':{type:'boolean'}, 'online-scenes':{type:'boolean'}, surface: { type: 'string', default: 'reading,live-preview,source,new-note,recovery' },
  } })
  assert.equal(values['main-display-authorized'], true, 'Requires direct human main-display authorization')
  assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64')
  const selected = selectInstalledTockTutorSurfaces(values.surface, { allowOnline: values['online-scenes'] === true })
  const binding = resolvePlaywrightBinding(values['playwright-module'])
  assert.match(values['package-proof-sha256'] ?? '', /^[a-f0-9]{64}$/u)
  assert.equal(hash(readFileSync(values['package-proof'])), values['package-proof-sha256'], 'Approved package proof changed')
  const packageProof = read(values['package-proof']), sourceApp = realpathSync(packageProof.privateApp)
  assert.ok(inside(join(repo, '.cache'), sourceApp), 'Use the sealed private package, never a user installed app')
  const asarPath = join(sourceApp, 'Contents/Resources/app.asar'), asarSha256 = packageProof.inspection.archive.sha256
  assert.equal(hash(readFileSync(asarPath)), asarSha256)
  for(const key of ['fixture-result-sha256','fixture-plan-sha256']) assert.match(values[key]??'',/^[a-f0-9]{64}$/u)
  assert.equal(hash(readFileSync(values['fixture-result'])),values['fixture-result-sha256'],'Pinned fixture result changed')
  const fixtureResult = read(values['fixture-result']), fixturePlanPath=join(fixtureResult.privateRoot,'plan.json')
  assert.equal(hash(readFileSync(fixturePlanPath)),values['fixture-plan-sha256'],'Pinned fixture plan changed')
  const previous = validateInstalledFixturePlan(fixtureResult, read(fixturePlanPath))
  assert.deepEqual(previous.clients.map(client=>client.packageId).sort(),['@tockteam/skins','@tockteam/tocktutor-workbench'])
  const privateRoot = realpathSync(mkdtempSync('/tmp/tocktutor-installed-proof.noindex-'))
  const cache = join(privateRoot, 'cache.noindex'), app = join(cache, 'Applications/TockTeam Desktop.app'), userData = join(cache, 'user-data'), fixtureRoot = join(privateRoot, 'vault')
  for (const path of [dirname(app), userData, fixtureRoot]) mkdirSync(path, { recursive: true, mode: 0o700 })
  const nativeOutput=join(privateRoot,'native-output'),nativeCaptures=join(privateRoot,'native-captures')
  if(values['native-actions'])for(const path of [nativeOutput,nativeCaptures])mkdirSync(path,{mode:0o700})
  if(values['native-actions']) {
    mkdirSync(join(userData,'dsh'),{recursive:true,mode:0o700})
    writeFileSync(join(userData,'dsh/.credentials.yaml'),'version: 1\nrefs:\n  TOCKTUTOR_REVIEW_API_KEY: disposable-native-ipc-fixture\n',{mode:0o600,flag:'wx'})
  }
  process.env.TOCKTEAM_INSTALLED_SMOKE_TEMP_ROOT = cache
  const plan = { ...previous, privateRoot, fixtureRoot, clients: [], files: { ...previous.files }, approvedSurfaces: selected.map(surface => surface.id) }
  for (const [path, expected] of Object.entries(plan.files)) {
    assert.ok(inside(previous.fixtureRoot, resolve(previous.fixtureRoot, path)) && inside(fixtureRoot, resolve(fixtureRoot, path)))
    const value = readFileSync(join(previous.fixtureRoot, path)); assert.equal(hash(value), expected)
    mkdirSync(dirname(join(fixtureRoot, path)), { recursive: true }); writeFileSync(join(fixtureRoot, path), value, { mode: 0o600, flag: 'wx' })
  }
  for (const client of previous.clients) {
    assert.ok(inside(previous.privateRoot, realpathSync(client.path)))
    const path = join(privateRoot, client.packageId.split('/').at(-1) + '.normalized-body.js'), value = readFileSync(client.path)
    assert.equal(hash(value), client.sha256)
    writeFileSync(path, value, { mode: 0o600, flag: 'wx' }); plan.clients.push({ ...client, path })
  }
  for (const path of ['tocktutor/vault-state', 'launcher']) mkdirSync(join(userData, path), { recursive: true })
  save(join(userData, 'skins.json'), { activeId: null, fallbackTheme: 'dark' })
  save(join(userData, 'tocktutor/vault-state/selection.json'), { activeRoot: fixtureRoot, recents: [] })
  save(join(userData, 'launcher/settings.json'), { 'extensions.enabledExtensionIds': [], 'general.hotkey.enabled': false, 'general.tray.showIcon': false, 'appearance.showAppIconInDock': false, 'window.showOnStartup': false, 'window.visibleOnAllWorkspaces': false, 'window.alwaysOnTop': false, 'advanced.rescanExtensionsOnStartup': false })
  assert.equal(Boolean(values['root-output-proof']), Boolean(values['root-output-proof-sha256']), 'Root output proof and digest must be supplied together')
  const rootOutputs = values['root-output-proof'] ? readInstalledRootOutputs(values['root-output-proof'], values['root-output-proof-sha256']) : read(join(repo, '.beads/reports/2026-10-21-tocktutor-current-root-reproducibility.json')).outputs
  const outputs = [...rootOutputs, ...read(join(repo, '.beads/reports/2026-10-20-tocktutor-final-nested-rebuild.json')).reproducible.files]
  for (const output of outputs) assert.equal(hash(readFileSync(join(repo, output.path))), output.sha256)
  const report = { startedAt: new Date().toISOString(), sourceRevision: execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(), privateRoot, cache, sourceApp, app, asarSha256, selected: plan.approvedSurfaces,
    fixtureInputs:{resultPath:values['fixture-result'],resultSha256:values['fixture-result-sha256'],planPath:fixturePlanPath,planSha256:values['fixture-plan-sha256']},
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
    collectInstalledProcesses(rows, observed)
    if (rows.some(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !baselineSecurity.has(identity(row)))) { securityAgentAppeared = true; throw Error('SecurityAgent appeared; stop and inspect the owned tree') }
  }
  const stop = async () => { await stopInstalledChild(child, observed, census(), stopChildProcess) }
  const executable = join(app, 'Contents/MacOS/TockTeam Desktop')
  const start = async signal => {
    const port = await freePort()
    const placementProofPath = join(privateRoot,`pre-entry-placement-${report.sessions.length+1}.json`)
    const writePlacement = `proof=>{const fs=process.getBuiltinModule('fs');const path=${JSON.stringify(placementProofPath)};fs.writeFileSync(path+'.next',JSON.stringify(proof),{mode:0o600,flag:'wx'});fs.renameSync(path+'.next',path)}`
    const nativeChoicesPath=join(privateRoot,`native-choices-${report.sessions.length+1}.json`)
    const writeChoices=`proof=>{const fs=process.getBuiltinModule('fs');const path=${JSON.stringify(nativeChoicesPath)};fs.writeFileSync(path+'.next',JSON.stringify(proof),{mode:0o600,flag:'wx'});fs.renameSync(path+'.next',path)}`
    const nativeHook=values['native-actions']?`(${installNativeExportChoices.toString()})(electron,${JSON.stringify({root:privateRoot,output:nativeOutput})},${writeChoices});`:''
    let preEntry
    launched = await launchPackaged(executable, userData, port, ['--inspect-brk=127.0.0.1:0'], { flag: '--tockteam-launcher-installed-smoke', env: { TOCKTEAM_INSTALLED_SMOKE: '1' }, inactiveVisualProof: true, authorization: 'user-approved-main-display', workbenchOnly: true, focusProofTimeoutMs: 60000,
      onSpawn: async value => { child = value; inspect(); signal.throwIfAborted();preEntry = await armInstalledBeforeEntry(child,0,`(()=>{const electron=process.getBuiltinModule('module').createRequire(process.execPath)('electron');${nativeHook}return (${installInstalledPrimaryPlacement.toString()})(electron,${writePlacement})})()`,{signal,onFailure:stop,excludedPorts:[port]}) } })
    signal.throwIfAborted()
    const session = { rootPid: child.pid, args: child.spawnargs.slice(1), startedAt: launched.launchTiming.spawnedAt, launchTiming: launched.launchTiming, preEntry }; report.sessions.push(session)
    assert.equal(session.args[0], '--use-mock-keychain'); assert.ok(!session.args.includes('--toggle'))
    assert.equal(launched.launcher, undefined)
    const displayData = JSON.parse(execFileSync('/usr/sbin/system_profiler',['SPDisplaysDataType','-json'],{encoding:'utf8',timeout:30000}))
    const primary = displayData.SPDisplaysDataType.flatMap(gpu => gpu.spdisplays_ndrvs ?? []).find(display => display.spdisplays_main === 'spdisplays_yes')
    const size = primary?._spdisplays_resolution?.match(/^(\d+) x (\d+)/u); assert.ok(size, 'Primary display dimensions missing')
    // The main-process hook places windows before visibility. Read and verify
    // its evidence and owned renderer geometry before any viewport emulation.
    const geometry = () => launched.workbench.evaluate('({left:screenX,top:screenY,width:outerWidth,height:outerHeight,screen:{width:screen.width,height:screen.height,availLeft:screen.availLeft,availTop:screen.availTop,availWidth:screen.availWidth,availHeight:screen.availHeight},devicePixelRatio})')
    const placementDeadline = Date.now() + 5000
    let mainPlacement
    session.placement = { receiptPath:placementProofPath,primaryDisplayId: parseInt(primary._spdisplays_displayID,16), primarySize: [+size[1],+size[2]] }
    while(!(mainPlacement=read(placementProofPath)).windows.some(window=>window.firstShow)) {
      session.placement.mainProcess=mainPlacement
      signal.throwIfAborted();assert.ok(Date.now()<placementDeadline,'Pre-entry window placement has no first-show receipt');await wait(50)
    }
    assert.equal(mainPlacement.armedBeforeWindows,true)
    for(const window of mainPlacement.windows){assert.equal(window.visibleBeforePlacement,false);assert.equal(window.displayId,window.primaryDisplayId);if(window.firstShow)assert.equal(window.firstShow.displayId,window.primaryDisplayId)}
    Object.assign(session.placement,{mainProcess:mainPlacement,rendererBeforeEmulation:await geometry()})
    assert.ok(mainPlacement.windows.every(window=>window.primaryDisplayId===session.placement.primaryDisplayId))
    session.placement.nativeBounds = validateInstalledWindowPlacement(session.placement.rendererBeforeEmulation,session.placement.primarySize)
    session.placement.focus = await launched.focus.checkpoint('before-tocktutor')
    return { port, session }
  }
  const shutdown = async session => {
    launched.workbench.close(); await launched.focus.shutdownAndWait()
    const deadline = Date.now() + 5000
    while(collectInstalledProcesses(census(),observed).length){assert.ok(Date.now()<deadline,'Owned descendants remain after clean quit');await wait(50)}
    session.cleanQuit = true; session.exit = { code: child.exitCode, signal: child.signalCode }; launched = undefined
  }
  const browserEvidence = page => {
    const evidence = { errors:[],warnings:[],failedRequests:[],expectedCancellations:[] }, origin=new URL(page.url()).origin
    let transition=null
    const pageError=error=>evidence.errors.push(error.message)
    const consoleMessage=message=>{if(message.type()==='error')evidence.errors.push(message.text());else if(message.type()==='warning')evidence.warnings.push(message.text())}
    const requestFailed=request=>{
      const url=new URL(request.url()),error=request.failure()?.errorText,classification=classifyCaptureCancellation(request.url(),error,transition?.kind,origin)
      const record={url:url.origin+url.pathname,error,transition}
      if(classification)evidence.expectedCancellations.push(record);else evidence.failedRequests.push(record)
    }
    page.on('pageerror',pageError);page.on('console',consoleMessage);page.on('requestfailed',requestFailed)
    return { evidence, navigate:value=>{transition=value},stop(){page.off('pageerror',pageError);page.off('console',consoleMessage);page.off('requestfailed',requestFailed)},async check(){await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));assert.deepEqual(evidence.errors,[]);assert.deepEqual(evidence.failedRequests,[])} }
  }
  console.log(JSON.stringify({ phase: 'preparing-private-install', privateRoot, app }))
  try {
    await replaceMacBundle({ source: sourceApp, destination: app, backupDirectory: join(cache, 'backups'), copyBundle: copyInstalledTockTutorBundle, validateBundle: validateMacBundle })
    assert.equal(hash(readFileSync(join(app,'Contents/Resources/app.asar'))),asarSha256)
    report.validatedPrivateInstall = true
    await superviseMainDisplayCapture({ inspect, stop, capture: async signal => {
      const { port, session } = await start(signal), launchedAt = session.startedAt
      Object.assign(plan,{owned:{id:`private-installed-${child.pid}`,rootPid:child.pid,cdpEndpoint:`http://127.0.0.1:${port}/`,entry:executable,displayId:session.placement.primaryDisplayId,provider:'user-authorized-main-display'},launchedAt,workDeadline:new Date(Math.min(Date.parse(launchedAt)+360000,workDeadline)).toISOString(),cleanupDeadline:new Date(Date.parse(launchedAt)+480000).toISOString(),playwrightBinding:binding.proof})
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
        await page.waitForFunction(selectedNoteIsSaved,'comparison.md')
        await observer.check();observer.navigate(null)
      })
      report.saved = { originalSha256:hash(Buffer.from(original)),intendedSha256:hash(Buffer.from(intended)),exactBytesSaved:true }
      if(values['native-actions'])await interact(async page=>{
        const observer=browserEvidence(page);session.nativeBrowser=observer.evidence
        report.nativeActions=await verifyInstalledNativeActions(page,{plan,output:nativeOutput,captureRoot:nativeCaptures,budget:()=>signal.throwIfAborted(),onNavigation:observer.navigate,readWindows:()=>read(session.placement.receiptPath).windows,observe:browserEvidence})
        report.nativeActions.credentialIpc=await verifyInstalledCredentialIpc(page,{plan,budget:()=>signal.throwIfAborted(),onNavigation:observer.navigate})
        await observer.check()
        report.nativeActions.dialogChoices=read(join(privateRoot,'native-choices-1.json'))
        session.placement.mainProcess=read(session.placement.receiptPath)
        assert.ok(session.placement.mainProcess.windows.every(window=>window.focusable===false))
        report.nativeActions.focus=await launched.focus.checkpoint('after-native-actions')
      })
      await shutdown(session)
      const reopened=await start(signal)
      const browser=await binding.chromium.connectOverCDP(`http://127.0.0.1:${reopened.port}/`,{timeout:10000})
      const abort=()=>{void browser.close().catch(()=>{})};signal.addEventListener('abort',abort,{once:true})
      try {
        const page=browser.contexts().flatMap(context=>context.pages()).find(page=>/^http:\/\/127\.0\.0\.1:/u.test(page.url()));assert.ok(page);page.setDefaultTimeout(10000)
        const observer=browserEvidence(page);reopened.session.reopenBrowser=observer.evidence
        await page.getByRole('button',{name:'TockTutor',exact:true}).click()
        await executeSurface(page,selectSurfaces('source')[0],{plan,budget:()=>signal.throwIfAborted(),capture:async()=>{},onNavigation:observer.navigate})
        const reopenedEditor=page.locator('.tocktutor-source-surface .cm-content:visible').first()
        await reopenedEditor.press('Meta+End')
        await reopenedEditor.getByText('Installed reopen verification.',{exact:false}).waitFor()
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
      for(let phase=0;phase<3;phase++){const rows=collectInstalledProcesses(census(),observed);if(!rows.length)break;for(const row of rows){try{process.kill(row.pid,phase<2?'SIGTERM':'SIGKILL')}catch(error){if(error.code!=='ESRCH')throw error}}await wait(phase<2?800:300)}
      report.observedProcessTree=[...observed.values()];const rows=census();report.remainingOwned=collectInstalledProcesses(rows,observed);report.unownedMarkerMatches=rows.filter(row=>!observed.has(identity(row))&&row.command.includes(privateRoot));const groups=new Set([...observed.values()].map(row=>row.group));report.unownedGroupMatches=rows.filter(row=>!observed.has(identity(row))&&groups.has(row.group));report.cleanupPassed=report.remainingOwned.length===0&&report.unownedMarkerMatches.length===0&&report.unownedGroupMatches.length===0
    } catch(error){report.cleanupFailure=String(error);report.cleanupPassed=false}
    report.securityAgentAppeared=securityAgentAppeared;report.changedOutputs=outputs.filter(output=>hash(readFileSync(join(repo,output.path)))!==output.sha256);report.sourcePackageAsarUnchanged=hash(readFileSync(asarPath))===asarSha256;report.installedPackageAsarUnchanged=existsSync(join(app,'Contents/Resources/app.asar'))&&hash(readFileSync(join(app,'Contents/Resources/app.asar')))===asarSha256;report.endedAt=new Date().toISOString();save(join(privateRoot,'result.json'),report)
    console.log(JSON.stringify({phase:'terminal',report:join(privateRoot,'result.json'),checksPassed:report.checksPassed,cleanupPassed:report.cleanupPassed,failure:report.failure}))
  }
  if(!report.checksPassed||!report.cleanupPassed||report.changedOutputs.length||!report.sourcePackageAsarUnchanged||!report.installedPackageAsarUnchanged)process.exitCode=1
}
if(resolve(process.argv[1]??'')===import.meta.filename)main().catch(error=>{console.error(error);process.exitCode=1})
