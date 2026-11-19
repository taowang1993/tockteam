import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { stop } from 'esbuild'
// @ts-expect-error First-party isolated runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
// @ts-expect-error Existing extractor returns production Main source expressions.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { UserRaycastCommandOwner } from '../src/user-raycast-command-owner.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { USER_RAYCAST_PREFERENCE_IPC } from '../src/user-raycast-preference-contract.ts'
import * as dialogModule from '../src/launcher-user-raycast-preferences.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error First-party packaged scene preparer is JavaScript.
import { prepareCommandPreferencesProof } from '../scripts/raycast-command-preferences-proof-scene.mjs'
// @ts-expect-error Existing fixture seal helper is JavaScript.
import { fingerprintMacBundle } from '../scripts/raycast-private-bundle.mjs'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
type NodeValue = { type: string; props: Record<string, unknown>; children: Array<NodeValue | string> }
const nodes = (node: NodeValue): NodeValue[] => [node, ...node.children.flatMap(child => typeof child === 'string' ? [] : nodes(child))]
const tick = () => new Promise<void>(resolve => setImmediate(resolve))
async function until(predicate: () => boolean, label: string): Promise<void> {
  const end = Date.now() + 7000
  while (!predicate() && Date.now() < end) await new Promise(resolve => setTimeout(resolve, 8))
  assert.ok(predicate(), `Timed out waiting for ${label}`)
}

