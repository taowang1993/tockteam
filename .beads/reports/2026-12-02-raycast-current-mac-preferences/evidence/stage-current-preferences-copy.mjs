import assert from 'node:assert/strict'
import { execFile, execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { promisify } from 'node:util'

const root = import.meta.dirname
const repo = '/Users/taowang/projects/tockteam'
const product = 'c6c4b2d30f6f2b1e49de1e35a432516306ce0dfe'
const statePath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/live-execution-state.json'
const stateDigest = '793006a02c497d4235293b6d17872b1db4562d8dddf81174eaef6172973c50b3'
const helper = join(repo,'scripts/raycast-private-installation.mjs')
const reader = '/private/var/tmp/tockteam-ipad-current-release.noindex-0mmrWdI9/read-current-ipad-package.mjs'
const sha = data=>hash('sha256',data)
function read(path,digest) {
  assert.equal(realpathSync(path),path)
  const before=lstatSync(path,{bigint:true})
  assert.ok(before.isFile() && before.nlink===1n && before.uid===BigInt(process.getuid()),path)
  const bytes=readFileSync(path)
  const after=lstatSync(path,{bigint:true})
  for (const key of ['dev','ino','uid','mtimeNs','ctimeNs','size']) assert.equal(before[key],after[key],path)
  if (digest) assert.equal(sha(bytes),digest,path)
  return {bytes,pin:{path,bytes:bytes.length,sha256:sha(bytes)},json:()=>JSON.parse(bytes)}
}
const pinned = ref=>read(ref.path,ref.sha256)
function save(name,value) {
  const path=join(root,name)
  writeFileSync(path,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600,flush:true})
  return read(path).pin
}
const git=args=>execFileSync('/usr/bin/git',['--no-optional-locks',...args],{cwd:repo,timeout:15000,maxBuffer:1024*1024,encoding:'utf8'}).trim()
assert.deepEqual([git(['rev-parse','HEAD']),git(['rev-parse','refs/heads/codex/raycast-ime-search']),git(['status','--porcelain=v1','--untracked-files=all'])],
  ['e1d769e2272787424498f895c0530846eecdad81','aac2abd4f4b6ea643da311ebab47543743367be3',''])
const state=read(statePath,stateDigest).json()
assert.equal(state.guiLive,false)
const prior=state.currentPreferencesFallbackPreparationDD11
assert.deepEqual([prior.product,prior.appLaunched,prior.copyStaged,prior.approvalUsed,prior.copyClaimed],['dd11354723cf4b282018cb9ebcc55b3812a851d5',false,true,false,false])
const current=state.currentCombinedIpadFocusC6
assert.deepEqual([current.product,current.appLaunched,current.copyClaimed],[product,false,false])
const packageReference=current.package
const existing=[current.stage,state.currentNativeMenuSidecarC6.stage]
for (const ref of [prior.runner,prior.profile,prior.capture,prior.inspection,prior.guide,prior.package,prior.stage,packageReference,...existing]) pinned(ref)
read(helper,'940f12ec4b019598fb09f12802b7569adf9b2c4c83d73b692ca639f8cfffd722')
read(reader,'5869917ed3b70e3777c20721f2c470bffafcbdd54224309aef10a25eceab8ece')
const { createPrivateMacInstallation }=await import(helper)
const { readIsolatedOperatorPackage }=await import(reader)
const {record,pkg}=readIsolatedOperatorPackage(packageReference.path,packageReference.sha256)
assert.equal(record.target,product)
assert.deepEqual([pkg.asarSha256,pkg.bundle.sha256],
  ['4df1887345987f8b5bce5dd39386ef76ef101c6be58ce5c6de6679b14b416f0b','fe98cafe568c36cf0f13571f267dcffec2a1ef3f66d08d409b6362ea5bbbf395'])
const cache=join(repo,'.cache')
assert.equal(realpathSync(cache),cache)
assert.equal(statSync(cache).dev,statSync(pkg.privateApp).dev)
const outer=mkdtempSync(join(cache,'raycast-installed-proof.noindex-'))
const stat=lstatSync(outer)
assert.ok(stat.isDirectory() && stat.uid===process.getuid() && (stat.mode&0o777)===0o700)
const entry=save('preferences-stage-entry.json',{outer,dev:stat.dev,ino:stat.ino,uid:stat.uid,source:pkg.privateApp})
console.log(JSON.stringify({phase:'creating-closed-preferences-copy',entry}))
const copyBundle=async (from,to,signal)=>{
  assert.equal(from,pkg.privateApp)
  assert.equal(statSync(from).dev,statSync(dirname(to)).dev)
  await promisify(execFile)('/bin/cp',['-cRpP',from,to],{signal,timeout:240000})
}
const install=createPrivateMacInstallation({root:outer,source:pkg.privateApp,asarSha256:pkg.asarSha256,bundle:pkg.bundle,copyBundle})
let sealed=false
try {
  const completed=await install.install(AbortSignal.timeout(650000))
  assert.equal(completed.destination,install.destination)
  read(join(install.destination,'Contents/Resources/app.asar'),pkg.asarSha256)
  execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',install.destination],{cwd:repo,timeout:180000,maxBuffer:2*1024*1024})
  const prepared=await install.prepareForHandoff(AbortSignal.timeout(140000))
  sealed=true
  const receipt=pinned(prepared).json()
  assert.deepEqual([receipt.outer,receipt.source,receipt.installed.path,receipt.asarSha256,receipt.bundle],
    [outer,pkg.privateApp,install.destination,pkg.asarSha256,pkg.bundle])
  assert.equal(existsSync(join(dirname(prepared.path),'prepared-installation.claimed')),false)
  const reference=save('installation-reference.json',prepared)
  for (const ref of [prior.profile,prior.capture,prior.inspection,...existing]) pinned(ref)
  read(statePath,stateDigest)
  const staged=save('prepared-preferences-copy.json',{product,source:packageReference,sourceApp:pkg.privateApp,root:outer,app:install.destination,
    installation:reference,prepared,asar:pkg.asarSha256,bundle:pkg.bundle.sha256,deepStrictSignature:true,
    profile:prior.profile,existingPreparations:existing,appLaunched:false,copyClaimed:false,approvalUsed:false})
  console.log(JSON.stringify({phase:'closed-preferences-copy-staged',staged}))
} catch (error) {
  await install.settle()
  if (!sealed) await install.removeOwnedCopies()
  throw error
} finally {
  await install.settle()
}
