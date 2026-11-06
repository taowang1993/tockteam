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



function bound(p){const f=checkedFile(p.path,Math.max(1,p.bytes,65536),false);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const scopePin={"name":"launcher-icon-editor-scope-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-icon-editor-scope-04.json","bytes":32828,"sha256":"fad93a85d9b7b73c16f7fddc18f162c0ec02429db3deb51df46147f2a0b160e2","identity":{"dev":"16777234","ino":"525586593","uid":"501","mode":"33152","size":"32828","mtimeNs":"1793985245648554274","ctimeNs":"1793985245648554274"}},scope=JSON.parse(checkedFile(scopePin.path,65536).content);bound(scopePin);
const goPath=join(work,'icon-editor-refresh-launch-review-04.json'),gof=checkedFile(goPath,65536),go=JSON.parse(gof.content);assert.equal(go.schema,'private-icon-editor-launch-review/v1');assert.equal(go.appLaunchGo,true);assert.equal(go.singleUse,true);assert.equal(go.materialFindings,0);assert.equal(go.systemInstallation,false);assert.equal(go.globalInput,false);assert.equal(go.wholeGoalComplete,false);assert.deepEqual(go.scopePin,scopePin);assert.deepEqual(go.controller,scope.controller);bound(go.wrapper);bound(go.independentReview);
assert.deepEqual({...process.env},scope.environment);assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.sourceRevision);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);for(const p of scope.codePins)bound(p);assert.deepEqual(full(lstatSync(scope.root,{bigint:true})),scope.rootIdentity);assert.deepEqual(readdirSync(scope.root).sort(),['tmp']);assert.equal(readdirSync(join(scope.root,'tmp')).length,0);
const started=saveNew('launcher-icon-editor-active-04.json',JSON.stringify({scopePin,review:{path:goPath,bytes:gof.bytes,sha256:gof.sha256,identity:gof.identity},root:scope.root,startedAt:new Date().toISOString(),activeAtThisObservationOnly:true,ownInactiveAppOnly:true,systemInstallation:false},null,2)+'\n');console.log(JSON.stringify({phase:'refresh-icon-proof-started',started}));
let terminal,error
try{const {runPackagedAppProof}=await import(pathToFileURL(scope.controller.path).href);terminal=await runPackagedAppProof(scopePin);for(const p of scope.codePins)bound(p);bound(scopePin);bound(go.wrapper);assert.equal(checkedFile(goPath,65536).sha256,gof.sha256);assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.sourceRevision);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0)}catch(e){error=String(e.stack??e)}
const saved=saveNew('launcher-icon-editor-terminal-04.json',JSON.stringify({scopePin,terminal,complete:!error,error,finishedAt:new Date().toISOString(),externalToolExitZeroStillRequired:true,systemInstallation:false,wholeGoalComplete:false},null,2)+'\n');console.log(JSON.stringify({phase:'refresh-icon-proof-terminal',saved,complete:!error,error}));if(error)process.exitCode=1;
