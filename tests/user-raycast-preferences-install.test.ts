import assert from 'node:assert/strict'
import fs from 'node:fs'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'

const definitions = [
  { name: 'enabled', type: 'checkbox', title: 'Enabled', label: 'Use It', default: false },
  { name: 'language', type: 'dropdown', title: 'Language', default: 'en', data: [{ title: 'English', value: 'en' }, { title: 'French', value: 'fr' }] },
  { name: 'secret', type: 'password', title: 'Secret', required: true },
  { name: 'file', type: 'file', title: 'File' },
  { name: 'folder', type: 'directory', title: 'Folder' },
  { name: 'application', type: 'appPicker', title: 'Application' },
  { name: 'query', type: 'textfield', title: 'Query', placeholder: 'Search', default: 'shared' },
  { name: '__proto__', type: 'textfield', title: 'Prototype', default: 'safe' },
  { name: 'constructor', type: 'textfield', title: 'Constructor', default: 'safe-too' },
  { name: 'count', type: 'textfield', title: 'Count', default: 0 },
]

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-preferences-install-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({
    name: 'preferences-install-fixture', title: 'Preferences Install Fixture', preferences: definitions,
    commands: [
      { name: 'first', mode: 'no-view', preferences: [{ name: 'query', type: 'textfield', title: 'Command Query', default: 'first-default' }] },
      { name: 'second', mode: 'view', preferences: [{ name: 'query', type: 'textfield', title: 'Command Query', default: 'second-default' }] },
    ],
  }))
  writeFileSync(join(source, 'first.js'), "throw new Error('source executed')")
  writeFileSync(join(source, 'second.js'), 'exports.default=function SecondParty(){}')
  const install = new UserRaycastInstall(join(root, 'install'))
  const candidate = install.prepare(source, 'first')
  install.approve(candidate.digest)
  install.enable()
  const stateFile = join(root, 'install', 'state', `${candidate.extensionId}.json`)
  const preferenceFile = `${stateFile}.preferences.v1.json`
  return { root, source, install, candidate, preferenceFile }
}

test('cold preferences expose validated metadata and defaults without creating state', t => {
  const f = fixture(t)
  const first = f.install.preferences('first', f.candidate.digest)
  assert.equal(first.extensionId, f.candidate.extensionId)
  assert.equal(first.command, 'first')
  assert.equal(first.digest, f.candidate.digest)
  assert.equal(first.revision, null)
  assert.deepEqual(first.definitions.map(item => item.kind), ['checkbox', 'dropdown', 'password', 'file', 'directory', 'appPicker', 'textfield', 'textfield', 'textfield', 'textfield'])
  assert.equal(first.definitions[0]?.required, false)
  assert.equal(first.definitions[2]?.required, true)
  assert.ok(first.definitions.every(item => Array.isArray(item.options)))
  assert.deepEqual(first.missingRequired, ['secret'])
  assert.deepEqual(first.values, { enabled: false, language: 'en', secret: '', file: '', folder: '', query: 'first-default', ['__proto__']: 'safe', constructor: 'safe-too', count: 0 })
  assert.equal(existsSync(join(f.root, 'install', 'state')), false, 'reading defaults does not create the state directory')
})

test('saved values survive cold reopen and are shared across commands while command defaults win last', t => {
  const f = fixture(t), snapshot = f.install.preferences('first', f.candidate.digest)
  const saved = f.install.updatePreferences('first', f.candidate.digest, snapshot.revision, { enabled: true, secret: 'private', query: 'saved', count: 0, ['__proto__']: 'own', constructor: 'own-too' })
  assert.equal(saved.values.enabled, true)
  assert.equal(saved.values.query, 'saved')
  assert.notEqual(saved.revision, null)
  const cold = new UserRaycastInstall(join(f.root, 'install'))
  assert.equal(cold.preferences('second', f.candidate.digest).values.query, 'saved')
  assert.equal(cold.preferences('second', f.candidate.digest).values.enabled, true)
  assert.equal(cold.preferences('second', f.candidate.digest).values.secret, 'private')
  assert.equal(cold.preferences('second', f.candidate.digest).values.constructor, 'own-too')
})

