import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party Main source binding helper.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { createLauncherCommandShortcutStore } from '../src/launcher-command-shortcut-store.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'

const evaluate = (part: string, context: Record<string, unknown>): any => runInNewContext(ts.transpileModule(`(${rootSearchMainBindings(part)})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText, context)
const tick = () => new Promise<void>(resolve => setImmediate(resolve))

for (const failure of [false, true]) test(`a ${failure ? 'failed' : 'successful'} nickname edit restores its registered shortcut after the selection becomes idle`, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-settings-idle-')), source = mkdtempSync(join(root, 'source-')), marker = join(root, 'executed')
  let repository: LauncherPersistenceRepository | undefined, registrations: ReturnType<typeof createLauncherCommandShortcutRegistrations> | undefined
  t.after(async () => { try { await registrations?.close(); await repository?.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'shortcut-idle-fixture', title: 'Shortcut Idle Fixture', commands: [{ name: 'run', mode: 'view', title: 'Run Fixture' }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const candidate = await catalog.prepare(source, 'run'), installed = await catalog.approve(candidate.digest)
  installed.install.enable(); await catalog.select(installed.id, candidate.digest)
  repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  const shortcut = { installationId: installed.id, command: 'run', accelerator: 'Command+Alt+T' }
  await repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [shortcut])
  const keys = new Map<string, () => void>(), busyAtSync: boolean[] = [], calls: unknown[] = []
  let writes = 0
  const context: Record<string, any> = {
    process: { platform: 'darwin' }, quitting: false, trustedRaycastDenyEffectsProofEnabled: false, launcherProofMode: { installedFirstUse: false }, userRaycastSourceBusy: false,
    userRaycast: {}, userRaycastCatalog: catalog, userRaycastIconAssets: undefined, commandFallbacks: undefined,
    commandShortcutItemIds: new Set([`user-raycast:${installed.id}:run`]), commandShortcutIntents: { revalidate: () => {} },
    repository: { getSetting: repository.getSetting.bind(repository), updateSetting: async (...args: Parameters<LauncherPersistenceRepository['updateSetting']>) => {
      writes++; if (failure) throw Error('private settings write failure'); await repository!.updateSetting(...args)
    } },
    LAUNCHER_COMMAND_SHORTCUT_SETTING, UserRaycastInstallSelection, createLauncherCommandAliasStore, createLauncherCommandShortcutStore,
    createLauncherCommandVisibilityStore: () => undefined, createLauncherCommandSettingsRetirement: () => undefined,
    createLauncherInstalledCommandVisibilityStore: () => undefined, createLauncherExtensionAppearanceStore: () => undefined,
    appendLog: () => {}, clearCommandShortcutAvailability: () => { throw Error('nickname must not clear installed availability') },
  }
  context.commandShortcutsAvailable = evaluate('shortcut-available', context)
  registrations = createLauncherCommandShortcutRegistrations({ globalShortcut: { isRegistered: key => keys.has(key),
    register: (key, callback) => { keys.set(key, callback); return true }, unregister: key => { keys.delete(key) } },
    execute: async binding => { calls.push(binding) } })
  context.commandShortcutRegistrations = registrations
  const sync = evaluate('shortcut-sync', context)
  context.syncCommandShortcuts = () => { busyAtSync.push(context.userRaycastSelection?.busy ?? false); sync() }
  context.commandSettingsOperations = { run: async (operation: () => Promise<void>) => operation(), signal: () => new AbortController().signal, changed: context.syncCommandShortcuts }
  const selection = context.userRaycastSelection = evaluate('shortcut-selection-owner', context) as UserRaycastInstallSelection
  sync()
  const prior = keys.get(shortcut.accelerator)!
  assert.equal(typeof prior, 'function')
  const request = { id: installed.id, digest: candidate.digest, command: 'run', alias: 'My Command', previousAlias: '' }
  if (failure) await assert.rejects(selection.updateCommandAlias(request, () => true), /settings write failure/u)
  else assert.equal((await selection.updateCommandAlias(request, () => true)).commandAliases?.[0]?.alias, 'My Command')
  assert.equal(selection.busy, false)
  assert.equal(registrations.states()[0]?.status, 'registered', 'settings settlement must restore its acquired key without a scan')
  assert.ok(busyAtSync.includes(true)); assert.equal(busyAtSync.at(-1), false)
  assert.equal(writes, 1)
  prior(); await tick(); assert.equal(calls.length, 0, 'retired callbacks do not revive when the selection becomes idle')
  keys.get(shortcut.accelerator)!(); await tick(); assert.equal(calls.length, 1)
  assert.deepEqual(repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), [shortcut])
  assert.deepEqual(repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), failure ? [] : [{ installationId: installed.id, command: 'run', alias: 'My Command' }])
  assert.equal(installed.install.status().enabled, true); assert.equal(existsSync(marker), false)
})
