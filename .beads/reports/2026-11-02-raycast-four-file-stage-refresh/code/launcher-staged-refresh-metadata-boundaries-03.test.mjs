import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dirname } from 'node:path'
import { createRefreshMetadataDigest } from './launcher-staged-refresh-metadata-01.mjs'

const targets=[
  '.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js',
  '.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map',
  '.stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js',
  '.stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js'
]
const parents=[...new Set(targets.map(dirname))]
const rows=[
  {path:'.stage',identity:{dev:'1',ino:'100',uid:'501',mode:'16877',size:'128',mtimeNs:'7',ctimeNs:'8'}},
  ...parents.map((path,i)=>({path,identity:{dev:'1',ino:String(101+i),uid:'501',mode:'16877',size:'64',mtimeNs:'7',ctimeNs:'8'}})),
  ...targets.map((path,i)=>({path,identity:{dev:'1',ino:String(200+i),uid:'501',mode:'33188',size:String(128+i),mtimeNs:'7',ctimeNs:'8'}})),
  {path:'.stage/unrelated.bin',identity:{dev:'1',ino:'300',uid:'501',mode:'33188',size:'20',mtimeNs:'7',ctimeNs:'8'}},
  {path:'.stage/unrelated-link',identity:{dev:'1',ino:'301',uid:'501',mode:'41471',size:'12',mtimeNs:'7',ctimeNs:'8'}}
]
const clone=x=>JSON.parse(JSON.stringify(x))
function measured(input=rows,expectedEntries=input.length,paths=targets){
  const d=createRefreshMetadataDigest({targets:paths,expectedEntries})
  for(const row of input)d.consume(row.path,row.identity)
  return d.finish()
}
function caught(fn){let error;try{fn()}catch(e){error=e}assert.ok(error,'expected rejection');return error}
function changedValue(path,field,mode){
  if(field==='mode')return mode==='directory'?'16832':mode==='symlink'?'41408':'33152'
  return field==='uid'?'502':field==='size'?'129':field==='mtimeNs'?'19':field==='ctimeNs'?'20':field==='ino'?'999':field==='dev'?'2':'999'
}
const baseHash=()=>measured().sha256

test('finish returns frozen exact witness counts and is idempotent',()=>{
  const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length})
  for(const row of rows)d.consume(row.path,row.identity)
  const first=d.finish()
  assert.deepEqual(first,{entries:10,sha256:first.sha256,replacementFiles:4,parentDirectories:3})
  assert.match(first.sha256,/^[a-f0-9]{64}$/)
  assert.ok(Object.isFrozen(first))
  assert.equal(d.finish(),first)
})

for(const field of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])test('retained root field '+field+' changes digest',()=>{
  const changed=clone(rows),root=changed.find(x=>x.path==='.stage')
  root.identity[field]=changedValue(root.path,field,'directory')
  assert.notEqual(measured(changed).sha256,baseHash())
})
for(const field of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])test('unrelated file field '+field+' changes digest',()=>{
  const changed=clone(rows),row=changed.find(x=>x.path==='.stage/unrelated.bin')
  row.identity[field]=changedValue(row.path,field,'file')
  assert.notEqual(measured(changed).sha256,baseHash())
})
for(const field of ['dev','ino','uid','mode','size','mtimeNs','ctimeNs'])test('unrelated symlink field '+field+' changes digest',()=>{
  const changed=clone(rows),row=changed.find(x=>x.path==='.stage/unrelated-link')
  row.identity[field]=changedValue(row.path,field,'symlink')
  assert.notEqual(measured(changed).sha256,baseHash())
})

for(const field of ['ino','size','mtimeNs','ctimeNs'])test('mutable file field '+field+' is masked',()=>{
  const changed=clone(rows),row=changed.find(x=>x.path===targets[0])
  row.identity[field]=field==='ino'?'999':field==='size'?'999':field==='mtimeNs'?'88':'99'
  assert.equal(measured(changed).sha256,baseHash())
})
for(const field of ['mtimeNs','ctimeNs'])test('mutable parent timestamp '+field+' is masked',()=>{
  const changed=clone(rows),row=changed.find(x=>x.path===parents[0])
  row.identity[field]=field==='mtimeNs'?'88':'99'
  assert.equal(measured(changed).sha256,baseHash())
})

test('mutable file dev and uid remain in the digest',()=>{
  for(const field of ['dev','uid']){
    const changed=clone(rows),row=changed.find(x=>x.path===targets[0])
    row.identity[field]=field==='dev'?'2':'502'
    assert.notEqual(measured(changed).sha256,baseHash())
  }
})
test('mutable file mode must stay regular 0644',()=>{
  const changed=clone(rows),row=changed.find(x=>x.path===targets[0]);row.identity.mode='33152'
  assert.throws(()=>measured(changed))
})
test('parent dev uid inode and size remain in the digest',()=>{
  for(const field of ['dev','uid','ino','size','mode']){
    const changed=clone(rows),row=changed.find(x=>x.path===parents[0])
    row.identity[field]=({dev:'2',uid:'502',ino:'999',size:'99',mode:'16832'})[field]
    assert.notEqual(measured(changed).sha256,baseHash())
  }
})

