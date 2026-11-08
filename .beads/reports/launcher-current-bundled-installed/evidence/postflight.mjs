import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {closeSync,constants,fstatSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {checkedFile,directoryPin} from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs'
const repo='/Users/taowang/projects/tockteam',work='/Users/taowang/Documents/Codex/2026-10-31/read/work',head=process.argv[2]
assert.match(head??'',/^[a-f0-9]{40}$/u)
const product='173e6f940d7b442e4c7eb1b6e27304b50e31cd47'
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0')
const hash=b=>createHash('sha256').update(b).digest('hex')
const identity=st=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(st[key])]))
const pin=(path,limit=65536)=>({path,...checkedFile(path,limit,false)})
const bare=p=>({path:p.path,bytes:p.bytes,sha256:p.sha256,identity:p.identity})
const verify=p=>{
  const current=pin(p.path,Math.max(p.bytes,65536))
  assert.deepEqual(current,bare(p),p.path)
}
function bytes(p,limit=256*1024){
  assert.ok(p.bytes<=limit);verify(p)
  const fd=openSync(p.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK)
  try{
    const st=fstatSync(fd,{bigint:true})
    assert.ok(st.isFile()&&st.nlink===1n)
    assert.deepEqual(identity(st),p.identity)
    const body=readFileSync(fd)
    assert.equal(body.length,p.bytes);assert.equal(hash(body),p.sha256)
    assert.deepEqual(identity(fstatSync(fd,{bigint:true})),p.identity)
    assert.deepEqual(identity(lstatSync(p.path,{bigint:true})),p.identity)
    return body
  }finally{closeSync(fd)}
}
const read=p=>JSON.parse(bytes(p))
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,timeout:15000,maxBuffer:4*1024*1024})
function checkGit(){
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
}
checkGit()
const scopePin=pin(join(work,'launcher-current-bundled-installed-scope-01.json'))
assert.equal(scopePin.sha256,'ed96073d74208be18d98656c208b92b4c44e531c4894cbf760dd46416ad67f23')
const scope=read(scopePin), root=scope.root, closurePin=scope.closure
assert.equal(root,join(repo,'.cache/raycast-current-bundled-installed-supervision.noindex-Rv5iRx'))
assert.equal(scope.sourceRevision,head)
assert.equal(scope.signedProduct,product.slice(0,8))
assert.deepEqual([scope.limits.starts,scope.limits.extensionChildren],[2,8])
const closure=read(closurePin)
assert.equal(closure.head,head)
assert.equal(closure.paths.length,170)
for(const input of [...scope.codePins,...closure.paths])verify(input)
const signed=read(scope.packageProof)
assert.equal(scope.packageProof.sha256,'1a80926a0e69a327ff33d2187001af1b6532b35b9e8cb8c8ce4a930d88ddec47')
const terminal=pin(join(root,'supervisor-result.json'))
assert.equal(terminal.sha256,'9118ed066d24dfa09a8c401c2e38de310a57cb2140472f7c20a2973ce55404f1')
function save(name,record){
  const path=join(work,name), body=Buffer.from(JSON.stringify(record)+'\n')
  assert.ok(body.length<=65536)
  writeFileSync(path,body,{flag:'wx',mode:0o600})
  return pin(path)
}
const sup=read(terminal), consumerRoot=sup.consumerRoot, result=join(consumerRoot,'result.json')
assert.ok(sup.verificationProcessComplete&&sup.stopped&&sup.lastPhase.checksPassed&&sup.lastPhase.cleanupPassed)
assert.deepEqual(sup.closeResult,{code:0,signal:null})
assert.equal(sup.disposableInstallationRequested,true)
assert.deepEqual(sup.scope,scopePin)
assert.equal(sup.systemInstallation,false)
assert.equal(sup.lastPhase.result,result)
const consumer=pin(result,256*1024), app=read(consumer)
assert.equal(consumer.sha256,'ddacb5a4609e825d5af6113e8a0d6b5181a53caa2853ca68f80f92f529cd095c')
const outer=join(repo,'.cache',consumerRoot.split('/').at(-2))
assert.match(outer,/^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
assert.equal(consumerRoot,join(outer,'transition.noindex'))
for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true)
for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','errors','failedRequests'])assert.deepEqual(app[key],[])
assert.equal(app.securityAgentAppeared,false)
assert.equal(app.sourceRevision,head)
assert.equal(app.root,consumerRoot)
assert.equal(app.packageProof.sha256,scope.packageProof.sha256)
assert.equal(app.packageProof.asarSha256,scope.expected.asarSha256)
assert.equal(app.packageProof.nativeSha256,scope.expected.nativeSha256)
assert.equal(app.packageProof.bundle.sha256,scope.expected.bundleSha256)
const installation=app.privateInstallation,installedApp=join(consumerRoot,'Applications','TockTeam Desktop.app')
assert.deepEqual([installation.source,installation.destination,installation.systemInstallation,installation.singleInstall,installation.sameArtifactReinstall],[scope.expected.appPath,installedApp,false,true,false])
assert.deepEqual(installation.transactions,[{phase:'initial',destination:installedApp,asarSha256:scope.expected.asarSha256}])
for(const key of ['temporaryInstallRemoved','backupsRemoved','sourcePreserved'])assert.equal(installation.removal[key],true)
assert.ok(installation.removal.profilePreserved.entries>0)
assert.match(installation.removal.profilePreserved.sha256,/^[a-f0-9]{64}$/u)
assert.deepEqual(readdirSync(join(consumerRoot,'Applications')),[])
assert.deepEqual(readdirSync(join(consumerRoot,'Backups')),[])
assert.equal(app.packageProof.asar,join(installedApp,'Contents/Resources/app.asar'))
assert.equal(app.packageProof.sourceAsar,signed.inspection.appPath)
assert.equal(app.packageProof.nativePath,join(installedApp,'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node'))
const executable=join(installedApp,'Contents/MacOS/TockTeam Desktop')
assert.equal(app.sessions.length,scope.limits.starts)
for(const [index,session] of app.sessions.entries()){
  assert.equal(session.index,index+1)
  assert.equal(session.args[0],'--use-mock-keychain')
  assert.ok(session.placement.armedBeforeWindows&&session.placement.windows.length>0)
  assert.ok(session.placement.windows.every(win=>win.focusable===false&&win.primaryDisplayId===win.displayId))
  assert.equal(session.focus.focusedWindowCount,0)
  assert.equal(session.afterBundledInstalled.focusedWindowCount,0)
  assert.ok(session.args.includes('--no-proxy-server'))
  assert.deepEqual(session.args.filter(arg=>arg.startsWith('--tockteam-launcher-')),['--tockteam-launcher-installed-first-use-smoke','--tockteam-launcher-packaged-smoke'])
  assert.ok(session.args.includes('--user-data-dir='+join(consumerRoot,'user-data')))
  assert.ok(!session.args.includes('--toggle'))
  assert.equal(session.nativeLoad.performed,false)
  assert.deepEqual(session.normalExit,{code:0,signal:null})
  assert.equal(app.processTree.filter(row=>row.pid===session.rootPid&&row.command.startsWith(executable+' ')).length,1)
}
const {identities,sessions}=app.bundledInstalled
assert.deepEqual(identities,scope.expected.identities)
assert.equal(sessions.length,scope.limits.starts)
const [first,second]=sessions
for(const flag of ['translateLanguageSetAdded','kaomojiSearchAndCopyDenial','canIUseBrowserDenial'])assert.equal(first[flag],true)
assert.equal(first.bundled.verified,true)
assert.deepEqual(first.bundled.cold.identities,identities)
for(const command of [first.bundled.translate,first.bundled.kaomoji]){
  for(const flag of ['directEntry','warmReopen'])assert.equal(command[flag],true)
  assert.equal(command.externalEffectsInvoked,false)
}
assert.deepEqual(first.bundled.disablement,{extensionId:'kaomoji-search',installed:true,enabled:false,setupVisible:true})
assert.equal(first.canIUse.detailRows,14)
assert.equal(first.canIUse.childSha256,identities['can-i-use'].childSha256)
assert.equal(first.canIUse.artifactSha256,identities['can-i-use'].artifactSha256)
for(const flag of ['verified','preferencesPersisted','backPreservedQuery','legacyPreferencesUnchanged','warmReopen'])assert.equal(first.canIUse[flag],true)
assert.equal(first.canIUse.externalEffectsInvoked,false)
assert.equal(second.translateLanguageSetPersisted,true)
for(const flag of ['verified','persisted','enabledCommandsDirect','disabledCommandSetup','managementAccessible'])assert.equal(second.restart[flag],true)
assert.deepEqual(second.restart.trust.identities,identities)
assert.equal(second.restart.trust.states['kaomoji-search'].enabled,false)
const expectedStages=[
  [['google-translate','cold'],['google-translate','warm'],['kaomoji-search','cold'],['kaomoji-search','warm'],['can-i-use','details'],['can-i-use','warm']],
  [['google-translate','restart'],['can-i-use','restart']],
]
const id=row=>row.pid+':'+row.birth
const children=sessions.flatMap(result=>result.observed)
assert.equal(children.length,scope.limits.extensionChildren)
assert.equal(new Set(children.map(id)).size,children.length)
assert.deepEqual(sessions.map(result=>result.observed.map(row=>[row.id,row.stage])),expectedStages)
const node=join(installedApp,'Contents/Resources/node-runtime/bin/node')
const workspacePrefix=join(consumerRoot,'user-data','tmp','tockteam-trusted-raycast-')
const appOnly=[]
for(const [index,result] of sessions.entries()){
  for(const child of result.observed){
    assert.ok(child.workspace.startsWith(workspacePrefix))
    assert.match(child.workspace.slice(workspacePrefix.length),/^[A-Za-z0-9]+$/u)
    assert.equal(child.command,node+' --import '+join(child.workspace,'resolution.mjs')+' '+join(child.workspace,'child.mjs'))
    assert.equal(child.group,child.pid)
    assert.equal(child.parent,app.sessions[index].rootPid)
    const inApp=app.processTree.find(row=>id(row)===id(child))
    assert.ok(inApp&&inApp.group===child.group&&inApp.parent===child.parent)
    assert.ok(inApp.command===child.command||inApp.command==='(node)')
    const observed=sup.observedProcesses.find(row=>id(row)===id(child))
    if(observed)assert.ok(observed.group===child.group&&observed.parent===child.parent&&observed.command===child.command)
    else appOnly.push({id:child.id,stage:child.stage,pid:child.pid,birth:child.birth})

  }
}
assert.deepEqual(appOnly.map(row=>[row.id,row.stage]),[['can-i-use','warm'],['can-i-use','restart']])
const identitiesObserved=new Set([...app.processTree,...sup.observedProcesses].map(id))
const census=execFileSync('/bin/ps',['-axo','pid=,lstart='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024})
const live=census.split('\n').flatMap(line=>{
  const row=line.trim().match(/^(\d+)\s+(.+)$/u)
  return row?[row[1]+':'+row[2]]:[]
})
assert.ok(live.every(identity=>!identitiesObserved.has(identity)),'An owned process identity is still live')
const output=join(consumerRoot,'unpublished')
assert.deepEqual(readdirSync(output).sort(),[...scope.expected.captureFiles].sort())
assert.deepEqual(app.captures.map(row=>row.file),scope.expected.captureFiles)
const text=[
  ['Text to Translate','Auto-Detect -> French'],
  ['Upside Down Lenny','Clipboard Copy is disabled in the bounded visual proof'],
  ['Node.textContent','Showing 14 of 14 browsers.'],
]
const captures=app.captures.map((row,index)=>{
  const p=pin(join(output,row.file),8*1024*1024), b=bytes(p,8*1024*1024)
  assert.equal(p.sha256,row.sha256);assert.equal(p.bytes,row.bytes)
  assert.ok(b.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex')))
  assert.deepEqual([b.readUInt32BE(16),b.readUInt32BE(20)],scope.expected.pixels)
  assert.deepEqual(row.state.geometry,scope.expected.geometry)
  assert.deepEqual(row.pixels,scope.expected.pixels)
  assert.equal(row.state.colorScheme,scope.expected.colorScheme)
  assert.deepEqual([row.state.skin,row.state.bodySkin,row.state.node],[null,null,'undefined'])
  assert.equal(row.state.route,pathToFileURL(join(installedApp,'Contents/Resources/app.asar/dist/launcher.html')).pathname)
  assert.ok(text[index].every(value=>row.state.text.includes(value)))
  return {file:row.file,...p}
})
const protectedPin=pin(join(consumerRoot,'protected-files.json'),8*1024*1024)
assert.equal(protectedPin.sha256,'c8acc3c49ac6042af5103b472f036b75704e1a37541df1a3a655ee1cf526db41')
const verified=save('launcher-current-bundled-installed-verification-01.json',{
  head,signedProduct:scope.signedProduct,scope:scopePin,closure:closurePin,terminal,consumer,captures,protectedPin,
  roots:{consumer:directoryPin(outer,true),supervisor:directoryPin(root,true)},transition:directoryPin(consumerRoot,true),appAndSupervisorStopped:true,
  strictWorkerPassed:true,childWitnessCount:children.length,retainedPackage:true,wholeGoalComplete:false,
  postflight:pin(process.argv[1]),
  originalWrapperCheck:'Exited 1 after strict worker and supervisor success because it required an independent sample for every short-lived child.',
  childCensus:{app:children.length,supervisor:children.length-appOnly.length,appOnly,totalUniqueActorIdentities:identitiesObserved.size},
  allObservedIdentitiesAbsent:true,
})
console.log(JSON.stringify({phase:'current-bundled-installed-reconciled',verified,terminal,consumer,root,consumerRoot,captures,protectedPin}))
