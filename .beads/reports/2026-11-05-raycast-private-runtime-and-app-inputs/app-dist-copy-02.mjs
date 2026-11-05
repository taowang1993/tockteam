import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync, mkdirSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo='/Users/taowang/projects/tockteam',work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.ok(cfg&&cfg.review,'A review-bound cfg is required')
assert.equal(process.argv.length,1)
assert.equal(process.execPath,join(repo,'.stage/node-runtime/bin/node'))
assert.equal(process.version,'v24.20.0');assert.equal(process.versions.modules,'137')
assert.equal(process.versions.v8,'13.6.233.17-node.53');assert.deepEqual(process.execArgv,['--input-type=module'])
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
const helperName='saved-menu-snapshot-custody-prepare.mjs',helperPath=join(work,helperName)
const helperSha='ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity=()=>{
 assert.equal(realpathSync(work),work)
 const stat=lstatSync(work,{bigint:true})
 assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid())&&(Number(stat.mode)&0o022)===0)
 return Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(stat[key])]))
}
const bootstrapFolder=folderIdentity()
function bootstrapHelper(){
 assert.deepEqual(folderIdentity(),bootstrapFolder);assert.equal(realpathSync(helperPath),helperPath)
 const before=lstatSync(helperPath,{bigint:true})
 assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===BigInt(process.getuid())&&(Number(before.mode)&0o022)===0)
 assert.equal(before.size,12476n)
 const identity=full(before),fd=openSync(helperPath,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[]
 try{
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity)
  const buffer=Buffer.alloc(12477);let total=0
  while(total<buffer.length){const count=readSync(fd,buffer,total,buffer.length-total,null);if(count===0)break;total+=count}
  assert.equal(total,12476);assert.equal(hash(buffer.subarray(0,total)),helperSha)
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);assert.deepEqual(full(lstatSync(helperPath,{bigint:true})),identity);assert.deepEqual(folderIdentity(),bootstrapFolder)
 }catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Helper preflight and close failed',{cause:errors[0]})
 return identity
}
const helperIdentity=bootstrapHelper()
const {checkedFile,directoryPin}=await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(),helperIdentity)
function saveNew(name,content){
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name);assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[];let identity
 try{writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Receipt create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.equal(saved.bytes,bytes.length);assert.equal(saved.sha256,hash(bytes));assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}
