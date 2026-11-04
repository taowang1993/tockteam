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



import { spawnSync } from 'node:child_process'
const pin={"name":"launcher-package-current-compiled-tool-contract-caller-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-tool-contract-caller-02.mjs","bytes":16405,"sha256":"75c5e289d487028b1e3df614bd13fae823e0044e2665829e75bc1f7bc7375f41","identity":{"dev":"16777234","ino":"522051210","uid":"501","mode":"33152","size":"16405","mtimeNs":"1793814912179440086","ctimeNs":"1793814912179440086"}}
const f=checkedFile(pin.path,65536,true);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity)
const review=saveNew('launcher-package-current-compiled-tool-contract-launch-review-01.json',JSON.stringify({
 schema:'current-compiled-tool-contract-launch-review/v1',caller:pin,
 scope:{"name":"launcher-package-current-compiled-tool-contract-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-tool-contract-scope-01.json","bytes":10131,"sha256":"2b611cf8ac8346aa1c9bbfc0b5bd2f1a643bf1bb16cccd2d29fb9b41b364c3c1","identity":{"dev":"16777234","ino":"522046503","uid":"501","mode":"33152","size":"10131","mtimeNs":"1793814406405136292","ctimeNs":"1793814406405136292"}},
 observer:{"name":"launcher-package-current-compiled-tool-contract-observer-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-tool-contract-observer-03.mjs","bytes":19114,"sha256":"44f00d6770a55aaa9c9fe1fa297d241c9b3f5c5dc1997f1d667b7bd33bb3cf3c","identity":{"dev":"16777234","ino":"522051203","uid":"501","mode":"33152","size":"19114","mtimeNs":"1793814884818629262","ctimeNs":"1793814884818629262"}},
 reviewPerspectives:['code simplification','security and hardening','performance optimization'],
 rootMaterialFindings:0,strongMaterialFindings:0,strongReviewer:'/root/tool_namespace_leaf_review_fresh',
 source01And02NeverEvaluated:true,caller01NeverEvaluated:true,
 fixedBeforeFirstSourceEvaluation:['Immediate physical ancestry guards before/after new captures','Preflight all source/caller output names before current-tool IO/spawn'],
 withdrawnFinding:'checkedFile default retention was incorrectly described as false; the pinned helper actually defaults to true. Explicit retain flags added for clarity/allocation only.',
 firstOnlyFiniteCurrentToolReadGo:true,toolModuleExecutionGo:false,policyAccepted:false,actualPackageOwnerGo:false
},null,2)+'\n')
const child=spawnSync(process.execPath,['--input-type=module'],{input:f.content,cwd:repo,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'},timeout:90000,killSignal:'SIGTERM',maxBuffer:65536})
assert.deepEqual(folderIdentity(),bootstrapFolder)
const stdout=saveNew('launcher-package-current-compiled-tool-contract-launch-stdout-01.txt',child.stdout ?? Buffer.alloc(0))
const stderr=saveNew('launcher-package-current-compiled-tool-contract-launch-stderr-01.txt',child.stderr ?? Buffer.alloc(0))
const outer=saveNew('launcher-package-current-compiled-tool-contract-launch-raw-01.json',JSON.stringify({schema:'current-compiled-tool-contract-launch-raw/v1',caller:pin,review,status:child.status,signal:child.signal,error:child.error ? {name:child.error.name,code:child.error.code,message:String(child.error.message).slice(0,2048)} : null,stdout,stderr,rawSavedBeforeAssertions:true,actualPackageOwnerGo:false},null,2)+'\n')
console.log(JSON.stringify({outer}))
assert.equal(child.error,undefined);assert.equal(child.status,0);assert.equal(child.signal,null);assert.equal(stderr.bytes,0)
const lines=child.stdout.toString('utf8').trim().split('\n').map(line=>JSON.parse(line)),result=lines.at(-1)
assert.equal(result.currentCompiledToolLeafObservationAccepted,true);assert.equal(result.policyAccepted,false);assert.equal(result.actualPackageOwnerGo,false)
console.log(JSON.stringify({outer,review,result}))
