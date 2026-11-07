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

const CFG={"head":"256f364dc1103c79feeba7aad7de86f3d83a81bc","lastScope":{"name":"packaged-date-controls-launch-scope-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/packaged-date-controls-launch-scope-03.json","bytes":22138,"sha256":"161019d612989a1d21f4a465b13d48a8cf7844c05fd9956b7711e0b69ff91ef7","identity":{"dev":"16777234","ino":"529010304","uid":"501","mode":"33152","size":"22138","mtimeNs":"1794086329302594299","ctimeNs":"1794086329302594299"}},"module":{"record":{"name":"saved-menu-schedule-electron-module-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-schedule-electron-module-01.json","bytes":4759,"sha256":"234fe942281b80f243378caa38d7691d16f9d615d95cc421c3b0e504fa3a463b","identity":{"dev":"16777234","ino":"529343884","uid":"501","mode":"33152","size":"4759","mtimeNs":"1794087791414403979","ctimeNs":"1794087791414403979"}},"module":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-5044918a-1cb9-4ae9-bb05-2ea7363991d5.noindex/restore.mjs","bytes":563072,"sha256":"206c3c6ea4c53459f2c1da4a6d70658712a7aa535146e19ec645e7f653bc70cd","identity":{"dev":"16777234","ino":"529342702","uid":"501","mode":"33152","size":"563072","mtimeNs":"1794087739932354628","ctimeNs":"1794087791329692007"}},"compileInputs":{"name":"saved-menu-schedule-electron-compile-inputs-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-schedule-electron-compile-inputs-01.json","bytes":53171,"sha256":"31fe14da27ae4587be94da01fa049d963587fcaa25c85ef73c54783c47ed5283","identity":{"dev":"16777234","ino":"529343860","uid":"501","mode":"33152","size":"53171","mtimeNs":"1794087791318213781","ctimeNs":"1794087791318213781"}},"moduleTree":{"name":"saved-menu-schedule-electron-module-tree-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-schedule-electron-module-tree-01.json","bytes":3159,"sha256":"e519c1f29a6009bb66ec23ff4c67e31df6e830d7cfaef6b09e16cda12ec57efc","identity":{"dev":"16777234","ino":"529343885","uid":"501","mode":"33152","size":"3159","mtimeNs":"1794087791420195571","ctimeNs":"1794087791420195571"}},"metafile":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-5044918a-1cb9-4ae9-bb05-2ea7363991d5.noindex/bundle-metafile.json","bytes":93036,"sha256":"63395c6bd85ea0de06f2d6bc42a0a92a6e5baad6afeb95c8850ca58cc32af312","identity":{"dev":"16777234","ino":"529342703","uid":"501","mode":"33188","size":"93036","mtimeNs":"1794087739933106778","ctimeNs":"1794087739933106778"}},"root":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-5044918a-1cb9-4ae9-bb05-2ea7363991d5.noindex","roster":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-9b299c5b-8468-4578-bee7-a9e73fb33f92.noindex","rosterIdentity":{"path":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-9b299c5b-8468-4578-bee7-a9e73fb33f92.noindex","dev":16777234,"ino":529342696,"uid":501,"mode":16832},"sourceCount":124},"setupDriver":{"name":"saved-menu-schedule-electron-fixture-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-schedule-electron-fixture-driver-01.mjs","bytes":14284,"sha256":"1dfbd3eb98b35d597f7154ecc982ce462f71209a71377161eaf5df0fb52e5ad2","identity":{"dev":"16777234","ino":"529345374","uid":"501","mode":"33152","size":"14284","mtimeNs":"1794087835375790775","ctimeNs":"1794087835375790775"}},"mainSha":"f807540ef85069e7fb2c440bc39b4205f7f1248553d3853d0d8f75db42fbb941","packages":[{"role":"baseline","product":"808372d41dd54cd227932095728e6bf25c09529c","packageProof":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-N7mUJS/result.json","bytes":4528,"sha256":"91de175f1f3fbe04964dfa3909d7284cc0a6629c79263ec016bc941095f7d425","identity":{"dev":"16777234","ino":"529010287","uid":"501","mode":"33152","size":"4528","mtimeNs":"1794086293750086505","ctimeNs":"1794086293750086505"}},"native":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-N7mUJS/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node","bytes":1248064,"sha256":"98f9bf88bcbe8eb98819f00299e1bead7ae8ef5bb6a66dd0addf15f39ffc6d9e","identity":{"dev":"16777234","ino":"528717633","uid":"501","mode":"33261","size":"1248064","mtimeNs":"1794086109444204165","ctimeNs":"1794086109444204165"}},"asar":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-N7mUJS/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar","bytes":37198562,"sha256":"1f2983da7e808a6770af978d0c7ef7d574999df35e4cbc482028c84818d302de","identity":{"dev":"16777234","ino":"528717554","uid":"501","mode":"33188","size":"37198562","mtimeNs":"1794086109443629232","ctimeNs":"1794086109443629232"}}},{"role":"candidate","product":"256f364dc1103c79feeba7aad7de86f3d83a81bc","packageProof":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-6sqJpH/result.json","bytes":4548,"sha256":"0f13bcd3fed97dcd2e19f871bfea7532c16d803a79acc0dd965721d16f6d5a8c","identity":{"dev":"16777234","ino":"529343284","uid":"501","mode":"33152","size":"4548","mtimeNs":"1794087770542764879","ctimeNs":"1794087770542764879"}},"native":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-6sqJpH/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node","bytes":1265680,"sha256":"ce60f56f6695e5f70f94a5cea1169e8f3dba165635fd2c1ac17acc0e5668d9d8","identity":{"dev":"16777234","ino":"529050089","uid":"501","mode":"33261","size":"1265680","mtimeNs":"1794087588173626190","ctimeNs":"1794087588173626190"}},"asar":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-6sqJpH/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar","bytes":37198562,"sha256":"96cf68303cf50eee5b0248646e78d6d216aefb559a852a5e724379902acbc3a3","identity":{"dev":"16777234","ino":"529050010","uid":"501","mode":"33188","size":"37198562","mtimeNs":"1794087588173054469","ctimeNs":"1794087588173054469"}}}],"setup":{"phase":"owned-roster-setup-terminal","terminal":{"name":"saved-menu-schedule-electron-roster-setup-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-schedule-electron-roster-setup-01.json","bytes":2580,"sha256":"d06384e7d29ab4e00b63b51512cee6566d03aa6118ec1db7eedf372893bdf8fe","identity":{"dev":"16777234","ino":"529405898","uid":"501","mode":"33152","size":"2580","mtimeNs":"1794088227875991790","ctimeNs":"1794088227875991790"}},"inventory":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-schedule-electron-roster-inventory-01.json","bytes":7026831,"sha256":"fc05056af664b76a07fb87fd10867f43fda22daca07d5ad5f3ed61ab44c838ad","identity":{"dev":"16777234","ino":"529405897","uid":"501","mode":"33152","size":"7026831","mtimeNs":"1794088227866072206","ctimeNs":"1794088227866072206"}},"root":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-9b299c5b-8468-4578-bee7-a9e73fb33f92.noindex","totals":{"files":25415,"directories":329,"bytes":3292041188,"symlinks":0},"elapsedMs":391573}}

