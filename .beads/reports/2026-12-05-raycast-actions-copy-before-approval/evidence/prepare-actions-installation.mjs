
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const root=import.meta.dirname, repo="/Users/taowang/projects/tockteam", product="1bcea8cfc95fda1a9a30e3235ca193bd7e4b4a07"
const statePin={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/live-execution-state.json","bytes":1482257,"sha256":"1020d3c2980f6454eec6c7eaa6617c8146dfe9a0f5b11faeaeed204ba65eecd0"}, oldConfig={"path":"/private/var/tmp/tockteam-actions-keyboard-current.noindex-xF2QBT/actions-keyboard-config-reviewed.json","bytes":5581,"sha256":"6629bd3277dfe3e0b5f06ff0d6121ca316369476bb03aecf728898ab79c179f9"}
const sha=b=>hash('sha256',b), ref=(path,b)=>({path,bytes:b.length,sha256:sha(b)})
function read(pin){
  assert.equal(realpathSync(pin.path),pin.path)
  const before=lstatSync(pin.path), data=readFileSync(pin.path), after=lstatSync(pin.path)
  assert.ok(before.isFile()&&before.nlink===1&&before.uid===process.getuid(),pin.path)
  for(const k of ['dev','ino','uid','mode','size','mtimeMs','ctimeMs'])assert.equal(before[k],after[k],pin.path)
  assert.deepEqual(ref(pin.path,data),pin)
  return data
}
function save(name,value){
 const path=join(root,name), b=Buffer.from(JSON.stringify(value,null,2)+'\n')
 writeFileSync(path,b,{flag:'wx',mode:0o600,flush:true})
 return ref(path,b)
}
function checkout(){
 const git=(...args)=>execFileSync('/usr/bin/git',['--no-optional-locks','--no-replace-objects','-C',repo,...args],{timeout:10000,maxBuffer:2097152,encoding:'utf8'})
 assert.deepEqual([git('rev-parse','HEAD','refs/heads/codex/raycast-ime-search').trim(),git('status','--porcelain=v1','--untracked-files=all')],
  ['e1d769e2272787424498f895c0530846eecdad81\n'+"eab3bfbaa2d717c3995f16a6e6114128398c42f1",''])
 const s=JSON.parse(read(statePin))
 assert.deepEqual([s.guiLive,s.operatorAvailability.state,s.operatorAvailability.backgroundWorkAuthorized,s.currentActionsKeyboardGuardedLaunch.product,
    s.currentActionsKeyboardGuardedLaunch.config,s.currentActionsKeyboardGuardedLaunch.appCopyCreated],
  [false,'unavailable',true,product,oldConfig,false])
 return s
}
assert.equal(process.env.HOME,'/Users/taowang')
checkout()
const cfg=JSON.parse(read(oldConfig)), profile=JSON.parse(read(cfg.stage))
for(const item of profile.members)read(item)
assert.equal(existsSync(join(profile.profileRoot,'approved-run.claimed.json')),false)
read(cfg.helpers.packageReader)
const dependency=cfg.dependencies.find(pin=>pin.path===join(repo,'scripts/raycast-private-installation.mjs'))
assert(dependency)
read(dependency)
const {readArchivedMatrixPackage}=await import(pathToFileURL(cfg.helpers.packageReader.path).href)
const {createPrivateMacInstallation}=await import(pathToFileURL(dependency.path).href)
const source=readArchivedMatrixPackage(cfg.package.path,cfg.package.sha256)
assert.deepEqual([source.signatureVerified,source.asarSha256,source.bundle],[true,cfg.archive.sha256,cfg.bundle])
checkout()
const controller=new AbortController()
const abort=()=>controller.abort(Error('Private Actions preparation interrupted'))
for(const name of ['SIGINT','SIGTERM','SIGHUP'])process.on(name,abort)
const dir=mkdtempSync(join(repo,'.cache','raycast-installed-proof.noindex-')), owned=lstatSync(dir)
assert.equal(realpathSync(dir),dir)
assert.ok(owned.isDirectory()&&owned.uid===process.getuid()&&(owned.mode&0o777)===0o700)
const startedAt=Date.now()
const support=save('actions-installation-started.json',{product,ownedRoot:{path:dir,dev:owned.dev,ino:owned.ino,uid:owned.uid,mode:owned.mode},appLaunched:false,startedAt})
console.log(JSON.stringify({phase:'private-actions-installation-started',product,support,appLaunched:false}))
let install,prepared
try{
  install=createPrivateMacInstallation({root:dir,source:source.privateApp,asarSha256:source.asarSha256,bundle:source.bundle})
  const installingAt=Date.now()
  await install.install(controller.signal)
  const copiedAt=Date.now()
  checkout()
  for(const item of profile.members)read(item)
  assert.equal(existsSync(join(profile.profileRoot,'approved-run.claimed.json')),false)
  const reference=await install.prepareForHandoff(controller.signal)
  prepared=true
  const manifest=JSON.parse(read(ref(reference.path,readFileSync(reference.path))))
  assert.equal(sha(readFileSync(reference.path)),reference.sha256)
  assert.deepEqual([manifest.source,manifest.installed.path,manifest.asarSha256,manifest.bundle],[source.privateApp,install.destination,source.asarSha256,source.bundle])
  assert.equal(existsSync(join(install.root,'prepared-installation.claimed')),false)
  const receipt=save('actions-installation-stage.json',{schema:'tockteam-actions-installation-standby/v1',product,config:oldConfig,profile:cfg.stage,
    signatureVerified:true,installRoot:dir,sourceApp:source.privateApp,privateApp:install.destination,installationReference:reference,bundle:cfg.bundle,
    asarSha256:source.asarSha256,installationSourceSha256:cfg.package.sha256,appLaunched:false,copyClaimed:false,preservedOriginalProfile:true,
    startedAt,copyAndValidationMs:copiedAt-installingAt,preparationMs:Date.now()-startedAt})
  console.log(JSON.stringify({phase:'private-actions-installation-verified',product,receipt,preparationMs:Date.now()-startedAt,
    copyAndValidationMs:copiedAt-installingAt,privateApp:install.destination,appLaunched:false,copyClaimed:false}))
}catch(error){
  if(install&&!prepared){
    try{
      await install.settle()
      await install.removeOwnedCopies()
      rmdirSync(join(install.root,'Applications'))
      rmdirSync(install.backupDirectory)
      rmdirSync(install.root)
      const now=lstatSync(dir)
      assert.deepEqual([now.dev,now.ino,now.uid],[owned.dev,owned.ino,owned.uid])
      rmdirSync(dir)
    }catch(cleanup){throw new AggregateError([error,cleanup],'Actions preparation stopped with unverified cleanup')}
  }
  throw error
}finally{
  for(const name of ['SIGINT','SIGTERM','SIGHUP'])process.removeListener(name,abort)
}
