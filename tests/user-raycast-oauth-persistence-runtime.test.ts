import assert from 'node:assert/strict'
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto'
import { copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { LauncherSecretCodec } from '../src/launcher-persistence.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

function codec(): LauncherSecretCodec {
  const key = randomBytes(32)
  return Object.freeze({ isAvailable: () => true,
    encrypt(value: string) { const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', key, iv), encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]); return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64') },
    decrypt(value: string) { const bytes = Buffer.from(value, 'base64'), cipher = createDecipheriv('aes-256-gcm', key, bytes.subarray(0, 12)); cipher.setAuthTag(bytes.subarray(12, 28)); return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]).toString('utf8') },
  })
}
const summary = (message: UserRaycastMessage): string | undefined => {
  const find = (node: unknown): string | undefined => {
    if (!node || typeof node !== 'object') return
    const current = node as { props?: Record<string, unknown>; children?: unknown[] }
    if (current.props?.title === 'Persistent Credentials' && typeof current.props.subtitle === 'string') return current.props.subtitle
    for (const child of current.children ?? []) { const value = find(child); if (value !== undefined) return value }
  }
  return find(message.root)
}
const persistenceSource = `
    const client=new api.OAuth.PKCEClient({providerName:'Example',providerId:'example',redirectMethod:api.OAuth.RedirectMethod.Web});
    exports.default=function Credentials(){const[result,setResult]=React.useState('Loading');React.useEffect(()=>{let live=true;void(async()=>{try{
      const before=await client.getTokens();
      if(!before)await client.setTokens({accessToken:'fake-persisted-access',refreshToken:'fake-persisted-refresh',idToken:'fake-persisted-id',expiresIn:3600,scope:['read','offline']});
      const value=await client.getTokens();
      if(!value||value.accessToken!=='fake-persisted-access'||value.refreshToken!=='fake-persisted-refresh'||value.idToken!=='fake-persisted-id'||value.scope!=='read offline'||value.expiresIn!==3600)throw Error('Fake credential mismatch');
      if(live)setResult(JSON.stringify({restored:!!before,at:value.updatedAt.toISOString(),scope:value.scope,expiresIn:value.expiresIn}));
    }catch(error){if(live)setResult('Fixture Error: '+error.message)}})();return()=>{live=false}},[]);
      const actions=React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Clear Tokens',onAction:async()=>{await client.removeTokens();setResult(JSON.stringify({removed:(await client.getTokens())===undefined}))}}),React.createElement(api.Action,{title:'Save Again',onAction:async()=>{await client.setTokens({accessToken:'fake-persisted-access',scope:['read','offline']});setResult(JSON.stringify({saved:!!(await client.getTokens())}))}}));
      return React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Persistent Credentials',subtitle:result,actions}));};
  `
