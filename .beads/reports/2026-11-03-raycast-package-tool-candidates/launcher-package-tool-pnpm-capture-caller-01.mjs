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


const {spawnSync}=await import('node:child_process');
const head='33f6b93cee29563b2f03fb3b114d109cc6cc9eb9', recipePin={"name":"launcher-package-tool-pnpm-capture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-pnpm-capture-01.mjs","bytes":14005,"sha256":"09edf5062c3080be9d27290d68928966e2e6a44591ba60afaf161d5837dc91c6","identity":{"dev":"16777234","ino":"521834857","uid":"501","mode":"33152","size":"14005","mtimeNs":"1793631756173183263","ctimeNs":"1793631756173183263"}}, nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'};
function checkPin(p,retain=true){const f=checkedFile(p.path,retain?65536:p.bytes,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const recipe=checkPin(recipePin);checkPin(nodePin,false);
const prime={"name":"beads-prime-package-candidate-23.txt","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/beads-prime-package-candidate-23.txt","bytes":61063,"sha256":"430295842a555587e1e30c29a60a800cc8935f601d55f4f92c2f9de2a90815d3","identity":{"dev":"16777234","ino":"521835149","uid":"501","mode":"33152","size":"61063","mtimeNs":"1793632332283559164","ctimeNs":"1793632332283559164"}};checkPin(prime);
const review=saveNew('launcher-package-tool-pnpm-capture-review-01.json',"{\n  \"schema\": \"launcher-package-tool-candidate-pre-execution-review/v1\",\n  \"role\": \"pnpm\",\n  \"head\": \"33f6b93cee29563b2f03fb3b114d109cc6cc9eb9\",\n  \"consumer\": {\n    \"name\": \"launcher-package-tool-pnpm-capture-01.mjs\",\n    \"path\": \"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-pnpm-capture-01.mjs\",\n    \"bytes\": 14005,\n    \"sha256\": \"09edf5062c3080be9d27290d68928966e2e6a44591ba60afaf161d5837dc91c6\",\n    \"identity\": {\n      \"dev\": \"16777234\",\n      \"ino\": \"521834857\",\n      \"uid\": \"501\",\n      \"mode\": \"33152\",\n      \"size\": \"14005\",\n      \"mtimeNs\": \"1793631756173183263\",\n      \"ctimeNs\": \"1793631756173183263\"\n    }\n  },\n  \"reviewer\": \"/root/saved_link_graph_review\",\n  \"reviewMethod\": \"Actual source and pinned custody helper, capture helper, independent verifier and Node filesystem ports reviewed as data; all three review references; no payload capture or execution.\",\n  \"confirmedFindings\": 0,\n  \"disposition\": \"Eligible for one bounded read-only package-root candidate capture under the pinned caller; not tool execution or package approval.\",\n  \"callerRequirements\": {\n    \"sourcePin\": true,\n    \"nodeFullPin\": true,\n    \"stdinModule\": true,\n    \"cleanEnvironment\": true,\n    \"externalWallMs\": 600000,\n    \"maxBuffer\": 16384,\n    \"observedTerminalAndOutputPins\": true\n  },\n  \"limitations\": [\n    \"Exact package root only; raw links do not prove containment or full dependency closure.\",\n    \"Two payload hash passes and original full identity postchecks are not an atomic filesystem snapshot.\",\n    \"All actual package, offline protocol, full-stage cost and native acceptance gates remain open.\"\n  ],\n  \"noPackageOwnerGoOrToolExecution\": true,\n  \"wholeGoalComplete\": false\n}\n");
const syntax=spawnSync(nodePin.path,['--check','--input-type=module'],{cwd:work,env:environment,input:recipe.content,encoding:'utf8',timeout:30000,maxBuffer:16384});
const syntaxRecord=saveNew('launcher-package-tool-pnpm-capture-syntax-01.json',JSON.stringify({schema:'launcher-package-candidate-syntax/v1',consumer:recipePin,nodePin,argv:['--check','--input-type=module'],status:syntax.status,signal:syntax.signal,error:syntax.error?{name:syntax.error.name,message:syntax.error.message,code:syntax.error.code}:null,stdout:syntax.stdout,stderr:syntax.stderr,executesConsumer:false},null,2)+'\n');
assert.equal(syntax.error,undefined);assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'');checkPin(recipePin);checkPin(nodePin,false);
for(const name of ['launcher-package-tool-pnpm-candidate-01.json','launcher-package-tool-pnpm-candidate-result-01.json','launcher-package-tool-pnpm-capture-external-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const admission=saveNew('launcher-package-tool-pnpm-capture-admission-01.json',JSON.stringify({schema:'launcher-package-readonly-candidate-admission/v1',head,consumer:recipePin,nodePin,review,syntax:syntaxRecord,prime,role:'pnpm',root:'/Users/taowang/projects/tockteam/node_modules/.pnpm/pnpm@11.21.0/node_modules/pnpm',readOnly:true,caller:{argv:['--input-type=module'],stdinSource:true,environment,timeoutMs:600000,maxBuffer:16384,noChildrenInWorker:true},packageOwnerOrGo:false,toolExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');
const start=Date.now();
const observed=spawnSync(nodePin.path,['--input-type=module'],{cwd:work,env:environment,input:recipe.content,encoding:'utf8',timeout:600000,maxBuffer:16384});
const terminal={schema:'launcher-package-readonly-candidate-external-terminal/v1',head,consumer:recipePin,nodePin,admission,startedAtMs:start,observedAtMs:Date.now(),elapsedMs:Date.now()-start,status:observed.status,signal:observed.signal,error:observed.error?{name:observed.error.name,message:observed.error.message,code:observed.error.code}:null,stdout:observed.stdout??null,stderr:observed.stderr??null,observedSynchronousTerminal:true,workerHasNoDescendantSpawns:true,toolExecutionAdmitted:false,wholeGoalComplete:false};
const terminalPin=saveNew('launcher-package-tool-pnpm-capture-external-01.json',JSON.stringify(terminal,null,2)+'\n');
assert.equal(observed.error,undefined);assert.equal(observed.status,0);assert.equal(observed.signal,null);
const output=JSON.parse(observed.stdout);assert.equal(output.executionAdmitted,false);
for(const pin of [output.result,output.dataset])checkPin(pin,false);
const result=JSON.parse(checkPin(output.result).content);assert.equal(result.snapshotComplete,true);assert.equal(result.toolExecutionAdmitted,false);assert.equal(result.head,head);assert.deepEqual(result.dataset,output.dataset);assert.deepEqual(result.counts,output.counts);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);checkPin(recipePin);checkPin(nodePin,false);
const accepted=saveNew('launcher-package-tool-pnpm-candidate-admission-01.json',JSON.stringify({schema:'launcher-package-readonly-candidate-evidence-admission/v1',head,consumer:recipePin,nodePin,externalTerminal:terminalPin,status:observed.status,signal:observed.signal,result:output.result,dataset:output.dataset,counts:output.counts,sourceKnownAndCapturedFullIdentitiesStableAfterWrite:result.allKnownAndCapturedIdentitiesStableAfterWrite,acceptedAs:'Complete read-only exact package-root candidate only',dependencyGraphAdmitted:false,toolExecutionAdmitted:false,noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false},null,2)+'\n');
process.stdout.write(JSON.stringify({accepted,terminal:terminalPin,result:output.result,dataset:output.dataset,counts:output.counts,elapsedMs:terminal.elapsedMs,toolExecutionAdmitted:false})+'\n');
