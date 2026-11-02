import test from 'node:test'
import assert from 'node:assert/strict'
import { constants } from 'node:fs'
import { createHash } from 'node:crypto'
import { createNodeTreeCopyPorts } from './launcher-package-node-copy-01.mjs'
import { nodeCopyFixture, identity } from './launcher-package-node-copy-fixture-01.mjs'

test('creates private working directories and restores read-only source modes after finishing', () => {
 const f=nodeCopyFixture(),sourceBefore=identity(f.nodes.get('/fixture/source/tree').stat)
 const copy=createNodeTreeCopyPorts(f.options,f.io)
 copy.directory({path:'tree',directory:true,mode:0o40555})
 assert.ok(f.nodes.has('/fixture/destination/tree'),'The destination root must be created')
 assert.equal(Number(f.nodes.get('/fixture/destination/tree').stat.mode),0o40700)
 copy.directory({path:'tree/empty',directory:true,mode:0o40500})
 assert.equal(Number(f.nodes.get('/fixture/destination/tree/empty').stat.mode),0o40700)
 const result=copy.finish()
 assert.equal(result.provisional,true)
 assert.equal(Number(f.nodes.get('/fixture/destination/tree').stat.mode),0o40555)
 assert.equal(Number(f.nodes.get('/fixture/destination/tree/empty').stat.mode),0o40500)
 assert.deepEqual(identity(f.nodes.get('/fixture/source/tree').stat),sourceBefore)
 assert.equal(f.fds.size,0)
 for(const row of f.events.filter(row=>row[0]==='open')){
  assert.ok(row[2]&constants.O_NOFOLLOW)
  assert.ok(row[2]&constants.O_DIRECTORY)
 }
 assert.deepEqual(copy.finish(),result)
})

test('copies pinned file bytes and finalizes a read-only sibling before continuing', () => {
 const f=nodeCopyFixture(),content=Buffer.alloc(65539,0x6d)
 const sourcePath='/fixture/source/tree/item',destinationPath='/fixture/destination/tree/item'
 f.addFile(sourcePath,content,0o100664)
 f.options.sourceRootIdentity=identity(f.nodes.get('/fixture/source/tree').stat)
 const sourceIdentity=identity(f.nodes.get(sourcePath).stat),sha256=createHash('sha256').update(content).digest('hex')
 const copy=createNodeTreeCopyPorts(f.options,f.io)
 copy.directory({path:'tree',directory:true,mode:0o40555})
 copy.directory({path:'tree/empty',directory:true,mode:0o40500})
 const result=copy.file({path:'tree/item',bytes:content.length,sha256,mode:0o100664},sourceIdentity)
 assert.equal(Number(f.nodes.get('/fixture/destination/tree/empty').stat.mode),0o40500)
 assert.equal(Number(f.nodes.get('/fixture/destination/tree').stat.mode),0o40700)
 assert.equal(result.provisional,true)
 assert.deepEqual(result.source,{sha256,identity:sourceIdentity})
 assert.equal(Object.hasOwn(result.copied,'sha256'),false)
 assert.equal(result.copied.expectedSha256,sha256)
 assert.ok(f.nodes.get(destinationPath).content.equals(content))
 assert.equal(Number(f.nodes.get(destinationPath).stat.mode),0o100664)
 assert.deepEqual(identity(f.nodes.get(sourcePath).stat),sourceIdentity)
 assert.ok(f.events.filter(row=>row[0]==='read').every(row=>row[3]<=65536))
 const finished=copy.finish()
 assert.equal(finished.fileBytes,content.length);assert.equal(finished.files,1);assert.equal(finished.provisional,true)
 assert.equal(Number(f.nodes.get('/fixture/destination/tree').stat.mode),0o40555)
 assert.equal(f.fds.size,0)
})

test('copies a contained literal symlink with the authenticated mode without following its target', () => {
 const f=nodeCopyFixture(),source='/fixture/source/tree/link',destination='/fixture/destination/tree/link'
 f.addLink(source,'empty',0o120755)
 f.options.sourceRootIdentity=identity(f.nodes.get('/fixture/source/tree').stat)
 const original=identity(f.nodes.get(source).stat),copy=createNodeTreeCopyPorts(f.options,f.io)
 copy.directory({path:'tree',directory:true,mode:0o40555})
 copy.directory({path:'tree/empty',directory:true,mode:0o40500})
 const result=copy.symlink({path:'tree/link',symlink:'empty',mode:0o120755})
 assert.equal(result.provisional,true)
 assert.equal(f.nodes.get(destination).target,'empty')
 assert.equal(Number(f.nodes.get(destination).stat.mode),0o120755)
 assert.deepEqual(identity(f.nodes.get(source).stat),original)
 assert.equal(f.events.some(row=>row[0]==='realpath'&&(row[1]===source||row[1]===destination)),false)
 assert.equal(copy.finish().symlinks,1)
 assert.equal(f.fds.size,0)
})
