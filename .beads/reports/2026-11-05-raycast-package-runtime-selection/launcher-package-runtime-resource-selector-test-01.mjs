import test from 'node:test'
import assert from 'node:assert/strict'
import { classifyRuntimeResourcePath } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-runtime-resource-selector-01.mjs'
function result(path){const actual=classifyRuntimeResourcePath(path);assert.ok(actual&&typeof actual==='object','returns a record');return actual}
test('both roots and descendants',()=>{
 assert.deepEqual(result('dsh-runtime'),{selection:'structural-root',runtimeRoot:0})
 assert.deepEqual(result('dsh-runtime/a/b'),{selection:'descendant',runtimeRoot:0})
 assert.deepEqual(result('node-runtime'),{selection:'structural-root',runtimeRoot:1})
 assert.deepEqual(result('node-runtime/a/b'),{selection:'descendant',runtimeRoot:1})
})
test('exact skip segments prune descendants at every depth',()=>{
 for(const [path,runtimeRoot]of [['.DS_Store',null],['.gitkeep',null],['dsh-runtime/.DS_Store',0],['dsh-runtime/.DS_Store/a',0],['node-runtime/a/.gitkeep',1],['node-runtime/a/.gitkeep/b',1]])
 assert.deepEqual(result(path),{selection:'walker-skipped',runtimeRoot})
})
test('near-skip names, case, dotfiles and nested node_modules',()=>{
 for(const [path,runtimeRoot]of [['dsh-runtime/.gitkeep-more',0],['node-runtime/foo.DS_Store',1],['node-runtime/.ds_store',1],['node-runtime/.pnpm/a',1],['node-runtime/a/node_modules/b',1]])
 assert.deepEqual(result(path),{selection:'descendant',runtimeRoot})
})
test('outside boundaries and empty container',()=>{
 for(const path of ['', 'dsh-runtime-more/a','foo/dsh-runtime/a','node-runtime-more/a'])
 assert.deepEqual(result(path),{selection:'unselected',runtimeRoot:null})
})
test('Unicode and literal backslash paths',()=>{
 assert.deepEqual(result('dsh-runtime/你好/🧪'),{selection:'descendant',runtimeRoot:0})
 assert.deepEqual(result('node-runtime/a\\b'),{selection:'descendant',runtimeRoot:1})
})
test('invalid paths and types are rejected',()=>{
 assert.deepEqual(result('node-runtime/ok'),{selection:'descendant',runtimeRoot:1})
 for(const value of [null,1,{},'/node-runtime/a','node-runtime/','node-runtime//a','./node-runtime','node-runtime/../a','node-runtime/./a','node-runtime/\0a','node-runtime/\u007fa','node-runtime/\ud800','node-runtime/\udc00'])
 assert.throws(()=>classifyRuntimeResourcePath(value))
})
test('UTF8 byte budget accepts 4096 and rejects 4097 bytes',()=>{
 assert.deepEqual(result('node-runtime/'+'a'.repeat(4083)),{selection:'descendant',runtimeRoot:1})
 assert.throws(()=>classifyRuntimeResourcePath('node-runtime/'+'a'.repeat(4084)))
 assert.deepEqual(result('node-runtime/'+'界'.repeat(1361)),{selection:'descendant',runtimeRoot:1})
 assert.throws(()=>classifyRuntimeResourcePath('node-runtime/'+'界'.repeat(1361)+'a'))
})
test('records are exact, frozen and detached',()=>{
 const first=result('dsh-runtime/a'),second=result('dsh-runtime/a')
 assert.deepEqual(first,{selection:'descendant',runtimeRoot:0});assert.deepEqual(second,{selection:'descendant',runtimeRoot:0})
 assert.ok(Object.isFrozen(first));assert.ok(Object.isFrozen(second));assert.notEqual(first,second)
})
