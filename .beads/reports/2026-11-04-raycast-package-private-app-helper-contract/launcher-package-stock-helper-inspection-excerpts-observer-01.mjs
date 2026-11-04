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


const p={"metadata":{"name":"launcher-package-stock-helper-source-metadata-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-stock-helper-source-metadata-01.json","bytes":1399,"sha256":"d1e77a18f37d30c54e5a3b9cf7fe43c9e691c61e28b8cfd29e280077610080c6","identity":{"dev":"16777234","ino":"521971989","uid":"501","mode":"33152","size":"1399","mtimeNs":"1793750401058605705","ctimeNs":"1793750401058605705"}},"priorBodyRaw":{"name":"launcher-package-stock-helper-body-excerpts-raw-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-stock-helper-body-excerpts-raw-01.json","bytes":15243,"sha256":"dc4eb8a976c12f758fce7fe773a381888cdd7629f33030d1f70767a97f697e8c","identity":{"dev":"16777234","ino":"521974107","uid":"501","mode":"33152","size":"15243","mtimeNs":"1793752883612981575","ctimeNs":"1793752883612981575"}},"head":"eea8d0b9b14c53a3ae49bc5d71cdebd5f5ac5648","sourceSha256":"8acef3d3a7886b8ecce0a9d24b31f923de64d53785dbf3548d76f8bd841fd080","priorRetainedUtf8BytesIncludingNames":12192,"targets":[{"name":"findDirectory","maxUtf8BytesIncludingName":2048},{"name":"findFile","maxUtf8BytesIncludingName":2048},{"name":"findAsar","maxUtf8BytesIncludingName":2048},{"name":"readAsarHeader","maxUtf8BytesIncludingName":4096},{"name":"listAsarFiles","maxUtf8BytesIncludingName":2048},{"name":"readAsarText","maxUtf8BytesIncludingName":4096},{"name":"assertArchiveInventory","maxUtf8BytesIncludingName":6144},{"name":"inspectExtraResources","maxUtf8BytesIncludingName":8192}]};
function check(pin){const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const declaredScope=JSON.parse(check({"name":"launcher-package-stock-helper-inspection-excerpts-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-stock-helper-inspection-excerpts-scope-01.json","bytes":3744,"sha256":"14dc2e93e68a568ed169ab2ae2f5bd991e002f94773a1b3a322c17de7bd2ad11","identity":{"dev":"16777234","ino":"521974390","uid":"501","mode":"33152","size":"3744","mtimeNs":"1793753360591079161","ctimeNs":"1793753360591079161"}}).content);for(const[key,value]of Object.entries(p))assert.deepEqual(value,declaredScope[key],'Observer input differs from authenticated scope: '+key);
const metadata=JSON.parse(check(p.metadata).content),priorBodyRaw=JSON.parse(check(p.priorBodyRaw).content);
assert.equal(priorBodyRaw.sha256,p.sourceSha256);assert.equal(priorBodyRaw.readBytes,69722);assert.equal(priorBodyRaw.eofComplete,true);assert.equal(priorBodyRaw.sourceClosed,true);assert.equal(priorBodyRaw.cumulativeRetainedUtf8BytesIncludingNames,12192);assert.deepEqual(priorBodyRaw.errors,[]);
assert.equal(p.targets.length,8);assert.equal(new Set(p.targets.map(t=>t.name)).size,8);assert.equal(p.targets.reduce((n,t)=>n+t.maxUtf8BytesIncludingName,0),30720);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),p.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);assert.equal(git(['rev-parse','HEAD:'+metadata.relative]).toString().trim(),metadata.gitBlob);assert.equal(git(['cat-file','-s',metadata.gitBlob]).toString().trim(),'69722');
assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),{dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'});
const expectedEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};assert.deepEqual(Object.keys(process.env).sort(),Object.keys(expectedEnv).sort());for(const[key,value]of Object.entries(expectedEnv))assert.equal(process.env[key],value);
assert.equal(priorBodyRaw.excerpts.length,5);assert.equal(priorBodyRaw.initialization.retainedUtf8Bytes,1018);assert.equal(priorBodyRaw.incompleteExcerpt,null);const priorRanges=[...priorBodyRaw.excerpts,{startByte:priorBodyRaw.initialization.startByte,endByteExclusive:priorBodyRaw.initialization.endByteExclusive}];
const targets=new Map(p.targets.map(t=>[t.name,t])),counts=Object.fromEntries(p.targets.map(t=>[t.name,0])),captured=[];
let line='',lineBytes=0,lineNumber=1,lineStartByte=0,decodedBytes=0,active=null;
function finishLine(newlineBytes){
 const ending=newlineBytes===1?'\n':'',text=line+ending,endByte=lineStartByte+lineBytes+newlineBytes;
 const match=/^\s*(?:export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(line);
 if(match&&targets.has(match[1])){
  const t=targets.get(match[1]);counts[t.name]++;assert.equal(counts[t.name],1,'Duplicate targeted declaration');assert.equal(active,null,'Target excerpts overlap');
  active={name:t.name,startLine:lineNumber,startByte:lineStartByte,endLine:null,endByteExclusive:null,text:'',textUtf8Bytes:0,retainedUtf8BytesIncludingName:Buffer.byteLength(t.name),maxUtf8BytesIncludingName:t.maxUtf8BytesIncludingName,textualClosingBraceFound:false,semanticFunctionCompletenessEstablished:false};
 }
 if(active){for(const old of priorRanges)assert.ok(endByte<=old.startByte||lineStartByte>=old.endByteExclusive,'Excerpt overlaps previously captured body or initialization');const n=lineBytes+newlineBytes;assert.ok(active.retainedUtf8BytesIncludingName+n<=active.maxUtf8BytesIncludingName,'Function excerpt exceeds per-target budget');active.text+=text;active.textUtf8Bytes+=n;active.retainedUtf8BytesIncludingName+=n;
  if(/^}\r?$/.test(line)){active.endLine=lineNumber;active.endByteExclusive=endByte;active.textualClosingBraceFound=true;assert.ok(captured.length<8);captured.push(active);active=null;}
 }
 lineStartByte=endByte;lineNumber++;line='';lineBytes=0;
}
function decoded(text){decodedDigest.update(text,'utf8');for(const char of text){const bytes=Buffer.byteLength(char);decodedBytes+=bytes;if(char==='\n')finishLine(1);else{lineBytes+=bytes;assert.ok(lineBytes<=4096,'Unexpected long source line');line+=char;}}}
function ancestors(){for(const row of metadata.ancestors){const st=lstatSync(row.path,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===501n&&(Number(st.mode)&0o022)===0);assert.deepEqual(full(st),row.identity);assert.equal(realpathSync(row.path),row.path);}}
function pathGuard(){ancestors();const st=lstatSync(metadata.path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink());assert.equal(st.uid,501n);assert.equal(st.nlink,1n);assert.deepEqual(full(st),metadata.identity);assert.equal(realpathSync(metadata.path),metadata.path);}
const rawDigest=createHash('sha256'),gitDigest=createHash('sha1').update('blob '+metadata.bytes+'\0'),decodedDigest=createHash('sha256'),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}),buffer=Buffer.alloc(8192),errors=[];
let fd,readBytes=0,eof=false,closed=false;
function failure(error,phase){const message=String(error.message??error);return{phase,name:String(error.name??'Error').slice(0,64),message:message.slice(0,1024),messageTruncated:message.length>1024};}
function descriptor(){const st=fstatSync(fd,{bigint:true});assert.ok(st.isFile());assert.equal(st.uid,501n);assert.equal(st.nlink,1n);assert.deepEqual(full(st),metadata.identity);}
assert.throws(()=>lstatSync(join(work,'launcher-package-stock-helper-inspection-excerpts-raw-01.json')),{code:'ENOENT'});
try{
 pathGuard();fd=openSync(metadata.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);descriptor();pathGuard();
 while(readBytes<=metadata.bytes){descriptor();pathGuard();const available=Math.min(buffer.length,metadata.bytes+1-readBytes);assert.ok(available>0);const count=readSync(fd,buffer,0,available,null);assert.ok(Number.isSafeInteger(count)&&count>=0&&count<=available);if(count===0){eof=true;break;}readBytes+=count;rawDigest.update(buffer.subarray(0,count));gitDigest.update(buffer.subarray(0,count));decoded(decoder.decode(buffer.subarray(0,count),{stream:true}));if(readBytes>metadata.bytes)break;}
 decoded(decoder.decode());if(lineBytes>0)finishLine(0);descriptor();pathGuard();
}catch(error){errors.push(failure(error,'source-read-and-bounded-excerpt'));}
finally{if(fd!==undefined){try{closeSync(fd);closed=true;}catch(error){errors.push(failure(error,'source-close'));}fd=undefined;}}
try{pathGuard();check(p.metadata);check(p.priorBodyRaw);}catch(error){errors.push(failure(error,'postclose-input-guards'));}
const sha256=rawDigest.digest('hex'),gitBlob=gitDigest.digest('hex'),decodedRoundtripSha256=decodedDigest.digest('hex'),missingNames=p.targets.filter(t=>counts[t.name]!==1||!captured.some(c=>c.name===t.name)).map(t=>t.name),newRetainedUtf8BytesIncludingNames=captured.reduce((n,c)=>n+c.retainedUtf8BytesIncludingName,0)+(active?.retainedUtf8BytesIncludingName??0);
const data={schema:'packaging-helper-inspection-excerpts-raw/v1',inputs:p,sourceIdentity:metadata.identity,sourcePath:metadata.path,readBytes,decodedBytes,eofComplete:eof,sourceClosed:closed,sha256,gitBlob,decodedRoundtripSha256,excerpts:captured,incompleteExcerpt:active,counts,missingNames,newRetainedUtf8BytesIncludingNames,cumulativeRetainedUtf8BytesIncludingNames:12192+newRetainedUtf8BytesIncludingNames,endingRuleIsTextualCandidateOnly:true,semanticFunctionCompletenessEstablished:false,humanFullReadPending:true,inputBufferBytes:8192,maxTransientLineUtf8Bytes:4096,wholeSourceBodyRetainedOrReconstructed:false,noOriginalHelperImportEvaluationSyntaxOrEntryExecution:true,errors,rawSavedBeforeFinalOutcomeAndHashAssertions:true,callerTerminalPending:true,canonicalPathAndPathContainedOutsideScope:true,partialInspectionEvidenceOnly:true,otherReferencedHelperBodiesNotExpanded:true,priorWholeBufferIncidentRemainsViolation:true,normalRetainedFileCap:65536,wholeInventoryAdmitted:false,finalSelectionAdmitted:false,actualDependencyResolution:false,sourceProjectionAdmitted:false,sourcePayloadProvenanceAttested:false,copyOrMaterializationAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
const serialized=JSON.stringify(data,null,2)+'\n';assert.ok(Buffer.byteLength(serialized)<=65536,'Raw metadata exceeds bound before Buffer creation');const raw=saveNew('launcher-package-stock-helper-inspection-excerpts-raw-01.json',serialized);console.log(JSON.stringify({raw}));
assert.equal(errors.length,0);assert.equal(readBytes,69722);assert.equal(decodedBytes,69722);assert.equal(eof,true);assert.equal(closed,true);assert.equal(sha256,p.sourceSha256);assert.equal(gitBlob,metadata.gitBlob);assert.equal(decodedRoundtripSha256,sha256);assert.equal(active,null);assert.deepEqual(missingNames,[]);assert.equal(captured.length,8);assert.ok(newRetainedUtf8BytesIncludingNames<=30720);assert.ok(12192+newRetainedUtf8BytesIncludingNames<=42912);
for(let i=0;i<captured.length;i++){const c=captured[i];assert.equal(Buffer.byteLength(c.text),c.textUtf8Bytes);assert.equal(c.endByteExclusive-c.startByte,c.textUtf8Bytes);assert.equal(c.textualClosingBraceFound,true);assert.ok(c.retainedUtf8BytesIncludingName<=c.maxUtf8BytesIncludingName);if(i+1<captured.length)assert.ok(c.endByteExclusive<=captured[i+1].startByte);}
assert.deepEqual(JSON.parse(check(raw).content),data);console.log(JSON.stringify({sourceHashMatched:true,excerpts:captured.map(({text,...c})=>c),newRetainedUtf8BytesIncludingNames,cumulativeRetainedUtf8BytesIncludingNames:12192+newRetainedUtf8BytesIncludingNames,inspectionHelperScopeSpent:true,humanFullReadPending:true,actualPackageOwnerGo:false}));
