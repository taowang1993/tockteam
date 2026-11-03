import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-02.mjs'
import { createDeclaredGraphNodeFixture } from './launcher-package-declared-graph-node-fixture-02.mjs'
import { createCapturedReadSetVerifier } from './launcher-package-captured-read-set-verifier-01.mjs'

const foreign=value=>runInNewContext('JSON.parse(text)',{text:JSON.stringify(value)},{timeout:1000})
function withCapturedSet(check) {
 const fixture=createDeclaredGraphNodeFixture('mixed')
 try {
  const graph=collectDeclaredSiblingGraph(fixture.ports,{rootPrefix:fixture.rootPrefix,roots:[fixture.parentRoot],maxNodes:2,maxEdges:2})
  const rows=graph.sourceSeal.witnesses
  check(fixture,rows,createCapturedReadSetVerifier({rootPrefix:fixture.rootPrefix}))
 } finally {fixture.cleanup()}
}
test('constructs without filesystem reads and rejects invalid or outside lexical scopes',()=>{
 const rootPrefix='/launcher-captured-verifier-no-filesystem-construction'
 const verify=createCapturedReadSetVerifier({rootPrefix})
 assert.throws(()=>verify({kind:'absent-alias',path:rootPrefix+'-sibling/missing'}),/Witness path is outside selected prefix/)
 for(const invalid of ['/',rootPrefix+'/',rootPrefix+'/../other','relative','/a\0b','/'+Array(65).fill('a').join('/'),'/'+ 'a'.repeat(4096),'/a\ud800'])
  assert.throws(()=>createCapturedReadSetVerifier({rootPrefix:invalid}),{code:'ERR_ASSERTION'})
})
test('rejects captured identity changes, missing fields, extra fields and wrong types',()=>withCapturedSet((fixture,rows,verify)=>{
 const row=rows.find(row=>row.kind==='directory')
 for(const identity of [{...row.identity,ino:'0'},{...row.identity,unexpected:'value'},{...row.identity,ino:Number(row.identity.ino)}]){
  assert.throws(()=>verify(foreign({...row,identity})),{code:'ERR_ASSERTION'})
 }
 const identity={...row.identity};delete identity.ctimeNs
 assert.throws(()=>verify(foreign({...row,identity})),{code:'ERR_ASSERTION'})
}))
test('rejects manifest byte, digest and identity mismatches',()=>withCapturedSet((fixture,rows,verify)=>{
 const row=rows.find(row=>row.kind==='manifest')
 for(const changed of [{...row,bytes:row.bytes+1},{...row,sha256:'0'.repeat(64)},{...row,identity:{...row.identity,ino:'0'}}])
  assert.throws(()=>verify(foreign(changed)),{code:'ERR_ASSERTION'})
}))
test('rejects changed alias literals and a false absence claim',()=>withCapturedSet((fixture,rows,verify)=>{
 const row=rows.find(row=>row.kind==='alias')
 assert.throws(()=>verify(foreign({...row,literalTarget:row.literalTarget+'/changed'})),{code:'ERR_ASSERTION'})
 assert.throws(()=>verify(foreign({kind:'absent-alias',path:row.path})),{code:'ERR_ASSERTION'})
 const directory=rows.find(row=>row.kind==='directory')
 assert.throws(()=>verify(foreign({...directory,unexpected:true})),{code:'ERR_ASSERTION'})
}))
test('detects an actual manifest mutation against the sealed prior witness',()=>withCapturedSet((fixture,rows,verify)=>{
 const row=rows.find(row=>row.path===fixture.parentManifest)
 fixture.mutateParentManifest()
 assert.throws(()=>verify(foreign(row)),{code:'ERR_ASSERTION'})
}))
test('detects an actual alias replacement against the sealed prior witness',()=>withCapturedSet((fixture,rows,verify)=>{
 const row=rows.find(row=>row.path===fixture.parentAliasPath)
 fixture.mutateParentAliasLiteral()
 assert.throws(()=>verify(foreign(row)),{code:'ERR_ASSERTION'})
}))
test('detects an actual directory mode change against the sealed prior witness',()=>withCapturedSet((fixture,rows,verify)=>{
 const row=rows.find(row=>row.path===fixture.parentRoot)
 fixture.mutateParentDirectoryMode()
 assert.throws(()=>verify(foreign(row)),{code:'ERR_ASSERTION'})
}))
