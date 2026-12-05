
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, rmdirSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const root=import.meta.dirname, repo="/Users/taowang/projects/tockteam", node="/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node"
const product="1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07", configRef={"path":"/private/var/tmp/tockteam-actions-keyboard-current.noindex-xF2QBT/actions-keyboard-config-reviewed.json","bytes":5581,"sha256":"6629bd3277dfe3e0b5f06ff0d6121ca316369476bb03aecf728898ab79c179f9"}
const [mode,configPath,configSha,...approvalArgs]=process.argv.slice(2)
assert.ok(mode==='--file-only'||mode==='--run-approved','Select file verification or the Actions keyboard check with fresh approval')
assert.equal(approvalArgs.length,mode==='--file-only'?0:2,'The live run requires a fresh foreground approval receipt and digest')
assert.equal(realpathSync(process.execPath),realpathSync(node))
assert.equal(process.env.HOME,'/Users/taowang')
assert.equal(configPath,configRef.path,'Use the prepared Actions keyboard configuration')
assert.equal(configSha,configRef.sha256,'Actions keyboard configuration changed')

function readPin({path,bytes,sha256}){
  assert.equal(realpathSync(path),path)
  const s=lstatSync(path), b=readFileSync(path), after=lstatSync(path)
  assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&s.nlink===1,path)
  for(const key of ['dev','ino','uid','mode','size','mtimeMs','ctimeMs'])assert.equal(s[key],after[key],path)
  if(bytes!==undefined)assert.equal(b.length,bytes,path)
  assert.equal(hash('sha256',b),sha256,path)
  return b
}

const cfg=JSON.parse(readPin(configRef)), git=(...args)=>execFileSync('/usr/bin/git',['--no-optional-locks','--no-replace-objects','-C',repo,...args],{timeout:12000,encoding:'utf8',maxBuffer:8*1024*1024})
assert.deepEqual([cfg.schema,cfg.product,git('rev-parse','HEAD').trim(),git('status','--porcelain=v1','--untracked-files=all')],['tockteam-owned-actions-keyboard-check/v1',product,cfg.checkout,''])
const stage=JSON.parse(readPin(cfg.stage))
const {profileRoot,userData,prepared,members}=stage
const claimPath=join(profileRoot,'approved-run.claimed.json')

