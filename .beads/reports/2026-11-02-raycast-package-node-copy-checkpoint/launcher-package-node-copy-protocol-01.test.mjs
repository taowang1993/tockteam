import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createInventoryTreeVerifier } from './launcher-package-tree-verifier-01.mjs'
import { createNodeTreeCopyPorts } from './launcher-package-node-copy-01.mjs'
import { nodeCopyFixture,identity } from './launcher-package-node-copy-fixture-01.mjs'

test('a root creation followed by close failure reports the created root truthfully',()=>{
 const f=nodeCopyFixture();let injected=false
 const io={...f.io,closeSync(fd){
  const path=f.fds.get(fd).path;f.io.closeSync(fd)
  if(!injected&&path==='/fixture/destination/tree'){injected=true;throw new Error('closed root descriptor failure')}
 }}
 const copy=createNodeTreeCopyPorts(f.options,io);let error
 try{copy.directory({path:'tree',directory:true,mode:0o40555})}catch(e){error=e}
 assert.ok(error);assert.equal(f.fds.size,0);assert.ok(f.nodes.has('/fixture/destination/tree'))
 assert.equal(error.receipt.rootCreated,true)
 assert.equal(error.receipt.preserved,true);assert.throws(()=>copy.finish(),e=>e===error)
})

test('an unknown parent is rejected before finalizing any active destination directory',()=>{
 const f=nodeCopyFixture(),copy=createNodeTreeCopyPorts(f.options,f.io)
 copy.directory({path:'tree',directory:true,mode:0o40555})
 assert.throws(()=>copy.directory({path:'tree/missing/child',directory:true,mode:0o40755}))
 assert.equal(Number(f.nodes.get('/fixture/destination/tree').stat.mode),0o40700)
 assert.equal(f.nodes.has('/fixture/destination/tree/missing'),false)
 assert.equal(f.fds.size,0)
})

test('finishing syncs the destination base that contains the new root entry',()=>{
 const f=nodeCopyFixture(),synced=[]
 const io={...f.io,fsyncSync(fd){synced.push(f.fds.get(fd).path);f.io.fsyncSync(fd)}}
 const copy=createNodeTreeCopyPorts(f.options,io)
 copy.directory({path:'tree',directory:true,mode:0o40555})
 assert.equal(copy.finish().provisional,true)
 assert.ok(synced.includes('/fixture/destination'))
 assert.equal(f.fds.size,0)
})

test('source root identity drift is rejected before any destination creation',()=>{
 const f=nodeCopyFixture(),copy=createNodeTreeCopyPorts(f.options,f.io)
 f.nodes.get('/fixture/source/tree').stat.ctimeNs++
 assert.throws(()=>copy.directory({path:'tree',directory:true,mode:0o40555}))
 assert.equal(f.nodes.has('/fixture/destination/tree'),false)
 assert.equal(f.fds.size,0)
})

test('a contained unresolved filesystem target remains a provisional literal copy',()=>{
 const f=nodeCopyFixture()
 f.addLink('/fixture/source/tree/link','absent',0o120755)
 f.options.sourceRootIdentity=identity(f.nodes.get('/fixture/source/tree').stat)
 const copy=createNodeTreeCopyPorts(f.options,f.io)
 copy.directory({path:'tree',directory:true,mode:0o40555})
 const result=copy.symlink({path:'tree/link',symlink:'absent',mode:0o120755})
 assert.equal(result.provisional,true);assert.equal(f.nodes.get('/fixture/destination/tree/link').target,'absent')
 assert.equal(f.nodes.has('/fixture/destination/tree/absent'),false)
 assert.equal(copy.finish().provisional,true)
})

test('seals created destination identities for complete independent hash and metadata verification',()=>{
 const f=nodeCopyFixture(),bytes=Buffer.from('abc'),sha256=createHash('sha256').update(bytes).digest('hex')
 f.addFile('/fixture/source/tree/item',bytes)
 f.options.sourceRootIdentity=identity(f.nodes.get('/fixture/source/tree').stat)
 const rows=[{path:'tree',directory:true,mode:0o40555},{path:'tree/empty',directory:true,mode:0o40500},{path:'tree/item',bytes:3,sha256,mode:0o100644}]
 const copy=createNodeTreeCopyPorts(f.options,f.io)
 copy.directory(rows[0]);copy.directory(rows[1]);copy.file(rows[2],identity(f.nodes.get('/fixture/source/tree/item').stat))
 const copied=copy.finish()
 function verifyDestination(){
  const ports={
   stat(path){return identity(f.io.lstatSync('/fixture/destination/'+path))},
   names(path,maxCount,maxBytes){
    const prefix='/fixture/destination/'+path+'/',names=[...f.nodes.keys()].filter(p=>p.startsWith(prefix)&&!p.slice(prefix.length).includes('/')).map(p=>p.slice(prefix.length))
    assert.ok(names.length<=maxCount&&names.reduce((n,s)=>n+Buffer.byteLength(s),0)<=maxBytes)
    return{names,complete:true}
   },
   readLink(path){return f.io.readlinkSync('/fixture/destination/'+path)},
   hashFile(path){const file=f.nodes.get('/fixture/destination/'+path);return{sha256:createHash('sha256').update(file.content).digest('hex'),identity:identity(file.stat)}}
  }
  const v=createInventoryTreeVerifier(ports,{root:'tree',uid:process.getuid(),expectedEntries:3,expectedFiles:1,expectedDirectories:2,expectedSymlinks:0,expectedFileBytes:3})
  rows.forEach(row=>v.consume(row));const result=v.finish();assert.equal(v.verifyPostRead().postReadVerified,true);return result
 }
 const measured=verifyDestination()
 assert.equal(copied.metadataSha256,measured.metadataSha256)
 assert.equal(copied.provisional,true)
 f.nodes.get('/fixture/destination/tree/item').stat.ino+=1000n
 const replacement=verifyDestination()
 assert.equal(replacement.fileBytes,measured.fileBytes)
 assert.notEqual(replacement.metadataSha256,copied.metadataSha256,'A same-content replacement must not match the creation seal')
})
