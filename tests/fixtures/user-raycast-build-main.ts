import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { runInNewContext } from 'node:vm'
import type { TestContext } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper reads actual Main bindings without importing Electron.
import { rootSearchMainBindings } from '../../scripts/user-raycast-root-search-proof.mjs'
import { createUserRaycastBuildWorkspaceStore, type UserRaycastBuildWorkspaceLease } from '../../src/user-raycast-build-workspaces.ts'
import { createUserRaycastBuildToolOwner } from '../../src/user-raycast-build-tools.ts'

export function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(done => { resolve = done })
  return { promise, resolve }
}
export const tick = () => new Promise<void>(resolve => setImmediate(resolve))

export function createUserRaycastBuildMainFixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-main-')), temporary = join(root, 'temporary')
  mkdirSync(temporary); mkdirSync(join(root, 'launcher'))
  const frame = { url: 'file:///private-fixture/launcher.html' }
  const contents = Object.assign(new EventEmitter(), { id: 41, mainFrame: frame, session: {}, getURL: () => frame.url, isDestroyed: (): boolean => false })
  const window = Object.assign(new EventEmitter(), { webContents: contents, isDestroyed: (): boolean => false })
  const digest = 'a'.repeat(64), revision = 'b'.repeat(40), candidate = { digest, command: 'run', extensionId: 'main-fixture', title: 'Private Main Fixture',
    source: `https://github.com/raycast/extensions/tree/${revision}/extensions/main-fixture`, revision, tree: 'c'.repeat(40), license: 'MIT', files: 3, bytes: 1, mode: 'no-view' }
  const entered = deferred<void>(), imported = deferred<void>()
  const leases: UserRaycastBuildWorkspaceLease[] = []
  let workspace = '', imports = 0, builds = 0, stores = 0
  const context: Record<string, any> = {
    AbortController, Promise, Error, AggregateError, process: { pid: process.pid }, join, tmpdir: () => temporary, mkdtempSync, rmSync,
    app: { getPath: () => root }, BrowserWindow: { getAllWindows: () => [window] },
    quitting: false, launcherOwnerGeneration: 1, userRaycastSourceBusy: false,
    userRaycastSelection: { busy: false }, userRaycast: { busy: false },
    userRaycastRegistry: { inspect: () => candidate, sourceDirectory: () => join(root, 'source') },
    userRaycastCatalog: { prepare: async () => { imports++; entered.resolve(); await imported.promise } },
    userRaycastBuildAbort: undefined, userRaycastBuildDone: undefined, userRaycastBuildOwners: new Set(), userRaycastBuildWorkspaces: undefined, userRaycastBuildStorage: undefined,
    syncCommandShortcuts: () => {}, dialog: { showMessageBox: async () => ({ response: 0 }) },
    showDesktopMessageBox: (...args: unknown[]) => context.dialog.showMessageBox(...args),
    runtimePaths: () => ({ nodeBinary: process.execPath }), userRaycastState: async () => ({ digest: '', hasPrevious: false, installed: false, enabled: false, sourceCandidate: candidate }),
    createUserRaycastBuildWorkspaceStore: (options: Parameters<typeof createUserRaycastBuildWorkspaceStore>[0]) => {
      stores++
      const store = createUserRaycastBuildWorkspaceStore(options)
      // Main is evaluated in a VM; copy its trusted literal into the receiving Host realm.
      return { ...store, create: (value: Parameters<typeof store.create>[0]) => { const lease = store.create({ ...value }); leases.push(lease); return lease } }
    },
    createUserRaycastBuildToolOwner,
    buildUserRaycastSource: async (options: { workspace: string }) => { builds++; workspace = options.workspace; return join(workspace, 'built') },
  }
  const code = ts.transpileModule(`(${rootSearchMainBindings('source-build')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  const build = runInNewContext(code, context) as (...args: any[]) => Promise<any>
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return { context, build, root, temporary, window, contents, candidate, entered, imported, leases, workspace: () => workspace,
    counts: () => ({ imports, builds, stores }), owner: { webContentsId: 41 }, digest }
}