test('caller mutations after consume do not change the snapshot',()=>{
  const expected=baseHash(),input=clone(rows),d=createRefreshMetadataDigest({targets,expectedEntries:input.length})
  for(const row of input){d.consume(row.path,row.identity);row.path='.stage/mutated';row.identity.dev='777';row.identity.size='0'}
  assert.equal(d.finish().sha256,expected)
})

test('missing and extra row counts refuse finish and stay failed',()=>{
  const missing=createRefreshMetadataDigest({targets,expectedEntries:rows.length+1})
  for(const row of rows)missing.consume(row.path,row.identity)
  const first=caught(()=>missing.finish())
  assert.equal(caught(()=>missing.finish()),first)
  const extra=createRefreshMetadataDigest({targets,expectedEntries:rows.length})
  for(const row of rows)extra.consume(row.path,row.identity)
  const e=caught(()=>extra.consume('.stage/extra.bin',{dev:'1',ino:'900',uid:'501',mode:'33188',size:'1',mtimeNs:'1',ctimeNs:'1'}))
  assert.equal(caught(()=>extra.finish()),e)
})

test('missing replacement witness refuses finish at exact count',()=>{
  const input=clone(rows).filter(x=>x.path!==targets[0])
  input.push({path:'.stage/extra.bin',identity:{dev:'1',ino:'900',uid:'501',mode:'33188',size:'1',mtimeNs:'1',ctimeNs:'1'}})
  const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length})
  for(const row of input)d.consume(row.path,row.identity)
  const e=caught(()=>d.finish())
  assert.equal(caught(()=>d.consume('.stage/late.bin',rows.at(-1).identity)),e)
})

test('missing parent witness refuses finish at exact count',()=>{
  const input=clone(rows).filter(x=>x.path!==parents[0])
  input.push({path:'.stage/extra.bin',identity:{dev:'1',ino:'900',uid:'501',mode:'33188',size:'1',mtimeNs:'1',ctimeNs:'1'}})
  const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length})
  for(const row of input)d.consume(row.path,row.identity)
  assert.throws(()=>d.finish())
})

test('duplicate target witness is sticky',()=>{
  const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length+1}),row=rows.find(x=>x.path===targets[0])
  d.consume(row.path,row.identity)
  const e=caught(()=>d.consume(row.path,row.identity))
  assert.equal(caught(()=>d.finish()),e)
})
test('duplicate parent witness is sticky',()=>{
  const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length+1}),row=rows.find(x=>x.path===parents[0])
  d.consume(row.path,row.identity)
  const e=caught(()=>d.consume(row.path,row.identity))
  assert.equal(caught(()=>d.finish()),e)
})

test('consume after finish is refused and failure stays latched',()=>{
  const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length})
  for(const row of rows)d.consume(row.path,row.identity)
  d.finish()
  const e=caught(()=>d.consume('.stage/late.bin',rows.at(-1).identity))
  assert.equal(caught(()=>d.finish()),e)
})

test('invalid target sets and expected bounds are rejected',()=>{
  for(const bad of [
    {targets:targets.slice(1),expectedEntries:rows.length},
    {targets:[targets[0],targets[0],targets[2],targets[3]],expectedEntries:rows.length},
    {targets:['.stage/other/new.js',targets[1],targets[2],targets[3]],expectedEntries:rows.length},
    {targets:[targets[0],,targets[2],targets[3]],expectedEntries:rows.length},
    {targets:[targets[0],targets[1],targets[2],'../outside.js'],expectedEntries:rows.length},
    {targets:[targets[0],targets[1],targets[2],'/stage/file.js'],expectedEntries:rows.length},
    {targets:[targets[0],targets[1],targets[2],'.stage/../outside.js'],expectedEntries:rows.length},
    {targets:[targets[0],targets[1],targets[2],'.stage/\u0000bad'],expectedEntries:rows.length},
    {targets,expectedEntries:7},
    {targets,expectedEntries:300001},
    {targets,expectedEntries:8.5}
  ])assert.throws(()=>createRefreshMetadataDigest(bad))
})

test('invalid identity values and malformed strings are rejected and sticky',()=>{
  for(const edit of [
    x=>{x.dev=1},
    x=>{x.ino='01'},
    x=>{x.uid='-1'},
    x=>{x.mode=[]},
    x=>{x.size='1.5'},
    x=>{x.mtimeNs='--2'},
    x=>{delete x.ctimeNs}
  ]){
    const d=createRefreshMetadataDigest({targets,expectedEntries:rows.length}),id=clone(rows[0].identity);edit(id)
    const e=caught(()=>d.consume(rows[0].path,id))
    assert.equal(caught(()=>d.finish()),e)
  }
})

test('wrong mutable file type and wrong parent type or file mode are rejected',()=>{
  for(const mutation of [
    id=>{id.mode='16877'},
    id=>{id.mode='41471'},
    id=>{id.mode='33152'}
  ]){
    const input=clone(rows),row=input.find(x=>x.path===targets[0]);mutation(row.identity)
    assert.throws(()=>measured(input))
  }
  const input=clone(rows),parent=input.find(x=>x.path===parents[0]);parent.identity.mode='33188'
  assert.throws(()=>measured(input))
})

test('digest accepts the configured maximum expected-entry bound',()=>{
  const d=createRefreshMetadataDigest({targets,expectedEntries:300000})
  assert.throws(()=>d.finish())
})
