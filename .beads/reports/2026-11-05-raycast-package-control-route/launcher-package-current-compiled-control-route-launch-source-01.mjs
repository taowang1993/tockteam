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



import {spawnSync} from 'node:child_process'
const pin={"name":"launcher-package-current-compiled-control-route-caller-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-control-route-caller-02.mjs","bytes":15983,"sha256":"b811cfe8a9f5a0e9fe556c3a45bb0cee3287835e7c7d9bc97ed2df8569b2173d","identity":{"dev":"16777234","ino":"522052561","uid":"501","mode":"33152","size":"15983","mtimeNs":"1793816990238426008","ctimeNs":"1793816990238426008"}}
for(const n of ['launcher-package-current-compiled-control-route-launch-review-01.json','launcher-package-current-compiled-control-route-launch-stdout-01.txt','launcher-package-current-compiled-control-route-launch-stderr-01.txt','launcher-package-current-compiled-control-route-launch-raw-01.json']){assert.deepEqual(folderIdentity(),bootstrapFolder);assert.throws(()=>lstatSync(join(work,n)),{code:'ENOENT'})}
const file=checkedFile(pin.path,65536,true)
assert.equal(file.bytes,pin.bytes);assert.equal(file.sha256,pin.sha256);assert.deepEqual(file.identity,pin.identity)
const review=saveNew('launcher-package-current-compiled-control-route-launch-review-01.json',JSON.stringify({
 schema:'current-compiled-control-route-launch-review/v1',scope:{"name":"launcher-package-current-compiled-control-route-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-control-route-scope-01.json","bytes":17546,"sha256":"d1015261de5df150ab3329a4cfb951a0f6e375ce60a8389b3cadb9c87d722750","identity":{"dev":"16777234","ino":"522052345","uid":"501","mode":"33152","size":"17546","mtimeNs":"1793816512503903469","ctimeNs":"1793816512503903469"}},observer:{"name":"launcher-package-current-compiled-control-route-observer-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-control-route-observer-02.mjs","bytes":16811,"sha256":"eef3ae97d7eadf6dcd3b652efb3aff700b34a49e2915fa12d0fa0944d2f0f2e3","identity":{"dev":"16777234","ino":"522052384","uid":"501","mode":"33152","size":"16811","mtimeNs":"1793816664774114005","ctimeNs":"1793816664774114005"}},caller:pin,
 reviewPerspectives:['code simplification','security and hardening','performance optimization'],
 rootMaterialBlockers:0,strongMaterialBlockers:0,strongReviewer:'/root/tool_namespace_leaf_review_fresh',
 firstOnlyTenNewCurrentControlLeavesReadGo:true,sevenPriorFilesMetadataOnly:true,priorFileBodyReadsAllowed:0,
 priorObserver01AndCaller01NeverEvaluated:true,timerSampleBeforeResultWrite:true,
 actualSyntaxReceiptFieldsAsserted:true,hypotheticalNonexistentSyntaxFieldsConcernWithdrawn:true,
 toolExecutionAdmitted:false,policyAccepted:false,actualPackageOwnerGo:false
},null,2)+'\n')
const actual=spawnSync(process.execPath,['--input-type=module'],{input:file.content,cwd:repo,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'},timeout:90000,maxBuffer:65536})
assert.deepEqual(folderIdentity(),bootstrapFolder)
const stdout=saveNew('launcher-package-current-compiled-control-route-launch-stdout-01.txt',actual.stdout??Buffer.alloc(0)),stderr=saveNew('launcher-package-current-compiled-control-route-launch-stderr-01.txt',actual.stderr??Buffer.alloc(0))
const raw=saveNew('launcher-package-current-compiled-control-route-launch-raw-01.json',JSON.stringify({schema:'current-compiled-control-route-launch-raw/v1',caller:pin,review,status:actual.status,signal:actual.signal,error:actual.error?{name:actual.error.name,message:actual.error.message}:null,stdout,stderr,rawSavedBeforeAssertions:true,actualPackageOwnerGo:false},null,2)+'\n')
console.log(JSON.stringify({raw}))
const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){errors.push(e)}
try{closeSync(fd)}catch(e){errors.push(e)}
if(errors.length)throw new AggregateError(errors,'Own control launch WORK sync/close failed')
assert.deepEqual(full(lstatSync(work,{bigint:true})),id)
assert.equal(actual.error,undefined);assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(stderr.bytes,0)
const result=JSON.parse(actual.stdout.toString('utf8').trim().split('\n').at(-1))
assert.equal(result.currentCompiledControlLeafObservationAccepted,true);assert.equal(result.policyAccepted,false);assert.equal(result.actualPackageOwnerGo,false)
console.log(JSON.stringify({raw,review,result}))
