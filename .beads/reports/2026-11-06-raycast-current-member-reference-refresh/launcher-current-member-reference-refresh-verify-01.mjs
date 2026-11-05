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



const head='788efa2f12dee44e4fa8f43b9183c47d3fa8104b',specs=[{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-member-source-anchor-candidates-01.json","bytes":32624,"sha256":"ab5662e4e6ba893090d1612c68e4b1a5f0d562062e6c3df284755d671c8657eb","identity":{"dev":"16777234","ino":"522870424","uid":"501","mode":"33152","size":"32624","mtimeNs":"1793902975092566802","ctimeNs":"1793902975092566802"}},{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-member-test-anchor-candidates-01.json","bytes":30447,"sha256":"8b521dd95f467b48b7e6d4d54c6e9cebc0d1439807f0cba1ab168140684cc9d4","identity":{"dev":"16777234","ino":"522870435","uid":"501","mode":"33152","size":"30447","mtimeNs":"1793903013160062610","ctimeNs":"1793903013160062610"}}],batchPins=[{"name":"launcher-current-member-source-refresh-input-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-member-source-refresh-input-01.json","bytes":45194,"sha256":"56cb4e4d7da964f1930598c0815f27725f02f73bb84dfdb8940abd9f00739980","identity":{"dev":"16777234","ino":"522870302","uid":"501","mode":"33152","size":"45194","mtimeNs":"1793902665021648839","ctimeNs":"1793902665021648839"}},{"name":"launcher-current-member-test-refresh-input-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-member-test-refresh-input-01.json","bytes":38915,"sha256":"0a58af827d04c56afc0fe79449d2697380a4c91aed51a4203246a6b9708b4685","identity":{"dev":"16777234","ino":"522870303","uid":"501","mode":"33152","size":"38915","mtimeNs":"1793902665026868434","ctimeNs":"1793902665026868434"}}],impactPin={"name":"launcher-current-member-reference-changes-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-member-reference-changes-01.json","bytes":36978,"sha256":"9fbcfd6b78d4004eb2cd26e584d084dc34d96c280ff8dd51104c18d61ef79a12","identity":{"dev":"16777234","ino":"522870270","uid":"501","mode":"33152","size":"36978","mtimeNs":"1793902551144126562","ctimeNs":"1793902551144126562"}};
function sealed(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);if(p.identity)assert.deepEqual(f.identity,p.identity);return JSON.parse(f.content)}
const [sc,tc]=specs.map(sealed),[sb,tb]=batchPins.map(sealed),impact=sealed(impactPin);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0);
assert.equal(sc.anchors.length,85);assert.equal(tc.rows.length,42);
const sourceInput=new Map(sb.rows.map(r=>[r.id,r])),testInput=new Map(tb.rows.map(r=>[r.id,r]));
const files=new Map();for(const f of sc.files)files.set(f.path,{path:f.path,bytes:f.bytes,sha256:f.sha256,gitEntry:{mode:f.mode,blob:f.blob},oldIdentity:null});for(const f of tc.files)files.set(f.path,{path:f.path,bytes:f.bytes,sha256:f.sha256,gitEntry:f.gitEntry,oldIdentity:f.identity});
const extra=[{"path":"src/user-raycast-build-tools.ts","bytes":7161,"sha256":"c2f9cd26e1a0fa9d3e50380869743e192f124a4b307c56e9daefa9e0f5d5fa25","gitEntry":{"mode":"100644","blob":"8ee20912df979bbf9e11f8904709b660e1e24e5e"},"oldIdentity":null},{"path":"tests/fixtures/user-raycast-media-queries.ts","bytes":1481,"sha256":"c4a5814c2a5ecbe03f5eabddea95845c08e9e3534d295bec884056eda4c9d21b","gitEntry":{"mode":"100644","blob":"8b03e21b41fe09506a009884d3a34c8cf386f42f"},"oldIdentity":null}];
for(const f of extra)files.set(f.path,f);
const currentFiles=[];for(const f of files.values()){
 const path=join(repo,f.path);if(f.oldIdentity)assert.deepEqual(full(lstatSync(path,{bigint:true})),f.oldIdentity);
 const pin=checkedFile(path,4194304,false);assert.equal(pin.bytes,f.bytes);assert.equal(pin.sha256,f.sha256);
 const entry=git(['ls-tree','-z',head,'--',f.path]).toString();assert.equal(entry,f.gitEntry.mode+' blob '+f.gitEntry.blob+'\t'+f.path+'\0');
 currentFiles.push({path:f.path,bytes:pin.bytes,sha256:pin.sha256,identity:pin.identity,gitEntry:f.gitEntry});}
