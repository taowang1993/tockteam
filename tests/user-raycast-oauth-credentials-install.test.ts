import assert from 'node:assert/strict'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { LauncherSecretCodec } from '../src/launcher-persistence.ts'

// A first-party test adapter. Production continues to use Desktop's existing secure codec.
function testCodec(key = randomBytes(32)): LauncherSecretCodec {
  return {
    isAvailable: () => true,
    encrypt(plaintext) {
      const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv)
      const bytes = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()])
      return Buffer.concat([iv, cipher.getAuthTag(), bytes]).toString('base64')
    },
    decrypt(ciphertext) {
      const bytes = Buffer.from(ciphertext, 'base64'), decipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12))
      decipher.setAuthTag(bytes.subarray(12, 28))
      return Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]).toString('utf8')
    },
  }
}
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-oauth-credentials-install-')), identity = lstatSync(root), source = join(root, 'source'), installRoot = join(root, 'install')
  assert.equal(identity.mode & 0o777, 0o700)
  t.diagnostic('Owned OAuth credential fixture: '+JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); t.diagnostic('Removed OAuth credential fixture: '+root) })
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'oauth-store-fixture', title: 'OAuth Store Fixture', commands: [{ name: 'first', title: 'First', mode: 'no-view' }] }))
  writeFileSync(join(source, 'first.js'), "throw Error('Fixture source must not execute')")
  const install = new UserRaycastInstall(installRoot), candidate = install.prepare(source, 'first')
  install.approve(candidate.digest); install.enable()
  return { root, installRoot, install, candidate, state: join(installRoot, 'state') }
}

test('approved installation credentials are encrypted, survive a fresh owner, and leave only on scoped removal or uninstall', t => {
  const f = fixture(t), codec = testCodec(), installationId = '1'.repeat(64), at = Date.parse('2026-10-20T01:02:03.456Z')
  t.mock.method(Date, 'now', () => at)
  const first = f.install.oauthTokens(installationId, 'example-provider', f.candidate.digest, codec)
  assert.equal(first.get(), undefined)
  assert.equal(existsSync(f.state), false, 'read does not create credential state')
  const raw = { accessToken: 'fake-private-access', refreshToken: 'fake-private-refresh', idToken: 'fake-private-id', scope: ['read', 'offline'], expiresIn: 3600 }
  first.set(raw); raw.accessToken = 'fake-caller-change'; raw.scope.push('changed')
  const files = readdirSync(f.state)
  assert.equal(files.length, 1)
  const file = join(f.state, files[0]!), bytes = readFileSync(file, 'utf8')
  assert.equal(lstatSync(file).mode & 0o777, 0o600)
  assert.doesNotMatch(bytes, /fake-private|accessToken|refreshToken|idToken|updatedAt/)
  const fresh = new UserRaycastInstall(f.installRoot).oauthTokens(installationId, 'example-provider', f.candidate.digest, codec)
  assert.deepEqual(fresh.get(), { values: { accessToken: 'fake-private-access', refreshToken: 'fake-private-refresh', idToken: 'fake-private-id', scope: 'read offline', expiresIn: 3600 }, updatedAt: at })
  const second = f.install.oauthTokens(installationId, 'another-provider', f.candidate.digest, codec)
  assert.equal(second.get(), undefined)
  second.set({ access_token: 'fake-second-access' })
  first.remove(); assert.equal(fresh.get(), undefined)
  assert.equal(second.get()?.values.accessToken, 'fake-second-access')
  f.install.remove(); assert.equal(existsSync(f.state), false)
  assert.throws(() => second.get(), /unavailable|identity|approved/i)
})

