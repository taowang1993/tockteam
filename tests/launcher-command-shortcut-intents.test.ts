import assert from 'node:assert/strict'
import { test } from 'node:test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'
import { LauncherActionStore, launcherActionCompletion } from '../src/launcher-actions.ts'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'
import { createLauncherCommandShortcutIntents, USER_RAYCAST_SHORTCUT_HANDLER } from '../src/launcher-command-shortcut-intents.ts'
import type { LauncherCommandShortcutViewEvent } from '../src/launcher-command-shortcut-contract.ts'

test('a registered shortcut opens one owned frame and transfers its admitted action to the existing command preparation', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-intents-')), source = mkdtempSync(join(root, 'source-')), marker = join(root, 'executed')
  const callbacks = new Map<string, () => void>(), opened = Promise.withResolvers<unknown>(), events: LauncherCommandShortcutViewEvent[] = []
  let intents: ReturnType<typeof createLauncherCommandShortcutIntents> | undefined
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: accelerator => callbacks.has(accelerator),
      register: (accelerator, callback) => { callbacks.set(accelerator, callback); return true },
      unregister: accelerator => { callbacks.delete(accelerator) },
    }, execute: async (binding, isCurrent, signal) => {
      try { const frame = await intents!.open(binding, isCurrent, signal); opened.resolve(frame) }
      catch (error) { opened.reject(error); throw error }
    },
  })
  try {
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'shortcut-intent-fixture', title: 'Shortcut Intent Fixture', commands: [{ name: 'show', title: 'Show Fixture', mode: 'view' }] }))
    writeFileSync(join(source, 'show.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'never imported by preparation')`)
    const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
    const prepared = await catalog.prepare(source, 'show'), installed = await catalog.approve(prepared.digest)
    installed.install.enable()
    const selected = catalog.selected().id, provider = createUserRaycastLauncherSearch(() => catalog)
    const admitted: unknown[] = [], owner = { role: 'launcher' as const, webContentsId: 41 }
    const actions = new LauncherActionStore({ execute: async (record, input) => {
      assert.equal(record.handlerKey, USER_RAYCAST_SHORTCUT_HANDLER)
      const target = intents!.claim(record, input)
      const command = target.install.prepareCommandLaunch(target.command, input, target.digest)
      admitted.push(command.launch)
      return launcherActionCompletion(true)
    } })
    let visible = false, shows = 0, originReads = 0, superseded = 0
    intents = createLauncherCommandShortcutIntents({
      actions, captureBinding: value => registrations.captureBinding(value), prepareTarget: provider.prepareShortcut, resolve: provider.resolve,
      prepareOwner: async () => ({ owner, isCurrent: () => true, isVisible: () => visible,
        show: async () => { shows++; visible = true }, captureOrigin: async () => { originReads++ }, send: event => { events.push(event) } }),
      supersedeSearch: actual => { assert.deepEqual(actual, owner); superseded++ }, isAvailable: () => true,
      createIntentId: () => `launcher-shortcut:${'a'.repeat(32)}`, schedule: () => () => {},
    })
    const binding = { installationId: installed.id, command: 'show', accelerator: 'Command+Alt+S' }
    registrations.synchronize([binding], () => true)
    callbacks.get(binding.accelerator)!()
    const frame = await opened.promise
    assert.equal(events.length, 1)
    assert.deepEqual(frame, events[0])
    const view = events[0]!
    assert.equal(view.type, 'open')
    assert.ok(view.type === 'open')
    assert.equal(view.activation, 'automatic')
    assert.equal(view.item.id, `user-raycast:${installed.id}:show`)
    assert.equal(shows, 1)
    assert.equal(originReads, 0)
    assert.equal(superseded, 1)
    assert.equal(intents.ownsFrame(owner), true)
    const refreshed = await intents.refresh(owner, { intentId: view.intentId, resultSetId: view.resultSetId })
    assert.equal(refreshed.activation, 'review', 'refresh never repeats automatic activation')
    assert.notEqual(refreshed.resultSetId, view.resultSetId)
    assert.notEqual(refreshed.item.defaultAction.actionId, view.item.defaultAction.actionId)
    assert.equal(events.length, 1, 'refresh returns its owned frame without duplicating the initial event')
    await assert.rejects(actions.invoke({ owner, actionId: view.item.defaultAction.actionId }), /unknown|expired|replaced/i)
    assert.deepEqual(await actions.invoke({ owner, actionId: refreshed.item.defaultAction.actionId }), { ok: true })
    assert.equal(admitted.length, 1)
    assert.equal(intents.ownsFrame(owner), false)
    assert.equal(catalog.selected().id, selected)
    assert.equal(existsSync(marker), false)
  } finally { await intents?.close(); await registrations.close(); rmSync(root, { recursive: true, force: true }) }
})
