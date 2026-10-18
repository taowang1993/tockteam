import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastPreferenceStore } from '../src/user-raycast-preference-store.ts'

function fixture(t: TestContext, current: () => void = () => {}) {
  const root = fs.mkdtempSync(join(tmpdir(), 'tockteam-raycast-preference-store-'))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const path = join(root, 'preferences.json')
  const store = createUserRaycastPreferenceStore(path, 'store-fixture', current)
  return { root, path, store }
}

test('preference publication cleans its private files if approval changes before publication', t => {
  let revoke = false, root = ''
  const f = fixture(t, () => {
    if (revoke && fs.readdirSync(root).some(name => name.endsWith('.tmp'))) throw Error('Approval changed')
  })
  root = f.root
  const first = f.store.update(null, { secret: 'Before' }, () => {})
  const before = fs.readFileSync(f.path)
  revoke = true
  assert.throws(() => f.store.update(first.revision, { secret: 'After' }, () => {}), /Approval changed/u)
  assert.deepEqual(fs.readFileSync(f.path), before)
  assert.deepEqual(fs.readdirSync(root), ['preferences.json'])
})

for (const failure of ['writeFileSync', 'fsyncSync', 'renameSync'] as const) {
  test(`preference ${failure} failures preserve saved bytes and clean owned staging files`, t => {
    const f = fixture(t), first = f.store.update(null, { secret: 'Before' }, () => {})
    const before = fs.readFileSync(f.path), originalWrite = fs.writeFileSync
    const replacement = failure === 'writeFileSync' ? (fd: fs.PathOrFileDescriptor) => {
      originalWrite(fd, 'Interrupted Private Data')
      throw Error('Injected write failure')
    } : () => { throw Error('Injected persistence failure') }
    const mocked = t.mock.method(fs, failure, replacement)
    syncBuiltinESMExports()
    try { assert.throws(() => f.store.update(first.revision, { secret: 'After' }, () => {}), /Injected/u) }
    finally { mocked.mock.restore(); syncBuiltinESMExports() }
    assert.deepEqual(fs.readFileSync(f.path), before)
    assert.deepEqual(fs.readdirSync(f.root), ['preferences.json'])
    assert.equal(f.store.read().values.secret, 'Before')
  })
}

test('unrelated files are preserved and another writer in the same Host cannot enter publication', t => {
  const f = fixture(t), victim = join(f.root, 'victim')
  fs.writeFileSync(victim, 'Keep This Lock Target')
  fs.symlinkSync(victim, `${f.path}.lock`)
  const first = f.store.update(null, { value: 'Before' }, () => {})
  assert.equal(fs.readFileSync(victim, 'utf8'), 'Keep This Lock Target')
  assert.ok(fs.lstatSync(`${f.path}.lock`).isSymbolicLink())
  let attempted = false
  f.store.update(first.revision, { value: 'First Writer' }, () => {
    attempted = true
    assert.throws(() => createUserRaycastPreferenceStore(f.path, 'store-fixture', () => {}).update(first.revision, { value: 'Second Writer' }, () => {}), /busy/u)
  })
  assert.ok(attempted)
  assert.equal(f.store.read().values.value, 'First Writer')
})

test('corrupt, foreign, oversized, and malformed UTF-8 preference files are preserved', t => {
  const f = fixture(t)
  const valid = { version: 1, extensionId: 'store-fixture', generation: '12345678-1234-1234-1234-123456789012', values: { secret: 'Private' } }
  const invalid = [
    Buffer.from('{'), Buffer.from([0xff]), Buffer.alloc(65537, 0x20),
    Buffer.from(JSON.stringify({ ...valid, extensionId: 'foreign' })),
    Buffer.from(JSON.stringify({ ...valid, extra: true })),
    Buffer.from(JSON.stringify({ ...valid, values: { value: {} } })),
    Buffer.from(JSON.stringify({ ...valid, values: { value: '\ud800' } })),
  ]
  for (const bytes of invalid) {
    fs.writeFileSync(f.path, bytes)
    assert.throws(() => f.store.read(), /invalid|unavailable/u)
    assert.throws(() => f.store.update(null, { secret: 'After' }, () => {}), /invalid|unavailable/u)
    assert.deepEqual(fs.readFileSync(f.path), bytes)
    assert.deepEqual(fs.readdirSync(f.root), ['preferences.json'])
  }
})

test('a changed ancestor or replacement staging file cannot redirect preference writes or cleanup', t => {
  let replace = false, root = '', replacement = ''
  const f = fixture(t, () => {
    if (!replace) return
    const temporary = fs.readdirSync(root).find(name => name.endsWith('.tmp'))
    if (!temporary) return
    replace = false
    const path = join(root, temporary)
    fs.unlinkSync(path); fs.writeFileSync(path, 'Externally Replaced Staging File')
    replacement = path
  })
  root = f.root
  const first = f.store.update(null, { value: 'Before' }, () => {})
  const before = fs.readFileSync(f.path)
  replace = true
  assert.throws(() => f.store.update(first.revision, { value: 'After' }, () => {}), /changed/u)
  assert.deepEqual(fs.readFileSync(f.path), before)
  assert.equal(fs.readFileSync(replacement, 'utf8'), 'Externally Replaced Staging File')
  const moved = `${root}-moved`
  t.after(() => fs.rmSync(moved, { recursive: true, force: true }))
  fs.renameSync(root, moved); fs.mkdirSync(root)
  fs.writeFileSync(join(root, 'Keep'), 'New Owner Data')
  assert.throws(() => f.store.read(), /ancestry changed/u)
  assert.equal(fs.readFileSync(join(root, 'Keep'), 'utf8'), 'New Owner Data')
})
