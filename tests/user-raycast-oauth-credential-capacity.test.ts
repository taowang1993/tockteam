import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { LauncherSecretCodec } from '../src/launcher-persistence.ts'
import { createUserRaycastOAuthCredentialStore } from '../src/user-raycast-oauth-credentials.ts'
import { admitUserRaycastOAuthCredentialBytes, USER_RAYCAST_OAUTH_PROVIDER_LIMIT, USER_RAYCAST_OAUTH_STORAGE_BYTES } from '../src/user-raycast-oauth-credential-quota.ts'

const identity = (providerId: string, extensionId = 'capacity-extension') => ({ installationId: 'legacy', extensionId, providerId })
const target = (extensionId: string, providerHash: string) => `${extensionId}.oauth.${providerHash}.v1.json`
const tokens = (accessToken: string) => ({ accessToken, scope: 'read write' })

function rootFixture(t: TestContext) {
  const root = fs.mkdtempSync(join(tmpdir(), 'tockteam-raycast-oauth-capacity-'))
  fs.chmodSync(root, 0o700)
  const stat = fs.lstatSync(root)
  t.diagnostic(`Owned OAuth capacity fixture: ${JSON.stringify({ path: root, dev: stat.dev, ino: stat.ino })}`)
  t.after(() => {
    fs.rmSync(root, { recursive: true, force: true })
    assert.equal(fs.existsSync(root), false)
    t.diagnostic(`Removed OAuth capacity fixture: ${root}`)
  })
  return root
}

function fakeCodec() {
  const plaintexts = new Map<string, string>()
  const codec: LauncherSecretCodec = Object.freeze({
    isAvailable: () => true,
    encrypt: (plaintext: string) => { const cipher = randomUUID(); plaintexts.set(cipher, plaintext); return cipher },
    decrypt: (cipher: string) => { const plaintext = plaintexts.get(cipher); if (plaintext === undefined) throw Error('unknown fake ciphertext'); return plaintext },
  })
  return { codec, plaintexts }
}

const unavailable = (fn: () => unknown) => assert.throws(fn, error => error instanceof Error && /capacity is unavailable/u.test(error.message))
const credentialsUnavailable = (fn: () => unknown) => assert.throws(fn, error => error instanceof Error && error.message === 'OAuth credentials are unavailable')

test('provider count and aggregate byte limits admit exact boundaries and subtract bytes when replacing a target', t => {
  const root = rootFixture(t)
  const names = Array.from({ length: USER_RAYCAST_OAUTH_PROVIDER_LIMIT }, (_, index) => target(`extension-${index}`, index.toString(16).padStart(64, '0')))
  for (const name of names) fs.writeFileSync(join(root, name), 'x', { mode: 0o600 })
  assert.doesNotThrow(() => admitUserRaycastOAuthCredentialBytes(root, join(root, names[0]!), 1))
  unavailable(() => admitUserRaycastOAuthCredentialBytes(root, join(root, target('extension-overflow', 'f'.repeat(64))), 1))

  fs.rmSync(root, { recursive: true, force: true }); fs.mkdirSync(root, { mode: 0o700 })
  const existing = join(root, target('extension-current', 'a'.repeat(64))), other = join(root, target('extension-other', 'b'.repeat(64)))
  fs.writeFileSync(existing, Buffer.alloc(100), { mode: 0o600 })
  fs.writeFileSync(other, Buffer.alloc(USER_RAYCAST_OAUTH_STORAGE_BYTES - 1), { mode: 0o600 })
  assert.doesNotThrow(() => admitUserRaycastOAuthCredentialBytes(root, existing, 1))
  unavailable(() => admitUserRaycastOAuthCredentialBytes(root, existing, 2))
})

test('preserved orphan staging bytes count toward capacity while the current owned staging file is excluded', t => {
  const root = rootFixture(t), file = join(root, target('extension-current', 'c'.repeat(64)))
  const orphan = `${file}.${randomUUID()}.tmp`, own = `${file}.${randomUUID()}.tmp`
  fs.writeFileSync(orphan, Buffer.alloc(USER_RAYCAST_OAUTH_STORAGE_BYTES - 1), { mode: 0o600 })
  fs.writeFileSync(own, Buffer.alloc(8192), { mode: 0o600 })
  assert.doesNotThrow(() => admitUserRaycastOAuthCredentialBytes(root, file, 1, own))
  unavailable(() => admitUserRaycastOAuthCredentialBytes(root, file, 2, own))
  assert.equal(fs.lstatSync(own).size, 8192)
  assert.equal(fs.lstatSync(orphan).size, USER_RAYCAST_OAUTH_STORAGE_BYTES - 1)
})

