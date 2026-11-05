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



const cfg={"scope":{"name":"launcher-package-current-complete-tool-source-scope-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-complete-tool-source-scope-03.json","bytes":14422,"sha256":"1b709bfc02f786e244a48f446db57cf7f722f903b0bb00905b0a37fd24fcc269","identity":{"dev":"16777234","ino":"522064227","uid":"501","mode":"33152","size":"14422","mtimeNs":"1793834543265463562","ctimeNs":"1793834543265463562"}},"source":{"name":"launcher-package-current-complete-tool-source-controller-05.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-complete-tool-source-controller-05.mjs","bytes":39384,"sha256":"5f428b9b3452af61332babcf09ae0343e60c7d7261e828d479f035c65771d83c","identity":{"dev":"16777234","ino":"522064233","uid":"501","mode":"33152","size":"39384","mtimeNs":"1793834565010516564","ctimeNs":"1793834565010516564"}},"syntax":{"name":"launcher-package-current-complete-tool-source-controller-syntax-05.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-complete-tool-source-controller-syntax-05.json","bytes":1045,"sha256":"5896a20c15ec1cbad7609657aecc936508eb7068108049ec4f203e517d3c5fe8","identity":{"dev":"16777234","ino":"522064234","uid":"501","mode":"33152","size":"1045","mtimeNs":"1793834565038952020","ctimeNs":"1793834565038952020"}}};

