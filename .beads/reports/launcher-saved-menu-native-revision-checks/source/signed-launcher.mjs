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

import { mkdirSync, mkdtempSync } from 'node:fs'
const cfg={"head":"dbc9f6dd1ba45156c52df7b807d08d6aaca6a182","role":"product","product":{"packageProof":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/result.json","bytes":3188,"sha256":"582fd6a7fcb11d8d7c38904fdf1406ca4f718940fedc743b2d5a6c566d208dc5","identity":{"dev":"16777234","ino":"536009344","uid":"501","mode":"33152","size":"3188","mtimeNs":"1794124535642147426","ctimeNs":"1794124535642147426"}},"signingReceipt":{"name":"saved-menu-revision-product-package-signing-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-package-signing-01.json","bytes":2837,"sha256":"4765b9bea9185d34c1976923bd6ef6ca07d840dafedef99789b5d4309182a517","identity":{"dev":"16777234","ino":"536009343","uid":"501","mode":"33152","size":"2837","mtimeNs":"1794124535636999132","ctimeNs":"1794124535636999132"}},"bundle":{"schemaVersion":1,"sha256":"73626d9d5b3c8a4bb29b93a09d49e3733e8964ab78d4b380e36c330fb31c427b","files":233157,"directories":41012,"symlinks":18845,"bytes":3102074952},"app":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app","sourceHead":"dbc9f6dd1ba45156c52df7b807d08d6aaca6a182"},"otherApp":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-9yqRhn/output/mac-arm64/TockTeam Desktop.app","controlHead":"b5b13a45380f78abbaa9f20ac842ef678a540d5a","controlProof":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-9yqRhn/result.json","bytes":3176,"sha256":"fd2dfeb133cabd9728292f42a8d2e62ed96cfb6d9a59d599f374016e53fee08a","identity":{"dev":"16777234","ino":"535359632","uid":"501","mode":"33152","size":"3176","mtimeNs":"1794118014804693507","ctimeNs":"1794118014804693507"}},"controlNativeSha256":"387ed1bedaf7b0fd49688f7729807b27e058ddd3d1fb01a2e1ac02ad0588be21","controlApp":{"path":"/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-production-width/evidence/product-app.json","bytes":49182,"sha256":"067791197e6e676a10db8e344168ab7b8ec53961c74507690d336e86b8b3442d","identity":{"dev":"16777234","ino":"535363578","uid":"501","mode":"33152","size":"49182","mtimeNs":"1794118400402186949","ctimeNs":"1794118400402186949"}},"controlSupervisor":{"path":"/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-production-width/evidence/product-supervisor.json","bytes":14070,"sha256":"b7ee54f760e9988ea1d92c5eeb0456edf6d33a937454f0a42d8f2670aebc131b","identity":{"dev":"16777234","ino":"535363579","uid":"501","mode":"33152","size":"14070","mtimeNs":"1794118400402538371","ctimeNs":"1794118400402538371"}},"static":{"inspection":{"name":"saved-menu-revision-product-package-static-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-package-static-01.json","bytes":6848,"sha256":"f71afc32a4e73d90a6f48d77cab5d5723534b4f0bd540777045e713016822e3d","identity":{"dev":"16777234","ino":"536009197","uid":"501","mode":"33152","size":"6848","mtimeNs":"1794124277440858787","ctimeNs":"1794124277440858787"}},"build":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/build-result.json","bytes":2879,"sha256":"e84a5735f4a324b149ff163f01046959450424c6d3bc069411fe6de632d880ec","identity":{"dev":"16777234","ino":"536008351","uid":"501","mode":"33152","size":"2879","mtimeNs":"1794122993972264392","ctimeNs":"1794122993972264392"}},"app":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app","archive":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar","bytes":37203171,"sha256":"e3a004aa5f2718267932e3e37d17bfac7ede0e4d02c5a49d76ebc312563f5b90","identity":{"dev":"16777234","ino":"535715689","uid":"501","mode":"33188","size":"37203171","mtimeNs":"1794122928655151926","ctimeNs":"1794122928655151926"}},"native":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node","bytes":1331456,"sha256":"d1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f","identity":{"dev":"16777234","ino":"535715769","uid":"501","mode":"33261","size":"1331456","mtimeNs":"1794122928655889439","ctimeNs":"1794122928655889439"}},"main":{"path":"dist/main.js","bytes":4476292,"sha256":"c04a9fd3126008af6e95a7c2cb44376f360523a247a2e9fc09274c2ebe93fb2b","unpacked":false},"counts":{"files":3895,"links":0,"directories":384,"firstParty":152,"dependencies":3743},"topology":{"files":233148,"directories":41003,"aliases":18845,"bytes":2968353250}},"runtimeMatch":{"name":"saved-menu-revision-product-package-runtime-match-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-package-runtime-match-01.json","bytes":1678,"sha256":"fa84a4b82d25cde1e75837ddfc26e6a5d9070951c58d6bcc29d344372cbba549","identity":{"dev":"16777234","ino":"536009418","uid":"501","mode":"33152","size":"1678","mtimeNs":"1794124724754784419","ctimeNs":"1794124724754784419"}},"module":{"record":{"name":"saved-menu-revision-product-module-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-module-01.json","bytes":5480,"sha256":"c67eae4084ff5fda10147005b7c03934c3d04458d58e5e6049ffd80bb7547d21","identity":{"dev":"16777234","ino":"535655068","uid":"501","mode":"33152","size":"5480","mtimeNs":"1794122183434131194","ctimeNs":"1794122183434131194"}},"module":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-d9681b26-e418-4820-93ce-52c3492938a9.noindex/restore.mjs","bytes":569940,"sha256":"ca51797295550712cd41c627105ea3082ffc295c318fb78ef4d6bdad711beaa4","identity":{"dev":"16777234","ino":"535655064","uid":"501","mode":"33152","size":"569940","mtimeNs":"1794122183290280550","ctimeNs":"1794122183331204403"}},"compileInputs":{"name":"saved-menu-revision-product-compile-inputs-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-compile-inputs-01.json","bytes":53172,"sha256":"8d36f117b4bd9faaea8ac4e443d7c674c29e4f18a54446386ba63071197dd1e4","identity":{"dev":"16777234","ino":"535655067","uid":"501","mode":"33152","size":"53172","mtimeNs":"1794122183327235916","ctimeNs":"1794122183327235916"}},"moduleTree":{"name":"saved-menu-revision-product-module-tree-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-module-tree-01.json","bytes":3159,"sha256":"21d4c976ef302ea19b09496f3602a8018acfe02ada33d451e09b8531704217f4","identity":{"dev":"16777234","ino":"535655069","uid":"501","mode":"33152","size":"3159","mtimeNs":"1794122183438745067","ctimeNs":"1794122183438745067"}},"metafile":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-d9681b26-e418-4820-93ce-52c3492938a9.noindex/bundle-metafile.json","bytes":93287,"sha256":"52e63f4b454b7ad43ba7ba3c875bf25e42ae1d96cb5f9e0f55dda4c19b8f9965","identity":{"dev":"16777234","ino":"535655065","uid":"501","mode":"33188","size":"93287","mtimeNs":"1794122183290430052","ctimeNs":"1794122183290430052"}},"root":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-d9681b26-e418-4820-93ce-52c3492938a9.noindex","roster":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-74c27e7b-ff1a-41de-b544-40c300818e4e.noindex","rosterIdentity":{"path":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-74c27e7b-ff1a-41de-b544-40c300818e4e.noindex","dev":16777234,"ino":535655058,"uid":501,"mode":16832},"sourceCount":124,"moduleDriver":{"name":"launcher-saved-menu-revision-product-module-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-revision-product-module-driver-01.mjs","bytes":19570,"sha256":"ab07dd9797298e91ec8ebca2d6d3393c75f3a4fde9310f88bbe399cffc94e97a","identity":{"dev":"16777234","ino":"535655056","uid":"501","mode":"33152","size":"19570","mtimeNs":"1794122183119921226","ctimeNs":"1794122183119921226"}}},"moduleDriver":{"name":"launcher-saved-menu-revision-product-module-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-revision-product-module-driver-01.mjs","bytes":19570,"sha256":"ab07dd9797298e91ec8ebca2d6d3393c75f3a4fde9310f88bbe399cffc94e97a","identity":{"dev":"16777234","ino":"535655056","uid":"501","mode":"33152","size":"19570","mtimeNs":"1794122183119921226","ctimeNs":"1794122183119921226"}},"fixtureDriver":{"name":"launcher-saved-menu-revision-product-fixture-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-revision-product-fixture-driver-01.mjs","bytes":14277,"sha256":"82bab0af6515b6ee908a8ec5793da14ad4a8433288e484e424f1ad04d84dd090","identity":{"dev":"16777234","ino":"535655086","uid":"501","mode":"33152","size":"14277","mtimeNs":"1794122202872439390","ctimeNs":"1794122202872439390"}},"setup":{"name":"saved-menu-revision-product-roster-setup-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-roster-setup-01.json","bytes":2575,"sha256":"fb19321fd66613811d49eb793b1ab2f6bc6f9cfa0de460462199ec8cea59178e","identity":{"dev":"16777234","ino":"535715041","uid":"501","mode":"33152","size":"2575","mtimeNs":"1794122612182743905","ctimeNs":"1794122612182743905"}}}
const pin=(path,limit=65536)=>({path,...checkedFile(path,limit,false)})
const bare=p=>({path:p.path,bytes:p.bytes,sha256:p.sha256,identity:p.identity})
const bound=p=>{const f=pin(p.path,Math.max(65536,p.bytes));assert.deepEqual(f,bare(p));return f}
const read=(p,limit=Math.max(65536,p.bytes))=>{bound(p);return JSON.parse(checkedBytes(p.path,limit).content)}
const head=()=>{
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head)
 assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
}
head()
const oldPath=join(repo,'.beads/reports/launcher-saved-menu-catalog-admission/signed/scope.json')
const old=JSON.parse(checkedBytes(oldPath,65536).content)
assert.equal(old.schema,'raycast-packaged-app-launch/v1')
assert.equal(old.consumerRootKind,'uninstalled-private-copy')
assert.equal(old.signedProduct,'151a39e32139e97ea4c98c9a6509500cb04d10a7')
assert.ok(old.authority.ownInactiveApp&&old.authority.mockKeychainFirst&&old.authority.preEntryPlacement&&old.authority.stopOnNewSecurityAgent)
assert.equal(old.authority.maxShortLivedAppOwnedStatusItems,64)
assert.deepEqual(old.expected.nativeBatchSizes,[8,8,8,8,8,8,8,8])
assert.equal(old.resources.freeMin,512*1024*1024)
const control=read(cfg.controlApp,256*1024)
const priorExit=read(cfg.controlSupervisor,256*1024)
assert.equal(control.sourceRevision,cfg.controlHead)
assert.equal(control.checksPassed,true)
assert.equal(control.cleanupPassed,true)
assert.equal(control.sessions.length,1)
assert.deepEqual(control.sessions[0].normalExit,{code:0,signal:null})
assert.equal(control.packageProof.nativeSha256,cfg.controlNativeSha256)
assert.ok(priorExit.stopped&&priorExit.verificationProcessComplete)
assert.deepEqual(priorExit.closeResult,{code:0,signal:null})
const matching=read(cfg.runtimeMatch)
assert.equal(matching.head,cfg.head)
assert.equal(matching.package,cfg.product.app)
assert.deepEqual(matching.matchedRoots.map(row=>row.path),['dsh-runtime','node-runtime','bin','lib'])
const plan=read(cfg.module.record)
assert.equal(plan.head,cfg.head)
assert.deepEqual(plan.comparisonBaselinePackageProof,cfg.controlProof)
assert.equal(plan.restoreCalled,false)
assert.ok(cfg.role==='product'||cfg.role==='control')
assert.deepEqual(directoryPin(plan.roster,true),plan.rosterIdentity)
const setup=bound(cfg.setup)
const seeded=read(setup)
assert.equal(seeded.root,plan.roster);assert.deepEqual(seeded.owner,plan.rosterIdentity)
assert.deepEqual(seeded.modulePin,cfg.module.record)
assert.equal(seeded.appStarted,false);assert.equal(seeded.retainedForOneElectronRun,true)
assert.deepEqual(seeded.totals,{files:25415,directories:329,bytes:3292041188,symlinks:0})
const inventory=bound(seeded.inventory)
assert.equal(seeded.resources.freeMin>=old.resources.freeMin,true)
assert.equal(seeded.resources.availableMin>=old.resources.availableMin,true)
const proof=read(cfg.product.packageProof)
assert.equal(proof.signatureVerified,true)
assert.equal(proof.installed,false)
assert.deepEqual(proof.bundle,cfg.product.bundle)
assert.equal(proof.inspection.archive.sha256,cfg.static.archive.sha256)
assert.equal(proof.inspection.native.sha256,cfg.static.native.sha256)
assert.equal(proof.inspection.appPath,cfg.static.archive.path)
assert.equal(proof.inspection.native.path,cfg.static.native.path)
const signedArchive=pin(proof.inspection.appPath,128*1024*1024)
const signedNative=pin(proof.inspection.native.path,8*1024*1024)
assert.deepEqual([signedArchive.sha256,signedNative.sha256],[cfg.static.archive.sha256,cfg.static.native.sha256])
const sharedPins=[old.controller,old.worker,old.lifecycleModule,old.cleanupModule,old.fixtureCustody,old.resourceBoundary,old.resourceSampler]
for(const p of sharedPins)bound(p)
const resource=await import(pathToFileURL(old.resourceBoundary.path).href)
const sampler=await import(pathToFileURL(old.resourceSampler.path).href)
const resourceGuard=resource.createSnapshotResourceBoundary({readResources(){
  const sample=sampler.readSnapshotSystemResources(plan.roster)
  assert.deepEqual(sample.failures,[])
  return sample.values
}})
const sample=resourceGuard.check('before-production-revision-'+cfg.role+'-launch')
const oldClosure=read(old.launchClosure)
assert.equal(oldClosure.head,old.sourceRevision)
const changed=new Set(git(['diff','--name-only',oldClosure.head+'..'+cfg.head]).toString().trim().split('\n'))
function tracked(path,maximum=128*1024){
 assert.ok(path.startsWith(repo+'/'))
 const f=pin(path,maximum)
 assert.equal(f.sha256,hash(git(['show',cfg.head+':'+path.slice(repo.length+1)],Math.max(maximum,1048576))))
 return f
}
const closurePaths=oldClosure.paths.map(p=>changed.has(p.path.slice(repo.length+1))?tracked(p.path,Math.max(128*1024,p.bytes)):bound(p))
const extra=tracked(join(repo,'scripts/raycast-reviewed-installed-notion-default.mjs'))
assert.ok(!closurePaths.some(p=>p.path===extra.path))
closurePaths.push(extra)
const launchClosure=saveNew('launcher-saved-menu-revision-'+cfg.role+'-closure-01.json',JSON.stringify({head:cfg.head,paths:closurePaths})+'\n')
const nodePin=bound(old.codePins.find(p=>p.path===old.node))
const proofModule=tracked(old.proofModule.path), testModule=tracked(join(repo,'tests/raycast-packaged-desktop-proof.test.ts'))
const scene=tracked(join(repo,'scripts/raycast-saved-menu-restore-proof-scene.mjs'))
const codePins=[...sharedPins,nodePin,proofModule,scene,testModule,extra,bare(cfg.module.record),setup,inventory,
  bare(cfg.module.moduleTree),bare(cfg.module.compileInputs),cfg.module.metafile,cfg.module.module,
  bare(cfg.moduleDriver),bare(cfg.fixtureDriver),bare(launchClosure),bare(cfg.controlApp),bare(cfg.controlSupervisor),bare(cfg.runtimeMatch),
  cfg.product.packageProof,signedArchive,signedNative,pin(proof.executable,128*1024*1024)]
