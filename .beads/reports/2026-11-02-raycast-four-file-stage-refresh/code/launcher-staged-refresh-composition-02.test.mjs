import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as fs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'
import { createDesktopRefreshPlan, refreshPinnedFiles } from './launcher-staged-file-refresh-01.mjs'
import { createRefreshMetadataDigest } from './launcher-staged-refresh-metadata-01.mjs'
import { createInventoryTreeVerifier } from './launcher-build-tree-verifier-01.mjs'
import { createNodeInventoryPorts } from './launcher-build-tree-node-ports-01.mjs'

const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const mappings=[
  ['dist/client.js','.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js'],
  ['dist/client.js.map','.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map'],
  ['dist/plugins/skins/client.js','.stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js'],
  ['dist/plugins/trusted-raycast/runtime.js','.stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js']
]
const targets=mappings.map(([,target])=>target)
const parents=[...new Set(targets.map(dirname))]
const unrelatedPath='.stage/unrelated.bin'
const directoryRows=[
  '.stage',
  '.stage/dsh-runtime',
  '.stage/dsh-runtime/node_modules',
  '.stage/dsh-runtime/node_modules/@tockteam',
  '.stage/dsh-runtime/node_modules/@tockteam/desktop',
  '.stage/dsh-runtime/node_modules/@tockteam/desktop/dist',
  '.stage/dsh-runtime/node_modules/@tockteam/skins',
  '.stage/dsh-runtime/node_modules/@tockteam/skins/dist',
  '.stage/dsh-runtime/node_modules/@tockteam/trusted-raycast',
  '.stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist'
]
const treePathOrder=[
  ...directoryRows.slice(0,6),
  targets[0],targets[1],
  ...directoryRows.slice(6,8),
  targets[2],
  ...directoryRows.slice(8,10),
  targets[3],unrelatedPath
]
const oldBytes=['old desktop','old desktop map','old skins','old runtime'].map(x=>Buffer.from(x))
const newBytes=['new desktop payload','new desktop map payload','new skins payload','new runtime payload'].map(x=>Buffer.from(x))
const unrelatedBytes=Buffer.from('unrelated private file')
const full=s=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(s[k])]))
const fixed=x=>Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,x[k]]))
const sha=b=>createHash('sha256').update(b).digest('hex')
const pin=p=>{const bytes=fs.readFileSync(p);return{bytes:bytes.length,sha256:sha(bytes),identity:full(fs.lstatSync(p,{bigint:true}))}}
function addParents(set,relative){for(let d=dirname(relative);d!=='.';d=dirname(d))set.add(d)}
function fixture(t){
  const base=fs.mkdtempSync(join(work,'launcher-stage-composition-fixture-'))
  assert.equal(fs.realpathSync(base),base)
  assert.equal(fs.lstatSync(base).mode&0o777,0o700)
  const ownerPath=join(base,'owner'),markerPath=join(ownerPath,'owner.json')
  fs.mkdirSync(ownerPath,{mode:0o700})
  fs.writeFileSync(markerPath,'{"fixture":true}\n',{flag:'wx',mode:0o600})
  const dirs=new Set(['.'])
  for(const [source,target] of mappings){addParents(dirs,source);addParents(dirs,target)}
  for(const relative of dirs)if(relative!=='.')fs.mkdirSync(join(base,relative),{recursive:true,mode:0o755})
  for(let i=0;i<mappings.length;i++){
    fs.writeFileSync(join(base,mappings[i][0]),newBytes[i],{flag:'wx',mode:0o644})
    fs.writeFileSync(join(base,mappings[i][1]),oldBytes[i],{flag:'wx',mode:0o644})
  }
  fs.writeFileSync(join(base,unrelatedPath),unrelatedBytes,{flag:'wx',mode:0o644})
  const files=mappings.map(([source,target])=>({source,target,sourcePin:pin(join(base,source)),targetPin:pin(join(base,target))}))
  const owner={path:ownerPath,identity:fixed(full(fs.lstatSync(ownerPath,{bigint:true}))),marker:{path:markerPath,...pin(markerPath)}}
  const directories=[...dirs].sort().map(path=>({path,identity:full(fs.lstatSync(path==='.'?base:join(base,path),{bigint:true}))}))
  const stable=[...mappings.map(([source])=>join(base,source)),join(base,unrelatedPath)].map(p=>({path:p,identity:full(fs.lstatSync(p,{bigint:true}))}))
  const modes=new Map(treePathOrder.map(path=>[path,Number(fs.lstatSync(join(base,path),{bigint:true}).mode)]))
  const baseFixed=fixed(full(fs.lstatSync(base,{bigint:true}))),ownerFixed=fixed(full(fs.lstatSync(ownerPath,{bigint:true})))
  t.after(()=>{
    assert.equal(fs.realpathSync(base),base)
    assert.deepEqual(fixed(full(fs.lstatSync(base,{bigint:true}))),baseFixed)
    assert.equal(fs.realpathSync(ownerPath),ownerPath)
    assert.deepEqual(fixed(full(fs.lstatSync(ownerPath,{bigint:true}))),ownerFixed)
    assert.equal(sha(fs.readFileSync(markerPath)),owner.marker.sha256)
    fs.rmSync(base,{recursive:true})
  })
  return{base,owner,files,directories,stable,modes}
}
function expectedRows(f,targetsNow,unrelatedNow){
  const data=new Map()
  mappings.forEach(([,target],i)=>data.set(target,targetsNow[i]))
  data.set(unrelatedPath,unrelatedNow)
  return treePathOrder.map(path=>{
    const mode=f.modes.get(path);assert.ok(Number.isInteger(mode),'missing initial mode')
    if(directoryRows.includes(path))return{path,directory:true,mode}
    const bytes=data.get(path)
    assert.ok(Buffer.isBuffer(bytes),'fixture row bytes missing for '+path)
    return{path,bytes:bytes.length,sha256:sha(bytes),mode}
  })
}
function observe(f,targetsNow,unrelatedNow){
  const ports=createNodeInventoryPorts(f.base)
  const rows=expectedRows(f,targetsNow,unrelatedNow)
  const expectedFileBytes=rows.filter(r=>Object.hasOwn(r,'bytes')).reduce((n,r)=>n+r.bytes,0)
  const tree=createInventoryTreeVerifier(ports,{root:'.stage',uid:process.getuid(),expectedEntries:15,expectedFiles:5,expectedDirectories:10,expectedSymlinks:0,expectedFileBytes})
  const digest=createRefreshMetadataDigest({targets,expectedEntries:15})
  for(const row of rows){tree.consume(row);digest.consume(row.path,ports.stat(row.path))}
  const treeFinished=tree.finish(),metadataFinished=digest.finish()
  const post=tree.verifyPostRead()
  assert.equal(post.postReadVerified,true)
  return{treeFinished,metadataFinished,post}
}
function performRefresh(t,f){
  const before=observe(f,oldBytes,unrelatedBytes)
  const plan=createDesktopRefreshPlan(f.files)
  let maximumProgressBytes=0
  const result=refreshPinnedFiles({base:f.base,owner:f.owner,files:plan,directories:f.directories,onProgress(event){
    const bytes=Buffer.byteLength(JSON.stringify({schema:'launcher-stage-refresh-copy-progress/v1',head:'a'.repeat(40),nonce:'b'.repeat(64),phase:event.phase,receipt:event.receipt},null,2)+'\n')
    maximumProgressBytes=Math.max(maximumProgressBytes,bytes)
    assert.ok(bytes<=65536,'serialized progress snapshot exceeds 65536 bytes')
  }})
  assert.equal(result.status,'complete')
  assert.equal(result.replacements.length,4)
  const after=observe(f,newBytes,unrelatedBytes)
  assert.equal(before.metadataFinished.sha256,after.metadataFinished.sha256)
  assert.equal(before.metadataFinished.entries,15)
  assert.equal(after.metadataFinished.replacementFiles,4)
  assert.equal(after.metadataFinished.parentDirectories,3)
  for(let i=0;i<4;i++){
    const replacement=result.replacements[i]
    assert.deepEqual(fs.readFileSync(replacement.backup.path),oldBytes[i])
    assert.deepEqual(fs.readFileSync(join(f.base,targets[i])),newBytes[i])
    assert.equal(replacement.published.identity.dev,replacement.temporary.identity.dev)
    assert.equal(replacement.published.identity.ino,replacement.temporary.identity.ino)
  }
  for(const row of f.stable)assert.deepEqual(full(fs.lstatSync(row.path,{bigint:true})),row.identity)
  const finalReceiptBytes=Buffer.byteLength(JSON.stringify(result,null,2)+'\n')
  assert.ok(finalReceiptBytes<=65536,'serialized final copy receipt exceeds 65536 bytes')
  t.diagnostic('maximum progress snapshot bytes: '+maximumProgressBytes)
  t.diagnostic('final copy receipt bytes: '+finalReceiptBytes)
  return{before,after,result,maximumProgressBytes,finalReceiptBytes}
}

test('composed planner, sealed copy, tree verifier, and metadata digest preserve four-file refresh boundaries',t=>{
  const f=fixture(t),run=performRefresh(t,f)
  assert.equal(run.maximumProgressBytes<=65536,true)
  assert.equal(run.finalReceiptBytes<=65536,true)
})

test('unrelated timestamp changes pass strict content verification but change stable metadata digest',t=>{
  const f=fixture(t),run=performRefresh(t,f)
  const before=run.after.metadataFinished.sha256
  const changedTime=new Date(Date.now()+5000)
  fs.utimesSync(join(f.base,unrelatedPath),changedTime,changedTime)
  const observed=observe(f,newBytes,unrelatedBytes)
  assert.equal(observed.post.postReadVerified,true)
  assert.notEqual(observed.metadataFinished.sha256,before)
})

test('unrelated content change is rejected by strict tree verification',t=>{
  const f=fixture(t)
  performRefresh(t,f)
  fs.writeFileSync(join(f.base,unrelatedPath),'different unrelated content')
  assert.throws(()=>observe(f,newBytes,unrelatedBytes))
})