test('command-preferences scene prepares a second exact API fixture without replacing the original install', { timeout: 15000 }, async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-command-preferences-scene-')))
  const fixture = join(root, 'fixture'), userData = join(root, 'user-data')
  mkdirSync(fixture, { mode: 0o700 }); mkdirSync(userData, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}', { flag: 'wx', mode: 0o600 })
  t.after(() => {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'The private scene-preparation root is removed')
  })

  const prepared = await prepareCommandPreferencesProof(fixture, userData) as {
    install: {
      status: () => { enabled: boolean }
      preferences: (command: string, digest: string) => { values: Record<string, unknown> }
    }
    commandInstall: {
      status: () => { enabled: boolean }
      preferences: (command: string, digest: string) => {
        definitions: Array<{ name: string; title?: string; defaultValue?: unknown }>
        values: Record<string, unknown>
      }
      launchInfo: (command: string) => { digest: string } | undefined
    }
    peer: {
      status: () => { enabled: boolean }
      preferences: (command: string, digest: string) => { values: Record<string, unknown> }
    }
    peerView: unknown
    catalog: { selected: () => { id: string } }
    identity: {
      target: { id: string; digest: string; command: string }
      commandTarget: { id: string; digest: string; command: string }
      peer: { id: string; digest: string; command: string }
      sourceSeal: unknown
    }
  }

  assert.equal(prepared.install.status().enabled, true, 'The original preferences fixture remains enabled')
  assert.equal(prepared.identity.target.command, 'open')
  assert.equal(prepared.identity.target.digest, 'e2fee41f4ce7897e118dfb38471dad155547636b1c89cde5de2ada578fcf7375')
  assert.ok(prepared.commandInstall, 'The scene prepares a distinct command-preferences fixture install')
  assert.notEqual(prepared.commandInstall, prepared.install, 'Command preferences use a distinct fixed fixture install')
  assert.notEqual(prepared.identity.commandTarget.id, prepared.identity.target.id)
  assert.deepEqual(prepared.identity.commandTarget, {
    id: prepared.identity.commandTarget.id,
    digest: '08255c843ae1792cfda68414acd7e523250412bec44f168cacb26bdeb12f81b5',
    command: 'open',
  })
  assert.equal(prepared.commandInstall.launchInfo('open')?.digest, prepared.identity.commandTarget.digest)
  assert.equal(prepared.commandInstall.status().enabled, true, 'The new exact command fixture is enabled')
  assert.deepEqual(prepared.commandInstall.preferences('open', prepared.identity.commandTarget.digest).definitions.map(definition => [
    definition.name, definition.title, definition.defaultValue,
  ]), [['note', 'Command Note', 'Synthetic Command Default']])
  assert.deepEqual(prepared.commandInstall.preferences('open', prepared.identity.commandTarget.digest).values, { note: 'Synthetic Command Default' })

  assert.equal(prepared.peer.status().enabled, false, 'The legacy management selection remains inert')
  assert.equal(prepared.catalog.selected().id, 'legacy')
  assert.deepEqual(prepared.peer.preferences(prepared.identity.peer.command, prepared.identity.peer.digest), prepared.peerView)
  assert.deepEqual(prepared.install.preferences('open', prepared.identity.target.digest).values, { display: 'Synthetic Preference Default' })
  assert.deepEqual(fingerprintMacBundle(fixture), prepared.identity.sourceSeal, 'Preparation keeps its pinned fixture source seal stable')
})
function mainRegistrationExpressions(names: readonly string[]): Record<string, string> {
  const source = ts.createSourceFile('main.ts', readFileSync(resolve('src/main.ts'), 'utf8'), ts.ScriptTarget.ES2024, true)
  const result: Record<string, string> = {}
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') {
      const object = node.arguments[0]
      if (object && ts.isObjectLiteralExpression(object)) for (const property of object.properties) {
        if (ts.isPropertyAssignment(property) && names.includes(property.name.getText(source))) result[property.name.getText(source)] = property.initializer.getText(source)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  for (const name of names) assert.ok(result[name], `Main has a ${name} preference callback`)
  return result
}

for (const preferenceMethod of ['openExtensionPreferences', 'openCommandPreferences'] as const) {
test(`saved caller settings flow through the real menu child, Host, IPC, preload and dialog after caller teardown via ${preferenceMethod}`, { timeout: 30000, concurrency: false }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-preferences-open-proof-'))
  const runtime = join(root, 'runtime'), primarySource = join(root, 'primary-source'), callerSource = join(root, 'caller-source')
  mkdirSync(primarySource); mkdirSync(callerSource)
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const managers: UserRaycastManager[] = [], messages: UserRaycastMessage[] = [], errors: Error[] = []
  const getGate = Promise.withResolvers<void>(), getStarted = Promise.withResolvers<void>(), updateStarted = Promise.withResolvers<void>(), updateDone = Promise.withResolvers<void>()
  const handlers = new Map<string, (...args: unknown[]) => unknown>(), listeners = new Map<string, Set<(...args: unknown[]) => void>>()
  const launcherSends: Array<{ channel: string; value: unknown }> = []
  let owner: UserRaycastCommandOwner | undefined, selection: UserRaycastInstallSelection | undefined, dialog: ReturnType<typeof dialogModule.createUserRaycastPreferencesDialog> | undefined, getEntered = false, retainedDialogs = 0
  let dom: InstanceType<typeof JSDOM> | undefined, disposeIpc: (() => void) | undefined
  const event = Object.freeze({ sender: Object.freeze({ id: 42 }) }), launcher = {
    webContents: { id: 42, isDestroyed: () => false, send: (channel: string, value: unknown) => {
      launcherSends.push({ channel, value })
      for (const listener of listeners.get(channel) ?? []) listener(event, value)
    } }, isDestroyed: () => false,
  }
  t.after(async () => {
    getGate.resolve(); updateDone.resolve()
    try {
      dialog?.dispose(); dom?.window.close()
      disposeIpc?.()
      await owner?.close()
      for (const manager of managers) await manager.close()
      for (const receipt of retirements) {
        receipt.assertRetired()
        t.diagnostic(`Retired preference fixture child: ${receipt.pid}`)
      }
      rmSync(root, { recursive: true })
      assert.equal(existsSync(root), false)
      t.diagnostic(`Removed preference fixture root: ${basename(root)}`)
    } finally { await stop() }
  })
  await buildUserRaycast(runtime)
  writeFileSync(join(primarySource, 'package.json'), JSON.stringify({ name: 'primary-extension', title: 'Primary Extension', commands: [{ name: 'primary', mode: 'view' }] }))
  writeFileSync(join(primarySource, 'primary.js'), "exports.default=()=>null")
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const primary = catalog.installation('legacy'), primaryCandidate = primary.prepare(primarySource, 'primary')
  primary.approve(primaryCandidate.digest); primary.enable()
  writeFileSync(join(callerSource, 'package.json'), JSON.stringify({ name: 'caller-extension', title: 'Caller Extension',
    preferences: [
      { name: 'note', type: 'textfield', title: 'Note', default: 'Original Note' },
      { name: 'secret', type: 'password', title: 'Secret', default: 'Original Secret' },
    ], commands: [{ name: 'run', mode: 'menu-bar', preferences: [
      { name: 'commandNote', type: 'textfield', title: 'Command Note', default: 'Original Command Note' },
    ] }], icon: 'icon.png' }))
  writeFileSync(join(callerSource, 'icon.png'), readFileSync(resolve('assets/icon.png')))
  const marker = join(root, 'continued-after-settings')
  writeFileSync(join(callerSource, 'run.js'), `const React=require('react'),api=require('@raycast/api'),fs=require('node:fs');global.fetch=()=>{throw Error('Network prohibited')};exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Caller Menu'},React.createElement(api.MenuBarExtra.Item,{title:'Preferences',onAction:async()=>{await api.${preferenceMethod}();fs.writeFileSync(${JSON.stringify(marker)},'continued')}}));`)
  const callerCandidate = await catalog.prepare(callerSource, 'run'), adopted = await catalog.approve(callerCandidate.digest)
  const callerId = adopted.id, caller = catalog.installation(callerId); caller.enable()
  await catalog.select('legacy', primaryCandidate.digest)
  assert.equal(catalog.selected().id, 'legacy', 'the management primary remains the legacy extension')
  const launch = { launchType: 'userInitiated' as const, arguments: {} }
  caller.activateMenu('run', launch, callerCandidate.digest)
  const savedMenu = caller.menuRecords()[0]!

  const selectionBlocked = () => false
  selection = new UserRaycastInstallSelection({ catalog, blocked: selectionBlocked, close: async () => { await owner?.close() } })
  let userRaycastSourceBusy = false, quitting = false
  const launcherController = {
    show: async (current: () => boolean) => { if (!current()) throw Error('stale opener'); return undefined },
    retainForDialog: (ownerId: number) => { assert.equal(ownerId, 42); retainedDialogs++; let released = false; return () => { if (!released) { released = true; retainedDialogs-- } } },
  }
  const mainContext: Record<string, unknown> = {
    userRaycastSelection: selection, userRaycastSourceBusy, quitting, trustedRaycastDenyEffectsProofEnabled: false,
    BrowserWindow: { getAllWindows: () => [launcher] }, launcherWindowRegistry: { roleOf: () => 'launcher' }, launcherController,
    randomBytes: (await import('node:crypto')).randomBytes, USER_RAYCAST_PREFERENCE_IPC,
    syncCommandShortcuts: () => {},
    userRaycastRefresh: { recordRun: () => {} },
    userRaycastDesktopMenu: { accept: () => {}, suspend: () => {}, close: () => {} },
    destroyUserRaycastMenu: () => {}, appendLog: () => {}, restoreUserRaycastMenus: () => {},
  }
  const expressions = mainRegistrationExpressions(['preferencesTarget', 'preferencesPresented', 'preferencesDismiss'])
  const evaluate = (expression: string): unknown => runInNewContext(ts.transpileModule(`(${expression})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, mainContext)
  const extracted = argumentMainBindings({ commandOwner: true, installationSelection: true }) as Record<string, string>
  const ownerExpression = ts.transpileModule(`(${extracted.owner})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  class IntegratedOwner extends UserRaycastCommandOwner {
    constructor(options: ConstructorParameters<typeof UserRaycastCommandOwner>[0]) {
      const descriptors = Object.getOwnPropertyDescriptors(options) as PropertyDescriptorMap
      descriptors.createManager = { configurable: true, enumerable: true, writable: true, value: (command: unknown, callbacks: any, install: UserRaycastInstall) => {
        let manager!: UserRaycastManager
        manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
          onMessage: (actual, message) => { messages.push(message); callbacks.onMessage(actual, message) },
          onError: (actual, error) => { errors.push(error); callbacks.onError(actual, error) },
          onSession: (actual, sessionId) => {
            retirements.add(children.capture(manager.childPid))
            callbacks.onSession?.(actual, sessionId)
          },
          onMenuIdle: callbacks.onMenuIdle,
          openPreferences: async (...args: Parameters<NonNullable<ConstructorParameters<typeof UserRaycastManager>[0]['openPreferences']>>) => {
            try { await callbacks.openPreferences(...args) } catch (error) { errors.push(error instanceof Error ? error : Error(String(error))); throw error }
          }, launchCommand: callbacks.launchCommand,
          presentHud: async () => { throw Error('Native HUD denied') },
        } as ConstructorParameters<typeof UserRaycastManager>[0])
        managers.push(manager); return manager
      } }
      super(Object.defineProperties({}, descriptors) as ConstructorParameters<typeof UserRaycastCommandOwner>[0])
    }
  }
  mainContext.UserRaycastCommandOwner = IntegratedOwner
  owner = runInNewContext(ownerExpression, mainContext) as UserRaycastCommandOwner
  const callbackExpressions: Record<string, string> = { ...expressions, preferencesGet: extracted.preferencesGet!, preferencesUpdate: extracted.preferencesUpdate! }
  const callback = (name: string): (...args: unknown[]) => unknown => evaluate(callbackExpressions[name]!) as (...args: unknown[]) => unknown
  const ipcMain = { handle: (channel: string, handler: (...args: unknown[]) => unknown) => { handlers.set(channel, handler) }, removeHandler: (channel: string) => { handlers.delete(channel) } }
  let live = true
  const guard = { assert: (actual: unknown, role?: string) => { if (actual !== event || !live || role !== 'launcher') throw Error('stale launcher'); return { webContentsId: 42 } } }
  const invoke = async (channel: string, ...args: unknown[]): Promise<unknown> => {
    if (channel === USER_RAYCAST_PREFERENCE_IPC.get) { getEntered = true; getStarted.resolve(); await getGate.promise }
    if (channel === USER_RAYCAST_PREFERENCE_IPC.update) updateStarted.resolve()
    const handler = handlers.get(channel); if (!handler) throw Error(`No handler for ${channel}`)
    try { return await handler(event, ...args) } finally { if (channel === USER_RAYCAST_PREFERENCE_IPC.update) updateDone.resolve() }
  }
  disposeIpc = registerUserRaycastIpcHandlers({
    guard: guard as never, ipcMain: ipcMain as never, getState: () => selection!.state(),
    choose: async () => undefined, sourcePrepare: async () => { throw Error('unused') }, sourceBuild: async () => { throw Error('unused') }, approve: async () => { throw Error('unused') },
    mutate: () => selection!.state(), open: async () => { throw Error('unused') }, send: (actual: UserRaycastOwner, message: UserRaycastEvent) => owner!.send(actual, message), close: async () => owner!.close(),
    preferencesTarget: callback('preferencesTarget') as never, preferencesPresented: callback('preferencesPresented') as never,
    preferencesDismiss: callback('preferencesDismiss') as never, preferencesGet: callback('preferencesGet') as never, preferencesUpdate: callback('preferencesUpdate') as never,
  } as never)
  const ipcRenderer = {
    on: (channel: string, listener: (...args: unknown[]) => void) => { const set = listeners.get(channel) ?? new Set(); set.add(listener); listeners.set(channel, set) },
    removeListener: (channel: string, listener: (...args: unknown[]) => void) => { listeners.get(channel)?.delete(listener) }, invoke,
  }
  const bridge = createLauncherPreloadBridge(ipcRenderer as never)
  dom = new JSDOM('<!doctype html><html><body><button id="launcher">Launcher</button></body></html>')
  const proto = dom.window.HTMLDialogElement.prototype
  proto.showModal = function () { this.setAttribute('open', '') }
  proto.close = function () { this.removeAttribute('open'); this.dispatchEvent(new dom!.window.Event('close')) }
  dialog = dialogModule.createUserRaycastPreferencesDialog(dom.window.document as Document, bridge)
  dom.window.document.body.append(dialog.element)

  const baselinePrimary = primary.preferences('primary', primaryCandidate.digest)
  await owner.startSavedMenu({ webContentsId: -1 }, caller, savedMenu)
  const liveFrame = () => messages.findLast(message => message.type === 'ready' || message.type === 'patch')!
  await until(() => !!liveFrame()?.root, 'caller menu projection')
  const item = nodes(liveFrame().root as NodeValue).find(node => node.type === 'raycast-menu-item' && node.props.title === 'Preferences')
  assert.ok(item && typeof item.props.actionEventId === 'string', 'The caller menu exposes its settings action')
  const actionEventId = String(item.props.actionEventId)
  owner.send({ webContentsId: -1 }, { sessionId: liveFrame().sessionId, revision: liveFrame().revision, eventId: actionEventId, kind: 'menuAction', clickType: 'left-click' } as never)
  await until(() => getEntered || errors.length > 0 || messages.some(message => message.type === 'outcome' && message.eventId === actionEventId), 'caller preferences GET or action outcome')
  assert.equal(getEntered, true, `caller action reached GET: ${errors.map(error => error.message).join(', ')}`)
  assert.equal(dialog.element.open, true, 'The real launcher dialog opens from the caller action')
  assert.equal(retainedDialogs, 1, 'The modal editor retains its launcher until closed')
  assert.equal(existsSync(marker), false, 'The caller waits while the settings form is loading')
  assert.equal(catalog.selected().id, 'legacy', 'Opening caller settings does not select the caller installation')
  const childPid = managers[0]?.childPid
  const receipt = children.capture(childPid)
  assert.ok(retirements.has(receipt), 'The actual menu child is running while GET is held')
  receipt.assertRunning()
  getGate.resolve()
  await until(() => existsSync(marker), 'caller continuation after presentation acknowledgement')
  await until(() => messages.some(message => message.type === 'outcome' && message.eventId === actionEventId && message.succeeded === true), 'caller menu action completion')
  const hostView = await selection.preferences({ id: callerId, digest: callerCandidate.digest, command: 'run' }, () => true, 42)
  assert.equal(Object.hasOwn(hostView.values, 'secret'), false, 'The Host view never returns a saved password value')
  assert.ok(hostView.passwords.includes('secret'))
  const secret = dialog.element.querySelector<HTMLInputElement>('input[name="secret"]')!
  const note = dialog.element.querySelector<HTMLInputElement>('input[name="note"]')!
  const commandNote = dialog.element.querySelector<HTMLInputElement>('input[name="commandNote"]')!
  assert.equal(secret.value, ''); assert.equal(secret.placeholder, 'Saved Password')
  assert.equal(note.value, 'Original Note')
  assert.equal(commandNote.value, 'Original Command Note')
  assert.equal(dialog.element.textContent?.includes('Original Secret'), false)
  note.value = 'Changed Note'; note.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  commandNote.value = 'Changed Command Note'; commandNote.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  secret.value = 'Changed Secret'; secret.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  dialog.element.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click()
  await updateStarted.promise; await updateDone.promise
  await until(() => dialog.element.textContent?.includes('Saved. Open the command again') === true, 'preference save acknowledgement')
  const saved = caller.preferences('run', callerCandidate.digest)
  assert.equal(saved.values.note, 'Changed Note'); assert.equal(saved.values.secret, 'Changed Secret')
  assert.equal(saved.values.commandNote, 'Changed Command Note')
  assert.deepEqual(primary.preferences('primary', primaryCandidate.digest), baselinePrimary, 'Saving the caller never changes primary settings')
  assert.equal(catalog.selected().id, 'legacy')
  assert.equal(owner.liveCommandCount, 0, 'Saving tears down the original caller runtime before completing')
  assert.deepEqual([...retirements], [receipt])
  receipt.assertRetired()
  assert.equal(dialog.element.querySelector<HTMLInputElement>('input[name="secret"]')!.value, '', 'Saved password content is cleared from the renderer')
  assert.equal(dialog.element.textContent?.includes('Changed Secret'), false)
  assert.deepEqual(errors, [])
  dialog.dispose()
  await until(() => retainedDialogs === 0, 'dialog close to release its launcher hold')
  assert.deepEqual(launcherSends.map(row => row.channel), [USER_RAYCAST_PREFERENCE_IPC.view, USER_RAYCAST_PREFERENCE_IPC.view])
  assert.deepEqual(launcherSends.map(row => (row.value as { type: string }).type), ['open', 'close'])
  assert.equal(retainedDialogs, 0)
})
}
