import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper exercises actual Main without importing Electron.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createUserRaycastBuildMainFixture } from './fixtures/user-raycast-build-main.ts'
import { createUserRaycastBuildStorageController } from '../src/user-raycast-build-storage-controller.ts'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { createLauncherIpcGuard } from '../src/launcher-security.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const waitFor = async (predicate: () => boolean) => {
  const deadline = Date.now() + 3_000
  while (!predicate() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
  assert.ok(predicate(), 'The private storage flow did not settle')
}

test('disabled management UI reaches owned preload, guarded IPC, Main and private storage without executing an extension', async t => {
  const f = createUserRaycastBuildMainFixture(t), dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document, handlers = new Map<string, (...args: any[]) => unknown>()
  Object.assign(f.context, {
    launcherSession: f.contents.session, launcherWindowRegistry: { roleOf: () => 'launcher' },
    urlPolicy: { isAllowed: (_role: string, url: string) => url === f.contents.getURL() },
    trustedCandidateRoot: join(f.root, 'dist'), userRaycastBuildStorageAborts: new Set(), createUserRaycastBuildStorageController,
    createUserRaycastBuildPresenceProbe: () => () => { throw Error('Released zero-tool records require no saved-PID query') },
    createUserRaycastBuildStorageOwner: () => ({
      measure: async (ids: readonly string[]) => ids.map(id => ({ id, state: 'measured', bytes: 1024, files: 1, directories: 1 })), close: async () => {},
    }),
    createUserRaycastBuildRecoveryOwner: () => { throw Error('/private/recovery-worker pid=987654 must remain Host-only') },
  })
  const expression = (part: string): any => runInNewContext(ts.transpileModule(`(${rootSearchMainBindings(part)})`, {
    compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
  }).outputText, f.context)
  f.context.getUserRaycastBuildStorageController = expression('build-storage-controller')
  f.context.runUserRaycastBuildStorageRequest = expression('build-storage-request')
  const guard = createLauncherIpcGuard({ launcherSession: f.contents.session, resolveWindow: () => f.window,
    roleOf: () => 'launcher', urlPolicy: f.context.urlPolicy })
  let reads = 0
  const dispose = registerUserRaycastIpcHandlers({
    guard, ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => handlers.set(name, handler), removeHandler: (name: string) => handlers.delete(name) },
    getState: () => { reads++; return { installed: false, enabled: false, hasPrevious: false, digest: '' } },
    choose: async () => undefined, sourcePrepare: async () => { throw Error('No source operation expected') }, sourceBuild: async () => { throw Error('No source operation expected') },
    approve: async () => { throw Error('No installation expected') }, mutate: () => { throw Error('No installation expected') }, open: async () => { throw Error('No command execution expected') }, send: () => {}, close: async () => {},
    buildStorageList: expression('build-storage-list'), buildStorageMeasure: expression('build-storage-measure'),
    buildStorageRemove: expression('build-storage-remove'), buildStorageDisposed: expression('build-storage-disposed'),
  })
  const event = { sender: f.contents, senderFrame: f.contents.mainFrame }, channels: string[] = []
  const bridge = createLauncherPreloadBridge({ invoke: async (channel, request) => {
    channels.push(channel)
    const handler = handlers.get(channel)!
    return structuredClone(await (request === undefined ? handler(event) : handler(event, structuredClone(request))))
  } })
  f.imported.resolve()
  await f.build(f.owner, f.digest, () => true)
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(async () => { view.dispose(); dom.window.close(); dispose(); await f.context.userRaycastBuildStorage?.close() })
  await waitFor(() => reads === 1)
  const storage = document.querySelector<HTMLElement>('[aria-label="Build Storage"]')!
  storage.querySelector<HTMLButtonElement>('[data-build-storage-action="check"]')!.click()
  await waitFor(() => storage.textContent!.includes(f.candidate.title) && storage.getAttribute('aria-busy') === 'false')
  storage.querySelector<HTMLButtonElement>('[data-build-storage-action="measure"]')!.click()
  await waitFor(() => storage.textContent!.includes('1 KiB') && storage.getAttribute('aria-busy') === 'false')
  storage.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!.click()
  assert.equal(channels.includes('user-raycast:build-storage-remove'), false)
  storage.querySelector<HTMLButtonElement>('[data-build-storage-action="confirm"]')!.click()
  await waitFor(() => storage.textContent!.includes('Removal could not be confirmed.') && storage.getAttribute('aria-busy') === 'false')
  assert.equal(reads, 1)
  assert.doesNotMatch(storage.textContent!, /private|recovery-worker|987654/u)
  assert.equal(existsSync(f.leases[0]!.workspace), true, 'An uncertain removal preserves its private recorded files')
  assert.equal(storage.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!.disabled, true)
  assert.deepEqual(channels.filter(channel => channel.startsWith('user-raycast:build-storage')), [
    'user-raycast:build-storage-list', 'user-raycast:build-storage-measure', 'user-raycast:build-storage-remove',
  ])
})
