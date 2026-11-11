import type { UserRaycastHudPresenter } from '../../src/user-raycast-hud-contract.ts'
import type { UserRaycastAlertPresenter } from '../../src/user-raycast-alert-presentation.ts'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import type { TestContext } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party unchanged Main binding extractor.
import { argumentMainBindings } from '../../scripts/user-raycast-argument-proof.mjs'
// @ts-expect-error First-party private runtime builder.
import { buildUserRaycast } from '../../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../../src/user-raycast-install-selection.ts'
import { UserRaycastCommandOwner } from '../../src/user-raycast-command-owner.ts'
import { UserRaycastMenuRefreshScheduler } from '../../src/user-raycast-menu-refresh-scheduler.ts'
import { UserRaycastCommandLaunchError } from '../../src/user-raycast-launch.ts'
import type { UserRaycastMacMenuClick, UserRaycastMacMenuTracking, UserRaycastMacMenuSnapshot } from '../../src/user-raycast-desktop-menu.ts'
import { createUserRaycastDesktopMenus } from '../../src/user-raycast-desktop-menus.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../../src/user-raycast-manager.ts'
import type { UserRaycastStatus, UserRaycastToastAppliedEvent } from '../../src/user-raycast-contract.ts'
import { colorPickerMenu } from '../../src/user-raycast-menu.ts'
import { inertUserRaycastHudPresenter } from './user-raycast-hud.ts'
import type { UserRaycastSelectionTargetReader } from '../../src/user-raycast-selected-text.ts'
import type { UserRaycastClipboardWrite } from '../../src/user-raycast-clipboard-write.ts'
import { requestUserRaycastClipboardWrite } from '../../src/user-raycast-clipboard-write.ts'
import { publishPreparedUserRaycastClipboard } from '../../src/user-raycast-mac-clipboard.ts'
import { pastePreparedUserRaycastClipboard, type UserRaycastPasteTarget } from '../../src/user-raycast-paste.ts'
import { TrustedRaycastOrigin } from '../../src/trusted-raycast-native.ts'
import type { LauncherSecretCodec } from '../../src/launcher-persistence.ts'
import { createUserRaycastOAuthRegistrations, type UserRaycastOAuthHostIdentity } from '../../src/user-raycast-oauth-host.ts'
import { isUserRaycastPkceAuthorizationUrl } from '../../src/user-raycast-oauth.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './user-raycast-child-retirement.ts'

