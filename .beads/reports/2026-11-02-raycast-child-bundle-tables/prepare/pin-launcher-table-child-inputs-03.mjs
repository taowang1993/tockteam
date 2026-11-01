import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.argv[1], join(work, 'pin-launcher-table-child-inputs-03.mjs'))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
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



import { mkdirSync, opendirSync } from 'node:fs'
import { createRequire } from 'node:module'
const head='3f86e399a1162ba5dc47edd4674ef63a8b1db9cb'
const output=join(work,'launcher-table-child-inputs-01.noindex')
const maxSource=2*1024*1024
const git=(args,maxBuffer=65536)=>execFileSync('/usr/bin/git',args,{cwd:repo,maxBuffer,timeout:10000})
const repoGuard=()=>{assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)}
const noOutput=()=>assert.throws(()=>lstatSync(output),{code:'ENOENT'})
repoGuard();noOutput()
const parent=directoryPin(work)
const sourceNames=git(['ls-files','-z','--','src','scripts','plugins/shared','plugins/skins/src','assets','package.json','pnpm-lock.yaml','dsh-source.json','tsconfig.json']).toString('utf8').split('\0').filter(Boolean)
assert.ok(sourceNames.length>0&&sourceNames.length<=2048)
assert.equal(new Set(sourceNames).size,sourceNames.length)
const sources=[];let sourceBytes=0
for(const relativePath of sourceNames){
 assert.ok(!relativePath.startsWith('/')&&!relativePath.split('/').includes('..'))
 const path=join(repo,relativePath),f=checkedFile(path,maxSource,false)
 const blob=git(['show',head+':'+relativePath],maxSource+1)
 assert.equal(f.bytes,blob.length);assert.equal(f.sha256,hash(blob))
 sourceBytes+=f.bytes;assert.ok(sourceBytes<=256*1024*1024)
 sources.push({relativePath,path,bytes:f.bytes,sha256:f.sha256,identity:f.identity})
}
const artifacts=[{"id":"google-translate","path":"plugins/trusted-raycast/vendor/google-translate.tar","bytes":9031680,"sha256":"7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac"},{"id":"kaomoji-search","path":"plugins/trusted-raycast/vendor/kaomoji-search.tar","bytes":5118976,"sha256":"9b611940dc90e7ece19c370068d2eb087ea8d125613a034a70fbbb35390bc31f"},{"id":"can-i-use","path":"plugins/trusted-raycast/vendor/can-i-use.tar","bytes":5954048,"sha256":"0e23b06703ad85e91f9c6793c5de689204e9fe3bdb0fed3106a1324406bf3858"}].map(row=>{
 const path=join(repo,row.path),f=checkedFile(path,16*1024*1024,false)
 assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256)
 return {...row,path,identity:f.identity}
})
const runtimePath=join(repo,'.stage/node-runtime/bin/node'),nr=checkedFile(runtimePath,128*1024*1024,false)
assert.equal(nr.bytes,121911744);assert.equal(nr.sha256,'9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const runtime={path:runtimePath,bytes:nr.bytes,sha256:nr.sha256,identity:nr.identity}
const req=createRequire(join(repo,'package.json')),pkgPath=realpathSync(req.resolve('esbuild/package.json'))
const pkg=checkedFile(pkgPath,65536),meta=JSON.parse(pkg.content.toString('utf8'))
assert.equal(meta.version,'0.25.12')
const dependencyRequire=createRequire(pkgPath)
const toolSpecs=[
 {role:'package-json',path:pkgPath,max:65536},
 {role:'main-module',path:realpathSync(dependencyRequire.resolve('esbuild')),max:1024*1024},
 {role:'platform-binary',path:realpathSync(dependencyRequire.resolve('@esbuild/darwin-arm64/bin/esbuild')),max:32*1024*1024},
]
const toolchain=toolSpecs.map(row=>{const f=checkedFile(row.path,row.max,false);return{...row,bytes:f.bytes,sha256:f.sha256,identity:f.identity}})
const inputPins=[...sources,...artifacts,runtime,...toolchain]
function verifyInputs(){
 repoGuard()
 for(const row of inputPins){const f=checkedFile(row.path,row.bytes,false);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}
 repoGuard()
}
verifyInputs();noOutput();assert.deepEqual(directoryPin(work),parent)
mkdirSync(output,{mode:0o700})
const root=directoryPin(output,true)
function save(name,value){
 assert.match(name,/^(?:source-pins-[0-9]{3}|index)\.json$/u)
 const bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');assert.ok(bytes.length<=65536)
 assert.deepEqual(directoryPin(output,true),root)
 const path=join(output,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const fd=openSync(path,'wx',0o600),errors=[];let identity
 try{writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length===1)throw errors[0]
 if(errors.length>1)throw new AggregateError(errors,'Registry write and close failed',{cause:errors[0]})
 const f=checkedFile(path,65536);assert.ok(f.content.equals(bytes));assert.deepEqual(f.identity,identity)
 assert.deepEqual(directoryPin(output,true),root);assert.equal(Number(identity.mode)&0o777,0o600)
 return{name,path,bytes:f.bytes,sha256:f.sha256,identity}
}
const parts=[]
for(let start=0;start<sources.length;start+=32)parts.push(save('source-pins-'+String(parts.length+1).padStart(3,'0')+'.json',{head,firstIndex:start,rows:sources.slice(start,start+32)}))
const index=save('index.json',{
 schemaVersion:1,kind:'isolated-trusted-child-static-build-inputs',head,root,
 source:{count:sources.length,bytes:sourceBytes,parts},artifacts,runtime,
 esbuild:{version:meta.version,toolchain},
 bounds:{sourcePaths:2048,sourceFileBytes:maxSource,aggregateSourceBytes:256*1024*1024,metadataFileBytes:65536,rowsPerPart:32},
 effects:{nodeAndGitMetadataCommandsExecuted:true,stagedNodeUsedForThisMetadataScript:true,
 sourcePayloadsPersisted:false,transientGitBlobBufferBound:maxSource+1,
 artifactExtracted:false,esbuildImportedOrExecuted:false,extensionCodeExecuted:false,
 testsOrBuildsRun:false,completeDynamicRuntimeClosureClaimed:false,packageOriginAuthenticationEstablished:false,fullGoalComplete:false}
})
const metadata=[...parts,index]
for(const row of metadata){const f=checkedFile(row.path,65536);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}
const directory=opendirSync(output,{bufferSize:1}),names=[],errors=[]
try{for(;;){const entry=directory.readSync();if(entry===null)break;assert.ok(names.length<metadata.length);assert.ok(entry.isFile()&&!entry.isSymbolicLink());names.push(entry.name)}}catch(e){errors.push(e)}
try{directory.closeSync()}catch(e){errors.push(e)}
if(errors.length===1)throw errors[0]
if(errors.length>1)throw new AggregateError(errors,'Registry directory read and close failed',{cause:errors[0]})
assert.deepEqual(names.sort(),metadata.map(row=>row.name).sort())
verifyInputs()
for(const row of metadata){const f=checkedFile(row.path,65536);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}
assert.deepEqual(directoryPin(output,true),root);assert.deepEqual(directoryPin(work),parent)
console.log(JSON.stringify({directory:output,root,head,sourceCount:sources.length,sourceBytes,partCount:parts.length,index,
metadataFiles:metadata.length,metadataBytes:metadata.reduce((sum,row)=>sum+row.bytes,0),allInputPinsMatchedBeforeAndAfter:true,metadataOnly:true,buildsRun:false,fullGoalComplete:false}))