test('a separate first-party Node process restores encrypted tokens without executing command source or rewriting state', t => {
  const f = fixture(t), key = Buffer.alloc(32, 17), codec = testCodec(key), installationId = '2'.repeat(64), at = Date.parse('2026-10-20T02:03:04.567Z')
  t.mock.method(Date, 'now', () => at)
  f.install.oauthTokens(installationId, 'cold-provider', f.candidate.digest, codec).set({ access_token: 'fake-cold-access', expires_in: 600, scope: ['read', 'offline'] })
  const file = join(f.state, readdirSync(f.state)[0]!), before = readFileSync(file), stat = lstatSync(file, { bigint: true })
  const source = `
    import assert from 'node:assert/strict'; import { createDecipheriv } from 'node:crypto';
    import { UserRaycastInstall } from ${JSON.stringify(pathToFileURL(resolve('src/user-raycast-install.ts')).href)};
    const codec = { isAvailable: () => true, encrypt() { throw Error('Read must not encrypt') }, decrypt(value) {
      const bytes = Buffer.from(value, 'base64'), cipher = createDecipheriv('aes-256-gcm', Buffer.alloc(32, 17), bytes.subarray(0, 12));
      cipher.setAuthTag(bytes.subarray(12, 28)); return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8');
    } };
    const saved = new UserRaycastInstall(${JSON.stringify(f.installRoot)}).oauthTokens(${JSON.stringify(installationId)}, 'cold-provider', ${JSON.stringify(f.candidate.digest)}, codec).get();
    assert.deepEqual(saved, { values: { accessToken: 'fake-cold-access', expiresIn: 600, scope: 'read offline' }, updatedAt: ${at} });
    process.stdout.write('Owned credential reopen passed');
  `
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', source], { encoding: 'utf8', timeout: 10000, env: { ...process.env, NODE_DISABLE_COMPILE_CACHE: '1' } })
  assert.equal(child.status, 0, child.stderr); assert.equal(child.signal, null); assert.equal(child.stdout, 'Owned credential reopen passed')
  assert.ok(child.pid > 0); assert.throws(() => process.kill(child.pid, 0), /ESRCH/); t.diagnostic('Stopped OAuth credential child: '+child.pid)
  assert.deepEqual(readFileSync(file), before)
  const after = lstatSync(file, { bigint: true })
  assert.equal(after.ino, stat.ino); assert.equal(after.mtimeNs, stat.mtimeNs); assert.equal(after.ctimeNs, stat.ctimeNs)
})

test('disabled or changed approvals cannot read or write credentials, and invalid tokens create no state', t => {
  const f = fixture(t), codec = testCodec(), store = f.install.oauthTokens('legacy', 'approved-provider', f.candidate.digest, codec)
  assert.throws(() => store.set({ accessToken: '' }), /Invalid OAuth token set/)
  assert.equal(existsSync(f.state), false)
  store.set({ accessToken: 'fake-approved-only' })
  const files = readdirSync(f.state), file = join(f.state, files[0]!), before = readFileSync(file)
  f.install.disable()
  for (const operation of [() => store.get(), () => store.set({ accessToken: 'fake-disabled' }), () => store.remove()]) assert.throws(operation, /approved|identity|unavailable/i)
  assert.deepEqual(readFileSync(file), before)
  assert.throws(() => f.install.oauthTokens('legacy', 'approved-provider', '0'.repeat(64), codec), /approved|identity|unavailable/i)
  assert.deepEqual(readdirSync(f.state), files)
  f.install.enable()
  assert.equal(store.get()?.values.accessToken, 'fake-approved-only')
})

test('the secure adapter retains every maximum-size escaped token field without truncation', t => {
  const f = fixture(t), codec = testCodec(), store = f.install.oauthTokens('legacy', 'maximum-provider', f.candidate.digest, codec)
  const escaped = '"\\'.repeat(4096), values = { accessToken: escaped, refreshToken: escaped, idToken: escaped, scope: escaped, expiresIn: 3600 }
  store.set(values)
  assert.deepEqual(store.get()?.values, values)
  const file = join(f.state, readdirSync(f.state)[0]!), before = readFileSync(file)
  assert.throws(() => store.set({ ...values, accessToken: escaped+'x' }), /Invalid OAuth token set/)
  assert.deepEqual(readFileSync(file), before)
})
