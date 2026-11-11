import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {closeSync,constants,fstatSync,lstatSync,mkdirSync,mkdtempSync,openSync,readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {existsSync,realpathSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {checkedFile,directoryPin} from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs'
const repo='/Users/taowang/projects/tockteam',work='/Users/taowang/Documents/Codex/2026-10-31/read/work',head=process.argv[2]
assert.match(head??'',/^[a-f0-9]{40}$/u)
const stage=dirname(process.argv[1])
assert.equal(stage,'/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-reviewed-f25-color.noindex-7kyYf8')
const stageIdentity=directoryPin(stage,true)
assert.deepEqual([stageIdentity.dev,stageIdentity.ino,stageIdentity.uid,stageIdentity.mode],[16777234,581132564,501,16832])
const expectedHead='add30a15fa6973fcf3d9ccc140a3e88aed784ca4'
assert.equal(head,expectedHead)
const product='f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const reviewBaseline='904929759609377432666748e46055acdf673fc1'
const before=join(repo,'.beads/reports/launcher-reviewed-installed-commands/evidence')
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0')
const hash=b=>createHash('sha256').update(b).digest('hex')
const identity=st=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(st[key])]))
const pin=(path,limit=65536,expectedSha)=>{const value={path,...checkedFile(path,limit,false)};if(expectedSha!==undefined)assert.equal(value.sha256,expectedSha,path);return value}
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
const read=(p,limit)=>JSON.parse(bytes(p,limit))
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,timeout:15000,maxBuffer:4*1024*1024})
function checkGit(){
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
}
checkGit()
const historicalColorDir=join(work,'launcher-reviewed-matrix-5ef65a4c.noindex-3amNoa','color-menu')
const historicalLaunch=pin(join(historicalColorDir,'launch.mjs'))
assert.equal(historicalLaunch.sha256,'c4c887c5ab31b16ddda6d57ab389035ebb9622c11815df854df4fa13cf5ecca2')
const historicalScope=pin(join(historicalColorDir,'launcher-current-reviewed-color-menu-scope-01.json'))
assert.equal(historicalScope.sha256,'84cb32dc203089457cd62751ca8fb18be5b1089ada8677f89561a68a57ce94e4')
const oldColor=read(historicalScope)
assert.deepEqual([oldColor.sourceRevision,oldColor.signedProduct,oldColor.role],['fc9a6af67e9510656537b2b37396ed3c0ebfb2d1','5ef65a4c','current-reviewed-color-menu'])
assert.ok(oldColor.authority.reviewedColorMenuOnly&&oldColor.authority.ownInactiveElectronOnly&&oldColor.authority.preEntryPlacementRequired&&oldColor.authority.ownCDPOnly)
assert.match(oldColor.authority.source,/October 29 Run With Test Data/u)
assert.deepEqual([oldColor.authority.accounts,oldColor.authority.clipboard,oldColor.authority.KeychainInteraction,oldColor.authority.globalInput,oldColor.authority.systemInstallation],[false,false,false,false,false])
const historicalClosure=pin(join(historicalColorDir,'launcher-current-reviewed-color-menu-closure-01.json'))
assert.equal(historicalClosure.sha256,'36aa98b168aa83d5a63a999056fbfd285d552ec0cc663a229dbd7fc7979adeea')
assert.equal(oldColor.closure.sha256,historicalClosure.sha256)
const historicalClosureValue=read(historicalClosure)
assert.equal(historicalClosureValue.head,oldColor.sourceRevision)
assert.equal(historicalClosureValue.paths.length,178)
for(const flag of ['--main-display-authorized','--disposable-installed','--single-install','--reviewed-installed-color-menu-only','--reviewed-runtime-approved'])
  assert.ok(oldColor.appArgs.includes(flag),flag)
