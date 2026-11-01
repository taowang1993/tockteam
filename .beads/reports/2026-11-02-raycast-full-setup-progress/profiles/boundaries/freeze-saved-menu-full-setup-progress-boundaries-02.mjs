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
const config={"sourceHead":"c4958b2521ba2d483bd5fd865048d6491b8c5360","kind":"setup-progress-focused-boundaries","rootName":"saved-menu-full-setup-progress-boundaries-02.noindex","selfName":"freeze-saved-menu-full-setup-progress-boundaries-02.mjs","inputs":[{"name":"saved-menu-full-setup-progress.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-progress.mjs","bytes":6082,"sha256":"5e0d7f114270520e9d83ca144bf44e0b6f6cd7d57b27efbb9a0eabd394c12ae6","identity":{"dev":"16777234","ino":"521630037","uid":"501","mode":"33152","size":"6082","mtimeNs":"1793562472469425213","ctimeNs":"1793562472469425213"},"previousSha256":"0328ab6f5e799bcf3d58b103004c384b0be831fba0e61081fe74017407912bfd","implementationScope":"One in-flight request and one latest queued snapshot; boundary validation is pending","setupInvoked":false,"fixtureCreated":false,"fullGoalComplete":false},{"name":"saved-menu-full-setup-progress.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-progress.test.mjs","bytes":1847,"sha256":"2b5177f69868174121e79bff1fb6f6d4ccdcbbaaaae347c766df812adbbcd087","identity":{"dev":"16777234","ino":"521630038","uid":"501","mode":"33152","size":"1847","mtimeNs":"1793561853836061447","ctimeNs":"1793561853836061447"}},{"name":"saved-menu-full-setup-progress-coalescing-02.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-progress-coalescing-02.test.mjs","bytes":3062,"sha256":"dac0e97f1dd19ff51a86b279e787ad596d4429806beddb958fa37f028fdf73d6","identity":{"dev":"16777234","ino":"521630432","uid":"501","mode":"33152","size":"3062","mtimeNs":"1793562281268102902","ctimeNs":"1793562281268102902"}},{"name":"saved-menu-full-setup-progress-state-boundaries-01.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-progress-state-boundaries-01.test.mjs","bytes":11673,"sha256":"6d5fad7e8062f86f48e943487677404d3a7a6c1a19a0ab35f034aaa8cb810a34","identity":{"dev":"16777234","ino":"521630772","uid":"501","mode":"33152","size":"11673","mtimeNs":"1793562579440944587","ctimeNs":"1793562579440944587"}},{"name":"saved-menu-full-setup-progress-input-boundaries-01.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-full-setup-progress-input-boundaries-01.test.mjs","bytes":8657,"sha256":"9b5c237a77587f29afa7bea9f061f93553c42767de8b2671b200f6ec75abb864","identity":{"dev":"16777234","ino":"521630751","uid":"501","mode":"33152","size":"8657","mtimeNs":"1793562568271571828","ctimeNs":"1793562568271571828"}}],"runtime":{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},"ledger":{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json","bytes":880735,"sha256":"09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257","identity":{"dev":"16777234","ino":"521218378","uid":"501","mode":"33152","size":"880735","mtimeNs":"1793472386557062111","ctimeNs":"1793472386557062111"}},"externalInputs":[{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs","bytes":12476,"sha256":"ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b","identity":{"dev":"16777234","ino":"521498467","uid":"501","mode":"33188","size":"12476","mtimeNs":"1793488642937336115","ctimeNs":"1793488642937336115"}}],"tests":["saved-menu-full-setup-progress.test.mjs","saved-menu-full-setup-progress-coalescing-02.test.mjs","saved-menu-full-setup-progress-state-boundaries-01.test.mjs","saved-menu-full-setup-progress-input-boundaries-01.test.mjs"],"expected":{"tests":13,"pass":13,"fail":0,"exit":0},"scope":"Pure input/state boundaries of the bounded latest-only setup-progress coalescer. Four exact test files, Node core and new pure module only. No real IPC, host resources, fixture clock, public modules, recipe, fixture, native addon, timing, GUI or app."}
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,encoding:'utf8',timeout:10000,maxBuffer:1048576,env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}})
function pinned(p,bound=65536,retain=true){const f=checkedFile(p.path,bound,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const selfPath=join(work,config.selfName),self=checkedFile(selfPath,65536)
assert.match(process.env.TOCKTEAM_SETUP_PROGRESS_FREEZER_SHA256??'',/^[a-f0-9]{64}$/u);assert.equal(self.sha256,process.env.TOCKTEAM_SETUP_PROGRESS_FREEZER_SHA256)
const originals=config.inputs.concat({name:config.selfName,path:selfPath,bytes:self.bytes,sha256:self.sha256,identity:self.identity})
assert.equal(originals.length,config.inputs.length+1);assert.equal(new Set(originals.map(p=>p.name)).size,originals.length)
function current(){assert.equal(git(['rev-parse','HEAD']).trim(),config.sourceHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']),'');for(const p of originals)pinned(p);pinned(config.runtime,134217728,false);pinned(config.ledger,1048576,false);for(const p of config.externalInputs)pinned(p)}
current()
const data=originals.map(p=>({p,f:pinned(p)})),root=join(work,config.rootName),parent=directoryPin(work)
assert.throws(()=>lstatSync(root),{code:'ENOENT'});mkdirSync(root,{mode:0o700});const owner=directoryPin(root,true),guard=()=>{assert.deepEqual(directoryPin(work),parent);assert.deepEqual(directoryPin(root,true),owner)}
function put(name,bytes){
 guard();assert.match(name,/^[A-Za-z0-9_.-]+$/u);assert.notEqual(name,'.');assert.notEqual(name,'..');assert.ok(bytes.length<=65536)
 const path=join(root,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});const fd=openSync(path,'wx',0o600),errors=[]
 try{writeFileSync(fd,bytes);fsyncSync(fd)}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length)throw new AggregateError(errors,'Pure progress proof write/close failed')
 const f=checkedFile(path,65536);assert.ok(f.content.equals(bytes));guard();return{name,bytes:f.bytes,sha256:f.sha256,identity:f.identity}
}
const files=data.map(({p,f})=>{const copy=put(p.name,f.content);return{name:p.name,bytes:p.bytes,sha256:p.sha256,originalPath:p.path,originalIdentity:p.identity,copyIdentity:copy.identity}})
const command='/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 '+config.runtime.path+' --test --test-concurrency=4 '+config.tests.map(n=>join(root,n)).join(' ')
const frozen={schemaVersion:1,purpose:'pure-full-setup-progress-boundary',kind:config.kind,sourceHead:config.sourceHead,root,proofRoot:owner,files,runtime:config.runtime,ledger:config.ledger,externalInputs:config.externalInputs,command,expected:config.expected,scope:config.scope,researchArtifact:true,setupInvoked:false,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,hostResourcesRead:false,performanceMeasured:false,fullGoalComplete:false}
const meta=put('frozen.json',Buffer.from(JSON.stringify(frozen)+'\n')),local=files.map(p=>({name:p.name,sha256:p.sha256})).concat({name:'frozen.json',sha256:meta.sha256}).sort((a,b)=>a.name<b.name?-1:1),external=[config.runtime,config.ledger,...config.externalInputs].sort((a,b)=>a.path<b.path?-1:1)
put('SHA256SUMS',Buffer.from(local.map(p=>p.sha256+'  '+p.name).join('\n')+'\n'));put('EXTERNAL-SHA256SUMS',Buffer.from(external.map(p=>p.sha256+'  '+p.path).join('\n')+'\n'))
assert.deepEqual(readdirSync(root).sort(),files.map(p=>p.name).concat('frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS').sort());current();guard()
console.log(JSON.stringify({root,files:files.length,leaves:files.length+3,frozen:{bytes:meta.bytes,sha256:meta.sha256},localChecksumEntries:local.length,externalChecksumEntries:external.length,researchArtifact:true,testsInvoked:false,setupInvoked:false,fixtureCreated:false,fullBuilderImported:false,fullGoalComplete:false}))
