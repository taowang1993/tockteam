import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { LauncherSecretCodec } from '../src/launcher-persistence.ts'
import { createUserRaycastOAuthCredentialStore } from '../src/user-raycast-oauth-credentials.ts'

const identity = Object.freeze({ installationId: 'legacy', extensionId: 'com_example_calendar', providerId: 'oauth-provider' })
const secret = 'fake-oauth-secret-do-not-print'

function fixture(t: TestContext, options: { identity?: typeof identity; now?: () => number; current?: () => void } = {}) {
  const root = fs.mkdtempSync(join(tmpdir(), 'tockteam-raycast-oauth-core-'))
  fs.chmodSync(root, 0o700)
  const owned = fs.lstatSync(root)
  t.diagnostic('Owned OAuth credential core fixture: '+JSON.stringify({ path: root, dev: owned.dev, ino: owned.ino }))
  t.after(() => { fs.rmSync(root, { recursive: true, force: true }); assert.equal(fs.existsSync(root), false); t.diagnostic('Removed OAuth credential core fixture: '+root) })
  const path = join(root, 'oauth.json')
  const encrypted = new Map<string, string>()
  let available = true
  const codec: LauncherSecretCodec = Object.freeze({
    isAvailable: () => available,
    encrypt: (plaintext: string) => { const ciphertext = randomUUID(); encrypted.set(ciphertext, plaintext); return ciphertext },
    decrypt: (ciphertext: string) => { const plaintext = encrypted.get(ciphertext); if (plaintext === undefined) throw new Error(`Codec leaked ${secret}`); return plaintext },
  })
  const store = createUserRaycastOAuthCredentialStore(path, options.identity ?? identity, codec, options.current ?? (() => {}), options.now)
  return { root, path, store, codec, encrypted, setAvailable: (value: boolean) => { available = value } }
}

const tokens = () => ({ accessToken: 'access-α', refreshToken: 'refresh', idToken: 'id', expiresIn: 3600, scope: ['calendar.read', 'calendar.write'] })
const sanitized = (fn: () => unknown) => assert.throws(fn, error => error instanceof Error && error.message === 'OAuth credentials are unavailable' && !error.message.includes(secret))

test('missing credentials can be read and removed without creating files or touching the codec', t => {
  const f = fixture(t)
  const unexpected = () => { throw Error('Unexpected secure storage access') }
  const store = createUserRaycastOAuthCredentialStore(f.path, identity, { isAvailable: unexpected, encrypt: unexpected, decrypt: unexpected }, () => {})
  assert.equal(store.get(), undefined)
  store.remove()
  assert.deepEqual(fs.readdirSync(f.root), [])
  assert.equal(f.encrypted.size, 0)
})

test('encrypted credentials round-trip normalized Unicode fields without writing plaintext', t => {
  const f = fixture(t, { now: () => 42 })
  f.store.set({ access_token: '日'.repeat(2730), refresh_token: 'a"\\b', scope: ['one', '二'] })
  const stored = fs.readFileSync(f.path, 'utf8')
  assert.equal(stored.includes('日'), false)
  assert.equal(stored.includes(secret), false)
  assert.deepEqual(f.store.get(), { values: { accessToken: '日'.repeat(2730), refreshToken: 'a"\\b', scope: 'one 二' }, updatedAt: 42 })
})

test('saved inputs and returned token snapshots cannot mutate the stored value', t => {
  const f = fixture(t)
  const input = tokens()
  f.store.set(input)
  input.accessToken = 'changed by caller'
  input.scope[0] = 'changed scope'
  const first = f.store.get()!
  assert.equal(first.values.accessToken, 'access-α')
  assert.equal(first.values.scope, 'calendar.read calendar.write')
  assert.throws(() => { (first.values as { accessToken: string }).accessToken = 'changed result' }, TypeError)
  assert.equal(f.store.get()!.values.accessToken, 'access-α')
})

test('credentials are bound to installation, extension, and provider identity', t => {
  const f = fixture(t)
  f.store.set(tokens())
  const before = fs.readFileSync(f.path)
  for (const other of [
    { ...identity, installationId: 'a'.repeat(64) },
    { ...identity, extensionId: 'com_example_mail' },
    { ...identity, providerId: 'other-provider' },
  ]) {
    const store = createUserRaycastOAuthCredentialStore(f.path, other, f.codec, () => {})
    sanitized(() => store.get())
    sanitized(() => store.set(tokens()))
    sanitized(() => store.remove())
    assert.deepEqual(fs.readFileSync(f.path), before)
  }
})

