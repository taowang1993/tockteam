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



const scopePin={"name":"launcher-package-current-first-party-readonly-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-first-party-readonly-scope-01.json","bytes":14301,"sha256":"13ad75a1061a3859aea7d3508259a480a60a8a4876b5b97324551f7236360d0a","identity":{"dev":"16777234","ino":"522012111","uid":"501","mode":"33152","size":"14301","mtimeNs":"1793788404002942117","ctimeNs":"1793788404002942117"}};
function checkOwn(pin,retain=false){assert.equal(dirname(pin.path),work);assert.equal(basename(pin.path),pin.name);assert.ok(pin.bytes>0&&pin.bytes<=65536);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(checkOwn(scopePin,true).content);
assert.equal(scope.schema,'current-first-party-source-readonly-scope/v1');assert.equal(scope.rootReadOnlyCurrentFirstPartyScopeDecision,true);assert.equal(scope.actualPackageOwnerGo,false);assert.equal(scope.normalRetainedFileCap,65536);
assert.equal(scope.sourceRepository,repo);assert.equal(scope.head,'f67d357cfd066aed0c516a3c35aba4e25a9edcde');
for(const pin of Object.values(scope.inputs))checkOwn(pin);
const policy=JSON.parse(checkOwn(scope.inputs.policy,true).content),cpuData=JSON.parse(checkOwn(scope.inputs.cpuRows,true).content),outside=JSON.parse(checkOwn(scope.inputs.outsideRequirements,true).content),authority=JSON.parse(checkOwn(scope.inputs.historicalAuthority,true).content),shapes=JSON.parse(checkOwn(scope.inputs.historicalShapes,true).content);
assert.equal(policy.schema,'owned-source-policy-candidate/v1');assert.equal(policy.verificationInputPolicyChosenAsDataOnly,true);assert.equal(policy.historicalOnly,true);assert.equal(policy.candidateOnly,true);assert.equal(policy.actualPackageOwnerGo,false);
assert.deepEqual(policy.outputs.cpuRows,scope.inputs.cpuRows);assert.deepEqual(policy.outputs.requirements,scope.inputs.outsideRequirements);assert.deepEqual(policy.outputs.manifestValue,scope.inputs.generatedManifest);
assert.equal(cpuData.schema,'owned-source-policy-cpu-rows/v1');assert.equal(cpuData.rows.length,225);assert.equal(cpuData.files,207);assert.equal(cpuData.directories,18);assert.equal(cpuData.fileBytes,66656576);
assert.equal(outside.schema,'owned-source-policy-outside-cpu/v1');assert.equal(outside.historicalOutsideCpu.length,3);assert.deepEqual(outside.historicalOutsideCpu.map(row=>row.path),['bin/tockteam','client.d.ts','host.d.ts']);
assert.deepEqual(shapes.ancestors,scope.knownAncestors);
assert.deepEqual(shapes.rows.map(row=>({relativePath:row.relativePath,identity:row.identity,nlink:row.nlink,metadataOnly:row.relativePath==='package.json'})),scope.knownTenFileWitnesses);
assert.equal(scope.bodyStage.maximumOneCoreSpanBytes,65536);assert.equal(scope.bodyStage.maximumOneSourceFileBytes,9205094);assert.equal(scope.bodyStage.maximumSelectedPhysicalSpanBytes,66815788);assert.equal(scope.bodyStage.maximumSpansPerFile,141);
const expectedEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
assert.deepEqual(Object.keys(process.env).sort(),Object.keys(expectedEnv).sort());for(const[k,v]of Object.entries(expectedEnv))assert.equal(process.env[k],v);
const runtimeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),runtimeIdentity);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const {readPinnedFileSpan}=await import(pathToFileURL(scope.inputs.reader.path).href);
const {mkdtempSync,opendirSync}=await import('node:fs');
const uid=501n;assert.equal(BigInt(process.getuid()),uid);
const integer=n=>Number.isSafeInteger(n)&&n>=0&&!Object.is(n,-0);
const pathValid=value=>typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&Buffer.from(value).toString('utf8')===value&&!value.includes(String.fromCharCode(92))&&value.split('/').every(part=>part!==''&&part!=='.'&&part!=='..')&&![...value].some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127);
const knownFiles=new Map(scope.knownTenFileWitnesses.map(row=>[row.relativePath,row]));
const expectedCpu=new Map(cpuData.rows.map((row,index)=>{assert.ok(pathValid(row.path)&&(row.path==='dist'||row.path.startsWith('dist/')));return[row.path,{...row,sourceIndex:index}]}));assert.equal(expectedCpu.size,225);
const observedDirs=new Map(),knownMatched=new Set(),seen=new Set(),eofDirs=new Set();
const workStable=directoryPin(work);
const root=mkdtempSync(join(work,scope.metadataOutputs.directoryPrefix));assert.equal(realpathSync(root),root);
const rootStat=lstatSync(root,{bigint:true});assert.ok(rootStat.isDirectory()&&!rootStat.isSymbolicLink()&&rootStat.uid===uid&&rootStat.mode%512n===448n);assert.deepEqual(readdirSync(root),[]);
const rootStable=directoryPin(root);let rootIdentity=full(rootStat),outputBytes=0;const outputPins=[],outputNames=[];
function ownGuard(){assert.deepEqual(directoryPin(work),workStable);assert.equal(realpathSync(root),root);assert.deepEqual(directoryPin(root),rootStable);assert.deepEqual(full(lstatSync(root,{bigint:true})),rootIdentity);assert.deepEqual(readdirSync(root).sort(),outputNames.slice().sort())}
function syncOwnDirectory(){ownGuard();const fd=openSync(root,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),failures=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),rootIdentity);fsyncSync(fd)}catch(e){failures.push(e)}try{closeSync(fd)}catch(e){failures.push(e)}if(failures.length)throw new AggregateError(failures,'Observation directory sync or close failed');ownGuard()}
function saveObservation(name,value){
 ownGuard();assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'));assert.ok(!outputNames.includes(name));assert.ok(outputNames.length<scope.metadataOutputs.maximumFiles);
 const text=JSON.stringify(value,null,2)+'\n',length=Buffer.byteLength(text);assert.ok(length<=65536);assert.ok(outputBytes+length<=scope.metadataOutputs.maximumTotalOutputBytes);const bytes=Buffer.from(text),path=join(root,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});
 const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600),failures=[];let identity;
 try{const initial=fstatSync(fd,{bigint:true});assert.ok(initial.isFile()&&initial.uid===uid&&initial.nlink===1n&&initial.mode%512n===384n&&initial.size===0n);writeFileSync(fd,bytes);fsyncSync(fd);const final=fstatSync(fd,{bigint:true});assert.ok(final.isFile()&&final.uid===uid&&final.nlink===1n&&final.mode%512n===384n);assert.equal(final.size,BigInt(length));identity=full(final)}catch(e){failures.push(e)}
 try{closeSync(fd)}catch(e){failures.push(e)}
 if(failures.length)throw new AggregateError(failures,'Observation metadata write or close failed',{cause:failures[0]});
 assert.deepEqual(directoryPin(root),rootStable);assert.deepEqual(readdirSync(root).sort(),[...outputNames,name].sort());const changed=full(lstatSync(root,{bigint:true}));assert.ok(changed.dev===rootIdentity.dev&&changed.ino===rootIdentity.ino&&changed.uid===rootIdentity.uid&&changed.mode===rootIdentity.mode);rootIdentity=changed;outputNames.push(name);outputBytes+=length;
 const file=checkedFile(path,65536);assert.deepEqual(file.identity,identity);assert.ok(file.content.equals(bytes));const pin={name,path,bytes:file.bytes,sha256:file.sha256,identity:file.identity};outputPins.push(pin);ownGuard();syncOwnDirectory();return pin
}
function readObservation(pin){ownGuard();assert.equal(dirname(pin.path),root);const file=checkedFile(pin.path,65536);assert.equal(file.bytes,pin.bytes);assert.equal(file.sha256,pin.sha256);assert.deepEqual(file.identity,pin.identity);return JSON.parse(file.content)}
const shardPins={metadata:[],content:[]};let currentRows=[],currentPhase='metadata';
function flushRows(){if(!currentRows.length)return;const value={schema:'current-first-party-observation-shard/v1',scope:scopePin,phase:currentPhase,index:shardPins[currentPhase].length,rows:currentRows};assert.ok(Buffer.byteLength(JSON.stringify(value,null,2)+'\n')<=32768);const pin=saveObservation(currentPhase+'-'+String(shardPins[currentPhase].length).padStart(2,'0')+'.json',value);shardPins[currentPhase].push(pin);currentRows=[]}
function appendRow(row){
 const rowText=JSON.stringify(row,null,2);assert.ok(Buffer.byteLength(rowText)<=24576);
 const projected={schema:'current-first-party-observation-shard/v1',scope:scopePin,phase:currentPhase,index:shardPins[currentPhase].length,rows:[...currentRows,row]};
 if(Buffer.byteLength(JSON.stringify(projected,null,2)+'\n')>32768)flushRows();
 currentRows.push(row);
}
let phase='metadata',errors=[],metaProbes=0,bodyFiles=0,successfulSpanBytes=0,sourceSpanRequests=0,sourceReadCalls=0,bodyStarted=false,anyFailedSpanPartialBytesUnknown=false,activeSourceSpan=false,openDirIterators=0,allDirIteratorsClosed=true,declaredBodyBytes=0;
const errorData=e=>({name:e.name??'Error',code:e.code??null,message:String(e.message??e).slice(0,2048),stack:typeof e.stack==='string'?e.stack.slice(0,8192):null,causes:e instanceof AggregateError?e.errors.map(x=>({name:x.name??'Error',message:String(x.message??x).slice(0,1024)})).slice(0,4):undefined});
function sourceDirGuard(row){const stat=lstatSync(row.path,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===uid&&(stat.mode&0o022n)===0n);assert.equal(realpathSync(row.path),row.path);assert.deepEqual(full(stat),row.identity)}
function guardSourceDirs(){for(const row of scope.knownAncestors)sourceDirGuard(row);for(const row of observedDirs.values())sourceDirGuard(row);assert.deepEqual(directoryPin(work),workStable)}
function validateReceipt(result,pin,range){
 assert.ok(Object.isFrozen(result)&&Object.isFrozen(result.range));assert.deepEqual(Reflect.ownKeys(result).sort(),['bytes','sha256','content','sourceClosed','sourceIdentityMatched','expectedSpanDigestMatched','sourcePinDigestVerifiedByThisRead','range','readCalls','guardCalls'].sort());
 assert.deepEqual(result.range,range);assert.equal(result.bytes,range.bytes);assert.ok(Buffer.isBuffer(result.content));assert.equal(result.content.length,range.bytes);assert.equal(hash(result.content),result.sha256);assert.equal(result.sourceClosed,true);assert.equal(result.sourceIdentityMatched,true);assert.equal(result.expectedSpanDigestMatched,null);assert.equal(result.sourcePinDigestVerifiedByThisRead,false);
 assert.ok(integer(result.readCalls)&&result.readCalls<=range.bytes&&(range.bytes===0?result.readCalls===0:result.readCalls>=1));assert.equal(result.guardCalls,result.readCalls+4);
}
function probeFile(expected){
 guardSourceDirs();const path=expected.absolutePath??join(repo,expected.relativePath);assert.equal(realpathSync(path),path);
 const stat=lstatSync(path,{bigint:true});assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===uid&&stat.nlink===1n&&(stat.mode&0o022n)===0n);assert.equal(stat.size,BigInt(expected.bytes));assert.equal(stat.mode,BigInt(expected.mode));assert.ok(integer(expected.bytes)&&expected.bytes<=9205094);
 const known=expected.role==='own-generated-metadata'?null:knownFiles.get(expected.relativePath);if(known){assert.deepEqual(full(stat),known.identity);assert.equal(String(stat.nlink),known.nlink);knownMatched.add(expected.relativePath)}
 if(expected.fixedIdentity)assert.deepEqual(full(stat),expected.fixedIdentity);
 const pin=Object.freeze({path,bytes:expected.bytes,...(expected.expectedSha256?{sha256:expected.expectedSha256}:{}),identity:Object.freeze(full(stat))});
 const range={start:0,endExclusive:0,bytes:0,mode:'retained',chunkBytes:65536};
 const result=readPinnedFileSpan({sourcePin:pin,range,byteBudget:0,guardSource:guardSourceDirs});validateReceipt(result,pin,range);assert.equal(result.readCalls,0);
 metaProbes++;appendRow({kind:'file',expected,sourcePin:pin,metadataProbeClosed:true,metadataProbeReadCalls:0,runOnlyObservedIdentity:true,bodyToRead:expected.bodyToRead!==false});
}
function expectedCpuFile(row){return{role:'historical-cpu-output',relativePath:row.path,bytes:row.bytes,mode:row.mode,expectedSha256:row.sha256,sourceIndex:row.sourceIndex}}
function directoryMetadata(relativePath){
 const expected=expectedCpu.get(relativePath);assert.equal(expected.directory,true);guardSourceDirs();const path=join(repo,relativePath);assert.equal(realpathSync(path),path);const stat=lstatSync(path,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===uid&&(stat.mode&0o022n)===0n);assert.equal(stat.mode,BigInt(expected.mode));
 const row={path,relativePath,identity:full(stat),sourceIndex:expected.sourceIndex,observedForThisRunOnly:true};const prior=observedDirs.get(relativePath);if(prior)assert.deepEqual(prior.identity,row.identity);else observedDirs.set(relativePath,row);return row
}
let gitRootRows=[],directoryPinRecord,summary;
console.log(JSON.stringify({observationRootCreated:root,metadataOnlyOutputRoot:true,actualPackageOwnerGo:false}));
try{
 guardSourceDirs();
 const queue=['dist'];seen.add('dist');
 while(queue.length){
  const relative=queue.shift(),dirRow=directoryMetadata(relative);let iterator,primary;
  try{
   iterator=opendirSync(dirRow.path,{bufferSize:32});openDirIterators++;
   for(;;){
    guardSourceDirs();const entry=iterator.readSync();guardSourceDirs();if(entry===null){eofDirs.add(relative);break}
    assert.ok(typeof entry.name==='string'&&pathValid(entry.name)&&!entry.name.includes('/'));
    const child=relative+'/'+entry.name;assert.ok(expectedCpu.has(child),'Unexpected selected-dist name: '+child);assert.ok(!seen.has(child),'Duplicate selected-dist name');seen.add(child);assert.ok(seen.size<=225,'Selected-dist row limit');
    const expected=expectedCpu.get(child);assert.equal(entry.isSymbolicLink(),false);
    if(expected.directory){directoryMetadata(child);queue.push(child)}else probeFile(expectedCpuFile(expected));
   }
  }catch(e){primary=e}
  if(iterator){try{iterator.closeSync();openDirIterators--}catch(e){allDirIteratorsClosed=false;primary=primary?new AggregateError([primary,e],'Directory iteration and close failed',{cause:primary}):e}}
  if(primary)throw primary;sourceDirGuard(dirRow);
 }
 assert.equal(seen.size,225);assert.equal(observedDirs.size,18);assert.equal(eofDirs.size,18);for(const path of expectedCpu.keys())assert.ok(seen.has(path));
 for(const row of outside.historicalOutsideCpu){const d=row.historicalDescriptor;probeFile({role:'historical-outside-cpu',relativePath:row.path,bytes:d.bytes,mode:d.mode,expectedSha256:d.sha256,fixedIdentity:d.observedShapeIdentity})}
 const original=authority.expected.find(row=>row.path==='package.json');assert.ok(original);probeFile({role:'original-manifest-metadata-only',relativePath:'package.json',bytes:original.bytes,mode:original.mode,expectedSha256:original.sha256,fixedIdentity:original.observedShapeIdentity,bodyToRead:false});
 assert.equal(knownMatched.size,10);
 guardSourceDirs();
 const treeAt=commit=>{const raw=git(['ls-tree','-z',commit,'--','LICENSE','THIRD_PARTY_NOTICES.md']);return raw.toString('utf8').split(String.fromCharCode(0)).filter(Boolean).map(text=>{const match=/^(100644|100755) blob ([a-f0-9]{40})\t(LICENSE|THIRD_PARTY_NOTICES\.md)$/.exec(text);assert.ok(match);return{gitMode:match[1],gitBlob:match[2],relativePath:match[3]}}).sort((a,b)=>a.relativePath<b.relativePath?-1:a.relativePath>b.relativePath?1:0)};
 const sourceTree=treeAt(scope.gitAuthority.sourceCommit),headTree=treeAt(scope.head);assert.deepEqual(headTree,sourceTree);assert.deepEqual(sourceTree.map(row=>row.relativePath),['LICENSE','THIRD_PARTY_NOTICES.md']);
 for(const row of sourceTree){const rawSize=git(['cat-file','-s',row.gitBlob]).toString('ascii').trim();assert.match(rawSize,/^(?:0|[1-9][0-9]{0,15})$/);const bytes=Number(rawSize);assert.ok(integer(bytes)&&bytes<=65536);const expected={role:'git-root-file',relativePath:row.relativePath,bytes,mode:parseInt(row.gitMode,8),expectedGitBlob:row.gitBlob,sourceCommit:scope.gitAuthority.sourceCommit};gitRootRows.push(expected);probeFile(expected)}
 const generated=scope.inputs.generatedManifest;probeFile({role:'own-generated-metadata',logicalPath:'package.json',absolutePath:generated.path,bytes:generated.bytes,mode:Number(generated.identity.mode),expectedSha256:generated.sha256,fixedIdentity:generated.identity});
 assert.equal(metaProbes,214);assert.equal(openDirIterators,0);assert.equal(allDirIteratorsClosed,true);
 flushRows();directoryPinRecord=saveObservation('directories.json',{schema:'current-first-party-directories/v1',scope:scopePin,oldAncestors:scope.knownAncestors,observedDistDirectories:[...observedDirs.values()],exactNamesAndEof:true,rowsSeen:seen.size,eofDirectoryCount:eofDirs.size,knownTenWitnessesMatched:knownMatched.size,gitRootRows,currentRunOnly:true});
 for(const shardPin of shardPins.metadata){const shard=readObservation(shardPin);for(const row of shard.rows)if(row.bodyToRead)declaredBodyBytes+=row.expected.bytes}
 assert.ok(integer(declaredBodyBytes)&&declaredBodyBytes<=66815788);assert.equal(declaredBodyBytes,66656576+26292+1848+gitRootRows.reduce((n,row)=>n+row.bytes,0));
 phase='content';currentPhase='content';bodyStarted=true;console.log(JSON.stringify({phase:'content',metadataProbes:metaProbes,declaredBodyBytes}));
 for(const metaShardPin of shardPins.metadata){
  const shard=readObservation(metaShardPin);
  for(const meta of shard.rows){
   if(!meta.bodyToRead)continue;
   const {expected,sourcePin}=meta,digest=createHash('sha256'),gitDigest=expected.expectedGitBlob?createHash('sha1').update(Buffer.from('blob '+expected.bytes+String.fromCharCode(0))):null;
   const spans=Math.max(1,Math.ceil(expected.bytes/65536));assert.ok(spans<=141);
   let returnedBytes=0,readCalls=0;
   for(let index=0;index<spans;index++){
    const length=Math.min(65536,expected.bytes-returnedBytes),range={start:returnedBytes,endExclusive:returnedBytes+length,bytes:length,mode:'retained',chunkBytes:65536};
    activeSourceSpan=true;const receipt=readPinnedFileSpan({sourcePin,range,byteBudget:length,guardSource:guardSourceDirs});activeSourceSpan=false;
    validateReceipt(receipt,sourcePin,range);digest.update(receipt.content);if(gitDigest)gitDigest.update(receipt.content);
    returnedBytes+=receipt.bytes;readCalls+=receipt.readCalls;successfulSpanBytes+=receipt.bytes;sourceSpanRequests++;sourceReadCalls+=receipt.readCalls;assert.ok(successfulSpanBytes<=declaredBodyBytes);
   }
   assert.equal(returnedBytes,expected.bytes);const sha256=digest.digest('hex'),actualGitBlob=gitDigest?gitDigest.digest('hex'):null;
   if(expected.expectedSha256)assert.equal(sha256,expected.expectedSha256);if(expected.expectedGitBlob)assert.equal(actualGitBlob,expected.expectedGitBlob);
   bodyFiles++;appendRow({kind:'content',expected,sourcePin,readBytes:returnedBytes,sha256,gitBlob:actualGitBlob,historicalSha256Matched:expected.expectedSha256?true:null,gitBlobMatched:expected.expectedGitBlob?true:null,sha256DerivedFromGitMatchedBytes:!!expected.expectedGitBlob,sourceSpanRequests:spans,sourceReadCalls:readCalls,allSuccessfulSpanDescriptorsClosed:true,allSpanSourceIdentitiesMatched:true,noPayloadBuffersRetained:true,atomicSnapshotAttested:false,sourceProvenanceVerified:false});
   if(bodyFiles%32===0)console.log(JSON.stringify({phase:'content',completedFiles:bodyFiles,successfulSpanBytes}));
  }
 }
 assert.equal(bodyFiles,213);assert.equal(successfulSpanBytes,declaredBodyBytes);flushRows();
 phase='final-source-guards';guardSourceDirs();
 for(const shardPin of shardPins.metadata){const shard=readObservation(shardPin);for(const row of shard.rows){guardSourceDirs();const stat=lstatSync(row.sourcePin.path,{bigint:true});assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===uid&&stat.nlink===1n);assert.deepEqual(full(stat),row.sourcePin.identity);assert.equal(realpathSync(row.sourcePin.path),row.sourcePin.path)}}
 for(const row of observedDirs.values()){sourceDirGuard(row);let iterator,primary;const actual=new Set();try{iterator=opendirSync(row.path,{bufferSize:32});openDirIterators++;for(;;){sourceDirGuard(row);const entry=iterator.readSync();sourceDirGuard(row);if(entry===null)break;const child=row.relativePath+'/'+entry.name;assert.ok(expectedCpu.has(child));assert.equal(entry.isSymbolicLink(),false);assert.ok(!actual.has(child));actual.add(child);assert.ok(actual.size<=225)}}catch(e){primary=e}if(iterator){try{iterator.closeSync();openDirIterators--}catch(e){allDirIteratorsClosed=false;primary=primary?new AggregateError([primary,e],'Final directory iteration and close failed',{cause:primary}):e}}if(primary)throw primary;const wanted=[...expectedCpu.keys()].filter(path=>dirname(path)===row.relativePath);assert.deepEqual([...actual].sort(),wanted.sort());sourceDirGuard(row)}
 guardSourceDirs();for(const pin of Object.values(scope.inputs))checkOwn(pin);checkOwn(scopePin);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),runtimeIdentity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);phase='complete';
}catch(e){if(activeSourceSpan&&bodyStarted)anyFailedSpanPartialBytesUnknown=true;errors.push(errorData(e));activeSourceSpan=false}
if(currentRows.length){try{flushRows()}catch(e){errors.push(errorData(e))}}
const rawValue={schema:'current-first-party-readonly-observation/v1',head:scope.head,scope:scopePin,root,rootIdentity,phase,errors,counts:{metadataProbes:metaProbes,distRowsSeen:seen.size,distDirectoryIdentities:observedDirs.size,distDirectoryEofs:eofDirs.size,knownTenMatched:knownMatched.size,bodyFiles,sourceSpanRequests,sourceReadCalls,openDirectoryIterators:openDirIterators},declaredBodyBytes,successfulSpanBytes,bodyStarted,anyFailedSpanPartialBytesUnknown,allDirectoryIteratorsClosed:allDirIteratorsClosed,metadataShards:shardPins.metadata,contentShards:shardPins.content,directories:directoryPinRecord??null,maximumCoreRetainedBytes:65536,existingCore8MiBCapUnchanged:true,noSingleGlobalBufferReuseOrPeakHeapClaim:true,noPayloadBodiesParsedPrintedExtractedOrExecuted:true,noGitBlobBodiesRead:true,requiredGitHeadAndWorktreeChecksRan:true,observationsAtDifferentTimes:true,atomicSnapshotAttested:false,sourcePayloadProvenanceAttested:false,wholeInventoryAdmitted:false,finalSelectionAdmitted:false,actualDependencyResolution:false,sourceProjectionAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,completeInspectorAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false,normalRetainedFileCap:65536,callerTerminalPending:true};
let raw;try{raw=saveObservation('raw.json',rawValue)}catch(e){console.log(JSON.stringify({observationMetadataWriteFailed:true,error:errorData(e),priorErrors:errors,phase,root,actualPackageOwnerGo:false,wholeGoalComplete:false}));throw e}
console.log(JSON.stringify({raw,root,phase,errors:errors.length,bodyFiles,successfulSpanBytes,declaredBodyBytes,sourceSpanRequests,actualPackageOwnerGo:false,wholeGoalComplete:false}));
assert.equal(errors.length,0);assert.equal(phase,'complete');assert.equal(bodyFiles,213);assert.equal(successfulSpanBytes,declaredBodyBytes);assert.equal(openDirIterators,0);assert.equal(allDirIteratorsClosed,true);syncOwnDirectory();
