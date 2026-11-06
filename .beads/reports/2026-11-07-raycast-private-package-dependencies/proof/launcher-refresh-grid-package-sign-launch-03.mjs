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



function bound(p,retain=true){const f=checkedFile(p.path,Math.max(p.bytes,65536),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const requestPin={"name":"launcher-refresh-grid-package-sign-request-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-package-sign-request-02.json","bytes":2584,"sha256":"838dc179614199a74c25e04ae9a11e0b9e8211066f7eddf9003aa6902a7992bb","identity":{"dev":"16777234","ino":"525586167","uid":"501","mode":"33152","size":"2584","mtimeNs":"1793984599079060920","ctimeNs":"1793984599079060920"}},request=JSON.parse(bound(requestPin).content);
const reviewPath=join(work,'launcher-refresh-grid-package-sign-review-03.json'),reviewFile=checkedFile(reviewPath,65536),review=JSON.parse(reviewFile.content);assert.equal(review.schema,'private-adhoc-sign-launch-review/v1');assert.equal(review.signGo,true);assert.equal(review.materialFindings,0);assert.equal(review.appLaunch,false);assert.equal(review.installed,false);assert.equal(review.wholeGoalComplete,false);assert.deepEqual(review.requestPin,requestPin);const self=checkedFile(join(work,'launcher-refresh-grid-package-sign-launch-03.mjs'),65536);assert.equal(self.sha256,review.controller.sha256);assert.deepEqual(self.identity,review.controller.identity);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),'abf5f1981e5486b4e9835ef2d04dd8059d04f632');assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);bound(request.worker);bound(request.bundleHelper);bound(request.staticInspection);assert.deepEqual(full(lstatSync(request.project,{bigint:true})),request.projectIdentity);assert.deepEqual(full(lstatSync(request.app,{bigint:true})),request.appRootIdentity);
for(const name of['signing-result.json','signing-failure.json','result.json'])assert.throws(()=>lstatSync(join(request.project,name)),{code:'ENOENT'});
const scopePin=JSON.parse(bound(request.staticInspection).content).scope;assert.deepEqual(scopePin,review.scopePin);const scope=JSON.parse(bound(scopePin).content);for(const p of[scope.node,scope.prerequisites.privateNode,...scope.workerInputPins])bound(p,false);const processPin=scope.workerInputPins.find(p=>p.path===join(repo,'src/user-raycast-process.ts'));const {spawnOwnedChild,stopOwnedChild,hasOwnedChildRetired}=await import(pathToFileURL(processPin.path).href);
const security=()=>{const rows=execFileSync('/bin/ps',['-axo','comm='],{env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},maxBuffer:1048576,timeout:5000}).toString();assert.ok(!rows.split('\n').some(s=>s.trim().split('/').at(-1)==='SecurityAgent'),'SecurityAgent appeared; stop own signing process')};security();
const started=saveNew('launcher-refresh-grid-package-sign-started-03.json',JSON.stringify({requestPin,review:{path:reviewPath,bytes:reviewFile.bytes,sha256:reviewFile.sha256,identity:reviewFile.identity},startedAt:new Date().toISOString(),adHocOnly:true,appLaunched:false,installed:false},null,2)+'\n');console.log(JSON.stringify({phase:'private-adhoc-sign-worker-starting',started}));
let child,closeResult,error,timer,securityTimer,securityFailure,retired=false;const output=[],errors=[];let outBytes=0,errBytes=0;
try{child=spawnOwnedChild(scope.node.path,[request.worker.path,requestPin.path,requestPin.sha256],{cwd:request.project,env:request.workerEnvironment,detached:true,stdio:['ignore','pipe','pipe']});closeResult=await new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}));child.stdout.on('data',b=>{outBytes+=b.length;if(outBytes>65536)reject(Error('Signing stdout bound'));else{output.push(b);process.stdout.write(b)}});child.stderr.on('data',b=>{errBytes+=b.length;if(errBytes>65536)reject(Error('Signing stderr bound'));else errors.push(b)});timer=setTimeout(()=>reject(Error('Signing worker exceeded ten minutes')),600000);securityTimer=setInterval(()=>{try{security()}catch(e){securityFailure??=String(e.stack??e);reject(e)}},500)});assert.deepEqual(closeResult,{code:0,signal:null})}catch(e){error=String(e.stack??e)}finally{clearTimeout(timer);if(child){try{await stopOwnedChild(child,250,true);retired=hasOwnedChildRetired(child,{group:true});assert.equal(retired,true)}catch(e){error??=String(e.stack??e)}}clearInterval(securityTimer);error??=securityFailure}
const stdout=saveNew('launcher-refresh-grid-package-sign-stdout-03.log',Buffer.concat(output)),stderr=saveNew('launcher-refresh-grid-package-sign-stderr-03.log',Buffer.concat(errors));if(!error){try{bound(requestPin);bound(request.worker);bound(request.bundleHelper);bound(request.staticInspection);for(const p of scope.workerInputPins)bound(p,false);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);security()}catch(e){error=String(e.stack??e)}}
const terminal=saveNew('launcher-refresh-grid-package-sign-terminal-03.json',JSON.stringify({requestPin,closeResult,retired,stdout,stderr,complete:!error,error,finishedAt:new Date().toISOString(),externalToolExitZeroStillRequired:true,appLaunched:false,installed:false,wholeGoalComplete:false},null,2)+'\n');console.log(JSON.stringify({phase:'private-adhoc-sign-supervision-terminal',complete:!error,terminal}));if(error)process.exitCode=1;