test('an encrypted credential file copied across identities cannot be accepted or overwritten', t => {
  const f = fixture(t)
  f.store.set(tokens())
  const copied = join(f.root, 'copy.json'), bytes = fs.readFileSync(f.path)
  fs.writeFileSync(copied, bytes, { mode: 0o600 })
  const copyStore = createUserRaycastOAuthCredentialStore(copied, { ...identity, providerId: 'other-provider' }, f.codec, () => {})
  sanitized(() => copyStore.get())
  sanitized(() => copyStore.set(tokens()))
  assert.deepEqual(fs.readFileSync(copied), bytes)
})

test('unavailable codec fails closed and preserves existing ciphertext', t => {
  const f = fixture(t)
  f.store.set(tokens())
  const before = fs.readFileSync(f.path)
  f.setAvailable(false)
  sanitized(() => f.store.get())
  sanitized(() => f.store.set({ accessToken: secret }))
  sanitized(() => f.store.remove())
  assert.deepEqual(fs.readFileSync(f.path), before)
  assert.equal(fs.readFileSync(f.path, 'utf8').includes(secret), false)
})

test('corrupt, foreign, oversized, malformed UTF-8, and invalid timestamp payloads stay untouched', t => {
  const f = fixture(t)
  f.store.set(tokens())
  const valid = JSON.parse(fs.readFileSync(f.path, 'utf8')) as Record<string, unknown>
  const originalCipher = valid.ciphertext as string
  const plaintext = f.encrypted.get(originalCipher)!
  const parsed = JSON.parse(plaintext) as Record<string, unknown>
  const badTimestamp = f.codec.encrypt(JSON.stringify({ ...parsed, updatedAt: 1.25 }))
  const foreignOwner = JSON.stringify({ ...valid, owner: 'f'.repeat(64) })
  const badTimestampFile = JSON.stringify({ ...valid, ciphertext: badTimestamp })
  const invalid = [
    Buffer.from('{'), Buffer.from([0xff]), Buffer.alloc(256 * 1024 + 1, 0x20),
    Buffer.from(foreignOwner), Buffer.from(JSON.stringify({ ...valid, extra: true })),
    Buffer.from(badTimestampFile), Buffer.from(JSON.stringify({ ...valid, ciphertext: 'not-a-uuid' })),
  ]
  for (const bytes of invalid) {
    fs.writeFileSync(f.path, bytes, { mode: 0o600 })
    sanitized(() => f.store.get())
    sanitized(() => f.store.set(tokens()))
    assert.deepEqual(fs.readFileSync(f.path), bytes)
  }
})

test('codec failures are sanitized and preserve previous encrypted bytes', t => {
  const f = fixture(t)
  f.store.set(tokens())
  const before = fs.readFileSync(f.path)
  const throwing: LauncherSecretCodec = Object.freeze({
    isAvailable: () => true,
    encrypt: () => { throw new Error(`cannot encrypt ${secret}`) },
    decrypt: () => { throw new Error(`cannot decrypt ${secret}`) },
  })
  const store = createUserRaycastOAuthCredentialStore(f.path, identity, throwing, () => {})
  sanitized(() => store.get())
  sanitized(() => store.set(tokens()))
  assert.deepEqual(fs.readFileSync(f.path), before)
  const encryptFailure = createUserRaycastOAuthCredentialStore(join(f.root, 'empty.json'), identity, Object.freeze({
    isAvailable: () => true,
    encrypt: () => { throw new Error(`cannot encrypt ${secret}`) },
    decrypt: (ciphertext: string) => ciphertext,
  }), () => {})
  sanitized(() => encryptFailure.set(tokens()))
  assert.equal(fs.existsSync(join(f.root, 'empty.json')), false)
})

test('symlink, hardlink, unsafe-mode, and replaced-parent files preserve their targets', t => {
  const f = fixture(t)
  const victim = join(f.root, 'victim')
  fs.writeFileSync(victim, 'keep victim bytes', { mode: 0o600 })
  fs.symlinkSync(victim, f.path)
  sanitized(() => f.store.get())
  sanitized(() => f.store.set(tokens()))
  assert.equal(fs.readFileSync(victim, 'utf8'), 'keep victim bytes')
  fs.unlinkSync(f.path)
  fs.writeFileSync(f.path, 'keep hardlink bytes', { mode: 0o600 })
  fs.linkSync(f.path, join(f.root, 'hardlink'))
  sanitized(() => f.store.get())
  sanitized(() => f.store.remove())
  assert.equal(fs.readFileSync(join(f.root, 'hardlink'), 'utf8'), 'keep hardlink bytes')
  fs.unlinkSync(f.path); fs.unlinkSync(join(f.root, 'hardlink'))
  f.store.set(tokens()); fs.chmodSync(f.path, 0o644)
  const unsafe = fs.readFileSync(f.path)
  sanitized(() => f.store.get())
  sanitized(() => f.store.set(tokens()))
  assert.deepEqual(fs.readFileSync(f.path), unsafe)
  fs.chmodSync(f.path, 0o600)
  fs.chmodSync(f.root, 0o755)
  const safeFile = fs.readFileSync(f.path)
  sanitized(() => f.store.get())
  sanitized(() => f.store.set(tokens()))
  assert.deepEqual(fs.readFileSync(f.path), safeFile)
  fs.chmodSync(f.root, 0o700)
})

