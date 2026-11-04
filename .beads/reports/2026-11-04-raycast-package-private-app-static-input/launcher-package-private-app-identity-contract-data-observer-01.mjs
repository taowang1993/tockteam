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


const p={"head":"17a4261d526b69426303b204796b7c21f2822efa","sourceCommit":"c707508c362b24f7d9b616bd2560f38ac1a234da","rootManifest":{"name":"launcher-package-private-app-root-package-source-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-root-package-source-01.json","bytes":12397,"sha256":"e5a87c33b11a48ab61e8892563a56d438ab9a007cb75a62537e7af3f29d39318","identity":{"dev":"16777234","ino":"521966020","uid":"501","mode":"33152","size":"12397","mtimeNs":"1793746375581193068","ctimeNs":"1793746375581193068"}},"sources":[{"relative":"scripts/path-identity.mjs","role":"path-identity-helper","maxBytes":8192},{"relative":"scripts/ueli/desktop-release-contract.json","role":"desktop-release-contract","maxBytes":65536}],"outputName":"launcher-package-private-app-identity-contract-data-raw-01.json"},scopePin={"name":"launcher-package-private-app-identity-contract-data-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-identity-contract-data-scope-01.json","bytes":2485,"sha256":"c8496bd86819b26c45cba5ef64fee4ecf0577c470e1fa93ec99b790113941b47","identity":{"dev":"16777234","ino":"521975610","uid":"501","mode":"33152","size":"2485","mtimeNs":"1793754580932042177","ctimeNs":"1793754580932042177"}};
function check(pin){const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(check(scopePin).content);for(const[key,value]of Object.entries(p))assert.deepEqual(value,scope[key],'Input differs from authenticated scope: '+key);
assert.equal(p.sources.length,2);assert.deepEqual(p.sources.map(s=>[s.relative,s.maxBytes]),[['scripts/path-identity.mjs',8192],['scripts/ueli/desktop-release-contract.json',65536]]);
assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),{dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'});
const expectedEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};assert.deepEqual(Object.keys(process.env).sort(),Object.keys(expectedEnv).sort());for(const[key,value]of Object.entries(expectedEnv))assert.equal(process.env[key],value);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),p.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);assert.equal(git(['rev-parse','HEAD:package.json']).toString().trim(),git(['rev-parse',p.sourceCommit+':package.json']).toString().trim());
const rootManifest=JSON.parse(check(p.rootManifest).content),errors=[],rows=[];
function fail(error,phase,relative){const message=String(error.message??error);return{phase,relative,name:String(error.name??'Error').slice(0,64),message:message.slice(0,1024),messageTruncated:message.length>1024};}
function folder(path){const s=lstatSync(path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.equal(realpathSync(path),path);return{path,identity:full(s)};}
function ancestors(relative){const paths=[repo,join(repo,'scripts')];if(relative.startsWith('scripts/ueli/'))paths.push(join(repo,'scripts/ueli'));return paths.map(folder);}
function guard(row){for(const old of row.ancestors)assert.deepEqual(folder(old.path),old);const s=lstatSync(row.path,{bigint:true});assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.equal(s.nlink,1n);assert.deepEqual(full(s),row.identity);assert.equal(realpathSync(row.path),row.path);}
function str(v,limit=4096){assert.equal(typeof v,'string');assert.ok(Buffer.byteLength(v)<=limit);return v;}
assert.throws(()=>lstatSync(join(work,p.outputName)),{code:'ENOENT'});
for(const source of p.sources){try{
 const path=join(repo,source.relative),parents=ancestors(source.relative),s=lstatSync(path,{bigint:true});assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.equal(s.nlink,1n);assert.ok(s.size>0n&&s.size<=BigInt(source.maxBytes));assert.equal(realpathSync(path),path);
 const current=git(['rev-parse','HEAD:'+source.relative]).toString().trim(),expected=git(['rev-parse',p.sourceCommit+':'+source.relative]).toString().trim();assert.equal(current,expected);assert.equal(git(['cat-file','-s',expected]).toString().trim(),String(s.size));const row={...source,path,bytes:Number(s.size),identity:full(s),ancestors:parents,gitBlob:expected,bodyRead:false,gitBodyMatched:false,utf8RoundtripMatched:false,checkedFileEofDescriptorAndCloseVerified:false,projected:null};guard(row);rows.push(row);
}catch(error){errors.push(fail(error,'metadata-first',source.relative));break;}}
const allMetadataAccepted=errors.length===0&&rows.length===2;
if(allMetadataAccepted)for(const row of rows){try{
 guard(row);const f=checkedFile(row.path,row.maxBytes);assert.equal(f.bytes,row.bytes);assert.deepEqual(f.identity,row.identity);guard(row);row.bodyRead=true;row.sha256=f.sha256;row.checkedFileEofDescriptorAndCloseVerified=true;
 const actualGitBlob=createHash('sha1').update('blob '+f.bytes+'\0').update(f.content).digest('hex');assert.equal(actualGitBlob,row.gitBlob);row.gitBodyMatched=true;
 const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(f.content);assert.ok(Buffer.from(text).equals(f.content));row.utf8RoundtripMatched=true;
 if(row.role==='path-identity-helper'){assert.ok(Buffer.byteLength(text)<=8192);row.projected={sourceText:text,sourceTextUtf8Bytes:Buffer.byteLength(text),asDataOnly:true,originalModuleNotImportedOrEvaluated:true};}
 else{
  assert.equal(row.role,'desktop-release-contract');const c=JSON.parse(text);assert.ok(c&&typeof c==='object'&&!Array.isArray(c));const canonical=JSON.stringify(c,null,2)+'\n';row.canonicalJsonRoundtripExact=canonical===text;assert.equal(row.canonicalJsonRoundtripExact,true,'Contract JSON parse/duplicate-key ambiguity: canonical two-space roundtrip differs; stop without adopting projection');
  const identity=Object.fromEntries(['packageName','productName','desktopName','appId','executableName'].map(k=>[k,str(c.identity[k])])),builderFiles=c.resources.builderFiles;assert.ok(Array.isArray(builderFiles)&&builderFiles.length<=128);builderFiles.forEach(v=>str(v));assert.equal(new Set(builderFiles).size,builderFiles.length,'Duplicate builder file requirement');
  const assets=c.foundation.launcherAssets;assert.ok(Array.isArray(assets));assert.equal(assets.length,65);const launcherAssets=assets.map(a=>({path:str(a.path),sha256:str(a.sha256,64)}));for(const a of launcherAssets)assert.match(a.sha256,/^[a-f0-9]{64}$/);assert.equal(new Set(launcherAssets.map(a=>a.path)).size,65,'Duplicate launcher asset path');
  const notices=c.foundation.launcherNotices;assert.ok(Array.isArray(notices)&&notices.length<=32);const launcherNotices=notices.map(n=>({id:str(n.id),license:str(n.license,8192),attribution:str(n.attribution,8192)}));assert.equal(new Set(launcherNotices.map(n=>n.id)).size,launcherNotices.length,'Duplicate launcher notice id');
  const expected={packageName:rootManifest.name,productName:rootManifest.productName,desktopName:rootManifest.desktopName,appId:rootManifest.build.appId,executableName:rootManifest.build.linux.executableName},identityMatchesRoot=Object.fromEntries(Object.keys(identity).map(k=>[k,identity[k]===expected[k]]));assert.ok(Object.values(identityMatchesRoot).every(Boolean),'Release identity differs from pinned root manifest');
  const projection={identity,resources:{builderFiles},foundation:{launcherAssets,launcherNotices},identityMatchesPinnedRootManifest:identityMatchesRoot,sourceJsonCanonicalRoundtripExact:true,onlyNeededFieldsProjected:true,unprojectedFieldsNotAssessed:true};assert.ok(Buffer.byteLength(JSON.stringify(projection,null,2))<=49152,'Contract projection exceeds49152 UTF8bytes');row.projected=projection;
 }
 guard(row);
}catch(error){errors.push(fail(error,'source-body-authentication-and-projection',row.relative));break;}}
if(errors.length===0)for(const row of rows){try{guard(row);}catch(error){errors.push(fail(error,'post-read-full7-guards',row.relative));break;}}
try{check(scopePin);check(p.rootManifest);assert.equal(git(['rev-parse','HEAD']).toString().trim(),p.head);if(errors.length===0)assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);}catch(error){errors.push(fail(error,'final-input-guards',null));}
const data={schema:'private-app-identity-contract-data-raw/v1',inputs:p,scope:scopePin,rows,allMetadataAcceptedBeforeAnySourceBody:allMetadataAccepted,stopAfterFirstMetadataOrBodyError:true,errors,rawSavedBeforeFinalAcceptanceAssertions:true,callerTerminalPending:true,normalRetainedFileCap:65536,sourceWholeRetentionExceptionUsed:false,contractWholeJsonNotConcatenatedIntoRaw:true,sourceFilesReadAsDataOnly:true,noOriginalModuleImportEvaluationSyntaxOrEntryExecution:true,noNewNodeModulesOrPackageTargetQuery:true,noNewSourceCopyBaselineAdopted:true,partialInspectionEvidenceOnly:true,completeInspectorAdmitted:false,sourceProjectionAdmitted:false,sourcePayloadProvenanceAttested:false,copyOrMaterializationAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
const serialized=JSON.stringify(data,null,2)+'\n';assert.ok(Buffer.byteLength(serialized)<=65536,'Raw output exceeds bound before Buffer creation');const raw=saveNew(p.outputName,serialized);console.log(JSON.stringify({raw}));
assert.deepEqual(errors,[]);assert.equal(allMetadataAccepted,true);assert.equal(rows.length,2);for(const row of rows){assert.equal(row.bodyRead,true);assert.equal(row.gitBodyMatched,true);assert.equal(row.utf8RoundtripMatched,true);assert.equal(row.checkedFileEofDescriptorAndCloseVerified,true);assert.ok(row.projected);}
assert.deepEqual(JSON.parse(check(raw).content),data);console.log(JSON.stringify({sources:rows.map(({projected,...row})=>row),assets:rows[1].projected.foundation.launcherAssets.length,notices:rows[1].projected.foundation.launcherNotices.length,sourceReadScopeSpent:true,humanFullReadPending:true,actualPackageOwnerGo:false}));
