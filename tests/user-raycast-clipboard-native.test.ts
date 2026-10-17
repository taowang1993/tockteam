import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as clipboardModule from '../src/user-raycast-clipboard.ts'

type Request = Readonly<{ kind: 'content' | 'text' }>
type Deps = { isCurrent: () => boolean; signal: AbortSignal; formats: () => string[]; text: () => string; html: () => string; fileURL: () => string }
const read = (request: Request, deps: Deps): unknown => {
  const method = (clipboardModule as Record<string, unknown>).readUserRaycastClipboard
  assert.equal(typeof method, 'function', 'A finite owned Desktop clipboard reader is required')
  return (method as (request: Request, deps: Deps) => unknown)(request, deps)
}
const deps = (overrides: Partial<Deps> = {}): Deps => ({ isCurrent: () => true, signal: new AbortController().signal,
  formats: () => ['text/plain', 'text/html'], text: () => 'Fixture 字', html: () => '<p>Inert</p>', fileURL: () => 'file:///fixture/Note%20%231.md', ...overrides })

test('the finite Desktop clipboard reader returns plain text, inert HTML and a decoded local file path', () => {
  assert.deepEqual(read({ kind: 'content' }, deps()), { text: 'Fixture 字', html: '<p>Inert</p>', file: '/fixture/Note #1.md' })
  assert.equal(read({ kind: 'text' }, deps()), 'Fixture 字')
})

test('text-only reads never inspect HTML or file formats and distinguish an absent plain-text format', () => {
  const prohibited = (): never => { throw Error('Rich clipboard reads are prohibited') }
  assert.equal(read({ kind: 'text' }, deps({ html: prohibited, fileURL: prohibited })), 'Fixture 字')
  assert.equal(read({ kind: 'text' }, deps({ formats: () => ['text/html'], text: prohibited, html: prohibited, fileURL: prohibited })), null)
  assert.equal(read({ kind: 'text' }, deps({ text: () => '' })), '')
  assert.deepEqual(read({ kind: 'content' }, deps({ formats: () => [], text: () => '', html: prohibited, fileURL: () => '' })), { text: '' })
})

test('known macOS text/HTML type aliases are read without exposing the native format table', () => {
  for (const formats of [['public.utf8-plain-text', 'public.html'], ['NSStringPboardType', 'NSHTMLPboardType']]) {
    assert.deepEqual(read({ kind: 'content' }, deps({ formats: () => formats, fileURL: () => '' })), { text: 'Fixture 字', html: '<p>Inert</p>' })
    assert.equal(read({ kind: 'text' }, deps({ formats: () => formats })), 'Fixture 字')
  }
})

test('retired or aborted owners never read clipboard data, including retirement between native calls', () => {
  let calls = 0
  const controller = new AbortController(); controller.abort()
  const touch = (): never => { calls++; throw Error('Must Not Read') }
  for (const overrides of [{ isCurrent: () => false }, { signal: controller.signal }]) {
    assert.throws(() => read({ kind: 'content' }, deps({ ...overrides, formats: touch, text: touch, html: touch, fileURL: touch })), /no longer current/)
  }
  assert.equal(calls, 0)
  for (const phase of ['formats', 'text', 'html', 'fileURL'] as const) {
    let current = true, laterCalls = 0
    const source = deps({ isCurrent: () => current })
    const original = source[phase]
    Object.assign(source, { [phase]: () => { current = false; return original() } })
    const phases = ['formats', 'text', 'html', 'fileURL'] as const
    for (const later of phases.slice(phases.indexOf(phase) + 1)) Object.assign(source, { [later]: () => { laterCalls++; throw Error('Retired data must not be read') } })
    assert.throws(() => read({ kind: 'content' }, source), /no longer current/); assert.equal(laterCalls, 0)
  }
})

test('invalid, sparse or accessor format tables reject before a content method runs', () => {
  let getters = 0, contentReads = 0
  const accessor = Object.defineProperty(['text/plain'], '0', { enumerable: true, get() { getters++; return 'text/plain' } })
  const content = (): never => { contentReads++; throw Error('Must Not Read') }
  for (const formats of [null, {}, Array(1), accessor, Array(129).fill('text/plain'), ['x'.repeat(257)], ['\ud800'], Object.assign(['text/plain'], { extra: true })]) {
    assert.throws(() => read({ kind: 'content' }, deps({ formats: () => formats as string[], text: content, html: content, fileURL: content })), /Invalid Clipboard formats/)
  }
  assert.equal(getters, 0); assert.equal(contentReads, 0)
})

test('unsafe file URLs reject rather than degrading to a different path or opening anything', () => {
  for (const fileURL of ['http://example.invalid/note', 'file://remote.invalid/note', 'file:///note?query', 'file:///note#fragment',
    'file:///a%2Fb', 'file:///bad%zz', 'file:///nul%00file', 'file:///raw space', 'file:///bad\ud800', 'file:///'+ 'x'.repeat(12307)]) {
    assert.throws(() => read({ kind: 'content' }, deps({ fileURL: () => fileURL })), /Invalid Clipboard|invalid or oversized/)
  }
})

test('bad native text never becomes a fabricated missing format or partially valid content', () => {
  for (const text of [null, 1, '\ud800', 'x'.repeat(65536)]) {
    assert.throws(() => read({ kind: 'text' }, deps({ text: () => text as string })), /invalid or oversized/)
  }
  assert.throws(() => read({ kind: 'content' }, deps({ html: () => '字'.repeat(22000) })), /invalid or oversized/)
  assert.throws(() => read({ kind: 'content' }, deps({ text: () => 'x'.repeat(40000), html: () => 'y'.repeat(40000), fileURL: () => '' })), /invalid or oversized/)
})

test('a native read refusal is propagated and does not consume or replace the next clipboard result', () => {
  assert.throws(() => read({ kind: 'text' }, deps({ text: () => { throw Error('Fixture Clipboard Unavailable') } })), /Fixture Clipboard Unavailable/)
  assert.equal(read({ kind: 'text' }, deps({ text: () => 'Recovered' })), 'Recovered')
})