const historicalReceipt=pin(join(historicalColorDir,'accepted/app.json'))
assert.equal(historicalReceipt.sha256,'80b29d06d2ed84e4700aa1cb24d594d2dea756cd6e1b01e1d1bcab297494b135')
const oldReceipt=read(historicalReceipt)
assert.equal(oldReceipt.checksPassed,true);assert.equal(oldReceipt.cleanupPassed,true);assert.equal(oldReceipt.securityAgentAppeared,false)
assert.deepEqual(oldReceipt.captures,[])
const historicalVerification=pin(join(historicalColorDir,'accepted/verification.json'))
assert.equal(historicalVerification.sha256,'fa72afe063850d67a21588f4e4364cfb2a2d49ade1f0b64d231297e583e8540b')
const oldVerification=read(historicalVerification)
assert.equal(oldVerification.strictWorkerPassed,true);assert.equal(oldVerification.wholeGoalComplete,false)
assert.equal(oldVerification.childWitnessCount,1);assert.equal(oldVerification.allObservedIdentitiesAbsent,true)
const historicalRetirement=pin(join(historicalColorDir,'accepted/retirement.json'))
assert.equal(historicalRetirement.sha256,'5e5254099bc5e77711c788541ff00efbadb28a9a88308082ee39013dd64b0603')
const oldRetirement=read(historicalRetirement)
assert.ok(Array.isArray(oldRetirement.processIdentitiesAbsent)&&oldRetirement.processIdentitiesAbsent.length>0)
assert.equal(oldRetirement.rootsRemoved.length,2)
assert.equal(oldRetirement.wholeGoalComplete,false)
const archivedClosure=pin(join(work,'launcher-reviewed-installed-guards-closure-03.json'))
assert.equal(archivedClosure.sha256,'5c345c654e1375d38165d4c92e1fe272f4b764bfefadab7ec602cf3d5ab38786')
const archivedScope=pin(join(work,'launcher-current-bundled-installed-scope-01.json'))
assert.equal(archivedScope.sha256,'ed96073d74208be18d98656c208b92b4c44e531c4894cbf760dd46416ad67f23')
const old=read(archivedScope), prev=read(archivedClosure), recent=read(old.closure)
assert.equal(prev.paths.length,168)
assert.equal(recent.paths.length,170)
assert.equal(old.playwright.physicalInput,oldColor.playwright.physicalInput)
assert.deepEqual(oldColor.expected.selected,{mode:'color-menu',key:'color-picker/menu-bar',folder:'color-picker',rowCount:2,childCount:1,
  historicalScopeSha256:'88e273e23d7cd9e6e575121024783e33a0e03d1ea24e06c8243d44bf48e42240',
  historicalClosureSha256:'476087eb83058ebd44b36a3ef0789ccce7811096c3e82767567967c33515bbae',
  historicalReceiptSha256:'657adbe39a42ac64c9f8299ed74d8a3c467d5476c403a0d8aceee4c597a3fb0b'})