test('linked, hard-linked, unsafe-mode, and overfull directories fail admission without changing their contents', t => {
  const linked = rootFixture(t), linkPath = join(linked, target('extension-link', 'd'.repeat(64))), victim = join(linked, 'victim')
  fs.writeFileSync(victim, 'keep', { mode: 0o600 }); fs.symlinkSync(victim, linkPath)
  const linkedBefore = fs.readdirSync(linked).sort()
  unavailable(() => admitUserRaycastOAuthCredentialBytes(linked, join(linked, target('extension-new', 'e'.repeat(64))), 1))
  assert.deepEqual(fs.readdirSync(linked).sort(), linkedBefore); assert.equal(fs.readFileSync(victim, 'utf8'), 'keep')

  const hard = rootFixture(t), hardPath = join(hard, target('extension-hard', 'f'.repeat(64))), secondLink = join(hard, 'second-link')
  fs.writeFileSync(hardPath, 'preserve', { mode: 0o600 }); fs.linkSync(hardPath, secondLink)
  const hardBefore = fs.readdirSync(hard).sort()
  unavailable(() => admitUserRaycastOAuthCredentialBytes(hard, join(hard, target('extension-new', 'e'.repeat(64))), 1))
  assert.deepEqual(fs.readdirSync(hard).sort(), hardBefore); assert.equal(fs.readFileSync(hardPath, 'utf8'), 'preserve')

  const unsafe = rootFixture(t), unsafePath = join(unsafe, target('extension-unsafe', '1'.repeat(64)))
  fs.writeFileSync(unsafePath, 'keep unsafe mode', { mode: 0o600 }); fs.chmodSync(unsafePath, 0o644)
  const unsafeBefore = fs.readFileSync(unsafePath)
  unavailable(() => admitUserRaycastOAuthCredentialBytes(unsafe, join(unsafe, target('extension-new', 'e'.repeat(64))), 1))
  assert.deepEqual(fs.readFileSync(unsafePath), unsafeBefore); assert.equal(fs.lstatSync(unsafePath).mode & 0o777, 0o644)

  const full = rootFixture(t)
  for (let index = 0; index <= 1024; index++) fs.writeFileSync(join(full, `entry-${index}`), '')
  const fullBefore = fs.readdirSync(full).length
  unavailable(() => admitUserRaycastOAuthCredentialBytes(full, join(full, target('extension-new', 'e'.repeat(64))), 1))
  assert.equal(fs.readdirSync(full).length, fullBefore)
})

test('failed publish admission preserves prior encrypted bytes and only removes the staging file it owns unchanged', t => {
  const root = rootFixture(t), file = join(root, target('capacity-extension', '2'.repeat(64))), { codec } = fakeCodec()
  let phase: 'allow' | 'reject' | 'replace' = 'allow', stageName: string | undefined
  const store = createUserRaycastOAuthCredentialStore(file, identity('primary'), codec, () => {}, () => 100, (bytes, staging) => {
    assert.ok(bytes > 0 && bytes <= 256 * 1024)
    admitUserRaycastOAuthCredentialBytes(root, file, bytes, staging)
    if (!staging) return
    stageName = staging
    assert.equal(fs.lstatSync(staging).size, bytes)
    if (phase === 'reject') throw Error('injected second admission rejection')
    if (phase === 'replace') {
      fs.unlinkSync(staging)
      fs.writeFileSync(staging, 'externally replaced staging', { mode: 0o600 })
      throw Error('injected second admission rejection')
    }
  })
  store.set(tokens('prior'))
  const previous = fs.readFileSync(file)

  phase = 'reject'
  credentialsUnavailable(() => store.set(tokens('candidate')))
  assert.deepEqual(fs.readFileSync(file), previous)
  assert.deepEqual(fs.readdirSync(root), [target('capacity-extension', '2'.repeat(64))])

  phase = 'replace'
  credentialsUnavailable(() => store.set(tokens('another candidate')))
  assert.deepEqual(fs.readFileSync(file), previous)
  assert.equal(stageName !== undefined, true)
  assert.equal(fs.readFileSync(stageName!, 'utf8'), 'externally replaced staging')
  assert.deepEqual(fs.readdirSync(root).sort(), [target('capacity-extension', '2'.repeat(64)), stageName!.split('/').at(-1)!].sort())
})

test('a reentrant write to another provider in the same Host storage scope fails while the outer save succeeds', t => {
  const root = rootFixture(t), firstPath = join(root, target('capacity-extension', '3'.repeat(64))), secondPath = join(root, target('capacity-extension', '4'.repeat(64)))
  const { codec } = fakeCodec()
  let second!: ReturnType<typeof createUserRaycastOAuthCredentialStore>, inside = false, rejected = false
  const admit = () => {
    if (inside) return
    inside = true
    try { second.set(tokens('nested')) } catch (error) { rejected = error instanceof Error && error.message === 'OAuth credentials are unavailable' }
    finally { inside = false }
  }
  const first = createUserRaycastOAuthCredentialStore(firstPath, identity('first'), codec, () => {}, () => 100, admit)
  second = createUserRaycastOAuthCredentialStore(secondPath, identity('second'), codec, () => {}, () => 100)
  first.set(tokens('outer'))
  assert.equal(rejected, true)
  assert.equal(first.get()?.values.accessToken, 'outer')
  assert.equal(second.get(), undefined)
})
