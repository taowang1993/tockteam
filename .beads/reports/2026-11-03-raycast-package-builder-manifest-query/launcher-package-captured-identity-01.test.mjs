import assert from 'node:assert/strict'
import vm from 'node:vm'
import { test } from 'node:test'
import { assertCapturedIdentity } from './launcher-package-captured-identity-01.mjs'

const actual={dev:'16777234',ino:'482664120',uid:'501',mode:'16877',size:'36096',mtimeNs:'1793240498802647719',ctimeNs:'1793240498802647719'}
const captured=value=>vm.runInNewContext('JSON.parse(text)',{text:JSON.stringify(value)},{timeout:1000})

test('accepts the same captured full identity from the parser context',()=>{
 assertCapturedIdentity(actual,captured(actual))
})
test('rejects a changed captured identity field across contexts',()=>{
 assert.throws(()=>assertCapturedIdentity(actual,captured({...actual,ino:'999'})),/ino/)
})
test('rejects an extra captured identity field across contexts',()=>{
 assert.throws(()=>assertCapturedIdentity(actual,captured({...actual,surprise:'extra'})),/surprise/)
})
