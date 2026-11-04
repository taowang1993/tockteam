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



function check(p,retain=true){assert.ok(p.bytes>0&&p.bytes<=65536);const f=checkedFile(p.path,65536,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f;}
const read=p=>JSON.parse(check(p).content),fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
function runtime(){assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),cfg.nodeIdentity);assert.equal(realpathSync(process.execPath),process.execPath);assert.equal(process.arch,'arm64');assert.deepEqual({...process.env},{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'});}
function syntax(p,source){const s=read(p);assert.deepEqual(s.source,source);assert.equal(s.status,0);assert.equal(s.signal,null);assert.equal(s.error,null);assert.equal(s.stdout,'');assert.equal(s.stderr,'');assert.equal(s.syntaxOnly,true);assert.equal(s.sourceNotEvaluated,true);}
runtime();check(cfg.harness,false);syntax(cfg.syntax,cfg.code);syntax(cfg.harnessSyntax,cfg.harness);const scope=read(cfg.scope),code=check(cfg.code).content.toString('utf8'),rows=scope.selectedPins.map(read);assert.equal(scope.head,cfg.head);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const {spawnSync}=await import('node:child_process'),started=new Date().toISOString(),actual=spawnSync(process.execPath,['--input-type=module'],{input:'const launchCfg='+JSON.stringify({scope:cfg.scope,code:cfg.code})+';\n'+code,cwd:work,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},encoding:'utf8',timeout:scope.limits.outerDeadlineMs,maxBuffer:16384,killSignal:'SIGTERM'}),ended=new Date().toISOString();
assert.deepEqual(folderIdentity(),bootstrapFolder);const outer=saveNew('launcher-package-current-resource-source-outer-raw-01.json',JSON.stringify({schema:'current-three-resource-outer/v1',started,ended,head:cfg.head,harness:cfg.harness,harnessSyntax:cfg.harnessSyntax,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,status:actual.status,signal:actual.signal,error:actual.error?{name:actual.error.name,message:actual.error.message,code:actual.error.code??null}:null,stdout:actual.stdout??'',stderr:actual.stderr??'',terminal:true,savedBeforeOutcomeAssertions:true,noAutomaticRetry:true})+'\n');console.log(JSON.stringify({outer}));assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(actual.error,undefined);assert.equal(actual.stderr,'');const child=JSON.parse(actual.stdout.trim());assert.equal(child.success,true);assert.equal(child.currentThreeResourceSourceObservationAccepted,true);assert.equal(child.actualPackageOwnerGo,false);
const root=child.root,id=child.rootIdentityAfterResultCreate;assert.equal(dirname(root),work);assert.ok(basename(root).startsWith(scope.outputs.prefix));assert.equal(realpathSync(root),root);assert.deepEqual(full(lstatSync(root,{bigint:true})),id);assert.equal(id.uid,'501');assert.equal(Number(id.mode)&0o777,0o700);assert.equal(child.raw.name,'result.json');assert.equal(child.raw.path,join(root,'result.json'));const raw=read(child.raw);assert.equal(raw.schema,'current-three-resource-result/v1');assert.equal(raw.success,true);assert.equal(raw.terminalPendingCaller,true);assert.deepEqual(raw.scope,cfg.scope);assert.deepEqual(raw.code,cfg.code);assert.equal(raw.head,cfg.head);assert.equal(raw.root,root);for(const k of ['dev','ino','uid','mode'])assert.equal(raw.rootIdentityBeforeResultCreate[k],id[k]);
const controls=[['inputsPin','metadata-inputs.json'],['selectionPin','resource-selection.json'],['beforePin','metadata-before.json'],['hashPin','resource-hashes.json'],['afterPin','metadata-after.json']],data={};for(const[key,name]of controls){const p=raw[key];assert.equal(p.name,name);assert.equal(p.path,join(root,name));assert.ok(p.bytes<=32768);data[key]=read(p);}
const pins=[...controls.map(([k])=>raw[k]),child.raw],names=pins.map(p=>p.name).sort();assert.equal(pins.length,6);assert.equal(new Set(names).size,6);assert.equal(raw.filesBeforeResult,5);assert.equal(child.ownFiles,6);assert.deepEqual(readdirSync(root).sort(),names);const ownBytes=pins.reduce((n,p)=>n+p.bytes,0);assert.equal(ownBytes,child.ownBytes);assert.equal(ownBytes,raw.bytesBeforeResult+child.raw.bytes);assert.ok(ownBytes<=scope.limits.maxOwnBytes);
const inputs=data.inputsPin;assert.deepEqual(inputs.scope,cfg.scope);assert.deepEqual(inputs.code,cfg.code);assert.deepEqual(inputs.historicalLookupAcceptance,scope.historicalLookupAcceptance);assert.deepEqual(inputs.historicalLookupRaw,scope.historicalLookupRaw);assert.deepEqual(inputs.selectedPins,scope.selectedPins);assert.deepEqual(inputs.reader,scope.reader);assert.deepEqual(inputs.knownAncestors,scope.knownAncestors);assert.deepEqual(inputs.runOnlyParentPaths,scope.runOnlyParentPaths);assert.deepEqual(data.selectionPin.rows,rows);
const before=data.beforePin,after=data.afterPin;assert.equal(before.allThreeMetadataProbesBeforeBodies,true);assert.equal(before.parents.length,4);assert.deepEqual(after.parents,before.parents);assert.equal(after.noAtomicSnapshotClaim,true);assert.equal(after.allSourceMetadataMatchedBeforeAndAfter,true);assert.deepEqual(before.leaves,after.leaves);assert.equal(before.leaves.length,3);
for(let i=0;i<4;i++){const parent=before.parents[i];assert.deepEqual(Object.keys(parent.identity),fields);assert.equal(parent.identity.uid,'501');assert.equal(Number(parent.identity.mode)&0o170000,0o040000);assert.equal(Number(parent.identity.mode)&0o022,0);for(const k of fields)assert.ok(typeof parent.identity[k]==='string'&&parent.identity[k].length<=64&&(k.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(parent.identity[k]));if(i<2){assert.equal(parent.path,scope.knownAncestors[i].path);assert.deepEqual(parent.identity,scope.knownAncestors[i].identity);assert.equal(parent.authority,'historical-known-parent');}else{assert.equal(parent.path,scope.runOnlyParentPaths[i-2]);assert.equal(parent.authority,'run-only-parent-capture');assert.equal(parent.historicalIdentityClaimed,false);}}
const zero=before.zeroResults,body=data.hashPin.bodyResults;assert.equal(zero.length,3);assert.equal(body.length,3);let bodyBytes=0,readCalls=0;
for(let i=0;i<3;i++){const row=rows[i],leaf=before.leaves[i],z=zero[i],b=body[i];assert.equal(row.path,scope.expectedPaths[i]);assert.equal(row.bytes,scope.expectedBytes[i]);assert.equal(leaf.path,row.canonicalPath);assert.equal(leaf.canonicalPath,row.canonicalPath);assert.deepEqual(leaf.identity,row.identity);assert.equal(leaf.nlink,'1');assert.equal(z.path,row.canonicalPath);assert.equal(z.bytes,0);assert.equal(z.sha256,hash(Buffer.alloc(0)));assert.deepEqual(z.range,{start:0,endExclusive:0,bytes:0,mode:'retained',chunkBytes:65536});assert.equal(z.readCalls,0);assert.equal(z.retainedContentBytes,0);assert.equal(z.expectedSpanDigestMatched,null);assert.equal(b.path,row.canonicalPath);assert.equal(b.bytes,row.bytes);assert.equal(b.sha256,row.sha256);assert.deepEqual(b.range,{start:0,endExclusive:row.bytes,bytes:row.bytes,mode:'streamed-hash',chunkBytes:65536});assert.equal(b.expectedSpanDigestMatched,true);assert.equal(b.returnedContentWasNull,true);assert.equal(b.fullFileRangeMatchedHistoricalExpectedSha256,true);assert.ok(Number.isSafeInteger(b.readCalls)&&b.readCalls>=Math.ceil(row.bytes/65536)&&b.readCalls<=16);for(const r of[z,b]){assert.equal(r.sourceClosed,true);assert.equal(r.sourceIdentityMatched,true);assert.equal(r.sourcePinDigestVerifiedByThisRead,false);assert.ok(Number.isSafeInteger(r.guardCalls)&&r.guardCalls>0);}bodyBytes+=b.bytes;readCalls+=b.readCalls;}
assert.equal(bodyBytes,263933);assert.ok(readCalls<=32);assert.equal(data.hashPin.bodyBytes,bodyBytes);assert.equal(data.hashPin.bodyReadCalls,readCalls);assert.equal(data.hashPin.allThreeFullFileRangesMatchedHistoricalExpectedSha256,true);assert.equal(data.hashPin.coreSourcePinDigestFlagRemainsFalse,true);
const state=raw.sourceState;assert.equal(state.failed,false);assert.equal(state.phase,'complete');assert.equal(state.coreCallsStarted,6);assert.equal(state.coreCallsCompleted,6);assert.equal(state.metadataCallsCompleted,3);assert.equal(state.bodyCallsCompleted,3);assert.equal(state.completedBodyBytes,bodyBytes);assert.equal(state.bodyReadCalls,readCalls);assert.equal(state.failedCorePartialBytesUnknown,false);assert.equal(raw.sourceFiles,3);assert.equal(raw.sourceBytes,263933);assert.equal(raw.knownParentCount,2);assert.equal(raw.runOnlyParentCount,2);assert.equal(raw.allSixSuccessfulCoreSpanReceiptsClosed,true);assert.equal(raw.allThreeHistoricalFileIdentitiesMatched,true);assert.equal(raw.allThreeOpaqueWholeFileHashesMatched,true);assert.equal(raw.currentThreeResourceSourceObservationAccepted,true);assert.equal(raw.currentResourceIdentitiesVerified,true);assert.equal(raw.currentResourceContentsVerifiedRelativeToHistoricalExpectedSha256,true);assert.equal(raw.sourceObserverSpentForeverForContextDocsPostPublication,true);assert.equal(raw.noOriginalDatasetParserOrObserverReplayed,true);assert.equal(raw.noDirectoryEnumerationOrResourceDecodeOrExecution,true);assert.equal(raw.noPeakHeapOrAtomicSnapshotClaim,true);
const falseKeys=['sourcePayloadProvenanceAttested','physicalClosureAdmitted','destinationInventoryAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'];for(const k of falseKeys)assert.equal(raw[k],false);for(const p of pins)check(p,false);assert.deepEqual(full(lstatSync(root,{bigint:true})),id);assert.deepEqual(readdirSync(root).sort(),names);
runtime();for(const p of [cfg.harness,cfg.harnessSyntax,cfg.scope,cfg.code,cfg.syntax,scope.historicalLookupAcceptance,scope.historicalLookupRaw,...scope.selectedPins,scope.reader])check(p,false);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);assert.deepEqual(folderIdentity(),bootstrapFolder);
const acceptance=saveNew('launcher-package-current-resource-source-caller-acceptance-01.json',JSON.stringify({schema:'current-three-resource-caller-acceptance/v1',head:cfg.head,harness:cfg.harness,harnessSyntax:cfg.harnessSyntax,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,outer,raw:child.raw,root,rootIdentityObservedAfterChildExit:id,rawRootIdentityBeforeResultCreateIsHistorical:true,files:pins,metadataFiles:6,metadataBytes:ownBytes,exactNames:names,sourceFiles:3,sourceBytes:263933,knownParentCount:2,runOnlyParentCount:2,successfulClosedCoreCalls:6,zeroSpanCalls:3,bodySpanCalls:3,bodyReadCalls:readCalls,allNewOwnPinsBodiesNamesAndThreeResourceResultsMatched:true,parentDidNotRequeryCurrentResourcesOriginalSnapshotParserOrPriorObservers:true,parentOwnMetadataCheckNotIndependentPhysicalAuthentication:true,currentThreeResourceSourceObservationAccepted:true,currentResourceIdentitiesVerified:true,currentResourceContentsVerifiedRelativeToHistoricalExpectedSha256:true,sourceObserverSpentForeverForContextDocsPostPublication:true,noPeakHeapOrAtomicSnapshotClaim:true,...Object.fromEntries(falseKeys.map(k=>[k,false]))})+'\n');
const w=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),w);fsyncSync(fd);}catch(error){errors.push(error);}try{closeSync(fd);}catch(error){errors.push(error);}if(errors.length)throw new AggregateError(errors,'Own resource caller directory sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),w);console.log(JSON.stringify({outer,acceptance,raw:child.raw,root,ownFiles:6,ownBytes,sourceFiles:3,sourceBytes:263933,bodyReadCalls:readCalls,currentThreeResourceSourceObservationAccepted:true,sourceObserverSpentForeverForContextDocsPostPublication:true,actualPackageOwnerGo:false}));
