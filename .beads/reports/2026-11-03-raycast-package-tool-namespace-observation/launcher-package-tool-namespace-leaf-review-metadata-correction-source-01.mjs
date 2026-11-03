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


const originalPin={"name":"launcher-package-tool-namespace-reader-caller-source-review-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-reader-caller-source-review-03.json","bytes":30663,"sha256":"02b72167557cead36905fffbc6d731e3e9d83d8708372040faa8b8ffd9ba5533","identity":{"dev":"16777234","ino":"521926232","uid":"501","mode":"33152","size":"30663","mtimeNs":"1793714123713001609","ctimeNs":"1793714123713001609"}},originalFile=checkedFile(originalPin.path,65536);assert.equal(originalFile.sha256,originalPin.sha256);assert.deepEqual(originalFile.identity,originalPin.identity);const original=JSON.parse(originalFile.content.toString());
const mapPin={"name":"launcher-package-tool-namespace-cold-entry-map-candidate-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-cold-entry-map-candidate-02.json","bytes":30535,"sha256":"094e7a66f23a29f1732c0dca4e5e59387272307c2bb104fe17f8ef57ba20c512","identity":{"dev":"16777234","ino":"521924895","uid":"501","mode":"33152","size":"30535","mtimeNs":"1793712202482738103","ctimeNs":"1793712202482738103"}},mf=checkedFile(mapPin.path,65536);assert.equal(mf.sha256,mapPin.sha256);assert.deepEqual(mf.identity,mapPin.identity);const map=JSON.parse(mf.content.toString()),known=[{"name":"launcher-package-tool-namespace-session-config-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-config-01.json","bytes":2325,"sha256":"1c46c69f8366ff65aa31c84ce3a6f3c42f902468f6bc3b4f6db34b3b4ecd9d7d","identity":{"dev":"16777234","ino":"521921475","uid":"501","mode":"33152","size":"2325","mtimeNs":"1793709050058319008","ctimeNs":"1793709050058319008"}},{"name":"launcher-package-tool-namespace-session-contract-01.json","bytes":7802,"sha256":"68091438a9c25191cc625de1be1a09262835f4928568b967b5b5c4f2c4c694be","identity":{"dev":"16777234","ino":"521921192","uid":"501","mode":"33152","size":"7802","mtimeNs":"1793708747302452215","ctimeNs":"1793708747302452215"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-contract-01.json"},{"name":"launcher-package-tool-namespace-session-cold-loader-contract-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-cold-loader-contract-01.json","bytes":3970,"sha256":"76846416bdd7104b844333ed15cf85d76c1eb05d8238b6aa0df413cd949fa08a","identity":{"dev":"16777234","ino":"521923620","uid":"501","mode":"33152","size":"3970","mtimeNs":"1793710979473289777","ctimeNs":"1793710979473289777"}},{"name":"launcher-package-tool-namespace-cold-entry-map-candidate-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-cold-entry-map-candidate-02.json","bytes":30535,"sha256":"094e7a66f23a29f1732c0dca4e5e59387272307c2bb104fe17f8ef57ba20c512","identity":{"dev":"16777234","ino":"521924895","uid":"501","mode":"33152","size":"30535","mtimeNs":"1793712202482738103","ctimeNs":"1793712202482738103"}},{"name":"launcher-package-tool-namespace-cold-entry-map-root-check-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-cold-entry-map-root-check-02.json","bytes":7152,"sha256":"c7380708670821a68531ff87f20f5e8a21b9dd91253bb49bb203528a893bd698","identity":{"dev":"16777234","ino":"521925286","uid":"501","mode":"33152","size":"7152","mtimeNs":"1793712746182080506","ctimeNs":"1793712746182080506"}},{"name":"launcher-package-tool-payload-root-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-candidate-01.json","bytes":8805,"sha256":"da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec","identity":{"dev":"16777234","ino":"521918530","uid":"501","mode":"33152","size":"8805","mtimeNs":"1793705675935122923","ctimeNs":"1793705675935122923"}},{"name":"launcher-package-tool-payload-root-inputs-root-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-root-check-01.json","bytes":14929,"sha256":"5cb8e663e0cb05336b52e01c68d39da1c43f7ad216387c7d33fc68620261443d","identity":{"dev":"16777234","ino":"521919557","uid":"501","mode":"33152","size":"14929","mtimeNs":"1793706326298617171","ctimeNs":"1793706326298617171"}},{"name":"launcher-package-production-source-roots-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-source-roots-candidate-01.json","bytes":39861,"sha256":"68b75709f853fc38717f781bd3dd25ac1b4c3ae8c1afa5331201916648c63d8e","identity":{"dev":"16777234","ino":"521901820","uid":"501","mode":"33152","size":"39861","mtimeNs":"1793686059040193061","ctimeNs":"1793686059040193061"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-01.json","bytes":28452,"sha256":"ded98c2a19244d2312d53a0923b0f0b6c8724d1616cade730fd5f0094375aeca","identity":{"dev":"16777234","ino":"521918173","uid":"501","mode":"33152","size":"28452","mtimeNs":"1793705276332293934","ctimeNs":"1793705276332293934"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-02.json","bytes":24652,"sha256":"165fa433aef4ebd94d257546741392ce6825a999a5529761be8d5f4ac7198e2a","identity":{"dev":"16777234","ino":"521918174","uid":"501","mode":"33152","size":"24652","mtimeNs":"1793705276337013532","ctimeNs":"1793705276337013532"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-03.json","bytes":24622,"sha256":"7da720a818fb0e8d38deea18db8a90792c53649fde568d2815d74812c78a55e0","identity":{"dev":"16777234","ino":"521918175","uid":"501","mode":"33152","size":"24622","mtimeNs":"1793705276340725621","ctimeNs":"1793705276340725621"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-04.json","bytes":25623,"sha256":"c0c4f663715a7d8f340597ca9a91fb51a0311e3d2606c8ed09066213b23b8d74","identity":{"dev":"16777234","ino":"521918176","uid":"501","mode":"33152","size":"25623","mtimeNs":"1793705276344710493","ctimeNs":"1793705276344710493"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-05.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-05.json","bytes":24417,"sha256":"510076464cc506e43e3582801ed82a01fa80e0d86951b7a39ae735f96e177a78","identity":{"dev":"16777234","ino":"521918177","uid":"501","mode":"33152","size":"24417","mtimeNs":"1793705276348815111","ctimeNs":"1793705276348815111"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-06.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-06.json","bytes":25304,"sha256":"b3a4c2e217f25c18c52d6b842de4b51f7ac73b58e088fbbfec98cc3f68188459","identity":{"dev":"16777234","ino":"521918178","uid":"501","mode":"33152","size":"25304","mtimeNs":"1793705276352781359","ctimeNs":"1793705276352781359"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-07.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-07.json","bytes":25070,"sha256":"8294d07254855c243340adf4a741139ae6b7290f6aadae44c8cbb4819b3254b6","identity":{"dev":"16777234","ino":"521918179","uid":"501","mode":"33152","size":"25070","mtimeNs":"1793705276356666276","ctimeNs":"1793705276356666276"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-08.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-08.json","bytes":24525,"sha256":"a7aa0f01687365f48f61f61297dde260d70fc1bf34168fd6cc2678ce651c635e","identity":{"dev":"16777234","ino":"521918180","uid":"501","mode":"33152","size":"24525","mtimeNs":"1793705276359684387","ctimeNs":"1793705276359684387"}},{"name":"launcher-package-tool-payload-root-inputs-shard-01-09.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-shard-01-09.json","bytes":6171,"sha256":"938482e6e74a907d510e86eceb72506d7e145b8388a4d38a396178c86e521bbf","identity":{"dev":"16777234","ino":"521918181","uid":"501","mode":"33152","size":"6171","mtimeNs":"1793705276362740081","ctimeNs":"1793705276362740081"}}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},graphPin={"name":"launcher-package-builder-declared-graph-candidate-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-candidate-02.json","bytes":1015608,"sha256":"aad6c59117f77cfa936161020b782a45f88c0aa41d26c77ac1fc7c0d5b6a0f83","identity":{"dev":"16777234","ino":"521886692","uid":"501","mode":"33152","size":"1015608","mtimeNs":"1793674887607305026","ctimeNs":"1793674887607305026"}};
const expected=new Map([...map.sources,...known,nodePin,graphPin].map(p=>[p.path,p])),actual=new Map(),verified=[];
for(const p of expected.values()){
 if(p.path===graphPin.path){actual.set(p.path,p);continue}
 if(p.path===nodePin.path){assert.deepEqual(full(lstatSync(p.path,{bigint:true})),p.identity);actual.set(p.path,p);continue}
 assert.ok(p.bytes<=65536);const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);
 const pin={...p,identity:f.identity};actual.set(p.path,pin);verified.push(pin)
}
assert.equal(verified.length,30);
const changed=[];function correct(v,location='$'){
 if(!v||typeof v!=='object')return v
 if(typeof v.path==='string'&&Number.isSafeInteger(v.bytes)&&typeof v.sha256==='string'&&v.identity){
  const expected=actual.get(v.path);assert.ok(expected,'Unexpected pin path: '+v.path);assert.equal(v.bytes,expected.bytes);assert.equal(v.sha256,expected.sha256);
  for(const key of ['dev','ino','uid','mode','size'])assert.equal(v.identity[key],expected.identity[key]);
  for(const key of ['mtimeNs','ctimeNs'])if(v.identity[key]!==expected.identity[key])changed.push({location,path:v.path,field:key,reported:v.identity[key],correct:expected.identity[key]});
  return{...v,identity:expected.identity}
 }
 if(Array.isArray(v))return v.map((x,i)=>correct(x,location+'['+i+']'))
 return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,correct(x,location+'.'+k)]))
}
const corrected=correct(original);function semantics(v){if(!v||typeof v!=='object')return v;if(typeof v.path==='string'&&Number.isSafeInteger(v.bytes)&&typeof v.sha256==='string'&&v.identity){const{identity,...rest}=v;return rest}if(Array.isArray(v))return v.map(semantics);return Object.fromEntries(Object.entries(v).map(([k,x])=>[k,semantics(x)]))}
assert.deepEqual(semantics(corrected),semantics(original));assert.ok(changed.length>0);
corrected.metadataCorrection={original:originalPin,reason:'Reviewer confirmed exact BigInt raw reads, followed by manual unquoted ~1.79e18 numeric literals in the report builder; Number precision was lost before String().',sourceFilesChanged:false,semanticReviewUnchanged:true,onlyPinIdentityObjectsCorrected:true,all30CurrentSmallFilesReverified:verified,nodeRuntimeFull7MatchedKnownPinBodyNotRehashed:true,historicalGraphReferenceTakenOnlyFromAuthenticatedSmallInputIndex:true,historicalGraphWasNotOpenedOrRestatted:true,allNonIdentityFieldsSemanticallyIdentical:true,originalSerializedFullIdentityClaimsSupersededByThisRootVerification:true,changedFields:changed};
const after=saveNew('launcher-package-tool-namespace-reader-caller-source-review-04.json',JSON.stringify(corrected)+'\n');
console.log(JSON.stringify({review:after,currentSmallPins:verified.length,changedIdentityFields:changed.length,semanticFieldsUnchanged:true}));
