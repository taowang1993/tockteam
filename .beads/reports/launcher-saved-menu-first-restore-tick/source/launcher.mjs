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
const cfg={"head":"63530ba6c6abb6df3d3517ed59d472c5c7cd3a2e","role":"product","product":{"packageProof":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/result.json","bytes":3188,"sha256":"582fd6a7fcb11d8d7c38904fdf1406ca4f718940fedc743b2d5a6c566d208dc5","identity":{"dev":"16777234","ino":"536009344","uid":"501","mode":"33152","size":"3188","mtimeNs":"1794124535642147426","ctimeNs":"1794124535642147426"}},"signingReceipt":{"name":"saved-menu-revision-product-package-signing-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-package-signing-01.json","bytes":2837,"sha256":"4765b9bea9185d34c1976923bd6ef6ca07d840dafedef99789b5d4309182a517","identity":{"dev":"16777234","ino":"536009343","uid":"501","mode":"33152","size":"2837","mtimeNs":"1794124535636999132","ctimeNs":"1794124535636999132"}},"bundle":{"schemaVersion":1,"sha256":"73626d9d5b3c8a4bb29b93a09d49e3733e8964ab78d4b380e36c330fb31c427b","files":233157,"directories":41012,"symlinks":18845,"bytes":3102074952},"app":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app","sourceHead":"dbc9f6dd1ba45156c52df7b807d08d6aaca6a182"},"otherApp":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-9yqRhn/output/mac-arm64/TockTeam Desktop.app","controlHead":"dbc9f6dd1ba45156c52df7b807d08d6aaca6a182","controlProof":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/result.json","bytes":3188,"sha256":"582fd6a7fcb11d8d7c38904fdf1406ca4f718940fedc743b2d5a6c566d208dc5","identity":{"dev":"16777234","ino":"536009344","uid":"501","mode":"33152","size":"3188","mtimeNs":"1794124535642147426","ctimeNs":"1794124535642147426"}},"controlNativeSha256":"d1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f","controlApp":{"path":"/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-native-revision-checks/evidence/product-app.json","bytes":47030,"sha256":"0c7aec6455adf337e3e76166005e429a6a4f8b8f12bf14cf44ad1fa75dd22185","identity":{"dev":"16777234","ino":"536012392","uid":"501","mode":"33152","size":"47030","mtimeNs":"1794125399539573980","ctimeNs":"1794125399539573980"}},"controlSupervisor":{"path":"/Users/taowang/projects/tockteam/.beads/reports/launcher-saved-menu-native-revision-checks/evidence/product-supervisor.json","bytes":10440,"sha256":"b9a8dc9b24069c4ceab7c4442140589afdc544edd5c2e746b230c298f171dd56","identity":{"dev":"16777234","ino":"536012393","uid":"501","mode":"33152","size":"10440","mtimeNs":"1794125399539734816","ctimeNs":"1794125399539734816"}},"static":{"inspection":{"name":"saved-menu-revision-product-package-static-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-package-static-01.json","bytes":6848,"sha256":"f71afc32a4e73d90a6f48d77cab5d5723534b4f0bd540777045e713016822e3d","identity":{"dev":"16777234","ino":"536009197","uid":"501","mode":"33152","size":"6848","mtimeNs":"1794124277440858787","ctimeNs":"1794124277440858787"}},"build":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/build-result.json","bytes":2879,"sha256":"e84a5735f4a324b149ff163f01046959450424c6d3bc069411fe6de632d880ec","identity":{"dev":"16777234","ino":"536008351","uid":"501","mode":"33152","size":"2879","mtimeNs":"1794122993972264392","ctimeNs":"1794122993972264392"}},"app":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app","archive":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar","bytes":37203171,"sha256":"e3a004aa5f2718267932e3e37d17bfac7ede0e4d02c5a49d76ebc312563f5b90","identity":{"dev":"16777234","ino":"535715689","uid":"501","mode":"33188","size":"37203171","mtimeNs":"1794122928655151926","ctimeNs":"1794122928655151926"}},"native":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-B6DrfB/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node","bytes":1331456,"sha256":"d1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f","identity":{"dev":"16777234","ino":"535715769","uid":"501","mode":"33261","size":"1331456","mtimeNs":"1794122928655889439","ctimeNs":"1794122928655889439"}},"main":{"path":"dist/main.js","bytes":4476292,"sha256":"c04a9fd3126008af6e95a7c2cb44376f360523a247a2e9fc09274c2ebe93fb2b","unpacked":false},"counts":{"files":3895,"links":0,"directories":384,"firstParty":152,"dependencies":3743},"topology":{"files":233148,"directories":41003,"aliases":18845,"bytes":2968353250}},"runtimeMatch":{"name":"saved-menu-revision-product-package-runtime-match-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-revision-product-package-runtime-match-01.json","bytes":1678,"sha256":"fa84a4b82d25cde1e75837ddfc26e6a5d9070951c58d6bcc29d344372cbba549","identity":{"dev":"16777234","ino":"536009418","uid":"501","mode":"33152","size":"1678","mtimeNs":"1794124724754784419","ctimeNs":"1794124724754784419"}},"module":{"record":{"name":"saved-menu-first-restore-tick-module-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-first-restore-tick-module-01.json","bytes":5483,"sha256":"374f72e1936b8fa8ff179494192e43e61cf347cfae1883ae2c0d111102d091b5","identity":{"dev":"16777234","ino":"536030486","uid":"501","mode":"33152","size":"5483","mtimeNs":"1794126239795074625","ctimeNs":"1794126239795074625"}},"module":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-ef12fd7a-01c7-4745-a9af-3ca57d202f60.noindex/restore.mjs","bytes":571340,"sha256":"140c999acf5ddbb9db74733867a9514e4f43103f8aa54b5a829bd6d8bf0c978c","identity":{"dev":"16777234","ino":"536030483","uid":"501","mode":"33152","size":"571340","mtimeNs":"1794126239678697189","ctimeNs":"1794126239714671910"}},"compileInputs":{"name":"saved-menu-first-restore-tick-compile-inputs-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-first-restore-tick-compile-inputs-01.json","bytes":53172,"sha256":"325aaf49c54c0a44009f975ab5a4bc8a4935cabf170b02035bbd30043acf75d0","identity":{"dev":"16777234","ino":"536030485","uid":"501","mode":"33152","size":"53172","mtimeNs":"1794126239709731697","ctimeNs":"1794126239709731697"}},"moduleTree":{"name":"saved-menu-first-restore-tick-module-tree-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-first-restore-tick-module-tree-01.json","bytes":3159,"sha256":"5a298fc54377747dd22a06531081db25f4df4fd492748ada23dbfc40a11ecd9d","identity":{"dev":"16777234","ino":"536030487","uid":"501","mode":"33152","size":"3159","mtimeNs":"1794126239799805626","ctimeNs":"1794126239799805626"}},"metafile":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-ef12fd7a-01c7-4745-a9af-3ca57d202f60.noindex/bundle-metafile.json","bytes":93287,"sha256":"d98cd0eff150f792aea4a98b7e2bd97deec3c8c80cc94d3c985001346a92d63a","identity":{"dev":"16777234","ino":"536030484","uid":"501","mode":"33188","size":"93287","mtimeNs":"1794126239678835358","ctimeNs":"1794126239678835358"}},"root":"/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-ef12fd7a-01c7-4745-a9af-3ca57d202f60.noindex","roster":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-698911aa-c5c5-4f3c-a0dd-1cb4bbc73edc.noindex","rosterIdentity":{"path":"/Users/taowang/projects/tockteam/.cache/tockteam-user-raycast-roster-698911aa-c5c5-4f3c-a0dd-1cb4bbc73edc.noindex","dev":16777234,"ino":536030477,"uid":501,"mode":16832},"sourceCount":124,"moduleDriver":{"name":"launcher-saved-menu-first-restore-tick-module-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-first-restore-tick-module-driver-01.mjs","bytes":21219,"sha256":"f50790e685611f11d00bc1a78f3a8c86870a4f6baab4dabbdd396b8f02300ec7","identity":{"dev":"16777234","ino":"536030469","uid":"501","mode":"33152","size":"21219","mtimeNs":"1794126222369096371","ctimeNs":"1794126222369096371"}}},"moduleDriver":{"name":"launcher-saved-menu-first-restore-tick-module-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-first-restore-tick-module-driver-01.mjs","bytes":21219,"sha256":"f50790e685611f11d00bc1a78f3a8c86870a4f6baab4dabbdd396b8f02300ec7","identity":{"dev":"16777234","ino":"536030469","uid":"501","mode":"33152","size":"21219","mtimeNs":"1794126222369096371","ctimeNs":"1794126222369096371"}},"fixtureDriver":{"name":"launcher-saved-menu-first-restore-tick-fixture-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-saved-menu-first-restore-tick-fixture-driver-01.mjs","bytes":14287,"sha256":"b2dbcdedd9c486a04523ae1bde0af59a1a3dd72ca547982784d0ff00bf3f18c6","identity":{"dev":"16777234","ino":"536030512","uid":"501","mode":"33152","size":"14287","mtimeNs":"1794126267362892278","ctimeNs":"1794126267362892278"}},"setup":{"name":"saved-menu-first-restore-tick-roster-setup-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-first-restore-tick-roster-setup-01.json","bytes":2581,"sha256":"c3a0cd376f7f4e079fc81d60218546f3918b9cea298fb4491f3692e040b03551","identity":{"dev":"16777234","ino":"536090032","uid":"501","mode":"33152","size":"2581","mtimeNs":"1794126658618852639","ctimeNs":"1794126658618852639"}},"inertControls":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/first-restore-tick-inert-control-01.result.json","bytes":757,"sha256":"0296a23ef55a8a483a6830e51845828da01579dcd61f6391bc9fe7625c6cce79","identity":{"dev":"16777234","ino":"536083725","uid":"501","mode":"33152","size":"757","mtimeNs":"1794126449163977231","ctimeNs":"1794126449163977231"}}}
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
assert.equal(matching.head,cfg.product.sourceHead)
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
const sample=resourceGuard.check('before-first-restore-tick-'+cfg.role+'-launch')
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
const launchClosure=saveNew('launcher-saved-menu-first-tick-'+cfg.role+'-closure-01.json',JSON.stringify({head:cfg.head,paths:closurePaths})+'\n')
const nodePin=bound(old.codePins.find(p=>p.path===old.node))
const proofModule=tracked(old.proofModule.path), testModule=tracked(join(repo,'tests/raycast-packaged-desktop-proof.test.ts'))
const scene=tracked(join(repo,'scripts/raycast-saved-menu-restore-proof-scene.mjs'))
const codePins=[...sharedPins,nodePin,proofModule,scene,testModule,extra,bare(cfg.module.record),setup,inventory,
  bare(cfg.module.moduleTree),bare(cfg.module.compileInputs),cfg.module.metafile,cfg.module.module,
  bare(cfg.moduleDriver),bare(cfg.fixtureDriver),bare(launchClosure),bare(cfg.controlApp),bare(cfg.controlSupervisor),bare(cfg.runtimeMatch),bare(cfg.inertControls),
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
const parent=join(repo,'.cache'),root=mkdtempSync(join(parent,'raycast-first-restore-tick-'+cfg.role+'-supervision.noindex-')),temporary=join(root,'tmp')
directoryPin(root,true);mkdirSync(temporary,{mode:0o700})
const scope={...old,root,rootIdentity:full(lstatSync(root,{bigint:true})),parent,parentIdentity:full(lstatSync(parent,{bigint:true})),
 sourceRevision:cfg.head,signedProduct:cfg.product.sourceHead,role:'first-restore-tick-'+cfg.role,proofModule,codePins,launchClosure,
 moduleRecord:cfg.module.record,setup,inventory,moduleReceipt:cfg.module.moduleTree,compileInputs:cfg.module.compileInputs,
 metafile:cfg.module.metafile,setupDriver:cfg.fixtureDriver,packageProof:cfg.product.packageProof,sample,
 environment:{...process.env,TMPDIR:temporary},
 appArgs:['--main-display-authorized','--package-proof='+cfg.product.packageProof.path,'--package-proof-sha256='+cfg.product.packageProof.sha256,
  '--saved-menu-restore-only','--saved-menu-restore-module='+cfg.module.module.path,'--saved-menu-restore-module-sha256='+cfg.module.module.sha256],
 expected:{...old.expected,addonSha256:cfg.static.native.sha256,asarSha256:cfg.static.archive.sha256,bundleSha256:proof.bundle.sha256,
  appPath:proof.privateApp,appExecutable:proof.executable},
 authority:{...old.authority,oneFreshFullSizeRoster:true,packagedProductionAddon:true,closeAfterFirstRestoreTick:true}
}
assert.equal(scope.limits.starts,1)
const scopePin=saveNew('launcher-saved-menu-first-tick-'+cfg.role+'-scope-01.json',JSON.stringify(scope,null,2)+'\n')
const {runPackagedAppProof}=await import(pathToFileURL(old.controller.path).href)
bound(old.controller)
console.log(JSON.stringify({phase:'owned-first-restore-tick-measurement-starting',role:cfg.role,root,scopePin,fixture:plan.roster,sample}))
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
for(const value of [measurement.maxEventLoopGapThroughFirstTickMs,measurement.wallMs,measurement.closeLoopMs,measurement.timing.finalMs,measurement.timing.publicationMs])assert.ok(Number.isFinite(value)&&value>=0)
const prior=control.savedMenuRestore.result
assert.equal(measurement.revisionGroups,8)
assert.equal(measurement.ticks.liveItems,64)
assert.ok(measurement.timing.timeline.finalEnded<=measurement.ticks.restoreResolved)
assert.ok(measurement.ticks.restoreResolved<=measurement.ticks.firstLiveTick)
assert.ok(measurement.ticks.firstLiveTick<=measurement.timing.timeline.teardownStarted)
assert.ok(measurement.timing.timeline.teardownEnded<=measurement.ticks.firstAfterCloseTick)
assert.equal(measurement.timing.timeline.gc.truncated,false)
assert.equal(prior.buttons.length,64)
const wires=rows=>rows.map(row=>[row.title,row.wireSha256]).sort(([a],[b])=>a.localeCompare(b))
assert.deepEqual(wires(measurement.buttons),wires(prior.buttons))
const verified=saveNew('launcher-saved-menu-first-tick-'+cfg.role+'-verification-01.json',JSON.stringify({
 head:cfg.head,signedProduct:cfg.product.sourceHead,role:cfg.role,scope:scopePin,terminal,consumer,
 roots:{supervisor:directoryPin(root,true),consumer:directoryPin(sup.consumerRoot,true),roster:plan.rosterIdentity,
   module:directoryPin(plan.root,true)},
 protectedFileCount:JSON.parse(checkedBytes(join(sup.consumerRoot,'protected-files.json'),8*1024*1024).content).length,
 identicalWires:64,observedBeforeTeardown:true,appAndSupervisorStopped:true,wholeGoalComplete:false
},null,2)+'\n')
console.log(JSON.stringify({phase:'owned-first-restore-tick-measurement-complete',role:cfg.role,verified,terminal,consumer,root,consumerRoot:sup.consumerRoot,
 longestGap:measurement.maxEventLoopGapThroughFirstTickMs,wallMs:measurement.wallMs,closeLoopMs:measurement.closeLoopMs,ticks:measurement.ticks,timing:measurement.timing
}))
