import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync } from 'node:fs'
import { resolve } from 'node:path'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import ts from 'typescript'
import * as proof from '../src/launcher-proof-mode.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { requestUserRaycastPreferenceSelection } from '../src/user-raycast-file-picker.ts'
// @ts-expect-error Inert first-party fixture; its native target is never launched.
import { createPreferencePickerSamples } from '../scripts/raycast-preference-picker-fixture.mjs'

function mainBinding(name: string, context: Record<string, unknown>) {
  const source = ts.createSourceFile('main.ts', readFileSync(resolve(import.meta.dirname, '../src/main.ts'), 'utf8'), ts.ScriptTarget.ES2024, true)
  const matches: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isPropertyAssignment(node) && node.name.getText(source) === name) matches.push(node.initializer.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(matches.length, 1, name)
  const compiled = ts.transpileModule('(' + matches[0] + ')', { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  return runInNewContext(compiled, context) as (...args: any[]) => Promise<unknown>
}

async function fixture(t: import('node:test').TestContext) {
  const root = mkdtempSync('/private/tmp/raycast-packaged-desktop.noindex-')
  t.after(() => rmSync(root, { recursive: true }))
  const userData = root + '/user-data'
  mkdirSync(userData, { mode: 0o700 })
  const samples = await createPreferencePickerSamples(userData)
  const install = new UserRaycastInstall(root + '/test-install')
  const candidate = install.prepare(samples.extensionRoot, 'check-preference-pickers')
  install.approve(candidate.digest)
  const mode = proof.resolveLauncherProofMode({
    isPackaged: true, packagedSmokeEnabled: true, inactiveRequested: false, preferencePickersApprovalRequested: true,
    denyEffectsRequested: true, ipcConnected: true, nonce: 'a'.repeat(64), explicitUserDataDir: true, userDataDir: userData,
    argv: ['electron', proof.LAUNCHER_INSTALLED_FIRST_USE_FLAG, proof.LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG, '--user-data-dir=' + userData],
  })
  const owner = { webContentsId: 31 }, status = { destroyed: false, candidate, queries: 0, dialogs: 0 }
  const window = { isDestroyed: () => status.destroyed, webContents: { id: owner.webContentsId, isDestroyed: () => false } }
  const application = { name: 'TockLauncher Preference Check', path: samples.applicationPath, bundleId: 'dev.tockteam.preference-picker-fixture', localizedName: 'TockLauncher Preference Check' }
  const context = {
    quitting: false, trustedRaycastDenyEffectsProofEnabled: true, launcherProofMode: mode,
    isOwnedPreferencePickerProofCandidate: proof.isOwnedPreferencePickerProofCandidate,
    isOwnedPreferencePickerProofSelection: proof.isOwnedPreferencePickerProofSelection,
    app: { getPath: () => userData },
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
    command: { mode: 'view', launchType: 'userInitiated' },
    install: { inventory: () => ({ candidate: status.candidate }) },
    userRaycastCatalog: { installation: (id: string) => { assert.equal(id, 'fixture'); return { inventory: () => ({ candidate: status.candidate }) } } },
    requestUserRaycastPreferenceSelection,
    userRaycastSelection: {
      pickPreferences: async (request: { name: string }, ownerId: number, current: () => boolean, choose: (kind: string, current: () => boolean, signal: AbortSignal) => Promise<string | null>) => {
        assert.equal(ownerId, owner.webContentsId)
        if (!current()) throw Error('Preference selection is no longer current')
        return choose(request.name === 'fixtureFile' ? 'file' : request.name === 'fixtureFolder' ? 'directory' : 'appPicker', current, new AbortController().signal)
      },
    },
    showDesktopOpenDialog: async (actual: unknown, options: { title: string }) => {
      assert.equal(actual, window); status.dialogs++
      const path = options.title === 'Choose Files' ? samples.filePath : options.title === 'Choose Folders' ? samples.folderPath : samples.applicationPath
      return { canceled: false, filePaths: [path] }
    },
    userRaycastApplications: { application: async (path: string, current: () => boolean) => {
      if (!current()) throw Error('Application metadata denied')
      status.queries++; assert.equal(path, samples.applicationPath)
      return application
    } },
  }
  const request = { id: 'fixture', digest: candidate.digest, command: candidate.command, revision: null, name: 'fixtureApplication' }
  return { context, owner, request, status, samples, application, mode, candidate }
}

test('actual Main preference picker admits the fixed native selection and refuses foreign or stale results before metadata reads', { skip: process.platform !== 'darwin' }, async t => {
  const f = await fixture(t), pick = mainBinding('preferencesPick', f.context)
  for (const [name, expected] of [['fixtureFile', f.samples.filePath], ['fixtureFolder', f.samples.folderPath], ['fixtureApplication', f.samples.applicationPath]]) {
    assert.equal(await pick(f.owner, { ...f.request, name }), expected)
  }
  assert.deepEqual([f.status.dialogs, f.status.queries], [3, 1])
  await assert.rejects(pick(f.owner, { ...f.request, name: 'retainedDraft' }), /current|proof/iu)
  for (const change of [
    () => { f.status.candidate = { ...f.status.candidate, digest: '0'.repeat(64) } },
    () => { f.context.launcherProofMode = { ...f.context.launcherProofMode, inactive: true } },
    () => { f.status.destroyed = true },
  ]) {
    change()
    await assert.rejects(pick(f.owner, f.request), /current|owner|proof/iu)
    f.status.candidate = f.candidate; f.context.launcherProofMode = f.mode; f.status.destroyed = false
  }
  assert.deepEqual([f.status.dialogs, f.status.queries], [3, 1])
  f.context.showDesktopOpenDialog = async () => { f.status.dialogs++; return { canceled: false, filePaths: ['/Applications/Other.app'] } }
  await assert.rejects(pick(f.owner, f.request), /proof|sample/iu)
  assert.equal(f.status.queries, 1)
})

test('native preference proof rechecks its owner after the chooser wait and keeps cancellation query-free', { skip: process.platform !== 'darwin' }, async t => {
  const f = await fixture(t), pick = mainBinding('preferencesPick', f.context)
  f.context.showDesktopOpenDialog = async () => ({ canceled: true, filePaths: [] })
  assert.equal(await pick(f.owner, f.request), null)
  assert.equal(f.status.queries, 0)
  const started = Promise.withResolvers<void>()
  const result = Promise.withResolvers<{ canceled: boolean; filePaths: string[] }>()
  f.context.showDesktopOpenDialog = async () => { started.resolve(); return result.promise }
  const choosing = pick(f.owner, f.request)
  try {
    await Promise.race([started.promise, choosing.then(() => { throw Error('The native chooser did not remain pending') })])
    f.status.destroyed = true
    result.resolve({ canceled: false, filePaths: [f.samples.applicationPath] })
    await assert.rejects(choosing, /current|owner/iu)
    assert.equal(f.status.queries, 0)
  } finally { result.resolve({ canceled: true, filePaths: [] }); await choosing.catch(() => {}) }
})

test('actual Main pre-import application resolution admits only the pinned command and private application', { skip: process.platform !== 'darwin' }, async t => {
  const f = await fixture(t), read = mainBinding('preferenceApplication', f.context)
  assert.equal(await read(f.owner, f.samples.applicationPath, () => true, new AbortController().signal), f.application)
  assert.equal(f.status.queries, 1)
  await assert.rejects(read(f.owner, '/Applications/Other.app', () => true, new AbortController().signal), /denied/iu)
  f.status.candidate = { ...f.status.candidate, digest: '0'.repeat(64) }
  await assert.rejects(read(f.owner, f.samples.applicationPath, () => true, new AbortController().signal), /denied/iu)
  assert.equal(f.status.queries, 1)
})
