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



const cfg={"index":{"name":"launcher-package-complete-tool-expectation-index-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-complete-tool-expectation-index-01.json","bytes":55552,"sha256":"91e89ef4129eb2d1a84ffae3d8e6254f0f55080f0191b02452915cd9478c84b0","identity":{"dev":"16777234","ino":"522062029","uid":"501","mode":"33152","size":"55552","mtimeNs":"1793830441370051414","ctimeNs":"1793830441370051414"}},"ancestors":{"name":"launcher-package-tool-ancestor-projection-index-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-ancestor-projection-index-01.json","bytes":16322,"sha256":"043533165107fd79e187c66519e9fea08af3605d72179ceb0b47e5956851a5c9","identity":{"dev":"16777234","ino":"522061662","uid":"501","mode":"33152","size":"16322","mtimeNs":"1793829765101624955","ctimeNs":"1793829765101624955"}},"tree":{"name":"launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs"},"outer":[{"path":"/Users/taowang/projects/tockteam","identity":{"dev":"16777234","ino":"1959328","uid":"501","mode":"16877","size":"1504","mtimeNs":"1793598824127554712","ctimeNs":"1793598824127554712"}},{"path":"/Users/taowang/projects/tockteam/node_modules","identity":{"dev":"16777234","ino":"482664119","uid":"501","mode":"16877","size":"960","mtimeNs":"1793240512646988279","ctimeNs":"1793240512646988279"}}]};

