
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const root=import.meta.dirname, repo="/Users/taowang/projects/tockteam", product="1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07"
const W={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/live-execution-state.json","bytes":1479784,"sha256":"30254c591a5cf6662eff3e5f95201d752a37fe124f71ed8e66fd5a35cb115e07"}, head='e1d769e2272787424498f895c0530846eecdad81', latest="6843338f4f42434c5bf7d8654b8babb4e17699d1"
const sha=b=>hash('sha256',b),git=(...args)=>execFileSync('/usr/bin/git',['--no-optional-locks','--no-replace-objects','-C',repo,...args],{
 timeout:16000,maxBuffer:2**23,env:{...process.env,GIT_NO_LAZY_FETCH:'1'}})
const hashFile=path=>sha(readFileSync(path))
function pin(path,expected){
 assert.equal(realpathSync(path),path)
 const s=lstatSync(path), bytes=readFileSync(path)
 assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===process.getuid()&&s.nlink===1,path)
 const digest=sha(bytes)
 if(expected)assert.equal(digest,expected,path)
 return {path,bytes:bytes.length,sha256:digest}
}
const state=()=>{assert.deepEqual(pin(W.path,W.sha256),W);return JSON.parse(readFileSync(W.path))}
const source=()=>assert.deepEqual([git('rev-parse','HEAD','refs/heads/codex/raycast-ime-search').toString().trim(),git('status','--porcelain=v1','--untracked-files=all').toString()],[head+'\n'+latest,''])
source()
const s=state(), earlier=s.currentActionsKeyboardReadiness, current=s.currentArtworkWarningCandidate
assert.deepEqual([s.guiLive,s.operatorAvailability.state,s.operatorAvailability.backgroundWorkAuthorized,earlier.guardedLaunchBindingPending,
 current.product,current.fullSourceVerified,s.currentCommandLinksOnDemand1B.phase],[false,'unavailable',true,true,product,true,'file-checks-passed-unclaimed'])
