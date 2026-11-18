import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { test, type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import * as proofModes from '../src/launcher-proof-mode.ts'
import { readUserRaycastClipboard } from '../src/user-raycast-clipboard.ts'
import { requestUserRaycastClipboardWrite, snapshotUserRaycastClipboardWrite, type UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import type { UserRaycastManager } from '../src/user-raycast-manager.ts'
// @ts-expect-error First-party JavaScript fixture preparer.
import { prepareOwnedClipboardProof } from '../scripts/raycast-owned-clipboard-proof-scene.mjs'

type Factory = NonNullable<ConstructorParameters<typeof UserRaycastManager>[0]['clipboardForSession']>
type Providers = NonNullable<ReturnType<Factory>>
type Value = { text: string; html?: string; file?: string } | undefined
const main = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)

function mainFactoryExpression() {
  let expression: ts.Expression | undefined
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(main) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) {
        if (ts.isPropertyAssignment(property) && property.name.getText(main) === 'clipboardForSession') {
          assert.equal(expression, undefined); expression = property.initializer
        }
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(main)
  assert.ok(expression, 'Main must bind the dedicated session clipboard providers')
  return ts.transpileModule('exports.factory = (' + expression.getText(main) + ')', {
    compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS },
  }).outputText
}

function fixture(t: TestContext) {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const userData = join(root, 'user-data'), source = join(root, 'fixture'), snapshot = join(root, 'source')
  mkdirSync(userData, { mode: 0o700 }); mkdirSync(source, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}', { mode: 0o600 })
  const prepared = prepareOwnedClipboardProof(source, userData), install = prepared.install
  const candidate: Parameters<Factory>[2] = install.snapshotTo(snapshot, 'show'), assets = join(snapshot, 'assets')
  const owner = { webContentsId: 71 }, frame = {}, catalog = { idOf: () => 'legacy' }
  const state = { closed: false, contentsClosed: false, current: true, frame, url: 'file:///owned/launcher.html', role: 'launcher',
    value: undefined as Value, formats: [] as string[], concealedMarker: false, imageWidth: 1, imageHeight: 1 }
  const contents = { id: 71, get mainFrame() { return state.frame }, isDestroyed: () => state.contentsClosed, getURL: () => state.url }
  const window = { webContents: contents, isDestroyed: () => state.closed }
  const calls: string[] = [], wires: UserRaycastClipboardWrite[] = []
  const context = {
    launcherProofMode: { ownedClipboard: { extensionId: candidate.extensionId, command: candidate.command, digest: candidate.digest } } as { ownedClipboard?: unknown },
    trustedRaycastDenyEffectsProofEnabled: true, command: { mode: 'view', launchType: 'userInitiated' },
    quitting: false, userRaycastSourceBusy: false, userRaycastSelection: { busy: false },
    credentialCatalog: catalog, userRaycastCatalog: catalog, install, join,
    BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => state.role },
    isOwnedClipboardProofRequest: (proofModes as unknown as Record<string, unknown>).isOwnedClipboardProofRequest,
    readUserRaycastClipboard, requestUserRaycastClipboardWrite, snapshotUserRaycastClipboardWrite,
    trustedCandidateRoot: '/owned/trusted', userRaycastClipboardPreparer: {},
    clipboard: {
      writeText: (text: string) => { calls.push('copy'); state.value = { text }; state.formats = ['text/plain']; state.concealedMarker = false },
      availableFormats: () => { calls.push('formats'); return state.formats },
      has: (format: string) => { calls.push(`has:${format}`); return format === 'org.nspasteboard.ConcealedType' && state.concealedMarker },
      readText: () => { calls.push('text'); return state.value?.text ?? '' },
      readHTML: () => { calls.push('html'); return state.value?.html ?? '' },
      read: () => { calls.push('file'); return state.value?.file ? pathToFileURL(state.value.file).href : '' },
      readImage: () => { calls.push('image'); return { getSize: () => ({ width: state.imageWidth, height: state.imageHeight }) } },
    },
    writeUserRaycastMacClipboard: async (path: string, wire: string, current: () => boolean) => {
      assert.equal(path, '/owned/trusted/user-raycast/clipboard-native.node'); assert.equal(current(), true)
      const request = JSON.parse(wire) as UserRaycastClipboardWrite; calls.push('write'); wires.push(request)
      state.value = request.kind === 'clear' ? undefined : { text: request.content.text ?? request.content.file ?? '',
        ...(request.content.html === undefined ? {} : { html: request.content.html }),
        ...(request.content.file === undefined ? {} : { file: request.content.file }) }
      state.formats = request.kind === 'clear' ? [] : ['text/plain',
        ...(request.kind === 'copy' && request.content.html !== undefined ? ['text/html'] : []),
        ...(request.kind === 'copy' && request.concealed ? ['org.nspasteboard.ConcealedType'] : [])]
      state.concealedMarker = request.kind === 'copy' && request.concealed
      return true
    },
  }
  const factory = (): Factory | undefined => {
    const exports: { factory?: Factory } = {}
    runInNewContext(mainFactoryExpression(), { ...context, exports })
    return exports.factory
  }
  const bind = (actualCandidate = candidate, mode: Parameters<Factory>[1] = 'view'): Providers => {
    const provider = factory()?.(owner, mode, actualCandidate, assets)
    assert.ok(provider?.read && provider.copyText && provider.write)
    return provider
  }
  const current = () => state.current
  const read = (p: Providers, kind: 'text' | 'content' = 'text') => p.read!(owner, { kind }, current, new AbortController().signal)
  return { state, owner, candidate, assets, calls, wires, context, catalog, factory, bind, current, read }
}

