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
const candidate={"name":"launcher-package-production-source-roots-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-source-roots-candidate-01.json","bytes":39861,"sha256":"68b75709f853fc38717f781bd3dd25ac1b4c3ae8c1afa5331201916648c63d8e","identity":{"dev":"16777234","ino":"521901820","uid":"501","mode":"33152","size":"39861","mtimeNs":"1793686059040193061","ctimeNs":"1793686059040193061"}},reachPin={"name":"launcher-package-production-lock-reachability-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-lock-reachability-candidate-01.json","bytes":26397,"sha256":"9ea3f725f7a595e6759e2467704cbfc7d7e9031a134412d7314fe28ad1edb89f","identity":{"dev":"16777234","ino":"521900928","uid":"501","mode":"33152","size":"26397","mtimeNs":"1793685184134978377","ctimeNs":"1793685184134978377"}},extraPin={"name":"launcher-package-production-extra-lock-dependency-saved-evidence-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-extra-lock-dependency-saved-evidence-02.json","bytes":12520,"sha256":"e83a5c57049db68e6cb5b68b95e68c573f66ee11eb06c4e0a839c52c79479dc7","identity":{"dev":"16777234","ino":"521900918","uid":"501","mode":"33152","size":"12520","mtimeNs":"1793685135278443263","ctimeNs":"1793685135278443263"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},d=JSON.parse(check(candidate).content),reach=JSON.parse(check(reachPin).content),extra=JSON.parse(check(extraPin).content),index=JSON.parse(check(census).content),fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
assert.deepEqual(d.identityFields,fields);assert.equal(d.sourcePrefix,index.sourcePrefix.path);
for(const [name,path,bytes,sha256,values] of d.sourcePins){assert.equal(name,basename(path));const p={path,bytes,sha256,identity:Object.fromEntries(fields.map((k,i)=>[k,values[i]]))};if(path===nodePin.path)assert.deepEqual(p,nodePin);else check(p,bytes<=65536);}
for(const p of [...readerPins,...parserPins])check(p);
const builder=extra.sourcePins.find(p=>p.path.endsWith('/launcher-package-builder-declared-graph-candidate-02.json'));
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href),Parser=loadPinnedJsonParser(),currentNodes=[],priorNodes=[];
const native=v=>{const s=JSON.stringify(v);assert.ok(Buffer.byteLength(s)<=65536);return JSON.parse(s);};
const currentSeal=await readPinnedJsonArray({source:forest,Parser,arrayKey:'nodes',expectedCount:83,onRow(v){currentNodes.push(native(v));}});
const priorSeal=await readPinnedJsonArray({source:builder,Parser,arrayKey:'nodes',expectedCount:262,onRow(v){priorNodes.push(native(v));}});
assert.deepEqual(d.arraySeals,{reachabilitySource:reachPin,productionForestNodes:currentSeal,priorBuilderNodes:priorSeal,extraLockEvidence:extra.fullArraySeals});
const expectedRows=[];let productionForestRows=0,extraEvidenceRows=0;
for(const [snapshotKey] of reach.nodes){
 const candidates=index.rows.flatMap((r,i)=>r.snapshotCandidates.includes(snapshotKey)?[i]:[]);assert.ok(candidates.length<=1);let node,sourceDataset,sourceRowIndex;
 if(candidates.length===1){sourceRowIndex=candidates[0];node=currentNodes[sourceRowIndex];sourceDataset='production-forest-01';productionForestRows++;assert.equal(index.rows[sourceRowIndex].declaredName,node.declarations.name);assert.equal(index.rows[sourceRowIndex].declaredVersion,node.declarations.version);}
 else{const extraIndices=extra.installedNodes.flatMap((n,i)=>n.snapshotKey===snapshotKey?[i]:[]);assert.equal(extraIndices.length,1);sourceRowIndex=extraIndices[0];assert.equal(extra.installedNodes[sourceRowIndex].rows.length,1);node=extra.installedNodes[sourceRowIndex].rows[0];sourceDataset='extra-lock-evidence-02';extraEvidenceRows++;const priorMatches=priorNodes.filter(n=>n.path===node.path);assert.equal(priorMatches.length,1);assert.deepEqual(priorMatches[0],node);}
 assert.ok(node.path.startsWith(d.sourcePrefix+'/'));const relative=node.path.slice(d.sourcePrefix.length+1);assert.ok(relative.split('/').every(p=>p.length>0&&p!=='.'&&p!=='..'));assert.equal(join(d.sourcePrefix,relative),node.path);assert.equal(node.manifest.path,join(node.path,'package.json'));
 assert.deepEqual(Object.keys(node.rootIdentity).sort(),[...fields].sort());assert.deepEqual(Object.keys(node.manifest.identity).sort(),[...fields].sort());
 expectedRows.push([snapshotKey,node.declarations.name,node.declarations.version,sourceDataset,sourceRowIndex,relative,fields.map(f=>node.rootIdentity[f]),node.manifest.bytes,node.manifest.sha256,fields.map(f=>node.manifest.identity[f])]);
}
assert.deepEqual(d.rows,expectedRows);assert.equal(expectedRows.length,85);assert.deepEqual(d.problems,[]);
const counts={snapshotKeys:reach.nodes.length,sourceRows:expectedRows.length,productionForestRows,extraEvidenceRows,uniqueSourcePaths:new Set(expectedRows.map(r=>r[5])).size,uniqueManifestPaths:new Set(expectedRows.map(r=>join(d.sourcePrefix,r[5],'package.json'))).size,absentOrAmbiguousProblems:0};assert.deepEqual(d.counts,counts);assert.equal(d.candidateOnly,true);for(const k of ['sourceProjectionAdmitted','sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(d[k],false);
check(candidate);check(reachPin);check(extraPin);check(forest,false);check(builder,false);
console.log(JSON.stringify({check:saveNew('launcher-package-production-source-roots-root-check-01.json',JSON.stringify({schema:'launcher-package-production-source-roots-root-check/v1',candidate,independentSeals:{currentSeal,priorSeal},all85RowsAndEveryFull7FieldRecomputed:true,counts,actualFilesystemRewalked:false,sourceProjectionAdmitted:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n'),counts}));