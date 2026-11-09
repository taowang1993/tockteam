import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastApplicationLookup as validate } from '../src/user-raycast-contract.ts'

test('application reads accept only exact bounded lookup requests', () => {
  for (const input of [
    { kind: 'all' }, { kind: 'frontmost' },
    ...['suitable', 'default'].flatMap(kind => ['/', '/private/Document #1.txt', '/private/字.txt', '/' + 'a'.repeat(4095)].map(path => ({ kind, path }))),
    { kind: 'suitable', url: 'https://example.invalid/document?fixture=1#section' },
    { kind: 'default', url: 'http://127.0.0.1:8080/' },
  ]) assert.equal(validate(Object.freeze(input)), true, JSON.stringify(input))
  for (const input of [
    null, undefined, [], 'all', {}, { kind: 'unknown' }, { kind: 'all', path: '/private/Document.txt' },
    { kind: 'frontmost', extra: true }, { kind: 'suitable' }, { kind: 'default' }, { kind: 'default', notPath: '/private/Document.txt' },
    ...[null, undefined, 42, true, {}, [], '', 'relative.txt', 'https://example.invalid/file', 'file:///private/Document.txt', '/private/a\0b', '/private/\ud800',
      '/private//Document.txt', '/private/./Document.txt', '/private/../Document.txt', '/private/Document.txt/',
      '/' + 'a'.repeat(4096), '/' + '字'.repeat(1366)].flatMap(path => [{ kind: 'suitable', path }, { kind: 'default', path }]),
    { kind: 'suitable', path: '/private/Document.txt', command: 'run' },
    { kind: 'default', path: '/private/Document.txt', url: 'https://example.invalid/' },
    { kind: 'file-icon', url: 'https://example.invalid/' },
    ...['https://EXAMPLE.INVALID/', 'https://example.invalid', 'https://user:pass@example.invalid/', 'https://example.invalid/a b',
      'file:///private/Document.txt', 'ftp://example.invalid/', 'tockteam://extension/', '/private/Document.txt',
      'https://example.invalid/' + 'a'.repeat(4096)].map(url => ({ kind: 'suitable', url })),
    { kind: 'all', [Symbol('hidden')]: true }, Object.assign(Object.create({ inherited: true }), { kind: 'all' }),
  ]) assert.equal(validate(input), false, JSON.stringify(input))
})

test('application request validation never invokes accessors or accepts hidden wire data', () => {
  let reads = 0
  for (const input of [
    { get kind() { reads++; return 'all' } },
    { kind: 'default', get path() { reads++; return '/private/Document.txt' } },
    { kind: 'default', get url() { reads++; return 'https://example.invalid/' } },
    Object.defineProperty({}, 'kind', { value: 'all' }),
    Object.defineProperty({ kind: 'default' }, 'path', { value: '/private/Document.txt' }),
  ]) assert.equal(validate(input), false)
  assert.equal(reads, 0)
  assert.equal(validate(Object.assign(Object.create(null), { kind: 'all' })), true)
})
