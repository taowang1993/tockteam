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


const census={"name":"launcher-package-production-snapshot-directory-census-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-snapshot-directory-census-01.json","bytes":34290,"sha256":"44f27ba912115de08de93b54ecd7417aec96bc141f6c42fc3ebdb6c76c736264","identity":{"dev":"16777234","ino":"521899907","uid":"501","mode":"33152","size":"34290","mtimeNs":"1793683953411342709","ctimeNs":"1793683953411342709"}},forest={"name":"launcher-package-production-declared-graph-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-declared-graph-candidate-01.json","bytes":388843,"sha256":"415f8659c558b109075b4fe161930b26071e4ec9f6ec469bf2d923faaa0e0f82","identity":{"dev":"16777234","ino":"521899625","uid":"501","mode":"33152","size":"388843","mtimeNs":"1793683680779575217","ctimeNs":"1793683680779575217"}},lock={"name":"launcher-package-lock-metadata-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-lock-metadata-candidate-01.json","bytes":645049,"sha256":"bd12fe4f9f42ea5a8bdbaa1db6e0385bfc05951c3c54cdf9bc9ed7b63572e675","identity":{"dev":"16777234","ino":"521891472","uid":"501","mode":"33152","size":"645049","mtimeNs":"1793679916977163735","ctimeNs":"1793679916977163735"}},selection={"name":"launcher-package-production-root-selection-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-root-selection-01.json","bytes":18251,"sha256":"25de893309b8d4e4ef15e9e9c92f958e46f6f6f7309c215cf450fb2e8aa77f7f","identity":{"dev":"16777234","ino":"521898431","uid":"501","mode":"33152","size":"18251","mtimeNs":"1793682444095638379","ctimeNs":"1793682444095638379"}},readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}];
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f;}
for(const p of [...readerPins,...parserPins])check(p);assert.ok(forest.bytes<=4194304&&lock.bytes<=4194304);
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href),Parser=loadPinnedJsonParser(),nodes=[],edges=[],lockRows=[];
function normalize(value){const serialized=JSON.stringify(value);assert.ok(Buffer.byteLength(serialized)<=65536);return JSON.parse(serialized);}
const ns=await readPinnedJsonArray({source:forest,Parser,arrayKey:'nodes',expectedCount:83,onRow(v){nodes.push(normalize(v));}});
const es=await readPinnedJsonArray({source:forest,Parser,arrayKey:'edges',expectedCount:155,onRow(v){edges.push(normalize(v));}});
const ls=await readPinnedJsonArray({source:lock,Parser,arrayKey:'records',expectedCount:2467,onRow(v){lockRows.push(normalize(v));}});