const historicalColorScene=oldReceipt.reviewedInstalledColorMenu
assert.ok(historicalColorScene)
assert.equal(historicalColorScene.rows.length,2);assert.equal(historicalColorScene.runs.length,1)
assert.equal(historicalColorScene.childWitnesses.length,1)
assert.equal(historicalColorScene.inputs.savedColor,'#3B82F6')
assert.equal(historicalColorScene.runs[0].evidence.kind,'saved-color-copy-refused')
assert.equal(historicalColorScene.runs[0].evidence.action.revision,0)
assert.equal(historicalColorScene.runs[0].evidence.copy.request.fixtureMatches,true)
assert.equal(historicalColorScene.runs[0].evidence.copy.response.message,'Copy is unavailable for this owner')
assert.equal(historicalColorScene.runs[0].evidence.outcome.succeeded,false)
assert.equal(historicalColorScene.runs[0].evidence.outcome.message,'Error: Copy is unavailable for this owner')
assert.equal(historicalColorScene.colorMenu.filter(entry=>entry.type==='action').length,1)
assert.equal(historicalColorScene.colorMenu.at(-1).type,'close')
assert.deepEqual(oldReceipt.captures,[])
const colorTraceReview=pin(join(historicalColorDir,'color-trace-review.json'))
assert.equal(colorTraceReview.sha256,'c28a17ad71266c88ee2a5cd8a86ab2c7929970dbedc0baef353d9cc7ce18d4d3')
const inputAudit=pin(join(work,'launcher-current-reviewed-inputs-01.json'))
assert.equal(inputAudit.sha256,'2b7d16f7378e7815ccc3881685d8f88e560c4c89da8f059629aaffbad3c275a5')
const audit=read(inputAudit)
assert.equal(audit.sourceRevision,reviewBaseline)
assert.equal(audit.reviewedInputs.approvedOutputs.length,9)
assert.equal(audit.reviewedInputs.outputFiles,142)
assert.equal(audit.extensionExecuted,false)
assert.equal(existsSync('/Applications/Visual Studio Code.app/Contents/Resources/app/product.json'),false)
const packageProof=pin(join(repo,'.cache/raycast-private-mac-package.noindex-dDaNco/result.json'))
assert.equal(packageProof.sha256,'37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535')
assert.match(process.argv[3]??'',/^[a-f0-9]{64}$/u)
assert.equal(process.argv[3],packageProof.sha256)
const signed=read(packageProof)
assert.deepEqual([signed.signatureVerified,signed.adHoc,signed.homePreserved,signed.installed,signed.launched,signed.sourceRevision],[true,true,true,false,false,product])
const staticProof=pin(signed.sourceStaticInspection.path,256*1024*1024,signed.sourceStaticInspection.sha256)
const staticReceipt=read(staticProof,256*1024*1024)
assert.equal(staticReceipt.sourceRevision,product)
assert.equal(staticReceipt.appLaunched,false)
assert.equal(staticReceipt.installed,false)
assert.equal(staticReceipt.homePreserved,true)
assert.equal(staticReceipt.unchangedArchiveFiles,3895)
assert.deepEqual(staticReceipt.archiveDelta.map(({path,sha256})=>[path,sha256]),[['dist/main.js',signed.inspection.main.sha256]])
assert.equal(staticReceipt.bundle.sha256,signed.bundle.sha256)
const installedController=pin(join(work,'launcher-current-icon-editor-replay.noindex-GHPg97/owned-supervisor.mjs'))
assert.equal(installedController.sha256,'efaea5d5943423c237a71d51a8dcf3e0327350a1df4f218192439ff5c797be9e')
const installedWorker=pin(join(stage,'worker.mjs'))
const custodyHelper=pin(join(work,'saved-menu-snapshot-custody-prepare.mjs'))
const bindingDraft=pin(join(work,'launcher-current-root-source.noindex-z6defF/f25-matrix-binding-draft.json'))
const rootBinding=pin(join(work,'launcher-current-root-source.noindex-z6defF/f25-matrix-binding-root-verification.json'))
const admissionPin=pin(join(work,'launcher-current-root-source.noindex-z6defF/f25-current-package-admission.json'))
assert.equal(bindingDraft.sha256,'aa7c3b47abd66d1b90974e8a9cf05d1fad88d8b573b38b34b4fe630171ff60da')
assert.equal(rootBinding.sha256,'c0184f6ece5d1ba3f45f0e37426d86f938a5c3934214f0b708240b4375d249bf')
assert.equal(admissionPin.sha256,'d79fc595ce800b4b383bdc27a28347c5cc6ce364d6b69bb1261a345ab12953c8')
const binding=read(bindingDraft),bindingVerification=read(rootBinding),admission=read(admissionPin)
assert.equal(binding.status,'static_only')
assert.equal(binding.product.sourceRevision,product)
assert.deepEqual([binding.product.packageProof.path,binding.product.packageProof.sha256],[packageProof.path,packageProof.sha256])
assert.equal(bindingVerification.draftSha256,bindingDraft.sha256)
assert.equal(bindingVerification.actualArchiveSha256,signed.inspection.archive.sha256)
assert.equal(bindingVerification.compiledSha256,signed.inspection.main.sha256)
for(const key of ['matchesPinnedSealedMainHash','allExactByteSectionsVerified','allZeroBasedHookLinesVerified','unpackedChildResolutionHashesVerified','currentSourceBlobsMatchF25','packagingLaunchInstallFlagsArePackagingOnly','staticOnly'])assert.equal(bindingVerification[key],true,key)
assert.equal(bindingVerification.appLaunched,false)
assert.equal(bindingVerification.rootReviewFindings,0)
assert.deepEqual([admission.packageProofSha256,admission.asarSha256,admission.mainSha256],[packageProof.sha256,signed.inspection.archive.sha256,signed.inspection.main.sha256])
assert.deepEqual([admission.normalAndNotionResolversAccepted,admission.bundledActualIdentityReadAccepted,admission.staticOnly],[true,true,true])
assert.deepEqual([admission.appLaunched,admission.extensionExecuted,admission.nativeEffects,admission.packageModified],[false,false,false,false])
const verifiedPaths = [
  'scripts/raycast-packaged-desktop-proof.mjs',
  'scripts/raycast-reviewed-installed-notion-default.mjs',
  'scripts/raycast-reviewed-installed-guards.mjs',
  'scripts/raycast-reviewed-installed-color-menu.mjs',
  'scripts/raycast-reviewed-installed-proof-scene.mjs',
  'tests/raycast-packaged-desktop-proof.test.ts',
]
const sourceChanges=git(['diff','--name-only',product+'..'+head,'--','src','plugins','assets','vendor','package.json','pnpm-lock.yaml']).toString().trim()
assert.equal(sourceChanges,'')
assert.equal(signed.privateApp,join(repo,'.cache/raycast-private-mac-package.noindex-dDaNco/output/mac-arm64/TockTeam Desktop.app'))
assert.equal(signed.executable,join(signed.privateApp,'Contents/MacOS/TockTeam Desktop'))
const expected={
  appPath:signed.privateApp,appExecutable:signed.executable,bundleSha256:signed.bundle.sha256,
  asarSha256:signed.inspection.archive.sha256,nativeSha256:signed.inspection.native.sha256,
  geometry:old.expected.geometry,pixels:old.expected.pixels,colorScheme:old.expected.colorScheme,
  outputs:audit.reviewedInputs.approvedOutputs,
  selected:{...oldColor.expected.selected},
  savedColor:'#3B82F6',captureFiles:[],
}
const archive=pin(signed.inspection.appPath,128*1024*1024)
const native=pin(join(signed.privateApp,'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node'),8*1024*1024)
const executablePin=pin(signed.executable,8*1024*1024)
assert.equal(archive.sha256,expected.asarSha256)
assert.equal(native.sha256,expected.nativeSha256)
function tracked(path){
  assert.ok(path.startsWith(repo+'/'))
  const p=pin(path,2*1024*1024)
  assert.equal(p.sha256,hash(git(['show',head+':'+path.slice(repo.length+1)])))
  return p
}
const closureNames=[...new Set([...prev.paths,...recent.paths,...historicalClosureValue.paths].map(p=>p.path))].sort()
assert.equal(closureNames.length,178)
for(const path of verifiedPaths)if(!closureNames.includes(join(repo,path)))closureNames.push(join(repo,path))
const reviewedDependencyPins=prev.paths.filter(p=>p.path.startsWith(join(repo,'node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild')+'/'))
const dependencyContinuity=reviewedDependencyPins.map(reviewed=>{
  const current=pin(reviewed.path,Math.max(reviewed.bytes,65536),reviewed.sha256)
  assert.equal(current.bytes,reviewed.bytes)
  for(const key of ['dev','uid','mode','size','mtimeNs'])assert.equal(current.identity[key],reviewed.identity[key],reviewed.path+':'+key)
  return {reviewed:bare(reviewed),current}
})
const dependencyPins=dependencyContinuity.map(row=>row.current)
assert.deepEqual(dependencyPins.map(p=>p.path.slice(repo.length+1)).sort(),[
  'node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild/lib/main.js',
  'node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild/package.json',
])
const closure=closureNames.sort().map(path=>{
  const installed=dependencyPins.find(p=>p.path===path)
  if(!installed)return tracked(path)
  verify(installed)
  return bare(installed)
})
const scene=closure.find(p=>p.path===join(repo,'scripts/raycast-reviewed-installed-proof-scene.mjs'))
const bundledScene=closure.find(p=>p.path===join(repo,'scripts/raycast-bundled-installed-proof-scene.mjs'))
const proofModule=closure.find(p=>p.path===old.proofModule.path)
assert.ok(scene&&bundledScene&&proofModule&&proofModule.sha256!==old.proofModule.sha256)
const guardModule=closure.find(p=>p.path===join(repo,'scripts/raycast-reviewed-installed-guards.mjs'))
const colorMenuModule=closure.find(p=>p.path===join(repo,'scripts/raycast-reviewed-installed-color-menu.mjs'))
assert.ok(guardModule&&colorMenuModule)
const inputNames=[audit.reviewedInputs.receipt,...Object.keys(audit.reviewedInputs.controls)]
const lifecycleModule=tracked(join(repo,'scripts/tocktutor-installed-proof.mjs'))
const cleanupModule=tracked(join(repo,'scripts/process-cleanup.mjs'))
const processHelper=tracked(join(repo,'scripts/trusted-raycast-process.mjs'))
const codePins=[
  historicalLaunch,historicalScope,historicalClosure,historicalReceipt,historicalVerification,historicalRetirement,colorTraceReview,
  archivedScope,archivedClosure,old.closure,inputAudit,installedController,installedWorker,lifecycleModule,cleanupModule,processHelper,
  archive,native,executablePin,packageProof,staticProof,bindingDraft,rootBinding,admissionPin,custodyHelper,pin(process.argv[1]),scene,bundledScene,proofModule,...dependencyPins,
  ...inputNames.map(leaf=>{
    const p=pin(join(repo,leaf),8*1024*1024)
    const expectedSha=leaf===audit.reviewedInputs.receipt?audit.reviewedInputs.receiptSha256:audit.reviewedInputs.controls[leaf]
    assert.equal(p.sha256,expectedSha)
    return p
  }),
  ...old.codePins.filter(p=>p.path.startsWith('/Users/taowang/Library/pnpm/')||p.path===old.node||p.path===join(work,'saved-menu-snapshot-resources.mjs')||p.path===join(work,'saved-menu-snapshot-system-sampler.mjs')),
]
const {reviewedInstalledPackage,assertReviewedInstalledPackage}=await import(pathToFileURL(scene.path).href)
const accepted=reviewedInstalledPackage(packageProof.sha256)
assertReviewedInstalledPackage(signed,expected.asarSha256,accepted)
assert.deepEqual([accepted.proofSha256,accepted.asarSha256,accepted.bundleSha256,accepted.mainSha256],
  [packageProof.sha256,expected.asarSha256,expected.bundleSha256,signed.inspection.main.sha256])