import fs from 'node:fs'
const head=CFG.head
const inputPin=(path,limit=65536)=>({path,...checkedFile(path,limit,false)})
const simple=p=>({path:p.path,bytes:p.bytes,sha256:p.sha256,identity:p.identity})
const bound=p=>{
  const found=inputPin(p.path,Math.max(65536,p.bytes))
  assert.deepEqual(found,simple(p))
  return found
}
const read=(p,limit=65536)=>{
  bound(p)
  const file=checkedBytes(p.path,limit)
  assert.deepEqual([file.sha256,file.identity],[p.sha256,p.identity])
  return JSON.parse(file.content)
}
const assertHead=()=>{
  assert.equal(git(['rev-parse','HEAD']).toString().trim(),head)
  assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
}
assertHead()
const oldScopePath=join(repo,'.beads/reports/launcher-saved-menu-signed-batch-comparison/scope/scope.json')
const oldScopeFile=checkedFile(oldScopePath,65536)
assert.equal(oldScopeFile.sha256,'52f87d7d3c25d9e1c3760a965a3795b1e78ec264b2041276ca958bd2732b7f07')
const old=JSON.parse(oldScopeFile.content)
const last=read(CFG.lastScope), lastClosure=read(last.closure)
assert.equal(last.sourceRevision,'808372d41dd54cd227932095728e6bf25c09529c')
assert.equal(lastClosure.head,last.sourceRevision)
assert.equal(lastClosure.paths.length,163)
assert.deepEqual(old.controller,last.controller)
assert.deepEqual(old.worker,last.worker)
const current=(path,limit)=>{
  assert.ok(path.startsWith(repo+'/'))
  const name=path.slice(repo.length+1), pin=inputPin(path,limit)
  assert.equal(pin.sha256,hash(git(['show',head+':'+name],Math.max(limit??65536,1048576))))
  return pin
}
const changed=new Set(git(['diff','--name-only',last.sourceRevision+'..'+head]).toString().trim().split('\n'))
const launchPaths=lastClosure.paths.map(p=>changed.has(p.path.slice(repo.length+1))?current(p.path):bound(p))
const closure=saveNew('saved-menu-schedule-electron-launch-closure-01.json',JSON.stringify({head,paths:launchPaths})+'\n')
const plan=read(CFG.module.record), setup=read(CFG.setup.terminal), moduleTree=read(CFG.module.moduleTree)
const compile=read(CFG.module.compileInputs)
assert.equal(compile.length,124)
assert.deepEqual(setup.modulePin,CFG.module.record)
assert.deepEqual(setup.inventory,CFG.setup.inventory)
assert.deepEqual(setup.totals,{files:25415,directories:329,bytes:3292041188,symlinks:0})
assert.equal(setup.retainedForPairedSignedRuns,true)
assert.equal(plan.head,head)
assert.deepEqual(plan.module,CFG.module.module)
assert.deepEqual(plan.compileInputs,CFG.module.compileInputs)
assert.deepEqual(plan.packageProof,CFG.packages[0].packageProof)
assert.deepEqual(plan.metafile,CFG.module.metafile)
const shared=[CFG.module.record,CFG.setup.terminal,CFG.setup.inventory,CFG.module.moduleTree,CFG.module.compileInputs,
  CFG.module.metafile,CFG.module.module,CFG.setupDriver,closure]
