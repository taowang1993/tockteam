import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherCommandShortcutStore } from '../src/launcher-command-shortcut-store.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-selection-')), source = mkdtempSync(join(root, 'source-')), marker = join(root, 'executed')
  let repository: LauncherPersistenceRepository | undefined
  t.after(async () => { try { await repository?.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'shortcut-editor-fixture', title: 'Shortcut Editor Fixture', commands: [
    { name: 'run', mode: 'view', title: 'First Command' }, { name: 'later', mode: 'no-view', title: 'Second Command' }, { name: 'unsupported', mode: 'unknown' },
  ] }))
  for (const name of ['run', 'later', 'unsupported']) writeFileSync(join(source, `${name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const candidate = await catalog.prepare(source, 'run'), installed = await catalog.approve(candidate.digest)
  await catalog.select(installed.id, candidate.digest)
  repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  let changes = 0, closes = 0
  const commandShortcuts = { ...createLauncherCommandShortcutStore(repository, { run: async operation => operation(), signal: () => new AbortController().signal, changed: () => { changes++ } }) }
  const options = { catalog, close: async () => { closes++ }, blocked: () => false, commandShortcuts }
  const selection = new UserRaycastInstallSelection(options)
  return { root, source, marker, repository, catalog, candidate, installed, selection, commandShortcuts, changes: () => changes, closes: () => closes }
}

function updateShortcut(f: Awaited<ReturnType<typeof fixture>>, request: Record<string, unknown>, isCurrent: () => boolean = () => true): Promise<unknown> {
  const method = (f.selection as unknown as { updateCommandShortcut?: (value: unknown, current: () => boolean) => Promise<unknown> }).updateCommandShortcut
  assert.equal(typeof method, 'function', 'selection exposes its validated command shortcut setter')
  return method!.call(f.selection, request, isCurrent)
}

function shortcutUpdate(f: Awaited<ReturnType<typeof fixture>>, command: string, accelerator: string, previousAccelerator: string, patch: Record<string, unknown> = {}) {
  return { id: f.installed.id, digest: f.candidate.digest, command, accelerator, previousAccelerator, ...patch }
}

test('selected shortcut settings include assignable commands and removable unavailable choices without enabling or selecting them', async t => {
  const f = await fixture(t)
  const saved = [{ installationId: f.installed.id, command: 'run', accelerator: 'Command+Alt+R' },
    { installationId: f.installed.id, command: 'removed', accelerator: 'Command+Alt+M' },
    { installationId: 'b'.repeat(64), command: 'unrelated', accelerator: 'Command+Alt+U' }]
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, saved)
  const state = await f.selection.state()
  assert.deepEqual(state.commandShortcuts, [
    { command: 'run', title: 'First Command', accelerator: 'Command+Alt+R', canAssign: true },
    { command: 'later', title: 'Second Command', accelerator: '', canAssign: true },
    { command: 'removed', title: 'removed', accelerator: 'Command+Alt+M', canAssign: false },
  ])
  assert.ok(isUserRaycastStatus(state))
  assert.equal(state.enabled, false); assert.equal(f.catalog.selected().id, f.installed.id)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), saved)
  assert.equal(f.changes(), 0); assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('the selected shortcut editor sets, changes and clears only its command while preserving order and disabled state', async t => {
  const f = await fixture(t)
  const otherInstallation = 'b'.repeat(64)
  const before = [
    { installationId: otherInstallation, command: 'outside', accelerator: 'Command+Alt+U' },
    { installationId: f.installed.id, command: 'later', accelerator: 'Command+Alt+L' },
  ]
  await f.repository.updateSettings({ favorites: ['unrelated-favorite'], 'searchEngine.excludedItems': ['unrelated-hidden'] })
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, before)
  f.installed.install.disable()
  await updateShortcut(f, shortcutUpdate(f, 'run', 'Command+Alt+R', ''))
  await updateShortcut(f, shortcutUpdate(f, 'run', 'Command+Alt+S', 'Command+Alt+R'))
  await updateShortcut(f, shortcutUpdate(f, 'run', '', 'Command+Alt+S'))
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), before)
  const state = await f.selection.state()
  assert.equal(state.commandShortcuts?.find(entry => entry.command === 'run')?.accelerator, '')
  assert.equal(state.enabled, false); assert.equal(f.catalog.selected().id, f.installed.id)
  assert.deepEqual(f.repository.getSetting('favorites', []), ['unrelated-favorite'])
  assert.deepEqual(f.repository.getSetting('searchEngine.excludedItems', []), ['unrelated-hidden'])
  assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('the setter rejects stale state, owner loss, unavailable commands and duplicate accelerators before persistence', async t => {
  const f = await fixture(t), initial = [{ installationId: 'c'.repeat(64), command: 'other', accelerator: 'Command+Alt+R' }]
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, initial)
  const rejected = [
    shortcutUpdate(f, 'run', 'Command+Alt+S', 'Command+Alt+K'),
    shortcutUpdate(f, 'run', 'Command+Alt+S', '', { digest: 'd'.repeat(64) }),
    shortcutUpdate(f, 'missing', 'Command+Alt+S', ''),
    shortcutUpdate(f, 'unsupported', 'Command+Alt+S', ''),
    shortcutUpdate(f, 'run', 'Command+Alt+R', ''),
    shortcutUpdate(f, 'run', 'alt+space', ''),
  ]
  for (const request of rejected) await assert.rejects(updateShortcut(f, request))
  await assert.rejects(updateShortcut(f, shortcutUpdate(f, 'run', 'Command+Alt+S', ''), () => false), /current|owner|changed/i)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), initial)
  assert.equal(f.changes(), 0); assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('a saved orphan can be cleared but cannot be assigned a new shortcut', async t => {
  const f = await fixture(t)
  const orphan = { installationId: f.installed.id, command: 'removed', accelerator: 'Command+Alt+M' }
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [orphan])
  await assert.rejects(updateShortcut(f, shortcutUpdate(f, 'removed', 'Command+Alt+N', 'Command+Alt+M')))
  await updateShortcut(f, shortcutUpdate(f, 'removed', '', 'Command+Alt+M'))
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), [])
  assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('failed persistence and owner loss during a queued write preserve prior choices', async t => {
  const f = await fixture(t)
  const previous = [{ installationId: f.installed.id, command: 'run', accelerator: 'Command+Alt+R' }]
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, previous)
  const originalUpdateSetting = f.repository.updateSetting.bind(f.repository)
  let fail = true
  f.repository.updateSetting = async (key, value, signal) => {
    if (fail) { fail = false; throw Error('injected shortcut write failure') }
    return await originalUpdateSetting(key, value, signal)
  }
  await assert.rejects(updateShortcut(f, shortcutUpdate(f, 'run', 'Command+Alt+S', 'Command+Alt+R')), /write failure/i)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), previous)
  const queued = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  const store = f.commandShortcuts
  const originalWrite = store.write.bind(store)
  store.write = async (...args) => { queued.resolve(); await release.promise; return await originalWrite(...args) }
  let current = true
  const pending = updateShortcut(f, shortcutUpdate(f, 'run', 'Command+Alt+S', 'Command+Alt+R'), () => current)
  try {
    await queued.promise
    current = false; release.resolve()
    await assert.rejects(pending, /current|owner|changed/i)
    assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), previous)
  } finally { release.resolve(); await Promise.allSettled([pending]) }
})

test('shortcut metadata rereads saved choices and corrupt shortcut settings do not block management state', async t => {
  const f = await fixture(t)
  await updateShortcut(f, shortcutUpdate(f, 'run', 'Command+Alt+R', ''))
  let state = await f.selection.state()
  assert.equal(state.commandShortcuts?.find(entry => entry.command === 'run')?.accelerator, 'Command+Alt+R')
  f.commandShortcuts.read = () => 'corrupt stored settings'
  state = await f.selection.state()
  assert.equal(state.commandShortcutError, 'Command shortcuts could not be read. Reload the extension details.')
  assert.equal(state.selectedId, f.installed.id); assert.ok(isUserRaycastStatus(state))
  assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})
