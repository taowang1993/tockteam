import test from 'node:test'
import assert from 'node:assert/strict'
import { constants } from 'node:fs'
import { copyPinnedFile } from './launcher-package-file-copy-01.mjs'
import { fileCopyFixture,identity } from './launcher-package-file-copy-fixture-01.mjs'

test('copies an exact pinned file with bounded reads, short writes and preserved mode',()=>{
 const f=fileCopyFixture(),before={...f.options.source.identity}
 const result=copyPinnedFile(f.options,f.io)
 assert.equal(result.provisional,true)
 assert.deepEqual(result.source,{sha256:f.options.source.sha256,identity:before})
 assert.equal(result.copied.path,f.target)
 assert.equal(result.copied.bytes,f.content.length)
 assert.equal(result.copied.expectedSha256,f.options.source.sha256)
 assert.equal(Object.hasOwn(result.copied,'sha256'),false)
 assert.deepEqual(result.copied.identity,identity(f.nodes.get(f.target).stat))
 assert.deepEqual(result.parentIdentity,identity(f.nodes.get(f.parent).stat))
 assert.ok(f.nodes.get(f.target).content.equals(f.content))
 assert.ok(f.nodes.get(f.source).content.equals(f.content))
 assert.deepEqual(identity(f.nodes.get(f.source).stat),before)
 assert.equal(Number(f.nodes.get(f.target).stat.mode),0o100664)
 assert.equal(f.fds.size,0)
 assert.equal(f.closed.size,2)
 assert.equal(f.synced.size,1)
 assert.ok(f.maxRead<=65536)
 const opened=f.events.filter(row=>row[0]==='open')
 assert.equal(opened.length,2)
 for(const row of opened){assert.ok(row[2]&constants.O_NOFOLLOW);assert.ok(row[2]&constants.O_NONBLOCK)}
 assert.equal(result.receipt.status,'copied')
 assert.equal(result.receipt.sourceClosed,true)
 assert.equal(result.receipt.destinationClosed,true)
 assert.equal(result.receipt.writtenBytes,f.content.length)
 assert.equal(result.receipt.destinationBytesVerified,false)
})
