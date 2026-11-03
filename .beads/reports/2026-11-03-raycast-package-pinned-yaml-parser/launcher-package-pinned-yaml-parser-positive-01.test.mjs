import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createPinnedYamlParser } from './launcher-package-pinned-yaml-parser-01.mjs'

const indexSource = `
'use strict'
const parser = require('./lib/parse')
const privateSchema = Object.freeze({ kind: 'private-json-schema' })
exports.JSON_SCHEMA = privateSchema
exports.load = function load(text, options) {
  if (options.schema !== privateSchema || options.maxDepth !== 64 || options.filename !== 'pnpm-lock.yaml' || Object.hasOwn(options, 'onWarning') || Object.hasOwn(options, 'listener')) {
    throw new Error('Unexpected YAML parser options')
  }
  return parser.load(text)
}
`
const parseSource = `
'use strict'
exports.load = function load(text) {
  return JSON.parse(text)
}
`
const record = (id, source) => {
  const content = Buffer.from(source, 'utf8')
  return { id, content, bytes: content.length, sha256: createHash('sha256').update(content).digest('hex') }
}

test('parses trusted first-party JSON fixtures and returns fresh native results', () => {
  const parser = createPinnedYamlParser({
    modules: [record('js-yaml/index.js', indexSource), record('js-yaml/lib/parse.js', parseSource)],
  })
  assert.deepEqual(parser.parse('{"root":{"version":"1.0.0"},"items":[1,true,null]}'), {
    root: { version: '1.0.0' }, items: [1, true, null],
  })
  assert.deepEqual(parser.parse('{"next":{"enabled":false},"items":["second"]}'), {
    next: { enabled: false }, items: ['second'],
  })
})
