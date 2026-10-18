import assert from 'node:assert/strict'
import test from 'node:test'
import { formatTockTutorDiagnostics } from '../src/tocktutor-diagnostics.ts'

const info = { version: '0.1.7', platform: 'darwin' as const, preview: null,
  appDataPath: '/Users/private-person/Secrets', dshHome: '/Users/private-person/DSH', profile: 'private-profile-secret' }
const runtime = { status: 'ready' as const, bundledPlugins: ['private-plugin-name', 'other-private-name'],
  logTail: ['SECRET_API_KEY', 'Authorization: Bearer token'], runtimeUrl: 'http://127.0.0.1:123/?secret=token', profile: 'private-profile-secret' }

test('Copy Diagnostics allowlists operational facts and excludes local paths, URLs, logs, credentials, profiles and plugin names', () => {
  const text = formatTockTutorDiagnostics(info, runtime, { colorScheme: 'dark', skinId: null })
  assert.deepEqual(JSON.parse(text), { app: 'TockTeam Desktop', version: '0.1.7', platform: 'darwin', surface: 'TockTutor',
    appearance: { colorScheme: 'dark', skin: 'None' }, runtime: { status: 'ready', bundledPluginCount: 2 }, preview: false })
  for (const secret of ['private-person', 'Secrets', 'DSH', 'private-profile-secret', 'private-plugin-name', 'SECRET_API_KEY', 'Bearer', '127.0.0.1', 'token']) assert.equal(text.includes(secret), false)
})

test('Copy Diagnostics does not serialize arbitrary strings or additional bridge fields', () => {
  const unsafe = { ...info, version: 'private-version-secret\nBearer token', platform: 'private-platform-secret', preview: { pluginId: 'SECRET_PLUGIN', transactionId: 'SECRET_TRANSACTION' }, extra: 'SECRET_EXTRA' }
  const invalidRuntime = { ...runtime, status: 'private-runtime-secret', bundledPlugins: ['SECRET_PLUGIN'] }
  const text = formatTockTutorDiagnostics(unsafe as Parameters<typeof formatTockTutorDiagnostics>[0], invalidRuntime as typeof runtime, { colorScheme: 'private-color-secret', skinId: 'private-skin-secret' })
  assert.deepEqual(JSON.parse(text), { app: 'TockTeam Desktop', version: 'Unknown', platform: 'Unknown', surface: 'TockTutor',
    appearance: { colorScheme: 'Unknown', skin: 'Unknown' }, runtime: { status: 'Unknown', bundledPluginCount: 1 }, preview: true })
  assert.doesNotMatch(text, /SECRET|private-|Bearer|token/u)
})

test('Copy Diagnostics recognizes only the existing skin catalog IDs', () => {
  for (const skinId of ['tockteam-skin-navy', 'tockteam-skin-jade', 'tockteam-skin-ember']) {
    assert.equal(JSON.parse(formatTockTutorDiagnostics(info, runtime, { colorScheme: 'light', skinId })).appearance.skin, skinId)
  }
})
