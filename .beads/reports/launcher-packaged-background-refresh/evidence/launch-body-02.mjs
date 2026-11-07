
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

const cfg=REFRESH_LAUNCH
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
assert.equal(scope.limits.extensionChildren,2)
assert.deepEqual(scope.appArgs,['--main-display-authorized','--package-proof='+scope.packageProof.path,
  '--package-proof-sha256='+scope.packageProof.sha256,'--playwright-module='+scope.playwright.physicalInput,'--background-refresh-only'])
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
  oneShot:true,resourceBeforeLaunch:resourceBoundary.check('before-refresh-app-launch')},null,2)+'\n')
console.log(JSON.stringify({phase:'background-refresh-scope-claimed',claim}))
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
  const {fixtures,flow}=app.backgroundRefresh
  assert.deepEqual(fixtures,expected.fixture)
  assert.deepEqual(flow.settingsChoices,['default','on','off'])
  for(const key of ['peerSelectionPreserved','queryAndPalettePreserved','requiredInputStayedIdle','outcomeVerifiedOnFreshSearch'])assert.equal(flow[key],true)
  assert.equal(flow.success.choice,'off');assert.equal(flow.failure.choice,'default')
  assert.equal(flow.success.subtitle,'Packaged Refresh Finished')
  assert.equal(flow.failure.subtitle,'Packaged Refresh Failure Reached')
  assert.equal(flow.failure.error,'The background refresh failed. Try again later.')
  assert.equal(flow.failure.failures,1)
  assert.ok(Number.isSafeInteger(flow.success.lastRun)&&flow.success.lastRun<flow.failure.lastRun)
  const extensionRows=app.processTree.filter(row=>/tockteam-user-raycast-[^/]+\/child\.mjs(?:\s|$)/u.test(row.command))
  assert.deepEqual(extensionRows.map(row=>row.pid+':'+row.birth).sort(),[...flow.children].sort())
  assert.equal(extensionRows.length,scope.limits.extensionChildren)
  assert.equal(new Set(flow.children).size,scope.limits.extensionChildren)
  const output=join(root,'unpublished'), outputIdentity=directoryPin(output,true)
  assert.deepEqual(readdirSync(output).sort(),[...expected.captureFiles].sort())
  assert.deepEqual(app.captures.map(capture=>capture.file),expected.captureFiles)
  const expectedText=[['Packaged Refresh Ready','Refresh Now'],['Packaged Refresh Failure','Packaged Refresh Failure Reached'],
    ['Background Refresh','Last Refresh','The background refresh failed. Try again later.']]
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
    assert.equal(capture.state.text.includes('PRIVATE_REFRESH_FAILURE_DO_NOT_DISPLAY'),false)
    return{file:capture.file,path:f.path??join(output,capture.file),bytes:f.bytes,sha256:f.sha256,identity:f.identity,pixels:capture.pixels}
  })
  for(const log of state.logs)check(log,65536)
  checkInputs()
  assert.deepEqual(directoryPin(root,true),rootIdentity);assert.deepEqual(directoryPin(output,true),outputIdentity)
  observed={root,rootIdentity,output,outputIdentity,captures,flow,appClosed:session.normalExit,workerClosed:state.closeResult,
    appOwned:app.processTree.length,supervisorOwned:state.observedProcesses.length,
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
const terminal=saveNew(cfg.terminalName,JSON.stringify({schema:'raycast-background-refresh-terminal/v1',scope:cfg.scope,claim,
  supervisor,consumer,observed,failure,passed:!!observed&&!failure,endedAt:new Date().toISOString(),wholeGoalComplete:false},null,2)+'\n')
console.log(JSON.stringify({phase:'background-refresh-terminal',terminal,passed:!!observed&&!failure,consumer,failure}))
if(!observed||failure)process.exitCode=1
