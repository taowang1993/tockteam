import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { parseOwnedApplicationOpenInstallationReference } from '/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs'

const here=import.meta.dirname
const repo='/Users/taowang/projects/tockteam'
const node=join(repo,'.stage/node-runtime/bin/node')
const statePath='/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/live-execution-state.json'
const statePin='793006a02c497d4235293b6d17872b1db4562d8dddf81174eaef6172973c50b3'
const runnerPath=join(here,'run-current-preferences-and-fallback.mjs')
const scenePath=join(here,'run-operator-search-fallback.mjs')
const testPath=join(here,'preference-operator-evidence.test.mjs')
const sha=bytes=>hash('sha256',bytes)
function read(path,digest) {
  assert.equal(realpathSync(path),path)
  const first=lstatSync(path,{bigint:true})
  assert.ok(first.isFile() && first.nlink===1n && first.uid===BigInt(process.getuid()),path)
  const bytes=readFileSync(path)
  const last=lstatSync(path,{bigint:true})
  for(const key of ['dev','ino','uid','mode','size','ctimeNs','mtimeNs']) assert.equal(first[key],last[key],path)
  if(digest) assert.equal(sha(bytes),digest,path)
  return {bytes,pin:{path,bytes:bytes.length,sha256:sha(bytes)},json:()=>JSON.parse(bytes)}
}
const pinned=ref=>read(ref.path,ref.sha256)
function save(name,bytes) {
  const path=join(here,name)
  writeFileSync(path,bytes,{flag:'wx',mode:0o600,flush:true})
  return read(path).pin
}
const json=value=>Buffer.from(JSON.stringify(value,null,2)+'\n')
const [sessionPath,sessionHash,...extra]=process.argv.slice(2)
assert.equal(extra.length,0)
assert.equal(dirname(dirname(sessionPath)),here)
assert.equal(basename(sessionPath),'session.json')
assert.equal(realpathSync(process.execPath),node)
const state=read(statePath,statePin).json()
assert.equal(state.guiLive,false)
const prior=state.currentPreferencesFallbackPreparationDD11
assert.deepEqual([prior.copyStaged,prior.appLaunched,prior.approvalUsed,prior.copyClaimed],[true,false,false,false])
const target=state.currentCombinedIpadFocusC6
assert.deepEqual([target.appLaunched,target.copyClaimed],[false,false])
const sessionFile=read(sessionPath,sessionHash), session=sessionFile.json()
assert.deepEqual([session.phase,session.terminal,session.remaining,session.privateTmpRemoved,session.securityAtEnd,session.ownedGroupRetired],
  ['prepare-current-mac-preferences',{code:0,signal:null},[],true,false,true])
assert.equal(read(session.stderr).bytes.length,0)
const finalLine=read(session.stdout).bytes.toString().trim().split('\n').at(-1)
const {staged}=JSON.parse(finalLine)
const originalStage=pinned(staged)
const stageFile=read("/private/var/tmp/tockteam-current-mac-preferences.noindex-1gQDe7Jb/prepared-preferences-copy-reconciled.json","eab25cf3658083fd842fadcac024e46f1bfd493fc64cba94376514dada573208"), stage=stageFile.json()
assert.deepEqual(stage,{...originalStage.json(),source:target.package})
assert.deepEqual([stage.product,stage.source,stage.profile],[target.product,target.package,prior.profile])
assert.deepEqual([stage.appLaunched,stage.copyClaimed,stage.approvalUsed,stage.deepStrictSignature],[false,false,false,true])
const stageRef=pinned(stage.installation)
const parsed=parseOwnedApplicationOpenInstallationReference(stageRef.bytes.toString())
assert.deepEqual(parsed,stage.prepared)
const installFile=pinned(parsed), install=installFile.json()
const manifestStat=lstatSync(parsed.path)
assert.deepEqual(Object.fromEntries(Object.keys(parsed.identity).map(key=>[key,manifestStat[key]])),parsed.identity)
assert.equal(dirname(dirname(parsed.path)),stage.root)
assert.deepEqual([install.outer,install.source,install.installed.path,install.asarSha256,install.bundle.sha256],
  [stage.root,stage.sourceApp,stage.app,stage.asar,stage.bundle])