test('false, zero, empty strings, and null resets keep their distinct meanings', t => {
  const f = fixture(t), initial = f.install.preferences('first', f.candidate.digest)
  const saved = f.install.updatePreferences('first', f.candidate.digest, initial.revision, { enabled: true, count: 5, secret: '', query: '' })
  const reset = f.install.updatePreferences('first', f.candidate.digest, saved.revision, { enabled: false, count: 0, secret: null, query: null })
  assert.equal(reset.values.enabled, false)
  assert.equal(reset.values.count, 0)
  assert.equal(reset.values.secret, '')
  assert.equal(reset.values.query, 'first-default')
  assert.deepEqual(reset.missingRequired, ['secret'])
})

test('preference updates leave extension LocalStorage bytes unchanged', async t => {
  const f = fixture(t), initial = f.install.preferences('first', f.candidate.digest)
  const storage = createUserRaycastStorage(f.install.statePath(f.candidate.extensionId))
  await storage.setItem('history', 'preserve this')
  const localStoragePath = `${f.install.statePath(f.candidate.extensionId)}.local-storage.v1.json`
  const before = readFileSync(localStoragePath)
  const saved = f.install.updatePreferences('first', f.candidate.digest, initial.revision, { query: 'changed' })
  assert.equal(saved.values.query, 'changed')
  assert.deepEqual(readFileSync(localStoragePath), before)
  assert.equal(await storage.getItem('history'), 'preserve this')
})

test('stale revisions and mismatched or unapproved identities cannot save preferences', t => {
  const f = fixture(t), first = f.install.preferences('first', f.candidate.digest)
  const newer = f.install.updatePreferences('first', f.candidate.digest, first.revision, { query: 'new' })
  assert.throws(() => f.install.updatePreferences('first', f.candidate.digest, first.revision, { query: 'stale' }), /revision|changed|stale/iu)
  assert.throws(() => f.install.preferences('missing', f.candidate.digest), /command|identity|available/iu)
  assert.throws(() => f.install.preferences('first', '0'.repeat(64)), /digest|identity|changed/iu)
  f.install.disable()
  assert.equal(f.install.updatePreferences('first', f.candidate.digest, newer.revision, { query: 'while disabled' }).values.query, 'while disabled')
  f.install.remove()
  assert.throws(() => f.install.preferences('first', f.candidate.digest), /approved|installed|identity|available/iu)
})

test('invalid patch shapes and values fail without changing saved bytes', t => {
  const f = fixture(t), first = f.install.preferences('first', f.candidate.digest)
  const saved = f.install.updatePreferences('first', f.candidate.digest, first.revision, { query: 'keep' })
  const before = readFileSync(f.preferenceFile)
  const getter = Object.defineProperty({}, 'query', { enumerable: true, get() { throw new Error('getter ran') } })
  const symbol = { query: 'bad', [Symbol('extra')]: 'bad' }
  const inherited = Object.assign(Object.create({ query: 'inherited' }), { enabled: true })
  for (const patch of [null, [], getter, symbol, inherited, { unknown: 'bad' }, { enabled: 'yes' }, { language: 'unknown' }, { secret: false }, { query: 'x'.repeat(9000) }]) {
    assert.throws(() => f.install.updatePreferences('first', f.candidate.digest, saved.revision, patch), /patch|preference|value|field|size|invalid/iu)
    assert.deepEqual(readFileSync(f.preferenceFile), before)
  }
})

test('preference state is private and a replaced file or symlink is rejected without touching its target', t => {
  const f = fixture(t), initial = f.install.preferences('first', f.candidate.digest)
  const saved = f.install.updatePreferences('first', f.candidate.digest, initial.revision, { query: 'saved' })
  assert.notEqual(saved.revision, null)
  assert.equal(lstatSync(f.preferenceFile).mode & 0o777, 0o600)
  const bytes = readFileSync(f.preferenceFile)
  const replacement = join(f.root, 'replacement.json')
  writeFileSync(replacement, bytes)
  renameSync(replacement, f.preferenceFile)
  assert.throws(() => f.install.updatePreferences('first', f.candidate.digest, saved.revision, { query: 'late' }), /revision|changed|replaced/iu)
  const target = join(f.root, 'victim.json')
  writeFileSync(target, 'preserve target')
  rmSync(f.preferenceFile)
  symlinkSync(target, f.preferenceFile)
  assert.throws(() => f.install.updatePreferences('first', f.candidate.digest, null, { query: 'attack' }), /symlink|store|storage|changed|invalid/iu)
  assert.equal(readFileSync(target, 'utf8'), 'preserve target')
})

