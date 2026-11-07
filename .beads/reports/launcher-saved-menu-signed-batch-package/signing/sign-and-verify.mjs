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




import {isAbsolute,relative} from 'node:path'
const config={"inspection":{"name":"saved-menu-product-package-static-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-product-package-static-02.json","bytes":36380,"sha256":"161a7b038b3fe2eb3d173b604483f019775cc341b4fd6fd10831c05a64989d10","identity":{"dev":"16777234","ino":"526213341","uid":"501","mode":"33152","size":"36380","mtimeNs":"1794064784356741262","ctimeNs":"1794064784356741262"}},"build":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-wbhx0j/build-result.json","bytes":2843,"sha256":"fe5809eb2a69876fafdebaa4e5faff27f2065970da84c1b9e64c3e7a51dd6726","identity":{"dev":"16777234","ino":"526213269","uid":"501","mode":"33152","size":"2843","mtimeNs":"1794064616503505118","ctimeNs":"1794064616503505118"}},"project":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-wbhx0j","head":"abe5f1e9dc9463a5e10118c7f60c66d1cc7aa12e"}
const same=(pin,limit=65536,retain=true)=>{
 const actual=checkedFile(pin.path,limit,retain)
 assert.equal(actual.sha256,pin.sha256)
 if(pin.identity)assert.deepEqual(actual.identity,pin.identity)
 return actual
}
const before=JSON.parse(same(config.inspection).content), build=JSON.parse(same(config.build).content)
assert.equal(git(['rev-parse','HEAD']).toString().trim(),config.head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
assert.equal(build.project,config.project)
assert.equal(before.app,join(config.project,'output/mac-arm64/TockTeam Desktop.app'))
assert.equal(before.executable,join(before.app,'Contents/MacOS/TockTeam Desktop'))
assert.equal(before.noExternalFileLinks,true)
assert.deepEqual(directoryPin(before.app),before.owner)
assert.throws(()=>lstatSync(join(config.project,'result.json')),{code:'ENOENT'})
const processPath=join(repo,'scripts/trusted-raycast-process.mjs'), fingerprintPath=join(repo,'scripts/raycast-private-bundle.mjs')
same({path:processPath,sha256:'81b814bbf45b58bf82347d9b59cfc24f9f6d2c439f7c14775db9d14a36be0993'})
same({path:fingerprintPath,sha256:'70de095ccf351904ae2990277c31760803309ba8de88ec1b322606c7ecc3656c'})
const {spawnOwnedChild,stopOwnedChild,hasOwnedChildRetired}=await import(pathToFileURL(processPath).href)
const {fingerprintMacBundle}=await import(pathToFileURL(fingerprintPath).href)
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',
  NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.equal(process.env.HOME,environment.HOME)
const checkPayload=()=>{
 const asar=same({path:before.asarPath,sha256:before.archive.sha256},128*1024*1024,false)
 const native=same({path:before.native.path,sha256:before.native.sha256},8*1024*1024,false)
 assert.deepEqual([asar.bytes,native.bytes],[before.archive.bytes,before.native.bytes])
}
const topology={files:0,directories:0,aliases:0,bytes:0}, links=new Map()
function checkSigningTree(path,depth) {
  assert.ok(depth<=50&&topology.files+topology.directories+topology.aliases<400000)
  const stat=lstatSync(path,{bigint:true})
  assert.equal(stat.uid,BigInt(process.getuid()))
  if(stat.isSymbolicLink()){
    const rel=relative(before.app,realpathSync(path))
    assert.ok(rel!=='..'&&!rel.startsWith('../')&&!isAbsolute(rel))
    topology.aliases++
  } else if(stat.isDirectory()) {
    topology.directories++
    for(const leaf of readdirSync(path).sort()) checkSigningTree(join(path,leaf),depth+1)
  } else {
    assert.ok(stat.isFile()&&stat.size>=0n)
    topology.files++;topology.bytes+=Number(stat.size)
    if(stat.nlink!==1n){
      const key=String(stat.dev)+':'+String(stat.ino), old=links.get(key)
      links.set(key,{paths:(old?.paths??0)+1,count:stat.nlink})
    }
  }
}
checkSigningTree(before.app,0)
assert.deepEqual(topology,before.topology)
for(const link of links.values())assert.equal(BigInt(link.paths),link.count)
checkPayload()
function security() {
 const output=execFileSync('/bin/ps',['-axo','comm='],{env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},timeout:5000,maxBuffer:1024*1024,encoding:'utf8'})
 assert.ok(!output.split('\n').some(row=>row.trim().split('/').at(-1)==='SecurityAgent'),'SecurityAgent appeared while signing')
}
async function codesign(label,args,deadline) {
  assert.deepEqual(directoryPin(before.app),before.owner)
  assert.equal(args.at(-1),before.app)
  security()
  const tool='/usr/bin/codesign', child=spawnOwnedChild(tool,args,{cwd:config.project,env:environment,
    detached:true,stdio:['ignore','pipe','pipe'],shell:false})
  const output={stdout:'',stderr:''}
  let deadlineTimer, watchTimer, abort, finished, failure
  const rejected=new Promise((_,reject)=>{abort=reject})
  const fail=error=>{failure??=error;abort(error)}
  const closed=new Promise((resolve,reject)=>{child.once('close',(code,signal)=>resolve({code,signal}));child.once('error',reject)})
  for(const key of ['stdout','stderr'])child[key].on('data',chunk=>{
    if(output[key].length+chunk.length>16384)fail(Error('Codesign output exceeds its bound'))
    else output[key]+=chunk.toString()
  })
  console.log(JSON.stringify({phase:label,pid:child.pid,ownedApp:before.app}))
  try {
    deadlineTimer=setTimeout(()=>fail(Error('Codesign operation exceeded its deadline')),deadline)
    watchTimer=setInterval(()=>{try{security()}catch(error){fail(error)}},1000)
    finished=await Promise.race([closed,rejected])
    if(failure)throw failure
  } finally {
    clearTimeout(deadlineTimer);clearInterval(watchTimer)
    await stopOwnedChild(child,250,true)
  }
  assert.equal(hasOwnedChildRetired(child,{group:true}),true)
  const row={label,tool,args,...finished,...output,ownedProcessTreeStopped:true}
  console.log(JSON.stringify(row))
  assert.deepEqual(finished,{code:0,signal:null},output.stderr)
  security()
  return row
}
const signing=await codesign('ad-hoc-sign-private-product-app',['--force','--deep','--sign','-','--timestamp=none',before.app],120000)
const verification=await codesign('verify-private-product-signature',['--verify','--deep','--strict',before.app],60000)
checkPayload()
const bundle=fingerprintMacBundle(before.app)
assert.equal(bundle.schemaVersion,1)
assert.equal(bundle.symlinks,topology.aliases)
assert.deepEqual(directoryPin(before.app),before.owner)
assert.equal(git(['rev-parse','HEAD']).toString().trim(),config.head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
const signingReceipt=saveNew('saved-menu-product-package-signing-01.json',JSON.stringify({
  schema:1,head:config.head,app:before.app,owner:before.owner,build:config.build,inspection:config.inspection,
  signing,verification,bundle,payloadUnchanged:true,containedAliases:topology.aliases,noExternalHardlinks:true,homePreserved:true,
  appLaunched:false,installed:false,wholeGoalComplete:false
},null,2)+'\n')
const resultPath=join(config.project,'result.json')
const result={built:true,launched:false,installed:false,work:config.project,executable:before.executable,privateApp:before.app,
  inspection:{appPath:before.asarPath,archive:{bytes:before.archive.bytes,sha256:before.archive.sha256},
    native:{path:before.native.path,bytes:before.native.bytes,sha256:before.native.sha256},main:before.main},
  bundle,homePreserved:true,adHoc:true,notarized:false,sourceBuildResult:config.build,sourceStaticInspection:config.inspection,
  signing:signingReceipt,signatureVerified:true,wholeGoalComplete:false}
const bytes=Buffer.from(JSON.stringify(result,null,2)+'\n'), fd=openSync(resultPath,'wx',0o600)
try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
const proof=checkedFile(resultPath,65536)
assert.equal(proof.sha256,hash(bytes))
console.log(JSON.stringify({packageProof:{path:resultPath,bytes:proof.bytes,sha256:proof.sha256,identity:proof.identity},
  signingReceipt,bundle,app:before.app,sourceHead:config.head}))