assert.equal(currentFiles.length,35);
const fileMap=new Map(currentFiles.map(f=>[f.path,f])),grepCache=new Map();let grepChecks=0;
function matches(path,text){assert.ok(!text.includes('\n')&&text.length>0);const key=path+'\0'+text;if(grepCache.has(key))return grepCache.get(key);const raw=git(['grep','-n','-F','-e',text,head,'--',path]).toString(),prefix=head+':'+path+':';const rows=raw.trimEnd().split('\n').map(r=>{assert.ok(r.startsWith(prefix));const rest=r.slice(prefix.length),at=rest.indexOf(':');assert.ok(at>0);const line=Number(rest.slice(0,at));assert.ok(Number.isSafeInteger(line)&&line>0);return{line,code:rest.slice(at+1)}});for(const r of rows)assert.ok(r.code.includes(text));grepCache.set(key,rows);grepChecks++;return rows}
function exactAt(path,text,line){const rows=matches(path,text);const found=rows.filter(r=>r.line===line);assert.equal(found.length,1,path+':'+line+' exact anchor');return found[0]}
const manual={
 e290:{path:'src/main.ts',line:997,query:'reveal: path => { revealDesktopPath(path) },',reason:'The existing reveal callback now calls the guarded Desktop wrapper; the wrapper still delegates to shell.showItemInFolder.'},
 e346:{path:'src/user-raycast-desktop-menus.ts',line:41,query:'restore: async (isCurrent:',reason:'Restoration now has asynchronous cancellation/currentness and authenticated batch publication; performance acceptance remains open.'},
 e359:{path:'src/main.ts',line:2695,query:"close: async reason => { if (reason === 'preferences')",reason:'The same refresh stop, manager close and menu destruction sequence now includes shortcut availability bookkeeping.'},
 e390:{path:'src/main.ts',line:37,query:"import { UserRaycastManager, type UserRaycastCommandLaunchOrigin, type UserRaycastOwner }",reason:'The import list adds a type; the manager import remains the source entry anchor.'},
 e449:{path:'src/user-raycast-source-build.ts',line:14,query:'export async function buildUserRaycastSource(options:',reason:'The signature now accepts the optional owned build-tool coordinator.'},
 e466:{path:'src/user-raycast-source-build.ts',line:49,query:"await tools.run({ stage: 'install', file: npmPath",reason:'The npm ci invocation is delegated to the owned tool coordinator with the same disabled lifecycle scripts, flags, signal and timeout.'},
 e469:{path:'src/user-raycast-build-tools.ts',line:83,query:'await Promise.race([result, aborted])',reason:'Cancellation/tool supervision moved into the owned tool coordinator. Its finally awaits child cleanup; the source builder delegates to it.'},
 e470:{path:'scripts/trusted-raycast-process.mjs',line:153,query:'export function stopOwnedChild(child, graceMs = 500, group = false)',reason:'The export returns the retained asynchronous stopping promise; the ownership protocol now avoids signalling retired groups.'}
};
const sourceRows=sc.anchors.map(c=>{const old=sourceInput.get(c.id);assert.ok(old);assert.equal(c.path,old.path);let path=c.path,line=c.currentLine,excerpt=c.sourceExcerpt,method=c.method,review;
 if(c.unresolved){const m=manual[c.id];assert.ok(m,c.id);path=m.path;line=m.line;excerpt=exactAt(path,m.query,line).code.trim();method='Root reviewed refactor and verified exact current Git line';review=m.reason}
 else{assert.equal(matches(path,excerpt).length,1);exactAt(path,excerpt,line)}
 const row={id:c.id,path,line,sha256:fileMap.get(path).sha256,sourceExcerpt:excerpt,excerptMayBeTruncated:!manual[c.id],freshness:'current-reference-refreshed',previousPath:old.path,previousLine:old.line,method,...(review?{refactorReview:review}:{})};
 if(c.id==='e290')row.supportingAnchors=[exactAt('src/main.ts','return shell.showItemInFolder(...args)',1554)];
 if(c.id==='e469')row.supportingAnchors=[exactAt(path,'await stop(entry.child)',32),exactAt(path,'if (entry) await cleanup(entry)',90)];
 if(c.id==='e470')row.supportingAnchors=[exactAt(path,'return stopping',201)];
 if(c.id==='e359')assert.ok(excerpt.includes('await userRaycastRefresh?.stop(); await userRaycast?.close(); destroyUserRaycastMenu()'));
 if(c.id==='e466')assert.ok(excerpt.includes("'--ignore-scripts'")&&excerpt.includes('timeout: 180_000, signal'));
 return row});
