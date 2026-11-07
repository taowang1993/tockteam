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




import {createRequire} from 'node:module'
import {isAbsolute, relative, resolve} from 'node:path'
import {readlinkSync} from 'node:fs'
const cfg={"head":"abe5f1e9dc9463a5e10118c7f60c66d1cc7aa12e","scope":{"name":"saved-menu-product-private-package-scope-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-product-private-package-scope-04.json","bytes":35641,"sha256":"001532c4e5696683d1589b0904725a3887460f96695d2849f4aed1cc16d8ab10","identity":{"dev":"16777234","ino":"525917655","uid":"501","mode":"33152","size":"35641","mtimeNs":"1794064338959689670","ctimeNs":"1794064338959689670"}},"build":{"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-wbhx0j/build-result.json","bytes":2843,"sha256":"fe5809eb2a69876fafdebaa4e5faff27f2065970da84c1b9e64c3e7a51dd6726","identity":{"dev":"16777234","ino":"526213269","uid":"501","mode":"33152","size":"2843","mtimeNs":"1794064616503505118","ctimeNs":"1794064616503505118"}},"previousStatic":{"path":"/Users/taowang/projects/tockteam/.beads/reports/2026-11-06-raycast-native-addon-package/receipts/launcher-native-package-static-inspection-01.json","sha256":"f66eb8e10f0ff840635714057b7a29089e4f2de6e69e71bbe29c6d3d093c226b"}}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'')
const pinned=(pin,limit=65536,retain=true)=>{
  const actual=checkedFile(pin.path,limit,retain)
  assert.equal(actual.sha256,pin.sha256)
  if(pin.identity)assert.deepEqual(actual.identity,pin.identity)
  return actual
}
const result=JSON.parse(pinned(cfg.build).content), scope=JSON.parse(pinned(cfg.scope).content)
assert.equal(result.builderSucceeded,true)
assert.deepEqual(result.closeResult,{code:0,signal:null})
assert.equal(result.ownedProcessTreeStopped,true)
assert.equal(result.output,scope.output)
const accepted=JSON.parse(pinned(cfg.previousStatic).content)
assert.equal(accepted.firstPartyArchiveFiles.length,152)
const app=join(scope.output,'mac-arm64','TockTeam Desktop.app')
assert.equal(realpathSync(app),app)
const owner=directoryPin(app), resources=join(app,'Contents/Resources'), asarPath=join(resources,'app.asar')
const executable=join(app,'Contents/MacOS/TockTeam Desktop'), plistPath=join(app,'Contents/Info.plist')
const archive=checkedFile(asarPath,128*1024*1024,false), info=checkedFile(plistPath,65536)
const plist=JSON.parse(execFileSync('/usr/bin/plutil',['-convert','json','-o','-',plistPath],{
  env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},timeout:5000,maxBuffer:65536
}))
assert.equal(plist.CFBundleIdentifier,'ai.deepseek.tockteam-desktop')
assert.equal(plist.CFBundleShortVersionString,'0.1.14')
assert.equal(plist.CFBundleExecutable,'TockTeam Desktop')
assert.deepEqual(plist.CFBundleURLTypes.flatMap(value=>value.CFBundleURLSchemes).sort(),['tockteam','tocktutor'])
assert.equal(checkedFile(plistPath,65536).sha256,info.sha256)
const fileType=execFileSync('/usr/bin/file',['-b',executable],{
  env:{PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},timeout:5000,maxBuffer:8192,encoding:'utf8'
}).trim()
assert.equal(fileType,'Mach-O 64-bit executable arm64')
const asarRoot=join(work,'launcher-private-dependencies-v2-6e458cc6/payload/node_modules/.pnpm/@electron+asar@3.4.1/node_modules/@electron/asar/lib')
pinned({path:join(asarRoot,'asar.js'),sha256:'91e89e96324626b140f3e897dffaca6e3cbb1135c4192ce6ceaa0e84af4ba152'})
pinned({path:join(asarRoot,'disk.js'),sha256:'849ea3eebaf945978a48ae1f08d429d235430f4f8cc94486d124755a7fa379bb'})
const hdr=Buffer.alloc(8), fd=openSync(asarPath,constants.O_RDONLY|constants.O_NOFOLLOW)
try {
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),archive.identity)
  assert.equal(readSync(fd,hdr,0,8,0),8)
  assert.equal(hdr.readUInt32LE(0),4)
  assert.ok(hdr.readUInt32LE(4)<4*1024*1024)
} finally{closeSync(fd)}
const {getRawHeader,statFile,extractFile}=createRequire(join(repo,'package.json'))(join(asarRoot,'asar.js'))
const header=getRawHeader(asarPath)
const asarHeaderSha256=hash(header.headerString)
assert.equal(plist.ElectronAsarIntegrity['Resources/app.asar'].hash,asarHeaderSha256)
const replacements=new Map([['dist/main.js',scope.productInputs.main[0]],['dist/user-raycast/menu-native.node',scope.productInputs.native]])
const rows=accepted.firstPartyArchiveFiles.map(prior=>{
  const replacement=replacements.get(prior.path)??prior
  const file=statFile(asarPath,prior.path,false)
  assert.ok(file&&Number.isSafeInteger(file.size)&&file.size>=0&&file.size<=16*1024*1024)
  const bytes=extractFile(asarPath,prior.path,false), digest=hash(bytes)
  assert.deepEqual([bytes.length,digest],[replacement.bytes,replacement.sha256])
  assert.equal(file.size,bytes.length)
  if(prior.path!=='package.json')assert.equal(Boolean(file.unpacked),prior.unpacked)
  if(file.integrity)assert.equal(file.integrity.hash,digest)
  return {path:prior.path,bytes:bytes.length,sha256:digest,unpacked:Boolean(file.unpacked)}
})
const extra=accepted.extraResources.map(prior=>{
  const target=pinned({path:join(resources,prior.path),sha256:prior.sha256},65536,false)
  assert.equal(target.bytes,prior.bytes);return prior
})
const nodePath=join(resources,'node-runtime/bin/node')
const node=pinned({path:nodePath,sha256:scope.prerequisites.privateNode.sha256},128*1024*1024,false)
assert.equal(node.bytes,scope.prerequisites.privateNode.bytes)
const nativePath=join(resources,'app.asar.unpacked','dist/user-raycast/menu-native.node')
const native=pinned({path:nativePath,sha256:scope.productInputs.native.sha256},8*1024*1024,false)
assert.equal(native.bytes,scope.productInputs.native.bytes)
assert.deepEqual(checkedFile(asarPath,128*1024*1024,false).identity,archive.identity)
assert.deepEqual(directoryPin(app),owner)

