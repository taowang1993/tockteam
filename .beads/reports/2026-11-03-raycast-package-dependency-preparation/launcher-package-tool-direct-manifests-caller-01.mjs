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


const {spawnSync}=await import('node:child_process'),consumer={"name":"launcher-package-tool-direct-manifests-capture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-manifests-capture-01.mjs","bytes":10901,"sha256":"84b11dd2ed4b2d136fe742ece0554b8fd70c803943d846b171d40c8e51e00717","identity":{"dev":"16777234","ino":"521866701","uid":"501","mode":"33152","size":"10901","mtimeNs":"1793662129179595208","ctimeNs":"1793662129179595208"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},aliasPin={"name":"launcher-package-tool-direct-aliases-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-aliases-01.json","bytes":13988,"sha256":"cbd02cebd60db291e0c3f161f09d3e4c4548ce1f7712f77939e8d473a98b2390","identity":{"dev":"16777234","ino":"521866651","uid":"501","mode":"33152","size":"13988","mtimeNs":"1793662014563192773","ctimeNs":"1793662014563192773"}},head='3cd74b3655cde8c460d4e578233ef96be8e661b3';
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:p.bytes,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
cleanGit();const current=check(consumer);check(nodePin,false);check(aliasPin);assert.throws(()=>lstatSync(join(work,'launcher-package-tool-direct-manifests-01.json')),{code:'ENOENT'});
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'};
const review=saveNew('launcher-package-tool-direct-manifests-review-01.json',"{\n  \"schema\": \"launcher-package-direct-manifests-pre-review/v1\",\n  \"head\": \"3cd74b3655cde8c460d4e578233ef96be8e661b3\",\n  \"consumer\": {\n    \"name\": \"launcher-package-tool-direct-manifests-capture-01.mjs\",\n    \"path\": \"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-manifests-capture-01.mjs\",\n    \"bytes\": 10901,\n    \"sha256\": \"84b11dd2ed4b2d136fe742ece0554b8fd70c803943d846b171d40c8e51e00717\",\n    \"identity\": {\n      \"dev\": \"16777234\",\n      \"ino\": \"521866701\",\n      \"uid\": \"501\",\n      \"mode\": \"33152\",\n      \"size\": \"10901\",\n      \"mtimeNs\": \"1793662129179595208\",\n      \"ctimeNs\": \"1793662129179595208\"\n    }\n  },\n  \"aliasInput\": {\n    \"name\": \"launcher-package-tool-direct-aliases-01.json\",\n    \"path\": \"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-aliases-01.json\",\n    \"bytes\": 13988,\n    \"sha256\": \"cbd02cebd60db291e0c3f161f09d3e4c4548ce1f7712f77939e8d473a98b2390\",\n    \"identity\": {\n      \"dev\": \"16777234\",\n      \"ino\": \"521866651\",\n      \"uid\": \"501\",\n      \"mode\": \"33152\",\n      \"size\": \"13988\",\n      \"mtimeNs\": \"1793662014563192773\",\n      \"ctimeNs\": \"1793662014563192773\"\n    }\n  },\n  \"reviewer\": \"/root/saved_link_graph_review\",\n  \"confirmedFindings\": 0,\n  \"allThreeReferences\": true,\n  \"rootFullSourceReviewed\": true,\n  \"eligibleOnly\": \"Bounded read-only 13 candidate manifest projections; not semver, actual Node resolution, recursive graph or package/tool execution.\",\n  \"transitiveBuiltinImport\": \"Accepted custody helper loads node:child_process as a builtin; its standalone main guard is false and no worker child-process path is invoked.\",\n  \"externalCallerRequired\": {\n    \"sourceAndNodePins\": true,\n    \"cleanEnvironment\": true,\n    \"stdinModule\": true,\n    \"externalWallMs\": 600000,\n    \"maxBuffer\": 16384,\n    \"observedTerminalAndOutputPins\": true\n  },\n  \"legacyDeployFrozenConstraintAcknowledged\": true,\n  \"packageOwnerOrGo\": false,\n  \"toolExecutionAdmitted\": false,\n  \"wholeGoalComplete\": false\n}\n");
const syntax=spawnSync(nodePin.path,['--check','--input-type=module'],{cwd:work,env:environment,input:current.content,encoding:'utf8',timeout:30000,maxBuffer:16384});
const syntaxPin=saveNew('launcher-package-tool-direct-manifests-syntax-01.json',JSON.stringify({consumer,nodePin,argv:['--check','--input-type=module'],status:syntax.status,signal:syntax.signal,error:syntax.error?{name:syntax.error.name,message:syntax.error.message,code:syntax.error.code}:null,stdout:syntax.stdout,stderr:syntax.stderr,executesConsumer:false},null,2)+'\n');
assert.equal(syntax.error,undefined);assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'');
check(consumer);check(nodePin,false);check(aliasPin);cleanGit();
const admission=saveNew('launcher-package-tool-direct-manifests-admission-01.json',JSON.stringify({head,consumer,nodePin,aliasInput:aliasPin,review,syntax:syntaxPin,environment,argv:['--input-type=module'],stdinSource:true,externalWallMs:600000,maxBuffer:16384,workerHasNoDescendantSpawns:true,readonlySmallManifestsOnly:true,packageOwnerOrGo:false,toolExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');
const start=Date.now(),observed=spawnSync(nodePin.path,['--input-type=module'],{cwd:work,env:environment,input:current.content,encoding:'utf8',timeout:600000,maxBuffer:16384});
const terminal={schema:'launcher-package-tool-direct-manifests-external-terminal/v1',head,consumer,nodePin,admission,startedAtMs:start,observedAtMs:Date.now(),elapsedMs:Date.now()-start,status:observed.status,signal:observed.signal,error:observed.error?{name:observed.error.name,message:observed.error.message,code:observed.error.code}:null,stdout:observed.stdout??null,stderr:observed.stderr??null,observedSynchronousTerminal:true,toolExecutionAdmitted:false,wholeGoalComplete:false};
const terminalPin=saveNew('launcher-package-tool-direct-manifests-external-01.json',JSON.stringify(terminal,null,2)+'\n');
assert.equal(observed.error,undefined);assert.equal(observed.status,0);assert.equal(observed.signal,null);const out=JSON.parse(observed.stdout);assert.equal(out.nodes,13);assert.equal(out.toolExecutionAdmitted,false);
const result=JSON.parse(check(out.result).content);assert.equal(result.schema,'launcher-package-tool-direct-manifests/v1');assert.equal(result.provisionalUntilObservedExternalTerminal,true);assert.equal(result.allSavedDirectoriesAndAliasesStableAfterRead,true);assert.equal(result.allCandidateRootsAndManifestsStableAfterRead,true);assert.equal(result.actualDependencyResolution,false);assert.equal(result.dependencyGraphAdmitted,false);assert.equal(result.toolExecutionAdmitted,false);assert.equal(result.wholeGoalComplete,false);assert.equal(result.source.path,aliasPin.path);assert.equal(result.source.sha256,aliasPin.sha256);assert.deepEqual(result.source.identity,aliasPin.identity);assert.equal(result.nodes.length,13);
const original=JSON.parse(check(aliasPin).content);assert.deepEqual(result.nodes.map(n=>n.originatingPinnedEdge.aliasPath).sort(),original.edges.map(e=>e.aliasPath).sort());for(const n of result.nodes){assert.equal(n.name,n.staticDeclarations.name);assert.ok(n.normalizedCanonicalTarget.startsWith(repo+'/node_modules/.pnpm/'))}
check(consumer);check(nodePin,false);check(aliasPin);cleanGit();
const accepted=saveNew('launcher-package-tool-direct-manifests-root-admission-01.json',JSON.stringify({schema:'launcher-package-direct-manifests-evidence-admission/v1',head,consumer,nodePin,externalTerminal:terminalPin,status:observed.status,signal:observed.signal,result:out.result,nodes:13,oldDirectoriesAliasesAndNewCandidateRootsManifestsStableAfterRead:true,selectedManifestKeysOnly:true,semverAdmitted:false,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false,noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false},null,2)+'\n');
process.stdout.write(JSON.stringify({accepted,terminal:terminalPin,result:out.result,nodes:result.nodes.map(n=>({name:n.name,version:n.staticDeclarations.version,dependencies:Object.keys(n.staticDeclarations.dependencies??{}).length,optional:Object.keys(n.staticDeclarations.optionalDependencies??{}).length,peers:Object.keys(n.staticDeclarations.peerDependencies??{}).length})),elapsedMs:terminal.elapsedMs})+'\n');