const checkInputs=()=>{
 head()
 for(const p of [...closurePaths,...codePins])bound(p)
}
checkInputs()
const beforeSecurity=execFileSync('/bin/ps',['-axo','comm='],{encoding:'utf8',timeout:5000,maxBuffer:2*1024*1024})
const names=beforeSecurity.split('\n').map(row=>row.trim())
assert.ok(!names.some(row=>row.split('/').at(-1)==='SecurityAgent'))
assert.ok(!names.some(row=>row.startsWith(cfg.product.app+'/')||row.startsWith(cfg.otherApp+'/')||row.includes('/raycast-packaged-desktop.noindex-')))
const parent=join(repo,'.cache'),root=mkdtempSync(join(parent,'raycast-production-revision-'+cfg.role+'-supervision.noindex-')),temporary=join(root,'tmp')
directoryPin(root,true);mkdirSync(temporary,{mode:0o700})
const scope={...old,root,rootIdentity:full(lstatSync(root,{bigint:true})),parent,parentIdentity:full(lstatSync(parent,{bigint:true})),
 sourceRevision:cfg.head,signedProduct:cfg.product.sourceHead,role:'production-revision-'+cfg.role,proofModule,codePins,launchClosure,
 moduleRecord:cfg.module.record,setup,inventory,moduleReceipt:cfg.module.moduleTree,compileInputs:cfg.module.compileInputs,
 metafile:cfg.module.metafile,setupDriver:cfg.fixtureDriver,packageProof:cfg.product.packageProof,sample,
 environment:{...process.env,TMPDIR:temporary},
 appArgs:['--main-display-authorized','--package-proof='+cfg.product.packageProof.path,'--package-proof-sha256='+cfg.product.packageProof.sha256,
  '--saved-menu-restore-only','--saved-menu-restore-module='+cfg.module.module.path,'--saved-menu-restore-module-sha256='+cfg.module.module.sha256],
 expected:{...old.expected,addonSha256:cfg.static.native.sha256,asarSha256:cfg.static.archive.sha256,bundleSha256:proof.bundle.sha256,
  appPath:proof.privateApp,appExecutable:proof.executable},
 authority:{...old.authority,oneFreshFullSizeRoster:true,packagedProductionAddon:true}
}
assert.equal(scope.limits.starts,1)
const scopePin=saveNew('launcher-saved-menu-revision-'+cfg.role+'-scope-01.json',JSON.stringify(scope,null,2)+'\n')
const {runPackagedAppProof}=await import(pathToFileURL(old.controller.path).href)
bound(old.controller)
console.log(JSON.stringify({phase:'owned-production-revision-measurement-starting',role:cfg.role,root,scopePin,fixture:plan.roster,sample}))
const priorTmp=process.env.TMPDIR
let terminal
try {
 process.env.TMPDIR=temporary
 terminal=await runPackagedAppProof(scopePin)
} finally {
 if(priorTmp===undefined)delete process.env.TMPDIR
 else process.env.TMPDIR=priorTmp
 checkInputs()
}
const sup=read(terminal)
assert.ok(sup.verificationProcessComplete&&sup.stopped&&sup.lastPhase.checksPassed&&sup.lastPhase.cleanupPassed)
assert.deepEqual(sup.closeResult,{code:0,signal:null})
const consumerPath=join(sup.consumerRoot,'result.json')
assert.equal(consumerPath,sup.lastPhase.result)
const consumer=pin(consumerPath,256*1024), app=read(consumer)
for(const key of ['checksPassed','cleanupPassed','asarUnchanged','nativeUnchanged','sourceAsarUnchanged','sourceNativeUnchanged','sourceBundleMatches'])assert.equal(app[key],true)
for(const key of ['changedProtectedFiles','remainingOwned','unownedMarkerMatches','captures','errors','failedRequests'])assert.deepEqual(app[key],[])
assert.equal(app.sourceRevision,cfg.head)
assert.equal(app.securityAgentAppeared,false)
assert.equal(app.packageProof.asarSha256,cfg.static.archive.sha256)
assert.equal(app.packageProof.nativeSha256,cfg.static.native.sha256)
assert.deepEqual(app.packageProof.bundle,cfg.product.bundle)
assert.equal(app.sessions.length,1)
const [session]=app.sessions
assert.equal(session.args[0],'--use-mock-keychain')
assert.equal(session.focus.focusedWindowCount,0)
assert.equal(session.afterSavedMenuRestore.focusedWindowCount,0)
assert.equal(session.placement.armedBeforeWindows,true)
assert.deepEqual(session.normalExit,{code:0,signal:null})
assert.equal(app.savedMenuRestore.abiVersion,6)
assert.equal(app.savedMenuRestore.sha256,cfg.static.native.sha256)
assert.equal(app.savedMenuRestore.executable,proof.executable)
assert.equal(app.savedMenuRestore.moduleSha256,cfg.module.module.sha256)
assert.equal(app.savedMenuRestore.appProfileHadNoInstallationMarkers,true)
const measurement=app.savedMenuRestore.result
assert.equal(measurement.restored,true)
assert.deepEqual(measurement.callbacks,{clicks:0,tracking:0,open:0,send:0})
assert.deepEqual(measurement.timing.nativeBatches.map(row=>row.jobs),scope.expected.nativeBatchSizes)
assert.equal(measurement.buttons.length,64)
assert.ok(measurement.buttons.every(row=>row.closeAttempts===1))
for(const value of [measurement.maxEventLoopGapThroughTeardownMs,measurement.wallMs,measurement.closeLoopMs,measurement.timing.finalMs,measurement.timing.publicationMs])assert.ok(Number.isFinite(value)&&value>=0)
const prior=control.savedMenuRestore.result
assert.equal(measurement.revisionGroups,8)
assert.equal(prior.buttons.length,64)
const wires=rows=>rows.map(row=>[row.title,row.wireSha256]).sort(([a],[b])=>a.localeCompare(b))
assert.deepEqual(wires(measurement.buttons),wires(prior.buttons))
const verified=saveNew('launcher-saved-menu-revision-'+cfg.role+'-verification-01.json',JSON.stringify({
 head:cfg.head,signedProduct:cfg.product.sourceHead,role:cfg.role,scope:scopePin,terminal,consumer,
 roots:{supervisor:directoryPin(root,true),consumer:directoryPin(sup.consumerRoot,true),roster:plan.rosterIdentity,
   module:directoryPin(plan.root,true)},
 protectedFileCount:JSON.parse(checkedBytes(join(sup.consumerRoot,'protected-files.json'),8*1024*1024).content).length,
 identicalWires:64,appAndSupervisorStopped:true,wholeGoalComplete:false
},null,2)+'\n')
console.log(JSON.stringify({phase:'owned-production-revision-measurement-complete',role:cfg.role,verified,terminal,consumer,root,consumerRoot:sup.consumerRoot,
 longestGap:measurement.maxEventLoopGapThroughTeardownMs,wallMs:measurement.wallMs,closeLoopMs:measurement.closeLoopMs,timing:measurement.timing
}))
