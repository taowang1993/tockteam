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

const seeds={"outer":{"name":"launcher-staged-refresh-execution-return-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-execution-return-01.json","bytes":4189,"sha256":"c7f433cb77fbfe59e635c8c1ec4e58be0b63ca73f1f430a74546c3d40ae3746e","identity":{"dev":"16777234","ino":"521808987","uid":"501","mode":"33152","size":"4189","mtimeNs":"1793611055355589218","ctimeNs":"1793611055355589218"}},"locator":{"name":"launcher-staged-refresh-owner-locator-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-owner-locator-01.json","bytes":2491,"sha256":"ac890185a6c53f1c1bf15ff561d952365ef1dc135995bd56aa459af2717348a7","identity":{"dev":"16777234","ino":"521808837","uid":"501","mode":"33152","size":"2491","mtimeNs":"1793610759128047704","ctimeNs":"1793610759128047704"}},"rootObservation":{"name":"launcher-staged-refresh-copy-root-observation-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-copy-root-observation-01.json","bytes":8643,"sha256":"f9d756f3a4b9f9213910693dff96c518d82f058897f6e2a3bc4214b7929c622f","identity":{"dev":"16777234","ino":"521809028","uid":"501","mode":"33152","size":"8643","mtimeNs":"1793611141187682168","ctimeNs":"1793611141187682168"}},"config":{"name":"launcher-staged-refresh-config-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-config-01.json","bytes":23026,"sha256":"b927e4ddfaaa5f06924572962cdee75fe3042b9ba693b0ef623dddd089cbc691","identity":{"dev":"16777234","ino":"521805792","uid":"501","mode":"33152","size":"23026","mtimeNs":"1793607493402226517","ctimeNs":"1793607493402226517"}},"toolHistory":{"name":"launcher-staged-refresh-tool-return-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-tool-return-01.json","bytes":2341,"sha256":"6915a6a7bacc31b2d56364de45f995ea469a81c7eafb276cb4ea3eeb223ca8ca","identity":{"dev":"16777234","ino":"521809438","uid":"501","mode":"33152","size":"2341","mtimeNs":"1793611863281708357","ctimeNs":"1793611863281708357"}}};
const expected=[["dist/client.js",".stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js",657893,"260b2b3605a606b3e10fbf4f13f5977806a3bcb0f0f27248de94b288bb0fe4ce",669587,"192b0a10fb2bbe362a1e6afedd392bc7e28b3c253732d61a85d6e74468839fde"],["dist/client.js.map",".stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map",1250607,"2fb78ad1f1eaedf12400f17e041fc3a0b39e80d56a4c51b379c7d055555cea7d",1277836,"7dd6bdf00d18fccccaa5d8fb4c875be6ab13db4fb1bd7d5ffd14df89bc0a9ce0"],["dist/plugins/skins/client.js",".stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js",1953640,"3defd363de430779968e9112e4cd9dc571a423a2155143408c08205e65bccfd5",1954522,"e654b8c278cbca2273c791ec4eac2bf58658adaa44c4691b1b00fb85764a894e"],["dist/plugins/trusted-raycast/runtime.js",".stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js",123722,"7a6aef508cca38c9b24efd3e977456d0d28db679c82a19ea02c4ec73de533538",132913,"1af2767994f983046db3e6c9fd3ff0f0c64081f7ef3f06ca9cb37adcfc65308d"]];
const head='a3a61ef0af86e85041bf33523da1bb3a87633c65',nonce='c5763f8acc37c05a04331455aeec5fa1517787c5e464af7bcb84c83435d690a2';
const rootPath=join(repo,'.cache/launcher-stage-refresh.noindex-b7c8c862-e439-41f1-97ad-9c0df8ac839a');
const bindings=new Map(),observedAt=new Date().toISOString();
const pin4=p=>({path:p.path,bytes:p.bytes,sha256:p.sha256,identity:p.identity});
function read(p,json=true){assert.ok(p&&typeof p.path==='string'&&p.bytes<=65536);const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);assert.equal(lstatSync(p.path,{bigint:true}).nlink,1n);const clean=pin4(p);if(bindings.has(p.path))assert.deepEqual(bindings.get(p.path),clean);else bindings.set(p.path,clean);return json?JSON.parse(f.content):f.content.toString('utf8')}
function samePin(a,b){assert.deepEqual(pin4(a),pin4(b))}
function sameBinding(v){assert.equal(v.head,head);assert.equal(v.nonce,nonce)}
function leaf(p,name){assert.equal(p.path,join(rootPath,name));return read(p)}
function current(path,identity,directory=false){assert.equal(realpathSync(path),path);const s=lstatSync(path,{bigint:true});assert.ok(directory?s.isDirectory():s.isFile());assert.ok(!s.isSymbolicLink());assert.equal(s.uid,501n);assert.equal(Number(s.mode)&0o022,0);if(!directory)assert.equal(s.nlink,1n);assert.deepEqual(full(s),identity)}
function absent(path){assert.throws(()=>lstatSync(path),{code:'ENOENT'})}
function retainedFile(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);assert.equal(lstatSync(p.path,{bigint:true}).nlink,1n);return pin4(p)}
const tool=read(seeds.toolHistory),outer=read(seeds.outer),locator=read(seeds.locator),rootObservation=read(seeds.rootObservation),config=read(seeds.config);
assert.equal(tool.schema,'launcher-stage-refresh-observed-tool-history/v1');assert.equal(tool.sessionRetired,true);assert.equal(tool.actualExternalToolExitZeroObserved,true);assert.equal(tool.session,86122);assert.equal(tool.history.final.exit_code,0);assert.equal(tool.history.final.session_id,undefined);
const toolReturn=JSON.parse(tool.history.final.output);assert.equal(toolReturn.event,'stage-refresh-launch-returned');samePin(toolReturn.record,seeds.outer);assert.equal(toolReturn.scriptReturnedWithoutError,true);assert.deepEqual(toolReturn.terminal,{code:0,signal:null});assert.deepEqual(toolReturn.errors,[]);
assert.equal(outer.schema,'launcher-staged-refresh-execution-return/v1');assert.equal(outer.nonce,nonce);assert.equal(outer.task,'tockteam-qwzg.10.5.12.10');assert.deepEqual(outer.terminal,{code:0,signal:null});assert.equal(outer.supervisorClosed,true);assert.equal(outer.scriptReturnedWithoutError,true);assert.deepEqual(outer.errors,[]);assert.equal(outer.interrupted,false);assert.equal(outer.errorOverflow,false);assert.equal(outer.failureTextTruncated,false);assert.equal(outer.allFailureTextsRetained,true);
const go=read(outer.go),start=read(outer.start),marker=leaf(outer.marker,'owner.json'),sup=leaf(outer.supervisorResult,'supervisor-result.json');
sameBinding(go);sameBinding(marker);sameBinding(sup);assert.equal(config.head,head);assert.equal(go.ownerPath,rootPath);assert.equal(go.singleUse,true);assert.deepEqual(go.scope,expected.map(x=>x[1]));assert.equal(go.rootAdmission.remainingLaunchFindings,0);assert.deepEqual(go.rootAdmission.sourceCodeReviewsApplied,['code-simplification','security-and-hardening','performance-optimization']);
assert.equal(start.singleUseSpent,true);assert.equal(start.nonce,nonce);assert.equal(start.ownerPath,rootPath);samePin(start.go,outer.go);samePin(start.recipe,outer.recipe);samePin(go.recipe,outer.recipe);retainedFile(outer.recipe);
const launchReview=read(go.peer),phaseReview=read(go.phaseReview);assert.equal(launchReview.confirmedFindingCount,0);assert.equal(phaseReview.assessment.confirmedFindingCount,0);
samePin(marker.config,seeds.config);samePin(sup.driver,marker.driver);retainedFile(marker.driver);retainedFile(sup.self);
assert.equal(outer.owner.path,rootPath);assert.deepEqual(outer.owner,marker.root);assert.deepEqual(sup.owner,marker.root);assert.deepEqual(locator.owner,marker.root);samePin(locator.marker,outer.marker);samePin(locator.go,outer.go);samePin(locator.recipe,outer.recipe);samePin(locator.supervisor,sup.self);assert.equal(locator.nonce,nonce);assert.deepEqual(marker.scope,go.scope);assert.equal(marker.phaseTmp,join(rootPath,'tmp.noindex'));assert.equal(realpathSync(rootPath),rootPath);const rs=lstatSync(rootPath,{bigint:true});assert.ok(rs.isDirectory());assert.deepEqual(Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,String(rs[k])])),Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,marker.root[k]])));
const driver=leaf(sup.driverResult,'driver-result.json'),outputs=leaf(sup.outputManifest,'outputs.json'),before=leaf(driver.beforeReceipt,'before.json'),copy=leaf(driver.copyReceipt,'copy-result.json'),launched=leaf(sup.launched,'launched.json');
sameBinding(driver);sameBinding(outputs);sameBinding(before);sameBinding(launched);samePin(driver.outputManifest,sup.outputManifest);samePin(outputs.config,seeds.config);samePin(before.config,seeds.config);samePin(launched.driver,sup.driver);assert.deepEqual(launched.root,sup.root);assert.deepEqual(launched.tmp,sup.tmp);assert.equal(sup.root.parent,locator.supervisorPid);
assert.equal(driver.schema,'launcher-stage-refresh-driver/v1');assert.equal(outputs.schema,'launcher-owned-stage-refresh-outputs/v1');assert.equal(driver.complete,true);assert.equal(driver.refreshReturned,true);assert.deepEqual(driver.copySummary,{status:'complete',prepared:4,replacements:4,progressRecords:11});assert.equal(copy.status,'complete');assert.equal(copy.pendingRename,null);assert.equal(copy.prepared.length,4);assert.equal(copy.replacements.length,4);assert.equal(copy.createdPaths.length,8);assert.equal(new Set(copy.createdPaths).size,8);assert.equal(copy.createdFiles.length,8);assert.equal(copy.parentDirectories.length,3);
assert.equal(before.complete,false);assert.deepEqual(before.progress,[]);assert.deepEqual(before.inputsBefore,driver.inputsBefore);assert.deepEqual(before.distBefore,driver.distBefore);assert.deepEqual(before.stageBefore,driver.stageBefore);assert.deepEqual(before.limits,driver.limits);
assert.deepEqual(driver.inputsBefore,driver.inputsAfter);assert.equal(driver.inputsAfter.coreFiles,3117);assert.equal(driver.inputsAfter.coreBytes,236334630);assert.equal(driver.inputsAfter.supplementalFiles,678);assert.equal(driver.inputsAfter.supplementalBytes,37063102);assert.equal(driver.inputsAfter.smallSources,3);assert.equal(driver.inputsAfter.namespaceDirectories,10);assert.equal(driver.inputsAfter.hashBodiesVerified,true);assert.equal(driver.inputsAfter.sourceSeal.complete,true);
assert.deepEqual(driver.distBefore,config.expectedDist);assert.deepEqual(driver.distAfter,config.expectedDist);assert.deepEqual(outputs.dist,config.expectedDist);
assert.equal(driver.stageBefore.rows,292383);assert.equal(driver.stageAfter.rows,292383);assert.equal(driver.stageBefore.appliedExpectedOverrides,0);assert.equal(driver.stageAfter.appliedExpectedOverrides,4);assert.equal(driver.stageBefore.matchedTargetRows,4);assert.equal(driver.stageAfter.matchedTargetRows,4);
for(const stage of [driver.stageBefore,driver.stageAfter]){assert.equal(stage.source.complete,true);assert.equal(stage.source.compressedSha256,config.stageArchive.sha256);assert.equal(stage.source.expandedSha256,config.expectedStageBefore.expandedSha256);assert.equal(stage.tree.entries,292383);assert.equal(stage.tree.files,232813);assert.equal(stage.tree.directories,40739);assert.equal(stage.tree.symlinks,18831);assert.equal(stage.tree.postReadVerified,true);assert.deepEqual(stage.tree.stableMetadata,{entries:292383,sha256:'62f0c2b590b15e5a44f44a798180a8237e50d096a8d820b649a8a9d120786a92',replacementFiles:4,parentDirectories:3})}
assert.equal(driver.stageBefore.tree.metadataSha256,config.expectedStageBefore.physicalMetadataSha256);assert.equal(driver.stageBefore.tree.fileBytes,2626559813);assert.equal(driver.stageAfter.tree.fileBytes,2626608809);assert.equal(driver.stageAfter.tree.fileBytes-driver.stageBefore.tree.fileBytes,48996);assert.equal(driver.stageAfter.tree.metadataSha256,'e38d99dba81374aa2a5b7e14752ba232af9bfa7eb022de16d9adc5740606f9e6');
assert.deepEqual(outputs.stageBefore,driver.stageBefore.tree);assert.deepEqual(outputs.stageAfter,driver.stageAfter.tree);assert.equal(outputs.logicalRowsSha256,driver.stageAfter.logicalRowsSha256);assert.equal(outputs.logicalRowsSha256,'e1fc50d903a27eebc86803533fa2e7033a1a65bd0f647b5ccc6927bb35e5a485');assert.deepEqual(outputs.sourceStageArchive,config.stageArchive);assert.equal(outputs.files.length,4);assert.deepEqual(outputs.files,copy.replacements);assert.deepEqual(outputs.parents,copy.parentDirectories);
const cpu=read(config.distOutputManifest);
for(let i=0;i<4;i++){
 const x=expected[i],b=before.files[i],r=copy.replacements[i],prepared=copy.prepared[i],observed=rootObservation.targets[i],src=cpu.outputs.find(v=>v.path===x[0]);
 assert.equal(b.source,x[0]);assert.equal(b.target,x[1]);assert.equal(r.source,x[0]);assert.equal(r.target,x[1]);assert.equal(b.targetPin.bytes,x[2]);assert.equal(b.targetPin.sha256,x[3]);assert.equal(b.sourcePin.bytes,x[4]);assert.equal(b.sourcePin.sha256,x[5]);assert.deepEqual(r.previous,b.targetPin);assert.equal(src.bytes,x[4]);assert.equal(src.sha256,x[5]);assert.equal(src.mode,33188);
 samePin(r.backup,prepared.backup);samePin(r.temporary,prepared.next);assert.equal(r.backup.bytes,x[2]);assert.equal(r.backup.sha256,x[3]);assert.equal(r.published.bytes,x[4]);assert.equal(r.published.sha256,x[5]);assert.equal(r.published.path,join(repo,x[1]));assert.equal(r.temporary.path,join(rootPath,'next-'+String(i).padStart(2,'0')+'.bin'));assert.equal(r.backup.path,join(rootPath,'backup-'+String(i).padStart(2,'0')+'.bin'));
 for(const k of ['dev','ino','uid','mode','size','mtimeNs'])assert.equal(r.published.identity[k],r.temporary.identity[k]);for(const k of ['dev','uid','mode'])assert.equal(r.published.identity[k],r.previous.identity[k]);
 assert.equal(r.published.identity.mode,'33188');assert.equal(r.backup.identity.mode,'33152');assert.equal(observed.target,x[1]);samePin(observed.published,r.published);samePin(observed.backup,r.backup);assert.deepEqual(observed.source,b.sourcePin);
 current(r.published.path,r.published.identity);current(r.backup.path,r.backup.identity);current(join(repo,b.source),b.sourcePin.identity);absent(r.temporary.path);
 for(const p of [r.backup,r.temporary]){const c=copy.createdFiles.find(v=>v.path===p.path);assert.ok(c);assert.equal(c.closedSuccessfully,true);samePin(c.sealedPin,p);assert.deepEqual(c.finalIdentity,p.identity);assert.equal(c.initialIdentity.size,'0');for(const k of ['dev','ino','uid','mode'])assert.equal(c.initialIdentity[k],p.identity[k]);assert.equal(c.expectedBytes,p.bytes);assert.equal(c.expectedSha256,p.sha256)}
}
assert.equal(rootObservation.schema,'launcher-stage-refresh-copy-root-observation/v1');assert.equal(rootObservation.session,86122);samePin(rootObservation.go,outer.go);samePin(rootObservation.progress,driver.progress[10].pin);assert.deepEqual(rootObservation.parents,copy.parentDirectories);for(const k of ['allEightCopiesSealedAndClosed','allFourPublishedHashesAndInodesMatched','oldBackupsHashesMatched','sourceFourPinsUnchanged'])assert.equal(rootObservation[k],true);
for(const parent of copy.parentDirectories){const old=before.directories.find(v=>v.path===parent.path);assert.ok(old);for(const k of ['dev','ino','uid','mode','size'])assert.equal(parent.identity[k],old.identity[k]);current(join(repo,parent.path),parent.identity,true)}
for(const dir of before.directories){if(!copy.parentDirectories.some(v=>v.path===dir.path))current(join(repo,dir.path),dir.identity,true)}
const phases=['prepare','prepared','beforeRename','renamed','beforeRename','renamed','beforeRename','renamed','beforeRename','renamed','complete'],progressSummary=[];
assert.equal(driver.progress.length,11);
for(let i=0;i<11;i++){const e=driver.progress[i];assert.equal(e.phase,phases[i]);const p=leaf(e.pin,'progress-'+String(i).padStart(2,'0')+'.json');sameBinding(p);assert.equal(p.schema,'launcher-stage-refresh-copy-progress/v1');assert.equal(p.phase,e.phase);assert.equal(p.receipt.prepared.length,i?4:0);assert.equal(p.receipt.replacements.length,i?Math.min(4,Math.floor((i-1)/2)):0);if(i===10)assert.deepEqual(p.receipt,copy);progressSummary.push({phase:p.phase,pin:e.pin,prepared:p.receipt.prepared.length,replacements:p.receipt.replacements.length})}
for(const k of ['complete','driverComplete','homePreserved','securityBaselineRecorded','finalCensusPassed','childClosed','processCleanupPassed','cleanupPassed','terminalInspectionPassed','runtimeStable','finalBindingInspectionPassed'])assert.equal(sup[k],true);
for(const k of ['unresolved','remaining','unknownGroup','unownedTmpMarkers','failures'])assert.deepEqual(sup[k],[]);
assert.equal(sup.securityAgent,undefined);assert.equal(sup.securityAgentReceipt,undefined);assert.equal(sup.failureOverflow,undefined);assert.equal(sup.tmpCleanup.removed,true);assert.equal(sup.tmpCleanup.onlyEmptyTemporaryRootAllowed,true);assert.deepEqual(sup.terminal,{code:0,signal:null});assert.deepEqual(sup.childTerminal,{code:0,signal:null});assert.equal(sup.tmp.path,marker.phaseTmp);absent(marker.phaseTmp);
const driverLog=read(sup.log,false),outerLog=read(outer.outerLog,false),events=driverLog.trimEnd().split('\n').map(x=>JSON.parse(x)),outerEvents=outerLog.trimEnd().split('\n').map(x=>JSON.parse(x));
assert.equal(outerEvents.length,1);assert.equal(outerEvents[0].event,'stage-refresh-supervisor-terminal');assert.equal(outerEvents[0].complete,true);assert.equal(outerEvents[0].cleanupPassed,true);assert.deepEqual(outerEvents[0].failures,[]);samePin(outerEvents[0].result,outer.supervisorResult);
assert.equal(events.length,34);assert.deepEqual(events.filter(v=>v.event==='stage-refresh-copy-progress').map(({phase,pin})=>({phase,pin})),driver.progress);
for(const label of ['before','after'])assert.deepEqual(events.filter(v=>v.event==='stage-refresh-inventory-progress'&&v.label===label).map(v=>({entries:v.entries,accepted:v.accepted})),Array.from({length:11},(_,i)=>({entries:(i+1)*25000,accepted:false})));
const terminalEvent=events.at(-1);assert.equal(terminalEvent.event,'stage-refresh-driver-terminal');assert.equal(terminalEvent.complete,true);assert.equal(terminalEvent.error,null);samePin(terminalEvent.result,sup.driverResult);
for(const [capture,bytes,cap]of [[sup.logCapture,Buffer.byteLength(driverLog),8388608],[outer.logCapture,Buffer.byteLength(outerLog),1048576]]){assert.equal(capture.maxBytes,cap);assert.equal(capture.observedBytes,bytes);assert.equal(capture.writtenBytes,bytes);assert.equal(capture.reservedBytes,bytes);assert.equal(capture.discardedBytes,0);assert.equal(capture.overflowed,false);assert.equal(capture.failed,false)}
assert.equal(sup.logCapture.stdoutObserved,Buffer.byteLength(driverLog));assert.equal(sup.logCapture.stderrObserved,0);assert.equal(outer.logObserved,Buffer.byteLength(outerLog));
for(const s of [driver.limits,sup.limits,outer.limits])for(const k of ['stockStagerResolverBuildPackageOrInstallInvoked','applicationOrGuiLaunched','productNativeAddonOrProductNativeHelperExecuted','thirdPartyRaycastExtensionCommandExecuted'])assert.equal(s[k],false);
assert.equal(driver.limits.fullGoalComplete,false);assert.equal(sup.limits.fullGoalComplete,false);assert.equal(outer.limits.wholeGoalComplete,false);
for(const p of Object.values(config.code))retainedFile(p);for(const p of config.smallSourcePins)retainedFile(p);
const node=checkedFile(config.node.path,config.node.bytes,false);assert.equal(node.bytes,config.node.bytes);assert.equal(node.sha256,config.node.sha256);assert.deepEqual(node.identity,config.node.identity);assert.equal(lstatSync(config.node.path,{bigint:true}).nlink,1n);
const archive=checkedFile(config.stageArchive.path,config.stageArchive.bytes,false);assert.equal(archive.sha256,config.stageArchive.sha256);assert.deepEqual(archive.identity,config.stageArchive.identity);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['branch','--show-current']).toString().trim(),'main');assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');
const report={schema:'launcher-staged-refresh-root-admission/v1',task:go.task,admittedAt:new Date().toISOString(),observedAt,head,productSource:'0745183c1715c27001ffdd3be860ca96c6557bb6',nonce,owner:outer.owner,actualExternalToolExitZeroObserved:true,toolHistory:seeds.toolHistory,sessionRetired:true,finiteStageRefreshAdmitted:true,independentRootObservation:seeds.rootObservation,pins:[...bindings.values()],progress:progressSummary,checks:{goSpentAndExclusiveStartBound:true,allReceiptShaBytesAndFull7Matched:true,copyBackupsAndPublishedInodeProvenanceBound:true,currentFourPublishedBackupAndSourceFull7Stable:true,currentThreeParentFull7AndOtherKnownAncestorsStable:true,fullStageBeforeAndAfterProducerChecksBound:true,allOriginalStageRowsReadAndClosedByProducer:true,onlyFourContentOverrides:true,stableMetadataMaskedOnlyForFourTargetsAndThreeParents:true,coreSupplementalSmallAndDistProducerBeforeAfterUnchanged:true,currentNodeAndSmallSourcesHashStable:true,currentConfigCodeAndGitClean:true,allObservedActorsReportedClosedNoRemaining:true,noNewSecurityAgentObservedBySupervisor:true,noSavedPIDQueries:true,logsFullyDrainedWithinSharedCaps:true,ownedEmptyTmpRemovedAndStillAbsent:true,noProductWriteByAdmission:true},stage:{before:driver.stageBefore.tree,after:driver.stageAfter.tree,logicalRowsSha256:outputs.logicalRowsSha256,sourceArchive:config.stageArchive,overrides:outputs.files.map(r=>({source:r.source,target:r.target,oldBytes:r.previous.bytes,oldSha256:r.previous.sha256,newBytes:r.published.bytes,newSha256:r.published.sha256,published:r.published,backup:r.backup})),outputAuthority:sup.outputManifest},cleanup:{observed:sup.observed,supervisorClosed:outer.supervisorClosed,driverClosed:sup.childClosed,finalCensusPassed:sup.finalCensusPassed,remaining:sup.remaining,unknownGroup:sup.unknownGroup,unresolved:sup.unresolved,tmp:sup.tmp,tmpCleanup:sup.tmpCleanup,terminalInspectionPassed:sup.terminalInspectionPassed,finalBindingInspectionPassed:sup.finalBindingInspectionPassed,failures:sup.failures,securityBaselineRecorded:sup.securityBaselineRecorded,securityAgentObservationAbsent:true,noNewOSProcessProbeByAdmission:true},logSummary:{driverBytes:sup.log.bytes,outerBytes:outer.outerLog.bytes,driverCapture:sup.logCapture,outerCapture:outer.logCapture},limits:{fullStageRehashedByRootAdmission:false,independentTargetAndBackupPayloadHashObservationAlreadyPinned:true,currentMetadataPostpassOnlyForThoseKnownPayloads:true,hostileSameUidOrAtomicCasSafetyClaimed:false,appGuiNativeExtensionOrInstalledAcceptance:false,sourceRequirementAuditComplete:false,wholeGoalComplete:false,finalIndependentReviewAndPublicationPending:true}};
assert.ok(Buffer.byteLength(JSON.stringify(report,null,2)+'\n')<=65536);const pin=saveNew('launcher-staged-refresh-root-admission-01.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({pin,finiteStageRefreshAdmitted:true,stagePhysicalAfter:outputs.stageAfter.metadataSha256,stageEntries:outputs.stageAfter.entries,expectedDelta:48996,wholeGoalComplete:false}));
