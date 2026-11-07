import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 1)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, ['--input-type=module'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}

const gitConfig={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}};
const gitEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'};
const gitBase=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath=/dev/null','-c','core.attributesFile=/dev/null','-c','core.pager=cat','-c','color.ui=false'];
function checkGitConfig(){const f=checkedFile(gitConfig.path,65536);assert.equal(f.bytes,gitConfig.bytes);assert.equal(f.sha256,gitConfig.sha256);assert.deepEqual(f.identity,gitConfig.identity)}
function git(args,maxBuffer=65536,extraEnv={}){checkGitConfig();const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:{...gitEnvironment,...extraEnv},maxBuffer,timeout:30000});checkGitConfig();return result}



const { default:fs, ...fsExports }=await import('node:fs')
const { default:promises, ...promiseExports }=await import('node:fs/promises')
const head="8b4f0a63e9d87aba67ebe5d8380994323a9481e3", cache=join(repo,'.cache')
const modulePin={"name":"saved-menu-product-electron-module-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-product-electron-module-02.json","bytes":5461,"sha256":"73f25437c8ecc76d75c46ff3a51ba354d204156c763cc421633275761dcbe6be","identity":{"dev":"16777234","ino":"526213800","uid":"501","mode":"33152","size":"5461","mtimeNs":"1794065326349284530","ctimeNs":"1794065326349284530"}}
const before=checkedFile(modulePin.path,65536);assert.equal(before.sha256,modulePin.sha256);assert.deepEqual(before.identity,modulePin.identity)
const moduleProof=JSON.parse(before.content),root=moduleProof.roster,owner=moduleProof.rosterIdentity
assert.equal(dirname(root),cache);assert.deepEqual(directoryPin(root,true),owner)
const stagedBody=checkedFile(join(work,'saved-menu-restore-roster-scope-05.json'),65536)
assert.equal(stagedBody.sha256,'aabbd5f581634d29a46f4826540f89ebc0a71eab127a83f0e395feda2f4fe227')
const staged=JSON.parse(stagedBody.content);assert.deepEqual({...process.env},staged.env)
function bound(p){const f=checkedFile(p.path,Math.max(p.bytes,65536),false);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)}
const installedBody=checkedFile(staged.closure.installed.path,65536)
bound(staged.closure.installed)
const packages=JSON.parse(installedBody.content)
const updates=new Map([{"relative":"src/user-raycast-catalog.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts","bytes":23616,"sha256":"b6cec9b26a9c2393957a42970b3feeebc52c7e9838e2298f0b22a6f0a7770222","identity":{"dev":"16777234","ino":"384487730","uid":"501","mode":"33188","size":"23616","mtimeNs":"1794062865489840474","ctimeNs":"1794062865489840474"}},{"relative":"src/user-raycast-desktop-menus.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-desktop-menus.ts","bytes":7762,"sha256":"b92e0fb6c1a802e2b4f7e860010d0724c8a1c1894787d69bec39a5945f9b6d8b","identity":{"dev":"16777234","ino":"393511786","uid":"501","mode":"33188","size":"7762","mtimeNs":"1794062865494861184","ctimeNs":"1794062865494861184"}},{"relative":"src/user-raycast-install.ts","path":"/Users/taowang/projects/tockteam/src/user-raycast-install.ts","bytes":61319,"sha256":"7bbe816879e7d7e3ca39a2a5ab73aeb8f19eae0523647aa4e178c22065622135","identity":{"dev":"16777234","ino":"400078741","uid":"501","mode":"33188","size":"61319","mtimeNs":"1794062101636928666","ctimeNs":"1794062101636928666"}},{"relative":"src/trusted-raycast-artifact-admission.ts","path":"/Users/taowang/projects/tockteam/src/trusted-raycast-artifact-admission.ts","bytes":10918,"sha256":"6e3bd6c0af49f4693cdbf977f504997b59ca383c81851e105be08b04da5ce299","identity":{"dev":"16777234","ino":"176496125","uid":"501","mode":"33188","size":"10918","mtimeNs":"1794059958003880835","ctimeNs":"1794059958003880835"}}].map(pin=>[pin.path,pin]))
const existingInputs=staged.inputs.map(pin=>updates.get(pin.path)??pin)
const compilation=JSON.parse(checkedFile(moduleProof.compileInputs.path,65536).content)
assert.equal(compilation.length,124)
const extraInputs=compilation.filter(pin=>!existingInputs.some(selected=>selected.path===pin.path))

