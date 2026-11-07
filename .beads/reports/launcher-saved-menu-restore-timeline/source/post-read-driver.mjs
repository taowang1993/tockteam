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

const CFG={"terminal":{"name":"saved-menu-timeline-electron-terminal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-timeline-electron-terminal-01.json","bytes":11657,"sha256":"c486008cb6746060b95553b874383bf656ba855a5db2bbf8433225affd6b1694","identity":{"dev":"16777234","ino":"529474819","uid":"501","mode":"33152","size":"11657","mtimeNs":"1794089585500802495","ctimeNs":"1794089585500802495"}},"native":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-6sqJpH/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node","bytes":1265680,"sha256":"ce60f56f6695e5f70f94a5cea1169e8f3dba165635fd2c1ac17acc0e5668d9d8","identity":{"dev":"16777234","ino":"529050089","uid":"501","mode":"33261","size":"1265680","mtimeNs":"1794087588173626190","ctimeNs":"1794087588173626190"}}}

import {createRequire,registerHooks} from 'node:module'
const head='1ee66ff67ebc642fa72f67400d3e7b6de1f2f49a'
const proof=checkedFile(CFG.terminal.path,65536)
assert.equal(proof.sha256,CFG.terminal.sha256)
const completed=JSON.parse(proof.content)
assert.equal(completed.passed,true)
assert.equal(completed.head,head)
assert.equal(completed.roles.length,1)
const [role]=completed.roles
const supervisor=checkedFile(role.supervisor.path,65536)
assert.equal(supervisor.sha256,role.supervisor.sha256)
const retired=JSON.parse(supervisor.content)
assert.equal(retired.stopped,true);assert.equal(retired.verificationProcessComplete,true)
assert.deepEqual(retired.closeResult,{code:0,signal:null})
const {path:root,identity,inventory:inventoryPin}=completed.roster
assert.equal(dirname(root),join(repo,'.cache'))
assert.match(basename(root),/^tockteam-user-raycast-roster-[a-f0-9-]{36}\.noindex$/u)
assert.deepEqual(directoryPin(root,true),identity)
const inventoryBytes=checkedBytes(inventoryPin.path,16*1024*1024)
assert.equal(inventoryBytes.sha256,inventoryPin.sha256)
const inventory=JSON.parse(inventoryBytes.content)
assert.equal(inventory.root,root)
const checkout=()=>{
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
 assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
}
checkout()
const imported=async(path,sha)=>{
 const before=checkedFile(path,65536);assert.equal(before.sha256,sha)
 const out=await import(pathToFileURL(path).href)
 const after=checkedFile(path,65536);assert.equal(after.sha256,sha)
 assert.deepEqual(before.identity,after.identity)
 return out
}
const {captureRosterFixture}=await imported(join(repo,'scripts/user-raycast-roster-saved-state.mjs'),'0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const {createSnapshotResourceBoundary}=await imported(join(work,'saved-menu-snapshot-resources.mjs'),'c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28')
const {readSnapshotSystemResources}=await imported(join(work,'saved-menu-snapshot-system-sampler.mjs'),'57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed')
const resource=createSnapshotResourceBoundary({readResources(){
 const sample=readSnapshotSystemResources(root);assert.deepEqual(sample.failures,[]);return sample.values
}})
resource.check('before-post-read-inventory')
assert.deepEqual(captureRosterFixture(root),inventory)
const ids=inventory.entries.flatMap(row=>row.kind==='directory'?row.path.match(/^catalog\/([a-f0-9]{64})\/current$/u)?.slice(1)??[]:[]).sort()
assert.equal(ids.length,64);assert.equal(new Set(ids).size,64)
const addonBefore=checkedFile(CFG.native.path,8*1024*1024,false)
assert.equal(addonBefore.sha256,CFG.native.sha256)
assert.equal(addonBefore.sha256,'ce60f56f6695e5f70f94a5cea1169e8f3dba165635fd2c1ac17acc0e5668d9d8')
const addon=createRequire(join(repo,'package.json'))(CFG.native.path)
assert.equal(addon.abiVersion,6);assert.equal(typeof addon.readSavedMenuBatch,'function')
const changes={
 'src/user-raycast-bundle-files.ts':[
  ['if (!entry.plan.frames.every(currentEntry)) return','if (!$timeline.span("file-revisions", () => entry.plan.frames.every(currentEntry))) return'],
  ['return completeBundle(entry.plan, entry.bytes)','return $timeline.span("selection-and-directories", () => completeBundle(entry.plan, entry.bytes))'],
 ],
 'src/user-raycast-install.ts':[
  ['return installs.map((install, index) => install?.snapshotSavedMenu(() => bundles[index]))','return installs.map((install, index) => $timeline.span("install-snapshots", () => install?.snapshotSavedMenu(() => bundles[index])))'],
 ],
 'src/user-raycast-catalog.ts':[
  ['try { return { id, install: this.installation(id) } }','try { return { id, install: $timeline.span("catalog-membership", () => this.installation(id)) } }'],
  ['if (snapshot) this.assertNamespace(member.id, snapshot)','if (snapshot) $timeline.span("catalog-namespace", () => this.assertNamespace(member.id, snapshot))'],
 ],
}
const once=(source,before,after)=>{
 assert.equal(source.split(before).length,2,before)
 return source.replace(before,after)
}
const key=Symbol.for('tockteam.saved-menu.timeline.post-read')
assert.equal(globalThis[key],undefined)
const names=['catalog-membership','native-read','file-revisions','selection-and-directories','install-snapshots','catalog-namespace']
const declarations=new Map()
const pins=[]
for(const [name,edits] of Object.entries(changes)){
 const path=join(repo,name), original=checkedFile(path,65536)
 assert.equal(original.sha256,hash(git(['show',head+':'+name])))
 let source=original.content.toString()
 for(const [before,after] of edits)source=once(source,before,after)
 const projected='const $timeline=globalThis[Symbol.for("tockteam.saved-menu.timeline.post-read")]\n'+source
 declarations.set(pathToFileURL(path).href,projected)
 pins.push({name,path,bytes:original.bytes,sha256:original.sha256,identity:original.identity,projectedSha256:hash(projected)})
}
let active
globalThis[key]=Object.freeze({span(name,operation){
 const start=performance.now()
 try{return operation()}
 finally {
  if(active){
   const end=performance.now(), row=active.spans[name]
   assert.ok(row&&row.calls<64)
   row.ms+=end-start;row.calls++
   if(name==='native-read')active.lastNativeEnd=end
  }
 }
}})
const seen=new Set()
const hook=registerHooks({load(url,context,nextLoad){
 const prior=nextLoad(url,context), patched=declarations.get(url)
 if(patched===undefined)return prior
 assert.ok(!seen.has(url))
 seen.add(url)
 return {...prior,format:'module-typescript',source:patched}
}})
let Catalog
try{
 ;({UserRaycastInstallCatalog:Catalog}=await import(pathToFileURL(join(repo,'src/user-raycast-catalog.ts')).href))
}finally{hook.deregister()}
assert.equal(seen.size,3)
const catalog=new Catalog({root:join(root,'catalog'),legacyRoot:join(root,'legacy')})
const rows=[]
for(let index=0;index<3;index++){
 resource.check('before-post-read-round-'+index)
 active={spans:Object.fromEntries(names.map(name=>[name,{ms:0,calls:0}]))}
 const started=performance.now()
 const saved=[...catalog.finalSavedMenuSnapshots(ids,jobs=>{
   assert.equal(jobs.length,8)
   return globalThis[key].span('native-read',()=>addon.readSavedMenuBatch(jobs))
 })]
 const ended=performance.now(), {spans,lastNativeEnd}=active
 active=undefined
 assert.equal(saved.length,64)
 assert.deepEqual(saved.map(row=>row.id),ids)
 const titles=saved.map(({snapshot})=>{
  assert.equal(snapshot.enabled,true);assert.equal(snapshot.error,undefined)
  assert.equal(snapshot.records.length,1)
  assert.equal(typeof snapshot.records[0].button?.title,'string')
  return snapshot.records[0].button.title
 }).sort()
 assert.deepEqual(titles,Array.from({length:64},(_,i)=>'Saved benchmark-'+String(i).padStart(3,'0')))
 for(const [name,value] of Object.entries(spans))assert.equal(value.calls,name==='native-read'?8:64,name)
 const postNativeMs=ended-lastNativeEnd
 const namesAfter=['file-revisions','selection-and-directories','install-snapshots','catalog-namespace']
 const measuredAfter=namesAfter.reduce((sum,name)=>sum+spans[name].ms,0)
 assert.ok(measuredAfter<=postNativeMs+1e-6)
 rows.push({index,finalCatalogMs:ended-started,postNativeMs,unattributedPostNativeMs:postNativeMs-measuredAfter,spans})
 await new Promise(resolve=>setImmediate(resolve))
}
delete globalThis[key]
checkout()
for(const p of pins){
 const after=checkedFile(p.path,65536,false)
 assert.deepEqual([after.bytes,after.sha256,after.identity],[p.bytes,p.sha256,p.identity])
}
assert.deepEqual(checkedFile(CFG.native.path,8*1024*1024,false),addonBefore)
resource.check('after-post-read-rounds')
assert.deepEqual(captureRosterFixture(root),inventory)
const median=nums=>[...nums].sort((a,b)=>a-b)[1]
const medians={finalCatalogMs:median(rows.map(row=>row.finalCatalogMs)),postNativeMs:median(rows.map(row=>row.postNativeMs)),
 spans:Object.fromEntries(names.map(name=>[name,median(rows.map(row=>row.spans[name].ms))]))}
const result=saveNew('saved-menu-timeline-post-read-01.json',JSON.stringify({schema:1,head,signedTrace:CFG.terminal,native:CFG.native,
 sourcePins:pins,roster:inventoryPin,immutableFixture:true,bundles:64,batchLimit:8,rounds:rows,medians,checks:resource.snapshots(),
 scope:'Staged Node final catalog read, actual native checked reads, no menu creation or command execution',wholeGoalComplete:false},null,2)+'\n')
console.log(JSON.stringify({phase:'post-read-attribution-completed',result,medians,immutableFixture:true}))
