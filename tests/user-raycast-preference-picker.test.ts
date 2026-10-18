import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import * as picker from '../src/user-raycast-file-picker.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-preference-picker-')), source = join(root, 'source')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'picker-fixture', title: 'Picker Fixture',
    preferences: ['file', 'directory', 'appPicker', 'textfield'].map(type => ({ name: type, type })), commands: [{ name: 'run', mode: 'no-view' }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(join(root, 'ran'))}, 'ran')`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const candidate = await catalog.prepare(source), installed = await catalog.approve(candidate.digest)
  await catalog.select(installed.id, candidate.digest)
  let closes = 0
  const selection = new UserRaycastInstallSelection({ catalog, blocked: () => false, close: async () => { closes++ } })
  const request = { id: installed.id, digest: candidate.digest, command: 'run', revision: null }
  return { root, catalog, selection, request, closes: () => closes }
}

test('an installed preference can choose a file, folder or application without saving or executing the extension', async t => {
  const f = await fixture(t)
  assert.equal(typeof f.selection.pickPreferences, 'function', 'Installed preferences need a finite Host-owned chooser')
  for (const [name, path] of [['file', '/fixture/Note.md'], ['directory', '/fixture/Folder'], ['appPicker', '/Applications/Fixture.app']] as const) {
    const request = { ...f.request, name }, kinds: string[] = []
    const result = await f.selection.pickPreferences(request, 42, () => true, async (kind, current, signal) => {
      kinds.push(kind); assert.equal(current(), true); assert.equal(signal.aborted, false); return path
    })
    assert.deepEqual(result, { ...request, path }); assert.deepEqual(kinds, [name])
  }
  assert.equal(f.catalog.selected().install.preferences('run', f.request.digest).revision, null)
  assert.equal(f.catalog.selected().install.status().enabled, false)
  assert.equal(f.closes(), 0); assert.equal(existsSync(join(f.root, 'ran')), false)
})

test('preference dialogs choose exactly one item using finite native options', async () => {
  const choose = picker.requestUserRaycastPreferenceSelection
  assert.equal(typeof choose, 'function', 'Preference fields need an owned finite dialog adapter')
  for (const [kind, path, options] of [
    ['file', '/fixture/Note.md', { title: 'Choose Files', properties: ['openFile', 'dontAddToRecent'] }],
    ['directory', '/fixture/Folder', { title: 'Choose Folders', properties: ['openDirectory', 'dontAddToRecent'] }],
    ['appPicker', '/Applications/Fixture.app', { title: 'Choose an Application', properties: ['openFile', 'dontAddToRecent'], filters: [{ name: 'Applications', extensions: ['app'] }], defaultPath: '/Applications' }],
  ] as const) {
    const calls: unknown[] = [], apps: string[] = []
    const result = await choose(kind, { signal: new AbortController().signal, isCurrent: () => true,
      choose: async (value: unknown) => { calls.push(value); return { canceled: false, filePaths: [path] } },
      application: async (value: string) => { apps.push(value); return { name: 'Fixture', path: value } },
    })
    assert.equal(result, path); assert.deepEqual(calls, [options]); assert.deepEqual(apps, kind === 'appPicker' ? [path] : [])
  }
})

test('cancelling a Host preference pick returns null and never saves the choice', async t => {
  const f = await fixture(t), preferenceRequest = { id: f.request.id, digest: f.request.digest, command: f.request.command }
  const before = f.selection.preferences(preferenceRequest, () => true)
  const result = await f.selection.pickPreferences({ ...f.request, name: 'appPicker' }, 42, () => true, async () => null)
  assert.equal(result.path, null)
  assert.deepEqual(f.selection.preferences(preferenceRequest, () => true).values, before.values)
  assert.equal(f.catalog.selected().install.status().enabled, false)
})

test('rejects changed identities, unknown names and scalar fields before opening a chooser', async t => {
  const f = await fixture(t)
  let calls = 0
  const choose = async () => { calls++; return '/fixture/Selected' }
  for (const request of [
    { ...f.request, name: 'file', id: 'b'.repeat(64) }, { ...f.request, name: 'file', digest: 'c'.repeat(64) },
    { ...f.request, name: 'file', command: 'other' }, { ...f.request, name: 'file', revision: 'd'.repeat(64) },
    { ...f.request, name: 'missing' }, { ...f.request, name: 'textfield' },
  ]) await assert.rejects(f.selection.pickPreferences(request, 42, () => true, choose))
  assert.equal(calls, 0)
})

test('a pending native choice reserves the Host until it settles and only its owner can close it', async t => {
  const f = await fixture(t)
  let release!: (path: string | null) => void, signal!: AbortSignal, current!: () => boolean
  const pending = f.selection.pickPreferences({ ...f.request, name: 'file' }, 42, () => true, (_kind, live, abort) => {
    current = live; signal = abort; return new Promise(resolve => { release = resolve })
  })
  try {
    await Promise.resolve()
    assert.equal(f.selection.busy, true); assert.equal(current(), true); assert.equal(signal.aborted, false)
    await assert.rejects(f.selection.updatePreferences({ ...f.request, patch: { textfield: 'Changed' } }, () => true), /busy/)
    await assert.rejects(f.selection.select({ id: f.request.id, digest: f.request.digest }, () => true), /busy/)
    await assert.rejects(f.selection.mutate('disable', { id: f.request.id, digest: f.request.digest }, () => true), /busy/)
    assert.throws(() => f.selection.preferences({ id: f.request.id, digest: f.request.digest, command: f.request.command }, () => true), /busy/)
    await f.selection.closePreferences(99)
    assert.equal(signal.aborted, false)
    let closed = false
    const closing = f.selection.closePreferences(42).then(() => { closed = true })
    assert.equal(signal.aborted, true)
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(closed, false); assert.equal(f.selection.busy, true)
    release('/fixture/Late')
    await assert.rejects(pending, /no longer current/)
    await closing
    assert.equal(closed, true); assert.equal(f.selection.busy, false)
  } finally { release?.(null); await pending.catch(() => {}); await f.selection.closePreferences(42) }
})

test('external owner loss or saved revision changes reject late Host choices', async t => {
  const f = await fixture(t)
  let savedDigest = f.request.digest
  let release!: (path: string | null) => void, current = true
  const pending = f.selection.pickPreferences({ ...f.request, name: 'file' }, 42, () => current, () => new Promise(resolve => { release = resolve }))
  try {
    await Promise.resolve(); current = false; release('/fixture/Owner-Lost')
    await assert.rejects(pending, /no longer current/)
  } finally { release?.(null); await pending.catch(() => {}) }

  const snapshot = f.catalog.selected().install.preferences('run', f.request.digest)
  let finish!: (path: string | null) => void
  const stale = f.selection.pickPreferences({ ...f.request, name: 'file' }, 42, () => true, () => new Promise(resolve => { finish = resolve }))
  try {
    await Promise.resolve()
    const changed = f.catalog.selected().install.updatePreferences('run', f.request.digest, snapshot.revision, { textfield: 'Changed Outside' })
    savedDigest = changed.digest
    finish('/fixture/Stale-Revision')
    await assert.rejects(stale, /preferences changed/)
    assert.equal(changed.values.textfield, 'Changed Outside')
  } finally { finish?.(null); await stale.catch(() => {}) }

  const replacement = join(f.root, 'replacement')
  mkdirSync(replacement)
  writeFileSync(join(replacement, 'package.json'), JSON.stringify({ name: 'replacement-fixture', title: 'Replacement Fixture', commands: [{ name: 'run', mode: 'no-view' }] }))
  writeFileSync(join(replacement, 'run.js'), 'exports.default=()=>{}')
  const next = await f.catalog.prepare(replacement), installed = await f.catalog.approve(next.digest)
  await f.catalog.select(f.request.id, savedDigest)
  const selected = f.catalog.selected(), currentRevision = selected.install.preferences('run', savedDigest).revision
  let chooseNext!: (path: string | null) => void
  const entered = Promise.withResolvers<void>()
  const moved = f.selection.pickPreferences({ id: selected.id, digest: savedDigest, command: 'run', revision: currentRevision, name: 'file' }, 42, () => true, () => new Promise(resolve => {
    chooseNext = resolve; entered.resolve()
  }))
  try {
    await entered.promise
    await f.catalog.select(installed.id, next.digest)
    chooseNext('/fixture/Old-Selection')
    await assert.rejects(moved, /selection changed/)
    assert.equal(f.catalog.selected().id, installed.id)
  } finally { chooseNext?.(null); await moved.catch(() => {}) }
})

test('Host validates returned paths and requires app picker results to be applications', async t => {
  const f = await fixture(t)
  for (const [name, path] of [['appPicker', '/Applications/Not-An-App.txt'], ['file', '/fixture/../Escape'], ['file', '/fixture/Bad\nPath']] as const) {
    await assert.rejects(f.selection.pickPreferences({ ...f.request, name }, 42, () => true, async () => path))
  }
})

test('native adapter rejects pre-aborted requests and waits for a held dialog after abort', async () => {
  const aborted = new AbortController(); aborted.abort()
  let dialogs = 0
  await assert.rejects(picker.requestUserRaycastPreferenceSelection('file', { signal: aborted.signal, isCurrent: () => true,
    choose: async () => { dialogs++; return { canceled: false, filePaths: ['/fixture/Note.md'] } }, application: async () => undefined }))
  assert.equal(dialogs, 0)

  const controller = new AbortController()
  let release!: (value: unknown) => void, appReads = 0, settled = false
  const started = Promise.withResolvers<void>()
  const pending = picker.requestUserRaycastPreferenceSelection('appPicker', { signal: controller.signal, isCurrent: () => true,
    choose: () => new Promise(resolve => { release = resolve; started.resolve() }), application: async () => { appReads++; return { name: 'Fixture', path: '/Applications/Fixture.app' } },
  }).finally(() => { settled = true })
  const outcome = pending.then(() => undefined, error => error)
  try {
    await Promise.race([started.promise, outcome.then(error => { throw error ?? new Error('Picker settled before native chooser dispatch') })])
    controller.abort()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(settled, false, 'the native sheet still owns the reservation until it settles')
    release({ canceled: false, filePaths: ['/Applications/Fixture.app'] })
    const error = await outcome
    assert.match(String(error), /cancelled|no longer current/)
    assert.equal(appReads, 0, 'late native selection is neither read nor published')
  } finally { release?.({ canceled: true, filePaths: [] }); await pending.catch(() => {}) }
})

test('native adapter preserves cancellation, rejects multi-selection and allows a healthy retry', async () => {
  let attempt = 0, appReads = 0
  const deps = { signal: new AbortController().signal, isCurrent: () => true,
    choose: async () => {
      attempt++
      if (attempt === 1) throw Error('Fixture native refusal')
      if (attempt === 2) return { canceled: true, filePaths: [] }
      if (attempt === 3) return { canceled: false, filePaths: ['/fixture/One', '/fixture/Two'] }
      return { canceled: false, filePaths: ['/fixture/One'] }
    }, application: async () => { appReads++; return { name: 'Fixture', path: '/Applications/Fixture.app' } },
  }
  await assert.rejects(picker.requestUserRaycastPreferenceSelection('file', deps), /Fixture native refusal/)
  assert.equal(await picker.requestUserRaycastPreferenceSelection('file', deps), null)
  await assert.rejects(picker.requestUserRaycastPreferenceSelection('file', deps), /selection/)
  assert.equal(await picker.requestUserRaycastPreferenceSelection('file', deps), '/fixture/One')
  assert.equal(appReads, 0)
})

test('native app metadata failures, mismatches and accessors are rejected without invoking getters', async () => {
  let getterCalls = 0, metadata: unknown = { name: 'Other', path: '/Applications/Other.app' }, providerError = true
  const accessor = { name: 'Fixture', path: '/Applications/Fixture.app' }
  Object.defineProperty(accessor, 'bundleId', { enumerable: true, get() { getterCalls++; throw Error('Private metadata') } })
  const deps = { signal: new AbortController().signal, isCurrent: () => true,
    choose: async () => ({ canceled: false, filePaths: ['/Applications/Fixture.app'] }), application: async () => {
      if (providerError) throw Error('Private provider failure')
      return metadata
    },
  }
  await assert.rejects(picker.requestUserRaycastPreferenceSelection('appPicker', deps), /Private provider failure/)
  providerError = false
  await assert.rejects(picker.requestUserRaycastPreferenceSelection('appPicker', deps), /could not be read/)
  metadata = accessor
  await assert.rejects(picker.requestUserRaycastPreferenceSelection('appPicker', deps), /could not be read/)
  assert.equal(getterCalls, 0)
  let reads = 0
  await assert.rejects(picker.requestUserRaycastPreferenceSelection('appPicker', { ...deps,
    choose: async () => ({ canceled: false, filePaths: ['/Applications/Not-An-App.txt'] }), application: async () => { reads++; return metadata },
  }), /supported application/)
  assert.equal(reads, 0)
})
