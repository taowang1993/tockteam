import assert from 'node:assert/strict'
import test from 'node:test'
import { decodeAsarHeaderJson } from './launcher-package-asar-header-json-01.mjs'

test('decodes a canonical nested header and rejects duplicate keys', () => {
  const content = Buffer.from('{"files":{"main.js":{"size":3,"offset":"0"}}}')
  const result = decodeAsarHeaderJson({ content })
  assert.ok(result, 'The bounded JSON decoder must return a parsed header')
  assert.deepEqual(result.header, { files: { 'main.js': { size: 3, offset: '0' } } })
  assert.equal(result.jsonBytes, content.length)
  assert.equal(Object.isFrozen(result.header.files['main.js']), true)
  assert.throws(() => decodeAsarHeaderJson({ content: Buffer.from('{"files":{},"files":{}}') }), /Invalid ASAR header JSON/)
})
