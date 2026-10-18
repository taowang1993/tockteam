import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseUserRaycastDetailContent } from '../src/user-raycast-detail-content.ts'

test('only displayed table cells allocate source-ordered Markdown link actions', () => {
  const content = parseUserRaycastDetailContent('[Before](https://example.test/before)\n\n| [Header](https://example.test/header) |\n| --- |\n| [Body](https://example.test/body) | [Discarded](https://example.test/hidden) |\n\n[After](https://example.test/after)')
  assert.deepEqual(content.links.map(link => link.url), ['https://example.test/before', 'https://example.test/header', 'https://example.test/body', 'https://example.test/after'], 'surplus cells do not create invisible actions or consume their action budget')
})

test('short ragged tables cannot expand beyond the document structure allowance', () => {
  const header = '| ' + Array(20).fill('Header').join(' | ') + ' |\n| ' + Array(20).fill('---').join(' | ') + ' |\n'
  assert.throws(() => parseUserRaycastDetailContent(header + '| Value |\n'.repeat(100)), /structure limit/, 'empty cells added for missing columns must share the 2,048-node allowance')
  const boundary = 'Before\n\n---\n\n' + header + '| Value |\n'.repeat(91)
  assert.equal(parseUserRaycastDetailContent(boundary).tree.children?.at(-1)?.type, 'table', 'the exact 2,048-node source plus padding remains admissible')
  assert.throws(() => parseUserRaycastDetailContent('---\n\n' + boundary), /structure limit/, 'one additional structural node exceeds the allowance')
  assert.ok(parseUserRaycastDetailContent(header + '| Value |\n'.repeat(45)))
  assert.throws(() => parseUserRaycastDetailContent((header + '| Value |\n'.repeat(45) + '\n').repeat(2)), /structure limit/, 'padding is cumulative across the whole document')
})

test('discarded table source still shares the original structure limit without borrowing visible link slots', () => {
  const table = '| Header |\n| --- |\n| Value | '
  assert.equal(parseUserRaycastDetailContent(table + '[x](https://a.test) '.repeat(257) + ' |').links.length, 0, 'discarded cells do not exhaust the visible link budget')
  assert.throws(() => parseUserRaycastDetailContent(table + 'x | '.repeat(1024)), /structure limit/, 'discarded source cannot evade the original node bound')
})

test('table documents preserve exact byte, nesting and link allowances', () => {
  const table = '| Header |\n| --- |\n| Value |\n\n'
  const remaining = 16384 - new TextEncoder().encode(table).byteLength
  const boundary = table + '😀'.repeat(Math.floor(remaining / 4)) + 'a'.repeat(remaining % 4)
  assert.ok(parseUserRaycastDetailContent(boundary))
  assert.throws(() => parseUserRaycastDetailContent(boundary + 'a'), /byte limit/)
  const nested = (depth: number) => ['| Header |', '| --- |', '| Value |'].map(line => '> '.repeat(depth) + line).join('\n')
  assert.ok(parseUserRaycastDetailContent(nested(28)))
  assert.throws(() => parseUserRaycastDetailContent(nested(29)), /structure limit/)
  const links = '| Header |\n| --- |\n' + '| [x](https://a.test) |\n'.repeat(256)
  assert.equal(parseUserRaycastDetailContent(links).links.length, 256)
  assert.throws(() => parseUserRaycastDetailContent(links + '| [x](https://a.test) |'), /link limit/)
})