assert.deepEqual(accepted.color,{beforeLine:108940,nativeLine:108943})
assert.deepEqual(accepted.notion,{beforeLine:25408,startLine:33807})
const {readBundledInstalledInputs}=await import(pathToFileURL(bundledScene.path).href)
const bundledIdentities=readBundledInstalledInputs(signed.privateApp,expected.asarSha256)
assert.deepEqual(Object.entries(bundledIdentities).map(([id,row])=>[id,row.childSha256,row.resolutionSha256]).sort(),
  admission.children.map(row=>[row.id,row.childSha256,row.resolutionSha256]).sort())
assert.deepEqual(Object.values(bundledIdentities).map(row=>row.resolutionSha256),[binding.bundledChildren.resolutionHash,binding.bundledChildren.resolutionHash,binding.bundledChildren.resolutionHash])
const {readFiles,digestFiles}=await import(pathToFileURL(join(repo,'src/user-raycast-bundle-files.ts')).href)
function checkApprovedOutputs(){
  const admission=read(codePins.find(p=>p.path===join(repo,audit.reviewedInputs.receipt)),8*1024*1024).admissionReceipt
  const results=admission.results.filter(row=>row.success)
  assert.deepEqual(results.map(row=>[row.folder,row.digest]),expected.outputs.map(row=>[row.folder,row.digest]))
  for(const result of results){
    const path=join(repo,'.cache/raycast-admitted-builds.noindex-Gv1DVy',result.folder)
    assert.equal(result.built,path)
    assert.equal(realpathSync(path),path)
    const files=readFiles(path)
    assert.equal(digestFiles(files),result.digest)
    assert.equal(files.size,result.files.length)
    for(const entry of result.files){
      const b=files.get(entry.path)
      assert.ok(b&&b.length===entry.bytes&&hash(b)===entry.sha256&&files.isExecutable(entry.path)===entry.executable,entry.path)
    }
  }
}
assert.equal(old.playwright.physicalInput,old.appArgs.find(arg=>arg.startsWith('--playwright-module=')).slice('--playwright-module='.length))
const boundary=codePins.find(p=>p.path.endsWith('/saved-menu-snapshot-resources.mjs'))
const sampler=codePins.find(p=>p.path.endsWith('/saved-menu-snapshot-system-sampler.mjs'))
verify(boundary);verify(sampler)
const {createSnapshotResourceBoundary}=await import(pathToFileURL(boundary.path).href)
const {readSnapshotSystemResources}=await import(pathToFileURL(sampler.path).href)
const resources=createSnapshotResourceBoundary({readResources(){
  const r=readSnapshotSystemResources(join(repo,'.cache'));assert.deepEqual(r.failures,[]);return r.values
}})
const resource=resources.check('before-current-reviewed-color-menu')
const names=execFileSync('/bin/ps',['-axo','comm='],{encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024}).split('\n').map(row=>row.trim())
assert.ok(!names.some(row=>row.split('/').at(-1)==='SecurityAgent'))
assert.ok(!names.some(row=>row.startsWith(signed.privateApp+'/')||row.includes('/raycast-packaged-desktop.noindex-')))
const processCommands=execFileSync('/bin/ps',['-axo','command='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024}).split('\n')
assert.ok(!processCommands.some(row=>row.includes('/.cache/raycast-installed-proof.noindex-')||row.includes('/.cache/raycast-current-reviewed-color-supervision.noindex-')||row.includes('/.cache/raycast-current-bundled-installed-supervision.noindex-')))
const checkInputs=()=>{checkGit();for(const row of [...codePins,...closure])verify(row);checkApprovedOutputs()}
if(process.argv[4]==='--check-only'){
  checkInputs()
  console.log(JSON.stringify({preflight:true,head,exactPackage:packageProof.sha256,searchRows:expected.outputs.flatMap(p=>p.commands).length,selected:expected.selected,closure:closure.length,playwright:old.playwright.physicalInput,appStarted:false}))
}else{
assert.equal(process.argv.length,4)
function save(name,record){
  const path=join(stage,name), body=Buffer.from(JSON.stringify(record)+'\n')
  assert.ok(body.length<=65536)
  writeFileSync(path,body,{flag:'wx',mode:0o600})
  return pin(path)
}
const parent=join(repo,'.cache'),root=mkdtempSync(join(parent,'raycast-current-reviewed-color-supervision.noindex-')),temporary=join(root,'tmp')
mkdirSync(temporary,{mode:0o700})
const closurePin=save('launcher-current-reviewed-color-closure-01.json',{head,paths:closure,product})
codePins.push(closurePin)
const scope={schema:'raycast-packaged-storage-launch/v1',sourceRevision:head,signedProduct:product,role:'current-reviewed-f25-color',stage,stageIdentity,
  approvedInputAudit:inputAudit,dependencyContinuity,packageBinding:{draft:bindingDraft,rootVerification:rootBinding,admission:admissionPin},staticProof,
  root,rootIdentity:identity(lstatSync(root,{bigint:true})),parent,parentIdentity:identity(lstatSync(parent,{bigint:true})),cacheIdentity:directoryPin(parent),
  consumerRootKind:'disposable-private-install',node:old.node,controller:installedController,worker:installedWorker,proofModule,scene,bundledScene,
  lifecycleModule,cleanupModule:processHelper,codePins,limits:{...old.limits,starts:1,extensionChildren:expected.selected.childCount},
  authority:{...oldColor.authority,privateInstallTransitions:false,firstPartySyntheticStorageFixturesOnly:false,extensionExecution:true,exactApprovedDigestsOnly:true,externalNetwork:false,arbitraryThirdPartyExecution:false},
  packageProof,expected,playwright:old.playwright,closure:closurePin,resource,
  appArgs:['--main-display-authorized','--package-proof='+packageProof.path,'--package-proof-sha256='+packageProof.sha256,
   '--playwright-module='+old.playwright.physicalInput,'--disposable-installed','--single-install','--reviewed-installed-color-menu-only','--reviewed-runtime-approved'],
  environment:{...process.env,TMPDIR:temporary}}
const scopePin=save('launcher-current-reviewed-color-scope-01.json',scope)
const {runStorageAppProof}=await import(pathToFileURL(scope.controller.path).href)
verify(scope.controller);checkInputs()
console.log(JSON.stringify({phase:'current-reviewed-color-starting',root,scopePin,resource}))
const previousTmp=process.env.TMPDIR
let terminal
try{process.env.TMPDIR=temporary;terminal=await runStorageAppProof(scopePin)}
finally{
  if(previousTmp===undefined)delete process.env.TMPDIR
  else process.env.TMPDIR=previousTmp
  checkInputs()
}
const sup=read(terminal), consumerRoot=sup.consumerRoot, result=join(consumerRoot,'result.json')
assert.ok(sup.verificationProcessComplete&&sup.stopped&&sup.lastPhase.checksPassed&&sup.lastPhase.cleanupPassed)
assert.deepEqual(sup.closeResult,{code:0,signal:null})
assert.equal(sup.disposableInstallationRequested,true)
assert.equal(sup.systemInstallation,false)
assert.equal(sup.lastPhase.result,result)
const consumer=pin(result,256*1024), app=read(consumer)
assert.equal(Object.hasOwn(app,'isolatedProfileRoot'),false)
const profileRoot=app.isolatedProfileRoot??consumerRoot
assert.equal(profileRoot,consumerRoot)
const outer=join(repo,'.cache',consumerRoot.split('/').at(-2))
assert.match(outer,/^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
assert.equal(consumerRoot,join(outer,'transition.noindex'))
for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true)
for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','unownedGroupMatches','errors','failedRequests'])assert.deepEqual(app[key],[])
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
assert.equal(app.sessions.length,1)
const [session]=app.sessions
assert.equal(session.index,1)
assert.equal(session.args[0],'--use-mock-keychain')
assert.ok(session.placement.armedBeforeWindows&&session.placement.windows.length>0)
assert.ok(session.placement.windows.every(win=>win.focusable===false&&win.primaryDisplayId===win.displayId))
assert.equal(session.focus.focusedWindowCount,0)
assert.equal(session.afterReviewedInstalled.focusedWindowCount,0)
assert.ok(session.args.includes('--no-proxy-server'))
assert.deepEqual(session.args.filter(arg=>arg.startsWith('--tockteam-launcher-')),['--tockteam-launcher-installed-first-use-smoke','--tockteam-launcher-packaged-smoke'])
assert.ok(session.args.includes('--user-data-dir='+join(profileRoot,'user-data')))
assert.ok(!session.args.includes('--toggle'))
assert.equal(session.nativeLoad.performed,false)
assert.deepEqual(session.normalExit,{code:0,signal:null})
const rootRows=app.processTree.filter(row=>row.pid===session.rootPid)
assert.equal(rootRows.length,1)
const [appRoot]=rootRows
const supervisorRoots=sup.observedProcesses.filter(row=>row.pid===appRoot.pid&&row.birth===appRoot.birth)
assert.equal(supervisorRoots.length,1)
const [supervisedRoot]=supervisorRoots
assert.deepEqual([appRoot.parent,appRoot.group],[sup.workerPid,session.rootPid])
assert.deepEqual([supervisedRoot.parent,supervisedRoot.group],[appRoot.parent,appRoot.group])
const rootCommands=[appRoot.command,supervisedRoot.command]
const fullLaunch=rootCommands.find(command=>command.startsWith(executable+' --use-mock-keychain '))
assert.ok(fullLaunch&&fullLaunch.includes(' --user-data-dir='+join(profileRoot,'user-data')))
assert.ok(rootCommands.every(command=>command===fullLaunch||command==='(TockTeam Desktop)'))

const reviewedColor=app.reviewedInstalledColorMenu
assert.ok(reviewedColor)
const {rows,runs,childWitnesses,colorMenu}=reviewedColor
assert.equal(rows.length,scope.expected.selected.rowCount)
const colorOutput=scope.expected.outputs.find(row=>row.folder===scope.expected.selected.folder)
assert.ok(colorOutput)
assert.deepEqual(rows.map(({folder,extensionId,digest,command,mode})=>[folder,extensionId,digest,command,mode]),
  colorOutput.commands.map(({command,mode})=>[colorOutput.folder,colorOutput.extensionId,colorOutput.digest,command,mode]))
assert.deepEqual(rows.map(({folder,id,extensionId,command,title,mode,digest})=>[folder,id,extensionId,command,title,mode,digest]),
  historicalColorScene.rows.map(({folder,id,extensionId,command,title,mode,digest})=>[folder,id,extensionId,command,title,mode,digest]))
assert.equal(runs.length,scope.expected.selected.childCount)
assert.equal(childWitnesses.length,scope.expected.selected.childCount)
assert.deepEqual(runs.map(run=>run.row.folder+'/'+run.row.command),[scope.expected.selected.key])
assert.deepEqual(runs.map(run=>run.row.folder+'/'+run.row.command),historicalColorScene.runs.map(run=>run.row.folder+'/'+run.row.command))
assert.deepEqual(app.captures,[])
assert.deepEqual(colorMenu.filter(entry=>entry.type!=='projection').map(entry=>entry.type),
  ['main-script','admitted','legacy-ports','create','tooltip','action','close'])
assert.deepEqual(colorMenu[0],{type:'main-script',sha256:signed.inspection.main.sha256,
  before:accepted.color.beforeLine,native:accepted.color.nativeLine})
assert.equal(colorMenu.filter(entry=>entry.type==='action').length,1)
assert.equal(colorMenu.at(-1).type,'close')
assert.ok(colorMenu.some(entry=>entry.type==='projection'&&entry.pickerEnabled===false
  &&entry.favorites.includes(scope.expected.savedColor)&&entry.recent.length===0))
assert.deepEqual(colorMenu.find(entry=>entry.type==='action'),{type:'action',color:scope.expected.savedColor})
const id=row=>row.pid+':'+row.birth
assert.equal(runs.length,scope.limits.extensionChildren)
const childWitnessByPid=new Map(childWitnesses.map(row=>[row.pid,row]))
assert.equal(childWitnessByPid.size,scope.expected.selected.childCount)
assert.deepEqual([...childWitnessByPid.keys()].sort(),runs.map(run=>run.pid).sort((a,b)=>a-b))
const node=join(installedApp,'Contents/Resources/node-runtime/bin/node')
const workspacePrefix=join(profileRoot,'user-data','tmp','tockteam-user-raycast-')
let supervisorChildCount=0
for(const run of runs){
  const {row,pid,frames,receipt,exit,controls,evidence}=run
  assert.deepEqual(receipt.row,row)
  assert.equal(receipt.pid,pid)
  assert.ok(Number.isSafeInteger(pid)&&pid>0)
  assert.ok(receipt.workspace.startsWith(workspacePrefix))
  assert.match(receipt.workspace.slice(workspacePrefix.length),/^[A-Za-z0-9]{6}$/u)
  assert.equal(row.folder+'/'+row.command,scope.expected.selected.key)
  assert.deepEqual(frames[0],{type:'birth',key:scope.expected.selected.key,pid,parent:session.rootPid,
    sessionId:frames[0].sessionId,workspace:receipt.workspace})
  assert.match(frames[0].sessionId,/^[0-9a-f-]{36}$/u)
  assert.equal(frames.filter(frame=>frame.type==='spawn').length,1)
  assert.equal(frames.filter(frame=>frame.type==='trace-error').length,0)
  assert.equal(frames.filter(frame=>frame.type==='close').length,1)
  assert.equal(frames.at(-1).type,'close');assert.deepEqual(exit,frames.at(-1))
  assert.deepEqual(controls,[])
  const {verifyReviewedGuardTrace}=await import(pathToFileURL(guardModule.path).href)
  assert.deepEqual(evidence,verifyReviewedGuardTrace(scope.expected.selected.key,frames))
  assert.equal(evidence.kind,'saved-color-copy-refused')
  assert.deepEqual([evidence.action.eventId,evidence.action.revision],[evidence.copy.request.eventId,0])
  assert.equal(evidence.copy.request.kind,'copy');assert.equal(evidence.copy.request.fixtureMatches,true)
  assert.deepEqual([evidence.copy.response.succeeded,evidence.copy.response.message],[false,'Copy is unavailable for this owner'])
  assert.deepEqual([evidence.outcome.succeeded,evidence.outcome.message],[false,'Error: Copy is unavailable for this owner'])
  const witness=childWitnessByPid.get(pid)
  assert.deepEqual([witness.parent,witness.group],[session.rootPid,pid])
  const expectedCommand=node+' --require '+join(profileRoot,'first-party-command',row.folder+'.cjs')+' '+join(receipt.workspace,'child.mjs')
  assert.equal(witness.command,expectedCommand)
  const identity=row=>row.pid+':'+row.birth
  const witnessIdentity=identity(witness)
  const inApp=app.processTree.find(actor=>identity(actor)===witnessIdentity)
  assert.ok(inApp&&inApp.group===witness.group&&inApp.parent===witness.parent)
  assert.ok(inApp.command===expectedCommand||inApp.command==='(node)')
  const independent=sup.observedProcesses.find(actor=>identity(actor)===witnessIdentity)
  assert.ok(independent&&independent.group===witness.group&&independent.parent===witness.parent)
  assert.ok(independent.command===expectedCommand||independent.command==='(node)')
  supervisorChildCount++
}
const observedIds=new Set([...app.processTree,...sup.observedProcesses].map(id))
const live=execFileSync('/bin/ps',['-axo','pid=,lstart='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024}).split('\n').flatMap(line=>{
  const row=line.trim().match(/^(\d+)\s+(.+)$/u)
  return row?[row[1]+':'+row[2]]:[]
})
assert.ok(live.every(identity=>!observedIds.has(identity)),'An owned process identity is still live')
const output=join(consumerRoot,'unpublished')
assert.deepEqual(readdirSync(output).sort(),[...scope.expected.captureFiles].sort())
assert.deepEqual(app.captures.map(row=>row.file),scope.expected.captureFiles)
assert.deepEqual(readdirSync(output),[])
const captures=[]
const protectedPin=pin(join(consumerRoot,'protected-files.json'),8*1024*1024)
const verified=save('launcher-current-reviewed-color-verification-01.json',{
  head,signedProduct:scope.signedProduct,scope:scopePin,closure:closurePin,terminal,consumer,captures,protectedPin,
  roots:{consumer:directoryPin(outer,true),supervisor:directoryPin(root,true)},transition:directoryPin(consumerRoot,true),profileRoot:consumerRoot,
  appAndSupervisorStopped:true,strictWorkerPassed:true,childWitnessCount:runs.length,retainedPackage:true,wholeGoalComplete:false,
  installedRootIdentityJoined:true,allObservedIdentitiesAbsent:true,childCensus:{app:runs.length,supervisor:supervisorChildCount,totalUniqueActorIdentities:observedIds.size},
})
console.log(JSON.stringify({phase:'current-reviewed-color-complete',verified,terminal,consumer,root,consumerRoot,captures,protectedPin}))
}
