import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { captureTreeInventory } from './launcher-package-capture-tree-01.mjs'
import { createNodeInventoryPorts } from './launcher-build-tree-node-ports-01.mjs'
import { withOwnedTreeFixture,treeFixtureHistory } from './launcher-build-tree-owned-fixture-01.mjs'

test('captures and independently rehashes a real private source tree without following an external literal link',async()=>{
 const before=treeFixtureHistory().length
 await withOwnedTreeFixture(async fx=>{
  fx.mkdir('tool/empty');fx.file('tool/item',Buffer.alloc(65539,0x6d));fx.file('tool/zero',Buffer.alloc(0))
  fx.file('outside',Buffer.from('This target must not be opened by the capture.'))
  fx.symlink('tool/link','../outside')
  const names=['tool','tool/empty','tool/item','tool/link','tool/zero','outside'],pins=new Map(names.map(path=>[path,fx.identity(path)]))
  const files=new Set(),directories=new Set(),opened=[]
  const io={...fs,
   openSync(path,...args){assert.notEqual(path,fx.absolute('outside'),'A raw symlink target must not be opened');const fd=fs.openSync(path,...args);files.add(fd);opened.push(path);return fd},
   closeSync(fd){assert.ok(files.has(fd));fs.closeSync(fd);files.delete(fd)},
   opendirSync(path,...args){const dir=fs.opendirSync(path,...args);directories.add(dir);return{readSync(){return dir.readSync()},closeSync(){dir.closeSync();directories.delete(dir)}}}
  }
  const captured=captureTreeInventory(createNodeInventoryPorts(fx.root,io),{root:'tool',uid:process.getuid()})
  assert.equal(captured.snapshotComplete,true);assert.equal(captured.toolExecutionAdmitted,false)
  assert.deepEqual(captured.counts,{entries:5,files:2,directories:2,symlinks:1,fileBytes:65539})
  assert.equal(captured.records.find(r=>r.row.path==='tool/link').row.symlink,'../outside')
  assert.equal(captured.records.some(r=>r.row.path==='outside'),false)
  assert.equal(files.size,0);assert.equal(directories.size,0)
  assert.ok(opened.every(path=>path===fx.absolute('tool/item')||path===fx.absolute('tool/zero')))
  for(const path of names)assert.deepEqual(fx.identity(path),pins.get(path))
 })
 const added=treeFixtureHistory().slice(before);assert.equal(added.length,1);assert.equal(added[0].removedAll,true)
 console.log(JSON.stringify({event:'owned-capture-fixture-closed',...added[0],toolExecutionAdmitted:false}))
})
