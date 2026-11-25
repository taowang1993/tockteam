import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import * as observer from "/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/installed-menu-disable.XXXXXX.noindex/menu-remove-and-quit.noindex-Jxkv7T/menu-retirement-scene.mjs"
import { prepareMenuRefreshProof as prepareFixtures } from './prepare-menu-deadline.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const releaseText = 'Release Scheduled Menu Refresh\n'
const intervalMs = 3_600_000

export async function prepareMenuRefreshProof(fixture, userData) {
  const prepared = await prepareFixtures(fixture,userData)
  assert.equal(prepared.userData,userData)
  assert.equal(prepared.fixture,fixture)
  const { identities } = prepared
  const { primary,sibling } = identities
  assert.notEqual(primary.installationId,sibling.installationId)
  assert.notEqual(primary.digest,sibling.digest)
  assert.deepEqual(prepared.startupArgs,[])
  for (const entry of [primary,sibling]) {
    const exactSupport = join(userData,'launcher','user-raycast-catalog',entry.installationId,'state',entry.extensionId+'.support')
    assert.equal(entry.supportPath,exactSupport)
    assert.equal(entry.releasePath,join(exactSupport,'release-refresh'))
    assert.equal(entry.startedPath,join(exactSupport,'refresh-started.json'))
    assert.equal(entry.settledPath,join(exactSupport,'refresh-settled.json'))
    for (const path of [entry.releasePath,entry.startedPath,entry.settledPath]) assert.equal(existsSync(path),false)
    assert.deepEqual(entry.pulsePaths,[1,2,3,4].map(index=>join(exactSupport,'loading-pulse-'+index+'.json')))
    for (const pulse of entry.pulsePaths) assert.equal(existsSync(pulse),false)
    const install = prepared.catalog.installation(entry.installationId)
    assert.equal(install.prepareCommandLaunch(entry.command,entry.launch,entry.digest).interval,intervalMs)
    assert.ok(Date.now()-entry.seededLastRun>=5*intervalMs)
    assert.equal(install.menuRecords().length,1)
  }
  return {...prepared,identity:identities}
}

export const menuRefreshBeforeEntry = observer.menuRemovalBeforeEntry

function readOwnedJson(path) {
  if (!existsSync(path)) return
  const stat = lstatSync(path)
  assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===process.getuid())
  assert.equal(realpathSync(path),path)
  assert.equal(stat.nlink,1)
  assert.equal(stat.mode&0o777,0o600)
  assert.ok(stat.size<=256*1024)
  if (stat.size===0) return
  const bytes = readFileSync(path)
  if (bytes.length!==stat.size) return
  return JSON.parse(bytes)
}

function installRecord(fixtures, entry) {
  const install = fixtures.catalog.installation(entry.installationId)
  const { installed,enabled,digest } = install.status()
  assert.equal(installed,true)
  assert.equal(enabled,true)
  assert.equal(digest,entry.digest)
  const [record,...extra] = install.menuRecords()
  assert.ok(record)
  assert.deepEqual(extra,[])
  assert.equal(record.command,entry.command)
  assert.equal(record.digest,entry.digest)
  assert.deepEqual(record.launch,entry.launch)
  return record
}

function assertStart(entry, mark) {
  assert.equal(mark.extensionId,entry.extensionId)
  assert.ok(Number.isSafeInteger(mark.pid)&&mark.pid>1)
  assert.equal(mark.launchType,'background')
  assert.deepEqual(mark.props,{...entry.launch,launchType:'background'})
  assert.equal(mark.fixtureContext.query,entry.launch.arguments.query)
  assert.equal(mark.fixtureContext.fallbackText,entry.launch.fallbackText)
  assert.deepEqual(mark.fixtureContext.launchContext,entry.launch.launchContext)
  assert.ok(Number.isSafeInteger(mark.at)&&mark.at>entry.seededLastRun+5*intervalMs)
}

function assertSettled(entry, start, settled) {
  assert.equal(settled.extensionId,entry.extensionId)
  assert.equal(settled.pid,start.pid)
  assert.ok(Number.isSafeInteger(settled.at)&&settled.at>=start.at)
}