function own(pin){
 assert.equal(dirname(pin.path),work);assert.equal(basename(pin.path),pin.name)
 const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f
}
function readOwnAbsolute(pin){
 const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity)
 return {content:f.content,identity:f.identity,bytes:f.bytes,sha256:f.sha256}
}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const started=process.hrtime.bigint(),cutoff=started+600000000000n
function deadline(){assert.ok(process.hrtime.bigint()<cutoff,'Private app dist copy exceeded ten-minute window')}
function runtimeGuard(){deadline();assert.deepEqual({...process.env},environment);assert.equal(process.arch,'arm64');assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeIdentity);assert.deepEqual(folderIdentity(),bootstrapFolder)}
const scope=JSON.parse(own(cfg.scope).content),codeBefore=own(cfg.code),review=JSON.parse(own(cfg.review).content)
assert.equal(review.schema,'private-app-dist-copy-review/v1');assert.deepEqual(review.scope,cfg.scope);assert.deepEqual(review.code,cfg.code)
assert.deepEqual(review.perspectives,['code simplification','security and hardening','performance optimization'])
assert.equal(review.materialFindings,0);assert.equal(review.appDistCopyGo,true);assert.equal(review.actualPackageOwnerGo,false)
assert.equal(scope.head,cfg.expectedHead);assert.equal(scope.head,'e41b8d176a95b7b7547ce7a5ee65ca0495ec3f37');assert.equal(scope.authority.appDistCopyGo,false);assert.equal(scope.authority.actualPackageOwnerGo,false)
assert.equal(scope.authority.appInputComplete,false);assert.equal(scope.authority.wholeGoalComplete,false)
const nodePortsPin=Object.values(scope.modules).find(pin=>pin.name==='launcher-build-tree-node-ports-01.mjs')
const treeVerifierPin=Object.values(scope.modules).find(pin=>pin.name==='launcher-build-tree-verifier-01.mjs')
const copierPin=Object.values(scope.modules).find(pin=>pin.name==='launcher-package-runtime-file-copy-01.mjs')
assert.ok(nodePortsPin&&treeVerifierPin&&copierPin)
for(const pin of [nodePortsPin,treeVerifierPin,copierPin])own(pin)
const {createNodeInventoryPorts}=await import(pathToFileURL(nodePortsPin.path).href)
const {createInventoryTreeVerifier}=await import(pathToFileURL(treeVerifierPin.path).href)
const {copyPinnedRuntimeFile}=await import(pathToFileURL(copierPin.path).href)
const identityKeys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const same=(a,b,label)=>assert.deepEqual(a,b,label)
function checkFile(pin,max=65536){const f=checkedFile(pin.path,max);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const runtimePin=checkFile(scope.historicalRepoIdentitySource)
const runtimeScope=JSON.parse(runtimePin.content)
const historicalRepo=runtimeScope.knownSourceDirectories.find(row=>row.path==='.')
assert.ok(historicalRepo);same(historicalRepo.identity,scope.source.repoIdentity,'Historical repository identity differs')
const sourceArtifact=readOwnAbsolute(scope.source.outputsArtifact)
const sourceArtifactIdentity=sourceArtifact.identity
const outputs=JSON.parse(sourceArtifact.content)
assert.equal(outputs.schema,'launcher-owned-cpu-build-outputs/v1');assert.equal(outputs.head,scope.source.acceptedCpuHead)
assert.deepEqual(outputs.dist,scope.source.expected)
assert.ok(Array.isArray(outputs.outputs));assert.equal(outputs.outputs.length,225)
assert.deepEqual(outputs.outputs[0],{path:'dist',directory:true,mode:16877})
const startedPin=scope.destination.startedArtifact,startedArtifact=JSON.parse(own(startedPin).content)
assert.equal(startedArtifact.schema,'private-application-started/v1')
assert.equal(startedArtifact.root,scope.destination.root);assert.equal(startedArtifact.app,scope.destination.app)
same(startedArtifact.rootIdentity,scope.destination.rootIdentity,'App root pin differs');same(startedArtifact.appIdentity,scope.destination.appIdentity,'App directory pin differs')
same(startedArtifact.owner,scope.destination.owner,'Owner pin differs');same(startedArtifact.manifest,scope.destination.manifest,'Manifest pin differs')
const root=scope.destination.root,app=scope.destination.app,owner=scope.destination.owner,manifest=scope.destination.manifest
assert.equal(dirname(app),root);assert.equal(owner.path,join(root,'owner.json'));assert.equal(manifest.path,join(app,'package.json'))
assert.equal(realpathSync(root),root);assert.equal(realpathSync(app),app)
same(full(lstatSync(root,{bigint:true})),scope.destination.rootIdentity,'Existing app root changed')
same(full(lstatSync(app,{bigint:true})),scope.destination.appIdentity,'Existing app directory changed before copy')
assert.deepEqual(readdirSync(root).sort(),scope.destination.expectedInitialRootNames)
assert.deepEqual(readdirSync(app).sort(),scope.destination.expectedInitialAppNames)
checkFile(owner);checkFile(manifest)
assert.equal(owner.identity.uid,String(process.getuid()));assert.equal(manifest.identity.uid,String(process.getuid()))
assert.equal(scope.source.repo,repo);const repoPin=scope.source.repoIdentity,distPath=scope.source.distPath
assert.equal(realpathSync(repo),repo);same(full(lstatSync(repo,{bigint:true})),repoPin,'Historical source repository changed')
assert.equal(nodePortsPin.sha256,'1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206')
assert.equal(treeVerifierPin.sha256,'58d3255aff0746d5c4396b4f040eeafa5d1b94491ddb4d8ee74440b8f2736630')
assert.equal(copierPin.sha256,'bc18022a9be63fffb8a0c30e7e2cb852ba4c527429c26d6aa5264311777b776d')
const resultName=scope.copy.resultName,failureName=scope.copy.failureName,startedName=scope.copy.startedName
for(const name of [resultName,failureName,startedName])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
let appCurrent=scope.destination.appIdentity,rootCurrent=scope.destination.rootIdentity,distCreated=false,phase='preflight'
const sourceIds=new Map(),destinationIds=new Map(),sourceRepo=scope.source.repo,appRoot=scope.destination.app
let sourceVerification=null,destinationVerification=null,copyStarted=null
const operations={sourceEntries:0,sourceBytesHashed:0,copiedFiles:0,copiedBytes:0,destinationBytesHashed:0,createdDirectories:0,sourceIdentityChecks:0,destinationIdentityChecks:0}
function sourceParentChain(relative){
 assert.ok(relative==='dist'||relative.startsWith('dist/'))
 const parts=relative.split('/'),paths=[]
 for(let i=1;i<=parts.length;i++)paths.push(parts.slice(0,i).join('/'))
 return paths
}
function guardSourceAncestors(relative){
 deadline();operations.sourceIdentityChecks++
 same(full(lstatSync(sourceRepo,{bigint:true})),repoPin,'Original repository ancestor changed')
 for(const path of sourceParentChain(relative)){
  const expected=sourceIds.get(path)
  if(expected){const stat=lstatSync(join(repo,path),{bigint:true});assert.ok(!stat.isSymbolicLink());same(full(stat),expected,'Original dist ancestor changed: '+path)}
 }
}
function cachedSourceStat(relative,ports){
 guardSourceAncestors(relative)
 const id=ports.stat(relative),previous=sourceIds.get(relative)
 if(previous)same(id,previous,'Original output metadata changed: '+relative)
 else sourceIds.set(relative,id)
 const mode=Number(id.mode);assert.equal(id.uid,String(process.getuid()));assert.ok((mode&0o170000)===0o040000||(mode&0o170000)===0o100000)
 return id
}
function makeSourceVerifier(){
 assert.equal(realpathSync(distPath),distPath)
 const basePorts=createNodeInventoryPorts(repo),ports={...basePorts,stat(relative){return cachedSourceStat(relative,basePorts)}}
 const verifier=createInventoryTreeVerifier(ports,{root:'dist',uid:process.getuid(),expectedEntries:scope.source.expected.entries,expectedFiles:scope.source.expected.files,expectedDirectories:scope.source.expected.directories,expectedSymlinks:scope.source.expected.symlinks,expectedFileBytes:scope.source.expected.fileBytes})
 return {verifier,ports}
}
function canonicalPath(path){return realpathSync(path)===path}
function guardOwnRoots(){
 deadline();operations.destinationIdentityChecks++
 assert.ok(canonicalPath(root)&&canonicalPath(app))
 same(full(lstatSync(root,{bigint:true})),rootCurrent,'Private app owner root changed')
 same(full(lstatSync(app,{bigint:true})),appCurrent,'Private app directory changed')
}
function destPath(relative){return join(app,relative)}
function destChain(relative){
 assert.ok(relative==='dist'||relative.startsWith('dist/'))
 const parts=relative.split('/'),paths=[]
 for(let i=1;i<=parts.length;i++)paths.push(parts.slice(0,i).join('/'))
 return paths
}
function guardDestinationParent(parentRelative,relaxImmediate=false,destinationPath){
 guardOwnRoots()
 const chain=parentRelative===''?[]:destChain(parentRelative)
 for(let i=0;i<chain.length;i++){
  const relative=chain[i],expected=destinationIds.get(relative);assert.ok(expected,'Missing created destination ancestor '+relative)
  const stat=lstatSync(destPath(relative),{bigint:true})
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid())&&(Number(stat.mode)&0o022)===0)
  const immediate=i===chain.length-1
  let mayRelax=false
  if(immediate&&relaxImmediate&&destinationPath){try{const child=lstatSync(destinationPath,{bigint:true});mayRelax=child.isFile()&&!child.isSymbolicLink()&&child.uid===BigInt(process.getuid())}catch(error){if(error.code!=='ENOENT')throw error}}
  same(mayRelax?Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,String(stat[k])])):full(stat),mayRelax?Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,expected[k]])):expected,'Destination ancestor changed: '+relative)
 }
 if(parentRelative==='')same(appCurrent,full(lstatSync(app,{bigint:true})),'Existing app parent changed')
}
function advanceOwnMkdir(relative,parentRelative){
 const parentPath=parentRelative===''?app:destPath(parentRelative),parentExpected=parentRelative===''?appCurrent:destinationIds.get(parentRelative)
 const parentStat=lstatSync(parentPath,{bigint:true});same(Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,String(parentStat[k])])),Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,parentExpected[k]])),'Created directory parent inode changed')
 const id=full(parentStat)
 if(parentRelative==='')appCurrent=id;else destinationIds.set(parentRelative,id)
 const path=destPath(relative),stat=lstatSync(path,{bigint:true}),child=full(stat)
 assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid()))
 destinationIds.set(relative,child);operations.createdDirectories++
}
function syncDirectory(path,identity){
 const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
 try{same(full(fstatSync(fd,{bigint:true})),identity,'Directory identity changed before sync');fsyncSync(fd)}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Directory sync or close failed')
 same(full(lstatSync(path,{bigint:true})),identity,'Directory identity changed after sync')
}
function runTreeVerifier(base,expectedRows,expected,identityMap,sourceSide){
 const raw=createNodeInventoryPorts(base)
 function verifyStat(relative){
  if(sourceSide)guardSourceAncestors(relative);else{
   guardOwnRoots()
   for(const parent of destChain(relative).slice(0,-1)){const id=identityMap.get(parent);assert.ok(id);same(full(lstatSync(destPath(parent),{bigint:true})),id,'Destination ancestor changed: '+parent)}
  }
  const id=raw.stat(relative),known=identityMap.get(relative)
  if(known)same(id,known,(sourceSide?'Source':'Destination')+' identity changed: '+relative)
  else identityMap.set(relative,id)
  const path=join(base,relative),st=lstatSync(path,{bigint:true})
  assert.ok(!st.isSymbolicLink()&&st.uid===BigInt(process.getuid()))
  if(!sourceSide&&(Number(st.mode)&0o170000)===0o100000)assert.equal(st.nlink,1n,'Destination file link count differs')
  return id
 }
 const ports={...raw,stat:verifyStat}
 const verifier=createInventoryTreeVerifier(ports,{root:'dist',uid:process.getuid(),expectedEntries:expected.entries,expectedFiles:expected.files,expectedDirectories:expected.directories,expectedSymlinks:expected.symlinks,expectedFileBytes:expected.fileBytes})
 for(const row of expectedRows)verifier.consume(row)
 const finished=verifier.finish(),verified=verifier.verifyPostRead()
 assert.equal(verified.postReadVerified,true)
 if(sourceSide)assert.equal(verified.metadataSha256,expected.metadataSha256)
 return verified
}
try{
 runtimeGuard();assert.equal(scope.source.outputsArtifact.path,'/Users/taowang/projects/tockteam/.beads/reports/2026-11-02-raycast-reviewed-source-cpu-build/actual/outputs.json')
 assert.equal(sourceArtifact.bytes,35153);assert.equal(sourceArtifact.sha256,'5b63690a3957c052193940f10377c5079f9cd60bae4fcae052788b935fed6450')
 assert.equal(outputs.dist.metadataSha256,'ab57f124afe2092fbe417b98754331e0910789c2115c44b77e526f941a8d38b6')
 assert.equal(sourceIds.size,0);assert.equal(destinationIds.size,0)
 copyStarted=saveNew(startedName,JSON.stringify({schema:'private-app-dist-copy-started/v1',scope:cfg.scope,code:cfg.code,review:cfg.review,sourceArtifact:scope.source.outputsArtifact,root,app,rootIdentity:rootCurrent,appIdentity:appCurrent,startedAt:new Date().toISOString(),privateAppDistCopyOnly:true,appInputComplete:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
 phase='authenticate-and-hash-accepted-dist-source';runtimeGuard()
 const {verifier:sourceVerifier}=makeSourceVerifier()
 for(const row of outputs.outputs){deadline();sourceVerifier.consume(row);operations.sourceEntries++}
 const sourceFinished=sourceVerifier.finish(),sourceVerified=sourceVerifier.verifyPostRead()
 assert.equal(sourceVerified.postReadVerified,true);assert.equal(sourceFinished.metadataSha256,scope.source.expected.metadataSha256);assert.equal(sourceVerified.metadataSha256,scope.source.expected.metadataSha256)
 assert.equal(sourceIds.size,225);assert.equal(sourceVerified.entries,225);assert.equal(sourceVerified.files,207);assert.equal(sourceVerified.directories,18);assert.equal(sourceVerified.symlinks,0);assert.equal(sourceVerified.fileBytes,66656576)
 operations.sourceBytesHashed=sourceVerified.fileBytes
 const artifactAfter=readOwnAbsolute(scope.source.outputsArtifact);same(artifactAfter.identity,sourceArtifactIdentity,'Accepted outputs artifact changed during source read')
 checkFile(owner);checkFile(manifest);same(full(lstatSync(root,{bigint:true})),rootCurrent,'Private app root changed before destination write')
 assert.deepEqual(readdirSync(root).sort(),scope.destination.expectedInitialRootNames);assert.deepEqual(readdirSync(app).sort(),scope.destination.expectedInitialAppNames)
 phase='copy-accepted-dist-into-existing-app';runtimeGuard()
 for(const row of outputs.outputs){
  deadline();const relative=row.path
  assert.ok(relative==='dist'||relative.startsWith('dist/'))
  if(row.directory){
   const sourceIdentity=sourceIds.get(relative);assert.ok(sourceIdentity);guardSourceAncestors(relative);same(full(lstatSync(join(repo,relative),{bigint:true})),sourceIdentity,'Original directory changed before mkdir')
   const parent=dirname(relative)==='.'?'':dirname(relative),parentPath=parent===''?app:destPath(parent)
   guardDestinationParent(parent)
   const target=destPath(relative);assert.throws(()=>lstatSync(target),{code:'ENOENT'})
   mkdirSync(target,{mode:row.mode&0o777});advanceOwnMkdir(relative,parent)
   const id=destinationIds.get(relative);assert.equal(Number(id.mode),row.mode)
  }else{
   const sourceIdentity=sourceIds.get(relative);assert.ok(sourceIdentity)
   const parent=dirname(relative)==='.'?'':dirname(relative),target=destPath(relative)
   guardSourceAncestors(parent);same(full(lstatSync(join(repo,relative),{bigint:true})),sourceIdentity,'Original file changed before copy')
   guardDestinationParent(parent,false,target);assert.throws(()=>lstatSync(target),{code:'ENOENT'})
   const source={path:join(repo,relative),bytes:row.bytes,sha256:row.sha256,identity:sourceIdentity}
   const parentIdentity=parent===''?appCurrent:destinationIds.get(parent);assert.ok(parentIdentity)
   const destination={path:target,mode:row.mode,parentIdentity}
   const copied=copyPinnedRuntimeFile({source,destination,guardSource:()=>guardSourceAncestors(parent),guardDestination:()=>guardDestinationParent(parent,true,target)})
   if(parent==='')appCurrent=copied.parentIdentity;else destinationIds.set(parent,copied.parentIdentity)
   assert.equal(copied.receipt.status,'copied');assert.equal(copied.source.sha256,row.sha256);assert.equal(copied.copied.bytes,row.bytes)
   const destStat=lstatSync(target,{bigint:true}),destIdentity=full(destStat)
   assert.ok(destStat.isFile()&&!destStat.isSymbolicLink()&&destStat.uid===BigInt(process.getuid()));assert.equal(destStat.nlink,1n)
   destinationIds.set(relative,destIdentity);operations.copiedFiles++;operations.copiedBytes+=row.bytes
  }
 }
 runtimeGuard();assert.equal(operations.copiedFiles,207);assert.equal(operations.copiedBytes,66656576);assert.equal(destinationIds.size,225)
 assert.deepEqual(readdirSync(root).sort(),scope.destination.expectedFinalRootNames);assert.deepEqual(readdirSync(app).sort(),scope.destination.expectedFinalAppNames)
 checkFile(owner);checkFile(manifest)
 phase='sync-new-dist-directories';runtimeGuard()
 for(const [relative,id]of destinationIds){deadline();if((Number(id.mode)&0o170000)===0o040000)syncDirectory(destPath(relative),id)}
 syncDirectory(app,appCurrent)
 phase='independently-hash-and-verify-complete-destination';runtimeGuard()
 destinationVerification=runTreeVerifier(app,outputs.outputs,scope.source.expected,destinationIds,false)
 operations.destinationBytesHashed=destinationVerification.fileBytes
 assert.equal(destinationVerification.files,207);assert.equal(destinationVerification.directories,18);assert.equal(destinationVerification.fileBytes,66656576)
 checkFile(owner);checkFile(manifest);same(full(lstatSync(root,{bigint:true})),rootCurrent,'Private app root changed during dist copy')
 same(full(lstatSync(app,{bigint:true})),appCurrent,'Private app directory changed during dist copy')
 assert.deepEqual(readdirSync(root).sort(),scope.destination.expectedFinalRootNames);assert.deepEqual(readdirSync(app).sort(),scope.destination.expectedFinalAppNames)
 own(cfg.code);own(cfg.scope);own(cfg.review);deadline()
 const result={schema:'private-app-dist-copy-result/v1',head:scope.head,scope:cfg.scope,code:cfg.code,review:cfg.review,started:copyStarted,root,app,rootIdentity:rootCurrent,appIdentity:appCurrent,owner,manifest,counts:{entries:destinationVerification.entries,files:destinationVerification.files,directories:destinationVerification.directories,symlinks:destinationVerification.symlinks,bytes:destinationVerification.fileBytes},sourceMetadataSha256:sourceVerified.metadataSha256,destinationMetadataSha256:destinationVerification.metadataSha256,sourcePostReadVerified:sourceVerified.postReadVerified,destinationPostReadVerified:destinationVerification.postReadVerified,sourceBytesHashed:operations.sourceBytesHashed,destinationBytesHashed:operations.destinationBytesHashed,copyOperations:operations,ownerAndManifestUnchanged:true,exactAppNamespaceVerified:true,allDestinationFilesIndependentlyWholeHashed:true,allNewDirectoriesSyncedAndClosed:true,privateAppDistCopied:true,appInputComplete:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const receipt=saveNew(resultName,JSON.stringify(result)+'\n');console.log(JSON.stringify({receipt,root,app,counts:result.counts,privateAppDistCopied:true,appInputComplete:false,actualPackageOwnerGo:false}))
}catch(error){
 const failure={schema:'private-app-dist-copy-failure/v1',scope:cfg.scope,code:cfg.code,review:cfg.review,started:copyStarted,phase,root:scope.destination.root,app:scope.destination.app,counts:{...operations},error:{name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,1024),code:String(error?.code??'').slice(0,80)},partialOutputsPreserved:true,noRetryOrCleanup:true,privateAppDistCopied:false,appInputComplete:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const receipt=saveNew(failureName,JSON.stringify(failure)+'\n');console.log(JSON.stringify({failure:receipt,phase,counts:failure.counts,error:failure.error}));process.exitCode=1
}
