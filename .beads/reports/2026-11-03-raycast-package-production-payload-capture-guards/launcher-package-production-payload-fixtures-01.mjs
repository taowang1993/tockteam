import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'
const hash = value => createHash('sha256').update(value).digest('hex')
export function makePayloadFixture() {
  const nodes = new Map(), events = []
  const id = (ino, mode, size) => ({ dev:'7', ino:String(ino), uid:'501', mode:String(mode), size:String(size), mtimeNs:'123', ctimeNs:'456' })
  nodes.set('pkg', { identity:id(10,0o40700,96) })
  nodes.set('pkg/a.txt', { identity:id(11,0o100600,3), payload:Buffer.from('abc') })
  nodes.set('pkg/nested', { identity:id(12,0o40700,64) })
  nodes.set('pkg/nested/雪.txt', { identity:id(13,0o100600,3), payload:Buffer.from('雪') })
  nodes.set('pkg/package.json', { identity:id(14,0o100600,2), payload:Buffer.from('{}') })
  const paths = ['pkg','pkg/a.txt','pkg/nested','pkg/nested/雪.txt','pkg/package.json']
  const records = paths.map(path => {
    const node=nodes.get(path), mode=Number(node.identity.mode)
    const row=node.payload ? {path,bytes:node.payload.length,sha256:hash(node.payload),mode} : {path,directory:true,mode}
    return {row,identity:{...node.identity}}
  })
  const metadata=records.map(item=>JSON.stringify({kind:item.row.directory?'directory':'file',path:item.row.path,identity:item.identity})+'\n').join('')
  const namespace={metadataSha256:hash(metadata),metadataBytesPerPass:Buffer.byteLength(metadata),legacyCaptureRecordsJsonBytes:Buffer.byteLength(JSON.stringify(records)),entries:5,files:3,directories:2,symlinks:0,logicalFileBytes:8,maxFileBytes:3}
  const request={sourceRootIndex:0,root:'pkg',rootIdentity:{...nodes.get('pkg').identity},manifestIdentity:{...nodes.get('pkg/package.json').identity},manifestBytes:2,manifestSha256:hash('{}'),namespace}
  const ports={
    stat(path){events.push({operation:'stat',path});const node=nodes.get(path);assert.ok(node,'Unknown fake path');return {...node.identity}},
    names(path,maxCount,maxBytes){events.push({operation:'names',path});const names=[...nodes.keys()].filter(value=>value!==path&&posix.dirname(value)===path).map(value=>posix.basename(value));assert.ok(names.length<=maxCount);assert.ok(names.reduce((n,name)=>n+Buffer.byteLength(name),0)<=maxBytes);return {names,complete:true}},
    hashFile(path,bytes,identity){events.push({operation:'hashFile',path,bytes});const node=nodes.get(path);assert.ok(node?.payload);assert.equal(bytes,node.payload.length);assert.deepEqual(identity,node.identity);return {sha256:hash(node.payload),identity:{...node.identity}}},
    readLink(){throw new Error('Fixture has no symlinks')},
  }
  return {nodes,events,records,request,ports,options:{uid:501,maxPortCalls:1000,maxHashBytes:16,deadlineMs:1000,now:()=>0}}
}
