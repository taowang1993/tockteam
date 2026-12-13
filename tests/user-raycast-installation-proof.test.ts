import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runInNewContext, Script } from 'node:vm'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import ts from 'typescript'
import { build, stop } from 'esbuild'
import { UserRaycastCommandOwner as OwnerEngine } from '../src/user-raycast-command-owner.ts'
import { snapshotUserRaycastSymbolCatalogPage } from '../src/user-raycast-symbol-picker-contract.ts'
// @ts-expect-error First-party non-launching proof generator.
import { commandOwnerMain } from '../scripts/user-raycast-command-owner-proof.mjs'

test('both independent installation commands parse before a runtime starts', () => {
  const source = ts.createSourceFile('capture.mjs', readFileSync(new URL('../scripts/user-raycast-installation-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const initializers = new Map<string, string>()
  const find = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && ['prefix', 'source', 'target'].includes(node.name.getText(source))) {
      assert.equal(initializers.has(node.name.getText(source)), false)
      initializers.set(node.name.getText(source), node.initializer!.getText(source))
    }
    ts.forEachChild(node, find)
  }
  find(source); assert.equal(initializers.size, 3)
  const prefix = runInNewContext(`(${initializers.get('prefix')})`)
  for (const name of ['source', 'target']) {
    const command = runInNewContext(`(${initializers.get(name)})`, { prefix })
    assert.equal(typeof command, 'string')
    assert.doesNotThrow(() => new Script(command, { filename: `${name}.cjs` }), `${name} must parse without executing its code`)
  }
})

function measurementChecks(narrow: boolean): (measurement: unknown, options?: { narrow?: boolean }) => { check: string }[] {
  const source = ts.createSourceFile('capture.mjs', readFileSync(new URL('../scripts/user-raycast-installation-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  let validator = '', originalLoop = ''
  const find = (node: ts.Node): void => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'installationMeasurementFailures') validator = node.getText(source).replace(/^export\s+/u, '')
    if (ts.isForOfStatement(node)) {
      const code = node.getText(source)
      if (narrow ? code.includes("'Narrow preference control overflow'") : code.includes('control.font, control.inheritedFont')) originalLoop = code.replaceAll('preferenceMeasurement', 'measurement')
    }
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(validator || originalLoop)
  // Exercise the original assertion before the validator exists, so the RED reproduces behavior.
  return runInNewContext(validator ? `(${validator})` : `(measurement) => { const narrow = measurement; ${originalLoop}; return [] }`, { assert, theme: { label: 'Fixture' } })
}

test('narrow preference inputs may scroll their long values inside contained boxes', () => {
  const check = measurementChecks(true)
  const measurement = { viewport: [320, 949], bounds: { x: 16, right: 296, scroll: 278, client: 278 }, controls: [
    { tag: 'INPUT', type: 'text', name: 'Fixture File', bounds: { x: 33, right: 279, scroll: 277, client: 244 } },
    { tag: 'INPUT', type: 'password', name: 'Test Password', bounds: { x: 33, right: 279, scroll: 500, client: 244 } },
  ] }
  assert.deepEqual(Array.from(check(measurement, { narrow: true })), [])
})

test('narrow geometry still rejects escaping boxes, non-text overflow and container overflow', () => {
  const check = measurementChecks(true), bounds = { x: 16, right: 296, scroll: 278, client: 278 }
  for (const measurement of [
    { bounds, controls: [{ tag: 'INPUT', type: 'text', bounds: { x: 33, right: 340, scroll: 500, client: 300 } }] },
    { bounds, controls: [{ tag: 'P', bounds: { x: 33, right: 279, scroll: 500, client: 244 } }] },
    { bounds, controls: [{ tag: 'INPUT', type: 'checkbox', bounds: { x: 33, right: 49, scroll: 30, client: 14 } }] },
    { bounds: { ...bounds, right: 340 }, controls: [{ tag: 'INPUT', type: 'text', bounds: { x: 33, right: 279, scroll: 277, client: 244 } }] },
    { bounds: { ...bounds, scroll: 500 }, controls: [] },
  ]) {
    let rejected = false
    try { rejected = check({ ...measurement, viewport: [320, 949] }, { narrow: true }).length > 0 } catch { rejected = true }
    assert.equal(rejected, true, 'Internal input scrolling must not exempt actual layout overflow')
  }
  assert.throws(() => check({ viewport: [1512, 949], bounds, controls: [] }, { narrow: true }))
})

test('one visual failure does not hide other font, contrast and keyboard focus failures', () => {
  const check = measurementChecks(false)
  const failures = check({ controls: [{ tag: 'BUTTON', name: 'Reset Display Name to Default', font: 'Arial', inheritedFont: 'system-ui', disabled: false, contrast: 1, focused: true, focusVisible: false, outline: 0, focusContrast: 1 }] })
  assert.deepEqual(Array.from(failures, failure => failure.check).sort(), ['contrast', 'focus', 'font'])
})

test('installation screenshots restore the owned viewport and retain failed restoration evidence', async () => {
  const source = ts.createSourceFile('capture.mjs', readFileSync(new URL('../scripts/user-raycast-installation-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  let callback = ''
  const find = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'shot') callback = node.initializer!.getText(source)
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(callback)
  const captures: { state: { css: number[], dpr: number, text: string }, afterScreenshot: { css: number[] }, restoredViewport?: { css: number[], dpr: number } }[] = [], saved: string[] = []
  const context: Record<string, unknown> = {
    assert: { ...assert, deepEqual: (actual: unknown, expected: unknown) => assert.deepEqual(JSON.parse(JSON.stringify(actual)), JSON.parse(JSON.stringify(expected))) },
    URL, innerWidth: 1512, innerHeight: 949, devicePixelRatio: 2, window: {}, location: { pathname: '/owned/fixture.html' },
    document: { fonts: { ready: Promise.resolve() }, documentElement: { style: { colorScheme: 'dark' }, dataset: {} }, body: { dataset: { proofMode: 'isolated-installation-selection' }, innerText: 'Installed Extensions — No Native Effects' } },
    prepared: { mode: 'isolated-installation-selection' }, url: 'file:///owned/fixture.html', output: '/owned/unpublished',
    join: (...parts: string[]) => parts.join('/'), hash: () => 'fixture-screenshot', pngDimensions: () => [3024, 1898],
    save: (path: string) => saved.push(path), proof: { captures },
    page: {
      evaluate: async (evaluate: () => unknown) => evaluate(),
      // Reproduce the actual post-first-capture transition to the titled window's 917px content height.
      screenshot: async () => { context.innerHeight = 917; return Buffer.from('Synthetic Screenshot Bytes') },
    },
    cdp: { send: async (method: string, metrics: { width: number, height: number, deviceScaleFactor: number }) => {
      assert.equal(method, 'Emulation.setDeviceMetricsOverride')
      context.innerWidth = metrics.width; context.innerHeight = metrics.height; context.devicePixelRatio = metrics.deviceScaleFactor
    } },
  }
  const shot = runInNewContext(`(${callback})`, context) as (file: string, theme: object) => Promise<void>
  for (const file of ['first.png', 'second.png']) {
    await shot(file, { mode: 'dark', skinId: null })
    assert.equal(context.innerHeight, 949, 'A capture must restore owned emulation before later controls are measured')
    assert.equal(context.innerWidth, 1512); assert.equal(context.devicePixelRatio, 2)
  }
  assert.equal(saved.length, 2); assert.equal(captures.length, 2)
  for (const capture of captures) {
    assert.deepEqual(Array.from(capture.state.css), [1512, 949]); assert.equal(capture.state.dpr, 2)
    assert.deepEqual(Array.from(capture.afterScreenshot.css), [1512, 917])
    assert.ok(capture.restoredViewport)
    assert.deepEqual(Array.from(capture.restoredViewport.css), [1512, 949]); assert.equal(capture.restoredViewport.dpr, 2)
  }
  const body = (context.document as { body: { innerText: string } }).body, cleanText = body.innerText
  body.innerText += " Error invoking remote method 'user-raycast:event': Error: Extension event is stale or busy"
  await assert.rejects(shot('unexpected-feedback.png', { mode: 'dark', skinId: null }), /Unexpected event failure feedback/)
  assert.equal(saved.length, 3); assert.equal(captures.length, 3)
  assert.match(captures[2]!.state.text, /Extension event is stale or busy/)
  body.innerText = cleanText
  context.cdp = { send: async () => { throw Error('Controlled viewport restore failure') } }
  await assert.rejects(shot('restore-error.png', { mode: 'dark', skinId: null }), /Controlled viewport restore failure/)
  assert.equal(saved.length, 4); assert.equal(captures.length, 4)
  assert.deepEqual(Array.from(captures[3]!.afterScreenshot.css), [1512, 917])
  assert.equal(captures[3]!.restoredViewport, undefined)
  context.innerHeight = 949; context.cdp = { send: async () => {} }
  await assert.rejects(shot('restore-mismatch.png', { mode: 'dark', skinId: null }))
  assert.equal(saved.length, 5); assert.equal(captures.length, 5)
  assert.deepEqual(Array.from(captures[4]!.restoredViewport!.css), [1512, 917])
})

test('the fixture can hold and refuse owner cleanup before any command runtime exists', async () => {
  const source = ts.createSourceFile('fixture.ts', commandOwnerMain('/private/owned-proof', { installationSelection: true }), ts.ScriptTarget.ES2024, true)
  let ownerClass = '', releaseWaits = ''
  const find = (node: ts.Node): void => {
    if (ts.isClassDeclaration(node) && node.name?.text === 'UserRaycastCommandOwner') ownerClass = node.getText(source)
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'releaseProofWaits') releaseWaits = node.initializer!.getText(source)
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(releaseWaits)
  const proof = { holdClose: true, rejectClose: true, closePending: false }
  const context: Record<string, unknown> = { OwnerEngine, proof, closeGate: undefined, consentGate: undefined, pickerGate: undefined, write: () => {} }
  const Subject = ownerClass ? runInNewContext(`(${ownerClass})`, context) as typeof OwnerEngine : OwnerEngine
  const owner = new Subject({ get install(): never { throw Error('Inert cleanup must not read an installation') }, createManager: () => { throw Error('Inert cleanup must not create a runtime') }, isOwnerCurrent: () => true, onMessage: () => {} })
  const closing = owner.close(); void closing.catch(() => {})
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(owner.liveCommandCount, 0)
    assert.equal(proof.closePending, true, 'The Owner boundary must hold cleanup even without a Manager')
    ;(context.closeGate as { resolve: () => void }).resolve()
    await assert.rejects(closing, /Controlled stop refusal/)
    assert.equal(proof.closePending, false)
    proof.holdClose = true; proof.rejectClose = true
    const release = runInNewContext(`(${releaseWaits})`, context) as () => void
    release()
    assert.equal(proof.holdClose, false); assert.equal(proof.rejectClose, false)
    await owner.close()
  } finally {
    proof.holdClose = false; proof.rejectClose = false
    ;(context.closeGate as { resolve: () => void } | undefined)?.resolve()
    await closing.catch(() => {}); await owner.close()
  }
})

test('the isolated installation UI receives an empty owner-bound symbol page without native lookup', async () => {
  const source = ts.createSourceFile('fixture.ts', commandOwnerMain('/private/owned-proof', { installationSelection: true }), ts.ScriptTarget.ES2024, true)
  let provider = ''
  const find = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'registerUserRaycastIpcHandlers') {
      for (const property of (node.arguments[0] as ts.ObjectLiteralExpression).properties) if (ts.isPropertyAssignment(property) && property.name.getText(source) === 'symbolCatalog') provider = property.initializer.getText(source)
    }
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(provider, 'The current renderer metadata request needs its fixture provider')
  const read = runInNewContext(`(${provider})`, { assert }) as (owner: object, request: object, current: () => boolean) => Promise<unknown>
  for (const category of ['suggested', 'all']) {
    const request = { query: '', category, offset: 0 }
    const page = snapshotUserRaycastSymbolCatalogPage(JSON.parse(JSON.stringify(await read({}, request, () => true))))
    assert.ok(page); assert.deepEqual(page.request, request); assert.equal(page.source, 'suggested')
    assert.equal(page.symbols.length, 0); assert.equal(page.total, 0); assert.equal(page.hasMore, false)
  }
  await assert.rejects(read({}, { query: '', category: 'suggested', offset: 0 }, () => false))
})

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
    const compiled = await build({ stdin: { contents: main, resolveDir: fileURLToPath(new URL('..', import.meta.url)), loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true, logLevel: 'silent' })
    assert.ok(compiled.metafile!.inputs['src/user-raycast-preference-contract.ts'])
    assert.ok(compiled.metafile!.inputs['src/user-raycast-preference-store.ts'])
    assert.ok(compiled.outputFiles![0]!.contents.length > 0)
  } finally { stop() }
})