const comparators=[
 'scripts/launcher-packaged-smoke.mjs','scripts/raycast-private-installation.mjs','scripts/raycast-private-bundle.mjs',
 'scripts/raycast-keyboard-session-consent.mjs','src/launcher-proof-mode.ts','src/user-raycast-install.ts',
]
const dependencies=comparators.map(path=>{
 const onDisk=pin(join(repo,path))
 assert.equal(sha(git('show',product+':'+path)),onDisk.sha256,path)
 return onDisk
})
const currentProcess=pin("/private/var/tmp/tockteam-actions-operator.noindex-SUGymS/trusted-raycast-process.mjs",sha(git('show',product+':scripts/trusted-raycast-process.mjs')))
const canonicalProcess=pin(join(repo,'scripts','trusted-raycast-process.mjs'),'97338f7afb0c6371954a08bd9783e617ed1dd26ad0545d059f9147c9e0663bc6')
assert.equal(pin(earlier.fixture.path,earlier.fixture.sha256).bytes,earlier.fixture.bytes)
const observer=pin(earlier.observer.path,earlier.observer.sha256)
const prior=pin(earlier.preparedProfile.path,earlier.preparedProfile.sha256), priorProfile=JSON.parse(readFileSync(prior.path))
for(const r of priorProfile.files)assert.deepEqual(pin(r.path,r.sha256),r)
const oldContents=priorProfile.files.find(x=>x.path.endsWith('/composition.js'))
const settings=priorProfile.files.find(x=>x.path.endsWith('/settings.json'))
assert.ok(oldContents&&settings)
const phase=JSON.parse(readFileSync("/private/var/tmp/tockteam-command-links-warning.noindex-HcFrpd/current-binding.json"))
const kitReader=pin(phase.adapter.path,phase.adapter.sha256)
assert.equal(phase.package.sha256,current.newPackage.sha256)
const macBundle=JSON.parse(readFileSync(pin(current.newPackage.path,current.newPackage.sha256).path))
const helperPins={
 fixture:pin(earlier.fixture.path,earlier.fixture.sha256), observer,
 stageApproval:pin("/private/var/tmp/tockteam-ipad-standby-e52.noindex-7nzQRj/keyboard-operator-approval.mjs",'4e0705dccb6182009c630444f5c076554a70c89aac11686f3af8a518d6d33f55'),
 displayReadiness:pin("/private/var/tmp/tockteam-ipad-standby-e52.noindex-7nzQRj/keyboard-sidecar-readiness.mjs"),
 packageReader:kitReader, handlers:pin(JSON.parse(readFileSync("/private/var/tmp/tockteam-command-links-warning.noindex-HcFrpd/pair-inputs-resumable.json")).handlerObserver.path,
  '22e63708c39b60612c71d2ac9d7252b9c9fadfc8044f463b4c1ff9ecf6dd45c7'),
}
const profileRoot=mkdtempSync('/private/tmp/raycast-packaged-desktop.noindex-'), before=lstatSync(profileRoot)
assert.equal(realpathSync(profileRoot),profileRoot)
assert.ok(before.isDirectory()&&before.uid===process.getuid()&&(before.mode&0o777)===0o700)
const userData=join(profileRoot,'user-data'), fixtureRoot=join(profileRoot,'first-party-command')
mkdirSync(fixtureRoot,{mode:0o700})
mkdirSync(join(userData,'launcher'),{mode:0o700,recursive:true})
writeFileSync(join(userData,'launcher','settings.json'),readFileSync(settings.path),{mode:0o600,flag:'wx',flush:true})
const fixture=await import(helperPins.fixture.path)
const prepared=fixture.prepareExtensionActionsProof(fixtureRoot,userData)
assert.deepEqual([prepared.identity.installationId,prepared.identity.extensionId,prepared.identity.command,prepared.startupArgs],['legacy','installed-action-ime-proof','composition',[]])
assert.deepEqual(prepared.gates,{refresh:join(profileRoot,'refresh-actions'),remove:join(profileRoot,'remove-submenu')})
const priorGateCode=readFileSync(oldContents.path,'utf8')
const reproduced=readFileSync(join(fixtureRoot,'composition.js'),'utf8')
assert.ok(priorGateCode.includes(priorProfile.profile))
assert.equal(reproduced,priorGateCode.replaceAll(priorProfile.profile,()=>profileRoot))
const collect=path=>readdirSync(path,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{
 const member=join(path,e.name);assert.ok(e.isFile()||e.isDirectory(),member)
 return e.isDirectory()?collect(member):[pin(member)]
})
const members=collect(profileRoot)
assert.equal(members.length,7)
const staged={profileRoot,identity:{dev:before.dev,ino:before.ino,uid:before.uid,mode:before.mode},userData,prepared,members}
const stageBytes=Buffer.from(JSON.stringify(staged,null,2)+'\n'), stagePath=join(root,'actions-profile.json')
writeFileSync(stagePath,stageBytes,{flag:'wx',mode:0o600,flush:true})
const stage=pin(stagePath)
const config={
 schema:'tockteam-owned-actions-keyboard-check/v1',product,checkout:head,statePath:W.path,stage,package:current.newPackage,bundle:macBundle.bundle,archive:current.archive,
 helpers:{...helperPins,consentRecord:{"path":"/private/var/tmp/tockteam-actions-keyboard-current.noindex-xF2QBT/actions-keyboard-run-consent.mjs","bytes":1649,"sha256":"c2788b9bac57eadf65a8594f96f093f80a24ffe5c6e0a402407cadcfa392f216"}},dependencies,canonicalProcess,currentProcess,
 approvedAnswer:'Open the Actions Keyboard Check', supportedDisplayNames:['Sidecar Display','Sidecar Display (AirPlay)'], previousProfile:prior,observerAlreadyRehearsed:earlier.rehearsal,
}
const configPath=join(root,'actions-keyboard-config-reviewed.json')
writeFileSync(configPath,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
source();state()
console.log(JSON.stringify({config:pin(configPath),stage,root,profileRoot,product,fixtureFiles:members.length,identity:prepared.identity}))