for (const failure of ['writeFileSync', 'fsyncSync', 'renameSync'] as const) {
  test(`${failure} failure keeps prior credentials and removes only its staging file`, t => {
    const f = fixture(t)
    f.store.set(tokens())
    const before = fs.readFileSync(f.path), originalWrite = fs.writeFileSync
    const replacement = failure === 'writeFileSync' ? (fd: fs.PathOrFileDescriptor) => {
      originalWrite(fd, 'Interrupted encrypted data')
      throw Error('Injected filesystem failure')
    } : () => { throw Error('Injected filesystem failure') }
    const mocked = t.mock.method(fs, failure, replacement)
    syncBuiltinESMExports()
    try { sanitized(() => f.store.set({ accessToken: 'next' })) }
    finally { mocked.mock.restore(); syncBuiltinESMExports() }
    assert.deepEqual(fs.readFileSync(f.path), before)
    assert.deepEqual(fs.readdirSync(f.root).sort(), ['oauth.json'])
    assert.equal(f.store.get()!.values.accessToken, 'access-α')
  })
}

test('approval revocation during codec work preserves the current file and sanitizes codec errors', t => {
  let revoked = false
  const f = fixture(t, { current: () => { if (revoked) throw new Error(`revoked ${secret}`) } })
  f.store.set(tokens())
  const before = fs.readFileSync(f.path)
  revoked = true
  sanitized(() => f.store.set({ accessToken: 'next' }))
  assert.deepEqual(fs.readFileSync(f.path), before)
  assert.equal(fs.readdirSync(f.root).length, 1)
})

test('an externally replaced staging file is preserved when approval changes before publish', t => {
  let replace = false, replacementPath = ''
  const f = fixture(t, { current: () => {
    if (!replace) return
    const temporary = fs.readdirSync(f.root).find(name => name.endsWith('.tmp'))
    if (!temporary) return
    replace = false
    replacementPath = join(f.root, temporary)
    fs.unlinkSync(replacementPath)
    fs.writeFileSync(replacementPath, 'externally replaced staging bytes', { mode: 0o600 })
    throw Error('approval revoked')
  } })
  f.store.set(tokens())
  const before = fs.readFileSync(f.path)
  replace = true
  sanitized(() => f.store.set({ accessToken: 'next' }))
  assert.deepEqual(fs.readFileSync(f.path), before)
  assert.equal(fs.readFileSync(replacementPath, 'utf8'), 'externally replaced staging bytes')
})

test('revocation after staging creation cleans the unchanged private staging inode', t => {
  let revoke = false
  let root = ''
  const f = fixture(t, { current: () => {
    if (revoke && fs.readdirSync(root).some(name => name.endsWith('.tmp'))) throw new Error(`revoked ${secret}`)
  } })
  root = f.root
  f.store.set({ accessToken: 'before' })
  const before = fs.readFileSync(f.path)
  revoke = true
  sanitized(() => f.store.set({ accessToken: 'after' }))
  assert.deepEqual(fs.readFileSync(f.path), before)
  assert.deepEqual(fs.readdirSync(f.root), ['oauth.json'])
})

test('same-Host reentrant writers are rejected while the first publication succeeds', t => {
  let armed = false, nestedRejected = false
  let f: ReturnType<typeof fixture>
  const current = () => {}
  f = fixture(t, { current })
  const reentrantCodec: LauncherSecretCodec = Object.freeze({
    isAvailable: () => true,
    encrypt: plaintext => {
      if (armed) {
        armed = false
        sanitized(() => createUserRaycastOAuthCredentialStore(f.path, identity, f.codec, () => {}).set({ accessToken: 'nested' }))
        nestedRejected = true
      }
      return f.codec.encrypt(plaintext)
    },
    decrypt: ciphertext => f.codec.decrypt(ciphertext),
  })
  f = { ...f, store: createUserRaycastOAuthCredentialStore(f.path, identity, reentrantCodec, current) }
  f.store.set({ accessToken: 'before' })
  armed = true
  f.store.set({ accessToken: 'first' })
  assert.equal(nestedRejected, true)
  assert.equal(f.store.get()!.values.accessToken, 'first')
})