test('Main uses production clipboard adapters for only the eight fixed owned cases', async t => {
  const f = fixture(t), p = f.bind()
  for (const text of ['Owned Current Action Clipboard Text', 'Owned Legacy Action Clipboard Text']) {
    await p.copyText!(f.owner, text, f.current); assert.equal(await f.read(p), text)
  }
  const writes: UserRaycastClipboardWrite[] = [
    { kind: 'copy', content: { text: '42' }, concealed: false },
    { kind: 'copy', content: { text: 'Owned Rich Clipboard Text', html: '<p>Owned <strong>Rich Clipboard Text</strong></p>' }, concealed: true },
    ...['clipboard-document.txt', 'clipboard-image.png'].map(name => ({ kind: 'copy' as const, content: { file: join(f.assets, name) }, concealed: false })),
    { kind: 'clear' },
  ]
  for (const request of writes) {
    await p.write!(f.owner, request, f.current)
    const actual = await f.read(p, request.kind === 'copy' && (request.content.html || request.content.file) ? 'content' : 'text')
    if (request.kind === 'clear') assert.equal(actual, null)
    else if (request.content.file) assert.deepEqual(actual, { text: request.content.file, file: request.content.file })
    else if (request.content.html) assert.deepEqual(actual, request.content)
    else assert.equal(actual, '42')
  }
  await p.copyText!(f.owner, 'TockLauncher Clipboard Check Complete', f.current)
  assert.equal(await f.read(p), 'TockLauncher Clipboard Check Complete')
  assert.equal(f.calls.filter(kind => kind === 'copy').length, 3)
  assert.equal(f.calls.filter(kind => kind === 'write').length, 5)
  assert.ok(f.calls.includes('image')); assert.deepEqual(f.wires, writes)
})

test('proof providers refuse startup reads and unrelated writes without accessing the clipboard', async t => {
  const f = fixture(t), p = f.bind()
  await assert.rejects(async () => f.read(p), /unavailable/u)
  await assert.rejects(async () => p.copyText!(f.owner, 'Unrelated', f.current), /unavailable/u)
  await assert.rejects(async () => p.write!(f.owner, { kind: 'copy', content: { text: 'Unrelated' }, concealed: false }, f.current), /unavailable/u)
  assert.deepEqual(f.calls, [])
  f.context.launcherProofMode = {}; assert.equal(f.factory(), undefined)
})

test('Main retains original owner, frame, installation and action checks for clipboard proofs', async t => {
  const f = fixture(t), p = f.bind()
  for (const patch of [{ closed: true }, { contentsClosed: true }, { current: false }, { frame: {} }, { url: 'file:///foreign.html' }, { role: 'workbench' }]) {
    const before = { ...f.state }; Object.assign(f.state, patch)
    await assert.rejects(async () => p.copyText!(f.owner, 'Owned Current Action Clipboard Text', f.current), /unavailable/u)
    Object.assign(f.state, before)
  }
  await assert.rejects(async () => p.copyText!({ webContentsId: 72 }, 'Owned Current Action Clipboard Text', f.current), /unavailable/u)
  for (const patch of [{ extensionId: 'foreign' }, { command: 'foreign' }, { digest: 'f'.repeat(64) }]) {
    await assert.rejects(async () => f.bind({ ...f.candidate, ...patch }).copyText!(f.owner, 'Owned Current Action Clipboard Text', f.current), /unavailable/u)
  }
  for (const mode of ['no-view', 'menu-bar'] as const) await assert.rejects(async () => f.bind(undefined, mode).write!(f.owner, { kind: 'clear' }, f.current), /unavailable/u)
  f.catalog.idOf = () => 'foreign'
  await assert.rejects(async () => p.write!(f.owner, { kind: 'clear' }, f.current), /unavailable/u)
  assert.deepEqual(f.calls, [])
})

