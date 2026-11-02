import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { join,dirname,basename } from 'node:path'
import { createNodeTreeCopyPorts } from './launcher-package-node-copy-01.mjs'
import { createCopyingTreeVerifier } from './launcher-package-copying-tree-01.mjs'
import { createInventoryTreeVerifier } from './launcher-package-tree-verifier-01.mjs'
import { createNodeInventoryPorts } from './launcher-build-tree-node-ports-01.mjs'

const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
const fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,id[key]]))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const directoryFlags=fs.constants.O_RDONLY|fs.constants.O_DIRECTORY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK

test('copies a real private tree and verifies all destination bytes, names, modes, links, identities and closes',t=>{
 const workBefore=fs.lstatSync(work,{bigint:true})
 assert.ok(workBefore.isDirectory()&&!workBefore.isSymbolicLink()&&workBefore.uid===BigInt(process.getuid())&&(Number(workBefore.mode)&0o022)===0)
 assert.equal(fs.realpathSync(work),work)
 const workPin=fixed(full(workBefore)),root=fs.mkdtempSync(join(work,'launcher-node-copy-fixture.noindex-'))
 const liveFiles=new Map(),liveDirectories=new Set(),known=new Map()
 let verified=false
 const sourceBase=join(root,'source'),destinationBase=join(root,'destination')
 function workGuard(){assert.equal(fs.realpathSync(work),work);assert.deepEqual(fixed(full(fs.lstatSync(work,{bigint:true}))),workPin)}
 function currentChildren(path){return[...known.keys()].filter(p=>p!==path&&dirname(p)===path).map(p=>basename(p)).sort()}
 function guardKnown(){
  workGuard()
  for(const [path,record]of known){
   const stat=fs.lstatSync(path,{bigint:true});assert.deepEqual(full(stat),record.identity,'Private fixture drifted: '+path)
   assert.equal(stat.uid,BigInt(process.getuid()))
   if(record.kind==='directory'){assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.equal(fs.realpathSync(path),path);assert.deepEqual(fs.readdirSync(path).sort(),currentChildren(path))}
   else if(record.kind==='file'){assert.ok(stat.isFile()&&!stat.isSymbolicLink());assert.equal(stat.nlink,1n)}
   else{assert.ok(stat.isSymbolicLink());assert.equal(stat.nlink,1n);assert.equal(fs.readlinkSync(path,'utf8'),record.target)}
  }
 }
 function advanceParent(path,previous){
  const record=known.get(path),id=full(fs.lstatSync(path,{bigint:true}));assert.deepEqual(fixed(id),fixed(previous));record.identity=id
  assert.deepEqual(fs.readdirSync(path).sort(),currentChildren(path))
 }
 function cleanup(){
  guardKnown()
  const dirs=[...known].filter(([,record])=>record.kind==='directory').sort((a,b)=>a[0].split('/').length-b[0].split('/').length)
  for(const [path,record]of dirs){
   guardKnown();const before=record.identity,fd=fs.openSync(path,directoryFlags);let id
   try{
    assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),before)
    fs.fchmodSync(fd,0o700);fs.fsyncSync(fd);id=full(fs.fstatSync(fd,{bigint:true}))
    assert.deepEqual({...fixed(id),mode:before.mode},fixed(before));assert.equal(Number(id.mode),0o40700);assert.equal(id.size,before.size)
   }finally{fs.closeSync(fd)}
   assert.deepEqual(full(fs.lstatSync(path,{bigint:true})),id);record.identity=id
  }
  const order=[...known.keys()].sort((a,b)=>b.split('/').length-a.split('/').length||(a<b?1:-1))
  for(const path of order){
   guardKnown();const record=known.get(path),parent=path===root?undefined:dirname(path),parentBefore=parent?known.get(parent).identity:undefined
   if(record.kind==='directory'){assert.deepEqual(fs.readdirSync(path),[]);fs.rmdirSync(path)}
   else fs.unlinkSync(path)
   known.delete(path);if(parent)advanceParent(parent,parentBefore)
  }
  assert.throws(()=>fs.lstatSync(root),{code:'ENOENT'});workGuard()
  console.log(JSON.stringify({event:'owned-node-copy-fixture-cleaned',root,sourceEntries:8,destinationEntries:8,removedAll:true,liveFiles:liveFiles.size,liveDirectories:liveDirectories.size}))
 }
 t.after(()=>{
  const errors=[]
  for(const [fd]of liveFiles){try{fs.closeSync(fd);liveFiles.delete(fd)}catch(e){errors.push(e)}}
  for(const dir of liveDirectories){try{dir.closeSync();liveDirectories.delete(dir)}catch(e){errors.push(e)}}
  if(verified&&errors.length===0){try{cleanup()}catch(e){errors.push(e)}}
  else console.error(JSON.stringify({event:'node-copy-fixture-preserved',root,verified,cleanupErrors:errors.length}))
  if(errors.length){console.error(JSON.stringify({event:'node-copy-fixture-preserved',root,verified,cleanupErrors:errors.length}));throw new AggregateError(errors,'Private fixture close or cleanup failed')}
 })
 const rootStat=fs.lstatSync(root,{bigint:true})
 assert.ok(rootStat.isDirectory()&&!rootStat.isSymbolicLink()&&rootStat.uid===BigInt(process.getuid()))
 assert.equal(Number(rootStat.mode),0o40700);assert.equal(fs.realpathSync(root),root)
 fs.mkdirSync(sourceBase,{mode:0o700});fs.mkdirSync(destinationBase,{mode:0o700})
 const payloads=new Map([['tree/b/data',Buffer.alloc(65539,0x6d)],['tree/c-file',Buffer.from('cpu')],['tree/d-zero',Buffer.alloc(0)]])
 const rows=[
  {path:'tree',directory:true,mode:0o40555},
  {path:'tree/a-empty',directory:true,mode:0o40500},
  {path:'tree/b',directory:true,mode:0o40555},
  {path:'tree/b/data',bytes:65539,sha256:digest(payloads.get('tree/b/data')),mode:0o100664},
  {path:'tree/b/link',symlink:'../c-file',mode:0o120755},
  {path:'tree/c-file',bytes:3,sha256:digest(payloads.get('tree/c-file')),mode:0o100664},
  {path:'tree/d-zero',bytes:0,sha256:digest(payloads.get('tree/d-zero')),mode:0o100755},
  {path:'tree/e-link',symlink:'b/data',mode:0o120755}
 ]
 for(const row of rows.filter(row=>row.directory))fs.mkdirSync(join(sourceBase,row.path),{mode:0o700})
 for(const row of rows.filter(row=>Object.hasOwn(row,'bytes'))){
  const fd=fs.openSync(join(sourceBase,row.path),fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK,0o600)
  try{fs.writeFileSync(fd,payloads.get(row.path));fs.fchmodSync(fd,row.mode&0o777);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 }
 assert.equal(typeof fs.lchmodSync,'function')
 for(const row of rows.filter(row=>Object.hasOwn(row,'symlink'))){
  const path=join(sourceBase,row.path);fs.symlinkSync(row.symlink,path);fs.lchmodSync(path,row.mode&0o777)
  assert.equal(Number(fs.lstatSync(path,{bigint:true}).mode),row.mode)
 }
 for(const row of [...rows].reverse().filter(row=>row.directory)){
  const fd=fs.openSync(join(sourceBase,row.path),directoryFlags)
  try{fs.fchmodSync(fd,row.mode&0o777);fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
 }
 const rootPin=full(fs.lstatSync(root,{bigint:true})),sourceBasePin=full(fs.lstatSync(sourceBase,{bigint:true})),destinationBasePin=full(fs.lstatSync(destinationBase,{bigint:true}))
 const sourcePins=rows.map(row=>({path:join(sourceBase,row.path),identity:full(fs.lstatSync(join(sourceBase,row.path),{bigint:true}))}))
 function outer(){
  workGuard();assert.equal(fs.realpathSync(root),root);assert.deepEqual(full(fs.lstatSync(root,{bigint:true})),rootPin)
  assert.equal(fs.realpathSync(sourceBase),sourceBase);assert.deepEqual(full(fs.lstatSync(sourceBase,{bigint:true})),sourceBasePin)
  assert.equal(fs.realpathSync(destinationBase),destinationBase);assert.deepEqual(fixed(full(fs.lstatSync(destinationBase,{bigint:true}))),fixed(destinationBasePin))
  assert.deepEqual(fs.readdirSync(root).sort(),['destination','source'])
 }
 const io={...fs,
  openSync(path,...args){assert.ok(typeof path==='string'&&path.startsWith(root+'/'));const fd=fs.openSync(path,...args);liveFiles.set(fd,path);return fd},
  closeSync(fd){assert.ok(liveFiles.has(fd));fs.closeSync(fd);liveFiles.delete(fd)},
  opendirSync(path,...args){
   assert.ok(typeof path==='string'&&path.startsWith(root+'/'));const dir=fs.opendirSync(path,...args);liveDirectories.add(dir)
   return{readSync(){return dir.readSync()},closeSync(){dir.closeSync();liveDirectories.delete(dir)}}
  }
 }
 const literals=new Map(rows.filter(row=>Object.hasOwn(row,'symlink')).map(row=>[row.path,row.symlink]))
 const copy=createNodeTreeCopyPorts({root:'tree',sourceBase,destinationBase,
  sourceRootIdentity:sourcePins[0].identity,destinationBaseIdentity:destinationBasePin,
  guardSource:outer,guardDestination:outer,lookup(path){return literals.has(path)?{target:literals.get(path)}:null}
 },io)
 const options={root:'tree',uid:process.getuid(),expectedEntries:8,expectedFiles:3,expectedDirectories:3,expectedSymlinks:2,expectedFileBytes:65542}
 const source=createCopyingTreeVerifier(createNodeInventoryPorts(sourceBase,io),copy,options)
 const copyStarted=process.hrtime.bigint()
 rows.forEach(row=>source.consume(row))
 const sourceResult=source.finish();assert.equal(sourceResult.copiesProvisional,true)
 assert.equal(source.verifyPostRead().postReadVerified,true)
 const creation=copy.finish();assert.equal(creation.provisional,true);assert.equal(creation.destinationBytesVerified,false)
 const copyMs=Number(process.hrtime.bigint()-copyStarted)/1e6
 const destination=createInventoryTreeVerifier(createNodeInventoryPorts(destinationBase,io),options)
 rows.forEach(row=>destination.consume(row))
 const measured=destination.finish();assert.equal(measured.metadataSha256,creation.metadataSha256)
 assert.equal(destination.verifyPostRead().postReadVerified,true)
 assert.equal(measured.files,3);assert.equal(measured.fileBytes,65542);assert.equal(measured.symlinks,2)
 assert.equal(liveFiles.size,0);assert.equal(liveDirectories.size,0)
 for(const pin of sourcePins)assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity)
 for(const [base,mode]of [[root,0o40700],[sourceBase,0o40700],[destinationBase,0o40700]]){
  const stat=fs.lstatSync(base,{bigint:true});assert.equal(Number(stat.mode),mode);assert.equal(fs.realpathSync(base),base)
  known.set(base,{kind:'directory',identity:full(stat)})
 }
 for(const base of [sourceBase,destinationBase])for(const row of rows){
  const path=join(base,row.path),stat=fs.lstatSync(path,{bigint:true});assert.equal(Number(stat.mode),row.mode)
  known.set(path,{kind:row.directory?'directory':Object.hasOwn(row,'symlink')?'symlink':'file',identity:full(stat),...(Object.hasOwn(row,'symlink')?{target:row.symlink}:{})})
 }
 assert.equal(known.size,19);guardKnown();verified=true
 console.log(JSON.stringify({event:'owned-node-copy-fixture-verified',root,copyMs,entries:8,fileBytes:65542,creationMetadataSha256:creation.metadataSha256,actualDestinationMetadataSha256:measured.metadataSha256,literalLinks:2,actualLchmodVerified:true,wholeStageOrPackageClaim:false}))
})
