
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

const cfg=REFRESH_RECONCILE
function verify(pin,limit=65536){
  const f=checkedBytes(pin.path,limit)
  assert.deepEqual([f.bytes,f.sha256,f.identity],[pin.bytes,pin.sha256,pin.identity])
  return f
}
const read=pin=>JSON.parse(verify(pin).content)
const scope=read(cfg.scope), terminal=read(cfg.terminal), consumer=read(terminal.consumer), supervisor=read(terminal.supervisor)
const claim=read(terminal.claim), root=consumer.root, expected=scope.expected
assert.deepEqual(terminal.scope,cfg.scope);assert.deepEqual(claim.scope,cfg.scope)
assert.equal(claim.oneShot,true);assert.equal(claim.resourceBeforeLaunch.passed,true)
assert.equal(terminal.passed,false);assert.equal(consumer.checksPassed,false)
assert.equal(supervisor.stopped,true);assert.deepEqual(supervisor.closeResult,{code:1,signal:null})
assert.equal(supervisor.failure.interruption,null);assert.equal(supervisor.consumerRoot,root)
assert.equal(supervisor.lastPhase.phase,'terminal');assert.equal(supervisor.lastPhase.result,terminal.consumer.path)
assert.equal(supervisor.lastPhase.failure,consumer.failure)
assert.equal(consumer.sourceRevision,scope.sourceRevision)
assert.equal(consumer.failure.includes("at capture ("),true)
assert.match(consumer.failure,/Expected values to be strictly deep-equal/u)
assert.equal(consumer.progressFailure,undefined);assert.equal(consumer.interruption,undefined);assert.equal(consumer.mainFault,undefined)
assert.equal(consumer.securityAgentAppeared,false);assert.equal(consumer.publication,false)
for(const key of ['cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(consumer[key],true,key)
for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','errors','failedRequests'])assert.deepEqual(consumer[key],[],key)
for(const key of ['path','sha256'])assert.equal(consumer.packageProof[key],scope.packageProof[key])
assert.equal(consumer.packageProof.asarSha256,expected.asarSha256)
assert.equal(consumer.packageProof.nativeSha256,expected.nativeSha256)
assert.equal(consumer.packageProof.bundle.sha256,expected.bundleSha256)
const {fixtures,flow}=consumer.backgroundRefresh
assert.deepEqual(fixtures,expected.fixture)
assert.deepEqual(flow.settingsChoices,['default','on','off'])
for(const key of ['peerSelectionPreserved','queryAndPalettePreserved','requiredInputStayedIdle','outcomeVerifiedOnFreshSearch'])assert.equal(flow[key],true)
assert.deepEqual([flow.success.choice,flow.success.subtitle],['off','Packaged Refresh Finished'])
assert.deepEqual([flow.failure.choice,flow.failure.subtitle,flow.failure.error,flow.failure.failures],
  ['default','Packaged Refresh Failure Reached','The background refresh failed. Try again later.',1])
assert.ok(Number.isSafeInteger(flow.success.lastRun)&&Number.isSafeInteger(flow.failure.lastRun)&&flow.success.lastRun<flow.failure.lastRun)
assert.equal(consumer.sessions.length,1)
const [session]=consumer.sessions
assert.deepEqual(session.normalExit,{code:0,signal:null});assert.equal(session.cleanQuit,true)
assert.equal(session.args[0],'--use-mock-keychain')
assert.ok(session.args.includes('--remote-debugging-address=127.0.0.1'))
assert.ok(session.args.includes('--user-data-dir='+join(root,'user-data')))
assert.ok(!session.args.includes('--toggle'));assert.equal(session.nativeLoad.performed,false)
assert.equal(session.placement.armedBeforeWindows,true)
assert.equal(session.placement.windows.length,2)
assert.ok(session.placement.windows.every(window=>window.focusable===false&&window.primaryDisplayId===window.displayId&&window.showAttempt.method==='showInactive'&&window.closed===true))
assert.equal(session.focus.focusedWindowCount,0);assert.equal(session.afterBackgroundRefresh.focusedWindowCount,0)
const node=join(expected.appPath,'Contents/Resources/node-runtime/bin/node')
const prefix=node+' '+join(root,'user-data/tmp/tockteam-user-raycast-')
const key=row=>row.pid+':'+row.birth
const matches=row=>row.command.startsWith(prefix)&&/^[A-Za-z0-9]+\/child\.mjs$/u.test(row.command.slice(prefix.length))
const witnessed=supervisor.observedProcesses.filter(matches)
assert.equal(witnessed.length,2);assert.equal(new Set(witnessed.map(key)).size,2)
assert.ok(witnessed.every(row=>row.parent===session.rootPid&&row.group===row.pid))
assert.deepEqual(witnessed.map(key).sort(),[...flow.children].sort())
const latest=consumer.processTree.filter(row=>flow.children.includes(key(row)))
assert.equal(latest.length,2);assert.ok(latest.every(row=>row.parent===session.rootPid&&row.group===row.pid))
const renamed=latest.filter(row=>row.command==='(node)')
assert.equal(renamed.length,1);assert.equal(key(renamed[0]),flow.children[0])
assert.ok(consumer.failure.includes("-   '"+key(renamed[0])+"'"))
assert.ok(consumer.failure.includes("    '"+flow.children[1]+"'"))
assert.equal(latest.filter(matches).length,1)
for(const pin of [scope.proofModule,scope.fixtureModule]){
  const relative=pin.path.slice(repo.length+1)
  assert.equal(hash(git(['show',scope.sourceRevision+':'+relative])),pin.sha256)
}
const current=join(repo,'scripts/raycast-packaged-desktop-proof.mjs')
assert.equal(checkedFile(current,65536,false).sha256,cfg.correctedCollectorSha)
const {observePackagedExtensionChildren}=await import(pathToFileURL(current).href)
const ledger=new Map()
assert.deepEqual(observePackagedExtensionChildren(witnessed,ledger).map(key).sort(),[...flow.children].sort())
assert.deepEqual(observePackagedExtensionChildren(latest,ledger).map(key).sort(),[...flow.children].sort())
assert.deepEqual([...ledger.values()],witnessed)
assert.deepEqual(observePackagedExtensionChildren([],ledger),[])
for(const log of supervisor.logs){
  const f=checkedFile(log.path,65536,false)
  assert.deepEqual([f.bytes,f.sha256],[log.observedBytes,log.sha256])
}
const output=join(root,'unpublished'), rootIdentity=directoryPin(root,true)
assert.deepEqual(readdirSync(output).sort(),[...expected.captureFiles].sort())
assert.deepEqual(consumer.captures.map(row=>row.file),expected.captureFiles)
const expectedText=[['Packaged Refresh Ready','Refresh Now'],['Packaged Refresh Failure','Packaged Refresh Failure Reached'],
  ['Background Refresh','Last Refresh','The background refresh failed. Try again later.']]
const captures=consumer.captures.map((row,index)=>{
  const path=join(output,row.file),f=checkedBytes(path,8*1024*1024)
  assert.deepEqual([f.bytes,f.sha256],[row.bytes,row.sha256])
  assert.ok(f.content.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))
  assert.deepEqual([f.content.readUInt32BE(16),f.content.readUInt32BE(20)],expected.pixels)
  assert.deepEqual(row.pixels,expected.pixels);assert.deepEqual(row.state.geometry,expected.geometry)
  assert.deepEqual([row.state.colorScheme,row.state.skin,row.state.bodySkin,row.state.node],['dark',null,null,'undefined'])
  assert.equal(row.state.route,new URL(pathToFileURL(consumer.packageProof.asar).href+'/dist/launcher.html').pathname)
  assert.ok(expectedText[index].every(text=>row.state.text.includes(text)))
  assert.ok(!row.state.text.includes('PRIVATE_REFRESH_FAILURE_DO_NOT_DISPLAY'))
  return {file:row.file,path,bytes:f.bytes,sha256:f.sha256,identity:f.identity,pixels:row.pixels}
})
assert.deepEqual(directoryPin(root,true),rootIdentity)
const record=saveNew(cfg.recordName,JSON.stringify({
  schema:'raycast-background-refresh-reconciled-evidence/v1',scope:cfg.scope,terminal:cfg.terminal,
  consumer:terminal.consumer,supervisor:terminal.supervisor,root,rootIdentity,captures,flow,
  actualAppNormalExit:session.normalExit,actualWorkerExit:supervisor.closeResult,strictAppChecksPassed:false,
  exactTerminalDifference:'A recorded child still had the same PID and birth, while its command text was reduced to (node). The independent supervisor retained the exact original path.',
  witnessedChildIdentities:witnessed.map(key),correctedCollectorReplayedAgainstBothReceipts:true,
  handledDesktopIpcRejectionObserved:session.output.includes('Desktop IPC sender is unavailable'),
  runtimeProductFlowVerified:true,inactiveWindowChecksPassed:true,protectedInputsUnchanged:true,processCleanupPassed:true,
  published:false,wholeGoalComplete:false,
},null,2)+'\n')
console.log(JSON.stringify({record,captures,root,rootIdentity,flow,appOwned:consumer.processTree.length,supervisorOwned:supervisor.observedProcesses.length}))