const testRows=tc.rows.map(c=>{const old=testInput.get(c.id);assert.ok(old);assert.equal(c.path,old.path);assert.equal(c.testName,old.testName);assert.ok(c.proposedLine);assert.equal(matches(c.path,old.testName).length,1);exactAt(c.path,old.testName,c.proposedLine);const assertions=(old.assertions??[]).map((a,i)=>{assert.equal(c.assertionMatches[i].inputLine,a.line);let line=c.assertionMatches[i].proposedLine,code=a.code,review;
 if(c.id==='e2'&&a.line===41){line=42;code=a.code.replace("f.document.querySelector('img')","f.media.querySelector('img')");assert.notEqual(code,a.code);review='The reviewed media fixture exempts only the pre-existing inert settings preview and retains global media guards.'}
 if(c.id==='e307'||c.id==='e311'){line=a.line+56;review='The reviewed Git diff adds 56 lines before this otherwise unchanged test body, resolving repeated assertion occurrences by original position.'}
 assert.ok(Number.isSafeInteger(line)&&line>=c.proposedLine);exactAt(c.path,code,line);return{line,code,...(review?{referenceReview:review}:{})}});
 return{id:c.id,path:c.path,line:c.proposedLine,sha256:fileMap.get(c.path).sha256,testName:old.testName,...(assertions.length?{assertions}:{}),freshness:'current-reference-refreshed',previousLine:old.line,includedInCurrentRootSelection:false,testExecution:'not-reexecuted-in-this-reference-audit'}});
assert.equal(new Set(sourceRows.map(r=>r.id)).size,85);assert.equal(new Set(testRows.map(r=>r.id)).size,42);
for(const f of currentFiles){assert.deepEqual(full(lstatSync(join(repo,f.path),{bigint:true})),f.identity)}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0);
const sourcePart=saveNew('launcher-current-member-source-reference-overlay-01.json',JSON.stringify({schema:'current-member-source-reference-overlay/v1',current:head,base:impact.source,files:currentFiles.filter(f=>sourceRows.some(r=>r.path===f.path)),rows:sourceRows,unresolved:[],testExecutionPerformed:false,wholeGoalComplete:false},null,2)+'\n');
const testPart=saveNew('launcher-current-member-test-reference-overlay-01.json',JSON.stringify({schema:'current-member-test-reference-overlay/v1',current:head,base:impact.source,files:currentFiles.filter(f=>testRows.some(r=>r.path===f.path)),supportingFixture:currentFiles.find(f=>f.path==='tests/fixtures/user-raycast-media-queries.ts'),rows:testRows,unresolved:[],testExecutionPerformed:false,wholeGoalComplete:false},null,2)+'\n');
const result={schema:'current-member-reference-refresh/v1',baseline:impact.baseline,current:head,base:impact.source,impact:impactPin,candidates:specs,sourceOverlay:sourcePart,testOverlay:testPart,summary:{groups:37,clauses:131,referenceLinks:610,uniqueEvidence:497,inheritedByteIdenticalEvidence:370,refreshedSourceEvidence:85,refreshedTestEvidence:42,changedInputFiles:33,currentPrimaryReferenceFiles:215,supportingFixtureFiles:1,independentlyWholeHashedCurrentFiles:35,exactGitAnchorQueries:grepChecks,manuallyReviewedSourceRefactors:8,manuallyReviewedTestAmbiguities:3,unresolvedReferences:0},currentReferenceIndexComplete:true,currentFullMemberAuditComplete:false,requirementAuditComplete:false,testExecutionPerformed:false,appLaunched:false,installed:false,wholeGoalComplete:false,limits:['This refresh validates source/test reference locations and file identities, not all implementation semantics or runtime behavior.','Inherited historical root-selection metadata remains at its original captured date; changed test records do not claim current execution.','Packaged GUI/native/installed/fidelity/provider/human and735.324ms acceptance remain open.']};
const pin=saveNew('launcher-current-member-reference-refresh-result-01.json',JSON.stringify(result,null,2)+'\n');process.stdout.write(JSON.stringify({pin,summary:result.summary,sourceOverlay:sourcePart,testOverlay:testPart}));
