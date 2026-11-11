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
const mode=process.argv[4]
assert.ok(mode==='color-menu'||mode==='notion-default')
assert.ok(process.argv[5]===undefined||process.argv[5]==='--check-only')
const checkOnly=process.argv[5]==='--check-only'
assert.equal(process.argv.length,checkOnly?6:5)
const cases={
  'color-menu':{key:'color-picker/menu-bar',folder:'color-picker',reportKey:'reviewedInstalledColorMenu',rowCount:2,childCount:1,
    closureName:'launcher-reviewed-installed-color-menu-closure-02.json',
    scopeSha256:'88e273e23d7cd9e6e575121024783e33a0e03d1ea24e06c8243d44bf48e42240',
    closureSha256:'476087eb83058ebd44b36a3ef0789ccce7811096c3e82767567967c33515bbae',
    receiptSha256:'657adbe39a42ac64c9f8299ed74d8a3c467d5476c403a0d8aceee4c597a3fb0b',
    verificationSha256:'7a551f4414ada43162a2eb596c4e6a9e4c7b8ddece0c1d51223f2a6771504c9c',
    retirementSha256:'9735b030060d42b316db061761b9f4da4a2de6be88d4b5c3f02fd6894bf7070a'},
  'notion-default':{key:'notion/search-page',folder:'notion',reportKey:'reviewedInstalledNotionDefault',rowCount:1,childCount:2,
    closureName:'launcher-reviewed-installed-notion-default-closure-01.json',
    scopeSha256:'eeda70cda104376ffd77e0cfe385889f027fb68a76d3820b7376d089ed0c4a11',
    closureSha256:'86c3825f2f9b0013d7450ee78f1ec68720b3ab1b1388303ccaaa6659d054066a',
    receiptSha256:'9614b373e976e32addbe56c87e3ce2eb17bb60e4c5562860e9e68515b99668e2',
    verificationSha256:'05911f2f4f0adcf9329868a1c5c6a5a0604ade18bcb7ac0a3507e4c72bd81f56',
    retirementSha256:'c4730944cd1f261be031d3ee41ea5fc1e6b5034f8828edb7e233dc1dab51af3c'},
}
const selected=cases[mode],historicalName='launcher-reviewed-installed-'+mode
const stage=dirname(process.argv[1])
const product='5ef65a4c28e5888a85da7a2b77ebe5c4d8b63390'
const staticInspectionHead='5ef65a4c28e5888a85da7a2b77ebe5c4d8b63390'
const reviewBaseline='904929759609377432666748e46055acdf673fc1'
const before=join(repo,'.beads/reports/launcher-reviewed-installed-command-guards/evidence')
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0')
assert.equal(process.umask(),0o022,'Use the package file-creation mask for installation')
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
const read=(p,limit)=>JSON.parse(bytes(p,limit))
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,timeout:15000,maxBuffer:4*1024*1024})
function checkGit(){
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
}
checkGit()
const historyDirectory=join(repo,'.beads/reports',historicalName,'evidence')
const historicalScopePin=pin(join(historyDirectory,'launch-scope.json'))
assert.equal(historicalScopePin.sha256,selected.scopeSha256)
const historicalScope=read(historicalScopePin)
const historicalClosurePin=pin(historicalScope.launchClosure.path)
assert.equal(historicalClosurePin.sha256,selected.closureSha256)
assert.equal(historicalScope.launchClosure.path,join(work,selected.closureName))
assert.deepEqual([historicalScope.launchClosure.path,historicalScope.launchClosure.bytes,historicalScope.launchClosure.sha256],
  [historicalClosurePin.path,historicalClosurePin.bytes,historicalClosurePin.sha256])
const historicalClosure=read(historicalClosurePin)
assert.equal(historicalClosure.head,historicalScope.sourceRevision)
assert.equal(historicalClosure.paths.length,mode==='color-menu'?169:170)
assert.equal(historicalScope.authority.source,'User October 26 inactive main-display approval and October 29 Run With Test Data for the nine exact builds')
assert.ok(historicalScope.authority.ownInactiveElectronOnly&&historicalScope.authority.preEntryPlacementRequired&&historicalScope.authority.ownCDPOnly&&historicalScope.authority.appScopedInputOnly)
assert.deepEqual([historicalScope.authority.accounts,historicalScope.authority.clipboard,historicalScope.authority.KeychainInteraction,
  historicalScope.authority.globalInput,historicalScope.authority.systemInstallation],[false,false,false,false,false])