type OwnerOptions = ConstructorParameters<typeof UserRaycastCommandOwner>[0]
export async function commandOwnerFixture(t: TestContext, code: string | { module: string }, sourceMode = 'view', overrides: Pick<OwnerOptions, 'resolveInstall' | 'approveLaunch' | 'onRetire' | 'foregroundOwner'> = {}, extensionId = 'owner-fixture', refreshOptions: { oauthRegistrations?: (identity: UserRaycastOAuthHostIdentity) => string | undefined; openOAuthURL?: (url: string, options: { activate: boolean }) => Promise<void>; presentOAuth?: ConstructorParameters<typeof UserRaycastManager>[0]['presentOAuth']; oauthRegistration?: ConstructorParameters<typeof UserRaycastManager>[0]['oauthRegistration']; oauthSecretCodec?: LauncherSecretCodec; interval?: string; clock?: Pick<ConstructorParameters<typeof UserRaycastMenuRefreshScheduler>[0], 'now' | 'setTimer' | 'clearTimer'>; feedbackClock?: ConstructorParameters<typeof UserRaycastManager>[0]['feedbackClock']; clipboardWrite?: (wire: string) => boolean; clipboardPrepare?: (wire: string) => Promise<void>; clipboardDiscard?: (wire: string) => void; pasteOrigin?: TrustedRaycastOrigin; pasteTargetForSession?: (mode: 'view' | 'no-view' | 'menu-bar', launchType?: 'userInitiated' | 'background') => UserRaycastSelectionTargetReader; paste?: (request: UserRaycastClipboardWrite, target: UserRaycastSelectionTargetReader, current: () => boolean, hide: () => void) => Promise<void>; selectionRead?: (isCurrent: () => boolean, signal: AbortSignal, request: unknown) => unknown; native?: Pick<ConstructorParameters<typeof UserRaycastManager>[0], 'copyText' | 'openWebURL' | 'pasteClipboardForSession'>; autoApplyToasts?: boolean; hud?: UserRaycastHudPresenter; alert?: UserRaycastAlertPresenter; assets?: Readonly<Record<string, string>>; rescan?: () => Promise<void> } = {}) {
  const children = observeSpawnedChildren(t), childReceipts: CapturedChildRetirement[] = []
  let admittedChildren = 0
  const registerChild = (manager: UserRaycastManager): CapturedChildRetirement => {
    admittedChildren++
    const receipt = children.capture(manager.childPid)
    childReceipts.push(receipt)
    return receipt
  }
  const root = mkdtempSync(join(tmpdir(), 'tockteam-command-owner-'))
  let runtimeCleanupRegistered = false
  // Retire failed setup before the full runtime cleanup owner is available.
  t.after(() => { if (!runtimeCleanupRegistered) rmSync(root, { recursive: true, force: true }) })
  const rootStat = lstatSync(root), source = join(root, 'source'), install = new UserRaycastInstall(join(root, 'installed')), messages: UserRaycastMessage[] = [], runtimeMessages: UserRaycastMessage[] = [], errors: string[] = [], managers: UserRaycastManager[] = []
  t.diagnostic(`Owned command-owner fixture root: ${root} dev=${rootStat.dev} ino=${rootStat.ino}`)
  const waiting = new Set<{ predicate: (message: UserRaycastMessage) => boolean; runtime: boolean; resolve: (message: UserRaycastMessage) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> }>()
  const receive = (message: UserRaycastMessage, runtime = false): void => { (runtime ? runtimeMessages : messages).push(message); for (const entry of waiting) if (entry.runtime === runtime && entry.predicate(message)) { clearTimeout(entry.timer); waiting.delete(entry); entry.resolve(message) } }
  const wait = (predicate: (message: UserRaycastMessage) => boolean, runtime = false, timeoutMs = 5000): Promise<UserRaycastMessage> => {
    const found = (runtime ? runtimeMessages : messages).find(predicate); if (found) return Promise.resolve(found)
    return new Promise((resolve, reject) => { const entry = { predicate, runtime, resolve, reject, timer: setTimeout(() => { waiting.delete(entry); reject(Error('Owned command observation timed out')) }, timeoutMs) }; waiting.add(entry) })
  }
  mkdirSync(source); mkdirSync(join(root, 'trusted-raycast'))
  copyFileSync(resolve('plugins/trusted-raycast/vendor/google-translate.tar'), join(root, 'trusted-raycast', 'artifact.tar'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extensionId, title: 'Offline Command Ownership', author: 'Fixture Author', commands: [{ name: 'source', mode: sourceMode, subtitle: 'Primary Preserved', ...(refreshOptions.interval ? { interval: refreshOptions.interval } : {}) }, ...['view', 'background', 'foreground', 'failure'].map(name => ({ name, mode: name === 'view' ? 'view' : 'no-view', arguments: [{ name: 'query', type: 'text', required: true }] }))] }))
  if (sourceMode === 'menu-bar') copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  writeFileSync(join(source, 'source.js'), typeof code === 'string' ? `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};${code}` : `import React from 'react';import * as api from '@raycast/api';global.fetch=()=>{throw Error('Network prohibited')};${code.module}`)
  const check = `if(props.arguments.query!=='  Target 李  '||props.fallbackText!=='Fallback 文'||JSON.stringify(props.launchContext)!==JSON.stringify({source:'Owned',nested:[false,0,null]})||api.environment.commandName!==name||!Object.isFrozen(props.launchContext.nested))throw Error('Target input changed');`
  writeFileSync(join(source, 'view.js'), `const React=require('react'),api=require('@raycast/api');exports.default=function View(props){const name='view';${check}if(props.launchType!=='userInitiated')throw Error('Wrong view type');return React.createElement(api.List,null,React.createElement(api.List.Item,{id:'target',title:'Target View',subtitle:props.arguments.query}))}`)
  writeFileSync(join(source, 'background.js'), `const api=require('@raycast/api');exports.default=async props=>{const name='background';${check}if(props.launchType!=='background')throw Error('Wrong background type');await api.getApplications();await api.updateCommandMetadata({subtitle:'Background Finished'})}`)
  writeFileSync(join(source, 'foreground.js'), `const api=require('@raycast/api');exports.default=async props=>{const name='foreground';${check}if(props.launchType!=='userInitiated')throw Error('Wrong foreground type');await api.updateCommandMetadata({subtitle:'Foreground Finished'})}`)
  writeFileSync(join(source, 'failure.js'), `throw Error('Controlled target import failure')`)
  if (refreshOptions.assets) {
    mkdirSync(join(source, 'assets'))
    for (const [name, content] of Object.entries(refreshOptions.assets)) {
      assert.match(name, /^[a-z0-9.-]+$/i)
      writeFileSync(join(source, 'assets', name), content)
    }
  }
  const selected = install.prepare(source, 'source'); install.approve(selected.digest); install.enable()
  const clipboardWrites: unknown[] = []
  let windowCurrent = true, windowVisible = true, nativeCalls = 0, lookups: (() => Promise<unknown>) | undefined, beforeClose: (() => Promise<void>) | undefined, failClose = false
  class TrackedManager extends UserRaycastManager {
    override close(): Promise<void> { if (beforeClose) { const wait = beforeClose; beforeClose = undefined; return wait().then(() => super.close()) }; if (failClose) { failClose = false; return Promise.reject(Error('Injected owned stop failure')) } return super.close() }
  }
  let applyToast!: (frame: UserRaycastMessage, disposition?: UserRaycastToastAppliedEvent['disposition']) => void
  const autoApplyToasts = refreshOptions.autoApplyToasts !== false
  const window = { isDestroyed: () => !windowCurrent, hide: () => { windowVisible = false }, isVisible: () => windowVisible, webContents: { id: 61, isDestroyed: () => !windowCurrent, send: (_channel: string, message: UserRaycastMessage) => { receive(message); if (autoApplyToasts && message.type === 'toast' && typeof message.toastId === 'string' && Number.isSafeInteger(message.toastRevision) && (message.toastOperation === 'show' || message.toastOperation === 'update' || message.toastOperation === 'hide')) applyToast(message) } } }, deny = () => { nativeCalls++; throw Error('Native effects prohibited') }
  const ConfiguredOwner = class extends UserRaycastCommandOwner { constructor(options: OwnerOptions) { super({ ...options, ...overrides }) } }
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'installed') })
  let stopInstalled = async () => {}
  const selection = new UserRaycastInstallSelection({ catalog, close: () => stopInstalled(), blocked: () => false })
  const menuSnapshots: UserRaycastMacMenuSnapshot[] = []; let menuClick: UserRaycastMacMenuClick | undefined, menuTracking: UserRaycastMacMenuTracking | undefined, menusClosed = 0
  const nativeMenus: Array<{ click: UserRaycastMacMenuClick; tracking: UserRaycastMacMenuTracking; snapshots: UserRaycastMacMenuSnapshot[]; closed: boolean }> = []
  const colorMenus: Array<EventEmitter & { template: ReturnType<typeof colorPickerMenu> }> = []
  const context = { UserRaycastCommandOwner: ConfiguredOwner, UserRaycastMenuRefreshScheduler: class extends UserRaycastMenuRefreshScheduler { constructor(options: ConstructorParameters<typeof UserRaycastMenuRefreshScheduler>[0]) { super({ ...options, ...refreshOptions.clock }) } }, userRaycastRefresh: undefined as UserRaycastMenuRefreshScheduler | undefined, UserRaycastManager: class extends TrackedManager { constructor(options: ConstructorParameters<typeof UserRaycastManager>[0]) { let manager!: TrackedManager; const configured: ConstructorParameters<typeof UserRaycastManager>[0] = { ...options, ...refreshOptions.native, ...(refreshOptions.oauthRegistration ? { oauthRegistration: refreshOptions.oauthRegistration } : {}), ...(refreshOptions.presentOAuth ? { presentOAuth: refreshOptions.presentOAuth } : {}), presentHud: refreshOptions.hud ?? inertUserRaycastHudPresenter, ...(refreshOptions.alert ? { presentAlert: refreshOptions.alert } : {}),  ...(refreshOptions.feedbackClock ? { feedbackClock: refreshOptions.feedbackClock } : {}), onSession: (actual, sessionId) => { registerChild(manager); options.onSession?.(actual, sessionId) }, onMessage: (actual, message) => { receive(message, true); options.onMessage(actual, message) } }; const { presentOAuth: _mainPresenter, ...registrationOnly } = configured; super(refreshOptions.oauthRegistration && !refreshOptions.presentOAuth ? registrationOnly : configured); manager = this; managers.push(this) } },
    userRaycast: undefined as UserRaycastCommandOwner | undefined, userRaycastCatalog: catalog, userRaycastSelection: selection, userRaycastSourceBusy: false, userRaycastRegistry: undefined, userRaycastState: undefined as (() => unknown) | undefined, trustedCandidateRoot: root, runtimePaths: () => ({ nodeBinary: process.execPath }), join, app: { isPackaged: true }, process: { env: {} }, quitting: false, launcherOwnerGeneration: 0, rescan: async () => {}, launcherRescan: refreshOptions.rescan,
    userRaycastMutationReady: Promise.resolve(), presentCommandShortcuts: (state: UserRaycastStatus) => state,
    userRaycastOAuthRegistrations: createUserRaycastOAuthRegistrations(refreshOptions.oauthRegistrations?.({ installationId: catalog.idOf(install), extensionId: selected.extensionId, digest: selected.digest })), isUserRaycastPkceAuthorizationUrl,
    createMainLauncherSecretCodec: () => { if (!refreshOptions.oauthSecretCodec) throw Error('Secure storage fixture unavailable'); return refreshOptions.oauthSecretCodec },
    launcherThemeProjector: { get: () => ({ mode: 'dark' }) }, launcherController: { show: async () => {} }, launcherWindowRegistry: { roleOf: () => 'launcher' }, BrowserWindow: { getAllWindows: () => windowCurrent ? [window] : [] },
    launcherProofMode: {},
    userRaycastHud: { present: (owner: Parameters<UserRaycastHudPresenter>[0], request: Parameters<UserRaycastHudPresenter>[1], current: () => boolean,
      signal: AbortSignal, applyCloseOptions: () => Promise<void>) => (refreshOptions.hud ?? inertUserRaycastHudPresenter)(owner, request, current, signal, applyCloseOptions) },
    trustedRaycastDenyEffectsProofEnabled: false, trustedRaycastOrigin: refreshOptions.pasteOrigin ?? new TrustedRaycastOrigin(), userRaycastApplications: { forSession: () => async (_request: unknown, current: () => boolean, signal: AbortSignal) => {
      if (!current() || signal.aborted) throw Error('Application lookup caller is no longer current')
      const result = await (lookups?.() ?? Promise.resolve([]))
      if (!current() || signal.aborted) throw Error('Application lookup caller is no longer current')
      return result
    } },
    userRaycastSelections: { targetForSession: (mode: 'view' | 'no-view' | 'menu-bar', launchType?: 'userInitiated' | 'background') => refreshOptions.pasteTargetForSession?.(mode, launchType) ?? (async () => { throw Error('Paste target fixture unavailable') }), forSession: () => (_request: unknown, isCurrent: () => boolean, signal: AbortSignal) => refreshOptions.selectionRead?.(isCurrent, signal, _request) ?? Promise.reject(Error('Selection fixture unavailable')) },
    userRaycastClipboardPreparer: Object.freeze({ fixture: 'Shared Main Clipboard Preparation Owner' }),
    pasteUserRaycastMacClipboard: async (path: string, request: UserRaycastClipboardWrite, target: UserRaycastPasteTarget, current: () => boolean, hide: () => void, preparer: unknown) => {
      assert.equal(path, join(root, 'user-raycast', 'clipboard-native.node'))
      assert.equal(preparer, context.userRaycastClipboardPreparer)
      if (typeof target === 'function') {
        if (!refreshOptions.paste) throw Error('Paste is unavailable')
        await refreshOptions.paste(request, target, current, hide)
      } else await pastePreparedUserRaycastClipboard(request, target, { isCurrent: current, hide, bridge: {
        prepare: async wire => { await refreshOptions.clipboardPrepare?.(wire); return wire },
        write: wire => { clipboardWrites.push(JSON.parse(wire as string)); return refreshOptions.clipboardWrite?.(wire as string) ?? true },
        discard: wire => refreshOptions.clipboardDiscard?.(wire as string),
      } })
    },
    USER_RAYCAST_IPC: { view: 'fixture-view' }, appendLog: (_channel: string, message: string) => errors.push(message), createUserRaycastDesktopMenus, UserRaycastCommandLaunchError,
    menuNativePath: join(root, 'user-raycast', 'menu-native.node'),
    userRaycastDesktopMenu: undefined as ReturnType<typeof createUserRaycastDesktopMenus> | undefined, userRaycastMenuTray: undefined, userRaycastMenuTraySession: undefined,
    userRaycastColorMenu: undefined, userRaycastColorTracking: undefined, colorPickerMenu,
    Menu: { buildFromTemplate: (template: ReturnType<typeof colorPickerMenu>) => { const menu = Object.assign(new EventEmitter(), { template }); colorMenus.push(menu); return menu } },
    Tray: class { setToolTip() {} setContextMenu() {} destroy() { menusClosed++ } },
    destroyUserRaycastMenu: undefined as ((sessionId?: string) => void) | undefined,
    restoreUserRaycastMenus: undefined as (() => Promise<void>) | undefined,
    createUserRaycastMacMenu: (path: string, click: UserRaycastMacMenuClick, tracking: UserRaycastMacMenuTracking) => {
      assert.equal(path, join(root, 'user-raycast', 'menu-native.node')); menuClick = click; menuTracking = tracking
      const native = { click, tracking, snapshots: [] as UserRaycastMacMenuSnapshot[], closed: false }; nativeMenus.push(native)
      return { update: (json: string) => { const snapshot = JSON.parse(json) as UserRaycastMacMenuSnapshot; menuSnapshots.push(snapshot); native.snapshots.push(snapshot) }, close: () => { native.closed = true; menusClosed++ } }
    },
    nativeImage: { createFromBuffer: (bytes: Buffer) => ({ resize: () => ({ isEmpty: () => false, toPNG: () => bytes }) }) },
    requestUserRaycastClipboardWrite, writeUserRaycastMacClipboard: (path: string, wire: string, isCurrent: () => boolean, preparer: unknown) => {
      assert.equal(path, join(root, 'user-raycast', 'clipboard-native.node'))
      assert.equal(preparer, context.userRaycastClipboardPreparer)
      return publishPreparedUserRaycastClipboard(wire, isCurrent, {
        prepare: async value => { await refreshOptions.clipboardPrepare?.(value); return value },
        write: prepared => { clipboardWrites.push(JSON.parse(prepared as string)); return refreshOptions.clipboardWrite?.(prepared as string) ?? true },
        discard: prepared => refreshOptions.clipboardDiscard?.(prepared as string),
      })
    },
    openDesktopExternal: refreshOptions.openOAuthURL ?? deny,
    clipboard: { writeText: deny, readText: deny, availableFormats: deny }, shell: { openExternal: deny, openPath: deny, trashItem: deny, showItemInFolder: deny },
  }
  const bindings = argumentMainBindings({ commandOwner: true, nativeMenu: true, menuRefresh: true })
  const evaluate = (source: string): any => runInNewContext(ts.transpileModule(`(${source})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, Object.assign(context, { Error }))
  context.userRaycastDesktopMenu = evaluate(bindings.menuSetup); context.destroyUserRaycastMenu = evaluate(bindings.destroyMenu); context.restoreUserRaycastMenus = evaluate(bindings.restoreMenus)
  const owner = evaluate(bindings.owner) as UserRaycastCommandOwner; context.userRaycast = owner; context.userRaycastState = evaluate(bindings.state); context.userRaycastRefresh = evaluate(bindings.refreshSetup); stopInstalled = async () => { await context.userRaycastRefresh!.stop(); await owner.close(); context.destroyUserRaycastMenu!() }
  applyToast = (frame, disposition = 'applied') => {
    assert.equal(frame.type, 'toast', 'only lifecycle Toast frames can receive presentation receipts')
    assert.equal(typeof frame.toastId, 'string')
    assert.ok(Number.isSafeInteger(frame.toastRevision) && frame.toastRevision! > 0)
    assert.ok(frame.toastOperation === 'show' || frame.toastOperation === 'update' || frame.toastOperation === 'hide')
    const receipt: UserRaycastToastAppliedEvent = { sessionId: frame.sessionId, revision: frame.revision, eventId: 'toast-presentation', kind: 'toastApplied', toastId: frame.toastId!, toastRevision: frame.toastRevision!, toastOperation: frame.toastOperation, disposition }
    owner.send({ webContentsId: 61 }, receipt)
  }
  const mutateMain = evaluate(bindings.mutate), mutate = (action: string, command?: string): Promise<unknown> => mutateMain(action, { id: catalog.selected().id, digest: selection.install.status().digest }, { webContentsId: 61 }, command), openMain = evaluate(bindings.open) as (owner: { webContentsId: number }) => Promise<void>
  t.after(async () => {
    for (const entry of waiting) {
      clearTimeout(entry.timer)
      entry.reject(Error('Fixture closed'))
    }
    waiting.clear()
    try {
      try { await context.userRaycastRefresh!.stop() }
      finally {
        try { await owner.close() }
        finally { context.destroyUserRaycastMenu!() }
      }
      assert.equal(childReceipts.length, admittedChildren)
      for (const receipt of childReceipts) receipt.assertRetired()
      t.diagnostic('Stopped command-owner groups: ' + childReceipts.map(receipt => receipt.pid).join(','))
    } catch (error) {
      t.diagnostic(`Preserved command-owner fixture root because retirement was unverified: ${root}`)
      throw error
    }
    const current = lstatSync(root)
    assert.ok(current.isDirectory() && current.dev === rootStat.dev && current.ino === rootStat.ino)
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'Owned command-owner fixture root must be removed')
    t.diagnostic(`Removed owned command-owner fixture root: ${root} dev=${rootStat.dev} ino=${rootStat.ino}`)
  })
  runtimeCleanupRegistered = true
  await buildUserRaycast(join(root, 'user-raycast')); await context.userRaycastRefresh!.sync()
  const captureChild = (manager: UserRaycastManager) => {
    assert.ok(managers.includes(manager), 'Expected a manager from this fixture')
    return children.capture(manager.childPid)
  }
  const open = () => openMain({ webContentsId: 61 })
  const ready = () => wait(message => message.type === 'ready')
  const actions = (message: UserRaycastMessage): Map<string, string> => { const result = new Map<string, string>(); const walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.props.actionEventId) result.set(node.props.title, node.props.actionEventId); for (const child of node.children) walk(child) }; walk(message.root); return result }
  const invoke = async (title: string) => { const source = await ready(), eventId = actions(source).get(title); assert.ok(eventId, title); return owner.send({ webContentsId: 61 }, { sessionId: source.sessionId, revision: source.revision, eventId, kind: 'action' }) }
  return { root, install, selected, selection, catalog, owner, refreshScheduler: context.userRaycastRefresh!, managers, captureChild, registerChild, messages, runtimeMessages, errors, menuSnapshots, nativeMenus, colorMenus, restoreMenus: () => context.restoreUserRaycastMenus!(), destroyMenus: () => context.destroyUserRaycastMenu!(), menuTracking: (open: boolean) => { assert.ok(menuTracking); menuTracking(open) }, menusClosed: () => menusClosed, menuClick: (...args: Parameters<UserRaycastMacMenuClick>) => { assert.ok(menuClick); menuClick(...args) }, wait, waitRuntime: (predicate: (message: UserRaycastMessage) => boolean, timeoutMs = 5000) => wait(predicate, true, timeoutMs), open, ready, actions, invoke, applyToast, mutate, clipboardWrites, denyEffects: () => { context.trustedRaycastDenyEffectsProofEnabled = true }, nativeCalls: () => nativeCalls, windowVisible: () => windowVisible, loseWindow: () => { windowCurrent = false }, holdApplications: (callback: () => Promise<unknown>) => { lookups = callback }, delayNextClose: (callback: () => Promise<void>) => { beforeClose = callback }, failNextClose: () => { failClose = true } }
}

export const commandIntent = (name: string, type = 'api.LaunchType.UserInitiated') => `{name:${JSON.stringify(name)},type:${type},arguments:{query:'  Target 李  '},context:{source:'Owned',nested:[false,0,null]},fallbackText:'Fallback 文'}`
export const actionSource = (actions: string) => `exports.default=function Source(){return React.createElement(api.List,null,React.createElement(api.List.Item,{id:'source',title:'Source View',actions:React.createElement(api.ActionPanel,null,${actions})}))}`
export const sourceAction = (title: string, code: string) => `React.createElement(api.Action,{title:${JSON.stringify(title)},onAction:async()=>{${code}}})`
