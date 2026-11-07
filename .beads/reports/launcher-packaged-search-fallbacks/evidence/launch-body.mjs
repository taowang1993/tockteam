
function checkedBytes(path,limit){
  const f=checkedFile(path,limit,false)
  const buffer=Buffer.alloc(f.bytes)
  const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try {
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),f.identity)
    let offset=0
    while(offset<buffer.length){
      const count=readSync(fd,buffer,offset,buffer.length-offset,offset)
      assert.ok(count>0,'Pinned proof file truncated')
      offset+=count
    }
    assert.equal(readSync(fd,Buffer.alloc(1),0,1,offset),0,'Pinned proof file grew')
    assert.deepEqual(full(fstatSync(fd,{bigint:true})),f.identity)
    assert.equal(hash(buffer),f.sha256)
  } finally { closeSync(fd) }
  assert.deepEqual(full(lstatSync(path,{bigint:true})),f.identity)
  return{...f,content:buffer}
}

const cfg=FALLBACK_LAUNCH
function check(pin,limit=65536,retain=false) {
  const result=checkedFile(pin.path,limit,retain)
  assert.deepEqual([result.bytes,result.sha256],[pin.bytes,pin.sha256])
  if(pin.identity)assert.deepEqual(result.identity,pin.identity)
  return result
}
const load=pin=>JSON.parse(check(pin,65536,true).content)
const scope=load(cfg.scope), review=load(cfg.review), closure=load(scope.closure)
assert.deepEqual(review.scope,cfg.scope)
assert.equal(review.launchGo,true);assert.equal(review.materialFindings,0)
assert.deepEqual({...process.env},scope.environment)
assert.equal(closure.head,scope.sourceRevision)
assert.equal(scope.limits.starts,1)
assert.equal(scope.limits.extensionChildren,1)
assert.deepEqual(scope.appArgs,['--main-display-authorized','--package-proof='+scope.packageProof.path,
  '--package-proof-sha256='+scope.packageProof.sha256,'--playwright-module='+scope.playwright.physicalInput,'--search-fallbacks-only'])
function checkInputs(){
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.sourceRevision)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
  for(const pin of [...scope.codePins,...closure.paths,cfg.scope,cfg.review])check(pin,Math.max(65536,pin.bytes))
}
checkInputs()
assert.equal(realpathSync(scope.root),scope.root)
assert.deepEqual(full(lstatSync(scope.root,{bigint:true})),scope.rootIdentity)
const parentIdentity=full(lstatSync(scope.parent,{bigint:true}))
assert.equal(realpathSync(scope.parent),scope.parent)
for(const key of ['dev','ino','uid','mode'])assert.equal(parentIdentity[key],scope.parentIdentity[key])
assert.deepEqual(readdirSync(scope.root),['tmp'])
assert.deepEqual(readdirSync(scope.environment.TMPDIR),[])
const {createSnapshotResourceBoundary}=await import(pathToFileURL(scope.boundary.path).href)
const {readSnapshotSystemResources}=await import(pathToFileURL(scope.sampler.path).href)
const resourceBoundary=createSnapshotResourceBoundary({readResources(){
  const data=readSnapshotSystemResources(scope.root);assert.deepEqual(data.failures,[]);return data.values
}})
const claim=saveNew(cfg.claimName,JSON.stringify({scope:cfg.scope,review:cfg.review,claimedAt:new Date().toISOString(),
  oneShot:true,resourceBeforeLaunch:resourceBoundary.check('before-fallback-app-launch')},null,2)+'\n')
