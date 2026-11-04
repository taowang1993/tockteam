import assert from 'node:assert/strict'
import test from 'node:test'
import { normalizeAsarIntegrity } from './launcher-package-asar-integrity-declaration-01.mjs'

const hash=char=>char.repeat(64)
const EMPTY='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'
const decl=(overrides={})=>({algorithm:'SHA256',hash:hash('a'),blockSize:2,blocks:[hash('c'),hash('b')],...overrides})
const run=(memberBytes=3,integrity=decl())=>normalizeAsarIntegrity({memberBytes,integrity})
const rejected=(input,pattern=/Invalid ASAR integrity declaration/)=>assert.throws(()=>normalizeAsarIntegrity(input),pattern)

test('requires exact records and bounded primitive hash, counter and array fields',()=>{
  const valid={memberBytes:3,integrity:decl()}
  for(const input of [undefined,null,[],0,{}, {...valid,extra:true},{integrity:decl()},{memberBytes:3}])rejected(input)
  for(const key of ['algorithm','hash','blockSize','blocks']){const integrity=decl();delete integrity[key];rejected({memberBytes:3,integrity})}
  for(const integrity of [null,[],{...decl(),extra:true},decl({algorithm:'sha256'}),decl({hash:'A'.repeat(64)}),decl({hash:'g'.repeat(64)}),decl({hash:1}),decl({hash:'a'.repeat(63)}),decl({hash:hash('a')+String.fromCharCode(10)}),decl({blocks:'opaque'}),decl({blocks:[hash('c'),'b'.repeat(63)]}),decl({blocks:[hash('c'),'B'.repeat(64)]})])rejected({memberBytes:3,integrity})
  for(const blockSize of [0,-0,-1,1.5,NaN,Infinity,'2'])rejected({memberBytes:3,integrity:decl({blockSize})})
  rejected({memberBytes:1,integrity:decl({blockSize:Number.MAX_SAFE_INTEGER+1,hash:hash('b'),blocks:[hash('b')]})})
  rejected({memberBytes:Number.MAX_SAFE_INTEGER+1,integrity:decl({blockSize:Number.MAX_SAFE_INTEGER})})
  for(const memberBytes of [-1,1.5,NaN,Infinity,'3'])rejected({memberBytes,integrity:decl()})
  rejected({memberBytes:-0,integrity:decl({blockSize:7,hash:EMPTY,blocks:[EMPTY]})})
})

test('checks empty and single-block declarations without deriving multi-block file hashes',()=>{
  const empty=run(0,decl({blockSize:7,hash:EMPTY,blocks:[EMPTY]}))
  assert.equal(empty.hash,EMPTY);assert.deepEqual(empty.blocks,[EMPTY])
  rejected({memberBytes:0,integrity:decl({blockSize:7,hash:hash('f'),blocks:[hash('f')]})})
  const single=run(6,decl({blockSize:7,hash:hash('d'),blocks:[hash('d')]}))
  assert.equal(single.blocks.length,1)
  rejected({memberBytes:6,integrity:decl({blockSize:7,hash:hash('a'),blocks:[hash('b')]})})
  assert.deepEqual(run().blocks,[hash('c'),hash('b')]);assert.equal(run().hash,hash('a'))
  const max=Number.MAX_SAFE_INTEGER
  assert.equal(run(max,decl({blockSize:max,hash:hash('e'),blocks:[hash('e')]})).blocks.length,1)
  assert.equal(run(max,decl({blockSize:max-1})).blocks.length,2)
})

test('uses exact ceiling counts and rejects oversized counts before iteration or copying',()=>{
  assert.equal(run(4).blocks.length,2)
  assert.equal(run(5,decl({blocks:[hash('b'),hash('c'),hash('d')]})).blocks.length,3)
  rejected({memberBytes:4,integrity:decl({blocks:[hash('b'),hash('c'),hash('d')]})},/block list shape or count/)
  rejected({memberBytes:5,integrity:decl()},/block list shape or count/)
  rejected({memberBytes:1025,integrity:decl({blockSize:1,blocks:[]})},/block count limit/)
  rejected({memberBytes:Number.MAX_SAFE_INTEGER,integrity:decl({blockSize:1,blocks:[]})},/block count limit/)
  const sparse=Array(2);sparse[0]=hash('b')
  rejected({memberBytes:3,integrity:decl({blocks:sparse})},/block digest/)
})

test('keeps the serialized declaration within65536 bytes independently of the1024-block ceiling',()=>{
  const input=count=>({memberBytes:count,integrity:decl({blockSize:1,blocks:Array(count).fill(hash('b'))})})
  const result=normalizeAsarIntegrity(input(976))
  assert.equal(result.blocks.length,976);assert.equal(Buffer.byteLength(JSON.stringify(result)),65513)
  rejected(input(977),/serialized declaration limit/)
  rejected(input(1024),/serialized declaration limit/)
})

test('returns exactly detached frozen metadata while preserving the source and block order',()=>{
  const integrity=decl(),input={memberBytes:3,integrity},before=structuredClone(input)
  const result=normalizeAsarIntegrity(input)
  assert.deepEqual(Object.keys(result),['algorithm','hash','blockSize','blocks'])
  assert.deepEqual(input,before);assert.deepEqual(result.blocks,[hash('c'),hash('b')])
  assert.notEqual(result,integrity);assert.notEqual(result.blocks,integrity.blocks)
  assert.equal(Object.isFrozen(result),true);assert.equal(Object.isFrozen(result.blocks),true)
  assert.throws(()=>result.blocks.push(hash('d')),TypeError)
  integrity.hash=hash('d');integrity.blocks[0]=hash('e')
  assert.equal(result.hash,hash('a'));assert.equal(result.blocks[0],hash('c'))
})
