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



const p={"source":{"name":"launcher-package-current-first-party-observer-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-first-party-observer-01.mjs","bytes":28961,"sha256":"55fadefb4685b8b1a8c6183edbbf12ab57f5dc7014379019e392e72ad8aec6be","identity":{"dev":"16777234","ino":"522012618","uid":"501","mode":"33152","size":"28961","mtimeNs":"1793789272296900524","ctimeNs":"1793789272296900524"}},"syntax":{"name":"launcher-package-current-first-party-observer-syntax-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-first-party-observer-syntax-01.json","bytes":356,"sha256":"1065f0c98a555c807190bebffe96921d9f9ae775cfcad4d6d171ac1e68472243","identity":{"dev":"16777234","ino":"522012619","uid":"501","mode":"33152","size":"356","mtimeNs":"1793789272323055841","ctimeNs":"1793789272323055841"}},"scope":{"name":"launcher-package-current-first-party-readonly-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-first-party-readonly-scope-01.json","bytes":14301,"sha256":"13ad75a1061a3859aea7d3508259a480a60a8a4876b5b97324551f7236360d0a","identity":{"dev":"16777234","ino":"522012111","uid":"501","mode":"33152","size":"14301","mtimeNs":"1793788404002942117","ctimeNs":"1793788404002942117"}},"inputs":{"policy":{"name":"launcher-package-source-policy-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-source-policy-candidate-01.json","bytes":7642,"sha256":"68a22e1a6a1df7eb0cf9d32dc458d9edc0e8860a75260d6952806e6d076faf6f","identity":{"dev":"16777234","ino":"522009966","uid":"501","mode":"33152","size":"7642","mtimeNs":"1793785040157972467","ctimeNs":"1793785040157972467"}},"cpuRows":{"name":"launcher-package-source-policy-cpu-rows-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-source-policy-cpu-rows-01.json","bytes":44463,"sha256":"d701cfa03681666086cf7bad9ed6a8c86fb3636d278001ee173bcc015d76c0c7","identity":{"dev":"16777234","ino":"522009963","uid":"501","mode":"33152","size":"44463","mtimeNs":"1793785040146027621","ctimeNs":"1793785040146027621"}},"outsideRequirements":{"name":"launcher-package-source-policy-outside-cpu-requirements-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-source-policy-outside-cpu-requirements-01.json","bytes":5731,"sha256":"046c96d2aca8e376d07ca5dadf2cdebce5574b5c43cfaa49c76549b8ba60aacc","identity":{"dev":"16777234","ino":"522009964","uid":"501","mode":"33152","size":"5731","mtimeNs":"1793785040150236143","ctimeNs":"1793785040150236143"}},"generatedManifest":{"name":"launcher-package-source-policy-manifest-value-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-source-policy-manifest-value-01.json","bytes":1848,"sha256":"76f048299c9fa32791f55bc54a75b8947c76f12e2da67d3677c045482f1cfa02","identity":{"dev":"16777234","ino":"522009962","uid":"501","mode":"33152","size":"1848","mtimeNs":"1793785040138701345","ctimeNs":"1793785040138701345"}},"historicalAuthority":{"name":"launcher-package-private-app-manifest-payload-authority-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-manifest-payload-authority-candidate-01.json","bytes":17121,"sha256":"aa6069554d1382b43694a9b5b9d33074f8e0804e5bdaad3110566be316a7b5ab","identity":{"dev":"16777234","ino":"521969818","uid":"501","mode":"33152","size":"17121","mtimeNs":"1793748271738551793","ctimeNs":"1793748271738551793"}},"historicalShapes":{"name":"launcher-package-private-app-manifest-path-shapes-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-manifest-path-shapes-01.json","bytes":8798,"sha256":"35c41629e8988c86deb1b693965c31fb099d5b508e2263aaed4185d4d827e6ac","identity":{"dev":"16777234","ino":"521968171","uid":"501","mode":"33152","size":"8798","mtimeNs":"1793747902545892253","ctimeNs":"1793747902545892253"}},"reader":{"name":"launcher-package-pinned-span-reader-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-pinned-span-reader-01.mjs","bytes":7788,"sha256":"0e9c4bdb1f688a238d7cb5b77e41341d28974e388b84cc027bb37a358f3fa23a","identity":{"dev":"16777234","ino":"521978307","uid":"501","mode":"33152","size":"7788","mtimeNs":"1793759031939584004","ctimeNs":"1793759031939584004"}}},"rawName":"launcher-package-current-first-party-outer-raw-01.json"};
function checkOwn(pin,retain=false){assert.equal(dirname(pin.path),work);assert.equal(basename(pin.path),pin.name);assert.ok(pin.bytes>0&&pin.bytes<=65536);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const protectedInputs=[p.source,p.syntax,p.scope,...Object.values(p.inputs)];for(const pin of protectedInputs)checkOwn(pin);
const runtimeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),runtimeIdentity);
const expectedEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
assert.deepEqual(Object.keys(process.env).sort(),Object.keys(expectedEnv).sort());for(const[k,v]of Object.entries(expectedEnv))assert.equal(process.env[k],v);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),'f67d357cfd066aed0c516a3c35aba4e25a9edcde');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
assert.throws(()=>lstatSync(join(work,p.rawName)),{code:'ENOENT'});const source=checkOwn(p.source,true);
const {spawnSync}=await import('node:child_process'),args=['--input-type=module'];
const result=spawnSync(process.execPath,args,{cwd:work,env:process.env,input:source.content,maxBuffer:32768,timeout:60000});
const stdout=(result.stdout??Buffer.alloc(0)).toString('utf8'),stderr=(result.stderr??Buffer.alloc(0)).toString('utf8');
const raw=saveNew(p.rawName,JSON.stringify({schema:'current-first-party-outer-raw/v1',source:p.source,scope:p.scope,inputs:p.inputs,args,status:result.status,signal:result.signal,error:result.error?{name:result.error.name,message:String(result.error.message).slice(0,2048),code:result.error.code??null}:null,stdout,stderr,actualChildPid:result.pid??null,actualChildTerminalAndRetired:true,node:{path:process.execPath,version:process.version,identity:runtimeIdentity,freshBinaryBodyHashClaim:false},rawSavedBeforeAcceptanceAssertions:true,outerDeadlineMs:60000,notKernelLevelDeadline:true,metadataCaptureLimit:32768,normalRetainedFileCap:65536,noPackageSourcePostqueriesByParentOnChildFailure:true,actualPackageOwnerGo:false,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({raw}));assert.equal(result.error,undefined);assert.equal(result.status,0);assert.equal(result.signal,null);assert.equal(stderr,'');
const lines=stdout.trim().split('\n').map(line=>JSON.parse(line)),actual=lines.at(-1);assert.equal(actual.phase,'complete');assert.equal(actual.errors,0);assert.equal(actual.bodyFiles,213);assert.equal(actual.successfulSpanBytes,actual.declaredBodyBytes);assert.ok(actual.successfulSpanBytes<=66815788);assert.equal(actual.actualPackageOwnerGo,false);assert.equal(actual.wholeGoalComplete,false);
const root=actual.root;assert.equal(dirname(root),work);assert.ok(basename(root).startsWith('launcher-package-first-party-observation-'));assert.equal(realpathSync(root),root);const stat=lstatSync(root,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===501n&&stat.mode%512n===448n);const identity=full(stat),rootStable=directoryPin(root);
function checkObserved(pin,retain=false){assert.equal(dirname(pin.path),root);assert.equal(basename(pin.path),pin.name);assert.ok(pin.bytes>0&&pin.bytes<=65536);const file=checkedFile(pin.path,65536,retain);assert.equal(file.bytes,pin.bytes);assert.equal(file.sha256,pin.sha256);assert.deepEqual(file.identity,pin.identity);assert.deepEqual(directoryPin(root),rootStable);assert.deepEqual(full(lstatSync(root,{bigint:true})),identity);return file}
const observed=JSON.parse(checkObserved(actual.raw,true).content);assert.equal(observed.phase,'complete');assert.deepEqual(observed.errors,[]);assert.deepEqual(observed.scope,p.scope);assert.equal(observed.counts.metadataProbes,214);assert.equal(observed.counts.distRowsSeen,225);assert.equal(observed.counts.distDirectoryIdentities,18);assert.equal(observed.counts.distDirectoryEofs,18);assert.equal(observed.counts.knownTenMatched,10);assert.equal(observed.counts.bodyFiles,213);assert.equal(observed.counts.openDirectoryIterators,0);assert.equal(observed.allDirectoryIteratorsClosed,true);assert.equal(observed.anyFailedSpanPartialBytesUnknown,false);
const files=[...observed.metadataShards,...observed.contentShards,observed.directories,actual.raw];assert.ok(files.length<=32);assert.equal(new Set(files.map(pin=>pin.name)).size,files.length);for(const pin of files)checkObserved(pin);assert.deepEqual(readdirSync(root).sort(),files.map(pin=>pin.name).sort());assert.ok(files.reduce((n,pin)=>n+pin.bytes,0)<=1048576);
const cpu=JSON.parse(checkOwn(p.inputs.cpuRows,true).content),authority=JSON.parse(checkOwn(p.inputs.historicalAuthority,true).content);
const cpuSeen=new Set(),metaByKey=new Map(),contentSeen=new Set();let bodyBytes=0,spanRequests=0,readCalls=0,rootGitFiles=0;
for(const pin of observed.metadataShards){assert.ok(pin.bytes<=32768);const shard=JSON.parse(checkObserved(pin,true).content);assert.equal(shard.phase,'metadata');for(const row of shard.rows){assert.equal(row.metadataProbeClosed,true);assert.equal(row.metadataProbeReadCalls,0);const key=row.sourcePin.path;assert.ok(!metaByKey.has(key));metaByKey.set(key,row);if(row.expected.role==='historical-cpu-output'){const expected=cpu.rows[row.expected.sourceIndex];assert.equal(expected.path,row.expected.relativePath);for(const key of['bytes','mode'])assert.equal(expected[key],row.expected[key]);assert.equal(expected.sha256,row.expected.expectedSha256);cpuSeen.add(expected.path)}if(row.expected.role==='historical-outside-cpu'){const expected=authority.expected.find(x=>x.path===row.expected.relativePath);assert.ok(expected);assert.equal(expected.sha256,row.expected.expectedSha256);assert.deepEqual(expected.observedShapeIdentity,row.sourcePin.identity)}}}
assert.equal(metaByKey.size,214);assert.equal(cpuSeen.size,207);
for(const pin of observed.contentShards){assert.ok(pin.bytes<=32768);const shard=JSON.parse(checkObserved(pin,true).content);assert.equal(shard.phase,'content');for(const row of shard.rows){const key=row.sourcePin.path;assert.ok(!contentSeen.has(key));contentSeen.add(key);const meta=metaByKey.get(key);assert.ok(meta&&meta.bodyToRead);assert.deepEqual(meta.sourcePin,row.sourcePin);assert.deepEqual(meta.expected,row.expected);assert.equal(row.readBytes,row.expected.bytes);assert.equal(row.allSuccessfulSpanDescriptorsClosed,true);assert.equal(row.allSpanSourceIdentitiesMatched,true);assert.equal(row.noPayloadBuffersRetained,true);assert.equal(row.atomicSnapshotAttested,false);assert.equal(row.sourceProvenanceVerified,false);if(row.expected.expectedSha256){assert.equal(row.sha256,row.expected.expectedSha256);assert.equal(row.historicalSha256Matched,true)}if(row.expected.expectedGitBlob){assert.equal(row.gitBlob,row.expected.expectedGitBlob);assert.equal(row.gitBlobMatched,true);assert.equal(row.sha256DerivedFromGitMatchedBytes,true);assert.equal(Object.hasOwn(row.sourcePin,'sha256'),false);rootGitFiles++}assert.equal(row.sourceSpanRequests,Math.max(1,Math.ceil(row.expected.bytes/65536)));bodyBytes+=row.readBytes;spanRequests+=row.sourceSpanRequests;readCalls+=row.sourceReadCalls}}
assert.equal(contentSeen.size,213);assert.equal(rootGitFiles,2);assert.equal(bodyBytes,observed.successfulSpanBytes);assert.equal(spanRequests,observed.counts.sourceSpanRequests);assert.equal(readCalls,observed.counts.sourceReadCalls);
for(const row of metaByKey.values())assert.equal(contentSeen.has(row.sourcePin.path),row.bodyToRead);
const dirs=JSON.parse(checkObserved(observed.directories,true).content);assert.equal(dirs.exactNamesAndEof,true);assert.equal(dirs.observedDistDirectories.length,18);assert.equal(dirs.knownTenWitnessesMatched,10);assert.equal(dirs.gitRootRows.length,2);
for(const flag of['atomicSnapshotAttested','sourcePayloadProvenanceAttested','wholeInventoryAdmitted','finalSelectionAdmitted','actualDependencyResolution','sourceProjectionAdmitted','physicalClosureAdmitted','destinationInventoryAdmitted','copyEligible','completeInspectorAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(observed[flag],false);
for(const pin of protectedInputs)checkOwn(pin);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),runtimeIdentity);assert.deepEqual(full(lstatSync(root,{bigint:true})),identity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),'f67d357cfd066aed0c516a3c35aba4e25a9edcde');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const acceptance=saveNew('launcher-package-current-first-party-caller-acceptance-01.json',JSON.stringify({schema:'current-first-party-caller-acceptance/v1',head:'f67d357cfd066aed0c516a3c35aba4e25a9edcde',outerRaw:raw,childRaw:actual.raw,root,rootIdentityObservedAfterChildExit:identity,childRawRootIdentityIsHistoricalBeforeItsOwnRawCreate:true,files,allOwnMetadataNamesBodiesAndPinsMatched:true,all214MetadataAnd213ContentRowsIndependentlyCompared:true,selectedFirstPartyIdentityAndContentObservationAccepted:true,sourceBodyBytes:bodyBytes,sourceSpanRequests:spanRequests,sourceReadCalls:readCalls,normalRetainedFileCap:65536,rootSourcePostqueriesByParent:false,producerSpentForever:true,wholeInventoryAdmitted:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({acceptance,outerRaw:raw,childRaw:actual.raw,root,metadataFiles:files.length,bodyFiles:213,sourceBodyBytes:bodyBytes,sourceSpanRequests:spanRequests,selectedFirstPartyObservationAccepted:true,actualPackageOwnerGo:false,wholeGoalComplete:false}));
