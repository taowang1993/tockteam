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
const pins={"scope":{"name":"launcher-package-official-archive-comparison-scope-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-scope-04.json","bytes":23854,"sha256":"27a94be3650612abdfefafe0a40210019906ffe78cb16676a55421a8ca3ba35d","identity":{"dev":"16777234","ino":"522055222","uid":"501","mode":"33152","size":"23854","mtimeNs":"1793821677819448841","ctimeNs":"1793821677819448841"}},"controller":{"name":"launcher-package-official-archive-comparison-controller-04.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-controller-04.mjs","bytes":24336,"sha256":"65c2453e571a7a501e9c327eb23dd5a8262865ef14745c3e18661e1596a8a0c0","identity":{"dev":"16777234","ino":"522055227","uid":"501","mode":"33152","size":"24336","mtimeNs":"1793821692896399004","ctimeNs":"1793821692896399004"}},"controllerSyntax":{"name":"launcher-package-official-archive-comparison-controller-syntax-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-controller-syntax-04.json","bytes":577,"sha256":"1de6dc37bde16e8ea941f52813f4328bc24306a2c225c3fc33d0c8789edee8e5","identity":{"dev":"16777234","ino":"522055228","uid":"501","mode":"33152","size":"577","mtimeNs":"1793821692923904729","ctimeNs":"1793821692923904729"}},"caller":{"name":"launcher-package-official-archive-comparison-caller-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-caller-03.mjs","bytes":19523,"sha256":"141e3db8d784cd07ca41d9497e4576a35048f4701a22459d34128fdd96684ee8","identity":{"dev":"16777234","ino":"522055232","uid":"501","mode":"33152","size":"19523","mtimeNs":"1793821705797442139","ctimeNs":"1793821705797442139"}},"callerSyntax":{"name":"launcher-package-official-archive-comparison-caller-syntax-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-caller-syntax-03.json","bytes":565,"sha256":"abd82fa9b698075cc58bc7ec19b224e51e712764c89907a0296428401da13a7a","identity":{"dev":"16777234","ino":"522055233","uid":"501","mode":"33152","size":"565","mtimeNs":"1793821705825371687","ctimeNs":"1793821705825371687"}}}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.deepEqual(Object.fromEntries(Object.entries(process.env).sort()),Object.fromEntries(Object.entries(environment).sort()))
const verify=(pin,retain=false)=>{const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
for(const pin of Object.values(pins))verify(pin)
const syntax=JSON.parse(verify(pins.callerSyntax,true).content.toString('utf8'))
assert.deepEqual(syntax.source,pins.caller);assert.equal(syntax.status,0);assert.equal(syntax.syntaxOnly,true);assert.equal(syntax.callerEvaluated,false)
assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),'7ab8037b077e72803d109502a9a97f8b73da937b')
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
for(const name of ['launcher-package-official-archive-comparison-launch-review-02.json','launcher-package-official-archive-comparison-launch-raw-02.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const review={"schema":"official-archive-comparison-launch-review/v1","exactControllerAndCallerReviewed":true,"root":{"code simplification":0,"security and hardening":0,"performance optimization":0},"strongAgent":"/root/tool_namespace_leaf_review_fresh","strongReviewRemainingFindings":0,"strongReview":"Final scope04/controller04/caller03 and both syntax receipts authenticated and reviewed. Canonical /usr/bin/bsdtar used consistently; prior01 failure preserved; 0o7000 rejection remains. GO only for bounded one-shot comparison.","priorAttempt":{"actualToolChunk":"846d26","exitCode":1,"phase":"system-reader-preflight","archiveAcquisitions":0,"readerChildInvocations":0,"preservedFailure":{"name":"launcher-package-official-archive-comparison-failure-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-failure-01.json","bytes":585,"sha256":"695451d5ba1d3bbda4cdd337f2210d9a1b42c38fcdffb62687799a2dedbb823c","identity":{"dev":"16777234","ino":"522055176","uid":"501","mode":"33152","size":"585","mtimeNs":"1793821591817534901","ctimeNs":"1793821591817534901"}},"reason":"Tar alias resolved to /usr/bin/bsdtar and strict canonical guard stopped before probe or HTTP."},"correctedForThisAttempt":["Exact canonical /usr/bin/bsdtar replaces alias throughout scope/controller/caller; old alias not requeried.","New02 artifact/result/raw/failure names preserve01 files.","Failure metadata now retains private reader root/path and last observed identity without claiming final failure authentication."],"scopeProseTypoRetainedVerbatim":"no0o022 or0o7000; executable guards correctly reject0o022 and0o7000.","onlyThisArchiveComparisonAdmitted":true,"anonymousExactPublicArtifacts":2,"selectedMemberComparisons":20,"packageExecutionAdmitted":false,"toolExecutionAdmitted":false,"policyAccepted":false,"actualPackageOwnerGo":false,"wholeGoalComplete":false}
assert.equal(review.exactControllerAndCallerReviewed,true)
for(const key of ['code simplification','security and hardening','performance optimization'])assert.equal(review.root[key],0)
assert.equal(review.strongReviewRemainingFindings,0)
assert.equal(review.onlyThisArchiveComparisonAdmitted,true);assert.equal(review.packageExecutionAdmitted,false)
const reviewPin=saveNew('launcher-package-official-archive-comparison-launch-review-02.json',JSON.stringify({...review,pins})+'\n')
const source=verify(pins.caller,true).content
for(const pin of Object.values(pins))verify(pin)
const actual=spawnSync(process.execPath,['--input-type=module'],{input:source,cwd:work,env:environment,maxBuffer:16384,timeout:100000,killSignal:'SIGKILL'})
const stdout=actual.stdout??Buffer.alloc(0),stderr=actual.stderr??Buffer.alloc(0)
const raw={review:reviewPin,pins,status:actual.status,signal:actual.signal,error:actual.error?{name:String(actual.error.name),code:String(actual.error.code??''),message:String(actual.error.message).slice(0,2048)}:null,stdout:stdout.subarray(0,4096).toString('utf8'),stderr:stderr.subarray(0,4096).toString('utf8'),stdoutBytes:stdout.length,stderrBytes:stderr.length,stdoutSha256:hash(stdout),stderrSha256:hash(stderr),stdoutTruncated:stdout.length>4096,stderrTruncated:stderr.length>4096,childReturnedTerminal:true}
const rawPin=saveNew('launcher-package-official-archive-comparison-launch-raw-02.json',JSON.stringify(raw)+'\n')
console.log(JSON.stringify({review:reviewPin,raw:rawPin,actual:raw}))
if(actual.error||actual.status!==0||actual.signal!==null||stderr.length||raw.stdoutTruncated)process.exitCode=1
