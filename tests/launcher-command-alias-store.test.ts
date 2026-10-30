import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'

test('an edit queued behind a settings replacement preserves the replacement', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alias-store-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  let release!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve })
  let changes = 0
  const store = createLauncherCommandAliasStore(repository, {
    run: async operation => { await waiting; await operation() },
    signal: () => new AbortController().signal, changed: () => { changes++ },
  })
  const requested = [{ installationId: 'legacy', command: 'run', alias: 'My Draft' }]
  const external = [{ installationId: 'legacy', command: 'other', alias: 'Imported Nickname' }]
  const pending = store.write(requested, () => true, [])
  await repository.updateSetting(LAUNCHER_COMMAND_ALIAS_SETTING, external)
  const rejected = assert.rejects(pending, /changed|reload/i)
  release()
  await rejected
  assert.deepEqual(store.read(), external)
  assert.equal(changes, 0)
})

test('a queued nickname write snapshots caller data and refuses a retired owner', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alias-store-owner-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  let current = true, release!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve })
  const store = createLauncherCommandAliasStore(repository, { run: async operation => { await waiting; await operation() }, signal: () => new AbortController().signal, changed: () => {} })
  const aliases = [{ installationId: 'legacy', command: 'run', alias: 'Saved Nickname' }]
  const pending = store.write(aliases, () => current, [])
  aliases[0]!.alias = 'Changed Caller Data'
  release(); await pending
  assert.equal((store.read() as typeof aliases)[0]?.alias, 'Saved Nickname')
  current = false
  await assert.rejects(store.write([], () => current, [{ installationId: 'legacy', command: 'run', alias: 'Saved Nickname' }]), /editor changed/i)
  assert.equal((store.read() as typeof aliases)[0]?.alias, 'Saved Nickname')
})

test('failed or cancelled persistence keeps the current nickname choices', async () => {
  const previous = [{ installationId: 'legacy', command: 'run', alias: 'Keep This' }]
  let writes = 0, changes = 0
  const controller = new AbortController()
  const store = createLauncherCommandAliasStore({ getSetting: <T>(_key: string, _fallback: T) => previous as T,
    updateSetting: async () => { writes++; throw Error('Storage unavailable') },
  }, { run: async operation => await operation(), signal: () => controller.signal, changed: () => { changes++ } })
  await assert.rejects(store.write([], () => true, previous), /storage unavailable/i)
  assert.equal(writes, 1); assert.equal(changes, 1)
  assert.deepEqual(store.read(), previous)
  controller.abort()
  await assert.rejects(store.write([], () => true, previous), /editor changed/i)
  assert.equal(writes, 1)
})