const rawName='launcher-package-current-complete-tool-source-caller-raw-02.json';
const acceptanceName='launcher-package-current-complete-tool-source-caller-acceptance-02.json';
const failureName='launcher-package-current-complete-tool-source-caller-failure-02.json';
const streamPrefix='launcher-package-current-complete-tool-source-caller-stream-02-';
const idKeys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
const nodeId={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
const inputPins=new Map(),contexts=new Map(),expectedFs=new Map(),expectedRecords=[],expectedDirectories=[],childFiles=new Map();
let inputBytes=0,observationRoot,observationIdentity,rawPin,resultPin,returned,phase='caller-own-input-preflight';
function metadata(p){
 assert.equal(realpathSync(p.path),p.path);const s=lstatSync(p.path,{bigint:true});
 assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===501n&&s.nlink===1n&&(s.mode&0o022n)===0n);
 assert.deepEqual(full(s),p.identity);assert.equal(s.size,BigInt(p.bytes));
}
function controls(){
 assert.deepEqual({...process.env},env);assert.equal(realpathSync(process.execPath),process.execPath);
 assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeId);assert.deepEqual(folderIdentity(),bootstrapFolder);
 for(const p of Object.values(cfg))metadata(p);
}
function readInput(p,cap=65536){
 controls();assert.equal(dirname(p.path),work);assert.ok(p.bytes<=cap&&cap<=65536);
 const f=checkedFile(p.path,65536,true);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);
 if(!inputPins.has(p.path)){inputPins.set(p.path,p);inputBytes+=p.bytes;assert.ok(inputPins.size<=160&&inputBytes<=4194304)}
 controls();return f;
}
function json(f){const value=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(f.content);assert.ok(f.content.equals(Buffer.from(value)));return JSON.parse(value)}
function repositoryGuard(){
 assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),'ca2cc4c653384192643b5986002d3ff94389b6d2');
 assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
}
function syncWork(){
 const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Caller own metadata sync/close failed');
 assert.deepEqual(full(lstatSync(work,{bigint:true})),id);assert.deepEqual(folderIdentity(),bootstrapFolder);
}
function canonicalId(value){
 assert.deepEqual(Object.keys(value).sort(),idKeys.slice().sort());
 const id=Object.fromEntries(idKeys.map(k=>{const v=value[k];assert.ok(typeof v==='string'&&v.length<=64&&(k.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(v));return[k,v]}));
 assert.equal(id.uid,'501');assert.equal(BigInt(id.mode)&0o022n,0n);assert.equal(BigInt(id.mode)&0o7000n,0n);return id;
}
function putExpected(path,id,kind){
 assert.ok(typeof path==='string'&&(path===repo||path.startsWith(repo+'/'))&&Buffer.byteLength(path)<=4096);
 const value={path,identity:canonicalId(id),kind};assert.equal(BigInt(value.identity.mode)&0o170000n,kind==='directory'?0o040000n:0o100000n);
 if(expectedFs.has(path))assert.deepEqual(expectedFs.get(path),value);else expectedFs.set(path,value);
}
function validRelative(value){
 assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&Buffer.from(value).toString('utf8')===value&&!value.includes('\0')&&value.split('/').every(p=>p&&p!=='.'&&p!=='..'));
}
function expectedRootSummary(ctx){
 const p=ctx.plan,byPath=new Map(ctx.records.map(r=>[r.row.path,{record:r,children:[]}]));
 for(const item of ctx.records)if(item.row.path!==p.root){const parent=byPath.get(dirname(item.row.path));assert.ok(parent&&parent.record.row.directory===true);parent.children.push(item)}
 const order=[],digest=createHash('sha256');let visited=0,namesTotal=0,maxName=1,maxDepth=1,files=0,dirs=0,fileBytes=0,maxFile=0;
 function walk(path){
  const node=byPath.get(path);assert.ok(node);const r=node.record;order.push(r.recordIndex);visited++;maxDepth=Math.max(maxDepth,path.split('/').length);
  if(r.row.directory!==true){files++;fileBytes+=r.row.bytes;maxFile=Math.max(maxFile,r.row.bytes);return}
  dirs++;node.children.sort((a,b)=>basename(a.row.path)<basename(b.row.path)?-1:basename(a.row.path)>basename(b.row.path)?1:0);
  const names=[],nameDigest=createHash('sha256'),childDigest=createHash('sha256');let namesBytes=0;
  for(const child of node.children){
   const name=basename(child.row.path);assert.equal(names.includes(name),false);names.push(name);const bytes=Buffer.byteLength(name);namesBytes+=bytes;maxName=Math.max(maxName,bytes);
   nameDigest.update(JSON.stringify(name)+'\n');childDigest.update(JSON.stringify({name,identity:canonicalId(child.identity)})+'\n');
  }
  namesTotal+=namesBytes;
  for(const child of node.children)walk(child.row.path);
  const summary={path,identity:canonicalId(r.identity),childCount:names.length,namesBytes,namesSha256:nameDigest.digest('hex'),metadataSha256:childDigest.digest('hex')};
  digest.update(JSON.stringify(summary)+'\n');r.childNames=names;
 }
 walk(p.root);assert.equal(visited,ctx.records.length);assert.deepEqual(order,ctx.records.map(r=>r.recordIndex));
 assert.equal(files,p.files);assert.equal(dirs,p.directories);assert.equal(fileBytes,p.fileBytes);assert.equal(maxFile,p.maxFileBytes);assert.equal(maxName,p.maxNameBytes);assert.equal(Math.max(1,namesTotal),p.maxActiveNameBytes);assert.equal(maxDepth,p.maxDepth);
 return {builderIndex:p.builderIndex,entries:p.entries,files,directories:dirs,symlinks:0,fileBytes,metadataSha256:digest.digest('hex'),sourceTreePostReadVerified:true,sourceBodyHashesMatched:true};
}
function observationGuard(){
 controls();assert.equal(realpathSync(observationRoot),observationRoot);const s=lstatSync(observationRoot,{bigint:true});
 assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(s.mode&0o7777n)===0o700n);assert.deepEqual(full(s),observationIdentity);
}
function readChild(p,cap=65536){
 observationGuard();assert.equal(dirname(p.path),observationRoot);assert.equal(p.path,join(observationRoot,p.name));assert.equal(basename(p.name),p.name);assert.ok(p.bytes<=cap&&cap<=65536);assert.equal(Number(p.identity.mode)&0o7777,0o600);
 const f=checkedFile(p.path,65536,true);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);
 const plain={name:p.name,path:p.path,bytes:p.bytes,sha256:p.sha256,identity:p.identity};
 if(childFiles.has(p.name))assert.deepEqual(childFiles.get(p.name),plain);else childFiles.set(p.name,plain);
 observationGuard();return f;
}
function childJson(p,cap=65536){const f=readChild(p,cap),d=json(f);assert.equal(f.content.toString('utf8'),JSON.stringify(d)+'\n');return d}
function saveStream(kind,buffer){
 assert.ok(Buffer.isBuffer(buffer)&&buffer.length<=262144);const pins=[];
 for(let offset=0,i=0;offset<buffer.length||i===0;offset+=32768,i++){const part=buffer.subarray(offset,Math.min(offset+32768,buffer.length));pins.push(saveNew(streamPrefix+kind+'-'+String(i).padStart(2,'0')+'.txt',part));if(buffer.length===0)break}
 return {bytes:buffer.length,sha256:hash(buffer),pins};
}
function rootNames(prefix){
 return readdirSync(work).filter(n=>n.startsWith(prefix)&&lstatSync(join(work,n),{bigint:true}).isDirectory()).sort();
}
try{
 controls();const scope=json(readInput(cfg.scope)),syntax=json(readInput(cfg.syntax)),source=readInput(cfg.source);
 assert.equal(scope.schema,'complete-current-packaging-tool-source-scope/v1');assert.equal(scope.head,'ca2cc4c653384192643b5986002d3ff94389b6d2');
 assert.equal(syntax.schema,'complete-current-tool-source-controller-syntax/v1');assert.deepEqual(syntax.source,cfg.source);assert.deepEqual(syntax.scope,cfg.scope);
 assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'');assert.equal(syntax.syntaxOnly,true);assert.equal(syntax.evaluated,false);
 for(const n of [rawName,acceptanceName,failureName,...['stdout','stderr'].flatMap(kind=>Array.from({length:8},(_,i)=>streamPrefix+kind+'-'+String(i).padStart(2,'0')+'.txt'))]){assert.equal(basename(n),n);assert.throws(()=>lstatSync(join(work,n)),{code:'ENOENT'})}
 assert.deepEqual(rootNames(scope.outputs.prefix),[]);
 const expectation=json(readInput(scope.inputs.expectations)),ancestors=json(readInput(scope.inputs.knownAncestors));
 assert.deepEqual(expectation.counts,{roots:262,entries:7769,files:6820,directories:949,symlinks:0,fileBytes:70493976,maxFileBytes:8589312});
 assert.equal(expectation.schema,'complete-tool-expected-input-index/v1');assert.equal(expectation.recordShards.length,86);assert.equal(expectation.rootShards.length,17);assert.equal(ancestors.shards.length,26);
 for(const p of scope.modules)readInput(p);
 for(const d of scope.knownOuterDirectories)putExpected(d.path,d.identity,'directory');
 let ancestorCount=0;const ancestorDigest=createHash('sha256');let ancestorBytes=0;
 for(const p of ancestors.shards)for(const d of json(readInput(p,32768)).rows){putExpected(d.path,d.identity,'directory');const line=JSON.stringify(d)+'\n';ancestorDigest.update(line);ancestorBytes+=Buffer.byteLength(line);ancestorCount++}
 assert.equal(ancestorCount,815);assert.equal(ancestors.directories,815);assert.equal(ancestors.roots,262);assert.equal(ancestorBytes,202548);assert.equal(ancestorDigest.digest('hex'),'8c87cbfb315d134dff2e99bb5562ece102d0067489e01649b80a331f834b2de5');
 assert.deepEqual(expectedFs.get(scope.knownPnpmDirectory.path).identity,scope.knownPnpmDirectory.identity);
 let builder=0;for(const p of expectation.rootShards)for(const plan of json(readInput(p,32768)).rows){assert.equal(plan.builderIndex,builder++);assert.equal(plan.base,dirname(plan.sourceRoot.path));assert.equal(plan.root,basename(plan.sourceRoot.path));assert.deepEqual(expectedFs.get(plan.sourceRoot.path).identity,plan.sourceRoot.identity);contexts.set(plan.builderIndex,{plan,records:[]})}
 assert.equal(builder,262);const recordsDigest=createHash('sha256');let recordsBytes=0;
 for(const p of expectation.recordShards){
  const d=json(readInput(p,32768));assert.equal(d.firstRecordIndex,expectedRecords.length);
  for(const r of d.records){
   const ctx=contexts.get(r.builderIndex);assert.ok(ctx);validRelative(r.row.path);assert.ok(r.row.path===ctx.plan.root||r.row.path.startsWith(ctx.plan.root+'/'));
   const directory=r.row.directory===true;assert.deepEqual(Object.keys(r.row),directory?['path','directory','mode']:['path','bytes','sha256','mode']);assert.equal(String(r.row.mode),r.identity.mode);
   if(!directory){assert.ok(Number.isSafeInteger(r.row.bytes)&&r.row.bytes>=0&&r.row.bytes<=8589312);assert.equal(r.identity.size,String(r.row.bytes));assert.match(r.row.sha256,/^[0-9a-f]{64}$/)}
   const absolute=join(ctx.plan.base,r.row.path);assert.ok(absolute===ctx.plan.sourceRoot.path||absolute.startsWith(ctx.plan.sourceRoot.path+'/'));putExpected(absolute,r.identity,directory?'directory':'file');
   const item={...r,absolute,recordIndex:expectedRecords.length};ctx.records.push(item);expectedRecords.push(item);if(directory)expectedDirectories.push(item);
   const line=JSON.stringify(r)+'\n';recordsDigest.update(line);recordsBytes+=Buffer.byteLength(line);
  }
 }
 assert.equal(expectedRecords.length,7769);assert.equal(expectedDirectories.length,949);assert.equal(expectedFs.size,8324);assert.equal(recordsBytes,2793307);assert.equal(expectation.recordLineBytes,recordsBytes);
 assert.equal(recordsDigest.digest('hex'),expectation.recordLineSha256);assert.equal(expectation.recordLineSha256,'cf1202ae1cad159f50c6292edd2317bbe843b4d2c4b50f1085d4ab5e959f7711');
 const expectedSummaries=[];
 for(const ctx of contexts.values()){
  const p=ctx.plan;assert.equal(ctx.records.length,p.entries);assert.equal(ctx.records[0].recordIndex,p.firstRecordIndex);assert.equal(ctx.records.at(-1).recordIndex,p.lastRecordIndex);assert.deepEqual(ctx.records[0].identity,p.sourceRoot.identity);
  const m=ctx.records.find(r=>r.absolute===p.manifest.path);assert.ok(m&&m.row.directory!==true);assert.deepEqual(m.identity,p.manifest.identity);assert.equal(m.row.bytes,p.manifest.bytes);assert.equal(m.row.sha256,p.manifest.sha256);expectedSummaries.push(expectedRootSummary(ctx));
 }
 for(const p of expectedFs.values())for(let path=p.path;path!==repo;path=dirname(path))assert.ok(expectedFs.has(dirname(path))&&expectedFs.get(dirname(path)).kind==='directory');
 const preflightMetadataDigest=createHash('sha256');for(const r of expectedRecords)preflightMetadataDigest.update(JSON.stringify([r.recordIndex,canonicalId(r.identity)])+'\n');
 const finalIdentityDigest=createHash('sha256');for(const [path,item]of [...expectedFs].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0))finalIdentityDigest.update(JSON.stringify([path,item.identity])+'\n');
 repositoryGuard();controls();phase='single-new-complete-tool-source-observation';
 const {spawnSync}=await import('node:child_process'),startedNs=process.hrtime.bigint();
 const actual=spawnSync(process.execPath,['--input-type=module'],{input:source.content,cwd:repo,env,maxBuffer:16384,timeout:75000});
 const childElapsedNs=String(process.hrtime.bigint()-startedNs);
 const stdout=actual.stdout??Buffer.alloc(0),stderr=actual.stderr??Buffer.alloc(0),stdoutSaved=saveStream('stdout',stdout),stderrSaved=saveStream('stderr',stderr);
 const raw={schema:'current-complete-tool-source-caller-native-return/v1',source:cfg.source,scope:cfg.scope,status:actual.status,signal:actual.signal,
  error:actual.error?{name:String(actual.error.name),message:String(actual.error.message).slice(0,1600),code:actual.error.code??null}:null,
  stdout:stdoutSaved,stderr:stderrSaved,childElapsedNs,directChildTerminal:actual.status!==null||actual.signal!==null,descendantQuiescenceAttested:false};
 rawPin=saveNew(rawName,JSON.stringify(raw)+'\n');assert.equal(actual.error,undefined);assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.ok(BigInt(childElapsedNs)<75000000000n);assert.equal(stderr.length,0);assert.ok(stdout.length<=8192);
 const decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(stdout);assert.ok(stdout.equals(Buffer.from(decoded)));
 returned=JSON.parse(decoded);assert.equal(decoded,JSON.stringify(returned)+'\n');assert.equal(returned.sourceComplete,true);assert.equal(returned.currentCompleteSelectedToolSourceObservationAccepted,true);
 assert.equal(returned.toolExecutionAdmitted,false);assert.equal(returned.wholeGoalComplete,false);assert.equal(returned.witnessCount,7769);
 observationRoot=returned.root;assert.equal(dirname(observationRoot),work);assert.ok(basename(observationRoot).startsWith(scope.outputs.prefix));
 const suffix=basename(observationRoot).slice(scope.outputs.prefix.length);assert.match(suffix,/^[A-Za-z0-9]{6}$/);assert.deepEqual(rootNames(scope.outputs.prefix),[basename(observationRoot)]);
 observationIdentity=returned.rootIdentityAfterResult;observationGuard();resultPin=returned.result;assert.equal(resultPin.name,'result.json');const result=childJson(resultPin);
 assert.equal(result.schema,'current-complete-tool-source-result/v1');assert.deepEqual(result.scope,cfg.scope);assert.equal(result.head,scope.head);assert.equal(result.observationRoot,observationRoot);
 assert.equal(result.witnessCount,7769);assert.equal(result.rootCount,262);assert.equal(result.sourceAllMetadataBeforeBodies,true);assert.equal(result.sourceAll262TreePostReadChecksCompleted,true);assert.equal(result.currentCompleteSelectedToolSourceObservationAccepted,true);
 for(const key of ['parentIndependentPhysicalPostReadVerified','atomicSnapshotAttested','completeNpmArtifactCorrespondenceVerified','completeRuntimeImportClosureEstablished','policyAccepted','toolExecutionAdmitted','sourceProjectionAdmitted','physicalClosureAdmitted','destinationInventoryAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[key],false);
 assert.equal(result.physicalSourceQueriesByParent,0);assert.equal(result.metadataIdentitiesSha256,preflightMetadataDigest.digest('hex'));assert.equal(result.finalIdentitiesSha256,finalIdentityDigest.digest('hex'));
 for(const v of [result.sourceElapsedNsBeforeResultWrite,result.state.elapsedNs]){assert.match(v,/^[0-9]+$/);assert.ok(BigInt(v)<60000000000n)}
 const state=result.state;for(const [key,value]of Object.entries({failed:false,metadataComplete:true,hashAttempts:6820,hashSuccesses:6820,payloadBytes:70493976,eofProbes:6820,fileOpens:6820,fileCloseAttempts:6820,fileCloses:6820,dirOpens:2847,dirReads:25368,dirEofs:2847,dirCloseAttempts:2847,dirCloses:2847,metadataEntries:7769,metadataDirectories:949,finalIdentities:8324,unknownBytesOnReadThrow:false,livePayloadFds:0,liveDirectoryHandles:0,sourceCloseUncertain:false}))assert.equal(state[key],value,key);
 assert.deepEqual(state.closeErrors,[]);assert.ok(Number.isSafeInteger(state.coreFsCalls)&&state.coreFsCalls>0&&state.coreFsCalls<=4000000);assert.ok(Number.isSafeInteger(state.logicalPortCalls)&&state.logicalPortCalls>0&&state.logicalPortCalls<=2000000);assert.ok(Number.isSafeInteger(state.readCalls)&&state.readCalls>=6820&&state.readCalls<=131072);
 phase='independent-new-own-source-witness-verification';
 const indexed=[];assert.ok(Array.isArray(result.fileIndexPins)&&result.fileIndexPins.length>0&&result.fileIndexPins.length<=5);
 for(let i=0;i<result.fileIndexPins.length;i++){const p=result.fileIndexPins[i];assert.equal(p.name,'file-index-'+String(i).padStart(2,'0')+'.json');const d=childJson(p,32768);assert.equal(d.schema,'current-complete-tool-source-file-index/v1');assert.equal(d.firstFileIndex,indexed.length);assert.ok(d.pins.length>=1&&d.pins.length<=32);for(const x of d.pins){assert.equal(indexed.some(v=>v.name===x.name),false);indexed.push(x)}}
 const byName=new Map(indexed.map(p=>[p.name,p]));assert.ok(byName.has('metadata-inputs.json'));assert.deepEqual(result.inputManifest,byName.get('metadata-inputs.json'));
 const inputManifest=childJson(result.inputManifest);assert.equal(inputManifest.schema,'current-complete-tool-source-inputs/v1');assert.deepEqual(inputManifest.scope,cfg.scope);assert.deepEqual(inputManifest.modulePins,scope.modules);assert.equal(inputManifest.normalRetainedFileCap,65536);
 const sourceInputPins=[];
 for(let i=0;i<inputManifest.inputPinShards.length;i++){const p=inputManifest.inputPinShards[i];assert.equal(p.name,'input-pins-'+String(i).padStart(2,'0')+'.json');assert.deepEqual(p,byName.get(p.name));const d=childJson(p,32768);assert.equal(d.schema,'current-complete-tool-source-input-pin-shard/v1');assert.ok(d.pins.length>=1&&d.pins.length<=32);sourceInputPins.push(...d.pins)}
 const sourceExpectedPins=[cfg.scope,scope.inputs.expectations,scope.inputs.knownAncestors,...ancestors.shards,...expectation.rootShards,...expectation.recordShards];
 assert.deepEqual(sourceInputPins,sourceExpectedPins);assert.equal(sourceInputPins.length,132);assert.equal(inputManifest.distinctMetadataInputFiles,132);assert.equal(inputManifest.serializedMetadataInputBytes,sourceInputPins.reduce((n,p)=>n+p.bytes,0));
 const witnessPins=indexed.filter(p=>/^witness-[0-9]{3}\.json$/.test(p.name)),rootPins=indexed.filter(p=>/^root-summaries-[0-9]{2}\.json$/.test(p.name));
 assert.equal(witnessPins.length,result.witnessShardCount);assert.equal(rootPins.length,9);assert.deepEqual(rootPins,result.rootSummaryPins);
 let witnesses=0,bodyIndex=0,directoryIndex=0,bodyReadCalls=0,bodyBytes=0;const bodyRecords=expectedRecords.filter(r=>r.row.directory!==true);
 for(let i=0;i<witnessPins.length;i++){
  const p=witnessPins[i];assert.equal(p.name,'witness-'+String(i).padStart(3,'0')+'.json');const d=childJson(p,32768);assert.equal(d.schema,'current-complete-tool-source-witness-shard/v1');assert.equal(d.firstWitnessIndex,witnesses);assert.equal(d.witnessCount,d.rows.length);assert.ok(d.rows.length>0);assert.equal(d.provisionalUntilCallerAcceptance,true);
  for(const row of d.rows){
   if(witnesses<949){const expected=expectedDirectories[directoryIndex++];assert.deepEqual(row,{kind:'directory-names-preflight',recordIndex:expected.recordIndex,builderIndex:expected.builderIndex,children:expected.childNames.length,namesArraySha256:hash(Buffer.from(JSON.stringify(expected.childNames))),sourceClosed:true,sourceIdentityMatched:true})}
   else{const expected=bodyRecords[bodyIndex++];assert.ok(expected);assert.ok(Number.isSafeInteger(row.readCalls)&&row.readCalls>=Math.ceil(expected.row.bytes/65536)+1&&row.readCalls<=131072);assert.deepEqual(row,{kind:'file-body',recordIndex:expected.recordIndex,builderIndex:expected.builderIndex,bytes:expected.row.bytes,sha256:expected.row.sha256,sourceClosed:true,sourceIdentityMatched:true,readCalls:row.readCalls,eofProbes:1});bodyReadCalls+=row.readCalls;bodyBytes+=row.bytes}
   witnesses++;
  }
 }
 assert.equal(witnesses,7769);assert.equal(directoryIndex,949);assert.equal(bodyIndex,6820);assert.equal(bodyBytes,70493976);assert.equal(bodyReadCalls,state.readCalls);
 let summaryIndex=0;
 for(let i=0;i<rootPins.length;i++){const p=rootPins[i];assert.equal(p.name,'root-summaries-'+String(i).padStart(2,'0')+'.json');const d=childJson(p,32768);assert.equal(d.schema,'current-complete-tool-source-root-summary-shard/v1');assert.equal(d.firstBuilderIndex,summaryIndex);assert.ok(d.rows.length>=1&&d.rows.length<=32);for(const row of d.rows)assert.deepEqual(row,expectedSummaries[summaryIndex++])}
 assert.equal(summaryIndex,262);
 assert.equal(indexed.length,inputManifest.inputPinShards.length+1+witnessPins.length+rootPins.length);
 assert.deepEqual(indexed.map(p=>p.name),[...inputManifest.inputPinShards.map(p=>p.name),'metadata-inputs.json',...witnessPins.map(p=>p.name),...rootPins.map(p=>p.name)]);
 assert.equal(childFiles.size,indexed.length+result.fileIndexPins.length+1);assert.equal(childFiles.size,returned.ownFiles);
 const childOwnBytes=[...childFiles.values()].reduce((n,p)=>n+p.bytes,0);assert.equal(childOwnBytes,returned.ownBytes);assert.ok(childOwnBytes<=4194304&&childFiles.size<=160);
 const envelope=result.outputEnvelope;assert.equal(envelope.preflightBeforeAnyPackageFilesystemQuery,true);assert.equal(envelope.expectedWitnesses,7769);assert.equal(envelope.outputIdentityFieldLengthCap,64);assert.equal(envelope.failureReceiptBytesReserved,65536);
 assert.ok(witnessPins.length<=envelope.maximumWitnessShards&&childFiles.size<=envelope.maximumOwnFilesReserved&&envelope.maximumOwnFilesReserved<=160&&childOwnBytes<=envelope.maximumOwnBytesReserved&&envelope.maximumOwnBytesReserved<=4194304&&resultPin.bytes<=envelope.maximumResultBytes&&envelope.maximumResultBytes<=65536);
 assert.deepEqual(readdirSync(observationRoot).sort(),[...childFiles.keys()].sort());observationGuard();
 for(const p of childFiles.values())metadata(p);for(const p of inputPins.values())metadata(p);controls();repositoryGuard();
 const acceptance=saveNew(acceptanceName,JSON.stringify({schema:'current-complete-tool-source-caller-acceptance/v1',scope:cfg.scope,source:cfg.source,syntax:cfg.syntax,raw:rawPin,result:resultPin,observationRoot,observationIdentity,
  sourceFiles:childFiles.size,sourceOwnBytes:childOwnBytes,witnesses:7769,directoryWitnesses:949,fileBodyWitnesses:6820,roots:262,sourceFileBytes:70493976,sourceReadCalls:state.readCalls,sourceCoreFsCalls:state.coreFsCalls,sourceLogicalPortCalls:state.logicalPortCalls,
  allNewOwnBodiesAndFull7Checked:true,all7769WitnessesJoinedToPinnedExpectedRecords:true,all262DirectoryMetadataDigestsIndependentlyRecomputed:true,exactOwnOutputNames:true,sourceProtocolTreePostReadVerified:true,parentIndependentPhysicalPostReadVerified:false,physicalSourceQueriesByParent:0,
  currentCompleteSelectedToolSourceObservationAccepted:true,atomicSnapshotAttested:false,completeNpmArtifactCorrespondenceVerified:false,completeRuntimeImportClosureEstablished:false,policyAccepted:false,toolExecutionAdmitted:false,sourceProjectionAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');
 syncWork();observationGuard();metadata(acceptance);metadata(rawPin);console.log(JSON.stringify({acceptance,raw:rawPin,result:resultPin,observationRoot,observationIdentity,sourceFiles:childFiles.size,sourceOwnBytes:childOwnBytes,currentCompleteSelectedToolSourceObservationAccepted:true,toolExecutionAdmitted:false,wholeGoalComplete:false}));
}catch(error){
 const failure=saveNew(failureName,JSON.stringify({schema:'current-complete-tool-source-caller-failure/v1',phase,scope:cfg.scope,source:cfg.source,raw:rawPin??null,result:resultPin??null,provisionalObservationRoot:observationRoot??null,error:{name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,1600),code:error?.code??null},
  physicalSourceQueriesByParent:0,noSourceRequeryAfterFailure:true,childObservationNotAccepted:true,toolExecutionAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false})+'\n');
 syncWork();console.log(JSON.stringify({failure,phase}));process.exitCode=1;
}
