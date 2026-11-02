import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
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


const selfPath=join(work,'launcher-next-build-cpu-driver-03.mjs'),expectedHead='c707508c362b24f7d9b616bd2560f38ac1a234da';
assert.equal(new URL(import.meta.url).pathname,selfPath);
const dataSpecs=[{"name":"launcher-next-build-current-input-snapshot-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-input-snapshot-01.json","bytes":1454762,"sha256":"dd68d71bc324207bf3a09ca32ee6a2e68ec65e78b580cee253b527ba73586765","identity":{"dev":"16777234","ino":"521791659","uid":"501","mode":"33152","size":"1454762","mtimeNs":"1793595718248721136","ctimeNs":"1793595718254926871"}},{"name":"launcher-next-build-current-input-snapshot-seal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-input-snapshot-seal-01.json","bytes":4358,"sha256":"66d7c6df988c570794f31a67edca5b5fdc8721a6a78ac433c6b88cc2a40871b9","identity":{"dev":"16777234","ino":"521791662","uid":"501","mode":"33152","size":"4358","mtimeNs":"1793595718340688495","ctimeNs":"1793595718346939243"}},{"name":"launcher-next-build-current-input-snapshot-actual-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-input-snapshot-actual-01.json","bytes":8478,"sha256":"8a352defffe9df09109de0c2d65daa31b81ff94dd59018f4f7b25c63df23b152","identity":{"dev":"16777234","ino":"521791703","uid":"501","mode":"33152","size":"8478","mtimeNs":"1793595782609566086","ctimeNs":"1793595782609566086"}},{"name":"launcher-next-build-authenticated-dist-baseline-01.json","bytes":44137,"sha256":"f0653b95199db7e9583b272703659e46a322355174f20388aa7a39a831defd14","identity":{"dev":"16777234","ino":"521777033","uid":"501","mode":"33152","size":"44137","mtimeNs":"1793587873169985500","ctimeNs":"1793587873169985500"}},{"name":"launcher-next-build-current-tree-actual-01.json","bytes":8645,"sha256":"68494d39c6f355901a2e43a12668cbfa9f109c2267e215f7e524f264c4ff63db","identity":{"dev":"16777234","ino":"521782939","uid":"501","mode":"33152","size":"8645","mtimeNs":"1793591851217784996","ctimeNs":"1793591851217784996"}},{"name":"launcher-next-build-mutable-output-custody-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-mutable-output-custody-01.json","bytes":2230,"sha256":"37310dc4108f95d93b0c1d3455d8820f9bce97c26c5b326e151585e2b550a7f0","identity":{"dev":"16777234","ino":"521789647","uid":"501","mode":"33152","size":"2230","mtimeNs":"1793594211358132134","ctimeNs":"1793594211358132134"}}],modules=[{"name":"launcher-build-sealed-gzip-tree-01.mjs","bytes":7261,"sha256":"cdad0a4ec9191115180a23aee852d7b700dc278736b8dd4aa5af0b74febb4722","identity":{"dev":"16777234","ino":"521779346","uid":"501","mode":"33152","size":"7261","mtimeNs":"1793590938043049558","ctimeNs":"1793590938043049558"}},{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}},{"name":"launcher-build-tree-verifier-01.mjs","bytes":13944,"sha256":"58d3255aff0746d5c4396b4f040eeafa5d1b94491ddb4d8ee74440b8f2736630","identity":{"dev":"16777234","ino":"521777842","uid":"501","mode":"33152","size":"13944","mtimeNs":"1793589761071299390","ctimeNs":"1793589761071299390"}},{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"}},{"name":"launcher-build-gzip-01.mjs","bytes":4383,"sha256":"ce3a3ab61a1f8cbbbceac27002e36a5556bcd325fb5cd144abd154cd3299d5d7","identity":{"dev":"16777234","ino":"521775776","uid":"501","mode":"33152","size":"4383","mtimeNs":"1793586273866630841","ctimeNs":"1793586273866630841"}},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"}},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],stageArchive={"name":"shared-stage","relative":".beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz","bytes":11089386,"sha256":"ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4","path":"/Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz","identity":{"dev":"16777234","ino":"518832162","uid":"501","mode":"33152","size":"11089386","mtimeNs":"1793338238954606949","ctimeNs":"1793338238954606949"},"headerHex":"1f8b0800000000000013","footerCrc32":1391637961,"footerIsize":94743892,"deflateBytes":11089368},sourceLedger={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-source-ledger-01.json","bytes":882700,"sha256":"3002c6a579aec166a385e29c97a291e4bdaa19e951f64ec79d135ba80c9d63bd","identity":{"dev":"16777234","ino":"521776526","uid":"501","mode":"33152","size":"882700","mtimeNs":"1793587312185936494","ctimeNs":"1793587312185936494"}},config={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}},hostExpected={"path":"host.d.ts","bytes":22236,"sha256":"dbcdfb17729afeff2f674215f9784f48c11ae46b35e5601268309c8accc1a841","identity":{"dev":"16777234","ino":"235488313","uid":"501","mode":"33188","size":"22236","mtimeNs":"1793461967464614653","ctimeNs":"1793461967464614653"},"nlink":"1","matchesGitBlob":true};
const allowedEnvironment=new Set(['HOME','PATH','LANG','LC_ALL','NODE_DISABLE_COMPILE_CACHE','__CF_USER_TEXT_ENCODING','TMPDIR','TMP','TEMP','TOCKTEAM_CPU_BUILD_OWNER_PIN']);
assert.ok(Object.keys(process.env).every(key=>allowedEnvironment.has(key)));
for(const [key,value] of Object.entries({HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'}))assert.equal(process.env[key],value);
const pinText=process.env.TOCKTEAM_CPU_BUILD_OWNER_PIN;assert.ok(typeof pinText==='string'&&Buffer.byteLength(pinText)<=4096);
const marker=JSON.parse(pinText);
assert.deepEqual(Object.keys(marker).sort(),['bytes','identity','path','sha256']);assert.match(marker.sha256,/^[a-f0-9]{64}$/);assert.ok(Number.isSafeInteger(marker.bytes)&&marker.bytes>0&&marker.bytes<=65536);
const ownedRoot=dirname(marker.path);assert.equal(basename(marker.path),'owner.json');assert.equal(dirname(ownedRoot),join(repo,'.cache'));assert.match(basename(ownedRoot),/^launcher-reviewed-cpu-build\.noindex-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);
function check(spec,retain=false){const x=checkedFile(spec.path??join(work,spec.name),spec.bytes>65536?spec.bytes:65536,retain);assert.equal(x.bytes,spec.bytes);assert.equal(x.sha256,spec.sha256);assert.deepEqual(x.identity,spec.identity);return x}
const owner=JSON.parse(check(marker,true).content.toString('utf8'));
assert.deepEqual(Object.keys(owner).sort(),['driver','head','nonce','phaseTmp','root','schema','scope']);
assert.equal(owner.schema,'launcher-reviewed-cpu-build-owner/v1');assert.equal(owner.head,expectedHead);assert.match(owner.nonce,/^[a-f0-9]{64}$/);assert.deepEqual(owner.scope,['dist','host.d.ts']);
assert.equal(owner.root.path,ownedRoot);assert.equal(owner.phaseTmp,join(ownedRoot,'tmp.noindex'));assert.equal(owner.driver.path,selfPath);check(owner.driver);
function rootIdentity(){
 assert.equal(realpathSync(ownedRoot),ownedRoot);const s=lstatSync(ownedRoot,{bigint:true});
 assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o777)===0o700);
 return{path:ownedRoot,...Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(s[key])]))};
}
function guardOwner(){assert.deepEqual(rootIdentity(),owner.root);check(marker);check(owner.driver);assert.ok(process.connected,'Owning CPU supervisor disconnected')}
guardOwner();assert.ok(typeof process.send==='function');
for(const key of ['TMPDIR','TMP','TEMP'])assert.equal(process.env[key],owner.phaseTmp);
assert.equal(realpathSync(owner.phaseTmp),owner.phaseTmp);const tmpStat=lstatSync(owner.phaseTmp,{bigint:true});assert.ok(tmpStat.isDirectory()&&!tmpStat.isSymbolicLink()&&tmpStat.uid===BigInt(process.getuid())&&(Number(tmpStat.mode)&0o777)===0o700);
const tmpRootIdentity=Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(tmpStat[key])]));
const gitEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_OPTIONAL_LOCKS:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1'};
const gitPrefix=['--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-c','core.untrackedCache=false'];
const git=args=>execFileSync('/usr/bin/git',[...gitPrefix,...args],{cwd:repo,env:gitEnv,encoding:'utf8',timeout:30000,maxBuffer:65536});
function guardStatic(afterBuild=false){
 guardOwner();check(config);assert.equal(git(['rev-parse','HEAD']).trim(),expectedHead);
 const status=git(['status','--porcelain=v1','--untracked-files=all']);assert.ok(status===''||(afterBuild&&status===' M host.d.ts\n'),'Unexpected repository change');
 for(const s of [...modules,...dataSpecs,sourceLedger,stageArchive])check(s);
 assert.equal(realpathSync(owner.phaseTmp),owner.phaseTmp);const s=lstatSync(owner.phaseTmp,{bigint:true});assert.deepEqual(Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(s[key])])),tmpRootIdentity);
}
const outputNames=new Set(['before.json','outputs.json','driver-result.json']);
function saveOwned(name,chunks,cap=65536){
 assert.ok(outputNames.has(name));assert.ok(cap===65536||cap===4*1024*1024);guardOwner();
 const path=join(ownedRoot,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});const fd=openSync(path,'wx',0o600),errors=[],digest=createHash('sha256');let bytes=0,identity=full(fstatSync(fd,{bigint:true}));
 try{
  for(const chunk of chunks){guardOwner();assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);const part=Buffer.from(chunk);assert.ok(part.length<=65536&&bytes+part.length<=cap);writeFileSync(fd,part);digest.update(part);bytes+=part.length;identity=full(fstatSync(fd,{bigint:true}))}
  fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}));
 }catch(error){errors.push(error)}try{closeSync(fd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'Owned CPU driver write or close failed');
 const result=checkedFile(path,cap,false);assert.equal(result.bytes,bytes);assert.equal(result.sha256,digest.digest('hex'));assert.deepEqual(result.identity,identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);guardOwner();
 return{path,bytes,sha256:result.sha256,identity:result.identity};
}
function saveRecord(name,value){return saveOwned(name,[JSON.stringify(value,null,2)+'\n'])}
async function awaitStart(){
 let timer,onMessage,onDisconnect;
 try{return await new Promise((resolve,reject)=>{
  onMessage=value=>{try{assert.deepEqual(Object.keys(value).sort(),['kind','nonce','parentPid','pid']);assert.equal(value.kind,'start-cpu-build');assert.equal(value.nonce,owner.nonce);assert.equal(value.parentPid,process.ppid);assert.equal(value.pid,process.pid);resolve()}catch(error){reject(error)}};
  onDisconnect=()=>reject(new Error('CPU supervisor disconnected before start'));
  process.once('message',onMessage);process.once('disconnect',onDisconnect);
  timer=setTimeout(()=>reject(new Error('Owned CPU start gate timed out')),10000);
  process.send({kind:'cpu-build-ready',nonce:owner.nonce,pid:process.pid},error=>{if(error)reject(error)});
 })}finally{clearTimeout(timer);process.removeListener('message',onMessage);process.removeListener('disconnect',onDisconnect)}
}
const started=new Date().toISOString(),result={schema:'launcher-reviewed-cpu-build-driver/v1',head:expectedHead,nonce:owner.nonce,started,complete:false,limits:{stageMutationAllowed:false,stagingOrPackageRun:false,appGuiNativeRuntimeOrThirdPartyCommandExecuted:false,dependencyTreeIntegrityClaimed:false,hostileConcurrentRenameSafetyClaimed:false,fullGoalComplete:false}};
try{
 await awaitStart();guardStatic();console.log(JSON.stringify({event:'cpu-driver-started',head:expectedHead}));
 const {readPinnedJsonArray}=await import(pathToFileURL(join(work,'launcher-build-sealed-json-array-01.mjs')).href);
 const {loadPinnedJsonParser}=await import(pathToFileURL(join(work,'launcher-build-json-parser-loader-01.mjs')).href);
 const {comparePinnedGzipTree}=await import(pathToFileURL(join(work,'launcher-build-sealed-gzip-tree-01.mjs')).href);
 const {createNodeInventoryPorts}=await import(pathToFileURL(join(work,'launcher-build-tree-node-ports-01.mjs')).href);
 const {createInventoryTreeVerifier}=await import(pathToFileURL(join(work,'launcher-build-tree-verifier-01.mjs')).href);
 const Parser=loadPinnedJsonParser(),sourceRows=[],rowDigest=createHash('sha256');
 const sourceSeal=await readPinnedJsonArray({source:dataSpecs[0],Parser,arrayKey:'inputs',expectedCount:3117,onRow(row){assert.equal(row.type,'file');assert.ok(sourceRows.length<5000);sourceRows.push({...row,identity:{...row.identity}});rowDigest.update(JSON.stringify(row)+'\n')}});
 assert.equal(sourceSeal.complete,true);assert.equal(rowDigest.digest('hex'),'2feef29f8743ac9720e9819deb5e34a2310f060c709d05b67f2748da4113cb40');
 const inputAdmission=JSON.parse(check(dataSpecs[2],true).content.toString('utf8'));assert.equal(inputAdmission.accepted,true);assert.equal(inputAdmission.observedTerminal.exitCode,0);assert.deepEqual(inputAdmission.dataset,dataSpecs[0]);
 const baseline=JSON.parse(check(dataSpecs[3],true).content.toString('utf8'));assert.equal(baseline.dist.length,225);
 const expectedByPath=new Map(baseline.dist.map(row=>[row.path,row])),namesByDir=new Map();
 for(const row of baseline.dist)if(row.directory)namesByDir.set(row.path,[]);
 for(const row of baseline.dist)if(row.path!=='dist'){assert.ok(namesByDir.has(dirname(row.path)));namesByDir.get(dirname(row.path)).push(basename(row.path))}
 for(const names of namesByDir.values())names.sort();

 const treeAdmission=JSON.parse(check(dataSpecs[4],true).content.toString('utf8'));assert.equal(treeAdmission.accepted,true);
 function checkInput(row,hashBody){
  const logical=join(repo,row.path);assert.deepEqual(full(lstatSync(logical,{bigint:true})),row.identity,'Input identity changed: '+row.path);assert.equal(realpathSync(logical),row.canonicalPath);
  if(hashBody){const current=checkedFile(row.canonicalPath,Math.max(1,row.bytes),false);assert.equal(current.bytes,row.bytes);assert.equal(current.sha256,row.sha256,'Input SHA changed: '+row.path);assert.deepEqual(current.identity,row.identity)}
 }
 function verifyInputs(afterBuild=false){
  let bytes=0,files=0,mutableHostInput=false;
  for(const row of sourceRows){if(afterBuild&&row.path==='host.d.ts'){mutableHostInput=true;continue}checkInput(row,true);files++;bytes+=row.bytes}
  for(const row of sourceRows)if(!(afterBuild&&row.path==='host.d.ts'))checkInput(row,false);
  return{files,fileBytes:bytes,mutableHostInputExcludedAfterAuthorizedWrite:mutableHostInput,sourceSeal};
 }
 async function verifyStage(label){
  let consumed=0;const totals={entries:292383,files:232813,directories:40739,symlinks:18831,fileBytes:2626559813};
  const compared=await comparePinnedGzipTree({source:{path:stageArchive.path,bytes:stageArchive.bytes,sha256:stageArchive.sha256,identity:stageArchive.identity,headerHex:stageArchive.headerHex,decodedBytes:stageArchive.footerIsize,crc32:stageArchive.footerCrc32},Parser,arrayKey:'stage',expectedCount:292383,maxExpandedBytes:94743892,timeoutMs:300000,createTree(){
   const v=createInventoryTreeVerifier(createNodeInventoryPorts(repo),{root:'.stage',uid:process.getuid(),expectedEntries:292383,expectedFiles:232813,expectedDirectories:40739,expectedSymlinks:18831,expectedFileBytes:2626559813});
   return{consume(row){v.consume(row);consumed++;if(consumed%25000===0)console.log(JSON.stringify({event:'cpu-stage-progress',label,entries:consumed,accepted:false}))},finish(){return v.finish()},verifyPostRead(){return v.verifyPostRead()}};
  }});
  assert.equal(compared.rows,292383);assert.equal(consumed,292383);assert.equal(compared.source.complete,true);assert.equal(compared.source.expandedSha256,'c5af37f957584de998344fb301866a68901e44a822a2e8a2ed5deefb3d77e6dc');assert.equal(compared.tree.metadataSha256,'a01f537d06b28c953643d99cdad2f51e779f23f3060e00f79df76a28acb88a53');
  for(const [key,value]of Object.entries(totals))assert.equal(compared.tree[key],value);assert.equal(compared.tree.postReadVerified,true);return compared;
 }
 result.inputsBefore=verifyInputs();assert.equal(result.inputsBefore.files,3117);assert.equal(result.inputsBefore.fileBytes,236334630);
 result.stageBefore=await verifyStage('before');
 const io=createNodeInventoryPorts(repo),mutable=new Map(),preDirectories=new Map();
 const guarded={...io,stat(path){const id=io.stat(path),s=lstatSync(join(repo,path),{bigint:true});assert.deepEqual(full(s),id);if(s.isDirectory())preDirectories.set(path,id);if(s.isFile()){assert.equal(s.nlink,1n);mutable.set(path,{path,identity:id,nlink:'1'})}return id}};
 const distVerifier=createInventoryTreeVerifier(guarded,{root:'dist',uid:process.getuid(),expectedEntries:225,expectedFiles:207,expectedDirectories:18,expectedSymlinks:0,expectedFileBytes:66642672});
 for(const row of baseline.dist)distVerifier.consume(row);distVerifier.finish();result.distBefore=distVerifier.verifyPostRead();
 assert.equal(result.distBefore.metadataSha256,'f78acbd66768f43bc79d1d129322ebb8db868612cbd083a54b1edaf66c4c68af');assert.equal(mutable.size,207);
 const host=check({...hostExpected,path:join(repo,'host.d.ts')});assert.equal(lstatSync(join(repo,'host.d.ts'),{bigint:true}).nlink,1n);mutable.set('host.d.ts',{path:'host.d.ts',identity:host.identity,nlink:'1'});
 guardStatic();for(const row of sourceRows)checkInput(row,false);
 const mutableDigest=createHash('sha256');
 for(const row of [...mutable.values()].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)){const s=lstatSync(join(repo,row.path),{bigint:true});assert.deepEqual(full(s),row.identity);assert.equal(s.nlink,1n);mutableDigest.update(JSON.stringify(row)+'\n')}
 result.mutableBefore={paths:208,identitySha256:mutableDigest.digest('hex'),allLinkCountsOne:true};
 assert.equal(result.mutableBefore.identitySha256,'6613f07d911bf4a0db3beaddf4b6e0c9605c3f9b4d7390551bb0528a44ebc513');

 function guardMutable(){
  guardOwner();
  for(const [path,id]of preDirectories){assert.deepEqual(io.stat(path),id);const found=io.names(path,namesByDir.get(path).length,1024*1024);assert.equal(found.complete,true);assert.deepEqual([...found.names].sort(),namesByDir.get(path))}
  for(const row of mutable.values()){const s=lstatSync(join(repo,row.path),{bigint:true});assert.deepEqual(full(s),row.identity);assert.equal(s.nlink,1n)}
  for(const [path,id]of preDirectories)assert.deepEqual(io.stat(path),id);
 }
 guardMutable();
 result.beforeReceipt=saveRecord('before.json',{...result,sourceSnapshot:dataSpecs[0],mutableScope:owner.scope,complete:false});
 // Last no-await guards before the explicitly authorized builder mutation.
 guardMutable();
 console.log(JSON.stringify({event:'cpu-build-import-started',source:'scripts/build.mjs'}));
 await import(pathToFileURL(join(repo,'scripts/build.mjs')).href);
 result.builderReturned=true;guardStatic(true);
 result.inputsAfter=verifyInputs(true);result.stageAfter=await verifyStage('after');
 // Output paths and directory names must match the authenticated prior shape.
 // File bytes are new build output; unknown added paths are rejected before stat.
 const capturedIds=new Map(),outputRows=[];let outputBytes=0;
 function capture(path){
  const expected=expectedByPath.get(path);assert.ok(expected);const id=io.stat(path),s=lstatSync(join(repo,path),{bigint:true});assert.deepEqual(full(s),id);assert.equal(s.uid,BigInt(process.getuid()));assert.equal(Number(s.mode),expected.mode);capturedIds.set(path,id);
  if(expected.directory){
   assert.ok(s.isDirectory()&&!s.isSymbolicLink());const names=io.names(path,namesByDir.get(path).length,1024*1024);assert.equal(names.complete,true);assert.deepEqual([...names.names].sort(),namesByDir.get(path));outputRows.push({path,directory:true,mode:expected.mode});
   for(const name of namesByDir.get(path))capture(path+'/'+name);
  }else{
   assert.ok(s.isFile()&&!s.isSymbolicLink());assert.equal(s.nlink,1n);const bytes=Number(s.size);assert.ok(Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=256*1024*1024);const file=io.hashFile(path,bytes,id);assert.deepEqual(file.identity,id);outputBytes+=bytes;assert.ok(outputBytes<=512*1024*1024);outputRows.push({path,bytes,sha256:file.sha256,mode:expected.mode});
  }
 }
 capture('dist');assert.equal(outputRows.length,225);
 const postPorts={...io,stat(path){const id=io.stat(path);assert.ok(capturedIds.has(path));assert.deepEqual(id,capturedIds.get(path),'Owned output changed after capture: '+path);return id}};
 const newVerifier=createInventoryTreeVerifier(postPorts,{root:'dist',uid:process.getuid(),expectedEntries:225,expectedFiles:207,expectedDirectories:18,expectedSymlinks:0,expectedFileBytes:outputBytes});
 for(const row of outputRows)newVerifier.consume(row);newVerifier.finish();result.distAfter=newVerifier.verifyPostRead();
 for(const [path,id]of capturedIds)assert.deepEqual(io.stat(path),id);
 const currentHost=checkedFile(join(repo,'host.d.ts'),4*1024*1024,false);assert.equal(lstatSync(join(repo,'host.d.ts'),{bigint:true}).nlink,1n);
 result.hostAfter={path:'host.d.ts',bytes:currentHost.bytes,sha256:currentHost.sha256,identity:currentHost.identity};
 const manifestPrefix=JSON.stringify({schema:'launcher-owned-cpu-build-outputs/v1',head:expectedHead,nonce:owner.nonce,hostDeclaration:result.hostAfter,dist:result.distAfter}).slice(0,-1)+',"outputs":[\n';
 function* chunks(){yield manifestPrefix;for(let i=0;i<outputRows.length;i++)yield(i?',\n':'')+JSON.stringify(outputRows[i]);yield'\n]}\n'}
 result.outputManifest=saveOwned('outputs.json',chunks(),4*1024*1024);
 guardStatic(true);for(const row of sourceRows)if(row.path!=='host.d.ts')checkInput(row,false);for(const [path,id]of capturedIds)assert.deepEqual(io.stat(path),id);assert.deepEqual(full(lstatSync(join(repo,'host.d.ts'),{bigint:true})),currentHost.identity);assert.equal(lstatSync(join(repo,'host.d.ts'),{bigint:true}).nlink,1n);
 result.complete=true;
}catch(error){result.error=error?.stack??String(error);process.exitCode=1}
finally{
 result.finished=new Date().toISOString();
 try{result.resultReceipt=saveRecord('driver-result.json',result);console.log(JSON.stringify({event:'cpu-driver-terminal',complete:result.complete,error:result.error??'',result:result.resultReceipt}))}catch(error){process.exitCode=1;console.log(JSON.stringify({event:'cpu-driver-result-save-failed',error:error?.stack??String(error),complete:false}))}
 if(process.connected)process.disconnect();
}
if(!result.complete)process.exitCode=1;
