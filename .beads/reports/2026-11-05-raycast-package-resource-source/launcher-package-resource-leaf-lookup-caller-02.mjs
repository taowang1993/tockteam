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



function check(pin,retain=true){assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=65536);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f;}
const read=p=>JSON.parse(check(p).content),fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
function runtime(){assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),cfg.nodeIdentity);assert.equal(realpathSync(process.execPath),process.execPath);assert.equal(process.arch,'arm64');assert.deepEqual({...process.env},{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'});}
function syntax(p,source){const s=read(p);assert.deepEqual(s.source,source);assert.equal(s.status,0);assert.equal(s.signal,null);assert.equal(s.error,null);assert.equal(s.stdout,'');assert.equal(s.stderr,'');assert.equal(s.syntaxOnly,true);assert.equal(s.sourceNotEvaluated,true);}
runtime();check(cfg.harness,false);syntax(cfg.syntax,cfg.code);syntax(cfg.harnessSyntax,cfg.harness);const scope=read(cfg.scope),source=check(cfg.code).content.toString('utf8');assert.equal(scope.head,cfg.head);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const {spawnSync}=await import('node:child_process'),started=new Date().toISOString(),actual=spawnSync(process.execPath,['--input-type=module'],{input:'const launchCfg='+JSON.stringify({scope:cfg.scope,code:cfg.code})+';\n'+source,cwd:work,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},encoding:'utf8',timeout:scope.limits.outerDeadlineMs,maxBuffer:16384,killSignal:'SIGTERM'}),ended=new Date().toISOString();
assert.deepEqual(folderIdentity(),bootstrapFolder);const outer=saveNew('launcher-package-resource-leaf-lookup-outer-raw-01.json',JSON.stringify({schema:'historical-resource-leaf-lookup-outer-raw/v1',started,ended,head:cfg.head,harness:cfg.harness,harnessSyntax:cfg.harnessSyntax,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,status:actual.status,signal:actual.signal,error:actual.error?{name:actual.error.name,message:actual.error.message,code:actual.error.code??null}:null,stdout:actual.stdout??'',stderr:actual.stderr??'',terminal:true,savedBeforeOutcomeAssertions:true,noAutomaticRetry:true})+'\n');console.log(JSON.stringify({outer}));assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(actual.error,undefined);assert.equal(actual.stderr,'');
const child=JSON.parse(actual.stdout.trim());assert.equal(child.success,true);assert.equal(child.actualPackageOwnerGo,false);assert.equal(child.sourceSnapshotSpentForeverForContextDocsPublicationPost,true);const root=child.root,id=child.rootIdentityAfterResultCreate;assert.equal(dirname(root),work);assert.ok(basename(root).startsWith(scope.outputs.prefix));assert.equal(realpathSync(root),root);assert.deepEqual(full(lstatSync(root,{bigint:true})),id);assert.equal(id.uid,'501');assert.equal(Number(id.mode)&0o777,0o700);
assert.equal(child.raw.name,'result.json');assert.equal(child.raw.path,join(root,'result.json'));const raw=read(child.raw);assert.equal(dirname(child.raw.path),root);assert.equal(raw.schema,'historical-resource-leaf-lookup-result/v1');assert.equal(raw.success,true);assert.equal(raw.terminalPendingCaller,true);assert.equal(raw.head,cfg.head);assert.deepEqual(raw.scope,cfg.scope);assert.deepEqual(raw.code,cfg.code);assert.equal(raw.root,root);for(const k of ['dev','ino','uid','mode'])assert.equal(raw.rootIdentityBeforeResultCreate[k],id[k]);
assert.equal(raw.rows,3117);assert.equal(raw.fileBytes,236334630);assert.equal(raw.rowSha256,scope.expected.rowSha256);assert.equal(raw.sourceSeal.complete,true);assert.equal(raw.sourceSeal.rows,3117);assert.equal(raw.sourceSeal.bytes,scope.source.bytes);assert.equal(raw.sourceSeal.sha256,scope.source.sha256);assert.equal(raw.selectedRecords,3);assert.equal(raw.selectedPins.length,3);assert.equal(raw.parserAttempted,true);assert.equal(raw.parserLoaded,true);assert.equal(raw.explicitPinnedParserToolCodeEvaluated,true);assert.equal(raw.noOtherThirdPartyOrNativeExecution,true);assert.equal(raw.historicalResourceLeafExpectationsRecovered,true);
const state=raw.state;assert.equal(state.failed,false);assert.equal(state.opened,1);assert.equal(state.closed,1);assert.equal(state.liveSourceFds,0);assert.equal(state.readCalls,state.returnedReadCalls);assert.ok(state.readCalls>=48&&state.readCalls<=128);assert.ok(state.portCalls<=4096);assert.equal(state.returnedBytes,2909524);assert.equal(state.eofReads,2);assert.equal(state.unknownReadBytesOnThrow,false);assert.deepEqual(state.closeErrors,[]);
assert.equal(raw.manifestPin.name,'metadata-inputs.json');assert.equal(raw.manifestPin.path,join(root,'metadata-inputs.json'));const manifest=read(raw.manifestPin);assert.deepEqual(manifest.scope,cfg.scope);assert.deepEqual(manifest.code,cfg.code);assert.deepEqual(manifest.source,scope.source);assert.deepEqual(manifest.admission,scope.admission);assert.deepEqual(manifest.seal,scope.seal);assert.deepEqual(manifest.modulePins,scope.modulePins);assert.deepEqual(manifest.parserToolException,scope.parserToolException);assert.deepEqual(manifest.exactPaths,scope.expected.paths);assert.equal(manifest.onlyHistoricalMetadata,true);
const pins=[raw.manifestPin,...raw.selectedPins,child.raw],names=pins.map(p=>p.name).sort();assert.equal(pins.length,5);assert.equal(new Set(names).size,5);assert.equal(child.ownFiles,5);assert.equal(raw.ownFilesBeforeResult,4);assert.deepEqual(readdirSync(root).sort(),names);const selected=new Map();let selectedBytes=0,last=-1;
for(const pin of raw.selectedPins){assert.equal(dirname(pin.path),root);assert.match(pin.name,/^resource-[0-2]\.json$/);assert.equal(pin.path,join(root,pin.name));assert.ok(pin.bytes<=16384);const f=check(pin),row=JSON.parse(f.content);assert.ok(f.content.equals(Buffer.from(JSON.stringify(row)+'\n')));assert.deepEqual(Object.keys(row),['schema','resourceIndex','snapshotRowIndex','path','canonicalPath','type','bytes','sha256','identity','currentIdentityObserved','currentContentsVerified']);assert.equal(row.schema,'historical-resource-leaf-row/v1');assert.ok(Number.isSafeInteger(row.resourceIndex)&&row.resourceIndex>=0&&row.resourceIndex<3&&!selected.has(row.resourceIndex));assert.ok(Number.isSafeInteger(row.snapshotRowIndex)&&row.snapshotRowIndex>last&&row.snapshotRowIndex<3117);last=row.snapshotRowIndex;assert.equal(pin.name,'resource-'+row.resourceIndex+'.json');assert.equal(row.path,scope.expected.paths[row.resourceIndex]);assert.equal(row.canonicalPath,join(repo,row.path));assert.equal(row.type,'file');assert.ok(Number.isSafeInteger(row.bytes)&&row.bytes>=0);assert.match(row.sha256,/^[a-f0-9]{64}$/);assert.deepEqual(Object.keys(row.identity),fields);for(const k of fields)assert.ok(typeof row.identity[k]==='string'&&row.identity[k].length<=64&&(k.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(row.identity[k]));assert.equal(row.identity.uid,'501');assert.equal(row.identity.size,String(row.bytes));assert.equal(Number(row.identity.mode)&0o170000,0o100000);assert.equal(Number(row.identity.mode)&0o022,0);assert.equal(row.currentIdentityObserved,false);assert.equal(row.currentContentsVerified,false);selected.set(row.resourceIndex,{pin,row});selectedBytes+=pin.bytes;}
assert.equal(selected.size,3);assert.equal(selectedBytes,raw.selectedSerializedBytes);assert.ok(selectedBytes<=49152);for(const pin of pins){assert.equal(dirname(pin.path),root);assert.equal(basename(pin.path),pin.name);check(pin,false);}const ownBytes=pins.reduce((n,p)=>n+p.bytes,0);assert.equal(ownBytes,child.ownBytes);assert.equal(ownBytes,raw.ownBytesBeforeResult+child.raw.bytes);assert.ok(ownBytes<=scope.limits.maxOwnBytes);
const falseKeys=['currentResourceIdentitiesVerified','currentResourceContentsVerified','sourcePayloadProvenanceAttested','physicalClosureAdmitted','destinationInventoryAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'];for(const k of falseKeys)assert.equal(raw[k],false);assert.deepEqual(full(lstatSync(root,{bigint:true})),id);assert.deepEqual(readdirSync(root).sort(),names);
runtime();for(const p of [cfg.harness,cfg.harnessSyntax,cfg.scope,cfg.code,cfg.syntax,scope.admission,scope.seal,scope.interfaceReceipt,...scope.modulePins])check(p,false);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);assert.deepEqual(folderIdentity(),bootstrapFolder);
const acceptance=saveNew('launcher-package-resource-leaf-lookup-caller-acceptance-01.json',JSON.stringify({schema:'historical-resource-leaf-lookup-caller-acceptance/v1',head:cfg.head,harness:cfg.harness,harnessSyntax:cfg.harnessSyntax,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,outer,raw:child.raw,root,rootIdentityObservedAfterChildExit:id,rawRootIdentityBeforeResultCreateIsHistorical:true,manifestPin:raw.manifestPin,selectedPins:raw.selectedPins,metadataFiles:5,metadataBytes:ownBytes,exactNames:names,sourceRows:3117,sourceLogicalFileBytes:236334630,sourceRowSha256:scope.expected.rowSha256,sourceReturnedBytes:state.returnedBytes,sourceReadCalls:state.readCalls,historicalResourceLeafExpectationsRecovered:true,allNewOwnPinsBodiesNamesAndThreeSelectedRecordsMatched:true,parentDidNotReplayOriginalSnapshotParserOrCurrentResources:true,parentOwnMetadataVerificationIsNotPhysicalAuthentication:true,sourceLookupSpentForeverForContextDocsPostPublication:true,noPeakHeapOrAtomicSnapshotClaim:true,...Object.fromEntries(falseKeys.map(k=>[k,false]))})+'\n');
const w=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),w);fsyncSync(fd);}catch(error){errors.push(error);}try{closeSync(fd);}catch(error){errors.push(error);}if(errors.length)throw new AggregateError(errors,'Own resource lookup caller sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),w);console.log(JSON.stringify({outer,acceptance,raw:child.raw,root,ownFiles:5,ownBytes,selected:scope.expected.paths.map((_,index)=>selected.get(index)),sourceReturnedBytes:state.returnedBytes,sourceReadCalls:state.readCalls,historicalResourceLeafExpectationsRecovered:true,actualPackageOwnerGo:false}));
