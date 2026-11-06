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



import { spawnSync as runGateProcess } from 'node:child_process'
const pins=[{"path":"/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs","bytes":46372,"sha256":"8c0f4e802287a9c3e2d2323150e96d08cd58d5f804db36c9ef0cc98f5de811ea","identity":{"dev":"16777234","ino":"499576965","uid":"501","mode":"33188","size":"46372","mtimeNs":"1793997065350508923","ctimeNs":"1793997065350508923"}},{"path":"/Users/taowang/projects/tockteam/scripts/raycast-native-owner-proof-scene.mjs","bytes":25262,"sha256":"5f8924fffb45ee9954f7b409ca6b2541abd6bf2806d8c2c3909ec8fe36cc0270","identity":{"dev":"16777234","ino":"525598603","uid":"501","mode":"33188","size":"25262","mtimeNs":"1793996643254680446","ctimeNs":"1793996643254680446"}},{"path":"/Users/taowang/projects/tockteam/scripts/raycast-native-quit-proof-scene.mjs","bytes":5800,"sha256":"b7f6bf03fb6c47f030e3e62647e08c4149a21c47bcdd7adc4c57ebfc923b4253","identity":{"dev":"16777234","ino":"525608370","uid":"501","mode":"33188","size":"5800","mtimeNs":"1793997032726672076","ctimeNs":"1793997032726672076"}},{"path":"/Users/taowang/projects/tockteam/scripts/raycast-native-quit-events.mjs","bytes":13967,"sha256":"b42c80d51d3fd799796d9956ff802c141c9b0dc300f68b6c9f2d71c879b3abc6","identity":{"dev":"16777234","ino":"525607676","uid":"501","mode":"33188","size":"13967","mtimeNs":"1793997129728309042","ctimeNs":"1793997129728309042"}},{"path":"/Users/taowang/projects/tockteam/scripts/raycast-native-quit-events.d.mts","bytes":1271,"sha256":"6f7feef09bb513e78097930c3efcfaa43c60553e6bfd9680080d8cee2ed0948e","identity":{"dev":"16777234","ino":"525607678","uid":"501","mode":"33188","size":"1271","mtimeNs":"1793996401388962275","ctimeNs":"1793996401388962275"}},{"path":"/Users/taowang/projects/tockteam/tests/raycast-native-owner-proof.test.ts","bytes":6680,"sha256":"977c1b85745e412cb7381d0dd58e44596ab1fab4ad46d55a0d501ac5dc9a4209","identity":{"dev":"16777234","ino":"525598535","uid":"501","mode":"33188","size":"6680","mtimeNs":"1793996521814208951","ctimeNs":"1793996521814208951"}},{"path":"/Users/taowang/projects/tockteam/tests/raycast-native-quit-proof.test.ts","bytes":1559,"sha256":"4b0db7a39f5dab1f5c204331c97b8b5ee15c3eb6b4ff51aa2672e7f2ec6208bd","identity":{"dev":"16777234","ino":"525607889","uid":"501","mode":"33188","size":"1559","mtimeNs":"1793996310076834626","ctimeNs":"1793996310076834626"}},{"path":"/Users/taowang/projects/tockteam/tests/raycast-native-quit-events.test.ts","bytes":13824,"sha256":"f65a839a5552d276c4f5cc0b0445c98b0889a0163c82ccd89846222ca1aca22a","identity":{"dev":"16777234","ino":"525607995","uid":"501","mode":"33188","size":"13824","mtimeNs":"1793997175365833554","ctimeNs":"1793997175365833554"}}],files=["tests/raycast-packaged-desktop-proof.test.ts","tests/raycast-native-artwork-proof.test.ts","tests/raycast-native-artwork-fixtures.test.ts","tests/raycast-native-artwork-pixels.test.ts","tests/raycast-native-owner-proof.test.ts","tests/raycast-native-quit-proof.test.ts","tests/raycast-native-quit-events.test.ts"]
const validate=()=>{for(const pin of pins){const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity)}}
validate()
const runs=[]
for(const [kind,args] of [['focused',['--test','--test-concurrency=1',...files]],['types',[join(repo,'node_modules/.pnpm/typescript@6.0.3/node_modules/typescript/bin/tsc'),'--noEmit','--pretty','false','--incremental','false']]]){
 const result=runGateProcess(process.execPath,args,{cwd:repo,env:process.env,encoding:'utf8',timeout:300000,maxBuffer:65536,stdio:['ignore','pipe','pipe']})
 const stdout=saveNew('native-quit-'+kind+'-01.log',result.stdout??''),stderr=saveNew('native-quit-'+kind+'-stderr-01.log',result.stderr??'')
 runs.push({kind,args,exitCode:result.status,signal:result.signal,error:result.error?String(result.error):null,stdout,stderr})
 console.log(JSON.stringify({phase:kind,exitCode:result.status,signal:result.signal,stdout,stderr}))
}
validate()
const receipt=saveNew('native-quit-focused-types-01.json',JSON.stringify({schema:'native-quit-source-gates/v1',files,pins,runs,appLaunchPerformed:false,nativeLoaded:false,wholeGoalComplete:false},null,2)+String.fromCharCode(10))
console.log(JSON.stringify({phase:'source-gates-complete',receipt}))
if(runs.some(run=>run.exitCode!==0||run.signal!==null||run.error))process.exitCode=1