test('corrupt preference state is preserved and source modules are never loaded to read settings', t => {
  const f = fixture(t)
  const snapshot = f.install.preferences('first', f.candidate.digest)
  f.install.updatePreferences('first', f.candidate.digest, snapshot.revision, { query: 'ok' })
  writeFileSync(f.preferenceFile, '{broken')
  const corrupt = readFileSync(f.preferenceFile)
  assert.throws(() => f.install.preferences('first', f.candidate.digest), /invalid|corrupt|unavailable/iu)
  assert.deepEqual(readFileSync(f.preferenceFile), corrupt)
})

test('preference overrides follow a recovered install and uninstall clears them', t => {
  const f = fixture(t), first = f.install.preferences('first', f.candidate.digest)
  f.install.updatePreferences('first', f.candidate.digest, first.revision, { query: 'persist' })
  const manifest = JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')) as { version?: string }
  manifest.version = '2.0.0'
  writeFileSync(join(f.source, 'package.json'), JSON.stringify(manifest))
  const newer = f.install.prepare(f.source, 'first')
  f.install.approve(newer.digest)
  f.install.enable()
  assert.equal(f.install.preferences('first', newer.digest).values.query, 'persist')
  f.install.recoverPrevious()
  f.install.enable()
  assert.equal(f.install.preferences('first', f.candidate.digest).values.query, 'persist')
  f.install.remove()
  const fresh = f.install.prepare(f.source, 'first')
  f.install.approve(fresh.digest)
  f.install.enable()
  assert.equal(f.install.preferences('first', fresh.digest).values.query, 'first-default')
})

test('changed declarations expose invalid saved fields so they can be reset without discarding other settings', t => {
  const f = fixture(t), first = f.install.preferences('first', f.candidate.digest)
  f.install.updatePreferences('first', f.candidate.digest, first.revision, { language: 'en', secret: 'Keep This' })
  const before = readFileSync(f.preferenceFile)
  const manifest = JSON.parse(readFileSync(join(f.source, 'package.json'), 'utf8')) as { version?: string; preferences: Array<{ name: string; data?: Array<{ title: string; value: string }>; default?: unknown }> }
  const language = manifest.preferences.find(preference => preference.name === 'language')!
  language.default = 'fr'; language.data = [{ title: 'French', value: 'fr' }]
  manifest.version = '2.0.0'
  writeFileSync(join(f.source, 'package.json'), JSON.stringify(manifest))
  const newer = f.install.prepare(f.source, 'first')
  f.install.approve(newer.digest)
  const changed = f.install.preferences('first', newer.digest)
  assert.deepEqual(changed.invalidSaved, ['language'])
  assert.equal(changed.values.language, 'fr')
  assert.equal(changed.values.secret, 'Keep This')
  assert.deepEqual(readFileSync(f.preferenceFile), before, 'Reading new declarations preserves old saved bytes')
  const reset = f.install.updatePreferences('first', newer.digest, changed.revision, { language: null })
  assert.deepEqual(reset.invalidSaved, [])
  assert.equal(reset.values.language, 'fr')
  assert.equal(reset.values.secret, 'Keep This')
})

test('unavailable state directories are reported instead of silently substituting defaults', t => {
  const f = fixture(t), initial = f.install.preferences('first', f.candidate.digest)
  f.install.updatePreferences('first', f.candidate.digest, initial.revision, { query: 'Keep This Saved Value' })
  const before = readFileSync(f.preferenceFile), original = fs.lstatSync, state = join(f.root, 'install', 'state')
  const mocked = t.mock.method(fs, 'lstatSync', (path: fs.PathLike, options?: Parameters<typeof fs.lstatSync>[1]) => {
    if (path === state) throw Object.assign(Error('State is unavailable'), { code: 'EACCES' })
    return original(path, options)
  })
  syncBuiltinESMExports()
  try { assert.throws(() => f.install.preferences('first', f.candidate.digest), { code: 'EACCES' }) }
  finally { mocked.mock.restore(); syncBuiltinESMExports() }
  assert.deepEqual(readFileSync(f.preferenceFile), before)
  assert.equal(f.install.preferences('first', f.candidate.digest).values.query, 'Keep This Saved Value')
})