const appStat=lstatSync(install.installed.path)
assert.deepEqual(Object.fromEntries(Object.keys(install.installed.identity).map(key=>[key,appStat[key]])),install.installed.identity)
assert.equal(realpathSync(stage.app),stage.app)
const claim=join(dirname(parsed.path),'prepared-installation.claimed')
assert.equal(existsSync(claim),false)
read(join(stage.app,'Contents/Resources/app.asar'),stage.asar)
const runner=read(runnerPath,'e9ce382b03a59cafe32f64d5349748d1e9089e5ad2df299bb03b66386c5a21be').pin
const scene=read(scenePath,'4234e4e9ae69f29287d97cc1fc2230223247cbd578b215db2fc3df7df70f4541').pin
const originals=[prior.runner,prior.package,prior.stage,target.package,prior.profile,prior.capture,prior.inspection,prior.guide,...stage.existingPreparations]
for(const item of originals) pinned(item)
const profileRoot=pinned(prior.profile).json().operatorRoot
const ownedProfile=lstatSync(profileRoot,{bigint:true})
assert.ok(ownedProfile.isDirectory() && ownedProfile.uid===BigInt(process.getuid()) && (ownedProfile.mode&0o777n)===0o700n)
const beforePrime=ownedProfile.ino
const [previousNode,switches,oldRunner,runMode,...oldArgs]=prior.commandWithFreshInteractiveApproval
assert.deepEqual([previousNode,switches,oldRunner,runMode],[node,'--experimental-strip-types',prior.runner.path,'--run-owned-combined-session'])
assert.ok(oldArgs.every(value=>typeof value==='string'))
assert.deepEqual(oldArgs.slice(-4),['--installation-reference-file',prior.preparation.path,'--installation-reference-file-sha256',prior.preparation.sha256])
const previousInputs=oldArgs.slice(0,-4)
assert.deepEqual(previousInputs.slice(0,4),['--package-acceptance',prior.package.path,'--package-acceptance-sha256',prior.package.sha256])
const inputs=['--package-acceptance',target.package.path,'--package-acceptance-sha256',target.package.sha256,...previousInputs.slice(4)]
const run=(mode,args,expectCode)=>{
  const r=spawnSync(node,['--experimental-strip-types',runner.path,mode,...args],{
    cwd:repo,encoding:'utf8',timeout:200000,maxBuffer:512*1024,stdio:['ignore','pipe','pipe'],
  })
  assert.ifError(r.error)
  assert.deepEqual([r.status,r.signal],[expectCode,null],r.stderr.slice(0,900))
  return r
}
execFileSync(node,['--check',runner.path],{cwd:repo,timeout:15000})
const preflight=run('--validate-inputs-only',inputs,0), checked=JSON.parse(preflight.stdout)
assert.deepEqual([checked.checksPassed,checked.appLaunched,checked.nativeChooserOpened,checked.installationClaimed,checked.catalogEntryCount],
  [true,false,false,false,6])
assert.equal(checked.sourceHead,stage.product)
assert.equal(checked.signedBundle.sha256,stage.bundle)
assert.equal(checked.preparedProfileSha256,prior.profile.sha256)
const preparedArguments=['--installation-reference-file',stageRef.pin.path,'--installation-reference-file-sha256',stageRef.pin.sha256]
const refused=run(runMode,[...inputs,...preparedArguments],1)
assert.equal(refused.stdout,'')
assert.match(refused.stderr,/Fresh operator approval requires a terminal/u)
const broken={...parsed,path:join(here,'invalid-installation.json')}
assert.throws(()=>parseOwnedApplicationOpenInstallationReference(JSON.stringify(broken)),/owned installed-proof cache root/u)
const previousPackageRefused=run('--validate-inputs-only',previousInputs,1)
assert.equal(previousPackageRefused.stdout,'')
assert.match(previousPackageRefused.stderr,/^Combined operator session stopped: Expected values to be strictly deep-equal:/u)
for(const digest of [prior.package.sha256,target.package.sha256]) assert.ok(previousPackageRefused.stderr.includes(digest))
assert.match(previousPackageRefused.stderr,/package-result[.]json/u)
assert.deepEqual(stage.existingPreparations,[target.stage,state.currentNativeMenuSidecarC6.stage])
const red=read(join(here,'red.tap')), green=read(join(here,'green.tap'))
assert.match(red.bytes.toString(),/# pass 0\n# fail 3/u)
assert.match(green.bytes.toString(),/# pass 3\n# fail 0/u)
const tests=execFileSync(node,['--test','--experimental-strip-types','--test-reporter=tap',testPath],
  {cwd:here,timeout:25000,maxBuffer:128*1024})
assert.match(tests.toString(),/# pass 3\n# fail 0/u)
assert.equal(lstatSync(profileRoot,{bigint:true}).ino,beforePrime)
for(const item of [...originals,stageRef.pin,installFile.pin]) pinned(item)
read(statePath,statePin)
assert.equal(existsSync(claim),false)
const facts={
  schema:'tockteam-prepared-mac-preferences-fallback-check/v1',product:stage.product,stage:stageFile.pin,stageTerminal:sessionFile.pin,
  package:target.package,ordinaryPackage:target.originalPackage,profile:prior.profile,runner,scene,guide:prior.guide,installationReference:stageRef.pin,
  inputReadback:save('operator-input-readback.json',Buffer.from(preflight.stdout)),refusal:save('unapproved-run-refusal.txt',Buffer.from(refused.stderr)),
  supersededPackageRefusal:save('previous-package-refusal.txt',Buffer.from(previousPackageRefused.stderr)),
  regressed:red.pin,tests:save('guarded-evidence-tests.tap',tests),testSource:read(testPath).pin,originalRunner:prior.runner,
  existingPreparations:stage.existingPreparations,catalogEntries:checked.catalogEntryCount,
  commandWithFreshInteractiveApproval:[node,'--experimental-strip-types',runner.path,runMode,...inputs,...preparedArguments],
  appLaunched:false,copyClaimed:false,chooserOpened:false,approvalUsed:false,freshForegroundApprovalRequired:true,
  separateDialogImages:true,recordsEachCompletedDialog:true,recordsPickerCancelAndSave:true,recordsFallbackAfterViewAndChildRetirement:true,
  liveKeyboardObserved:false,spokenVoiceOverObserved:false,itemsClosed:0,
}
console.log(JSON.stringify(save('current-preferences-ready.json',json(facts))))
