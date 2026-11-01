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


import { mkdirSync } from 'node:fs'
const config={"sourceHead":"e4182bb502ec833aee688a29b04f96f7ce2d81c0","rootName":"saved-menu-comparison-full-constructor-boundaries-01.noindex","selfName":"freeze-saved-menu-comparison-full-constructor-boundaries-01.mjs","inputs":[{"name":"saved-menu-comparison-full-harness.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-harness.mjs","bytes":1052,"sha256":"1eb2806ba6e3e3b97434cec429d48be91d3c03fa078bad44c2cb1f36f1ed67c6","identity":{"dev":"16777234","ino":"521616751","uid":"501","mode":"33152","size":"1052","mtimeNs":"1793549782281417065","ctimeNs":"1793549782281417065"}},{"name":"saved-menu-comparison-full-constructor.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-constructor.test.mjs","bytes":653,"sha256":"ccde1a134ec9bb8debb70fa792610f414ffb85754ec71c121def08d659835c1c","identity":{"dev":"16777234","ino":"521616752","uid":"501","mode":"33152","size":"653","mtimeNs":"1793549656261259563","ctimeNs":"1793549656261259563"}},{"name":"saved-menu-comparison-full-constructor-boundaries.test.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-comparison-full-constructor-boundaries.test.mjs","bytes":5020,"sha256":"48119ad342888bef62c15d6703ecca0e2eab61d7322f0f54934ee33782cded5f","identity":{"dev":"16777234","ino":"521617366","uid":"501","mode":"33152","size":"5020","mtimeNs":"1793550069193545061","ctimeNs":"1793550069193545061"}}],"runtime":{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},"ledger":{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json","bytes":880735,"sha256":"09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257","identity":{"dev":"16777234","ino":"521218378","uid":"501","mode":"33152","size":"880735","mtimeNs":"1793472386557062111","ctimeNs":"1793472386557062111"}}}
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,encoding:'utf8',timeout:5000,maxBuffer:1048576,env:{HOME:process.env.HOME,PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'}})
const selfPath=join(work,config.selfName),self=checkedFile(selfPath,65536)
assert.match(process.env.TOCKTEAM_FULL_CONSTRUCTOR_FREEZER_SHA256??'',/^[a-f0-9]{64}$/u)
assert.equal(self.sha256,process.env.TOCKTEAM_FULL_CONSTRUCTOR_FREEZER_SHA256)
function pinned(row,bound=65536,retain=true){const file=checkedFile(row.path,bound,retain);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256);assert.deepEqual(file.identity,row.identity);return file}
const originalRows=config.inputs.concat({name:config.selfName,path:selfPath,bytes:self.bytes,sha256:self.sha256,identity:self.identity})
function current(){
 assert.equal(git(['rev-parse','HEAD']).trim(),config.sourceHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']),'')
 for(const row of originalRows)pinned(row)
 pinned(config.runtime,134217728,false);pinned(config.ledger,1048576,false)
}
current()
const root=join(work,config.rootName),parent=directoryPin(work);assert.throws(()=>lstatSync(root),{code:'ENOENT'})
const originals=originalRows.map(row=>({row,file:pinned(row)}))
assert.equal(originals.length,4);assert.equal(new Set(originalRows.map(row=>row.name)).size,4)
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
const command='/usr/bin/env -i HOME="$HOME" PATH=/usr/bin:/bin LANG=C LC_ALL=C NODE_DISABLE_COMPILE_CACHE=1 '+config.runtime.path+' --test --test-concurrency=4 '+join(root,'saved-menu-comparison-full-constructor.test.mjs')+' '+join(root,'saved-menu-comparison-full-constructor-boundaries.test.mjs')
const frozen={schemaVersion:1,purpose:'guarded-full-harness-constructor-pure',kind:'constructor-boundaries',sourceHead:config.sourceHead,root,proofRoot:owner,files,runtime:config.runtime,ledger:config.ledger,command,expected:{tests:8,pass:8,fail:0,exit:0},sourcePreparationOnly:true,fixtureCreated:false,fullBuilderImported:false,nativeAddonLoaded:false,hostResourcesRead:false,performanceMeasured:false,fullGoalComplete:false}
const metadata=put('frozen.json',Buffer.from(JSON.stringify(frozen)+'\n'))
const local=files.map(row=>({name:row.name,sha256:row.sha256})).concat({name:'frozen.json',sha256:metadata.sha256}).sort((a,b)=>a.name<b.name?-1:1)
const sums=put('SHA256SUMS',Buffer.from(local.map(row=>row.sha256+'  '+row.name).join('\n')+'\n'))
const external=[config.runtime,config.ledger].sort((a,b)=>a.path<b.path?-1:1)
put('EXTERNAL-SHA256SUMS',Buffer.from(external.map(row=>row.sha256+'  '+row.path).join('\n')+'\n'))
assert.deepEqual(readdirSync(root).sort(),files.map(row=>row.name).concat('frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS').sort())
current();guard()
console.log(JSON.stringify({root,files:files.length,leaves:7,frozen:{bytes:metadata.bytes,sha256:metadata.sha256},localChecksumEntries:5,externalChecksumEntries:2,fixtureCreated:false,sourcePreparationOnly:true,fullBuilderImported:false,testsInvoked:false,fullGoalComplete:false}))
