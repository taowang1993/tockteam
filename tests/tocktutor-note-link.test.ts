import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import test from 'node:test'
import { parseTockTutorProtocol, resolveTockTutorProtocolRequest } from '../src/desktop-native-policy.ts'
import { tockTutorNoteLink } from '../plugins/tocktutor/packages/tockteam-tocktutor-workbench/src/note-link.ts'

const vaultId = `vault:${'a'.repeat(64)}`
const known = [
  { id: vaultId, generation: 12, name: 'Research', path: resolve('/fixture/first') },
  { id: `vault:${'b'.repeat(64)}`, generation: 14, name: 'Research', path: resolve('/fixture/second') },
]

test('opens a registered vault by its stable ID even when vault names collide', () => {
  const path = 'Notes/课题 #1 & 100%.md'
  const link = new URL('tocktutor://open')
  link.searchParams.set('vault', vaultId)
  link.searchParams.set('file', path)
  const request = parseTockTutorProtocol(link.href)
  assert.deepEqual(request, { action: 'open', vault: vaultId, file: path })
  assert.deepEqual(resolveTockTutorProtocolRequest(request, known, known[1]), {
    request: { action: 'open', vaultId, file: path },
  })
})

for (const path of ['Notes/课题 #1 & 100%.md', 'A + B.canvas', 'Folder/100%25.base', 'Other.markdown']) {
  test(`generated local link round-trips ${path} without paths or generation tokens`, () => {
    const link = tockTutorNoteLink({ id: vaultId, generation: 1 }, path)
    assert.ok(link)
    const url = new URL(link)
    assert.deepEqual([...url.searchParams.keys()].sort(), ['file', 'vault'])
    assert.deepEqual(resolveTockTutorProtocolRequest(parseTockTutorProtocol(link), known, known[1]), {
      request: { action: 'open', vaultId, file: path },
    })
  })
}

for (const path of ['../Escape.md', '/Absolute.md', 'file:Note.md', 'Folder/Line\nBreak.md', 'image.png', '']) {
  test(`rejects unsafe or unsupported copied targets (${JSON.stringify(path)})`, () => {
    assert.equal(tockTutorNoteLink({ id: vaultId, generation: 1 }, path), null)
  })
}

test('unknown ID selectors never fall back to an active or similarly named vault', () => {
  const unknown = `vault:${'c'.repeat(64)}`
  assert.equal(resolveTockTutorProtocolRequest({ action: 'open', vault: unknown, file: 'Note.md' }, [...known, { ...known[1]!, name: unknown }], known[0]), null)
})

test('preserves legacy named and absolute-path selectors and rejects ambiguous names', () => {
  assert.equal(resolveTockTutorProtocolRequest({ action: 'open', vault: 'Research', file: 'Note.md' }, known, known[0]), null)
  assert.ok(resolveTockTutorProtocolRequest({ action: 'open', vault: 'Research', file: 'Note.md' }, [known[0]!], known[0]))
  assert.ok(resolveTockTutorProtocolRequest({ action: 'open', vault: known[0]!.path, file: 'Note.md' }, known, known[1]))
})