console.log(JSON.stringify({phase:'search-fallbacks-scope-claimed',claim}))
let supervisor, consumer, state, failure, observed
try {
  const {runPackagedAppProof}=await import(pathToFileURL(scope.controller.path).href)
  supervisor=await runPackagedAppProof(cfg.scope)
  state=load(supervisor)
  assert.equal(state.stopped,true);assert.equal(state.verificationProcessComplete,true)
  assert.deepEqual(state.closeResult,{code:0,signal:null})
  assert.equal(state.lastPhase.phase,'terminal')
  assert.match(state.consumerRoot,/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  const root=state.consumerRoot, rootIdentity=directoryPin(root,true), path=join(root,'result.json')
  assert.equal(state.lastPhase.result,path)
  const record=checkedBytes(path,128*1024)
  consumer={path,bytes:record.bytes,sha256:record.sha256,identity:record.identity}
  const app=JSON.parse(record.content), expected=scope.expected
  for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true,key)
  for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','errors','failedRequests'])assert.deepEqual(app[key],[],key)
  assert.equal(app.securityAgentAppeared,false)
  assert.equal(app.sourceRevision,scope.sourceRevision)
  assert.equal(app.packageProof.sha256,scope.packageProof.sha256)
  assert.equal(app.packageProof.asarSha256,expected.asarSha256)
  assert.equal(app.packageProof.nativeSha256,expected.nativeSha256)
  assert.equal(app.packageProof.bundle.sha256,expected.bundleSha256)
  assert.equal(app.sessions.length,expected.launchers)
  const [session]=app.sessions
  assert.equal(session.cleanQuit,true);assert.deepEqual(session.normalExit,{code:0,signal:null})
  assert.equal(session.args[0],'--use-mock-keychain')
  assert.ok(!session.args.includes('--toggle'))
  assert.equal(session.nativeLoad.performed,false)
  assert.equal(session.placement.armedBeforeWindows,true)
  assert.ok(session.placement.windows.length>0&&session.placement.windows.every(w=>w.focusable===false&&w.primaryDisplayId===w.displayId))
  const {fixtures,flow,childWitnesses}=app.searchFallbacks
  assert.deepEqual(fixtures,expected.fixture)
  for(const key of ['ordinaryResultsFirst','queryAndSeparateArgumentVerified','seedCallbackVerified','historyEnabledAndInputsAbsent','peerSelectionPreserved','hiddenAvailableAndUnavailable','removedFromSettingsAndLauncher'])assert.equal(flow[key],true)
  const choice=({id,command})=>({installationId:id,command})
  const initial=[expected.fixture.target,expected.fixture.peer].map(choice)
  assert.deepEqual(flow.addedChoices,initial)
  assert.deepEqual(flow.reorderedChoices,[...initial].reverse())
  assert.deepEqual(flow.finalChoices,[])
  assert.equal(session.focus.focusedWindowCount,0)
  assert.equal(session.afterSearchFallbacks.focusedWindowCount,0)
  assert.ok(session.args.includes('--user-data-dir='+join(root,'user-data')))
  assert.ok(session.args.includes('--remote-debugging-address=127.0.0.1'))
  assert.ok(session.placement.windows.every(window=>window.showAttempt.method==='showInactive'&&window.closed===true))
  const key=row=>row.pid+':'+row.birth
  assert.equal(childWitnesses.length,scope.limits.extensionChildren)
  assert.deepEqual(childWitnesses.map(key),flow.children)
  const [witness]=childWitnesses
  const commandPrefix=join(expected.appPath,'Contents/Resources/node-runtime/bin/node')+' '+join(root,'user-data/tmp/tockteam-user-raycast-')
  assert.ok(witness.command.startsWith(commandPrefix))
  assert.match(witness.command.slice(commandPrefix.length),/^[A-Za-z0-9]+\/child\.mjs$/u)
  assert.equal(witness.parent,session.rootPid);assert.equal(witness.group,witness.pid)
  assert.ok(app.processTree.some(row=>key(row)===key(witness)&&row.parent===session.rootPid))
  const supervisorChildCorroborated=state.observedProcesses.some(row=>key(row)===key(witness)&&row.parent===session.rootPid)
  const settings=checkedBytes(join(root,'user-data/launcher/settings.json'),256*1024).content.toString()
  const saved=JSON.parse(settings)
  assert.deepEqual(saved['searchEngine.commandFallbacks'],[])
  assert.equal(saved['searchEngine.showInstalledCommands'],true)
  assert.equal(saved['general.searchHistory.enabled'],true)
  assert.ok(saved['general.searchHistory.history'].includes('Ordinary History Control'))
  assert.ok(!settings.includes('Fallback Café 資料')&&!settings.includes('Separate Fixture Note'))
  const output=join(root,'unpublished'), outputIdentity=directoryPin(output,true)
  assert.deepEqual(readdirSync(output).sort(),[...expected.captureFiles].sort())
  assert.deepEqual(app.captures.map(capture=>capture.file),expected.captureFiles)
  const expectedText=[['Packaged Fallback View','Use Search Text With','Packaged Fallback Peer'],['Fallback Seed Received Once'],
    ['peer (Unavailable)','Remove From Fallbacks'],['Saved Text Actions','Unavailable','Packaged Fallback View','Packaged Fallback Peer']]
  const captures=app.captures.map((capture,index)=>{
    const f=checkedBytes(join(output,capture.file),8*1024*1024)
    assert.deepEqual([f.bytes,f.sha256],[capture.bytes,capture.sha256])
    assert.ok(f.content.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))
    assert.deepEqual([f.content.readUInt32BE(16),f.content.readUInt32BE(20)],expected.pixels)
    assert.deepEqual(capture.state.geometry,expected.geometry)
    assert.deepEqual(capture.pixels,expected.pixels)
    assert.equal(capture.state.colorScheme,expected.colorScheme)
    assert.deepEqual([capture.state.skin,capture.state.bodySkin,capture.state.node],[null,null,'undefined'])
    assert.ok(capture.state.route.endsWith('/app.asar/dist/launcher.html'))
    assert.ok(expectedText[index].every(text=>capture.state.text.includes(text)))
    return{file:capture.file,path:f.path??join(output,capture.file),bytes:f.bytes,sha256:f.sha256,identity:f.identity,pixels:capture.pixels}
  })
  for(const log of state.logs)check(log,65536)
  checkInputs()
  assert.deepEqual(directoryPin(root,true),rootIdentity);assert.deepEqual(directoryPin(output,true),outputIdentity)
  observed={root,rootIdentity,output,outputIdentity,captures,flow,appClosed:session.normalExit,workerClosed:state.closeResult,
    appOwned:app.processTree.length,supervisorOwned:state.observedProcesses.length,supervisorChildCorroborated,
    handledDesktopIpcRejectionObserved:session.output.includes('Desktop IPC sender is unavailable')}
} catch(error) {
  failure=String(error.stack??error).slice(0,8000)
  if(!supervisor&&error.terminal)supervisor=error.terminal
  if(supervisor&&!state)try{state=load(supervisor)}catch{}
  if(state?.consumerRoot&&state.stopped===true&&/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u.test(state.consumerRoot))try{
    const path=join(state.consumerRoot,'result.json'), record=checkedFile(path,128*1024,false)
    consumer={path,bytes:record.bytes,sha256:record.sha256,identity:record.identity}
  }catch{}
}
const terminal=saveNew(cfg.terminalName,JSON.stringify({schema:'raycast-search-fallbacks-terminal/v1',scope:cfg.scope,claim,
  supervisor,consumer,observed,failure,passed:!!observed&&!failure,endedAt:new Date().toISOString(),wholeGoalComplete:false},null,2)+'\n')
console.log(JSON.stringify({phase:'search-fallbacks-terminal',terminal,passed:!!observed&&!failure,consumer,failure}))
if(!observed||failure)process.exitCode=1
