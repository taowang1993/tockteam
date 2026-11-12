import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import ts from 'typescript'
import { build, stop } from 'esbuild'
// @ts-expect-error First-party non-launching proof generator.
import { commandOwnerMain } from '../scripts/user-raycast-command-owner-proof.mjs'

test('the generated installation Main resolves its fixture providers before an app can start', () => {
  const virtual = fileURLToPath(new URL('../scripts/installation-proof.virtual.ts', import.meta.url))
  const config = ts.readConfigFile(fileURLToPath(new URL('../tsconfig.json', import.meta.url)), ts.sys.readFile)
  assert.equal(config.error, undefined)
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, fileURLToPath(new URL('..', import.meta.url)))
  const options = { ...parsed.options, noEmit: true, incremental: false }
  const main = commandOwnerMain('/private/owned-proof', { installationSelection: true, scene: '/private/owned-proof/scene', files: [], nodePath: '/private/owned-proof/node', deadline: Date.now() + 60000 })
  const host = ts.createCompilerHost(options), original = host.getSourceFile.bind(host)
  host.getSourceFile = (path, version, onError, createNew) => path === virtual
    ? ts.createSourceFile(path, main, ts.ScriptTarget.ES2024, true)
    : original(path, version, onError, createNew)
  const program = ts.createProgram([virtual], options, host)
  const unresolved = ts.getPreEmitDiagnostics(program)
    .filter(diagnostic => diagnostic.file?.fileName === virtual && diagnostic.code === 2304)
    .map(diagnostic => ts.flattenDiagnosticMessageText(diagnostic.messageText, ' '))
  assert.deepEqual(unresolved, [], 'An extracted Main callback must have its fixture provider before app launch')
})