function directoryIdentity(path){
  assert.equal(realpathSync(path),path)
  const s=lstatSync(path)
  assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&(s.mode&0o077)===0,path)
  return {dev:s.dev,ino:s.ino,uid:s.uid,mode:s.mode}
}
function files(path){
  directoryIdentity(path)
  return readdirSync(path,{withFileTypes:true}).flatMap(entry=>{
    const member=join(path,entry.name)
    assert.ok(entry.isDirectory()||entry.isFile(),member)
    return entry.isDirectory()?files(member):[member]
  })
}
function verifyProfile(){
  assert.match(profileRoot,/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(userData,join(profileRoot,'user-data'))
  assert.deepEqual(directoryIdentity(profileRoot),stage.identity)
  assert.equal(existsSync(claimPath),false,'This Actions test profile has already been claimed')
  assert.deepEqual(prepared.gates,{refresh:join(profileRoot,'refresh-actions'),remove:join(profileRoot,'remove-submenu')})
  assert.deepEqual([prepared.identity.installationId,prepared.identity.extensionId,prepared.identity.command,prepared.startupArgs,members.length],
    ['legacy','installed-action-ime-proof','composition',[],7])
  assert.deepEqual(files(profileRoot).sort(),members.map(r=>r.path).sort())
  for(const member of members)readPin(member)
}
function verifyRuntimeState(){
  const world=JSON.parse(readFileSync(cfg.statePath))
  assert.deepEqual([world.guiLive,world.currentArtworkWarningCandidate.product,world.currentArtworkWarningCandidate.archive.sha256,
    world.currentArtworkWarningCandidate.fullSourceVerified],[false,product,cfg.archive.sha256,true])
  if(mode==='--run-approved'){
    assert.equal(world.currentActionsKeyboardGuardedLaunch?.config?.sha256,configSha,'The Actions launch has not been admitted in the handoff')
  }
}
verifyRuntimeState()
verifyProfile()
for(const pin of [...Object.values(cfg.helpers),...cfg.dependencies,cfg.canonicalProcess,cfg.currentProcess,cfg.previousProfile,cfg.observerAlreadyRehearsed])readPin(pin)
const {UserRaycastInstall}=await import(pathToFileURL(join(repo,'src/user-raycast-install.ts')).href)
const {fingerprintMacBundle}=await import(pathToFileURL(join(repo,'scripts/raycast-private-bundle.mjs')).href)
const installation=new UserRaycastInstall(join(userData,'launcher','user-raycast-install'))
const candidate=installation.installedIdentity()?.candidate
assert.deepEqual([candidate?.extensionId,candidate?.command,candidate?.digest,installation.status().enabled],
  [prepared.identity.extensionId,prepared.identity.command,prepared.identity.digest,true])
assert.deepEqual(fingerprintMacBundle(prepared.fixture),prepared.identity.sourceSeal)
verifyProfile()
const {readExtendedSidecar,screenIsLocked,sidecarNames}=await import(pathToFileURL(cfg.helpers.displayReadiness.path).href)
assert.deepEqual(cfg.supportedDisplayNames,sidecarNames)

const legacy=pathToFileURL(cfg.canonicalProcess.path).href, current=pathToFileURL(cfg.currentProcess.path).href
registerHooks({resolve(specifier,context,next){
  const resolution=next(specifier,context)
  return resolution.url===legacy?{...resolution,url:current}:resolution
}})
const processes=await import(current)
const {readArchivedMatrixPackage}=await import(pathToFileURL(cfg.helpers.packageReader.path).href)
const smoke=await import(pathToFileURL(join(repo,'scripts/launcher-packaged-smoke.mjs')).href)
const {LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG}=await import(pathToFileURL(join(repo,'src/launcher-proof-mode.ts')).href)
const extraArgs=Object.freeze([LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG])
const launchOptions=Object.freeze({
  authorization:'user-approved-main-display', foregroundManualKeyboardSession:true, keyboardSessionExtendedDisplay:true,
  inactiveVisualProof:false,preserveHome:true,workbenchOnly:true,flag:'--tockteam-launcher-installed-smoke',
  env:Object.freeze({TOCKTEAM_INSTALLED_SMOKE:'1'}),
})
assert.equal(smoke.assertForegroundManualKeyboardSessionLaunch({userData,port:1,extraArgs,launchOptions}),true)
const packageProof=readArchivedMatrixPackage(cfg.package.path,cfg.package.sha256)
assert.deepEqual([packageProof.signatureVerified,packageProof.asarPath,packageProof.asarSha256,packageProof.bundle],
  [true,cfg.archive.path,cfg.archive.sha256,cfg.bundle])

const playwright={"path":"/Users/taowang/Library/pnpm/store/v11/links/@/playwright/1.65.0-alpha-2026-10-30/d72ee6213a63470f46c4b5cf1e0abb5d4273cb09518e01a1947899b872644db3/node_modules/playwright/package.json","bytes":1253,"sha256":"fe3c6792e66cbf7277d6da6d744afe78db8cfa12138129b6eaa3a83cc1d2da37"}
readPin(playwright)
const phase=(name,details={})=>console.log(JSON.stringify({phase:name,product,...details}))
if(mode==='--file-only'){
  console.log(JSON.stringify({phase:'actions-keyboard-file-verified',product,config:configRef,profile:cfg.stage,identity:prepared.identity,fixtureFiles:7,
    extendedDisplayRequired:true,supportedDisplayNames:cfg.supportedDisplayNames,deniedEffectsRequired:true,appCopyCreated:false,appLaunched:false,approvalConsumed:false}))
  process.exit(0)
}

const [approvalPath,approvalSha]=approvalArgs
assert.ok(approvalPath.startsWith(root+'/')&&realpathSync(approvalPath)===approvalPath,'Use an owned Actions approval receipt')
assert.ok(process.stdin.isTTY&&process.stdout.isTTY,'Use an interactive terminal for the approved Actions keyboard check')
const {readKeyboardApproval}=await import(pathToFileURL(cfg.helpers.stageApproval.path).href)
const {reserveActionsKeyboardConsent,verifyActionsKeyboardConsent}=await import(pathToFileURL(cfg.helpers.consentRecord.path).href)
const {waitForKeyboardSessionConsent}=await import(pathToFileURL(join(repo,'scripts/raycast-keyboard-session-consent.mjs')).href)
const {createPrivateMacInstallation}=await import(pathToFileURL(join(repo,'scripts/raycast-private-installation.mjs')).href)
const {observeActionsKeyboard}=await import(pathToFileURL(cfg.helpers.observer.path).href)
const approved=()=>readKeyboardApproval(approvalPath,approvalSha,{answer:cfg.approvedAnswer,configSha256:configSha,stageSha256:cfg.stage.sha256})
const system=(file,args,max=1024*1024)=>execFileSync(file,args,{encoding:'utf8',timeout:8000,maxBuffer:max,env:{...process.env,LC_ALL:'C'}})
function extendedDisplay(){
  const registry=system('/usr/sbin/ioreg',['-n','Root','-d1'])
  assert.match(registry,/IOConsoleUsers/u,'The Mac console session is unavailable')
  assert.equal(screenIsLocked(registry),false,'Unlock the Mac for the Actions keyboard check')
  const selected=readExtendedSidecar(JSON.parse(system('/usr/sbin/system_profiler',['-json','SPDisplaysDataType'])))
  assert.ok(cfg.supportedDisplayNames.includes(selected.name),'The connected extended display is outside the Actions check scope')
  return selected
}
function handlers(){
  const state=JSON.parse(system(cfg.helpers.handlers.path,[],4096))
  assert.deepEqual(Object.keys(state).sort(),['tockteam','tocktutor'])
  for(const entry of Object.values(state)){
    assert.equal(typeof entry.registered,'boolean')
    if(entry.registered)assert.match(entry.identityDigest,/^[a-f0-9]{64}$/u)
    else assert.equal(entry.identityDigest,undefined)
  }
  return state
}
const securityPrompt=()=>system('/bin/ps',['-A','-o','comm=']).split('\n').some(command=>basename(command.trim())==='SecurityAgent')
function ownedCommandReader(rootChild){
  return ()=>{
    assert.equal(rootChild.exitCode,null,'The owned test app has exited')
    assert.equal(rootChild.signalCode,null)
    const text=system('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],4*1024*1024)
    const rows=text.split('\n').filter(Boolean).map(line=>{
      const hit=/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\d+:\d+:\d+\s+\d+)\s+(.+)$/u.exec(line)
      assert.ok(hit,'The owned command observer received an invalid process row')
      return {pid:Number(hit[1]),parent:Number(hit[2]),group:Number(hit[3]),birth:hit[4],command:hit[5]}
    })
    assert.equal(rows.find(row=>row.pid===rootChild.pid)?.group,rootChild.pid,'The original owned app process is unavailable')
    const descendants=new Set([rootChild.pid])
    for(let count=-1;count!==descendants.size;){
      count=descendants.size
      for(const row of rows)if(descendants.has(row.parent))descendants.add(row.pid)
    }
    return rows.filter(row=>descendants.has(row.pid)&&/tockteam-user-raycast-[^/]+\/child\.mjs(?:\s|$)/u.test(row.command))
      .map(row=>({pid:row.pid,birth:row.birth})).sort((a,b)=>a.pid-b.pid)
  }
}
const {chromium}=createRequire(import.meta.url)(dirname(playwright.path))
assert.equal(typeof chromium.connectOverCDP,'function')
const run=mkdtempSync(join(root,'run-actions-keyboard-'))
const report={product,profile:cfg.stage,config:configRef,appCopyCreated:false,appLaunched:false,approved:false,result:null,normalQuit:false,ownedGroupRetired:false}
const controller=new AbortController(),{signal}=controller
const interrupt=()=>abortOwnedApp(Error('Actions keyboard check interrupted'))
for(const name of ['SIGINT','SIGTERM','SIGHUP'])process.on(name,interrupt)
const deadline=Date.now()+15*60_000
const timeout=setTimeout(()=>abortOwnedApp(Error('The Actions keyboard check expired')),deadline-Date.now())
const monitor=setInterval(()=>{
  try{if(securityPrompt())abortOwnedApp(Error('A macOS authorization prompt appeared'))}
  catch(error){abortOwnedApp(error)}
},500)
let install,installRoot,installIdentity,child,retire,closed,browser,launched,claimed=false,originalError,earlyStop
const cleanup=[]
function abortOwnedApp(error){
  if(!signal.aborted)controller.abort(error)
  if(child&&!earlyStop)earlyStop=processes.stopTrackedChild(child,2000).catch(error=>{cleanup.push(error)})
}
try{
  approved()
  report.extendedDisplay=extendedDisplay()
  assert.equal(securityPrompt(),false,'A macOS authorization prompt is already open')
  report.handlersBefore=handlers()
  const reservation=reserveActionsKeyboardConsent(root,{receiptSha256:approvalSha,configSha256:configSha,stageSha256:cfg.stage.sha256})
  const consent=await waitForKeyboardSessionConsent({signal,nonce:reservation.nonce,deadlineAt:Math.min(deadline,Date.now()+90_000)})
  verifyActionsKeyboardConsent(reservation,consent)
  report.approvalBinding=reservation.evidence
  signal.throwIfAborted()
  approved()
  verifyRuntimeState()
  verifyProfile()
  extendedDisplay()
  assert.equal(securityPrompt(),false)
  writeFileSync(claimPath,JSON.stringify({config:configRef,challengeSha256:consent.challengeSha256})+'\n',{flag:'wx',mode:0o600,flush:true})
  claimed=true
  report.approved=true
  installRoot=mkdtempSync(join(repo,'.cache','raycast-installed-proof.noindex-'))
  installIdentity=directoryIdentity(installRoot)
  install=createPrivateMacInstallation({root:installRoot,source:packageProof.privateApp,asarSha256:packageProof.asarSha256,bundle:packageProof.bundle})
  await install.install(signal)
  report.appCopyCreated=true
  approved()
  verifyActionsKeyboardConsent(reservation,consent)
  assert.deepEqual(extendedDisplay(),report.extendedDisplay)
  signal.throwIfAborted()
  const port=await smoke.freePort(), executable=join(install.destination,'Contents/MacOS/TockTeam Desktop')
  launched=await smoke.launchPackaged(executable,userData,port,extraArgs,{...launchOptions,onSpawn:async actual=>{
    child=actual
    closed=new Promise(resolve=>child.once('close',(code,endSignal)=>resolve({code,signal:endSignal})))
    retire=processes.watchTrackedChild(child)
    report.appLaunched=true
    report.appPID=child.pid
    phase('actions-keyboard-app-spawned',{pid:child.pid})
    if(signal.aborted){abortOwnedApp(signal.reason);await earlyStop;signal.throwIfAborted()}
  }})
  assert.equal(launched.child,child)
  signal.throwIfAborted()
  assert.deepEqual(extendedDisplay(),report.extendedDisplay)
  assert.equal(await launched.workbench.evaluate("(async()=>{const s=window.dshDesktop.launcher.settings;const result=await s.updateSetting('window.hideWindowOn',[]);return result?.ok===true})()"),true)
  await launched.workbench.evaluate('(async()=>await window.dshDesktop.launcher.show())()')
  launched.assertRendererCdp()
  browser=await chromium.connectOverCDP('http://127.0.0.1:'+port+'/',{timeout:10000})
  const rendererURL=pathToFileURL(join(install.destination,'Contents/Resources/app.asar/dist/launcher.html')).href
  const page=await smoke.waitFor(()=>browser.contexts().flatMap(context=>context.pages()).find(p=>p.url()===rendererURL),Boolean,30000)
  launched.assertRendererCdp()
  const activeChildren=ownedCommandReader(child)
  assert.deepEqual(activeChildren(),[])
  const search=page.locator('#launcher-search')
  await search.fill('Installed Actions Search Check',{timeout:15000})
  const chosen=page.locator('[data-result-id="user-raycast:legacy:composition"][aria-selected="true"]')
  await chosen.waitFor({state:'visible',timeout:15000})
  assert.equal(await chosen.count(),1)
  assert.deepEqual(activeChildren(),[])
  signal.throwIfAborted()
  await search.press('Enter',{timeout:15000})
  await page.getByText('Results 0 0 0 0 0',{exact:true}).waitFor({state:'visible',timeout:15000})
  await smoke.waitFor(activeChildren,workers=>workers.length===1,15000)
  signal.throwIfAborted()
  report.result=await observeActionsKeyboard({page,gates:prepared.gates,identity:prepared.identity,activeChildren,phase,signal})
  phase('actions-keyboard-await-normal-quit')
  for(;;){
    signal.throwIfAborted()
    const exit=await Promise.race([closed,delay(200,undefined,{signal})])
    if(exit){assert.deepEqual(exit,{code:0,signal:null});report.normalQuit=true;break}
  }
}catch(error){originalError=error}
finally{
  clearTimeout(timeout);clearInterval(monitor)
  for(const name of ['SIGINT','SIGTERM','SIGHUP'])process.removeListener(name,interrupt)
  if(child){
    try{
      await earlyStop
      await retire(2000)
      report.ownedGroupRetired=processes.hasOwnedChildRetired(child,{group:true})
      assert.equal(report.ownedGroupRetired,true,'The original test app group is not verified retired')
    }catch(error){cleanup.push(error)}
  }
  if(browser){
    try{await browser.close()}catch(error){if(browser.isConnected())cleanup.push(error)}
  }
  if(launched){
    try{launched.workbench.close()}catch(error){cleanup.push(error)}
  }
  if(!child||report.ownedGroupRetired){
    if(install){
      try{
        await install.settle()
        report.installedCleanup=await install.removeOwnedCopies()
        assert.deepEqual(directoryIdentity(installRoot),installIdentity)
        rmdirSync(join(install.root,'Applications'))
        rmdirSync(install.backupDirectory)
        rmdirSync(install.root)
        rmdirSync(installRoot)
      }catch(error){cleanup.push(error)}
    }
    if(claimed){
      try{
        assert.deepEqual(directoryIdentity(profileRoot),stage.identity)
        rmSync(profileRoot,{recursive:true,force:false})
        report.privateProfileRemoved=!existsSync(profileRoot)
      }catch(error){cleanup.push(error)}
    }
  }
  if(report.handlersBefore){
    try{report.handlersAfter=handlers();assert.deepEqual(report.handlersAfter,report.handlersBefore)}
    catch(error){cleanup.push(error)}
  }
  report.cleanupErrors=cleanup.map(e=>e.message)
  report.error=originalError?.message??null
  report.physicalKeyboardVerified=Boolean(report.result&&report.normalQuit&&report.ownedGroupRetired&&!originalError&&cleanup.length===0)
  writeFileSync(join(run,'result.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
  phase('actions-keyboard-terminal')
}
if(originalError||cleanup.length)throw new AggregateError([...(originalError?[originalError]:[]),...cleanup],'The Actions keyboard check did not finish')