function release(entry) {
  const directory = dirname(entry.releasePath)
  assert.equal(directory,entry.supportPath)
  assert.equal(realpathSync(directory),directory)
  const stat = lstatSync(directory)
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===process.getuid())
  assert.equal(stat.mode&0o777,0o700)
  const at = Date.now()
  writeFileSync(entry.releasePath,releaseText,{flag:'wx',mode:0o600,flush:true})
  return at
}

function finalHandle(snapshot,entry) {
  const active = snapshot.handles.filter(row=>row.closes.length===0)
  const matches = active.filter(row=>row.updates.at(-1)?.title===entry.refreshedTitle)
  assert.equal(matches.length,1)
  return matches[0]
}

function persist(fixtures, name, record) {
  const path = join(fixtures.fixture,name)
  const bytes = Buffer.from(JSON.stringify(record,null,2)+'\n')
  assert.ok(bytes.length<256*1024)
  writeFileSync(path,bytes,{mode:0o600,flag:'wx',flush:true})
  return { file:name,sha256:sha(bytes),bytes:bytes.length }
}

export async function runMenuRefreshProof(page,{fixtures,phase,shot,activeChildren,runtimeProcessRows,evaluateMain,signal}) {
  const {primary,sibling,nativeSha256,asarSha256} = fixtures.identities
  const entries = [primary,sibling]
  const selected = fixtures.catalog.selected().id
  const observations = []
  assert.ok(entries.some(entry=>entry.installationId===selected))

  const poll = async (find,label,ms=15000) => {
    const start = performance.now()
    do {
      signal.throwIfAborted()
      const value = await find()
      if (value) return value
      await delay(50,undefined,{signal})
    } while (performance.now()-start<ms)
    throw new Error('Timed out while waiting for '+label)
  }
  const readMain = async label => {
    const reply = await evaluateMain(observer.readMenuRetirementObserver,[fixtures.nonce],label)
    return reply.ready ? reply.observer : null
  }
  const oneActor = (start, label) => poll(()=>{
    const ids = activeChildren()
    assert.ok(ids.length<=1,'More than one scheduled menu worker was active')
    if (ids.length===0) return
    const [id] = ids
    const rows = runtimeProcessRows(new Set([id]))
    if (rows.length===1 && rows[0].pid===start.pid) return {id,row:rows[0]}
  },label)
  const mark = entry => readOwnedJson(entry.startedPath)
  const done = entry => readOwnedJson(entry.settledPath)
  const verifyNoInput = value => {
    assert.deepEqual(value.callbacks,{click:0,tracking:0})
    assert.deepEqual(value.receiptErrors,[])
    assert.equal(value.mutation.requestCount,0)
    assert.equal(value.policy.denyEffects,true)
    assert.equal(value.policy.inactiveVisualProof,true)
    assert.equal(value.policy.mockKeychainIsFirstArgument,true)
    assert.equal(value.policy.homePreserved,true)
  }
  phase('wait-for-overdue-menu-refresh')
  const {entry:first,start:firstStart} = await poll(()=>{
    const started = entries.map(entry=>({entry,start:mark(entry)})).filter(row=>row.start)
    assert.ok(started.length<=1,'Both overdue menus started before either could finish')
    return started[0]
  },'the first overdue refresh')
  const second = entries.find(entry=>entry!==first)
  assertStart(first,firstStart)
  const firstActor = await oneActor(firstStart,'the first SDK worker')
  const firstView = await readMain('menu-refresh-first-worker-held')
  assert.equal(firstView.nativeModule.abiVersion,6)
  assert.equal(firstView.package.asarSha256,asarSha256)
  assert.equal(firstView.package.nativeSha256,nativeSha256)
  for (const entry of entries) {
    assert.ok(firstView.handles.some(handle=>handle.updates.some(update=>update.title===entry.title)),
      'The native addon must receive the saved title before refresh')
  }
  verifyNoInput(firstView)

  // The scheduler's per-install phase is at most one second. Both entries
  // were overdue by hours; the second must remain pending past that phase.
  phase('verify-first-refresh-holds-the-lane')
  const heldAt = performance.now()
  let holdSamples = 0
  do {
    signal.throwIfAborted()
    assert.deepEqual(activeChildren(),[firstActor.id])
    assert.equal(mark(second),undefined)
    assert.equal(done(first),undefined)
    assert.equal(installRecord(fixtures,second).refresh.lastRun,second.seededLastRun)
    holdSamples++
    await delay(75,undefined,{signal})
  } while (performance.now()-heldAt<1650)
  const heldForMs = Math.floor(performance.now()-heldAt)
  assert.ok(holdSamples>=6)
  observations.push(persist(fixtures,'menu-refresh-first-held.json',{
    first:{extensionId:first.extensionId,start:firstStart,process:firstActor.row},
    second:{extensionId:second.extensionId,started:false,lastRun:second.seededLastRun},
    heldForMs,holdSamples,native:firstView
  }))
  phase('observe-real-menu-loading-deadline')
  const logFile = join(fixtures.userData,'logs','desktop.log')
  const timeoutLine = ' [desktop] User extension failed: Extension menu work timed out'
  const timedOutAt = () => {
    if (!existsSync(logFile)) return
    const contents = lstatSync(logFile)
    assert.ok(contents.isFile()&&!contents.isSymbolicLink()&&contents.uid===process.getuid())
    assert.equal(realpathSync(logFile),logFile)
    assert.ok(contents.size<1024*1024)
    const matching = readFileSync(logFile,'utf8').split('\n').filter(line=>line.endsWith(timeoutLine))
    assert.ok(matching.length<=1,'More than one menu loading deadline fired')
    if(matching.length) {
      const observed = Date.parse(matching[0].slice(0,24))
      assert.ok(Number.isFinite(observed))
      return observed
    }
  }
  let deadlineSamples=0
  const timeoutAt = await poll(()=>{
    const ids=activeChildren()
    assert.ok(ids.length<=1)
    assert.equal(done(first),undefined,'The first worker unexpectedly cleared loading')
    assert.equal(existsSync(first.releasePath),false)
    const time=timedOutAt()
    if(!time) {
      assert.equal(mark(second),undefined,'The next scheduled command started before the timeout')
      assert.deepEqual(ids,[firstActor.id])
    }
    deadlineSamples++
    return time
  },'the product loading timeout',76000)
  const elapsedFromFirstRenderMs=timeoutAt-firstStart.at
  assert.ok(elapsedFromFirstRenderMs>=58_000&&elapsedFromFirstRenderMs<=73_000,
    'The menu loading deadline did not follow the initial render')
  const pulses=first.pulsePaths.map(path=>readOwnedJson(path))
  assert.deepEqual(pulses.map(pulse=>pulse?.pulse),[1,2,3,4])
  for(const [index, pulse] of pulses.entries()){
    assert.equal(pulse.pid,firstStart.pid)
    assert.equal(pulse.extensionId,first.extensionId)
    assert.ok(pulse.at>=firstStart.at+10_000*(index+1)&&pulse.at<timeoutAt)
    if(index)assert.ok(pulse.at>pulses[index-1].at)
  }
  assert.ok(timeoutAt-pulses.at(-1).at<24_000,'A repeated loading render renewed the first deadline')
  const firstRecord = await poll(()=>{
    const record=installRecord(fixtures,first)
    return record.refresh.failures===1 ? record : null
  },'the saved failure state')
  assert.equal(firstRecord.refresh.lastError,'The menu refresh failed. Try again later.')
  assert.equal(firstRecord.button.title,first.title)
  assert.ok(firstRecord.refresh.lastRun>first.seededLastRun+5*intervalMs)
  assert.deepEqual(firstRecord.launch,first.launch)

  phase('verify-next-refresh-after-timeout-retirement')
  const secondStart = await poll(()=>{
    const ids=activeChildren()
    assert.ok(ids.length<=1,'Two worker processes overlapped after the loading deadline')
    return mark(second)
  },'the healthy scheduled peer')
  assertStart(second,secondStart)
  assert.ok(secondStart.at>=timeoutAt)
  const secondActor = await oneActor(secondStart,'the healthy peer worker')
  assert.notEqual(secondActor.id,firstActor.id)
  assert.deepEqual(runtimeProcessRows(new Set([firstActor.id])),[])
  assert.deepEqual(activeChildren(),[secondActor.id])
  const timeoutView = await readMain('menu-refresh-after-loading-timeout')
  verifyNoInput(timeoutView)
  const timedOutHandle = timeoutView.handles.find(handle=>handle.updates.some(item=>item.title===first.title))
  assert.ok(timedOutHandle)
  assert.equal(timedOutHandle.closes.length,1)
  const timeoutClose=timedOutHandle.closes[0]
  assert.equal(timeoutClose.mutationAction,null)
  assert.equal(timeoutClose.returnedNormally,true)
  assert.ok(timeoutClose.startedAt>=timeoutAt&&timeoutClose.completedAt<=secondStart.at)
  observations.push(persist(fixtures,'menu-loading-deadline.json',{
    first:{extensionId:first.extensionId,start:firstStart,process:firstActor.row,deadline:timeoutAt,
      elapsedFromFirstRenderMs,loadingPulses:pulses,releaseSent:false,settled:false,refresh:firstRecord.refresh,
      deadlineSamples,oldTitle:firstRecord.button.title,close:timeoutClose},
    second:{extensionId:second.extensionId,start:secondStart,process:secondActor.row},native:timeoutView
  }))

  const secondReleasedAt=release(second)
  const secondSettled=await poll(()=>done(second),'healthy peer settlement')
  assertSettled(second,secondStart,secondSettled)
  assert.ok(secondSettled.at>=secondReleasedAt-5)
  await poll(()=>activeChildren().length===0,'the healthy peer to retire')
  const idle=performance.now()
  let quietSamples=0
  do{
    assert.deepEqual(activeChildren(),[])
    assert.equal(timedOutAt(),timeoutAt)
    quietSamples++
    await delay(110,undefined,{signal})
  }while(performance.now()-idle<2300)
  const quietForMs=Math.floor(performance.now()-idle)
  const final=await readMain('menu-refresh-peer-settled')
  verifyNoInput(final)
  assert.equal(fixtures.catalog.selected().id,selected)
  assert.equal(final.nativeModule.loadCount,1)
  assert.equal(final.handles.filter(handle=>handle.closes.length===0).length,1)
  const restored=finalHandle(final,second)
  const secondRecord=installRecord(fixtures,second)
  assert.equal(secondRecord.button.title,second.refreshedTitle)
  assert.equal(secondRecord.refresh.failures,0)
  assert.equal(secondRecord.refresh.lastError,undefined)
  assert.ok(secondRecord.refresh.lastRun>second.seededLastRun+5*intervalMs&&secondRecord.refresh.lastRun<=secondStart.at)
  assert.deepEqual(installRecord(fixtures,first).refresh,firstRecord.refresh)
  const runs=[
    {outcome:'timed-out',extensionId:first.extensionId,installationId:first.installationId,digest:first.digest,
      start:firstStart,deadlineAt:timeoutAt,elapsedFromFirstRenderMs,loadingPulses:pulses,deadlineSamples,
      actor:firstActor,releaseSent:false,seededLastRun:first.seededLastRun,history:firstRecord.refresh,
      savedLaunch:firstRecord.launch,buttonTitle:first.title,handleId:timedOutHandle.id},
    {outcome:'completed',extensionId:second.extensionId,installationId:second.installationId,digest:second.digest,
      start:secondStart,settled:secondSettled,actor:secondActor,seededLastRun:second.seededLastRun,
      history:secondRecord.refresh,savedLaunch:secondRecord.launch,buttonTitle:second.refreshedTitle,handleId:restored.id}
  ]
  observations.push(persist(fixtures,'menu-refresh-after-timeout.json',{runs,heldForMs,holdSamples,quietForMs,quietSamples,native:final}))

  phase('capture-signed-settings-after-closed-menu-refresh')
  await page.locator('#launcher-local-extensions').click()
  await page.getByRole('region',{name:'Raycast-Compatible Extensions',exact:true}).waitFor({timeout:10000})
  await shot('scheduled-menu-deadline-settings.png')
  assert.deepEqual(activeChildren(),[])
  const quit = await evaluateMain(observer.armMenuNormalQuitObservation,[fixtures.nonce],'arm-menu-refresh-quit')
  assert.equal(quit.ready,true)
  assert.equal(quit.receipt.source,'supervisor-default-shutdown')
  assert.equal(quit.receipt.nonce,fixtures.nonce)
  assert.equal(quit.receipt.package.nativeSha256,nativeSha256)
  return {
    children:[firstActor.id,secondActor.id],runs,observations,intervalMs,heldForMs,holdSamples,quietForMs,quietSamples,
    quitArm:quit.receipt,styledSettingsCapture:'scheduled-menu-deadline-settings.png',
    nativePolicy:final.policy,nativeCallbacks:final.callbacks,
    effects:{nativeMenuOpened:false,globalInput:false,appActivatedByProof:false,
      noSyntheticOpenOrTimerEvents:true,contextSource:'per-install-saved-menu-activation'},
  }
}