function checkInputs(){
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
 assert.equal(git(['status','--porcelain=v1','--untracked-files=all','-z']).length,0)
 for(const p of [...existingInputs,...extraInputs,...packages.pins,modulePin,moduleProof.module,moduleProof.compileInputs])bound(p)
 for(const a of packages.aliases){assert.equal(fs.readlinkSync(a.path),a.link);assert.equal(realpathSync(a.path),a.targetRoot);assert.deepEqual(full(lstatSync(a.path,{bigint:true})),a.identity)}
}
checkInputs()
const {captureRosterFixture,removeRosterFixture}=await import(pathToFileURL(join(repo,'scripts/user-raycast-roster-saved-state.mjs')).href)
const {createFullSavedMenuFixture}=await import(pathToFileURL(join(work,'saved-menu-comparison-full-recipe-01.mjs')).href)
const {installFixtureMutationWitness}=await import(pathToFileURL(join(work,'saved-menu-fixture-mutation-witness.mjs')).href)
const {createSnapshotDeadlines}=await import(pathToFileURL(join(work,'saved-menu-snapshot-deadlines.mjs')).href)
const {createSnapshotResourceBoundary}=await import(pathToFileURL(join(work,'saved-menu-snapshot-resources.mjs')).href)
const {readSnapshotSystemResources}=await import(pathToFileURL(join(work,'saved-menu-snapshot-system-sampler.mjs')).href)
const fixedParent=directoryPin(cache)
const assertOwner=()=>{assert.deepEqual(directoryPin(cache),fixedParent);assert.deepEqual(directoryPin(root,true),owner)}
assert.deepEqual(captureRosterFixture(root),moduleProof.rosterEmpty)
const ordinary=[
 [fs,fsExports,['mkdirSync','openSync','closeSync','fchmodSync','writeFileSync','fsyncSync','renameSync','unlinkSync','rmdirSync','rmSync','chmodSync']],
 [promises,promiseExports,['mkdir','open','rename','chmod','rm']],
].flatMap(([target,named,keys])=>keys.map(key=>({target,named,key,descriptor:Object.getOwnPropertyDescriptor(target,key)})))
const assertOrdinary=()=>{for(const {target,named,key,descriptor}of ordinary){assert.deepEqual(Object.getOwnPropertyDescriptor(target,key),descriptor);assert.equal(named[key],descriptor.value)}}
const started=Date.now(),deadlines=createSnapshotDeadlines({now:()=>performance.now()})
const resources=createSnapshotResourceBoundary({readResources(){const s=readSnapshotSystemResources(cache);assert.deepEqual(s.failures,[]);return s.values}})
let signal,checks=0,witness,receipt=moduleProof.rosterEmpty,ok=false,failure,cleanupError
const term=()=>{signal??='SIGTERM'},interrupt=()=>{signal??='SIGINT'}
process.on('SIGTERM',term);process.on('SIGINT',interrupt)
const ensureCurrent=()=>{
 assert.equal(signal,undefined);deadlines.check('setup-work');assertOwner()
 if(++checks%128===0)resources.check('setup-work')
}
const emit=value=>console.log(JSON.stringify(value))
try {
 const claimed=saveNew('saved-menu-product-electron-roster-setup-claim-01.json',JSON.stringify({modulePin,root,owner,pid:process.pid,startedAt:new Date(started).toISOString(),oneShot:true},null,2)+'\n')
 resources.check('before-fixture');assertOrdinary()
 emit({phase:'owned-roster-setup-started',claimed,root,pid:process.pid})
 witness=installFixtureMutationWitness({root,rootIdentity:owner,ensureCurrent:assertOwner})
 const {UserRaycastInstall}=await import(pathToFileURL(join(repo,'src/user-raycast-install.ts')).href)
 const {UserRaycastInstallCatalog}=await import(pathToFileURL(join(repo,'src/user-raycast-catalog.ts')).href)
 const fixture=await createFullSavedMenuFixture({createdRoot:root,rootIdentity:owner,UserRaycastInstall,UserRaycastInstallCatalog,ensureCurrent,fixtureIO:witness.fixtureIO})
 await witness.drain()
 const drained=witness.snapshot()
 assert.deepEqual([drained.openDescriptors,drained.openFileHandles,drained.pendingOperations,drained.failed],[0,0,0,false])
 const sealed=witness.sealAndRestore(fixture.fixtureSnapshot)
 receipt=sealed.fixtureSnapshot
 assert.equal(sealed.witness.restored,true);assertOrdinary();assertOwner()
 assert.deepEqual(receipt.totals,{files:25415,directories:329,bytes:3292041188,symlinks:0})
 assert.deepEqual(fixture.privateMetadata,{subtitleRecords:8125,subtitleBytesPerRecord:510,preferenceNamespaces:65,savedMenuRecords:64,valuesVerified:true})
 assert.deepEqual(fixture.keyed.map(row=>row.extensionId),Array.from({length:64},(_,i)=>'benchmark-'+String(i).padStart(3,'0')))
 assert.equal(signal,undefined)
 resources.check('after-seal');deadlines.completeSetup();checkInputs()
 const inv=Buffer.from(JSON.stringify(receipt)+'\n'),inventoryPath=join(work,'saved-menu-product-electron-roster-inventory-01.json')
 assert.ok(inv.length<=16*1024*1024)
 const fd=openSync(inventoryPath,'wx',0o600)
 try{writeFileSync(fd,inv);fsyncSync(fd)}finally{closeSync(fd)}
 const fp=checkedFile(inventoryPath,16*1024*1024,false)
 assert.equal(fp.bytes,inv.length);assert.equal(fp.sha256,hash(inv));assert.equal(Number(fp.identity.mode)&0o7777,0o600)
 const inventory={path:inventoryPath,bytes:fp.bytes,sha256:fp.sha256,identity:fp.identity}
 const rows=resources.snapshots(),min=key=>Math.min(...rows.map(s=>s[key])),max=key=>Math.max(...rows.map(s=>s[key]))
 assert.ok(rows.length>=100&&rows.every(s=>s.passed))
 const terminal=saveNew('saved-menu-product-electron-roster-setup-01.json',JSON.stringify({
   schema:'saved-menu-electron-roster-setup/v1',root,owner,inventory,modulePin,totals:receipt.totals,inventoryEntrySha256:receipt.sha256,resources:{
   checks:rows.length,availableMin:min('availableMemory'),freeMin:min('freeMemory'),diskFreeMin:min('diskFreeBytes'),rssMax:max('rss')},
   privateMetadata:fixture.privateMetadata,witness:sealed.witness,ordinaryBindings:true,setupElapsedMs:Date.now()-started,
   retainedForOneElectronRun:true,appStarted:false,wholeGoalComplete:false},null,2)+'\n')
 ok=true;emit({phase:'owned-roster-setup-terminal',terminal,inventory,root,totals:receipt.totals,elapsedMs:Date.now()-started})
} catch(error) {failure=error}
finally{
 if(!ok)try{
   if(witness){
     await witness.drain()
     const state=witness.snapshot()
     if(!state.restored&&!state.failed)receipt=witness.sealAndRestore(witness.fixtureIO.captureRosterFixture(root)).fixtureSnapshot
     assert.equal(witness.restore(),true);assert.equal(witness.snapshot().failed,false)
   }
   assertOrdinary();assertOwner()
   const removal=removeRosterFixture(root,receipt)
   assert.throws(()=>lstatSync(root),{code:'ENOENT'});emit({phase:'owned-roster-failed-setup-removed',removal})
 }catch(error){cleanupError=error}
 process.off('SIGTERM',term);process.off('SIGINT',interrupt)
}
if(!ok){emit({phase:'owned-roster-setup-refused',failure:String(failure?.stack??failure).slice(0,4200),resource:failure?.record,cleanupError:cleanupError&&String(cleanupError),signal,root});process.exitCode=1}
