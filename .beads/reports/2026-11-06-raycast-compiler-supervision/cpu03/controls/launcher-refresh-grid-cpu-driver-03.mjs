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


const selfPath=join(work,'launcher-refresh-grid-cpu-driver-03.mjs'),expectedHead='0d7fa867c4d41db8055d5fa60e7e314a98204558';
assert.equal(new URL(import.meta.url).pathname,selfPath);
const dataSpecs=[{"name":"launcher-refresh-grid-build-inputs-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-build-inputs-01.json","bytes":1932783,"sha256":"72f943c63d7786142d755165d9567e89231bfc2638c279ee80c92ae6dc1cad60","identity":{"dev":"16777234","ino":"524988260","uid":"501","mode":"33152","size":"1932783","mtimeNs":"1793973881428807886","ctimeNs":"1793973881428807886"}},{"name":"launcher-refresh-grid-build-inputs-seal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-build-inputs-seal-01.json","bytes":839,"sha256":"b16b56d8239449bf55192e7df8d56d56a41d96052370acfa5ded2a5688f771c1","identity":{"dev":"16777234","ino":"524988261","uid":"501","mode":"33152","size":"839","mtimeNs":"1793973881434054492","ctimeNs":"1793973881434054492"}},{"name":"launcher-refresh-grid-build-input-admission-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-build-input-admission-01.json","bytes":1201,"sha256":"eca18eda439110c3b8720f07e9cc17a356573c55cf1c398258c597eca1724548","identity":{"dev":"16777234","ino":"524988287","uid":"501","mode":"33152","size":"1201","mtimeNs":"1793973912297181559","ctimeNs":"1793973912297181559"}},{"name":"launcher-refresh-grid-dist-baseline-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-dist-baseline-01.json","bytes":44750,"sha256":"33d025fc4de1bb0ca818b92fe08adc8a7243f71d4359d68379927dc15d126ab9","identity":{"dev":"16777234","ino":"524988262","uid":"501","mode":"33152","size":"44750","mtimeNs":"1793973881479753467","ctimeNs":"1793973881479753467"}},{"name":"launcher-staged-refresh-root-admission-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-root-admission-01.json","bytes":35583,"sha256":"16abb6a3bd9e0c1674270c0146ecee5625783065545a7d1c9821b9cf70bd752b","identity":{"dev":"16777234","ino":"521809515","uid":"501","mode":"33152","size":"35583","mtimeNs":"1793612007052474725","ctimeNs":"1793612007052474725"}},{"name":"launcher-refresh-grid-partial-dist-baseline-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-partial-dist-baseline-03.json","bytes":18588,"sha256":"f5e6ae587613eb09b51ba76791ab47423a22de95048f639f032df118ca1095dc","identity":{"dev":"16777234","ino":"524992017","uid":"501","mode":"33152","size":"18588","mtimeNs":"1793978485746144366","ctimeNs":"1793978485746144366"}}],modules=[{"name":"launcher-build-sealed-gzip-tree-01.mjs","bytes":7261,"sha256":"cdad0a4ec9191115180a23aee852d7b700dc278736b8dd4aa5af0b74febb4722","identity":{"dev":"16777234","ino":"521779346","uid":"501","mode":"33152","size":"7261","mtimeNs":"1793590938043049558","ctimeNs":"1793590938043049558"}},{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}},{"name":"launcher-build-tree-verifier-01.mjs","bytes":13944,"sha256":"58d3255aff0746d5c4396b4f040eeafa5d1b94491ddb4d8ee74440b8f2736630","identity":{"dev":"16777234","ino":"521777842","uid":"501","mode":"33152","size":"13944","mtimeNs":"1793589761071299390","ctimeNs":"1793589761071299390"}},{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"}},{"name":"launcher-build-gzip-01.mjs","bytes":4383,"sha256":"ce3a3ab61a1f8cbbbceac27002e36a5556bcd325fb5cd144abd154cd3299d5d7","identity":{"dev":"16777234","ino":"521775776","uid":"501","mode":"33152","size":"4383","mtimeNs":"1793586273866630841","ctimeNs":"1793586273866630841"}},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"}},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],stageArchive={"name":"shared-stage","relative":".beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz","bytes":11089386,"sha256":"ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4","path":"/Users/taowang/projects/tockteam/.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz","identity":{"dev":"16777234","ino":"518832162","uid":"501","mode":"33152","size":"11089386","mtimeNs":"1793338238954606949","ctimeNs":"1793338238954606949"},"headerHex":"1f8b0800000000000013","footerCrc32":1391637961,"footerIsize":94743892,"deflateBytes":11089368},sourceLedger={"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-next-build-current-source-ledger-01.json","bytes":882700,"sha256":"3002c6a579aec166a385e29c97a291e4bdaa19e951f64ec79d135ba80c9d63bd","identity":{"dev":"16777234","ino":"521776526","uid":"501","mode":"33152","size":"882700","mtimeNs":"1793587312185936494","ctimeNs":"1793587312185936494"}},config={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}},hostExpected={"path":"host.d.ts","bytes":22236,"sha256":"dbcdfb17729afeff2f674215f9784f48c11ae46b35e5601268309c8accc1a841","identity":{"dev":"16777234","ino":"235488313","uid":"501","mode":"33188","size":"22236","mtimeNs":"1793598833893611993","ctimeNs":"1793598833893611993"},"nlink":"1","matchesGitBlob":true};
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
 assert.equal(sourceSeal.complete,true);assert.equal(rowDigest.digest('hex'),'86266fc029f35cd5707b1631bb16c84219e3e8116af484f8347411ffbfd9800e');
 const inputAdmission=JSON.parse(check(dataSpecs[2],true).content.toString('utf8'));assert.equal(inputAdmission.accepted,true);assert.equal(inputAdmission.observedTerminal.exitCode,0);assert.deepEqual(inputAdmission.dataset,dataSpecs[0]);
 const baseline=JSON.parse(check(dataSpecs[3],true).content.toString('utf8'));assert.equal(baseline.dist.length,225);
 const partial=JSON.parse(check(dataSpecs[5],true).content.toString('utf8'));assert.equal(partial.schema,'owned-failed-generated-prewrite-baseline/v1');assert.equal(partial.classification,'failed-unaccepted-output-only');assert.equal(partial.notAcceptedOutputShape,true);assert.equal(partial.rows.length,81);
 const archived=JSON.parse(check(partial.archiveReceipt,true).content.toString('utf8'));assert.equal(archived.schema,'failed-cpu-output-archive/v1');assert.equal(archived.acceptanceClaimed,false);assert.equal(archived.sourceUnchanged,true);assert.deepEqual(archived.sourceInventory,partial.sourceInventory);check(partial.sourceInventory);assert.equal(archived.files.length,71);assert.equal(archived.directories.length,11);
 function guardArchive(){check(partial.archiveReceipt);assert.deepEqual(directoryPin(archived.archiveRoot),archived.archiveRootIdentity);for(const file of archived.files){check(file);assert.equal(lstatSync(file.path,{bigint:true}).nlink,1n)}for(const dir of archived.directories){assert.equal(realpathSync(dir.path),dir.path);assert.deepEqual(full(lstatSync(dir.path,{bigint:true})),dir.identity);assert.deepEqual(readdirSync(dir.path).sort(),[...dir.children].sort())}}
 guardArchive();result.failedPredecessorPreserved=partial.archiveReceipt;
 const preNamesByDir=new Map();for(const row of partial.rows)if(row.directory)preNamesByDir.set(row.path,[]);for(const row of partial.rows)if(row.path!=='dist'){assert.ok(preNamesByDir.has(dirname(row.path)));preNamesByDir.get(dirname(row.path)).push(basename(row.path))}for(const names of preNamesByDir.values())names.sort();
 const expectedByPath=new Map(baseline.dist.map(row=>[row.path,row])),namesByDir=new Map();
 for(const row of baseline.dist)if(row.directory)namesByDir.set(row.path,[]);
 for(const row of baseline.dist)if(row.path!=='dist'){assert.ok(namesByDir.has(dirname(row.path)));namesByDir.get(dirname(row.path)).push(basename(row.path))}
 for(const names of namesByDir.values())names.sort();

 const treeAdmission=JSON.parse(check(dataSpecs[4],true).content.toString('utf8'));assert.equal(treeAdmission.finiteStageRefreshAdmitted,true);assert.equal(treeAdmission.actualExternalToolExitZeroObserved,true);assert.equal(treeAdmission.sessionRetired,true);assert.equal(treeAdmission.stage.overrides.length,4);const stageOverrides=new Map(treeAdmission.stage.overrides.map(item=>[item.target,item]));assert.equal(stageOverrides.size,4);check(treeAdmission.stage.outputAuthority);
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
  let consumed=0,matchedTargetRows=0;const logicalRows=createHash('sha256');const totals={entries:292383,files:232813,directories:40739,symlinks:18831,fileBytes:2626608809};
  const compared=await comparePinnedGzipTree({source:{path:stageArchive.path,bytes:stageArchive.bytes,sha256:stageArchive.sha256,identity:stageArchive.identity,headerHex:stageArchive.headerHex,decodedBytes:stageArchive.footerIsize,crc32:stageArchive.footerCrc32},Parser,arrayKey:'stage',expectedCount:292383,maxExpandedBytes:94743892,timeoutMs:300000,createTree(){
   const v=createInventoryTreeVerifier(createNodeInventoryPorts(repo),{root:'.stage',uid:process.getuid(),expectedEntries:292383,expectedFiles:232813,expectedDirectories:40739,expectedSymlinks:18831,expectedFileBytes:2626608809});
   return{consume(row){let acceptedRow=row;const item=stageOverrides.get(row.path);if(item){assert.equal(row.bytes,item.oldBytes);assert.equal(row.sha256,item.oldSha256);assert.equal(row.mode,Number(item.published.identity.mode));const published=checkedFile(item.published.path,Math.max(1,item.newBytes),false);assert.equal(published.bytes,item.newBytes);assert.equal(published.sha256,item.newSha256);assert.deepEqual(published.identity,item.published.identity);acceptedRow={path:row.path,bytes:item.newBytes,sha256:item.newSha256,mode:row.mode};matchedTargetRows++}v.consume(acceptedRow);logicalRows.update(JSON.stringify(acceptedRow)+'\n');consumed++;if(consumed%25000===0)console.log(JSON.stringify({event:'cpu-stage-progress',label,entries:consumed,accepted:false}))},finish(){return v.finish()},verifyPostRead(){return v.verifyPostRead()}};
  }});
  assert.equal(compared.rows,292383);assert.equal(consumed,292383);assert.equal(compared.source.complete,true);assert.equal(compared.source.expandedSha256,'c5af37f957584de998344fb301866a68901e44a822a2e8a2ed5deefb3d77e6dc');assert.equal(compared.tree.metadataSha256,'e38d99dba81374aa2a5b7e14752ba232af9bfa7eb022de16d9adc5740606f9e6');
  for(const [key,value]of Object.entries(totals))assert.equal(compared.tree[key],value);assert.equal(compared.tree.postReadVerified,true);assert.equal(matchedTargetRows,4);const logicalRowsSha256=logicalRows.digest('hex');assert.equal(logicalRowsSha256,treeAdmission.stage.logicalRowsSha256);check(treeAdmission.stage.outputAuthority);return{...compared,logicalRowsSha256,matchedTargetRows};
 }
 result.inputsBefore=verifyInputs();assert.equal(result.inputsBefore.files,3117);assert.equal(result.inputsBefore.fileBytes,236391744);
 result.stageBefore=await verifyStage('before');
 const io=createNodeInventoryPorts(repo),mutable=new Map(),preDirectories=new Map();
 const guarded={...io,stat(path){const id=io.stat(path),s=lstatSync(join(repo,path),{bigint:true});assert.deepEqual(full(s),id);if(s.isDirectory())preDirectories.set(path,id);if(s.isFile()){assert.equal(s.nlink,1n);mutable.set(path,{path,identity:id,nlink:'1'})}return id}};
 const distVerifier=createInventoryTreeVerifier(guarded,{root:'dist',uid:process.getuid(),expectedEntries:81,expectedFiles:70,expectedDirectories:11,expectedSymlinks:0,expectedFileBytes:24200313});
 for(const row of partial.rows)distVerifier.consume(row);distVerifier.finish();result.distBefore=distVerifier.verifyPostRead();
 assert.equal(result.distBefore.metadataSha256,partial.tree.metadataSha256);assert.equal(mutable.size,70);
 const host=check({...hostExpected,path:join(repo,'host.d.ts')});assert.equal(lstatSync(join(repo,'host.d.ts'),{bigint:true}).nlink,1n);mutable.set('host.d.ts',{path:'host.d.ts',identity:host.identity,nlink:'1'});
 guardStatic();for(const row of sourceRows)checkInput(row,false);
 const mutableDigest=createHash('sha256');
 for(const row of [...mutable.values()].sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0)){const s=lstatSync(join(repo,row.path),{bigint:true});assert.deepEqual(full(s),row.identity);assert.equal(s.nlink,1n);mutableDigest.update(JSON.stringify(row)+'\n')}
 result.mutableBefore={paths:71,identitySha256:mutableDigest.digest('hex'),allLinkCountsOne:true};
 assert.equal(result.mutableBefore.identitySha256,partial.mutableIdentitySha256);

 function guardMutable(){
  guardOwner();
  for(const [path,id]of preDirectories){assert.deepEqual(io.stat(path),id);const found=io.names(path,preNamesByDir.get(path).length,1024*1024);assert.equal(found.complete,true);assert.deepEqual([...found.names].sort(),preNamesByDir.get(path))}
  for(const row of mutable.values()){const s=lstatSync(join(repo,row.path),{bigint:true});assert.deepEqual(full(s),row.identity);assert.equal(s.nlink,1n)}
  for(const [path,id]of preDirectories)assert.deepEqual(io.stat(path),id);
 }
 guardMutable();
 result.beforeReceipt=saveRecord('before.json',{...result,sourceSnapshot:dataSpecs[0],mutableScope:owner.scope,complete:false});
 // Last no-await guards before the explicitly authorized builder mutation.
 guardArchive();guardMutable();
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
 guardArchive();
 result.complete=true;
}catch(error){result.error=error?.stack??String(error);process.exitCode=1}
finally{
 result.finished=new Date().toISOString();
 try{result.resultReceipt=saveRecord('driver-result.json',result);console.log(JSON.stringify({event:'cpu-driver-terminal',complete:result.complete,error:result.error??'',result:result.resultReceipt}))}catch(error){process.exitCode=1;console.log(JSON.stringify({event:'cpu-driver-result-save-failed',error:error?.stack??String(error),complete:false}))}
 if(process.connected)process.disconnect();
}
if(!result.complete)process.exitCode=1;