export function verifyMenuRefreshAfterQuit(fixtures,flow,session) {
  assert.deepEqual(session.normalExit,{code:0,signal:null})
  assert.equal(flow.children.length,2)
  assert.deepEqual(flow.nativeCallbacks,{click:0,tracking:0})
  const [timeout,completed]=flow.runs
  assert.equal(timeout.outcome,'timed-out')
  assert.equal(completed.outcome,'completed')
  const record=readOwnedJson(join(fixtures.fixture,'menu-before-quit-observation.json'))
  assert.equal(record.schema,'installed-menu-before-quit-observation/v1')
  assert.equal(record.process.pid,session.rootPid)
  assert.equal(record.nonce,fixtures.nonce)
  assert.deepEqual(record.quitObservationArmed,flow.quitArm)
  const closures=flow.runs.map(run=>{
    const native=record.handles.find(handle=>handle.id===run.handleId)
    assert.ok(native.titles.includes(run.buttonTitle))
    assert.equal(native.closes.length,1)
    const [close]=native.closes
    assert.equal(close.returnedNormally,true)
    assert.equal(close.mutationAction,null)
    assert.ok(close.completedAt<=record.observed.at)
    const duringTimeout=run.outcome==='timed-out'
    if(duringTimeout){
      assert.ok(close.startedAt>=timeout.deadlineAt)
      assert.ok(close.completedAt<=completed.start.at)
    }else{
      assert.equal(close.phase,'driver-normal-quit-teardown-armed')
      assert.ok(close.startedAt>=flow.quitArm.armedAt)
    }
    const file=close.receiptFile
    assert.match(file,/^menu-native-close-\d{2}-\d{2}\.json$/u)
    const path=join(fixtures.fixture,file)
    const receipt=readOwnedJson(path)
    assert.equal(receipt.nonce,fixtures.nonce)
    assert.equal(receipt.process.pid,session.rootPid)
    assert.equal(receipt.handleId,run.handleId)
    assert.equal(receipt.close.returnedNormally,true)
    assert.equal(sha(readFileSync(path)),close.receiptSHA256)
    return {file,sha256:close.receiptSHA256,handleId:run.handleId,title:run.buttonTitle,
      cause:duringTimeout?'loading-timeout':'normal-quit',close}
  })
  assert.equal(new Set(closures.map(row=>row.handleId)).size,2)
  return {normalExit:session.normalExit,processId:session.rootPid,menuButtonsClosed:closures,
    nativeBeforeQuit:record,ownedWorkersObserved:flow.children.length,
    package:{asarSha256:fixtures.identities.asarSha256,nativeSha256:fixtures.identities.nativeSha256}}
}
