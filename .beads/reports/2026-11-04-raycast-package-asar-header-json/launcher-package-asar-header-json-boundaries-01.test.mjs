import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeAsarHeaderJson } from './launcher-package-asar-header-json-01.mjs'

const decodeText = value => decodeAsarHeaderJson({content:Buffer.from(value)})
const rejected = input => assert.throws(() => decodeAsarHeaderJson(input),/Invalid ASAR header JSON/)
const arrayText = body => '{"files":{"a":[' + body + ']}}'

test('rejects invalid UTF8 inside valid JSON strings and preserves a BOM for rejection', () => {
  for (const bytes of [[0xff],[0xc0,0xaf]]) rejected({content:Buffer.concat([
    Buffer.from('{"files":{"a":"'),Buffer.from(bytes),Buffer.from('"}}'),
  ])})
  rejected({content:Buffer.concat([Buffer.from([0xef,0xbb,0xbf]),Buffer.from('{"files":{}}')])})
  assert.equal(decodeText('{"files":{"name":"汉字🎯"}}').header.files.name,'汉字🎯')
})

test('rejects noncanonical text, nested duplicate keys, unsafe numbers, and invalid roots', () => {
  for (const value of ["{ \"files\":{} }","{\"files\":{\"a\":\"\\u0061\"}}","{\"files\":{\"a\":1.0}}","{\"files\":{\"a\":1e0}}","{\"files\":{\"a\":-0}}","{\"files\":{\"a\":{\"size\":0,\"size\":1}}}","{\"files\":{\"a\":-1}}","{\"files\":{\"a\":1.5}}","{\"files\":{\"a\":9007199254740992}}","[]","null","{}","{\"files\":null}","{\"files\":[]}","{\"files\":{},\"extra\":0}","{\"files\":{]}"]) rejected({content:Buffer.from(value)})
  assert.equal(decodeText('{"files":{"a":9007199254740991}}').header.files.a,Number.MAX_SAFE_INTEGER)
})

test('requires a bounded nonshared Buffer in a normalized request', () => {
  const valid=Buffer.from('{"files":{}}'),shared=Buffer.from(new SharedArrayBuffer(valid.length));valid.copy(shared)
  for (const input of [undefined,null,[],0,{},Object.create({content:valid})]) rejected(input)
  for (const content of [undefined,null,[],Buffer.alloc(0),Buffer.alloc(1),Uint8Array.from(valid),shared]) rejected({content})
})

test('enforces depth64 outside quoted and escaped structural characters', () => {
  const marker='{["quoted"]}'+String.fromCharCode(92).repeat(3)+'['.repeat(80)+']'.repeat(80)
  const text='{"files":{"a":'+'['.repeat(62)+JSON.stringify(marker)+']'.repeat(62)+'}}'
  let value=decodeText(text).header.files.a
  for(let i=0;i<62;i++)value=value[0]
  assert.equal(value,marker)
  rejected({content:Buffer.from('{"files":{"a":'+'['.repeat(63)+'0'+']'.repeat(63)+'}}')})
})

test('enforces container4096 and accepted graph8192edge boundaries independently', () => {
  const objects=count=>Array(count).fill('{}').join(','),zeros=count=>Array(count).fill('0').join(',')
  assert.equal(decodeText(arrayText(objects(4093))).header.files.a.length,4093)
  rejected({content:Buffer.from(arrayText(objects(4094)))})
  assert.equal(decodeText(arrayText(zeros(8190))).header.files.a.length,8190)
  rejected({content:Buffer.from(arrayText(zeros(8191)))})
})

test('accepts exactly65536 JSON bytes and rejects one synthetic byte over the cap', () => {
  const base='{"files":{"a":""}}',filler='x'.repeat(65536-base.length)
  const maximum=base.replace('""','"'+filler+'"')
  assert.equal(Buffer.byteLength(maximum),65536)
  const result=decodeText(maximum)
  assert.equal(result.jsonBytes,65536);assert.equal(result.header.files.a.length,filler.length)
  const oversized=Buffer.from(base.replace('""','"'+filler+'x"'))
  assert.equal(oversized.length,65537);rejected({content:oversized})
})

test('returns exactly detached deeply frozen parsed data and preserves caller bytes', () => {
  const marker='{["quoted"]}'+String.fromCharCode(92)
  const expected={files:{a:{b:[1,marker]}}},content=Buffer.from(JSON.stringify(expected)),before=Buffer.from(content)
  const result=decodeAsarHeaderJson({content})
  assert.deepEqual(Object.keys(result),['header','jsonBytes']);assert.equal(result.jsonBytes,content.length)
  assert.deepEqual(result.header,expected);assert.deepEqual(content,before)
  for(const value of [result,result.header,result.header.files,result.header.files.a,result.header.files.a.b])assert.equal(Object.isFrozen(value),true)
  assert.throws(()=>result.header.files.a.b.push(2),TypeError)
  content.fill(0);assert.deepEqual(result.header,expected)
})