test('reads return only the expected owned value and verify rich privacy and image dimensions', async t => {
  const f = fixture(t), p = f.bind()
  await p.copyText!(f.owner, 'Owned Current Action Clipboard Text', f.current)
  f.state.value = { text: 'Unexpected external contents' }
  await assert.rejects(async () => f.read(p), /expected fixture/u)
  await p.write!(f.owner, { kind: 'copy', content: { text: 'Owned Rich Clipboard Text', html: '<p>Owned <strong>Rich Clipboard Text</strong></p>' }, concealed: true }, f.current)
  f.state.formats = ['text/plain', 'text/html']
  f.state.concealedMarker = false
  await assert.rejects(async () => f.read(p, 'content'), /expected fixture/u)
  await p.write!(f.owner, { kind: 'copy', content: { file: join(f.assets, 'clipboard-image.png') }, concealed: false }, f.current)
  f.state.imageWidth = 2
  await assert.rejects(async () => f.read(p, 'content'), /expected fixture/u)
  await p.write!(f.owner, { kind: 'clear' }, f.current)
  f.state.formats = ['unknown/type']
  await assert.rejects(async () => f.read(p), /expected fixture/u)
})

test('rich clipboard proof reads the concealed marker separately from standard available formats', async t => {
  const f = fixture(t), p = f.bind()
  const expected = { text: 'Owned Rich Clipboard Text', html: '<p>Owned <strong>Rich Clipboard Text</strong></p>' }
  await p.write!(f.owner, { kind: 'copy', content: expected, concealed: true }, f.current)
  f.state.formats = ['text/plain', 'text/html']
  assert.deepEqual(f.state.formats, ['text/plain', 'text/html'])
  assert.equal(f.state.concealedMarker, true)
  assert.deepEqual(await f.read(p, 'content'), expected)
  assert.ok(f.calls.includes('has:org.nspasteboard.ConcealedType'), 'Main must query the native marker independently')
})

test('quitting, source changes, background commands and aborted reads retain no clipboard authority', async t => {
  const f = fixture(t)
  for (const key of ['quitting', 'userRaycastSourceBusy'] as const) {
    f.context[key] = true
    await assert.rejects(async () => f.bind().write!(f.owner, { kind: 'clear' }, f.current), /unavailable/u)
    f.context[key] = false
  }
  f.context.userRaycastSelection.busy = true
  await assert.rejects(async () => f.bind().write!(f.owner, { kind: 'clear' }, f.current), /unavailable/u)
  f.context.userRaycastSelection.busy = false; f.context.command.launchType = 'background'
  await assert.rejects(async () => f.bind().write!(f.owner, { kind: 'clear' }, f.current), /unavailable/u)
  f.context.command.launchType = 'userInitiated'
  assert.deepEqual(f.calls, [])
  const p = f.bind()
  await p.copyText!(f.owner, 'Owned Current Action Clipboard Text', f.current)
  const before = f.calls.length, controller = new AbortController(); controller.abort()
  await assert.rejects(async () => p.read!(f.owner, { kind: 'text' }, f.current, controller.signal), /unavailable/u)
  assert.equal(f.calls.length, before)
})

test('an asynchronous native write cannot publish success or enable reads after its owner is retired', async t => {
  const f = fixture(t)
  let finish: (() => void) | undefined
  f.context.writeUserRaycastMacClipboard = async (_path, _wire, current) => {
    assert.equal(current(), true)
    await new Promise<void>(resolve => { finish = resolve })
    return true
  }
  const p = f.bind(), pending = p.write!(f.owner, { kind: 'clear' }, f.current)
  assert.ok(finish); f.state.current = false; finish()
  await assert.rejects(async () => pending, /no longer current/u)
  await assert.rejects(async () => f.read(p), /unavailable/u)
  assert.deepEqual(f.calls, [])
})
