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



import {readlinkSync} from 'node:fs'
const scopePin={"name":"descriptor-cache-setup-comparison-profile-scope-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-comparison-profile-scope-03.json","bytes":11757,"sha256":"d1b726c20692952327adc2a64b01c9dd3ecfbffe122ec0aa65afb5f777092db6","identity":{"dev":"16777234","ino":"525656141","uid":"501","mode":"33152","size":"11757","mtimeNs":"1794033050735823227","ctimeNs":"1794033050735823227"}}
const driverPath=join(work,'descriptor-cache-setup-comparison-profile-driver-03.mjs')
const rootGoPath=join(work,'descriptor-cache-setup-comparison-profile-root-go-03.json')
function pin(p,max=65536,retain=true){
 const f=checkedFile(p.path,max,retain)
 assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)
 return f
}
function same(a,b){
 for(const key of ['path','bytes','sha256'])assert.equal(a[key],b[key])
 assert.deepEqual(a.identity,b.identity)
}
const parse=p=>JSON.parse(pin(p).content)
const scope=parse(scopePin)
assert.equal(scope.schema,'bulk-policy-comparison-profile-scope/v1')
assert.equal(scope.target,'single-full-saved-menu-setup-bulk-policy-profile-03')
assert.equal(scope.launchAuthorizedByThisRecord,false)
assert.equal(scope.rootGoRequired,true)
assert.equal(process.cwd(),work);assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64')
assert.equal(process.getuid(),501);assert.deepEqual(Object.fromEntries(Object.entries(process.env)),scope.launch.parentEnv)
const first=checkedFile(rootGoPath,65536)
const rootPin={path:rootGoPath,bytes:first.bytes,sha256:first.sha256,identity:first.identity}
assert.equal(Number(rootPin.identity.mode),0o100600)
const go=JSON.parse(first.content)
assert.equal(go.schema,'bulk-policy-comparison-profile-root-go/v1')
assert.equal(go.decision,'GO_ONE_FULL_SAVED_MENU_PROFILE_ONLY')
assert.equal(go.head,scope.head);assert.equal(go.target,scope.target)
assert.equal(go.authorizedFullProfileRuns,1);assert.equal(go.noAutomaticRetry,true);assert.equal(go.wholeGoalComplete,false)
same(go.scope,scopePin);assert.equal(go.driver.path,driverPath);pin(go.driver);pin(scope.sourceChange);pin(scope.priorSourceReview)
const reviewed=parse(go.launchReview)
assert.equal(reviewed.decision,'GO_ONE_FULL_PROFILE_ONLY')
assert.equal(reviewed.currentHead,scope.head);assert.equal(reviewed.target,scope.target)
assert.equal(reviewed.priorFindingResolved,true);assert.equal(reviewed.preImportInputsVerified,true);assert.equal(reviewed.allThreeReferencesApplied,true);assert.equal(reviewed.materialFindingCount,0);assert.deepEqual(reviewed.findings,[])
same(reviewed.scopePin,scopePin);same(reviewed.wrapperPin,go.driver)
same(reviewed.stablePin,scope.stable);same(reviewed.overlayPin,scope.driverInputs)
const d=parse(scope.driverInputs), s=parse(scope.stable)
assert.equal(d.head,scope.head);assert.equal(s.head,scope.head);same(d.stable,scope.stable);same(d.revision,scope.sourceChange)
same(d.expected.parent,scope.parent);same(d.expected.child,scope.child);same(d.expected.workSource,scope.workSource)
assert.deepEqual(s.binaries,scope.binaries);same(s.node,scope.node)
const pkgs=parse(s.packageInputs)
assert.equal(pkgs.pins.length,46);assert.equal(pkgs.aliases.length,18)
assert.equal(s.original.length,95);assert.equal(d.pins.length,28)
for(const p of d.pins)pin(p)
const originals=new Map(s.original.map(p=>[p.path,p]))
for(const path of d.inheritedReferenced)pin(originals.get(path))
function verifyInputs(){
 pin(rootPin);pin(go.driver);pin(go.launchReview);pin(scope.sourceChange);pin(scope.priorSourceReview)
 pin(scopePin);pin(scope.stable);pin(scope.driverInputs)
 assert.deepEqual(directoryPin(work),scope.workDirectory)
 assert.deepEqual(directoryPin(join(repo,'.cache')),scope.cacheDirectory)
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head)
 assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
 for(const p of [...d.pins,...s.original,...pkgs.pins])pin(p)
 for(const p of s.metadata)pin(p,8*1024**2,false)
 for(const p of [s.packageInputs,s.packageGraph,s.ownerAst,s.ownerCandidate,s.ownerSourceGo,s.ownerCtorAdmission,
   s.workGreenAdmission,s.sourcePlan,s.nativeSmokeAdmission,d.derivedBounds,...s.hashProvenance])pin(p)
 for(const alias of pkgs.aliases){
  assert.deepEqual(full(lstatSync(alias.path,{bigint:true})),alias.identity)
  assert.equal(realpathSync(alias.path),alias.targetRoot)
  if(alias.link!==null)assert.equal(readlinkSync(alias.path),alias.link)
  for(const path of alias.missingEarlier)assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 }
 for(const directory of s.packageDirectories){
  assert.equal(realpathSync(directory.path),directory.path)
  assert.deepEqual(full(lstatSync(directory.path,{bigint:true})),directory.identity)
 }
 for(const artifact of Object.values(scope.binaries)){
  assert.deepEqual(directoryPin(dirname(artifact.path),true),artifact.parent)
  pin(artifact,128*1024,false)
 }
 pin(scope.node,256*1024**2,false)
}
assert.throws(()=>lstatSync(scope.directory),{code:'ENOENT'})
verifyInputs()
const {runBulkPolicyComparisonProfile}=await import(pathToFileURL(scope.parent.path).href)
console.log(JSON.stringify({event:'one-profile-authorized',head:scope.head,scopeSha256:scopePin.sha256,
 directory:scope.directory,parentPid:process.pid,performanceMeasured:false}))
const result=await runBulkPolicyComparisonProfile({scope,scopePath:scopePin.path,scopeSha256:scopePin.sha256,verifyInputs})
console.log(JSON.stringify({event:'one-profile-wrapper-result',head:scope.head,scopeSha256:scopePin.sha256,
 result,wholeGoalComplete:false,outerToolTerminalStillRequired:true}))
process.exitCode=result.successful?0:2
