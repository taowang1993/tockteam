import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createPinnedYamlParser } from './launcher-package-pinned-yaml-parser-01.mjs'

const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const record = (id, source) => {
  const content = Buffer.isBuffer(source) ? source : Buffer.from(source, 'utf8')
  return { id, content, bytes: content.length, sha256: digest(content) }
}
const entry = body => `'use strict'\nconst schema = {}\nexports.JSON_SCHEMA = schema\nexports.load = function load(text, options) { ${body} }\n`
const make = (body = 'return JSON.parse(text)', extra = []) => createPinnedYamlParser({
  modules: [record('js-yaml/index.js', entry(body)), ...extra],
})

test('authenticates every module before executing the entry factory', () => {
  const modules = [record('js-yaml/index.js', "throw new Error('Entry executed')"), record('js-yaml/lib/later.js', 'exports.value = 1')]
  modules[1].sha256 = '0'.repeat(64)
  assert.throws(() => createPinnedYamlParser({ modules }), /Parser module SHA differs/)
})

test('rejects builtin, external, escaping and unlisted requires', () => {
  for (const request of ['fs', 'node:fs', 'argparse', '../../outside', './unlisted']) {
    const parser = make(`return require(${JSON.stringify(request)})`)
    assert.throws(() => parser.parse('{}'), request.startsWith('.') ? /leaves the admitted module map/ : /Only relative admitted parser modules/)
  }
})

test('rejects malformed module maps and source bytes', () => {
  const validEntry = () => record('js-yaml/index.js', entry('return {}'))
  assert.throws(() => createPinnedYamlParser({ modules: [] }), /Invalid parser module count/)
  assert.throws(() => createPinnedYamlParser({ modules: [validEntry(), ...Array.from({ length: 32 }, (_, i) => record(`js-yaml/lib/m${i}.js`, 'exports.value = 1'))] }), /Invalid parser module count/)
  for (const id of ['../js-yaml/index.js', 'js-yaml/lib/../bad.js', 'js-yaml/lib/bad.cjs']) {
    assert.throws(() => createPinnedYamlParser({ modules: [validEntry(), record(id, 'exports.value = 1')] }), /Invalid parser module ID/)
  }
  assert.throws(() => createPinnedYamlParser({ modules: [validEntry(), validEntry()] }), /Duplicate parser module ID/)
  assert.throws(() => createPinnedYamlParser({ modules: [validEntry(), record('js-yaml/lib/large.js', Buffer.alloc(65537, 0x20))] }), /Invalid parser module byte bound/)
  const largeMap = [validEntry(), ...Array.from({ length: 16 }, (_, i) => record(`js-yaml/lib/large${i}.js`, Buffer.alloc(65536, 0x20)))]
  assert.throws(() => createPinnedYamlParser({ modules: largeMap }), /Parser source bytes exceed their bound/)
  assert.throws(() => createPinnedYamlParser({ modules: [validEntry(), record('js-yaml/lib/invalid.js', Buffer.from([0xff]))] }), /Parser module is not valid UTF-8 source/)
})

test('snapshots source buffers and caches CommonJS modules only within each instance', () => {
  const delayed = Buffer.from('exports.value = 42', 'utf8')
  const parser = createPinnedYamlParser({ modules: [
    record('js-yaml/index.js', entry("return require('./lib/delayed').value")),
    record('js-yaml/lib/delayed.js', delayed),
  ] })
  delayed.fill(0x78)
  assert.equal(parser.parse('{}'), 42)

  const counter = record('js-yaml/lib/counter.js', 'let value = 0; exports.next = () => ++value')
  const counterParser = make("return require('./lib/counter').next()", [counter])
  assert.equal(counterParser.parse('{}'), 1)
  assert.equal(counterParser.parse('{}'), 2)
  assert.equal(make("return require('./lib/counter').next()", [counter]).parse('{}'), 1)
})

test('rejects invalid parser input strings', () => {
  const parser = make()
  for (const input of [null, 42, '', 'x\0y', '\ud800', 'x'.repeat(1024 * 1024 + 1)]) {
    assert.throws(() => parser.parse(input))
  }
})

test('rejects non-finite, unsafe integer and negative-zero results before JSON normalization', () => {
  for (const expression of ['NaN', 'Infinity', '-Infinity', '9007199254740992', '-9007199254740992', '-0']) {
    assert.throws(() => make(`return ${expression}`).parse('{}'))
  }
})

test('accepts finite fractions and ordinary native JSON values', () => {
  assert.deepEqual(make('return {fraction: 1.25, nested: [true, null, "ok"]}').parse('{}'), {
    fraction: 1.25, nested: [true, null, 'ok'],
  })
})

test('rejects non-JSON result types', () => {
  for (const expression of ['undefined', 'function () {}', 'Symbol("x")', '1n', 'new Date()', 'new Map()', 'new Uint8Array([1])']) {
    assert.throws(() => make(`return ${expression}`).parse('{}'))
  }
})

test('rejects accessors, hidden and symbol fields, maps, and malformed arrays without running getters', () => {
  const getter = "const x = {}; Object.defineProperty(x, 'bad', {enumerable: true, get() { throw new Error('GETTER EXECUTED') }}); return x"
  assert.throws(() => make(getter).parse('{}'), error => !String(error).includes('GETTER EXECUTED'))
  for (const body of [
    "const x = {}; Object.defineProperty(x, 'hidden', {value: 1}); return x",
    "const x = {ok: true}; x[Symbol('extra')] = 1; return x",
    'return new Map()',
    'const x = []; x.length = 1; return x',
    'const x = [1]; x.extra = 2; return x',
  ]) assert.throws(() => make(body).parse('{}'))
})

test('rejects repeated object references and cycles', () => {
  assert.throws(() => make('const x = {}; return {a: x, b: x}').parse('{}'))
  assert.throws(() => make('const x = {}; x.self = x; return x').parse('{}'))
})

test('enforces the nesting boundary at 64 levels', () => {
  const accepted = make('let x = null; for (let i = 0; i < 64; i++) x = {v: x}; return x').parse('{}')
  let cursor = accepted
  for (let i = 0; i < 64; i++) cursor = cursor.v
  assert.equal(cursor, null)
  assert.throws(() => make('let x = null; for (let i = 0; i < 65; i++) x = {v: x}; return x').parse('{}'))
})

test('enforces array node and encoded JSON byte bounds', () => {
  assert.throws(() => make('return Array(100000).fill(0)').parse('{}'))
  assert.throws(() => make("return 'x'.repeat(4 * 1024 * 1024 + 1)").parse('{}'))
})

test('preserves own dangerous-looking keys without changing native prototypes', () => {
  const value = make(`return JSON.parse('{"__proto__":{"polluted":true},"constructor":"safe"}')`).parse('{}')
  assert.deepEqual(value, JSON.parse('{"__proto__":{"polluted":true},"constructor":"safe"}'))
  assert.equal(Object.getPrototypeOf(value), Object.prototype)
  assert.equal(Object.prototype.polluted, undefined)
})

test('retires an instance after result validation fails', () => {
  const parser = make('let n = 0; return ++n === 1 ? undefined : {ok: true}')
  assert.throws(() => parser.parse('{}'))
  assert.throws(() => parser.parse('{}'), /retired after a failed call/)
})

test('times out a synchronous factory loop', { timeout: 9000 }, () => {
  assert.throws(() => createPinnedYamlParser({ modules: [record('js-yaml/index.js', 'while (true) {}')] }), /timed out/i)
})

test('times out a synchronous parse loop', { timeout: 9000 }, () => {
  assert.throws(() => make('while (true) {}').parse('{}'), /timed out/i)
})