// Cost simulation only. Virtual ports return pinned metadata and hash labels;
// this does not open, enumerate, hash or verify any original package path.
function own(p){const f=checkedFile(p.path,65536,true);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const index=JSON.parse(own(cfg.index).content),ancestors=JSON.parse(own(cfg.ancestors).content),known=new Map(),roots=new Map(),dirs=new Map(),records=[],ancestorRows=[];
function put(path,identity,directory){if(known.has(path)){assert.deepEqual(known.get(path).identity,identity);assert.equal(known.get(path).directory,directory)}else known.set(path,{identity,directory})}
for(const r of cfg.outer)put(r.path,r.identity,true)
for(const p of ancestors.shards)for(const r of JSON.parse(own(p).content).rows){put(r.path,r.identity,true);ancestorRows.push(r)}
for(const p of index.rootShards)for(const plan of JSON.parse(own(p).content).rows)roots.set(plan.builderIndex,{plan,records:[]})
for(const p of index.recordShards)for(const r of JSON.parse(own(p).content).records){const ctx=roots.get(r.builderIndex),path=join(ctx.plan.base,r.row.path),item={...r,path,recordIndex:records.length};ctx.records.push(item);records.push(item);put(path,r.identity,r.row.directory===true);if(r.row.directory===true)dirs.set(path,{item,names:[]})}
for(const item of records)if(item.path!==roots.get(item.builderIndex).plan.sourceRoot.path)dirs.get(dirname(item.path)).names.push(basename(item.path))
for(const d of dirs.values())d.names.sort()
assert.equal(records.length,7769);assert.equal(roots.size,262);assert.equal(dirs.size,949);assert.equal(known.size,8324);assert.equal(ancestorRows.length,815)
own(cfg.tree);const {createInventoryTreeVerifier}=await import(pathToFileURL(cfg.tree.path).href)
const depth=path=>{assert.ok(path===repo||path.startsWith(repo+'/'));assert.equal(known.get(path).directory,true);return path===repo?1:path.slice(repo.length+1).split('/').length+1}
const parent=path=>path===repo?repo:dirname(path),modes=['old','optimized'],totals={old:0,optimized:0},parts={},counts={stat:0,names:0,hashFile:0},statsByBaseParentDepth={},rootsByBaseParentDepth={}
const G=(path,mode)=>mode==='old'?2*depth(path):depth(path)+1
const L=(path,mode)=>2*G(parent(path),mode)+1
const P=(path,mode)=>2*G(parent(path),mode)+2
function N(ctx,path,mode){const children=dirs.get(path).names.length;return 2*L(ctx.plan.base,mode)+3*L(path,mode)+2*P(path,mode)+2*G(ctx.plan.base,mode)+2*G(path,mode)+(children+1)*(2*G(path,mode)+1)+2}
function H(ctx,item,mode){const path=item.path,reads=Math.ceil(item.row.bytes/65536)+1;return 2*L(ctx.plan.base,mode)+3*L(path,mode)+P(path,mode)+P(dirname(path),mode)+2*G(ctx.plan.base,mode)+2*G(dirname(path),mode)+5+reads*(2*G(dirname(path),mode)+3)}
function charge(category,fn){parts[category]??={old:0,optimized:0};for(const mode of modes){const n=fn(mode);assert.ok(Number.isSafeInteger(n)&&n>=0);parts[category][mode]+=n;totals[mode]+=n}}
for(const r of [...cfg.outer,...ancestorRows])charge('knownParentPreflight',m=>L(r.path,m)+P(r.path,m))
for(const ctx of roots.values()){const d=depth(parent(ctx.plan.base));rootsByBaseParentDepth[d]=(rootsByBaseParentDepth[d]??0)+1;charge('portsConstruction',m=>G(ctx.plan.base,m)+P(ctx.plan.base,m)+L(ctx.plan.base,m))}
for(const r of records)charge('allMetadataPreflight',m=>L(r.path,m)+P(r.path,m))
for(const [path,d]of dirs)charge('namesPreflight',m=>N(roots.get(d.item.builderIndex),path,m))
let idealReads=0,fileBytes=0,first3960Bytes=0,first3960Reads=0;
for(const ctx of roots.values()){
 const p=ctx.plan,byRelative=new Map(ctx.records.map(r=>[r.row.path,r])),baseDepth=depth(parent(p.base));
 const ports={
  stat(relative){const r=byRelative.get(relative);assert.ok(r);counts.stat++;statsByBaseParentDepth[baseDepth]=(statsByBaseParentDepth[baseDepth]??0)+1;charge('verifierStats',m=>L(r.path,m));return r.identity},
  names(relative){const path=join(p.base,relative),d=dirs.get(path);assert.ok(d);counts.names++;charge('verifierNames',m=>N(ctx,path,m));return{names:[...d.names],complete:true}},
  readLink(){throw new Error('The pinned cost model has no links')},
  hashFile(relative,bytes,captured,description){const r=byRelative.get(relative);assert.ok(r);assert.equal(bytes,r.row.bytes);assert.deepEqual(captured,r.identity);assert.deepEqual(description,r.row);counts.hashFile++;charge('fileHashes',m=>H(ctx,r,m));const n=Math.ceil(bytes/65536)+1;idealReads+=n;fileBytes+=bytes;if(counts.hashFile<=3960){first3960Bytes+=bytes;first3960Reads+=n}return{sha256:r.row.sha256,identity:r.identity}}
 };
 const verifier=createInventoryTreeVerifier(ports,{root:p.root,uid:501,expectedEntries:p.entries,expectedFiles:p.files,expectedDirectories:p.directories,expectedSymlinks:0,expectedFileBytes:p.fileBytes,maxNameBytes:p.maxNameBytes,maxActiveNameBytes:p.maxActiveNameBytes,maxDepth:p.maxDepth,maxPathBytes:4096})
 for(const r of ctx.records)verifier.consume(r.row)
 verifier.finish();verifier.verifyPostRead();charge('rootEndGuard',m=>G(p.base,m))
}
for(const [path]of known)charge('finalIdentityPass',m=>L(path,m)+P(path,m))
assert.deepEqual(counts,{stat:77514,names:1898,hashFile:6820});assert.equal(idealReads,14301);assert.equal(fileBytes,70493976);assert.equal(first3960Bytes,24458933);assert.equal(first3960Reads,8057)
console.log(JSON.stringify({schema:'complete-tool-core-method-cost-simulation/v1',totals,parts,counts,rootsByBaseParentDepth,statsByBaseParentDepth,idealReads,fileBytes,first3960Bytes,first3960Reads,optimizedHeadroom:4000000-totals.optimized,unchangedLimit:4000000,originalPackageFilesystemQueries:0,originalPackageFileBytesRead:0,physicalSourceVerified:false,shortReadsMayIncreaseCost:true,toolExecutionAdmitted:false,wholeGoalComplete:false}))