const {isDeepStrictEqual}=await import('node:util');
const comparisonPin={"name":"launcher-package-production-lock-reference-comparison-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-lock-reference-comparison-02.json","bytes":40968,"sha256":"a5764beb9f26a86f06b77e25f6bd20bec06589295f18fe089deca73cecee03d7","identity":{"dev":"16777234","ino":"521900529","uid":"501","mode":"33152","size":"40968","mtimeNs":"1793684604672383383","ctimeNs":"1793684604672383383"}},recoveryPin={"name":"launcher-package-production-lock-reference-comparison-recovery-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-lock-reference-comparison-recovery-01.json","bytes":2059,"sha256":"4dced3a3ea315b1e374b5425c209bdbc53a2bc0215b6b2394ee9bd001dd516ac","identity":{"dev":"16777234","ino":"521900530","uid":"501","mode":"33152","size":"2059","mtimeNs":"1793684604677393388","ctimeNs":"1793684604677393388"}};
const comparison=JSON.parse(check(comparisonPin).content), recovery=JSON.parse(check(recoveryPin).content), index=JSON.parse(check(census).content), roots=JSON.parse(check(selection).content);
assert.equal(comparison.v,2);assert.deepEqual(comparison.identityFields,['dev','ino','uid','mode','size','mtimeNs','ctimeNs']);
for(const row of comparison.sourcePins){assert.equal(row.length,5);const [name,path,bytes,sha256,values]=row;assert.equal(name,basename(path));assert.equal(values.length,7);check({path,bytes,sha256,identity:Object.fromEntries(comparison.identityFields.map((key,i)=>[key,values[i]]))},bytes<=65536);}
assert.deepEqual(comparison.sourcePrefix,index.sourcePrefix);assert.deepEqual(index.sourcePrefix,roots.originalPnpmPrefix);
assert.deepEqual(comparison.seals,{forestNodes:ns,forestEdges:es,lockRecords:ls});
const packages=new Map(),snapshots=new Map();
for(const row of lockRows){const map=row.section==='packages'?packages:row.section==='snapshots'?snapshots:null;if(map){assert.ok(!map.has(row.key));map.set(row.key,row.value);}}
assert.equal(packages.size,1208);assert.equal(snapshots.size,1233);
const position=new Map(nodes.map((node,i)=>[node.path,i]));assert.equal(position.size,83);
const expectedNodes=[],expectedEdges=[],problems=[],unmatched=[],counts={nodes:nodes.length,edges:edges.length,packageRowsPresent:0,snapshotRowsPresent:0,peerDependenciesEqual:0,peerDependenciesDifferent:0,peerDependenciesMetaEqual:0,peerDependenciesMetaDifferent:0,edgeReferenceLookups:0,edgeReferenceMatches:0,referenceConflicts:0,unmatchedLockDependencyKeys:0,problems:0};
for(let i=0;i<nodes.length;i++){
 const node=nodes[i],row=index.rows[i],decl=node.declarations;
 assert.equal(row.relativeNodePath,node.path.slice(index.sourcePrefix.path.length+1));
 assert.equal(row.declaredName,decl.name);assert.equal(row.declaredVersion,decl.version);assert.equal(row.candidateCount,1);
 const packageKey=decl.name+'@'+decl.version,snapshotKey=row.snapshotCandidates[0],pkg=packages.get(packageKey),snapshot=snapshots.get(snapshotKey);
 assert.ok(pkg&&snapshot);counts.packageRowsPresent++;counts.snapshotRowsPresent++;
 const diffs=[];
 for(const key of ['peerDependencies','peerDependenciesMeta']){
  const a=Object.hasOwn(pkg,key)?pkg[key]:{},b=Object.hasOwn(decl,key)?decl[key]:{},equal=isDeepStrictEqual(a,b);
  counts[key+(equal?'Equal':'Different')]++;
  diffs.push(equal?null:[a,b]);if(!equal)problems.push([key+'-diff',i,a,b]);
 }
 expectedNodes.push([row.relativeNodePath,decl.name,decl.version,packageKey,snapshotKey,row.snapshotCandidates,true,true,diffs[0]===null,diffs[1]===null,...diffs]);
}
function relativeRef(reference,name){
 if(reference.startsWith('link:'))return null;
 if(reference.startsWith('@'))return reference;
 const at=reference.indexOf('@');if(at<0)return name+'@'+reference;
 const colon=reference.indexOf(':'),bracket=reference.indexOf('(');
 return (colon<0||at<colon)&&(bracket<0||at<bracket)?reference:name+'@'+reference;
}
const actualKeys=new Set();
for(const edge of edges){
 const parent=position.get(edge.parent),target=position.get(edge.target?.path);assert.ok(Number.isSafeInteger(parent)&&Number.isSafeInteger(target));assert.equal(edge.status,'present');
 const membership=JSON.stringify([parent,edge.dependency]);assert.ok(!actualKeys.has(membership));actualKeys.add(membership);
 const parentSnapshot=snapshots.get(expectedNodes[parent][4]),targetSnapshotKey=expectedNodes[target][4];assert.ok(parentSnapshot&&snapshots.has(targetSnapshotKey));
 const refs=[];
 for(const kind of ['dependencies','optionalDependencies']){
  const entries=parentSnapshot[kind];if(!entries||!Object.hasOwn(entries,edge.dependency))continue;
  const raw=entries[edge.dependency];assert.ok(typeof raw==='string'&&raw.length>0);
  const expected=relativeRef(raw,edge.dependency),matched=expected===targetSnapshotKey;refs.push([kind,raw,expected,matched]);
 }
 assert.ok(refs.length>0);counts.edgeReferenceLookups+=refs.length;
 if(new Set(refs.map(r=>r[1])).size>1){counts.referenceConflicts++;problems.push(['reference-conflict',parent,edge.dependency,refs]);}
 for(const ref of refs)if(ref[3])counts.edgeReferenceMatches++;else problems.push(['reference-mismatch',parent,edge.dependency,ref,targetSnapshotKey]);
 expectedEdges.push([parent,edge.dependency,edge.declarations.map(d=>[d.kind,d.specifier]),edge.status,target,refs]);
}
for(let i=0;i<nodes.length;i++)for(const kind of ['dependencies','optionalDependencies']){
 const entries=snapshots.get(expectedNodes[i][4])[kind]??{};
 for(const [name,raw] of Object.entries(entries))if(!actualKeys.has(JSON.stringify([i,name])))unmatched.push([i,kind,name,raw]);
}
counts.unmatchedLockDependencyKeys=unmatched.length;counts.problems=problems.length;
assert.deepEqual(comparison.nodes,expectedNodes);assert.deepEqual(comparison.edges,expectedEdges);assert.deepEqual(comparison.problems,problems);assert.deepEqual(comparison.unmatchedLockKeys,unmatched);assert.deepEqual(comparison.counts,counts);
assert.equal(comparison.nodes.length,83);assert.equal(comparison.edges.length,155);
for(const flag of ['actualDependencyResolution','productionClosureAdmitted','sourcePayloadProvenanceAttested','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(comparison[flag],false);
assert.deepEqual(recovery.output02,{path:comparisonPin.path,bytes:comparisonPin.bytes,sha256:comparisonPin.sha256,identity:comparisonPin.identity});check(recovery.output01);assert.deepEqual(recovery.counts,counts);assert.deepEqual(recovery.remainingDifferences,problems);assert.deepEqual(recovery.unmatchedLockKeys,unmatched);
for(const pin of [comparisonPin,recoveryPin,census,selection,...readerPins,...parserPins])check(pin);check(forest,false);check(lock,false);
const result={schema:'launcher-package-production-lock-reference-root-check/v1',comparison:comparisonPin,recovery:recoveryPin,independentSeals:{nodes:ns,edges:es,lockRecords:ls},all83NodeRowsRecomputed:true,all155EdgeRowsRecomputed:true,allLockDependencyKeysCompared:true,counts,problems,unmatchedLockKeys:unmatched,debug:{manifest:nodes[51].manifest,capturedDeclarations:nodes[51].declarations,lockPackage:packages.get('debug@4.4.3'),lockSnapshot:snapshots.get(expectedNodes[51][4])},allThreeReviewReferencesApplied:true,actualFilesystemRewalked:false,actualDependencyResolution:false,productionClosureAdmitted:false,sourcePayloadProvenanceAttested:false,packageExecutionAdmitted:false,wholeGoalComplete:false};
console.log(JSON.stringify({check:saveNew('launcher-package-production-lock-reference-root-check-01.json',JSON.stringify(result,null,2)+'\n'),counts,problems,unmatched}));