test('public SDK tokens survive real child retirement and restore through the selected Main storage binding', { timeout: 25000 }, async t => {
  const secure = codec(), f = await commandOwnerFixture(t, persistenceSource, 'view', {}, 'oauth-persistence-fixture', { oauthSecretCodec: secure })
  await f.open()
  const first = await f.waitRuntime(message => (message.type === 'ready' || message.type === 'patch') && typeof summary(message) === 'string' && summary(message) !== 'Loading')
  const firstText = summary(first)!
  assert.doesNotMatch(firstText, /^Fixture Error:/u)
  const initial = JSON.parse(firstText)
  assert.equal(initial.restored, false); assert.equal(initial.scope, 'read offline'); assert.equal(initial.expiresIn, 3600)
  const state = join(f.root, 'installed', 'state'), file = join(state, readdirSync(state).find(name => name.includes('.oauth.'))!)
  const bytes = readFileSync(file), identity = lstatSync(file, { bigint: true })
  assert.doesNotMatch(bytes.toString('utf8'), /fake-persisted|accessToken|refreshToken|idToken/u)
  await f.owner.close(); await f.open()
  const second = await f.waitRuntime(message => message.sessionId !== first.sessionId && (message.type === 'ready' || message.type === 'patch') && typeof summary(message) === 'string' && summary(message) !== 'Loading')
  const secondText = summary(second)!
  assert.doesNotMatch(secondText, /^Fixture Error:/u)
  assert.deepEqual(JSON.parse(secondText), { ...initial, restored: true })
  assert.deepEqual(readFileSync(file), bytes)
  const after = lstatSync(file, { bigint: true })
  assert.equal(after.ino, identity.ino); assert.equal(after.mtimeNs, identity.mtimeNs); assert.equal(after.ctimeNs, identity.ctimeNs)
  assert.doesNotMatch(JSON.stringify([...f.messages, ...f.runtimeMessages]), /fake-persisted-(?:access|refresh|id)/u)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('Main keeps another catalog installation separate and scoped logout or uninstall preserves the first installation', { timeout: 25000 }, async t => {
  const secure = codec(), f = await commandOwnerFixture(t, persistenceSource, 'view', {}, 'oauth-persistence-fixture', { oauthSecretCodec: secure })
  const settled = (message: UserRaycastMessage) => (message.type === 'ready' || message.type === 'patch') && typeof summary(message) === 'string' && summary(message) !== 'Loading'
  await f.open(); const first = await f.waitRuntime(settled)
  assert.equal(JSON.parse(summary(first)!).restored, false)
  const oldState = join(f.root, 'installed', 'state'), oldFile = join(oldState, readdirSync(oldState).find(name => name.includes('.oauth.'))!), before = readFileSync(oldFile)
  await f.owner.close()
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') }), source = join(f.root, 'second-source')
  assert.equal(catalog.idOf(f.install), 'legacy')
  assert.throws(() => catalog.idOf(new UserRaycastInstall(join(f.root, 'unknown-install'))), /Unknown installation/u)
  assert.equal(existsSync(join(f.root, 'unknown-install')), false)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'other-oauth-fixture', author: 'Fixture Author', title: 'Other OAuth Fixture', commands: [{ name: 'source', mode: 'view' }] }))
  copyFileSync(join(f.root, 'source', 'source.js'), join(source, 'source.js'))
  const candidate = await catalog.prepare(source, 'source'), target = await catalog.approve(candidate.digest)
  target.install.enable(); assert.match(target.id, /^[a-f0-9]{64}$/u); assert.equal(catalog.idOf(target.install), target.id)
  await f.owner.startInstalledCommand({ webContentsId: 61 }, target.install, 'source', undefined, candidate.digest)
  const second = await f.waitRuntime(message => message.sessionId !== first.sessionId && settled(message))
  assert.equal(JSON.parse(summary(second)!).restored, false)
  const state = join(f.root, 'catalog', target.id, 'state'), file = join(state, readdirSync(state).find(name => name.includes('.oauth.'))!)
  const payload = JSON.parse(secure.decrypt(JSON.parse(readFileSync(file, 'utf8')).ciphertext))
  assert.deepEqual(payload.identity, { installationId: target.id, extensionId: 'other-oauth-fixture', providerId: 'example' })
  const clear = f.actions(second).get('Clear Tokens'); assert.ok(clear)
  await f.owner.send({ webContentsId: 61 }, { sessionId: second.sessionId, revision: second.revision, eventId: clear, kind: 'action' })
  const cleared = await f.waitRuntime(message => message.sessionId === second.sessionId && summary(message) === '{"removed":true}')
  await f.waitRuntime(message => message.sessionId === second.sessionId && message.type === 'outcome' && message.eventId === clear && message.succeeded === true)
  assert.equal(existsSync(file), false); assert.deepEqual(readFileSync(oldFile), before)
  const save = f.actions(cleared).get('Save Again'); assert.ok(save)
  await f.owner.send({ webContentsId: 61 }, { sessionId: cleared.sessionId, revision: cleared.revision, eventId: save, kind: 'action' })
  await f.waitRuntime(message => message.sessionId === second.sessionId && summary(message) === '{"saved":true}')
  await f.waitRuntime(message => message.sessionId === second.sessionId && message.type === 'outcome' && message.eventId === save && message.succeeded === true)
  assert.equal(existsSync(file), true)
  await f.owner.close(); await catalog.remove(target.id)
  assert.equal(existsSync(state), false); assert.deepEqual(readFileSync(oldFile), before)
  assert.doesNotMatch(JSON.stringify([...f.messages, ...f.runtimeMessages]), /fake-persisted-(?:access|refresh|id)/u)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

for (const mode of ['unavailable', 'denied', 'revoked-during-encryption'] as const) {
  test(`Main ${mode} storage rejects SDK writes without plaintext state or secret diagnostics`, { timeout: 20000 }, async t => {
    const underlying = codec(); let calls = 0, revoke: (() => void) | undefined
    const secure: LauncherSecretCodec = {
      isAvailable: () => { calls++; return mode !== 'unavailable' },
      encrypt: value => { calls++; const result = underlying.encrypt(value); revoke?.(); return result },
      decrypt: value => { calls++; return underlying.decrypt(value) },
    }
    const f = await commandOwnerFixture(t, persistenceSource, 'view', {}, 'oauth-persistence-fixture', { oauthSecretCodec: secure })
    if (mode === 'denied') f.denyEffects()
    if (mode === 'revoked-during-encryption') revoke = () => f.install.disable()
    await f.open()
    const result = await f.waitRuntime(message => (message.type === 'ready' || message.type === 'patch') && summary(message)?.startsWith('Fixture Error:') === true)
    assert.equal(summary(result), 'Fixture Error: OAuth credentials are unavailable')
    const state = join(f.root, 'installed', 'state')
    assert.equal(readdirSync(state).some(name => name.includes('.oauth.')), false)
    if (mode === 'denied') assert.equal(calls, 0); else assert.ok(calls > 0)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
    assert.doesNotMatch(JSON.stringify([...f.messages, ...f.runtimeMessages]), /fake-persisted-(?:access|refresh|id)/u)
  })
}
