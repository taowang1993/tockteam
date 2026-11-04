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


const p={"metadata":{"name":"launcher-package-stock-helper-source-metadata-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-stock-helper-source-metadata-01.json","bytes":1399,"sha256":"d1e77a18f37d30c54e5a3b9cf7fe43c9e691c61e28b8cfd29e280077610080c6","identity":{"dev":"16777234","ino":"521971989","uid":"501","mode":"33152","size":"1399","mtimeNs":"1793750401058605705","ctimeNs":"1793750401058605705"}},"scope":{"name":"launcher-package-stock-helper-header-inventory-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-stock-helper-header-inventory-scope-01.json","bytes":3032,"sha256":"41a2724f4210dad868f8ac2aaa66d528f04feec6f9bd04ae2762a7ffc8a97f6f","identity":{"dev":"16777234","ino":"521972079","uid":"501","mode":"33152","size":"3032","mtimeNs":"1793750521101875599","ctimeNs":"1793750521101875599"}},"head":"90b92329bcc6cb499c43da4941a217bc5a52d447"};
function check(pin){const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const metadata=JSON.parse(check(p.metadata).content),scope=JSON.parse(check(p.scope).content);
assert.equal(metadata.bytes,69722);assert.equal(scope.inputBufferBytes,8192);assert.equal(scope.maxAggregateRetainedHeaderUtf8Bytes,4096);assert.equal(scope.maxTransientLineUtf8Bytes,4096);assert.equal(scope.actualPackageOwnerGo,false);assert.deepEqual(scope.metadata,p.metadata);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),p.head);assert.equal(git(['status','--porcelain=v1','-z']).length,0);
assert.equal(git(['rev-parse','HEAD:'+metadata.relative]).toString().trim(),metadata.gitBlob);assert.equal(git(['cat-file','-s',metadata.gitBlob]).toString().trim(),'69722');
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
assert.deepEqual(Object.keys(process.env).sort(),Object.keys(environment).sort());for(const[key,value]of Object.entries(environment))assert.equal(process.env[key],value);
assert.throws(()=>lstatSync(join(work,'launcher-package-stock-helper-header-inventory-raw-01.json')),{code:'ENOENT'});
function ancestors(){for(const row of metadata.ancestors){const stat=lstatSync(row.path,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===501n&&(Number(stat.mode)&0o022)===0);assert.deepEqual(full(stat),row.identity);assert.equal(realpathSync(row.path),row.path);}}
function pathGuard(){ancestors();const stat=lstatSync(metadata.path,{bigint:true});assert.ok(stat.isFile()&&!stat.isSymbolicLink());assert.equal(stat.uid,501n);assert.equal(stat.nlink,1n);assert.deepEqual(full(stat),metadata.identity);assert.equal(realpathSync(metadata.path),metadata.path);}
const rawDigest=createHash('sha256'),gitDigest=createHash('sha1').update('blob '+metadata.bytes+'\0'),decodedDigest=createHash('sha256'),decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}),buffer=Buffer.alloc(8192);
const headers=[],longLineDetails=[],errors=[];let fd,readBytes=0,eof=false,closed=false,decodedBytes=0,retainedHeaderBytes=0,omittedHeaderCount=0,nonCandidateLinesDiscarded=0,lineNumber=1,lineStartByte=0,lineBytes=0,linePrefix='',linePrefixBytes=0,lineTooLong=false,lastCharacter='',totalLines=0,longLineCount=0;
function candidate(prefix){
 let m=/^(export\s+)?(async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/.exec(prefix);if(m)return{kind:'function-prefix',name:m[3],snippet:m[0]};
 m=/^(export\s+)?(const|let|var|class)\s+([A-Za-z_$][\w$]*)/.exec(prefix);if(m)return{kind:m[2]+'-prefix',name:m[3],snippet:m[0]};
 if(/^import(?:\s|[{*'"])/.test(prefix)){const stop=prefix.indexOf(';');return{kind:'import-line-prefix',name:null,snippet:stop<0?prefix:prefix.slice(0,stop+1)};}
 if(/^export\s*\{/.test(prefix)){const stop=prefix.indexOf(';');return{kind:'export-list-line-prefix',name:null,snippet:stop<0?prefix:prefix.slice(0,stop+1)};}
 if(/^export\s+default\b/.test(prefix))return{kind:'default-export-prefix',name:'default',snippet:/^export\s+default/.exec(prefix)[0]};
 return null;
}
function finishLine(endByte,lineEnding){
 totalLines++;if(lineTooLong||lineBytes>4096){longLineCount++;if(longLineDetails.length<128)longLineDetails.push({lineNumber,lineStartByte,lineEndByteExclusive:endByte,utf8Bytes:lineBytes});}
 const prefix=linePrefix.endsWith('\r')?linePrefix.slice(0,-1):linePrefix,c=candidate(prefix);
 if(c){
  const added=Buffer.byteLength(c.snippet)+Buffer.byteLength(c.name??'');
  if(retainedHeaderBytes+added<=4096){headers.push({lineNumber,lineStartByte,lineEndByteExclusive:endByte,lineEnding,headerStartByte:lineStartByte,headerEndByteExclusive:lineStartByte+Buffer.byteLength(c.snippet),kind:c.kind,name:c.name,snippet:c.snippet,lineWasLongOrPrefixOnly:lineTooLong||lineBytes>4096||c.snippet!==prefix,semanticTopLevelEstablished:false});retainedHeaderBytes+=added;}else omittedHeaderCount++;
 }else nonCandidateLinesDiscarded++;
 lineNumber++;lineStartByte=endByte;lineBytes=0;linePrefix='';linePrefixBytes=0;lineTooLong=false;lastCharacter='';
}
function decoded(text){
 decodedDigest.update(text,'utf8');
 for(const character of text){
  const count=Buffer.byteLength(character);decodedBytes+=count;lineBytes+=count;
  if(character==='\n'){finishLine(decodedBytes,lastCharacter==='\r'?'CRLF':'LF');continue;}
  if(!lineTooLong&&linePrefixBytes+count<=4096){linePrefix+=character;linePrefixBytes+=count;}else lineTooLong=true;
  lastCharacter=character;
 }
}
function descriptor(){const stat=fstatSync(fd,{bigint:true});assert.ok(stat.isFile());assert.equal(stat.uid,501n);assert.equal(stat.nlink,1n);assert.deepEqual(full(stat),metadata.identity);}
try{
 pathGuard();fd=openSync(metadata.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);descriptor();pathGuard();
 while(readBytes<=metadata.bytes){
  descriptor();pathGuard();const available=Math.min(buffer.length,metadata.bytes+1-readBytes);assert.ok(available>0);const count=readSync(fd,buffer,0,available,null);assert.ok(Number.isSafeInteger(count)&&count>=0&&count<=available);
  if(count===0){eof=true;break;}readBytes+=count;rawDigest.update(buffer.subarray(0,count));gitDigest.update(buffer.subarray(0,count));decoded(decoder.decode(buffer.subarray(0,count),{stream:true}));if(readBytes>metadata.bytes)break;
 }
 decoded(decoder.decode());if(lineBytes>0)finishLine(decodedBytes,'EOF');descriptor();pathGuard();
}catch(error){errors.push({name:error.name,message:error.message,stack:error.stack??null});}
finally{if(fd!==undefined){try{closeSync(fd);closed=true;}catch(error){errors.push({name:error.name,message:error.message,stack:error.stack??null});}fd=undefined;}}
try{pathGuard();check(p.metadata);check(p.scope);}catch(error){errors.push({phase:'postclose-input-guards',name:error.name,message:error.message,stack:error.stack??null});}
const sha256=rawDigest.digest('hex'),gitBlob=gitDigest.digest('hex'),decodedRoundtripSha256=decodedDigest.digest('hex'),duplicateNameGroups=[];
const names=new Map();headers.forEach((row,index)=>{if(row.name!==null){const found=names.get(row.name)??[];found.push(index);names.set(row.name,found);}});for(const indices of names.values())if(indices.length>1)duplicateNameGroups.push(indices);
const data={schema:'packaging-helper-bounded-header-inventory-raw/v1',head:p.head,inputs:p,sourcePath:metadata.path,sourceIdentity:metadata.identity,readBytes,expectedBytes:69722,eofComplete:eof,sourceClosed:closed,sha256,gitBlob,expectedGitBlob:metadata.gitBlob,decodedRoundtripSha256,decodedBytes,headers,retainedHeaderUtf8BytesIncludingNames:retainedHeaderBytes,retainedSourceTextMaximum:4096,inputBufferBytes:8192,transientLineMaximumUtf8Bytes:4096,totalLines,longLineCount,longLineDetails,longLineDetailsTruncated:longLineCount>longLineDetails.length,omittedHeaderCandidatesDueToBudget:omittedHeaderCount,nonCandidateLinesDiscarded,duplicateNameGroups,headerSemanticAmbiguityAlwaysPresent:true,candidateInventoryNotAst:true,allImportsOrExportsFound:false,contractCompletenessEstablished:false,functionBodiesPersisted:false,wholeSourceBodyRetainedOrReconstructed:false,noSourceImportEvaluationSyntaxOrEntryExecution:true,errors,rawSavedBeforeFinalOutcomeAndHashAssertions:true,callerTerminalPending:true,priorWholeBufferIncidentRemainsViolation:true,normalRetainedFileCap:65536,sourceRetentionExceptionUsed:false,phaseTwoExcerptsApproved:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
const raw=saveNew('launcher-package-stock-helper-header-inventory-raw-01.json',JSON.stringify(data,null,2)+'\n');console.log(JSON.stringify({raw}));
assert.equal(errors.length,0);assert.equal(readBytes,69722);assert.equal(decodedBytes,69722);assert.equal(eof,true);assert.equal(closed,true);assert.equal(gitBlob,metadata.gitBlob);assert.equal(decodedRoundtripSha256,sha256);assert.ok(retainedHeaderBytes<=4096);
assert.deepEqual(JSON.parse(check(raw).content),data);
console.log(JSON.stringify({sourceSha256:sha256,gitBlobMatched:true,utf8RoundtripMatched:true,headers:headers.length,retainedHeaderUtf8Bytes:retainedHeaderBytes,totalLines,longLineCount,omittedHeaderCount,duplicateNameGroupCount:duplicateNameGroups.length,sourceSpent:true,actualPackageOwnerGo:false,wholeGoalComplete:false}));