test('a parent directory replaced during approval cannot redirect a credential write', t => {
  let replace = false, root = '', moved = ''
  t.after(() => { if (moved) { fs.rmSync(moved, { recursive: true, force: true }); assert.equal(fs.existsSync(moved), false); t.diagnostic('Removed OAuth credential moved fixture: '+moved) } })
  const f = fixture(t, { current: () => {
    if (!replace || !fs.readdirSync(root).some(name => name.endsWith('.tmp'))) return
    replace = false
    moved = `${root}-moved`
    fs.renameSync(root, moved)
    fs.mkdirSync(root, { mode: 0o700 })
    fs.writeFileSync(join(root, 'keep'), 'replacement owner data', { mode: 0o600 })
  } })
  root = f.root
  f.store.set({ accessToken: 'before' })
  const before = fs.readFileSync(f.path)
  replace = true
  sanitized(() => f.store.set({ accessToken: 'after' }))
  assert.equal(fs.readFileSync(join(root, 'keep'), 'utf8'), 'replacement owner data')
  assert.deepEqual(fs.readFileSync(join(moved, 'oauth.json')), before)
})

test('first write rechecks ancestry after codec work replaces the parent', t => {
  const root = fs.mkdtempSync(join(tmpdir(), 'tockteam-raycast-oauth-first-write-'))
  fs.chmodSync(root, 0o700)
  const owned = fs.lstatSync(root)
  t.diagnostic('Owned OAuth credential first-write fixture: '+JSON.stringify({ path: root, dev: owned.dev, ino: owned.ino }))
  const path = join(root, 'oauth.json')
  let moved = '', encrypted = false, replaced = false
  const ciphertexts = new Map<string, string>()
  const codec: LauncherSecretCodec = Object.freeze({
    isAvailable: () => true,
    encrypt: plaintext => { encrypted = true; const ciphertext = randomUUID(); ciphertexts.set(ciphertext, plaintext); return ciphertext },
    decrypt: ciphertext => { const plaintext = ciphertexts.get(ciphertext); if (plaintext === undefined) throw Error('missing fixture ciphertext'); return plaintext },
  })
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true })
    assert.equal(fs.existsSync(root), false); t.diagnostic('Removed OAuth credential first-write fixture: '+root)
    if (moved) { fs.rmSync(moved, { recursive: true, force: true }); assert.equal(fs.existsSync(moved), false); t.diagnostic('Removed OAuth credential moved fixture: '+moved) }
  })
  const store = createUserRaycastOAuthCredentialStore(path, identity, codec, () => {
    if (!encrypted || replaced) return
    replaced = true
    moved = `${root}-moved`
    fs.renameSync(root, moved)
    fs.mkdirSync(root, { mode: 0o700 })
    fs.writeFileSync(join(root, 'marker'), 'replacement directory owner', { mode: 0o600 })
  })
  sanitized(() => store.set({ accessToken: 'first credential' }))
  assert.deepEqual(fs.readdirSync(root), ['marker'])
  assert.equal(fs.readFileSync(join(root, 'marker'), 'utf8'), 'replacement directory owner')
  assert.equal(fs.existsSync(join(root, 'oauth.json')), false)
})

test('remove deletes only this credential file and leaves sibling files intact', t => {
  const f = fixture(t), sibling = join(f.root, 'other-provider.json')
  fs.writeFileSync(sibling, 'other provider data', { mode: 0o600 })
  f.store.set(tokens())
  f.store.remove()
  assert.equal(fs.existsSync(f.path), false)
  assert.equal(fs.readFileSync(sibling, 'utf8'), 'other provider data')
  assert.deepEqual(fs.readdirSync(f.root), ['other-provider.json'])
})

test('sealed identity and token metadata remain validated when the public envelope is copied or altered', t => {
  const f = fixture(t)
  f.store.set(tokens())
  const raw = JSON.parse(fs.readFileSync(f.path, 'utf8')), payload = JSON.parse(f.encrypted.get(raw.ciphertext)!)
  for (const changed of [
    { ...payload, identity: { ...identity, providerId: 'foreign-provider' } },
    { ...payload, tokens: { ...payload.tokens, unknownPrivateField: 'foreign data' } },
    { ...payload, tokens: { accessToken: '' } },
    { ...payload, updatedAt: 8.64e15 + 1 },
  ]) {
    const bytes = JSON.stringify({ ...raw, ciphertext: f.codec.encrypt(JSON.stringify(changed)) })
    fs.writeFileSync(f.path, bytes)
    for (const operation of [() => f.store.get(), () => f.store.set(tokens()), () => f.store.remove()]) sanitized(operation)
    assert.equal(fs.readFileSync(f.path, 'utf8'), bytes)
  }
})

test('an invalid storage clock cannot replace previously saved credentials', t => {
  let now = 1000
  const f = fixture(t, { now: () => now })
  f.store.set(tokens()); const before = fs.readFileSync(f.path)
  for (const value of [NaN, Infinity, 1.5, 8.64e15 + 1]) {
    now = value; sanitized(() => f.store.set({ accessToken: 'new' }))
    assert.deepEqual(fs.readFileSync(f.path), before)
  }
  assert.equal(f.store.get()?.updatedAt, 1000)
})
