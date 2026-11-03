import assert from 'node:assert/strict'
import { lstatSync, readlinkSync, realpathSync } from 'node:fs'
import { posix } from 'node:path'
import { checkedFile } from './saved-menu-snapshot-custody-prepare.mjs'
import { assertCapturedIdentity } from './launcher-package-captured-identity-01.mjs'

const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))

// Rechecks one captured metadata row; callers seal and reconcile the complete set.
// Construction validates only lexical scope and performs no filesystem access.
export function createCapturedReadSetVerifier({rootPrefix}) {
 function selected(path,allowPrefix=false){
  assert.ok(typeof path==='string'&&path.length>0&&Buffer.byteLength(path)<=4096&&!path.includes('\0')&&Buffer.from(path).toString()===path)
  assert.ok(posix.isAbsolute(path)&&posix.resolve(path)===path&&path.split('/').filter(Boolean).length<=64)
  assert.ok((allowPrefix&&path===rootPrefix)||path.startsWith(rootPrefix+'/'),'Witness path is outside selected prefix')
  return path
 }
 function verifyCapturedRow(row){
  assert.ok(row&&typeof row==='object'&&!Array.isArray(row))
  selected(row.path,row.kind==='directory')
  if(row.kind==='directory'){
   assert.deepEqual(Object.keys(row).sort(),['identity','kind','path'])
   const s=lstatSync(row.path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o022)===0)
   assertCapturedIdentity(full(s),row.identity);assert.equal(realpathSync(row.path),row.path)
  }else if(row.kind==='manifest'){
   assert.deepEqual(Object.keys(row).sort(),['bytes','identity','kind','path','sha256'])
   assert.ok(row.path.endsWith('/package.json')&&Number.isSafeInteger(row.bytes)&&row.bytes>=0&&row.bytes<=65536);assert.match(row.sha256,/^[a-f0-9]{64}$/)
   const s=lstatSync(row.path,{bigint:true});assert.ok(s.isFile()&&!s.isSymbolicLink());assertCapturedIdentity(full(s),row.identity)
   const file=checkedFile(row.path,65536,false);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256);assertCapturedIdentity(file.identity,row.identity)
  }else if(row.kind==='alias'){
   assert.deepEqual(Object.keys(row).sort(),['identity','kind','literalTarget','path'])
   const s=lstatSync(row.path,{bigint:true});assert.ok(s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&s.size>0n&&s.size<=4096n);assertCapturedIdentity(full(s),row.identity)
   const bytes=readlinkSync(row.path,{encoding:'buffer'}),literal=bytes.toString();assert.ok(bytes.length<=4096&&Buffer.from(literal).equals(bytes));assert.equal(bytes.length,Number(s.size));assert.equal(literal,row.literalTarget)
   assert.ok(literal.length>0&&!literal.includes('\0')&&!literal.includes('\\')&&!posix.isAbsolute(literal));selected(posix.resolve(posix.dirname(row.path),literal))
   assertCapturedIdentity(full(lstatSync(row.path,{bigint:true})),row.identity)
  }else{
   assert.equal(row.kind,'absent-alias');assert.deepEqual(Object.keys(row).sort(),['kind','path']);assert.throws(()=>lstatSync(row.path),{code:'ENOENT'})
  }
 }

 selected(rootPrefix,true)
 assert.ok(rootPrefix.length>1&&!rootPrefix.endsWith('/'),'Invalid source prefix')
 return verifyCapturedRow
}
