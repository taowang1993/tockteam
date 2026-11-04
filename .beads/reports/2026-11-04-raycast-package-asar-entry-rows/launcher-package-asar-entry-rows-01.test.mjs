import assert from 'node:assert/strict'
import test from 'node:test'
import { collectAsarEntryRows } from './launcher-package-asar-entry-rows-01.mjs'

test('collects all four entry kinds and rejects an unsafe virtual path', () => {
  const header={files:{'main.js':{size:3,offset:'0'},'native.node':{size:4,unpacked:true},lib:{files:{alias:{link:'main.js'}}}}}
  const result=collectAsarEntryRows({header,archiveBytes:27,headerSize:16})
  assert.ok(result,'The bounded collector must return classified virtual rows')
  const entries=[
    {path:'lib',kind:'directory',unpacked:false},
    {path:'lib/alias',kind:'link',unpacked:false,target:'main.js'},
    {path:'main.js',kind:'file',unpacked:false,size:3,offset:'0',executable:false,integrityDeclared:false,
      span:{start:24,endExclusive:27,bytes:3,mode:'retained',chunkBytes:65536}},
    {path:'native.node',kind:'file',unpacked:true,size:4,offset:null,executable:false,integrityDeclared:false,span:null},
  ]
  assert.deepEqual(result.entries,entries)
  assert.deepEqual(result.counts,{directories:1,files:2,links:1,packedFiles:1,unpackedFiles:1})
  assert.equal(result.serializedBytes,Buffer.byteLength(JSON.stringify(entries)))
  assert.equal(Object.isFrozen(result.entries),true)
  assert.throws(()=>collectAsarEntryRows({header:{files:{'../escape':{size:0,offset:'0'}}},archiveBytes:24,headerSize:16}),/Invalid ASAR/)
})