assert.equal(historicalScope.authority.privateSingleInstallation,true)
assert.equal(historicalScope.authority.extensionExecution,true)
assert.equal(Boolean(historicalScope.authority.reviewedColorMenuOnly),mode==='color-menu')
assert.equal(Boolean(historicalScope.authority.reviewedNotionDefaultOnly),mode==='notion-default')
assert.equal(historicalScope.expected.appStarts,1)
assert.equal(historicalScope.expected.extensionChildren,selected.childCount)
for(const flag of ['--main-display-authorized','--disposable-installed','--single-install','--reviewed-installed-'+mode+'-only','--reviewed-runtime-approved'])
  assert.ok(historicalScope.appArgs.includes(flag),flag)
const historicalReceiptPin=pin(join(historyDirectory,'app.json'),256*1024)
assert.equal(historicalReceiptPin.sha256,selected.receiptSha256)
const historicalReceipt=read(historicalReceiptPin,256*1024)
const historicalVerificationPin=pin(join(historyDirectory,'verification.json'),256*1024)
assert.equal(historicalVerificationPin.sha256,selected.verificationSha256)
const historicalVerification=read(historicalVerificationPin,256*1024)
const historicalRetirementPin=pin(join(historyDirectory,'retirement.json'),256*1024)
assert.equal(historicalRetirementPin.sha256,selected.retirementSha256)
const historicalRetirement=read(historicalRetirementPin,256*1024)
const historicalScene=historicalReceipt[selected.reportKey]
assert.ok(historicalScene)
assert.equal(historicalReceipt.sourceRevision,historicalScope.sourceRevision)
assert.equal(historicalReceipt.checksPassed,true)
assert.equal(historicalReceipt.cleanupPassed,true)
assert.equal(historicalReceipt.securityAgentAppeared,false)
assert.equal(historicalReceipt.packageProof.sha256,historicalScope.packageProof.sha256)
assert.equal(historicalReceipt.packageProof.bundle.sha256,historicalScope.expected.bundleSha256)
assert.equal(historicalReceipt.sessions.length,historicalScope.expected.appStarts)
assert.equal(historicalScene.rows.length,selected.rowCount)
assert.equal(historicalScene.runs.length,selected.childCount)
assert.equal(historicalScene.childWitnesses.length,mode==='notion-default'?1:selected.childCount)
assert.deepEqual(historicalReceipt.captures,[])
assert.deepEqual(historicalReceipt.errors,[])
assert.deepEqual(historicalReceipt.failedRequests,[])
assert.equal(historicalVerification.sourceRevision,historicalScope.sourceRevision)
assert.equal(historicalVerification.signedProduct,historicalScope.signedProduct)
assert.equal(historicalVerification.wholeGoalComplete,false)
assert.equal(historicalRetirement.sourceRevision,historicalScope.sourceRevision)
assert.equal(historicalRetirement.sourceBundle,historicalScope.expected.bundleSha256)
assert.equal(historicalRetirement.observedActorsRetired,true)
const commandGuardScopePin=pin(join(before,'launch-scope.json'))
assert.equal(commandGuardScopePin.sha256,'f0033428d7a7d189b2cf9332f3548e0c9baa80b44506413d4e530af7a0161c42')
const oldGuards=read(commandGuardScopePin)
assert.ok(oldGuards.authority.reviewedGuardsOnly&&oldGuards.authority.ownInactiveElectronOnly&&oldGuards.authority.preEntryPlacementRequired&&oldGuards.authority.ownCDPOnly)
assert.match(oldGuards.authority.source,/October 29 Run With Test Data/u)
assert.deepEqual([oldGuards.authority.accounts,oldGuards.authority.clipboard,oldGuards.authority.KeychainInteraction,oldGuards.authority.globalInput,oldGuards.authority.systemInstallation],[false,false,false,false,false])
const archivedClosure=pin(join(work,'launcher-reviewed-installed-guards-closure-03.json'))
assert.equal(archivedClosure.sha256,'5c345c654e1375d38165d4c92e1fe272f4b764bfefadab7ec602cf3d5ab38786')
assert.equal(oldGuards.launchClosure.sha256,archivedClosure.sha256)
const archivedScope=pin(join(work,'launcher-current-bundled-installed-scope-01.json'))
assert.equal(archivedScope.sha256,'ed96073d74208be18d98656c208b92b4c44e531c4894cbf760dd46416ad67f23')
const old=read(archivedScope), prev=read(archivedClosure), recent=read(old.closure)
assert.equal(prev.paths.length,168)
assert.equal(recent.paths.length,170)
assert.equal(old.playwright.physicalInput,oldGuards.playwright.physicalInput)
const inputAudit=pin(join(work,'launcher-current-reviewed-inputs-01.json'))
assert.equal(inputAudit.sha256,'2b7d16f7378e7815ccc3881685d8f88e560c4c89da8f059629aaffbad3c275a5')
const audit=read(inputAudit)
assert.equal(audit.sourceRevision,reviewBaseline)
assert.equal(audit.reviewedInputs.approvedOutputs.length,9)
assert.equal(audit.reviewedInputs.outputFiles,142)
assert.equal(audit.extensionExecuted,false)
assert.equal(existsSync('/Applications/Visual Studio Code.app/Contents/Resources/app/product.json'),false)
const packageProof=pin(join(repo,'.cache/raycast-private-mac-package.noindex-QTlbRv/result.json'))
assert.equal(packageProof.sha256,'babbbb8d6e20f55303fffafe19e6e77f294fd39be375af04e961619b15967ef7')
assert.match(process.argv[3]??'',/^[a-f0-9]{64}$/u)
assert.equal(process.argv[3],packageProof.sha256)
const signed=read(packageProof)
assert.equal(signed.signatureVerified,true)
assert.equal(signed.installed,false)
assert.equal(signed.launched,false)
assert.equal(read(signed.sourceStaticInspection).head,staticInspectionHead)
const installedController=pin(join(work,'launcher-storage-app-supervisor-04.mjs'))
const installedWorker=pin(join(work,'launcher-storage-app-worker-02.mjs'))
assert.equal(installedController.sha256,'499653b578a074e09e6878a03aa347952438ee0df23375def437f8a6f284e897')
assert.equal(installedWorker.sha256,'12879c8e80d87bfb4eaafe2616f988085ca34b374df51a80b525db48ca6132e3')
const verifiedPaths = [
  'scripts/raycast-packaged-desktop-proof.mjs',
  'scripts/raycast-reviewed-installed-notion-default.mjs',
  'scripts/raycast-reviewed-installed-proof-scene.mjs',
  'tests/raycast-packaged-desktop-proof.test.ts',
]
const changedPaths=from=>git(['diff','--name-only',from+'..'+head]).toString().trim().split('\n').filter(path=>!path.startsWith('.beads/reports/')).sort()
assert.deepEqual(changedPaths(product),[
  'scripts/raycast-bundled-installed-proof-scene.mjs',
  'scripts/raycast-reviewed-installed-proof-scene.mjs',
  'tests/raycast-packaged-desktop-proof.test.ts',
])
assert.equal(signed.privateApp,join(repo,'.cache/raycast-private-mac-package.noindex-QTlbRv/output/mac-arm64/TockTeam Desktop.app'))
assert.equal(signed.executable,join(signed.privateApp,'Contents/MacOS/TockTeam Desktop'))
const compiledBinding=pin(join(stage,'current-package-binding.json'))
assert.equal(compiledBinding.sha256,'692d8702d87f0ab99a2d3589be03d324f9868d6a6be8de088abe0840df7c4fd4')
const reviewedPackage=read(compiledBinding)
assert.equal(reviewedPackage.revision,product.slice(0,8))
const previousPackage=audit.compiled.result.find(row=>row.revision==='173e6f94')
assert.deepEqual(Object.keys(reviewedPackage.verified).sort(),Object.keys(previousPackage.verified).sort())
for(const [name,{bytes,sha256}] of Object.entries(reviewedPackage.verified)) {
  assert.deepEqual({bytes,sha256},previousPackage.verified[name],name)
}
const expected={
  appPath:signed.privateApp,appExecutable:signed.executable,bundleSha256:signed.bundle.sha256,
  asarSha256:signed.inspection.archive.sha256,nativeSha256:signed.inspection.native.sha256,
  geometry:old.expected.geometry,pixels:old.expected.pixels,colorScheme:old.expected.colorScheme,
  outputs:audit.reviewedInputs.approvedOutputs,
  selected:{mode,key:selected.key,folder:selected.folder,rowCount:selected.rowCount,childCount:selected.childCount,
    historicalScopeSha256:historicalScopePin.sha256,historicalClosureSha256:historicalClosurePin.sha256,
    historicalReceiptSha256:historicalReceiptPin.sha256},
  reviewedMain:{proofSha256:reviewedPackage?.proofSha256,mainSha256:reviewedPackage?.mainSha256,
    bindings:reviewedPackage?.bindings,verifiedHooks:reviewedPackage?.verified},
  captureFiles:[],
}
const selectedOutput=expected.outputs.find(row=>row.folder===selected.folder)
assert.ok(selectedOutput)
assert.equal(selectedOutput.digest,historicalScene.rows[0].digest)
assert.deepEqual(selectedOutput.commands.map(({command,mode})=>[command,mode]),
  historicalScene.rows.map(({command,mode})=>[command,mode]))
