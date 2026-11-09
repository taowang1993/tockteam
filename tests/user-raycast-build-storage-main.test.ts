import assert from 'node:assert/strict'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test, type TestContext } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper exercises actual Main without importing Electron.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createUserRaycastBuildStorageController } from '../src/user-raycast-build-storage-controller.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { createLauncherIpcGuard } from '../src/launcher-security.ts'
import { createUserRaycastBuildMainFixture, deferred, tick } from './fixtures/user-raycast-build-main.ts'

function expression(part: string, context: Record<string, any>): any {
  return runInNewContext(ts.transpileModule(`(${rootSearchMainBindings(part)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
  }).outputText, context)
}

function fixture(t: TestContext) {
  const f = createUserRaycastBuildMainFixture(t), session = {}, ownerOptions: Array<{ kind: string; options: any }> = []
  Object.assign(f.contents, { session })
  Object.assign(f.context, {
    userRaycastBuildStorage: undefined, userRaycastBuildStorageAborts: new Set(), launcherSession: session,
    trustedCandidateRoot: join(f.root, 'dist'), urlPolicy: { isAllowed: (_role: string, url: string) => url === f.contents.getURL() },
    launcherWindowRegistry: { roleOf: () => 'launcher' }, createUserRaycastBuildStorageController,
    createUserRaycastBuildPresenceProbe: () => () => 'absent',
    createUserRaycastBuildStorageOwner: (options: unknown) => {
      ownerOptions.push({ kind: 'measure', options }); return { measure: async (ids: string[]) => ids.map(id => ({ id, state: 'unavailable' })), close: async () => {} }
    },
    createUserRaycastBuildRecoveryOwner: (options: unknown) => { ownerOptions.push({ kind: 'remove', options }); throw Error('No recovery actor is expected') },
  })
  f.context.getUserRaycastBuildStorageController = expression('build-storage-controller', f.context)
  f.context.runUserRaycastBuildStorageRequest = expression('build-storage-request', f.context)
  return { ...f, ownerOptions, list: expression('build-storage-list', f.context), measure: expression('build-storage-measure', f.context),
    remove: expression('build-storage-remove', f.context), dispose: expression('build-storage-disposed', f.context) }
}

test('Main admits no source build while the shared storage controller owns an operation', async t => {
  const f = createUserRaycastBuildMainFixture(t)
  f.context.userRaycastBuildStorage = { busy: true }
  f.imported.resolve()
  await assert.rejects(f.build(f.owner, f.digest, () => true), /busy|unavailable/u)
  assert.deepEqual(f.counts(), { stores: 0, builds: 0, imports: 0 })
})

test('Main lazily shares the build store and fixed workers without requiring enabled extensions', async t => {
  const f = fixture(t), id = 'a'.repeat(32)
  try {
    assert.equal(f.context.userRaycastBuildWorkspaces, undefined)
    const first = await f.list(f.owner, {}, () => true)
    assert.equal(first.state, 'missing')
    assert.deepEqual(Array.from(first.entries), [])
    const store = f.context.userRaycastBuildWorkspaces, controller = f.context.userRaycastBuildStorage
    assert.ok(store && controller)
    const rows = await f.measure(f.owner, { ids: [id] }, () => true)
    assert.equal(rows[0]?.state, 'unavailable')
    assert.equal(f.context.userRaycastBuildStorage, controller)
    assert.equal(f.context.userRaycastBuildWorkspaces, store)
    const worker = f.ownerOptions[0]!
    assert.equal(worker.kind, 'measure')
    assert.equal(worker.options.workerPath, join(f.root, 'dist', 'user-raycast', 'build-storage-worker.mjs'))
    assert.equal(worker.options.nodePath, process.execPath)
    assert.equal(worker.options.registryRoot, join(f.root, 'launcher', 'user-raycast-build-workspaces'))
    assert.equal(worker.options.temporaryRoot, f.temporary)
    assert.equal(worker.options.store, store)
    assert.equal(f.context.userRaycastBuildStorageAborts.size, 0)
    for (const name of ['destroyed', 'render-process-gone', 'did-start-navigation']) assert.equal(f.contents.listenerCount(name), 0)
    assert.equal(f.window.listenerCount('closed'), 0)
  } finally { await f.context.userRaycastBuildStorage?.close() }
})

test('Main reserves storage synchronously and blocks builds through worker disposal', { timeout: 5_000 }, async t => {
  const f = fixture(t), entered = deferred<void>(), release = deferred<void>(), closing = deferred<void>(), closed = deferred<void>()
  f.context.createUserRaycastBuildStorageOwner = () => ({
    measure: async (ids: string[]) => { entered.resolve(); await release.promise; return ids.map(id => ({ id, state: 'unavailable' })) },
    close: async () => { closing.resolve(); await closed.promise },
  })
  const pending = f.measure(f.owner, { ids: ['a'.repeat(32)] }, () => true) as Promise<unknown>
  const outcome = pending.then(value => ({ value }), error => ({ error }))
  try {
    assert.equal(f.context.userRaycastBuildStorage.busy, true)
    await assert.rejects(f.build(f.owner, f.digest, () => true), /busy/u)
    await entered.promise
    release.resolve(); await closing.promise
    await assert.rejects(f.build(f.owner, f.digest, () => true), /busy/u)
    let published = false; void outcome.then(() => { published = true })
    await tick(); assert.equal(published, false)
    closed.resolve()
    assert.ok('value' in await outcome)
    assert.equal(f.context.userRaycastBuildStorage.busy, false)
    assert.deepEqual(f.counts(), { stores: 1, builds: 0, imports: 0 })
  } finally { release.resolve(); closed.resolve(); await outcome; await f.context.userRaycastBuildStorage.close() }
})

test('all three full-build fences reject storage before creating a worker', async t => {
  const f = fixture(t)
  try {
    for (const fence of ['source', 'transaction', 'owner']) {
      f.context.userRaycastSourceBusy = fence === 'source'
      f.context.userRaycastBuildDone = fence === 'transaction' ? Promise.resolve() : undefined
      f.context.userRaycastBuildOwners = fence === 'owner' ? new Set([{}]) : new Set()
      await assert.rejects(f.measure(f.owner, { ids: ['a'.repeat(32)] }, () => true), /busy|unavailable/u)
      assert.equal(f.ownerOptions.length, 0)
    }
  } finally { f.context.userRaycastSourceBusy = false; f.context.userRaycastBuildDone = undefined; f.context.userRaycastBuildOwners.clear(); await f.context.userRaycastBuildStorage?.close() }
})

test('actual outer catalog import keeps storage fenced after the build tools return', { timeout: 5_000 }, async t => {
  const f = fixture(t), pending = f.build(f.owner, f.digest, () => true)
  const outcome = pending.then(value => ({ value }), error => ({ error }))
  try {
    await Promise.race([f.entered.promise, outcome.then(value => { throw 'error' in value ? value.error : Error('Import was not entered') })])
    await assert.rejects(f.list(f.owner, {}, () => true), /busy|unavailable/u)
    assert.equal(f.ownerOptions.length, 0)
    const store = f.context.userRaycastBuildWorkspaces
    f.imported.resolve(); assert.ok('value' in await outcome)
    const page = await f.list(f.owner, {}, () => true)
    assert.equal(page.entries.length, 1)
    assert.equal(page.entries[0].activity, 'released')
    assert.equal(f.context.userRaycastBuildWorkspaces, store)
  } finally { f.imported.resolve(); await outcome; await f.context.userRaycastBuildStorage?.close() }
})

for (const event of ['closed', 'destroyed', 'render-process-gone', 'did-start-navigation', 'ipc-disposed'] as const) {
  test(`Main aborts storage on ${event} and retires every document listener`, { timeout: 5_000 }, async t => {
    const f = fixture(t), entered = deferred<AbortSignal>(), release = deferred<void>()
    f.context.createUserRaycastBuildStorageOwner = () => ({
      measure: async (_ids: string[], signal: AbortSignal) => { entered.resolve(signal); await release.promise; if (signal.aborted) throw Error('Fixture canceled'); return [] },
      close: async () => {},
    })
    const outcome = (f.measure(f.owner, { ids: ['a'.repeat(32)] }, () => true) as Promise<unknown>).then(value => ({ value }), error => ({ error }))
    try {
      const signal = await entered.promise
      if (event === 'closed') f.window.emit(event)
      else if (event === 'ipc-disposed') f.dispose()
      else f.contents.emit(event, { isMainFrame: true, isSameDocument: false })
      assert.equal(signal.aborted, true)
      release.resolve()
      assert.ok('error' in await outcome)
      assert.equal(f.context.userRaycastBuildStorage.busy, false)
      assert.equal(f.context.userRaycastBuildStorageAborts.size, 0)
      assert.equal(f.window.listenerCount('closed'), 0)
      for (const name of ['destroyed', 'render-process-gone', 'did-start-navigation']) assert.equal(f.contents.listenerCount(name), 0)
    } finally { release.resolve(); await outcome; await f.context.userRaycastBuildStorage?.close() }
  })
}

test('subframe and same-document navigation do not retire an owned storage request', { timeout: 5_000 }, async t => {
  const f = fixture(t), entered = deferred<AbortSignal>(), release = deferred<void>()
  f.context.createUserRaycastBuildStorageOwner = () => ({
    measure: async (ids: string[], signal: AbortSignal) => { entered.resolve(signal); await release.promise; return ids.map(id => ({ id, state: 'unavailable' })) }, close: async () => {},
  })
  const pending = f.measure(f.owner, { ids: ['a'.repeat(32)] }, () => true) as Promise<unknown>
  try {
    const signal = await entered.promise
    f.contents.emit('did-start-navigation', { isMainFrame: false, isSameDocument: false })
    f.contents.emit('did-start-navigation', { isMainFrame: true, isSameDocument: true })
    assert.equal(signal.aborted, false)
    release.resolve(); await pending
  } finally { release.resolve(); await pending.catch(() => {}); await f.context.userRaycastBuildStorage?.close() }
})

test('Main refuses late storage projection when any captured document identity changes', { timeout: 10_000 }, async t => {
  for (const changed of ['generation', 'frame', 'contents', 'window', 'destroyed', 'url', 'session', 'role', 'policy', 'caller', 'quit']) {
    const f = fixture(t), entered = deferred<void>(), release = deferred<void>()
    let callerCurrent = true
    f.context.createUserRaycastBuildStorageOwner = () => ({
      measure: async (ids: string[]) => { entered.resolve(); await release.promise; return ids.map(id => ({ id, state: 'unavailable' })) }, close: async () => {},
    })
    const outcome = (f.measure(f.owner, { ids: ['a'.repeat(32)] }, () => callerCurrent) as Promise<unknown>).then(value => ({ value }), error => ({ error }))
    try {
      await entered.promise
      if (changed === 'generation') f.context.launcherOwnerGeneration++
      if (changed === 'frame') (f.contents as any).mainFrame = { url: f.contents.getURL() }
      if (changed === 'contents') (f.window as any).webContents = { id: 41 }
      if (changed === 'window') f.window.isDestroyed = () => true
      if (changed === 'destroyed') f.contents.isDestroyed = () => true
      if (changed === 'url') f.contents.mainFrame.url += '?new-document'
      if (changed === 'session') (f.contents as any).session = {}
      if (changed === 'role') f.context.launcherWindowRegistry.roleOf = () => 'workbench'
      if (changed === 'policy') f.context.urlPolicy.isAllowed = () => false
      if (changed === 'caller') callerCurrent = false
      if (changed === 'quit') f.context.quitting = true
      release.resolve()
      assert.ok('error' in await outcome, changed)
      assert.equal(f.context.userRaycastBuildStorageAborts.size, 0, changed)
      assert.equal(f.contents.listenerCount('did-start-navigation'), 0, changed)
    } finally { release.resolve(); await outcome; await f.context.userRaycastBuildStorage?.close() }
  }
})

test('Main recovery uses the same private store and fixed recovery worker without adopting a failed factory', async t => {
  const f = fixture(t)
  f.imported.resolve()
  await f.build(f.owner, f.digest, () => true)
  try {
    await assert.rejects(f.remove(f.owner, { id: f.leases[0]!.id }, () => true), /No recovery actor/u)
    const worker = f.ownerOptions[0]!
    assert.equal(worker.kind, 'remove')
    assert.equal(worker.options.workerPath, join(f.root, 'dist', 'user-raycast', 'build-recovery-worker.mjs'))
    assert.equal(worker.options.store, f.context.userRaycastBuildWorkspaces)
    assert.equal(worker.options.nodePath, process.execPath)
    assert.equal(worker.options.registryRoot, join(f.root, 'launcher', 'user-raycast-build-workspaces'))
    assert.equal(worker.options.temporaryRoot, f.temporary)
    const page = await f.list(f.owner, {}, () => true)
    assert.equal(page.entries[0].state, 'known')
    assert.equal(f.context.userRaycastBuildStorage.busy, false)
  } finally { await f.context.userRaycastBuildStorage?.close() }
})

test('Main denies an unavailable document before lazy storage initialization', async t => {
  for (const changed of ['window', 'session', 'role', 'policy', 'caller', 'quit']) {
    const f = fixture(t)
    if (changed === 'window') f.context.BrowserWindow.getAllWindows = () => []
    if (changed === 'session') (f.contents as any).session = {}
    if (changed === 'role') f.context.launcherWindowRegistry.roleOf = () => 'workbench'
    if (changed === 'policy') f.context.urlPolicy.isAllowed = () => false
    if (changed === 'quit') f.context.quitting = true
    await assert.rejects(f.list(f.owner, {}, () => changed !== 'caller'), /unavailable|changed/u)
    assert.equal(f.context.userRaycastBuildWorkspaces, undefined, changed)
    assert.equal(f.context.userRaycastBuildStorage, undefined, changed)
    assert.equal(f.context.userRaycastBuildStorageAborts.size, 0, changed)
    assert.equal(f.contents.listenerCount('did-start-navigation'), 0, changed)
  }
})

function shutdown(context: Record<string, any>, closed: string[]) {
  const resource = (name: string) => ({ close: async () => { closed.push(name) } })
  Object.assign(context, {
    launcherResultImages: undefined, userRaycastIconAssets: { close: async () => { throw Error('Independent icon cleanup failed') } },
    userRaycastLinks: { cancel() {} }, userRaycastFetchAbort: undefined, userRaycastFetchDone: undefined,
    userRaycastSelection: { dismissPreferences() {}, closePreferences: async () => {} },
    userRaycastApplications: resource('applications'), userRaycastSelections: resource('selections'), userRaycastApplicationHelper: resource('helper'),
    userRaycastClipboardPreparer: resource('clipboard'), userRaycastRefresh: undefined, userRaycast: resource('commands'), destroyUserRaycastMenu() {},
    trustedRaycast: resource('trusted'), launcherCustomBrowser: resource('browser'), discovery: resource('discovery'), fileSearch: resource('files'),
    network: resource('network'), os: resource('os'), terminal: resource('terminal'), workflow: resource('workflow'), local: resource('local'), coreSearch: resource('core'),
    commandShortcutIntents: undefined, commandShortcutRecording: undefined, commandShortcutRegistrations: undefined,
    retryUserRaycastGitSourceCleanup: async () => {},
  })
  return expression('flush', context) as () => Promise<void>
}

test('Main shutdown aborts and drains storage despite an independent cleanup failure', { timeout: 5_000 }, async t => {
  const f = fixture(t), entered = deferred<AbortSignal>(), closing = deferred<void>(), closed = deferred<void>(), resources: string[] = []
  let stops = 0
  f.context.createUserRaycastBuildStorageOwner = () => ({
    measure: async (_ids: string[], signal: AbortSignal) => {
      entered.resolve(signal)
      await new Promise<never>((_resolve, reject) => {
        const cancel = () => reject(Error('Fixture measurement canceled'))
        signal.addEventListener('abort', cancel, { once: true }); if (signal.aborted) cancel()
      })
    },
    close: async () => { stops++; closing.resolve(); await closed.promise },
  })
  const outcome = (f.measure(f.owner, { ids: ['a'.repeat(32)] }, () => true) as Promise<unknown>).then(value => ({ value }), error => ({ error }))
  const signal = await entered.promise, flush = shutdown(f.context, resources)
  f.context.quitting = true
  const flushing = flush().then(value => ({ value }), error => ({ error }))
  let finished = false; void flushing.then(() => { finished = true })
  try {
    await closing.promise; await tick()
    assert.equal(signal.aborted, true)
    assert.equal(finished, false, 'An unrelated error cannot publish shutdown before storage retirement')
    assert.equal(stops, 1, 'Operation and shutdown share the retained owner close')
    assert.ok(resources.includes('core'))
    closed.resolve()
    const result = await flushing
    assert.ok('error' in result)
    assert.match(String('error' in result && result.error), /Independent icon cleanup failed/u)
    assert.ok('error' in await outcome)
    assert.equal(f.context.userRaycastBuildStorage.busy, false)
    assert.equal(f.context.userRaycastBuildStorageAborts.size, 0)
    assert.equal(f.contents.listenerCount('did-start-navigation'), 0)
  } finally { closed.resolve(); await outcome; await flushing; await f.context.userRaycastBuildStorage.close() }
})

test('Main retains a failed storage owner, blocks builds, and retries it at shutdown', { timeout: 5_000 }, async t => {
  const f = fixture(t), resources: string[] = []
  let stops = 0
  f.context.createUserRaycastBuildStorageOwner = () => ({
    measure: async (ids: string[]) => ids.map(id => ({ id, state: 'unavailable' })),
    close: async () => { if (++stops === 1) throw Error('Fixture stop failed') },
  })
  try {
    await assert.rejects(f.measure(f.owner, { ids: ['a'.repeat(32)] }, () => true), /Fixture stop failed/u)
    assert.equal(f.context.userRaycastBuildStorage.busy, true)
    await assert.rejects(f.build(f.owner, f.digest, () => true), /busy/u)
    f.context.quitting = true
    await assert.rejects(shutdown(f.context, resources)(), /Independent icon cleanup failed/u)
    assert.equal(stops, 2)
    assert.equal(f.context.userRaycastBuildStorage.busy, false)
    assert.ok(resources.includes('core'))
  } finally { await f.context.userRaycastBuildStorage?.close() }
})

test('restricted preload and the actual IPC guard reach Main storage without extension runtime state', async t => {
  const f = fixture(t), handlers = new Map<string, (...args: any[]) => unknown>()
  const event = { sender: f.contents, senderFrame: f.contents.mainFrame }
  let stateReads = 0
  const guard = createLauncherIpcGuard({ launcherSession: f.contents.session, resolveWindow: () => f.window,
    roleOf: () => 'launcher', urlPolicy: f.context.urlPolicy })
  const dispose = registerUserRaycastIpcHandlers({
    guard, ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => handlers.set(name, handler), removeHandler: (name: string) => handlers.delete(name) },
    getState: () => { stateReads++; throw Error('Disabled runtime state is not a storage dependency') },
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source operation') }, sourceBuild: async () => { throw Error('Unexpected source operation') },
    approve: async () => { throw Error('Unexpected install operation') }, mutate: () => { throw Error('Unexpected install operation') }, open: async () => {}, send: () => {}, close: async () => {},
    buildStorageList: f.list, buildStorageMeasure: f.measure, buildStorageRemove: f.remove, buildStorageDisposed: f.dispose,
  })
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => {
    const result = await handlers.get(channel)!(event, structuredClone(request))
    return structuredClone(result)
  } })
  f.imported.resolve()
  try {
    await f.build(f.owner, f.digest, () => true)
    const page = await bridge.userRaycastBuildStorageList({})
    assert.equal(page.entries.length, 1)
    assert.equal(page.entries[0]?.id, f.leases[0]?.id)
    assert.equal(page.entries[0]?.state, 'known')
    const measurements = await bridge.userRaycastBuildStorageMeasure({ ids: [page.entries[0]!.id] })
    assert.deepEqual(measurements, [{ id: page.entries[0]!.id, state: 'unavailable' }])
    await assert.rejects(bridge.userRaycastBuildStorageRemove({ id: page.entries[0]!.id }), error => {
      assert.match(String(error), /removal could not be confirmed/u)
      assert.doesNotMatch(String(error), /recovery actor|private|pid=/u)
      return true
    })
    assert.equal(stateReads, 0)
    assert.ok(Object.isFrozen(page) && Object.isFrozen(page.entries) && Object.isFrozen(page.entries[0]))
    ;(event as any).senderFrame = { url: f.contents.getURL() }
    await assert.rejects(bridge.userRaycastBuildStorageList({}), /could not be read/u)
    assert.equal(stateReads, 0)
  } finally { dispose(); await f.context.userRaycastBuildStorage?.close() }
  assert.equal(handlers.size, 0)
})
