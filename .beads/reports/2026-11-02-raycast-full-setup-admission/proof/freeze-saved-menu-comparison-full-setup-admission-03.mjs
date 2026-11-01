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

import { mkdirSync } from 'node:fs'
const config={"sourceHead":"154a16676bdca6363e1913de7ef381c7e51a37c2","rootName":"saved-menu-comparison-full-setup-admission-03.noindex","selfName":"freeze-saved-menu-comparison-full-setup-admission-03.mjs","inputs":[{"name":"saved-menu-comparison-full-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-harness.mjs","bytes":5400,"sha256":"6800104f2f8089a2627b7a6adacac7beaf34abf2ee4474a2c28ed945f6d95dad","identity":{"dev":"16777234","ino":"521616751","uid":"501","mode":"33152","size":"5400","mtimeNs":"1793556107330283268","ctimeNs":"1793556107330283268"}},{"name":"saved-menu-comparison-guarded-tiny-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-tiny-harness.mjs","bytes":22185,"sha256":"38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60","identity":{"dev":"16777234","ino":"521607717","uid":"501","mode":"33152","size":"22185","mtimeNs":"1793543162061924647","ctimeNs":"1793543162061924647"}},{"name":"saved-menu-snapshot-port-promises.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-port-promises.mjs","bytes":1444,"sha256":"c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d","identity":{"dev":"16777234","ino":"521255927","uid":"501","mode":"33188","size":"1444","mtimeNs":"1793480991486025483","ctimeNs":"1793480991486025483"}},{"name":"saved-menu-comparison-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-harness.mjs","bytes":15931,"sha256":"02e56fdf205f3895852e05ea5ccd95fad6e5b9d3f4a6cedc5e02ee05f54b2cda","identity":{"dev":"16777234","ino":"521532238","uid":"501","mode":"33188","size":"15931","mtimeNs":"1793497423551153644","ctimeNs":"1793497423551153644"}},{"name":"saved-menu-fixture-mutation-witness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness.mjs","bytes":42312,"sha256":"0c32e76a61e4e78c7bba04100d76387e8ce82397a769a32eff694289478e25a2","identity":{"dev":"16777234","ino":"521550182","uid":"501","mode":"33152","size":"42312","mtimeNs":"1793535186689864593","ctimeNs":"1793535186689864593"}},{"name":"saved-menu-batch-variant.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-batch-variant.mjs","bytes":15138,"sha256":"9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f","identity":{"dev":"16777234","ino":"521234398","uid":"501","mode":"33188","size":"15138","mtimeNs":"1793475832158389829","ctimeNs":"1793475832158389829"}},{"name":"saved-menu-comparison-sampling.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-sampling.mjs","bytes":6681,"sha256":"6e4a9ed1280faaf8d175209d3fd0aeb9144aced3e11fdd116bdfb8bdc49a0392","identity":{"dev":"16777234","ino":"521525095","uid":"501","mode":"33188","size":"6681","mtimeNs":"1793494668726652627","ctimeNs":"1793494668726652627"}},{"name":"saved-menu-comparison-native.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-native.mjs","bytes":6132,"sha256":"f0c255f9d098cb39b60cc8ff9753269e005994f16ea81fbbefeaaa06630febfb","identity":{"dev":"16777234","ino":"521526736","uid":"501","mode":"33188","size":"6132","mtimeNs":"1793495624522393630","ctimeNs":"1793495624522393630"}},{"name":"saved-menu-readonly-file-url.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-readonly-file-url.mjs","bytes":839,"sha256":"dd780a195871f072a9798b6785b2c6f0a161b8c737e03bced288e895a8f6d30b","identity":{"dev":"16777234","ino":"521599572","uid":"501","mode":"33152","size":"839","mtimeNs":"1793535186685505379","ctimeNs":"1793535186685505379"}},{"name":"saved-menu-fixture-fs-hooks.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-fs-hooks.mjs","bytes":6072,"sha256":"8be917305d02682c7610be66499c19b45e5bc8466eebb928983c83c000356356","identity":{"dev":"16777234","ino":"521542372","uid":"501","mode":"33188","size":"6072","mtimeNs":"1793501286875207911","ctimeNs":"1793501286875207911"}},{"name":"saved-menu-fixture-file-handle-hooks.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-file-handle-hooks.mjs","bytes":6168,"sha256":"b41082dbea8cce1aeeabeb42272e15076e9818450c8fb4523bbf2ab877943909","identity":{"dev":"16777234","ino":"521546003","uid":"501","mode":"33152","size":"6168","mtimeNs":"1793502105102853049","ctimeNs":"1793502105102853049"}},{"name":"saved-menu-comparison-full-fixture-owner.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-fixture-owner.mjs","bytes":15435,"sha256":"855da5c6cd3b55c37763c34df9541910aae405312c5e74fa1421e64bc5ce694e","identity":{"dev":"16777234","ino":"521623061","uid":"501","mode":"33152","size":"15435","mtimeNs":"1793558917878810324","ctimeNs":"1793558917878810324"}},{"name":"saved-menu-comparison-full-recipe-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-recipe-01.mjs","bytes":14453,"sha256":"2c24d79d83f3e9254fe2f7825da93dea67450138098c0f9e73af2a964745dfde","identity":{"dev":"16777234","ino":"521623085","uid":"501","mode":"33152","size":"14453","mtimeNs":"1793555125626906455","ctimeNs":"1793555125626906455"}},{"name":"saved-menu-comparison-full-setup-admission-04.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-setup-admission-04.test.mjs","bytes":9344,"sha256":"9fa756bd61fd655dbe311801fd8e46f54af0dad29672e1d53506b4835322d158","identity":{"dev":"16777234","ino":"521627989","uid":"501","mode":"33152","size":"9344","mtimeNs":"1793559511977855441","ctimeNs":"1793559511977855441"}}],"runtime":{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},"ledger":{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json","bytes":880735,"sha256":"09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257","identity":{"dev":"16777234","ino":"521218378","uid":"501","mode":"33152","size":"880735","mtimeNs":"1793472386557062111","ctimeNs":"1793472386557062111"}},"externalInputs":[{"path":"/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs","bytes":13545,"sha256":"0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0","identity":{"dev":"16777234","ino":"516805479","uid":"501","mode":"33188","size":"13545","mtimeNs":"1793323895716057435","ctimeNs":"1793323895716057435"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-fixture-source-02.noindex/saved-menu-full-fixture.mjs","bytes":14453,"sha256":"2c24d79d83f3e9254fe2f7825da93dea67450138098c0f9e73af2a964745dfde","identity":{"dev":"16777234","ino":"521538827","uid":"501","mode":"33152","size":"14453","mtimeNs":"1793499114401882110","ctimeNs":"1793499114401882110"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-fixture-source-02.noindex/variant.json","bytes":10870,"sha256":"59ffd03a4feb5e8c5d2e47c65f143fb2d298dcad03281555c468ca3403b4ddac","identity":{"dev":"16777234","ino":"521538828","uid":"501","mode":"33152","size":"10870","mtimeNs":"1793499114407391686","ctimeNs":"1793499114407391686"}},{"name":"saved-menu-fixture-mutation-witness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-fixture-mutation-witness.mjs","bytes":42312,"sha256":"0c32e76a61e4e78c7bba04100d76387e8ce82397a769a32eff694289478e25a2","identity":{"dev":"16777234","ino":"521550182","uid":"501","mode":"33152","size":"42312","mtimeNs":"1793535186689864593","ctimeNs":"1793535186689864593"}},{"name":"saved-menu-comparison-guarded-tiny-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-tiny-harness.mjs","bytes":22185,"sha256":"38e3c51b84e0dbb0e3fdacc484154962f4048c583375089a78f22251480cbc60","identity":{"dev":"16777234","ino":"521607717","uid":"501","mode":"33152","size":"22185","mtimeNs":"1793543162061924647","ctimeNs":"1793543162061924647"}},{"name":"saved-menu-comparison-guarded-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-guarded-harness.mjs","bytes":9265,"sha256":"a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df","identity":{"dev":"16777234","ino":"521606239","uid":"501","mode":"33152","size":"9265","mtimeNs":"1793541328425041999","ctimeNs":"1793541328425041999"}}],"staticScope":"Node core and pinned work modules only. The test installs FS/UUID guards before importing the main work module, then arms them before constructors and six deliberately denied setup calls. Each setup must reject at its first captured ensureCurrent before fixture I/O, UUID, public TypeScript or recipe imports, seed clock, digest, or measurement work. No successful setup, physical cleanup, native addon, host-resource sampler, timing, GUI, app, provider, installed, or full-goal launch is authorized.","tests":["saved-menu-comparison-full-setup-admission-04.test.mjs"]}
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,encoding:'utf8',timeout:5000,maxBuffer:1048576,env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}})
const selfPath=join(work,config.selfName),self=checkedFile(selfPath,65536)
assert.match(process.env.TOCKTEAM_FULL_ADMISSION_FREEZER_SHA256??'',/^[a-f0-9]{64}$/u)
assert.equal(self.sha256,process.env.TOCKTEAM_FULL_ADMISSION_FREEZER_SHA256)
function pinned(row,bound=65536,retain=true){const file=checkedFile(row.path,bound,retain);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256);assert.deepEqual(file.identity,row.identity);return file}
const originalRows=config.inputs.concat({name:config.selfName,path:selfPath,bytes:self.bytes,sha256:self.sha256,identity:self.identity})
function current(){
 assert.equal(git(['rev-parse','HEAD']).trim(),config.sourceHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']),'')
 for(const row of originalRows)pinned(row)
 pinned(config.runtime,134217728,false);pinned(config.ledger,1048576,false);for(const row of config.externalInputs)pinned(row)
}
current()
const root=join(work,config.rootName),parent=directoryPin(work);assert.throws(()=>lstatSync(root),{code:'ENOENT'})
const originals=originalRows.map(row=>({row,file:pinned(row)}))
assert.equal(originals.length,15);assert.equal(new Set(originalRows.map(row=>row.name)).size,15)
mkdirSync(root,{mode:0o700});const owner=directoryPin(root,true)
const guard=()=>{assert.deepEqual(directoryPin(work),parent);assert.deepEqual(directoryPin(root,true),owner)}
function put(name,bytes){
 assert.match(name,/^[A-Za-z0-9_.-]+$/u);assert.notEqual(name,'.');assert.notEqual(name,'..');assert.ok(bytes.length<=65536);guard()
 const path=join(root,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});const fd=openSync(path,'wx',0o600),errors=[]
 try{writeFileSync(fd,bytes);fsyncSync(fd)}catch(error){errors.push(error)}try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Pure proof write/close failed')
 const copy=checkedFile(path,65536);assert.ok(copy.content.equals(bytes));guard()
 return{name,path,bytes:copy.bytes,sha256:copy.sha256,identity:copy.identity}
}
const files=originals.map(({row,file})=>{const copy=put(row.name,file.content);return{name:row.name,bytes:row.bytes,sha256:row.sha256,originalPath:row.path,originalIdentity:row.identity,copyIdentity:copy.identity}})
const command='/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 '+config.runtime.path+' --test --test-concurrency=4 '+config.tests.map(name=>join(root,name)).join(' ')
const frozen={schemaVersion:1,purpose:'guarded-full-harness-denied-setup-admission',kind:'setup-admission-characterization',sourceHead:config.sourceHead,root,proofRoot:owner,files,runtime:config.runtime,ledger:config.ledger,externalInputs:config.externalInputs,staticScope:config.staticScope,command,expected:{tests:1,pass:1,fail:0,exit:0},researchArtifact:true,setupSourceImplemented:true,executionOccurred:false,setupInvocationPlanned:true,deniedSetupCallsPlanned:6,statusAsOfFreeze:{setupInvoked:false,fixtureCreated:false,fullBuilderImported:false},fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,hostResourcesRead:false,performanceMeasured:false,fullGoalComplete:false}
const metadata=put('frozen.json',Buffer.from(JSON.stringify(frozen)+'\n'))
const local=files.map(row=>({name:row.name,sha256:row.sha256})).concat({name:'frozen.json',sha256:metadata.sha256}).sort((a,b)=>a.name<b.name?-1:1)
const sums=put('SHA256SUMS',Buffer.from(local.map(row=>row.sha256+'  '+row.name).join('\n')+'\n'))
const external=[config.runtime,config.ledger,...config.externalInputs].sort((a,b)=>a.path<b.path?-1:1)
put('EXTERNAL-SHA256SUMS',Buffer.from(external.map(row=>row.sha256+'  '+row.path).join('\n')+'\n'))
assert.deepEqual(readdirSync(root).sort(),files.map(row=>row.name).concat('frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS').sort())
current();guard()
console.log(JSON.stringify({root,files:files.length,leaves:18,frozen:{bytes:metadata.bytes,sha256:metadata.sha256},localChecksumEntries:16,externalChecksumEntries:8,fixtureCreated:false,researchArtifact:true,fullBuilderImported:false,testsInvoked:false,fullGoalComplete:false}))