assert.deepEqual([reviewedPackage.path,reviewedPackage.proofSha256,reviewedPackage.asarSha256,reviewedPackage.bundleSha256,reviewedPackage.mainSha256],
  [packageProof.path,packageProof.sha256,expected.asarSha256,expected.bundleSha256,signed.inspection.main.sha256])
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
const closureNames=[...new Set([...prev.paths,...recent.paths,...historicalClosure.paths].map(p=>p.path))].sort()
assert.equal(closureNames.length,178)
for(const path of verifiedPaths)if(!closureNames.includes(join(repo,path)))closureNames.push(join(repo,path))
const dependencyPins=prev.paths.filter(p=>p.path.startsWith(join(repo,'node_modules/.pnpm/esbuild@0.25.12/node_modules/esbuild')+'/'))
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
const proofModule=closure.find(p=>p.path===old.proofModule.path)
assert.ok(scene&&proofModule&&proofModule.sha256!==old.proofModule.sha256)
const inputNames=[audit.reviewedInputs.receipt,...Object.keys(audit.reviewedInputs.controls)]
const codePins=[
  commandGuardScopePin,historicalScopePin,historicalClosurePin,historicalReceiptPin,historicalVerificationPin,historicalRetirementPin,
  archivedScope,archivedClosure,old.closure,inputAudit,installedController,installedWorker,
  archive,native,executablePin,packageProof,compiledBinding,pin(process.argv[1]),scene,proofModule,...dependencyPins,
  ...inputNames.map(leaf=>{
    const p=pin(join(repo,leaf),8*1024*1024)
    const expectedSha=leaf===audit.reviewedInputs.receipt?audit.reviewedInputs.receiptSha256:audit.reviewedInputs.controls[leaf]
    assert.equal(p.sha256,expectedSha)
    return p
  }),
  ...old.codePins.filter(p=>p.path.startsWith('/Users/taowang/Library/pnpm/')||p.path===old.node||p.path===join(work,'saved-menu-snapshot-resources.mjs')||p.path===join(work,'saved-menu-snapshot-system-sampler.mjs')),
]
const {reviewedInstalledPackage,assertReviewedInstalledPackage}=await import(pathToFileURL(scene.path).href)
const accepted=reviewedInstalledPackage(packageProof.sha256,mode==='notion-default')
assertReviewedInstalledPackage(signed,expected.asarSha256,accepted)
assert.deepEqual(accepted.color,reviewedPackage.bindings.color)
assert.deepEqual(accepted.notion,reviewedPackage.bindings.notion)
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
const resource=resources.check('before-current-reviewed-'+mode)
const names=execFileSync('/bin/ps',['-axo','comm='],{encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024}).split('\n').map(row=>row.trim())
assert.ok(!names.some(row=>row.split('/').at(-1)==='SecurityAgent'))
assert.ok(!names.some(row=>row.startsWith(signed.privateApp+'/')||row.includes('/raycast-packaged-desktop.noindex-')))
const processCommands=execFileSync('/bin/ps',['-axo','command='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024}).split('\n')
assert.ok(!processCommands.some(row=>row.includes('/.cache/raycast-installed-proof.noindex-')||row.includes('/.cache/raycast-current-reviewed-guards-supervision.noindex-')||row.includes('/.cache/raycast-current-reviewed-views-supervision.noindex-')||row.includes('/.cache/raycast-current-bundled-installed-supervision.noindex-')||row.includes('/.cache/raycast-current-reviewed-color-menu-supervision.noindex-')||row.includes('/.cache/raycast-current-reviewed-notion-default-supervision.noindex-')))
const checkInputs=()=>{checkGit();for(const row of [...codePins,...closure])verify(row);checkApprovedOutputs()}
if(checkOnly){
  checkInputs()
  console.log(JSON.stringify({preflight:true,head,mode,exactPackage:packageProof.sha256,
    allApprovedOutputRows:expected.outputs.flatMap(p=>p.commands).length,selected:expected.selected,reviewedMain:expected.reviewedMain,
    closure:closure.length,playwright:old.playwright.physicalInput,appStarted:false}))
}else{
assert.equal(process.argv.length,5)
function save(name,record){
  const path=join(stage,name), body=Buffer.from(JSON.stringify(record)+'\n')
  assert.ok(body.length<=65536)
  writeFileSync(path,body,{flag:'wx',mode:0o600})
  return pin(path)
}
const parent=join(repo,'.cache'),root=mkdtempSync(join(parent,'raycast-current-reviewed-'+mode+'-supervision.noindex-')),temporary=join(root,'tmp')
mkdirSync(temporary,{mode:0o700})
const closurePin=save('launcher-current-reviewed-'+mode+'-closure-01.json',{head,paths:closure,product})
codePins.push(closurePin)
const scope={schema:'raycast-packaged-storage-launch/v1',sourceRevision:head,signedProduct:product.slice(0,8),role:'current-reviewed-'+mode,
  approvedInputAudit:inputAudit,compiledBinding,
  root,rootIdentity:identity(lstatSync(root,{bigint:true})),parent,parentIdentity:identity(lstatSync(parent,{bigint:true})),
  consumerRootKind:'disposable-private-install',node:old.node,controller:installedController,worker:installedWorker,proofModule,scene,
  lifecycleModule:old.lifecycleModule,cleanupModule:old.cleanupModule,codePins,limits:{...old.limits,starts:1,extensionChildren:selected.childCount},
  authority:{...historicalScope.authority,privateInstallTransitions:false,firstPartySyntheticStorageFixturesOnly:false,
    extensionExecution:true,exactApprovedDigestsOnly:true,externalNetwork:false,arbitraryThirdPartyExecution:false},
  packageProof,expected,playwright:old.playwright,closure:closurePin,resource,
  appArgs:['--main-display-authorized','--package-proof='+packageProof.path,'--package-proof-sha256='+packageProof.sha256,
   '--playwright-module='+old.playwright.physicalInput,'--disposable-installed','--single-install','--reviewed-installed-'+mode+'-only','--reviewed-runtime-approved'],
  environment:{...process.env,TMPDIR:temporary}}
const scopePin=save('launcher-current-reviewed-'+mode+'-scope-01.json',scope)
const {runStorageAppProof}=await import(pathToFileURL(scope.controller.path).href)
verify(scope.controller);checkInputs()
console.log(JSON.stringify({phase:'current-reviewed-'+mode+'-starting',root,scopePin,resource}))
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
assert.ok(session.args.includes('--user-data-dir='+join(consumerRoot,'user-data')))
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
assert.ok(fullLaunch&&fullLaunch.includes(' --user-data-dir='+join(consumerRoot,'user-data')))
assert.ok(rootCommands.every(command=>command===fullLaunch||command==='(TockTeam Desktop)'))

const reviewedCase=app[selected.reportKey]
assert.ok(reviewedCase)
const {rows,runs,childWitnesses}=reviewedCase
assert.equal(rows.length,scope.expected.selected.rowCount)
assert.deepEqual(rows.map(({folder,extensionId,digest,command,mode})=>[folder,extensionId,digest,command,mode]),
  selectedOutput.commands.map(({command,mode})=>[selected.folder,selectedOutput.extensionId,selectedOutput.digest,command,mode]))
assert.deepEqual(rows.map(({folder,id,extensionId,command,title,mode,digest})=>[folder,id,extensionId,command,title,mode,digest]),
  historicalScene.rows.map(({folder,id,extensionId,command,title,mode,digest})=>[folder,id,extensionId,command,title,mode,digest]))
assert.equal(runs.length,scope.expected.selected.childCount)
assert.equal(runs.length,scope.limits.extensionChildren)
assert.equal(new Set(runs.map(run=>run.pid)).size,runs.length)
const guardModule=closure.find(p=>p.path===join(repo,'scripts/raycast-reviewed-installed-guards.mjs'))
assert.ok(guardModule)
const {verifyReviewedGuardTrace}=await import(pathToFileURL(guardModule.path).href)
const workspacePrefix=join(consumerRoot,'user-data','tmp','tockteam-user-raycast-')
for(const run of runs){
  const {row,pid,frames,receipt,exit,evidence}=run
  assert.deepEqual(receipt.row,row)
  assert.equal(receipt.pid,pid)
  assert.ok(Number.isSafeInteger(pid)&&pid>0)
  assert.ok(receipt.workspace.startsWith(workspacePrefix))
  assert.match(receipt.workspace.slice(workspacePrefix.length),/^[A-Za-z0-9]+$/u)
  const key=selected.key
  assert.equal(row.folder+'/'+row.command,key)
  assert.deepEqual(frames[0],{type:'birth',key,pid,parent:session.rootPid,sessionId:frames[0].sessionId,workspace:receipt.workspace})
  assert.match(frames[0].sessionId,/^[a-f0-9-]{36}$/u)
  assert.equal(frames.filter(frame=>frame.type==='spawn').length,1)
  assert.equal(frames.filter(frame=>frame.type==='trace-error').length,0)
  assert.equal(frames.filter(frame=>frame.type==='close').length,1)
  assert.equal(frames.at(-1).type,'close')
  assert.deepEqual(exit,frames.at(-1))
  assert.deepEqual(run.controls,[])
  assert.deepEqual(JSON.parse(JSON.stringify(verifyReviewedGuardTrace(key,frames))),evidence)
}
const mainSpawnCloseWitnesses=runs.map(run=>({key:selected.key,pid:run.pid,birth:run.frames[0],spawn:run.frames.find(frame=>frame.type==='spawn'),close:run.frames.at(-1)}))
assert.equal(mainSpawnCloseWitnesses.length,selected.childCount)
assert.ok(childWitnesses.length<=runs.length)
if(mode==='color-menu'){
  assert.equal(reviewedCase.inputs.savedColor,'#3B82F6')
  const menu=reviewedCase.colorMenu
  const menuTypes=menu.map(entry=>entry.type)
  assert.deepEqual(menuTypes.filter(type=>type!=='projection'),['main-script','admitted','legacy-ports','create','tooltip','action','close'])
  assert.deepEqual(menu[0],{type:'main-script',sha256:reviewedPackage.mainSha256,
    before:reviewedPackage.bindings.color.beforeLine,native:reviewedPackage.bindings.color.nativeLine})
  assert.equal(menu.filter(entry=>entry.type==='action').length,1)
  assert.equal(menu.filter(entry=>entry.type==='close').length,1)
  assert.equal(menu.at(-1).type,'close')
  assert.ok(menu.some(entry=>entry.type==='projection'&&entry.pickerEnabled===false&&entry.favorites.includes('#3B82F6')))
  const [run]=runs,action=run.evidence.action,copy=run.evidence.copy,outcome=run.evidence.outcome
  assert.equal(run.evidence.kind,'saved-color-copy-refused')
  const actionIndex=run.frames.findIndex(frame=>frame.direction==='main'&&frame.type==='event'&&frame.eventId===action.eventId)
  const copyIndex=run.frames.findIndex(frame=>frame.direction==='child'&&frame.type==='native'&&frame.requestId===copy.request.requestId)
  const refusalIndex=run.frames.findIndex(frame=>frame.direction==='main'&&frame.type==='native-result'&&frame.requestId===copy.response.requestId)
  const outcomeIndex=run.frames.findIndex(frame=>frame.direction==='child'&&frame.type==='outcome'&&frame.eventId===outcome.eventId)
  assert.ok(actionIndex<copyIndex&&copyIndex<refusalIndex&&refusalIndex<outcomeIndex)
  assert.equal(copy.request.kind,'copy')
  assert.equal(copy.request.fixtureMatches,true)
  assert.equal(copy.response.succeeded,false)
  assert.equal(copy.response.message,'Copy is unavailable for this owner')
}else{
  const catalogs=reviewedCase.inputs.notionCatalogs
  assert.deepEqual(catalogs,historicalScene.inputs.notionCatalogs)
  assert.deepEqual(catalogs.map(entry=>entry.label),['matching','missing'])
  assert.deepEqual(reviewedCase.mainScript,{type:'main-script',sha256:reviewedPackage.mainSha256,
    lineNumber:reviewedPackage.bindings.notion.beforeLine})
  assert.equal(new Set(runs.map(run=>run.catalog.lookup.ownerId)).size,1)
  for(const [index,run] of runs.entries()){
    const catalog=catalogs[index],lookup=run.catalog.lookup,preferences=run.catalog.preferences
    assert.deepEqual(lookup,{type:'catalog',case:catalog.label,ownerId:lookup.ownerId,defaultValue:'Notion',rows:catalog.applications.length})
    assert.ok(Number.isSafeInteger(lookup.ownerId)&&lookup.ownerId>0)
    const expectedPreferences={type:'preferences',case:catalog.label,sessionId:run.frames[0].sessionId}
    if(catalog.applications.length)expectedPreferences.openIn=catalog.applications[0]
    assert.deepEqual(preferences,expectedPreferences)
    assert.equal(run.evidence.kind,'oauth-credentials-refused')
    assert.equal(run.frames.some(frame=>frame.type==='ready'),false)
    const oauthIndex=run.frames.findIndex(frame=>frame.direction==='child'&&frame.type==='oauth-credentials')
    const resultIndex=run.frames.findIndex(frame=>frame.direction==='main'&&frame.type==='oauth-result')
    const errorIndex=run.frames.findIndex(frame=>frame.direction==='child'&&frame.type==='error')
    assert.ok(oauthIndex>=0&&oauthIndex<resultIndex&&resultIndex<errorIndex)
    assert.equal(run.evidence.oauth.request.kind,'get')
    assert.equal(run.evidence.oauth.response.succeeded,false)
    assert.equal(run.evidence.oauth.response.message,'OAuth credentials are unavailable')
  }
}
const id=row=>row.pid+':'+row.birth
const node=join(installedApp,'Contents/Resources/node-runtime/bin/node')
for(const child of childWitnesses){
  const run=runs.find(row=>row.pid===child.pid)
  assert.ok(run&&child.parent===session.rootPid&&child.group===child.pid)
  assert.equal(child.command,node+' --require '+join(consumerRoot,'first-party-command',run.row.folder+'.cjs')+' '+join(run.receipt.workspace,'child.mjs'))
}
const ownedWorkspaceMarkers=runs.map(run=>join(run.receipt.workspace,'child.mjs'))
const observedIds=new Set([...app.processTree,...sup.observedProcesses].map(id))
const live=execFileSync('/bin/ps',['-axo','pid=,lstart=,command='],{encoding:'utf8',timeout:5000,maxBuffer:4*1024*1024}).split('\n').flatMap(line=>{
  const row=line.match(/^\s*(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
  return row?[{identity:row[1]+':'+row[2],command:row[3]}]:[]
})
assert.ok(live.every(({identity,command})=>!observedIds.has(identity)&&ownedWorkspaceMarkers.every(path=>!command.includes(path))),'An owned process is still live')
const captures=[]
assert.deepEqual(readdirSync(join(consumerRoot,'unpublished')),captures)
assert.deepEqual(app.captures,captures)
assert.equal(app.publication,false)
const protectedPin=pin(join(consumerRoot,'protected-files.json'),8*1024*1024)
const verified=save('launcher-current-reviewed-'+mode+'-verification-01.json',{
  head,signedProduct:scope.signedProduct,scope:scopePin,closure:closurePin,terminal,consumer,captures,protectedPin,
  roots:{consumer:directoryPin(outer,true),supervisor:directoryPin(root,true)},transition:directoryPin(consumerRoot,true),appAndSupervisorStopped:true,
  strictWorkerPassed:true,mode,childWitnessCount:runs.length,mainSpawnCloseWitnesses,retainedPackage:true,wholeGoalComplete:false,
  installedRootIdentityJoined:true,allObservedIdentitiesAbsent:true,childCensus:{mainSpawnAndClose:mainSpawnCloseWitnesses.length,appSamples:childWitnesses.length,
    appSampleWitnesses:childWitnesses,totalUniqueActorIdentities:observedIds.size},
})
console.log(JSON.stringify({phase:'current-reviewed-'+mode+'-complete',verified,terminal,consumer,root,consumerRoot,captures,protectedPin}))
}
