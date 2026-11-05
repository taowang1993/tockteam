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



const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const started=process.hrtime.bigint(),cutoff=started+1800000000000n
function deadline(){assert.ok(process.hrtime.bigint()<cutoff,'Runtime copy exceeded 30-minute acceptance window')}
function runtimeGuard(){deadline();assert.deepEqual({...process.env},environment);assert.equal(process.arch,'arm64');assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeIdentity);assert.deepEqual(folderIdentity(),bootstrapFolder)}
function own(p){runtimeGuard();assert.equal(dirname(p.path),work);assert.equal(basename(p.path),p.name);const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const scope=JSON.parse(own(cfg.scope).content),codeBefore=own(cfg.code),review=JSON.parse(own(cfg.review).content)
assert.equal(review.schema,'runtime-private-copy-review/v1')
assert.deepEqual(review.scope,cfg.scope);assert.deepEqual(review.code,cfg.code)
assert.deepEqual(review.perspectives,['code simplification','security and hardening','performance optimization'])
assert.equal(review.materialFindings,0);assert.equal(review.runtimeCopyGo,true);assert.equal(review.actualPackageOwnerGo,false)
assert.equal(scope.head,cfg.expectedHead)
assert.equal(scope.inputBudget.totalFiles,4247);assert.equal(scope.inputBudget.totalBytes,133625650)
// Each validated packet name is <=80 ASCII chars: JSON names need at most83 bytes each plus brackets.
assert.ok(Math.max(scope.source.files,scope.aliasSource.files)*83+2<=scope.inputBudget.maxSourceNameBytesPerInput)
const sourceRoot=scope.source.root,sourcePasses=[],ops={sourcePacketReads:0,sourcePacketBytes:0,decodedEvents:0,normalizedEntries:0,aliasInputRecords:0}
let sourceLocked=false,retainedAliasRowBytes=0,retainedDirectoryRowBytes=0,directories=0,directoriesSealed=false,previousSourceIndex=-1
const dirsByPath=new Map(),aliasRows=[],aliasesByPath=new Map(),terminalMembers=new Map(),matchedTerminals=new Set(),matchedAliases=new Set(),rootAliases=[0,0]
const keys7=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const falseFlags={metadataCandidateOnly:true,currentStageTreeAuthenticated:false,sourcePayloadProvenanceAttested:false,physicalAliasesVerified:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
function sourceGuard(){assert.equal(sourceLocked,false);runtimeGuard();assert.equal(realpathSync(sourceRoot),sourceRoot);assert.deepEqual(full(lstatSync(sourceRoot,{bigint:true})),scope.source.rootIdentity)}
function namesDigest(names){const h=createHash('sha256').update('[');for(let i=0;i<names.length;i++){if(i)h.update(',');h.update(JSON.stringify(names[i]))}return h.update(']').digest('hex')}
for(const name of ['launcher-package-runtime-private-copy-result-02.json','launcher-package-runtime-private-copy-failure-02.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const accepted=JSON.parse(own(scope.source.returned).content),acceptedCaller=JSON.parse(own(scope.source.callerAcceptance).content)
assert.deepEqual(acceptedCaller.returned,scope.source.returned)
assert.equal(acceptedCaller.allNewOwnOutputFileBodiesAndFull7Verified,true)
assert.deepEqual(accepted.rootIdentity,scope.source.rootIdentity);assert.deepEqual(acceptedCaller.rootIdentity,scope.source.rootIdentity)
const aliasCaller=JSON.parse(own(scope.aliasSource.callerAcceptance).content),aliasReturned=JSON.parse(own(scope.aliasSource.returned).content)
assert.equal(aliasCaller.schema,'runtime-alias-data-caller-acceptance/v1');assert.deepEqual(aliasCaller.returned,scope.aliasSource.returned);assert.equal(aliasCaller.allNewOwnOutputBodiesAndFull7Verified,true)
assert.deepEqual(aliasCaller.rootIdentity,scope.aliasSource.rootIdentity);assert.deepEqual(aliasReturned.rootIdentity,scope.aliasSource.rootIdentity)
for(const p of Object.values(scope.modules))own(p)
const {planRuntimeRowCandidate}=await import(pathToFileURL(scope.modules.rowNormalizer.path).href)
const {assertRuntimeJoinedControlHeaders}=await import(pathToFileURL(scope.modules.controlHeaders.path).href)
const {classifyRuntimeResourcePath}=await import(pathToFileURL(scope.modules.pathSelector.path).href)
function rootTag(relative){assert.ok(typeof relative==='string'&&Buffer.byteLength(relative)<=335);assert.equal(Buffer.from(relative).toString('utf8'),relative);assert.ok(!/[\u0000-\u001f\u007f]/u.test(relative));const parts=relative.split('/');assert.ok(parts.every(p=>p&&p!=='.'&&p!=='..'));if(parts[0]==='dsh-runtime')return 0;if(parts[0]==='node-runtime')return 1;throw Error('Unselected request path')}
function ordinal(index,tag){const span=scope.decoding.rootEntrySpans.find(v=>v.runtimeRoot===tag);assert.ok(Number.isSafeInteger(index)&&span&&index>=span.first&&index<=span.last)}
function absolute(relative){const p=relative===''?join(repo,'.stage'):join(repo,'.stage',relative);assert.ok(Buffer.byteLength(p)<=1024);assert.equal(Buffer.from(p).toString('utf8'),p);assert.ok(!/[\u0000-\u001f\u007f]/u.test(p));assert.ok(p.startsWith(repo+'/.stage'));return p}
function idObject(id,kind){assert.ok(Array.isArray(id)&&id.length===7);for(let i=0;i<7;i++){assert.ok(typeof id[i]==='string'&&id[i].length<=64);assert.match(id[i],i>=5?/^(?:0|-?[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/)}assert.equal(id[2],String(process.getuid()));assert.ok(Number.isSafeInteger(Number(id[3]))&&Number.isSafeInteger(Number(id[4])));const mode=BigInt(id[3]),type=kind==='file'?0o100000n:kind==='directory'?0o40000n:0o120000n;assert.equal(mode&0o170000n,type);return Object.fromEntries(keys7.map((k,i)=>[k,id[i]]))}
function candidate(tag,index,runtimeRoot,relative,id,extra,normalize){ordinal(index,runtimeRoot);if(runtimeRoot===null){assert.equal(tag,1);assert.equal(index,0);assert.equal(relative,'')}else assert.equal(rootTag(relative),runtimeRoot);idObject(id,tag===0?'file':tag===1?'directory':'alias');const mode=Number(id[3]),p=relative===''?'.stage':'.stage/'+relative,logical=tag===0?{path:p,bytes:Number(id[4]),sha256:extra,mode}:tag===1?{path:p,directory:true,mode}:{path:p,symlink:extra,mode},request={record:{kind:'logical-row',stageRecordIndex:index,runtimeRoot,row:logical},identityRecord:[0,index,...id]};if(tag===2)request.linkRecord=[2,index,extra];const expected=tag===1?[1,index,runtimeRoot,relative,id]:[tag,index,runtimeRoot,relative,id,extra];assert.equal(JSON.stringify(normalize(request)),JSON.stringify(expected));idObject(id,tag===0?'file':tag===1?'directory':'alias');absolute(relative)}
function sealDirectories(){assert.equal(directories,40739);for(const d of dirsByPath.values()){if(d.relative!==''){const parent=dirname(d.relative)==='.'?'':dirname(d.relative);assert.ok(dirsByPath.has(parent),'Missing directory parent')}}let matched=0;for(const known of scope.knownSourceDirectories){if(known.path==='.'){assert.equal(Number(known.identity.mode)&0o170000,0o40000);assert.equal(known.identity.uid,String(process.getuid()));continue}assert.ok(known.path==='.stage'||known.path.startsWith('.stage/'));const relative=known.path==='.stage'?'':known.path.slice(7),d=dirsByPath.get(relative);assert.ok(d);assert.deepEqual(idObject(d.id,'directory'),known.identity);matched++}assert.equal(matched,10);directoriesSealed=true}
function validateAlias(row,normalize){assert.ok(Array.isArray(row)&&row.length===5);const rowBytes=Buffer.byteLength(JSON.stringify(row)+'\n');assert.ok(rowBytes<=scope.requestContract.maxAliasRowBytes);assert.ok(retainedAliasRowBytes+rowBytes<=scope.inputBudget.retainedAliasRowSerializationBytes);assert.ok(retainedAliasRowBytes+rowBytes+retainedDirectoryRowBytes<=scope.inputBudget.combinedRetainedSerializationBytes)
 const[index,tag,id,record,terminal]=row;assert.ok(tag===0||tag===1);ordinal(index,tag);assert.ok(index>previousSourceIndex);assert.ok(record&&typeof record==='object'&&!Array.isArray(record));assert.deepEqual(Object.keys(record).sort(),['path','literalTarget','resolvedPath','kind','reason','expansions','steps','metadataCandidateOnly','copyEligible'].sort());assert.equal(record.metadataCandidateOnly,true);assert.equal(record.copyEligible,false);assert.equal(record.reason,null);assert.ok(record.kind==='directory'||record.kind==='file-candidate');assert.ok(Number.isSafeInteger(record.steps)&&record.steps>=0&&record.steps<=4096);assert.ok(Number.isSafeInteger(record.expansions)&&record.expansions>=1&&record.expansions<=64);assert.equal(rootTag(record.path),tag);assert.ok(record.path.includes('/'));candidate(2,index,tag,record.path,id,record.literalTarget,normalize);assert.ok(!aliasesByPath.has(record.path));assert.ok(typeof record.literalTarget==='string'&&!/[\u0000-\u001f\u007f]/u.test(record.literalTarget));assert.equal(Buffer.from(record.literalTarget).toString('utf8'),record.literalTarget);const literalBytes=Buffer.byteLength(record.literalTarget);assert.ok(literalBytes>=1&&literalBytes<=196);assert.equal(BigInt(id[4]),BigInt(literalBytes))
 const targetTag=rootTag(record.resolvedPath),kind=record.kind==='directory'?'directory':'file';assert.ok(Array.isArray(terminal)&&terminal.length===5);assert.equal(terminal[0],kind);assert.equal(terminal[2],targetTag);candidate(kind==='file'?0:1,terminal[1],targetTag,record.resolvedPath,terminal[3],terminal[4],normalize);if(kind==='directory')assert.equal(terminal[4],null);else assert.match(terminal[4],/^[a-f0-9]{64}$/);if(terminalMembers.has(record.resolvedPath))assert.deepEqual(terminalMembers.get(record.resolvedPath),terminal);else{assert.ok(terminalMembers.size<scope.graphBudget.distinctTerminals);terminalMembers.set(record.resolvedPath,terminal)}
 assert.ok(aliasRows.length<18831);previousSourceIndex=index;rootAliases[tag]++;retainedAliasRowBytes+=rowBytes;aliasRows.push(row);aliasesByPath.set(record.path,row);ops.aliasInputRecords++}
function readAliases(normalize){const source=scope.aliasSource,seen=new Set(),names=[],stats={kind:'alias',files:0,bytes:0,catalogs:0,indexes:0,shards:0,records:0,wireBytes:0},wire=createHash('sha256');let complete=false
 function guard(){assert.equal(sourceLocked,false);deadline();runtimeGuard();assert.equal(realpathSync(source.root),source.root);assert.deepEqual(full(lstatSync(source.root,{bigint:true})),source.rootIdentity);deadline()}
 function packet(p,maximum){try{guard();assert.ok(typeof p.name==='string'&&p.name.length<=80&&/^[a-z0-9-]+\.json$/.test(p.name));assert.equal(p.path,join(source.root,p.name));assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>=0&&p.bytes<=maximum&&maximum<=65536);assert.ok(!seen.has(p.name)&&seen.size<source.files);assert.ok(ops.sourcePacketReads<scope.inputBudget.totalFiles&&p.bytes<=scope.inputBudget.totalBytes-ops.sourcePacketBytes);const f=checkedFile(p.path,maximum,true);deadline();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);guard();const encoded=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(f.content),value=JSON.parse(encoded);assert.equal(JSON.stringify(value)+'\n',encoded);assert.ok(stats.bytes+p.bytes<=source.bytes);seen.add(p.name);names.push(p.name);stats.files++;stats.bytes+=p.bytes;ops.sourcePacketReads++;ops.sourcePacketBytes+=p.bytes;return value}catch(error){sourceLocked=true;throw error}}
 try{const result=packet(source.result,65536),summary=packet(source.summary,65536),inputs=packet(source.inputs,65536);for(const[value,schema]of[[result,'result'],[summary,'summary'],[inputs,'inputs']]){assert.equal(value.schema,'runtime-alias-data-'+schema+'/v1');assert.equal(value.head,source.historicalHead);for(const[k,v]of Object.entries(falseFlags))assert.equal(value[k],v)}for(const value of[result,inputs]){assert.deepEqual(value.scope,source.expectedScope);assert.deepEqual(value.code,source.expectedDriver)}assert.deepEqual(result.inputs,source.inputs);assert.deepEqual(result.summary,source.summary);assert.deepEqual(result.topCatalogs,source.topCatalogs);assert.equal(result.resolution.allAliasTargetsResolvedInAcceptedMetadata,true);assert.equal(result.resolution.unresolvedAliases,0);assert.equal(result.resolution.missingTerminalAliases,0);assert.deepEqual(result.output,summary.output)
 for(const cp of result.topCatalogs){assert.equal(cp.name,'alias-catalog-'+String(stats.catalogs).padStart(4,'0')+'.json');assert.equal(cp.firstPageIndex,stats.indexes);const catalog=packet(cp,32768);assert.equal(catalog.schema,'runtime-alias-data-index-catalog/v1');assert.equal(catalog.firstPageIndex,stats.indexes);assert.equal(catalog.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(catalog.rows)&&catalog.rows.length>0&&catalog.rows.length<=32);assert.equal(catalog.rows.length,cp.pages)
  for(const ip of catalog.rows){assert.equal(ip.name,'alias-index-'+String(stats.indexes).padStart(4,'0')+'.json');assert.equal(ip.firstShardIndex,stats.shards);assert.equal(ip.firstRecordIndex,stats.records);const index=packet(ip,32768);assert.equal(index.schema,'runtime-alias-data-index/v1');assert.equal(index.firstShardIndex,stats.shards);assert.equal(index.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(index.rows)&&index.rows.length>0&&index.rows.length<=24);assert.equal(index.rows.length,ip.shards);const before=stats.records
   for(const dp of index.rows){assert.equal(dp.name,'alias-'+String(stats.shards).padStart(4,'0')+'.json');assert.equal(dp.firstRecordIndex,stats.records);const data=packet(dp,32768);assert.equal(data.schema,'runtime-alias-data-shard/v1');assert.equal(data.firstRecordIndex,stats.records);assert.equal(data.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(data.rows)&&data.rows.length>0);assert.equal(data.rows.length,data.records);assert.equal(data.records,dp.records)
    for(const row of data.rows){deadline();const line=JSON.stringify(row)+'\n',bytes=Buffer.byteLength(line);assert.ok(bytes<=3287&&stats.records<18831&&stats.wireBytes+bytes<=source.wireBytes);validateAlias(row,normalize);wire.update(line);stats.records++;stats.wireBytes+=bytes}stats.shards++;assert.ok(stats.shards<=source.shards)
   }assert.equal(stats.records-before,ip.records);stats.indexes++;assert.ok(stats.indexes<=source.indexes)
  }stats.catalogs++;assert.ok(stats.catalogs<=source.catalogs)
 }
 for(const k of['files','bytes','catalogs','indexes','shards','records','wireBytes'])assert.equal(stats[k],source[k]);assert.equal(wire.digest('hex'),source.wireSha256);assert.equal(result.output.wireSha256,source.wireSha256);assert.equal(aliasRows.length,18831);assert.equal(terminalMembers.size,4856);assert.deepEqual(rootAliases,[18827,4]);guard();assert.deepEqual(readdirSync(source.root).sort(),names.sort());assert.equal(namesDigest(names),source.exactNamesSha256);guard();stats.complete=true;sourcePasses.push(stats);complete=true
 }finally{if(!complete)sourceLocked=true}}
function entryRoot(relative){if(relative==='dsh-runtime'||relative.startsWith('dsh-runtime/'))return 0;if(relative==='node-runtime'||relative.startsWith('node-runtime/'))return 1;throw Error('Unselected terminal path')}
function checkOrdinal(index,runtimeRoot){assert.ok(Number.isSafeInteger(index)&&index>=0&&index<scope.source.counts.entries);const span=scope.decoding.rootEntrySpans.find(s=>s.runtimeRoot===runtimeRoot);assert.ok(span&&index>=span.first&&index<=span.last)}
function* stream(pass,normalize,validateControls){assert.equal(sourceLocked,false);assert.equal(pass,0);const seen=new Set(),names=[],stats={kind:'candidate',pass:pass+1,files:0,bytes:0,catalogs:0,indexes:0,shards:0,events:0,wireBytes:0,entries:0,fileEntries:0,directories:0,aliases:0,closes:0,declaredFileBytes:0},wire=createHash('sha256');let complete=false
 function packet(p,maximum){assert.equal(sourceLocked,false);try{sourceGuard();assert.ok(typeof p.name==='string'&&p.name.length<=80&&/^[a-z0-9-]+\.json$/.test(p.name));assert.equal(p.path,join(sourceRoot,p.name));assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>=0&&p.bytes<=maximum&&maximum<=65536);assert.ok(!seen.has(p.name)&&seen.size<scope.source.files);assert.ok(ops.sourcePacketReads<scope.inputBudget.totalFiles&&p.bytes<=scope.inputBudget.totalBytes-ops.sourcePacketBytes);deadline();const f=checkedFile(p.path,maximum,true);deadline();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);sourceGuard();const text=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(f.content),body=JSON.parse(text);assert.equal(JSON.stringify(body)+'\n',text);seen.add(p.name);names.push(p.name);stats.files++;stats.bytes+=p.bytes;ops.sourcePacketReads++;ops.sourcePacketBytes+=p.bytes;assert.ok(stats.bytes<=scope.source.bytes);return body}catch(e){sourceLocked=true;throw e}}
 try{
  const result=packet(scope.source.result,65536),summary=packet(scope.source.summary,65536),inputs=packet(scope.source.inputs,65536)
  assert.deepEqual(result.scope,accepted.scope);assert.deepEqual(result.code,accepted.code);assert.deepEqual(inputs.scope,accepted.scope);assert.deepEqual(inputs.code,accepted.code);assert.equal(validateControls({scope,result,summary,inputs}),true)
  for(const cpin of result.topCatalogs){assert.equal(cpin.name,'plan-catalog-'+String(stats.catalogs).padStart(4,'0')+'.json');assert.equal(cpin.firstPageIndex,stats.indexes);const catalog=packet(cpin,32768);assert.equal(catalog.schema,'runtime-joined-candidate-index-catalog/v1');assert.equal(catalog.firstPageIndex,stats.indexes);assert.equal(catalog.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(catalog.rows)&&catalog.rows.length>0&&catalog.rows.length<=32);assert.equal(catalog.rows.length,cpin.pages)
   for(const ipin of catalog.rows){assert.equal(ipin.name,'plan-index-'+String(stats.indexes).padStart(4,'0')+'.json');assert.equal(ipin.firstShardIndex,stats.shards);assert.equal(ipin.firstEventIndex,stats.events);const index=packet(ipin,32768);assert.equal(index.schema,'runtime-joined-candidate-index/v1');assert.equal(index.firstShardIndex,stats.shards);assert.equal(index.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(index.rows)&&index.rows.length>0&&index.rows.length<=24);assert.equal(index.rows.length,ipin.shards);const before=stats.events
    for(const pin of index.rows){assert.equal(pin.name,'plan-'+String(stats.shards).padStart(4,'0')+'.json');assert.equal(pin.firstEventIndex,stats.events);const data=packet(pin,32768);assert.equal(data.schema,'runtime-joined-candidate-shard/v1');assert.equal(data.firstEventIndex,stats.events);assert.equal(data.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(data.rows)&&data.rows.length>0&&data.rows.length<=4096);assert.equal(data.events,data.rows.length);assert.equal(data.events,pin.events)
     for(const row of data.rows){deadline();assert.ok(Array.isArray(row));const line=JSON.stringify(row)+'\n',lineBytes=Buffer.byteLength(line);assert.ok(lineBytes<=4096);wire.update(line);stats.events++;stats.wireBytes+=lineBytes;ops.decodedEvents++;assert.ok(stats.events<=scope.source.events&&stats.wireBytes<=scope.source.wireBytes&&ops.decodedEvents<=scope.costModel.maximumDecodedCandidateEvents)
      if(row[0]===3){assert.equal(row.length,10);assert.ok(Number.isSafeInteger(row[1])&&row[1]>=0&&row[1]<stats.entries);assert.ok(row[2]===0||row[2]===1||row[2]===null);checkOrdinal(row[1],row[2]);assert.ok(typeof row[3]==='string'&&Buffer.byteLength(row[3])<=335);if(row[2]===null)assert.equal(row[3],'');else assert.equal(entryRoot(row[3]),row[2]);assert.ok(Number.isSafeInteger(row[4])&&row[4]>=0&&row[4]<=3508);assert.ok(Number.isSafeInteger(row[5])&&row[5]>=0&&row[5]<=56586);for(const digest of row.slice(6))assert.ok(typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest));stats.closes++;assert.ok(stats.closes<=scope.source.counts.directories)}
      else{const tag=row[0];assert.ok(tag===0||tag===1||tag===2);assert.equal(row.length,tag===1?5:6);assert.equal(row[1],stats.entries);assert.ok(row[2]===0||row[2]===1||row[2]===null);checkOrdinal(row[1],row[2]);const relative=row[3],id=row[4];assert.ok(typeof relative==='string'&&Array.isArray(id)&&id.length===7);const path=row[2]===null?'.stage':'.stage/'+relative,mode=Number(id[3]),logicalRow=tag===0?{path,bytes:Number(id[4]),sha256:row[5],mode}:tag===1?{path,directory:true,mode}:{path,symlink:row[5],mode},request={record:{kind:'logical-row',stageRecordIndex:row[1],runtimeRoot:row[2],row:logicalRow},identityRecord:[0,row[1],...id]};if(tag===2)request.linkRecord=[2,row[1],row[5]];assert.equal(JSON.stringify(normalize(request)),JSON.stringify(row));if(row[2]===null){assert.equal(tag,1);assert.equal(relative,'');assert.equal(row[1],0)}else assert.equal(entryRoot(relative),row[2]);stats.entries++;ops.normalizedEntries++;assert.ok(ops.normalizedEntries<=scope.costModel.maximumCandidateNormalizations);if(tag===0){stats.fileEntries++;stats.declaredFileBytes+=Number(id[4]);assert.ok(stats.declaredFileBytes<=scope.source.counts.fileBytes)}else if(tag===1)stats.directories++;else stats.aliases++}
      yield row
     }stats.shards++;assert.ok(stats.shards<=scope.source.shards)
    }assert.equal(stats.events-before,ipin.events);stats.indexes++;assert.ok(stats.indexes<=scope.source.indexes)
   }stats.catalogs++;assert.ok(stats.catalogs<=scope.source.catalogs)
  }
  assert.equal(stats.files,scope.source.files);assert.equal(stats.bytes,scope.source.bytes);assert.equal(stats.events,scope.source.events);assert.equal(stats.wireBytes,scope.source.wireBytes);assert.equal(wire.digest('hex'),scope.source.wireSha256);assert.equal(stats.entries,scope.source.counts.entries);assert.equal(stats.fileEntries,scope.source.counts.files);assert.equal(stats.directories,scope.source.counts.directories);assert.equal(stats.aliases,scope.source.counts.symlinks);assert.equal(stats.closes,scope.source.counts.directories);assert.equal(stats.declaredFileBytes,scope.source.counts.fileBytes);assert.equal(stats.shards,scope.source.shards);assert.equal(stats.indexes,scope.source.indexes);assert.equal(stats.catalogs,scope.source.catalogs);sourceGuard();const sorted=names.sort();deadline();assert.deepEqual(readdirSync(sourceRoot).sort(),sorted);deadline();assert.equal(namesDigest(sorted),scope.source.exactNamesSha256);sourceGuard();stats.complete=true;sourcePasses.push(stats);complete=true
 }finally{if(!complete)sourceLocked=true}
}

const {mkdirSync,mkdtempSync,symlinkSync,readlinkSync,statfsSync}=await import('node:fs')
const {isAbsolute,resolve}=await import('node:path')
own(scope.copy.copier);own(scope.copy.reader)
const {copyPinnedRuntimeFile}=await import(pathToFileURL(scope.copy.copier.path).href)
const {readPinnedFileSpan}=await import(pathToFileURL(scope.copy.reader.path).href)
const selectedProof=JSON.parse(own(scope.copy.selectionProof).content)
assert.deepEqual(selectedProof.selected,{entries:292381,files:232812,directories:40738,aliases:18831,fileBytes:2626608809})
assert.equal(selectedProof.aliasSelection.excludedTerminals,0);assert.equal(selectedProof.aliasSelection.emptyDirectoryTerminals,0)
assert.equal(scope.copy.deadlineMs,1800000);assert.equal(scope.copy.maximumSourceGuardCalls,8000000)
let root=null,resources=null,rootFixed=null,startedPin=null,phase='preflight'
let copiedFiles=0,copiedBytes=0,verifiedBytes=0,createdDirs=0,createdLinks=0,verifiedLinks=0,reservedSourceBytes=0
let sourceGuardCalls=0,sourceAncestorChecks=0,destinationGuardCalls=0,verificationCalls=0
const destDirs=new Map(),terminalFiles=new Map(),destLinks=[],matchedCopyAliases=new Set(),matchedCopyTerminals=new Set()
const fileDigest=createHash('sha256'),linkDigest=createHash('sha256')
const fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,id[k]]))
const repoPin=scope.knownSourceDirectories.find(p=>p.path==='.');assert.ok(repoPin)
function guardSourceDirectory(relative){
 deadline();assert.ok(++sourceGuardCalls<=scope.copy.maximumSourceGuardCalls)
 assert.equal(realpathSync(repo),repo);assert.deepEqual(full(lstatSync(repo,{bigint:true})),repoPin.identity)
 let cursor=relative
 for(;;){
  assert.ok(++sourceAncestorChecks<=scope.copy.maximumSourceAncestorChecks)
  const expected=dirsByPath.get(cursor);assert.ok(expected,'Source parent not yet described')
  const path=absolute(cursor),st=lstatSync(path,{bigint:true})
  assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o022n)===0n)
  assert.deepEqual(full(st),expected.sourceIdentity,'Original source directory changed')
  if(cursor==='')break
  cursor=dirname(cursor)==='.'?'':dirname(cursor)
 }
}
function ownRoot(){
 deadline();assert.ok(root&&resources);assert.equal(realpathSync(root),root)
 const st=lstatSync(root,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid()))
 assert.deepEqual(fixed(full(st)),rootFixed)
}
function destDirPath(relative){return relative===''?resources:join(resources,relative)}
function guardDestinationDirectory(relative,relaxImmediate=false){
 ownRoot();destinationGuardCalls++;const chain=[];let cursor=relative
 for(;;){chain.push(cursor);if(cursor==='')break;cursor=dirname(cursor)==='.'?'':dirname(cursor)}
 chain.reverse()
 for(let i=0;i<chain.length;i++){
  const current=chain[i],immediate=i===chain.length-1,expected=destDirs.get(current);assert.ok(expected,'Missing owned destination directory')
  const st=lstatSync(destDirPath(current),{bigint:true})
  assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o022n)===0n)
  assert.deepEqual(immediate&&relaxImmediate?fixed(full(st)):full(st),immediate&&relaxImmediate?fixed(expected.identity):expected.identity,'Destination directory changed')
 }
}
function parentOf(relative){const p=dirname(relative);return p==='.'?'':p}
function advanceParent(relative){
 const item=destDirs.get(relative),st=lstatSync(destDirPath(relative),{bigint:true}),id=full(st)
 assert.ok(st.isDirectory()&&!st.isSymbolicLink());assert.deepEqual(fixed(id),fixed(item.identity));item.identity=id
}
function verifyDestination(pin,parent){
 const guard=()=>guardDestinationDirectory(parent)
 if(pin.bytes<=8388608){
  const r=readPinnedFileSpan({sourcePin:pin,range:{start:0,endExclusive:pin.bytes,bytes:pin.bytes,mode:'streamed-hash',chunkBytes:65536},byteBudget:pin.bytes,expectedSpanSha256:pin.sha256,guardSource:guard})
  assert.equal(r.bytes,pin.bytes);assert.equal(r.sha256,pin.sha256);assert.equal(r.sourceClosed,true);assert.equal(r.sourceIdentityMatched,true);assert.equal(r.expectedSpanDigestMatched,true)
  verificationCalls++;verifiedBytes+=r.bytes
 }else{
  const digest=createHash('sha256');let at=0
  while(at<pin.bytes){
   const bytes=Math.min(65536,pin.bytes-at),r=readPinnedFileSpan({sourcePin:pin,range:{start:at,endExclusive:at+bytes,bytes,mode:'retained',chunkBytes:65536},byteBudget:bytes,guardSource:guard})
   assert.ok(Buffer.isBuffer(r.content));assert.equal(r.content.length,bytes);assert.equal(hash(r.content),r.sha256);assert.equal(r.sourceClosed,true);assert.equal(r.sourceIdentityMatched,true)
   digest.update(r.content);at+=bytes;verifiedBytes+=bytes;verificationCalls++
  }
  assert.equal(digest.digest('hex'),pin.sha256)
 }
 assert.ok(verifiedBytes<=scope.copy.expected.bytes);guard()
 const st=lstatSync(pin.path,{bigint:true});assert.equal(st.nlink,1n);assert.deepEqual(full(st),pin.identity)
}
function syncDirectory(path,id){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length)throw new AggregateError(errors,'Directory sync/close failed')
 assert.deepEqual(full(lstatSync(path,{bigint:true})),id)
}
function limited(error,depth=0){
 const value={name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,1024),code:String(error?.code??'').slice(0,80)}
 if(depth<2&&error?.cause)value.cause=limited(error.cause,depth+1)
 return value
}
try{
 runtimeGuard();assert.equal(process.platform,'darwin')
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.expectedHead);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
 const free=statfsSync(work,{bigint:true});assert.ok(free.bavail*free.bsize>=BigInt(scope.copy.minimumFreeBytes),'Insufficient space for bounded private runtime copy')
 readAliases(planRuntimeRowCandidate);runtimeGuard()
 // Validate all literal link destinations before querying original sources or copying any body.
 for(const row of aliasRows){const record=row[3];assert.ok(!isAbsolute(record.literalTarget));const base='/runtime-copy-root',target=resolve(base,dirname(record.path),record.literalTarget);assert.ok(target.startsWith(base+'/'),'Literal alias escapes private resources')}
 root=mkdtempSync(join(work,scope.copy.rootPrefix));rootFixed=fixed(full(lstatSync(root,{bigint:true})))
 assert.equal(Number(rootFixed.mode)&0o777,0o700)
 resources=join(root,'.stage');mkdirSync(resources,{mode:0o700})
 destDirs.set('',{identity:full(lstatSync(resources,{bigint:true})),children:[],index:0})
 const owner={schema:'private-runtime-copy-owner/v1',root,resources,scope:cfg.scope,code:cfg.code,review:cfg.review,pid:process.pid,createdAt:new Date().toISOString(),privateRuntimeCopyOnly:true}
 const ownerFd=openSync(join(root,'owner.json'),'wx',0o600);try{writeFileSync(ownerFd,JSON.stringify(owner)+'\n');fsyncSync(ownerFd)}finally{closeSync(ownerFd)}
 runtimeGuard();startedPin=saveNew('launcher-package-runtime-private-copy-started-02.json',JSON.stringify(owner)+'\n');phase='copy-original-runtime'
 runtimeGuard()
 for(const row of stream(0,planRuntimeRowCandidate,assertRuntimeJoinedControlHeaders)){
  if(row[0]===3)continue
  const[kind,index,tag,relative,id,extra]=row,c=classifyRuntimeResourcePath(relative)
  if(kind===1){
   assert.ok(!dirsByPath.has(relative));const bytes=Buffer.byteLength(JSON.stringify(row)+'\n');assert.ok(retainedDirectoryRowBytes+bytes<=33554432)
   dirsByPath.set(relative,{index,tag,relative,id,sourceIdentity:idObject(id,'directory')});retainedDirectoryRowBytes+=bytes;directories++
  }
  if(kind===2){const expected=aliasesByPath.get(relative);assert.ok(expected&&!matchedCopyAliases.has(relative));assert.deepEqual([expected[0],expected[1],expected[2],expected[3].literalTarget],[index,tag,id,extra]);matchedCopyAliases.add(relative)}
  if(terminalMembers.has(relative)){const expected=terminalMembers.get(relative);assert.ok(!matchedCopyTerminals.has(relative));assert.deepEqual([kind===0?'file':kind===1?'directory':'alias',index,tag,id,kind===0?extra:null],expected);matchedCopyTerminals.add(relative)}
  if(c.selection!=='structural-root'&&c.selection!=='descendant')continue
  const parent=parentOf(relative)
  if(kind===1){
   guardSourceDirectory(relative);guardDestinationDirectory(parent)
   assert.ok(!destDirs.has(relative));const path=destDirPath(relative);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
   mkdirSync(path,{mode:Number(id[3])&0o777});advanceParent(parent)
   const st=lstatSync(path,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid()));assert.equal(Number(st.mode)&0o777,Number(id[3])&0o777)
   destDirs.set(relative,{identity:full(st),children:[],index});destDirs.get(parent).children.push(basename(relative));createdDirs++
   assert.ok(createdDirs<=scope.copy.expected.directories);guardDestinationDirectory(relative)
  }else if(kind===0){
   assert.ok(copiedFiles<scope.copy.expected.files&&reservedSourceBytes+Number(id[4])<=scope.copy.expected.bytes)
   guardSourceDirectory(parent);guardDestinationDirectory(parent)
   const source={path:absolute(relative),bytes:Number(id[4]),sha256:extra,identity:idObject(id,'file')}
   reservedSourceBytes+=source.bytes
   const destination={path:destDirPath(relative),mode:Number(id[3]),parentIdentity:destDirs.get(parent).identity}
   const result=copyPinnedRuntimeFile({source,destination,guardSource:()=>guardSourceDirectory(parent),guardDestination:()=>guardDestinationDirectory(parent,true)})
   destDirs.get(parent).identity=result.parentIdentity
   assert.equal(result.receipt.status,'copied');assert.equal(result.receipt.sourceClosed,true);assert.equal(result.receipt.destinationClosed,true);assert.equal(result.source.sha256,extra)
   const pin={path:destination.path,bytes:source.bytes,sha256:extra,identity:result.copied.identity}
   verifyDestination(pin,parent);destDirs.get(parent).children.push(basename(relative))
   copiedFiles++;copiedBytes+=source.bytes;fileDigest.update(JSON.stringify([index,relative,pin.identity,extra])+'\n')
   if(terminalMembers.has(relative))terminalFiles.set(relative,pin.identity)
   if(copiedFiles%10000===0)console.log(JSON.stringify({progress:{copiedFiles,copiedBytes,createdDirs,createdLinks},root}))
  }
 }
 runtimeGuard();sealDirectories();assert.equal(matchedCopyAliases.size,18831);runtimeGuard();assert.equal(matchedCopyTerminals.size,4856)
 assert.equal(copiedFiles,scope.copy.expected.files);assert.equal(copiedBytes,scope.copy.expected.bytes);assert.equal(verifiedBytes,copiedBytes);assert.equal(createdDirs,scope.copy.expected.directories)
 phase='copy-literal-aliases';runtimeGuard()
 for(let aliasIndex=0;aliasIndex<aliasRows.length;aliasIndex++){
  if((aliasIndex&255)===0)runtimeGuard();const row=aliasRows[aliasIndex]
  const[index,tag,id,record]=row,relative=record.path,parent=parentOf(relative),path=absolute(relative)
  guardSourceDirectory(parent);const before=lstatSync(path,{bigint:true});assert.ok(before.isSymbolicLink()&&before.uid===BigInt(process.getuid()));assert.deepEqual(full(before),idObject(id,'alias'))
  const literal=readlinkSync(path,{encoding:'buffer'});assert.ok(literal.equals(Buffer.from(record.literalTarget)));assert.equal(literal.length,Number(id[4]))
  assert.deepEqual(full(lstatSync(path,{bigint:true})),full(before));guardSourceDirectory(parent)
  guardDestinationDirectory(parent);const destination=destDirPath(relative);assert.throws(()=>lstatSync(destination),{code:'ENOENT'})
  symlinkSync(record.literalTarget,destination);advanceParent(parent)
  const after=lstatSync(destination,{bigint:true});assert.ok(after.isSymbolicLink()&&after.uid===BigInt(process.getuid()));assert.equal(after.nlink,1n)
  assert.ok(readlinkSync(destination,{encoding:'buffer'}).equals(literal))
  destDirs.get(parent).children.push(basename(relative));destLinks.push({index,relative,identity:full(after),literal:record.literalTarget,resolvedPath:record.resolvedPath,kind:record.kind});createdLinks++
 }
 assert.equal(createdLinks,scope.copy.expected.aliases);runtimeGuard();phase='verify-owned-namespace-and-alias-closure'
 const dirDigest=createHash('sha256');let directoryIndex=0
 for(const [relative,item]of destDirs){
  if((directoryIndex++&255)===0)runtimeGuard();
  guardDestinationDirectory(relative);const path=destDirPath(relative);assert.deepEqual(readdirSync(path).sort(),item.children.sort(),'Unexpected private destination entry')
  syncDirectory(path,item.identity);dirDigest.update(JSON.stringify([item.index,relative,item.identity])+'\n')
 }
 let linkIndex=0
 for(const link of destLinks){
  if((linkIndex++&255)===0)runtimeGuard();
  const path=destDirPath(link.relative);assert.deepEqual(full(lstatSync(path,{bigint:true})),link.identity)
  assert.ok(readlinkSync(path,{encoding:'buffer'}).equals(Buffer.from(link.literal)))
  const expected=destDirPath(link.resolvedPath),actual=realpathSync(path)
  assert.equal(actual,expected);assert.ok(actual.startsWith(resources+'/'))
  const terminal=lstatSync(actual,{bigint:true}),expectedId=link.kind==='directory'?destDirs.get(link.resolvedPath)?.identity:terminalFiles.get(link.resolvedPath)
  assert.ok(expectedId);assert.deepEqual(full(terminal),expectedId)
  linkDigest.update(JSON.stringify([link.index,link.relative,link.identity,link.literal,link.resolvedPath])+'\n');verifiedLinks++
 }
 assert.equal(verifiedLinks,18831);runtimeGuard();ownRoot();syncDirectory(resources,destDirs.get('').identity);syncDirectory(root,full(lstatSync(root,{bigint:true})))
 own(cfg.code);own(scope.copy.copier);own(scope.copy.reader);deadline()
 const result={schema:'runtime-private-copy-result/v1',head:cfg.expectedHead,scope:cfg.scope,code:cfg.code,review:cfg.review,started:startedPin,root,resources,rootIdentity:full(lstatSync(root,{bigint:true})),resourcesIdentity:destDirs.get('').identity,counts:{files:copiedFiles,directories:createdDirs,aliases:createdLinks,bytes:copiedBytes},independentDestinationHashBytes:verifiedBytes,verificationCalls,sourceGuardCalls,sourceAncestorChecks,destinationGuardCalls,sourcePasses,operations:ops,destinationFileMetadataDigest:fileDigest.digest('hex'),destinationDirectoryMetadataDigest:dirDigest.digest('hex'),destinationAliasMetadataDigest:linkDigest.digest('hex'),allSourceFileIdentitiesAndExpectedHashesMatched:true,allDestinationsIndependentlyWholeHashed:true,exactOwnedDirectoryNamespacesVerified:true,destinationAliasesPhysicallyConfinedAndTerminalMatched:true,allDirectoryFsyncAndClosesPassed:true,ordinaryDriftGuardsOnly:true,atomicSnapshotAttested:false,sourcePayloadProvenanceAttested:false,physicalSourceChainsIndependentlyVerified:false,privateRuntimeCopyComplete:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const receipt=saveNew('launcher-package-runtime-private-copy-result-02.json',JSON.stringify(result)+'\n');console.log(JSON.stringify({receipt,root,resources,counts:result.counts,privateRuntimeCopyComplete:true,actualPackageOwnerGo:false,wholeGoalComplete:false}))
}catch(error){
 sourceLocked=true
 const failure={schema:'runtime-private-copy-failure/v1',scope:cfg.scope,code:cfg.code,review:cfg.review,root,resources,started:startedPin,phase,counts:{copiedFiles,copiedBytes,verifiedBytes,createdDirs,createdLinks,verifiedLinks,reservedSourceBytes},sourceGuardCalls,sourceAncestorChecks,destinationGuardCalls,operations:ops,error:limited(error),partialOutputsPreserved:true,noRetryOrCleanup:true,privateRuntimeCopyComplete:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const receipt=saveNew('launcher-package-runtime-private-copy-failure-02.json',JSON.stringify(failure)+'\n');console.log(JSON.stringify({failure:receipt,root,counts:failure.counts,error:failure.error}));process.exitCode=1
}