// Inspect every path before an ad-hoc signing step can touch this app.
const topology={files:0,directories:0,aliases:0,bytes:0}
const multipleLinks=new Map()
function walk(path, depth) {
  assert.ok(depth<=50&&topology.files+topology.directories+topology.aliases<400000)
  const stat=lstatSync(path,{bigint:true})
  assert.equal(stat.uid,BigInt(process.getuid()))
  if (stat.isSymbolicLink()) {
    const target=realpathSync(path), rel=relative(app,target)
    assert.ok(rel!=='..'&&!rel.startsWith('../')&&!isAbsolute(rel),'App alias escapes the signing scope')
    topology.aliases++
  } else if (stat.isDirectory()) {
    topology.directories++
    for(const name of readdirSync(path).sort()) walk(join(path,name),depth+1)
  } else {
    assert.ok(stat.isFile()&&stat.size>=0n)
    if(stat.size>=160n*1024n*1024n) {
      const expected={"path":"/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-wbhx0j/output/mac-arm64/TockTeam Desktop.app/Contents/Frameworks/Electron Framework.framework/Versions/A/Electron Framework","bytes":182768480,"identity":{"dev":"16777234","ino":"525920203","uid":"501","mode":"33261","size":"182768480","mtimeNs":"1794064574605896902","ctimeNs":"1794064574606059446"}}
      assert.deepEqual([path,Number(stat.size),full(stat)],[expected.path,expected.bytes,expected.identity])
    }
    topology.files++;topology.bytes+=Number(stat.size)
    assert.ok(topology.bytes<5*1024**3)
    if(stat.nlink!==1n) {
      const key=String(stat.dev)+':'+String(stat.ino), prior=multipleLinks.get(key)
      multipleLinks.set(key,{count:(prior?.count??0)+1,links:stat.nlink})
    }
  }
}
walk(app,0)
for(const value of multipleLinks.values()) assert.equal(BigInt(value.count),value.links,'App file has a link outside the signing scope')
assert.ok(topology.aliases>0)
assert.deepEqual(directoryPin(app),owner)
const record=saveNew('saved-menu-product-package-static-02.json',JSON.stringify({
  schema:1,head:cfg.head,scope:cfg.scope,build:cfg.build,app,owner,executable,fileType,asarPath,
  archive:{bytes:archive.bytes,sha256:archive.sha256,identity:archive.identity,headerSha256:asarHeaderSha256},
  native:{path:nativePath,bytes:native.bytes,sha256:native.sha256,identity:native.identity},
  main:rows.find(row=>row.path==='dist/main.js'),firstPartyArchiveFiles:rows,extraResources:extra,
  node:{path:nodePath,bytes:node.bytes,sha256:node.sha256},topology,noExternalFileLinks:true,
  bundleIdentifier:plist.CFBundleIdentifier,version:plist.CFBundleShortVersionString,
  appLaunched:false,explicitSigningPerformed:false,wholeGoalComplete:false,
},null,2)+'\n')
console.log(JSON.stringify({record,app,owner,executable,asarPath,archive:{bytes:archive.bytes,sha256:archive.sha256,headerSha256:asarHeaderSha256},native:{path:nativePath,sha256:native.sha256,bytes:native.bytes},topology}))