const codeFiles=[old.controller,old.worker,old.lifecycleModule,old.cleanupModule,old.fixtureCustody,old.resourceBoundary,old.resourceSampler,
  old.codePins.find(p=>p.path===old.node),
  current(old.proofModule.path),current(join(repo,'scripts/raycast-saved-menu-restore-proof-scene.mjs')),
  current(join(repo,'tests/raycast-packaged-desktop-proof.test.ts'))].map(bound)
const named=path=>{const v=codeFiles.find(p=>p.path===path);assert.ok(v);return v}
const resources=await import(pathToFileURL(old.resourceBoundary.path).href)
const sampler=await import(pathToFileURL(old.resourceSampler.path).href)
const custody=await import(pathToFileURL(old.fixtureCustody.path).href)
const guard=resources.createSnapshotResourceBoundary({readResources(){
  const data=sampler.readSnapshotSystemResources(plan.roster)
  assert.deepEqual(data.failures,[])
  return data.values
}})
const inventory=read(CFG.setup.inventory,16*1024*1024)
assert.equal(inventory.root,plan.roster)
assert.equal(inventory.sha256,setup.inventoryEntrySha256)
const currentBytes=new Map()
for(const row of inventory.entries){
  if(row.kind!=='file'||row.path.endsWith('/selection.json'))continue
  const key=row.path.match(/^catalog\/([0-9a-f]{64})\/current\//u)?.[1]
  if(key)currentBytes.set(key,(currentBytes.get(key)??0)+row.bytes)
}
assert.equal(currentBytes.size,64)
const fixtureSizes={menuBundles:currentBytes.size,smallestBundleBytes:Math.min(...currentBytes.values()),largestBundleBytes:Math.max(...currentBytes.values())}
assert.ok(fixtureSizes.smallestBundleBytes>=12*1024**2)
assert.ok(fixtureSizes.largestBundleBytes<=16*1024**2)
const frozen=checkedFile(join(repo,'.beads/reports/launcher-saved-menu-signed-batch-comparison/evidence/terminal.json'),65536)
assert.equal(frozen.sha256,'2cbb96b17d7ced2c419243c0d223a28cc1ef15fc4400cafb6da667ca549f526c')
const priorWires=JSON.parse(frozen.content).result.measurement.buttons
assert.equal(priorWires.length,64)
const project=rows=>rows.map(row=>[row.title,row.wireSha256]).sort(([a],[b])=>a.localeCompare(b))
const {runPackagedAppProof}=await import(pathToFileURL(old.controller.path).href)
const parent=join(repo,'.cache')
const originalEnvironment={...process.env}
const runs=[]
function checkInputs(){
  assertHead()
  for(const p of [...codeFiles,...launchPaths,...compile,...shared])bound(p)
}
function compareFixture(){
  assert.deepEqual(custody.captureRosterFixture(plan.roster),inventory)
  assert.deepEqual(custody.captureRosterFixture(plan.root),moduleTree)
}
async function runRole(row){
  assertHead()
  const {role,product,packageProof}=row
  assert.ok(role==='baseline'||role==='candidate')
  const pkg=read(packageProof)
  assert.equal(pkg.built,true);assert.equal(pkg.signatureVerified,true);assert.equal(pkg.installed,false)
  assert.equal(pkg.inspection.main.sha256,CFG.mainSha)
  assert.equal(pkg.inspection.nativeSha256,row.native.sha256)
  assert.deepEqual(bound(row.asar).sha256,pkg.inspection.asarSha256)
  const native=bound(row.native),exe=inputPin(pkg.executable,128*1024*1024)
  assert.equal(native.path,join(pkg.privateApp,'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node'))
  const root=fs.mkdtempSync(join(parent,'raycast-saved-menu-schedule-supervision.noindex-')),temporary=join(root,'tmp')
  directoryPin(root,true);fs.mkdirSync(temporary,{mode:0o700})
  const scope={schema:old.schema,root,rootIdentity:full(lstatSync(root,{bigint:true})),parent,parentIdentity:full(lstatSync(parent,{bigint:true})),
    sourceRevision:head,signedProduct:product,role,node:old.node,controller:old.controller,worker:old.worker,proofModule:named(old.proofModule.path),
    lifecycleModule:old.lifecycleModule,cleanupModule:old.cleanupModule,packageProof,
    appArgs:['--main-display-authorized','--package-proof='+packageProof.path,'--package-proof-sha256='+packageProof.sha256,
      '--saved-menu-restore-only','--saved-menu-restore-module='+plan.module.path,'--saved-menu-restore-module-sha256='+plan.module.sha256],
    codePins:[...codeFiles,...shared.map(simple),simple(packageProof),simple(row.asar),native,exe],
    environment:{...originalEnvironment,TMPDIR:temporary},consumerRootKind:old.consumerRootKind,moduleRecord:CFG.module.record,setup:CFG.setup.terminal,setupToolExit:0,
    inventory:CFG.setup.inventory,moduleReceipt:CFG.module.moduleTree,compileInputs:CFG.module.compileInputs,metafile:CFG.module.metafile,setupDriver:CFG.setupDriver,
    launchClosure:closure,fixtureCustody:old.fixtureCustody,resourceBoundary:old.resourceBoundary,resourceSampler:old.resourceSampler,limits:old.limits,resources:old.resources,
    expected:{...old.expected,addonSha256:pkg.inspection.nativeSha256,asarSha256:pkg.inspection.asarSha256,bundleSha256:pkg.bundle.sha256,appPath:pkg.privateApp,appExecutable:pkg.executable},
    authority:{...old.authority,sameFixtureInTwoSequentialSignedRuns:true}
  }
  assert.equal(scope.limits.starts,1)
  const scopePin=saveNew('saved-menu-schedule-electron-'+role+'-scope-01.json',JSON.stringify(scope,null,2)+'\n')
  const sample=guard.check('before-'+role+'-launch')
  const beforeSecurity=execFileSync('/bin/ps',['-axo','comm='],{encoding:'utf8',timeout:5000,maxBuffer:1048576})
  assert.ok(!beforeSecurity.split('\n').some(name=>name.trim().split('/').at(-1)==='SecurityAgent'))
  const claim=saveNew('saved-menu-schedule-electron-'+role+'-claim-01.json',JSON.stringify({role,scope:scopePin,sample,product,oneStart:true,inactive:true,wholeGoalComplete:false},null,2)+'\n')
  console.log(JSON.stringify({phase:'paired-signed-restore-starting',role,root,scopePin,claim}))
  process.env.TMPDIR=temporary
  let supervisor
  try {supervisor=await runPackagedAppProof(scopePin)}
  finally {
    if(originalEnvironment.TMPDIR===undefined)delete process.env.TMPDIR
    else process.env.TMPDIR=originalEnvironment.TMPDIR
  }
  const sup=read(supervisor)
  assert.equal(sup.verificationProcessComplete,true)
  assert.equal(sup.stopped,true)
  assert.deepEqual(sup.closeResult,{code:0,signal:null})
  assert.equal(sup.lastPhase.phase,'terminal')
  assert.match(sup.consumerRoot,/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  const path=join(sup.consumerRoot,'result.json'),consumer=inputPin(path,128*1024)
  assert.equal(sup.lastPhase.result,path)
  const app=read(consumer,128*1024)
  for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true)
  for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','captures','errors','failedRequests'])assert.deepEqual(app[key],[])
  assert.equal(app.securityAgentAppeared,false)
  assert.equal(app.sourceRevision,head)
  assert.equal(app.packageProof.asarSha256,scope.expected.asarSha256)
  assert.equal(app.packageProof.nativeSha256,scope.expected.addonSha256)
  assert.equal(app.packageProof.bundle.sha256,scope.expected.bundleSha256)
  assert.equal(app.sessions.length,1)
  const [session]=app.sessions
  assert.equal(session.cleanQuit,true);assert.deepEqual(session.normalExit,{code:0,signal:null})
  assert.equal(session.args[0],'--use-mock-keychain')
  assert.equal(session.focus.focusedWindowCount,0)
  assert.equal(session.nativeLoad.performed,false)
  assert.equal(session.placement.armedBeforeWindows,true)
  assert.ok(session.placement.windows.length>0&&session.placement.windows.every(w=>w.focusable===false&&w.primaryDisplayId===w.displayId))
  const main=app.savedMenuRestore,m=main.result
  assert.equal(main.succeeded,true);assert.equal(main.pid,session.rootPid)
  assert.equal(main.executable,scope.expected.appExecutable)
  assert.equal(main.moduleSha256,plan.module.sha256)
  assert.equal(main.sha256,scope.expected.addonSha256)
  assert.equal(main.abiVersion,scope.expected.nativeAbi)
  assert.equal(main.appProfileHadNoInstallationMarkers,true)
  assert.equal(main.arch,scope.expected.arch);assert.equal(main.platform,scope.expected.platform);assert.equal(main.type,scope.expected.type)
  for(const key of ['electron','node','v8','modules','napi'])assert.equal(main.versions[key],scope.expected.versions[key])
  assert.equal(m.restored,true);assert.equal(m.buttons.length,64)
  assert.ok(m.buttons.every(button=>button.closeAttempts===1))
  assert.deepEqual(m.callbacks,{clicks:0,tracking:0,open:0,send:0})
  assert.deepEqual(project(m.buttons),project(priorWires))
  assert.deepEqual(m.timing.nativeBatches.map(batch=>batch.jobs),scope.expected.nativeBatchSizes)
  assert.ok(m.timing.nativeBatches.every(batch=>Number.isFinite(batch.ms)&&batch.ms>=0))
  assert.ok(m.timing.nativeBatchMs<=m.timing.checkedBeforePublicationMs)
  assert.ok(Math.abs(m.timing.checkedBeforePublicationMs+m.timing.publicationMs-m.timing.finalMs)<0.01)
  assert.deepEqual(m.resources.map(sample=>sample.stage),['before-restore','before-native-create','after-teardown'])
  assert.ok(m.resources.every(sample=>sample.passed&&sample.availableMemory>=4*1024**3&&sample.freeMemory>=512*1024**2&&sample.rss<=2*1024**3&&sample.diskFreeBytes>=12*1024**3))
  assert.equal(app.processTree.some(process=>/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(process.command)),false)
  for(const log of sup.logs)assert.equal(checkedFile(log.path,65536,false).bytes,log.observedBytes)
  const result={role,product,scopePin,claim,supervisor,consumer,appRoot:sup.consumerRoot,appOwner:directoryPin(sup.consumerRoot,true),supervisorRoot:root,supervisorOwner:directoryPin(root,true),
    timings:{restoreMs:m.wallMs,finalMs:m.timing.finalMs,eventLoopGapMs:m.maxEventLoopGapThroughTeardownMs,checkedBeforePublicationMs:m.timing.checkedBeforePublicationMs,
      closeMs:m.closeLoopMs,nativeConstructorMs:m.buttons.reduce((sum,button)=>sum+button.constructorMs,0),nativeUpdateMs:m.buttons.reduce((sum,button)=>sum+button.updateMs,0),nativeBatchMs:m.timing.nativeBatchMs,publicationMs:m.timing.publicationMs,nativeBatches:m.timing.nativeBatches},
    buttons:m.buttons.map(button=>({title:button.title,wireSha256:button.wireSha256,closeAttempts:button.closeAttempts})),callbacks:m.callbacks,appExit:session.normalExit,workerExit:sup.closeResult,
    handledDesktopIpcRejectionObserved:session.output.includes('Desktop IPC sender is unavailable')}
  const receipt=saveNew('saved-menu-schedule-electron-'+role+'-terminal-01.json',JSON.stringify(result,null,2)+'\n')
  console.log(JSON.stringify({phase:'paired-signed-restore-role-finished',role,receipt,timings:result.timings}))
  return {receipt,...result}
}
let failure
try{
  checkInputs()
  guard.check('before-paired-fixture-admission')
  compareFixture()
  for(const row of CFG.packages){
    runs.push(await runRole(row))
    checkInputs()
    guard.check('before-'+row.role+'-fixture-recheck')
    compareFixture()
  }
  assert.deepEqual(runs.map(row=>row.role),['baseline','candidate'])
  assert.deepEqual(project(runs[0].buttons),project(runs[1].buttons))
}catch(error){
  failure=String(error?.stack??error).slice(0,8000)
}
const passed=runs.length===2&&!failure
const pair={schema:'tockteam-saved-menu-schedule-signed-pair/v1',head,plan:CFG.module.record,setup:CFG.setup.terminal,
  roster:{path:plan.roster,identity:plan.rosterIdentity,inventory:CFG.setup.inventory},module:{path:plan.root,identity:directoryPin(plan.root,true),inventory:CFG.module.moduleTree},
  roles:runs.map(({buttons,...row})=>row),fixtureSizes,identical64PlaceholderWires:passed,resources:guard.snapshots(),failure,passed,wholeGoalComplete:false}
const receipt=saveNew('saved-menu-schedule-electron-pair-01.json',JSON.stringify(pair,null,2)+'\n')
console.log(JSON.stringify({phase:'paired-signed-restore-terminal',receipt,passed,failure,comparison:runs.map(({role,timings})=>({role,timings}))}))
if(!passed)process.exitCode=1