test('an installation snapshot waits for current Host state and contains only cloneable data', async () => {
  const source = ts.createSourceFile('fixture.ts', commandOwnerMain('/private/owned-proof', { installationSelection: true }), ts.ScriptTarget.ES2024, true)
  let callback = ''
  const find = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'ipcMain.handle'
      && node.arguments[0]?.getText(source) === "'argument-proof'") callback = node.arguments[1]!.getText(source)
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(callback)
  const state = Object.freeze({ selectedId: 'legacy', installed: true }), ready = Promise.withResolvers<typeof state>()
  const files = new Map([['/private/fixture/source', Buffer.from('First Only')], ['/private/fixture/target', Buffer.from('Second Only')]])
  const context = {
    guard: { assert: () => {} }, prepared: { installationSelection: true }, createHash,
    proof: { groups: [], completed: [], errors: [], nativeCalls: 0, paletteShows: 0, applicationReads: 0, pickerPending: false, chooserOptions: [], maxCommands: 0, messages: [], targetId: 'target', consentPending: false, consents: [], closePending: false },
    userRaycast: { liveCommandCount: 0 }, userRaycastState: () => ready.promise,
    userRaycastInstall: { launchInfo: () => ({ command: 'show' }), statePath: () => '/private/fixture/source' },
    selected: { extensionId: 'first' }, targetPrivatePath: '/private/fixture/target',
    readFileSync: (path: string) => { const bytes = files.get(path); assert.ok(bytes); return bytes },
  }
  const read = runInNewContext(ts.transpileModule(`(${callback})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context) as (event: object, operation: string) => Promise<Record<string, unknown>>
  let settled = false, snapshot: Record<string, unknown> | undefined
  const reading = read({}, 'snapshot').then(value => { settled = true; return value })
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(settled, false, 'The IPC snapshot must wait for the Host state, not return a nested Promise')
  } finally { ready.resolve(state); snapshot = await reading }
  assert.ok(snapshot)
  assert.equal(snapshot.state, state)
  assert.doesNotThrow(() => structuredClone(snapshot))
})

test('selected Main consent uses held fixture replies and rechecks cancellation and owner loss', async () => {
  const source = ts.createSourceFile('fixture.ts', commandOwnerMain('/private/owned-proof', { installationSelection: true }), ts.ScriptTarget.ES2024, true)
  const declarations = new Map<string, string>(); let constructor = ''
  const find = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ['dialog', 'showDesktopMessageBox'].includes(node.name.getText(source))) declarations.set(node.name.getText(source), node.initializer!.getText(source))
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastCommandOwner') constructor = node.getText(source)
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(constructor); assert.equal(declarations.size, 2)
  type Consent = { approveLaunch: (owner: { webContentsId: number }, approval: unknown, current: () => boolean, signal: AbortSignal) => Promise<boolean> }
  let configuration: Consent | undefined, ownerCurrent = true
  const window = { isDestroyed: () => !ownerCurrent, webContents: { id: 31, isDestroyed: () => !ownerCurrent } }
  const proof = { consentPending: false, consents: [] as { message: string, detail: string, buttons: string[], defaultId: number, cancelId: number }[] }
  const context: Record<string, unknown> = {
    assert, window, proof, prepared: { installationSelection: true }, write: () => {}, consentGate: undefined,
    quitting: false, trustedRaycastDenyEffectsProofEnabled: false, userRaycastSourceBusy: false, userRaycastSelection: { busy: false },
    BrowserWindow: { getAllWindows: () => [window] }, UserRaycastCommandOwner: class { constructor(options: Consent) { configuration = options } },
  }
  const evaluate = (code: string): unknown => runInNewContext(ts.transpileModule(`(${code})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  for (const [name, value] of declarations) context[name] = evaluate(value)
  evaluate(constructor); assert.ok(configuration)
  const configured = configuration as Consent, owner = { webContentsId: 31 }
  const approval = {
    source: { extensionId: 'first', ownerOrAuthorName: 'First Author', command: 'show', digest: 'a'.repeat(64) },
    target: { extensionId: 'second', ownerOrAuthorName: 'Second Author', command: 'show', digest: 'b'.repeat(64), mode: 'view', launchType: 'userInitiated' },
    context: { private: 'Never Show This Context' },
  }
  for (const outcome of ['cancel', 'allow', 'abort', 'owner-lost'] as const) {
    const controller = new AbortController(); let settled = false
    const decision = configured.approveLaunch(owner, approval, () => true, controller.signal).then(value => { settled = true; return value })
    try {
      await Promise.resolve(); assert.equal(proof.consentPending, true); assert.equal(settled, false)
      const options = proof.consents.at(-1)!; assert.deepEqual(Array.from(options.buttons), ['Allow Once', 'Cancel'])
      assert.equal(options.defaultId, 1); assert.equal(options.cancelId, 1)
      assert.ok(options.detail.includes(approval.source.digest) && options.detail.includes(approval.target.digest))
      assert.doesNotMatch(JSON.stringify(options), /Never Show This Context/)
      if (outcome === 'abort') controller.abort()
      else {
        if (outcome === 'owner-lost') ownerCurrent = false
        ;(context.consentGate as { resolve: (value: { response: number }) => void }).resolve({ response: outcome === 'cancel' ? 1 : 0 })
      }
      assert.equal(await decision, outcome === 'allow'); assert.equal(proof.consentPending, false); assert.equal(context.consentGate, undefined)
    } finally {
      ;(context.consentGate as { resolve: (value: { response: number }) => void } | undefined)?.resolve({ response: 1 })
      await decision; ownerCurrent = true
    }
  }
  assert.equal(proof.consents.length, 4)
})

test('the independent-installation proof uses actual production catalog, selection and preference IPC bindings', () => {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true), required: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && ['UserRaycastInstallCatalog', 'UserRaycastInstallSelection'].includes(node.expression.getText(source))) required.push(node.getText(source))
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') for (const property of (node.arguments[0] as ts.ObjectLiteralExpression).properties) if (ts.isPropertyAssignment(property) && ['select', 'preferencesGet', 'preferencesUpdate', 'preferencesPick'].includes(property.name.getText(source))) required.push(property.initializer.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source); assert.equal(required.length, 6)
  const main = commandOwnerMain('/private/owned-proof', { installationSelection: true, scene: '/private/owned-proof/scene', files: [], nodePath: '/private/owned-proof/node', deadline: Date.now() + 60000 })
  for (const binding of required) assert.ok(main.includes(binding), 'The proof substitutes an implementation for a selected production installation binding')
  assert.ok(main.includes('user-raycast-install')); assert.ok(main.includes('consentPending')); assert.ok(main.includes('proof.holdClose'))
  assert.ok(main.includes('--use-mock-keychain')); assert.ok(!main.includes('execFile(') && !main.includes('spawn('))
})

test('the selected production preference proof compiles privately without starting Electron', async () => {
  try {
    const main = commandOwnerMain('/private/owned-proof', { installationSelection: true, scene: '/private/owned-proof/scene', files: [], nodePath: '/private/owned-proof/node', deadline: Date.now() + 60000 })
    const compiled = await build({ stdin: { contents: main, resolveDir: new URL('..', import.meta.url).pathname, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true, logLevel: 'silent' })
    assert.ok(compiled.metafile!.inputs['src/user-raycast-preference-contract.ts'])
    assert.ok(compiled.metafile!.inputs['src/user-raycast-preference-store.ts'])
    assert.ok(compiled.outputFiles![0]!.contents.length > 0)
  } finally { stop() }
})
