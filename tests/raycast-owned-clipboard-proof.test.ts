import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import { test, type TestContext } from 'node:test'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import type { UserRaycastInstall } from '../src/user-raycast-install.ts'
import {
  LAUNCHER_OWNED_CLIPBOARD_PROOF_FIXTURE,
  OWNED_CLIPBOARD_DOCUMENT_BASENAME,
  OWNED_CLIPBOARD_DOCUMENT_SHA256,
  OWNED_CLIPBOARD_DOCUMENT_TEXT,
  OWNED_CLIPBOARD_FINAL_TEXT,
  OWNED_CLIPBOARD_IMAGE_BASENAME,
  OWNED_CLIPBOARD_IMAGE_DIMENSIONS,
  OWNED_CLIPBOARD_IMAGE_PNG,
  OWNED_CLIPBOARD_IMAGE_SHA256,
  OWNED_CLIPBOARD_PROOF_CASES,
  OWNED_CLIPBOARD_PROOF_STARTUP_ARGUMENT,
  ownedClipboardProofCommandSource,
  ownedClipboardProofFixtureDigest,
  ownedClipboardProofFixtureFiles,
  prepareOwnedClipboardProof,
} from
// @ts-expect-error First-party JavaScript fixture preparer has no declaration file by task scope.
'../scripts/raycast-owned-clipboard-proof-scene.mjs'

type ProofCase = Readonly<{
  id: string
  rowTitle: string
  actionTitle: string
  readyStatus: string
  successStatus: string
  kind: string
}>
type PreparedProof = Readonly<{
  fixture: string
  userData: string
  install: UserRaycastInstall
  installedDocumentPath: string
  installedImagePath: string
  identity: Readonly<{ extensionId: string; command: string; title: string; digest: string; mode: 'view' }>
  startupArgs: readonly string[]
}>
type PrepareProof = (fixture: string, userData: string) => PreparedProof
type FixtureRoots = Readonly<{ fixture: string; userData: string }>
type Statuses = Readonly<Record<string, string>>
type ActionCallback = () => Promise<void>
type CopyCallback = (original: unknown) => Promise<void>
type FakeProps = Readonly<Record<string, unknown> & {
  id?: string
  title?: string
  subtitle?: string
  actions?: FakeNode
  content?: unknown
  concealed?: boolean
  transient?: boolean
  onAction?: ActionCallback
  onCopy?: CopyCallback
}>
type FakeComponent = (() => void) & { fixtureName: string; Item?: FakeComponent; CopyToClipboard?: FakeComponent }
type FakeNode = Readonly<{ type: FakeComponent; props: FakeProps; children: readonly FakeNode[] }>
type ClipboardValue = Readonly<{ text: string; html?: string; file?: string }>
type ClipboardTrace = Readonly<{ kind: 'copy'; value: unknown; options?: unknown }>
  | Readonly<{ kind: 'clear' | 'read' | 'readText' }>
type FakeReact = Readonly<{
  beginRender(): void
  createElement(type: FakeComponent, props: FakeProps | null, ...children: unknown[]): FakeNode
  useState<T>(initial: T): readonly [T, (update: T | ((current: T) => T)) => void]
}>
type ClipboardPort = Readonly<{
  copy(value: unknown, options?: unknown): Promise<void>
  clear(): Promise<void>
  read(): Promise<ClipboardValue | undefined>
  readText(): Promise<string | undefined>
}>
type ClipboardHarness = Readonly<{
  rows(): readonly FakeNode[]
  row(id: string): FakeNode | undefined
  action(id: string): FakeNode | undefined
  status(): string | undefined
  clipboard: ClipboardPort
  trace: ClipboardTrace[]
}>

const EXPECTED_CLIPBOARD_FIXTURE_DIGEST = '607018cca62a997cee05eb8c79dfa3716ed1cc6b956574882b34a696b3f4d8d0'
const prepareProof = prepareOwnedClipboardProof as unknown as PrepareProof
const proofCases = OWNED_CLIPBOARD_PROOF_CASES as readonly ProofCase[]
const documentBasename = OWNED_CLIPBOARD_DOCUMENT_BASENAME as string
const documentText = OWNED_CLIPBOARD_DOCUMENT_TEXT as string
const documentSha256 = OWNED_CLIPBOARD_DOCUMENT_SHA256 as string
const imageBasename = OWNED_CLIPBOARD_IMAGE_BASENAME as string
const imagePng = OWNED_CLIPBOARD_IMAGE_PNG as Buffer
const imageSha256 = OWNED_CLIPBOARD_IMAGE_SHA256 as string
const imageDimensions = OWNED_CLIPBOARD_IMAGE_DIMENSIONS as readonly number[]
const finalText = OWNED_CLIPBOARD_FINAL_TEXT as string
const startupArgument = OWNED_CLIPBOARD_PROOF_STARTUP_ARGUMENT as string
const commandSource = ownedClipboardProofCommandSource as () => string
const fixtureDigest = ownedClipboardProofFixtureDigest as () => string
const fixtureFiles = ownedClipboardProofFixtureFiles as () => Map<string, Buffer>

function makeTestRoot(t: TestContext): string {
  const root = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-owned-clipboard-proof-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

function createFixtureRoots(root: string, name: string, skins = '{"activeId":null,"fallbackTheme":"dark"}'): FixtureRoots {
  const directory = join(root, name)
  const fixture = join(directory, 'fixture')
  const userData = join(directory, 'userData')
  mkdirSync(directory, { mode: 0o700 })
  mkdirSync(fixture, { mode: 0o700 })
  mkdirSync(userData, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), skins, { flag: 'wx', mode: 0o600 })
  return { fixture, userData }
}

test('prepares the fixed clipboard view command, owned assets, and typed install', t => {
  const root = makeTestRoot(t)
  const roots = createFixtureRoots(root, 'prepare-valid')
  const prepared = prepareProof(roots.fixture, roots.userData)
  const secondRoots = createFixtureRoots(root, 'prepare-valid-second-root')
  const secondPrepared = prepareProof(secondRoots.fixture, secondRoots.userData)
  const manifest = JSON.parse(readFileSync(join(roots.fixture, 'package.json'), 'utf8')) as {
    name: string
    title: string
    commands: readonly Readonly<{ name: string; title: string; mode: string }>[]
  }
  const documentBytes = readFileSync(join(roots.fixture, 'assets', documentBasename))
  const installedDocumentBytes = readFileSync(prepared.installedDocumentPath)
  const imageBytes = readFileSync(join(roots.fixture, 'assets', imageBasename))
  const installedImageBytes = readFileSync(prepared.installedImagePath)
  const files = fixtureFiles()
  const computedFixtureDigest = digestFiles(files)

  t.diagnostic(`Fixed owned clipboard fixture digest: ${computedFixtureDigest}`)
  assert.equal(computedFixtureDigest, EXPECTED_CLIPBOARD_FIXTURE_DIGEST)
  assert.equal(fixtureDigest(), computedFixtureDigest)
  assert.equal(LAUNCHER_OWNED_CLIPBOARD_PROOF_FIXTURE.digest, computedFixtureDigest)
  assert.deepEqual(LAUNCHER_OWNED_CLIPBOARD_PROOF_FIXTURE, {
    extensionId: 'owned-clipboard-proof', command: 'show', mode: 'view', digest: fixtureDigest(),
  })
  assert.equal(secondPrepared.identity.digest, prepared.identity.digest, 'Per-run fixture roots must not change the fixed source digest')
  assert.equal(manifest.name, 'owned-clipboard-proof')
  assert.equal(manifest.title, 'Owned Clipboard Proof')
  assert.deepEqual(manifest.commands.map(item => [item.name, item.title, item.mode]), [['show', 'Show Clipboard Proof', 'view']])
  assert.equal(readFileSync(join(roots.fixture, 'show.js'), 'utf8'), commandSource())
  assert.equal(documentBytes.toString('utf8'), documentText)
  assert.equal(createHash('sha256').update(documentBytes).digest('hex'), documentSha256)
  assert.deepEqual(installedDocumentBytes, documentBytes)
  assert.deepEqual(imageBytes, imagePng)
  assert.deepEqual(installedImageBytes, imageBytes)
  assert.equal(createHash('sha256').update(imageBytes).digest('hex'), imageSha256)
  assert.deepEqual([imageBytes.readUInt32BE(16), imageBytes.readUInt32BE(20)], imageDimensions)
  assert.equal(documentBasename, 'clipboard-document.txt')
  assert.equal(imageBasename, 'clipboard-image.png')
  assert.equal(prepared.installedDocumentPath, join(roots.userData, 'launcher', 'user-raycast-install', 'current', 'assets', documentBasename))
  assert.equal(prepared.installedImagePath, join(roots.userData, 'launcher', 'user-raycast-install', 'current', 'assets', imageBasename))
  assert.deepEqual(prepared.identity, {
    extensionId: 'owned-clipboard-proof', command: 'show', title: 'Show Clipboard Proof', digest: fixtureDigest(), mode: 'view',
  })
  assert.deepEqual(prepared.startupArgs, [startupArgument])
  assert.equal(finalText, 'TockLauncher Clipboard Check Complete')
  assert.deepEqual(prepared.install.inventory()?.commands.map(item => [item.command, item.mode, item.launch?.title]), [
    ['show', 'view', 'Show Clipboard Proof'],
  ])
  assert.equal(prepared.install.status().enabled, true)
  assert.equal(prepared.install.launchInfo('show')?.digest, fixtureDigest())
  assert.deepEqual(readdirSync(roots.fixture).sort(), ['assets', 'package.json', 'show.js'])
  assert.deepEqual(readdirSync(join(roots.fixture, 'assets')).sort(), [documentBasename, imageBasename])
  assert.deepEqual(readdirSync(roots.userData).sort(), ['launcher', 'skins.json'])
  assert.equal(readFileSync(join(roots.userData, 'skins.json'), 'utf8'), '{"activeId":null,"fallbackTheme":"dark"}')
})

test('rejects noncanonical, nonempty, and unseeded preparation roots before writing', t => {
  const root = makeTestRoot(t)
  const roots = createFixtureRoots(root, 'prepare-rejected')
  const noncanonical = roots.fixture + '/../fixture'
  assert.throws(() => prepareProof(noncanonical, roots.userData), /canonical absolute path/u)
  assert.deepEqual(readdirSync(roots.fixture), [])
  assert.deepEqual(readdirSync(roots.userData), ['skins.json'])
  assert.equal(existsSync(join(roots.userData, 'launcher')), false)

  writeFileSync(join(roots.fixture, 'foreign.txt'), 'preserve', { flag: 'wx', mode: 0o600 })
  assert.throws(() => prepareProof(roots.fixture, roots.userData), /must be empty/u)
  assert.equal(readFileSync(join(roots.fixture, 'foreign.txt'), 'utf8'), 'preserve')
  assert.equal(existsSync(join(roots.userData, 'launcher')), false)

  const invalidRoots = createFixtureRoots(root, 'prepare-unseeded')
  writeFileSync(join(invalidRoots.userData, 'unexpected.json'), '{}', { flag: 'wx', mode: 0o600 })
  assert.throws(() => prepareProof(invalidRoots.fixture, invalidRoots.userData), /only the seeded theme file/u)
  assert.deepEqual(readdirSync(invalidRoots.fixture), [])
  assert.equal(existsSync(join(invalidRoots.userData, 'launcher')), false)
})

test('accepts the actual pretty dark-theme seed but rejects changed values and extra keys before writing', t => {
  const root = makeTestRoot(t)
  const actualRunnerSeed = `${JSON.stringify({ activeId: null, fallbackTheme: 'dark' }, null, 2)}\n`
  const validRoots = createFixtureRoots(root, 'prepare-pretty-seed', actualRunnerSeed)
  const prepared = prepareProof(validRoots.fixture, validRoots.userData)
  assert.equal(prepared.identity.extensionId, 'owned-clipboard-proof')
  assert.equal(prepared.identity.command, 'show')
  assert.equal(prepared.identity.digest, EXPECTED_CLIPBOARD_FIXTURE_DIGEST)
  assert.deepEqual(readdirSync(validRoots.fixture).sort(), ['assets', 'package.json', 'show.js'])

  const invalidSeeds = [
    ['changed-active-id', JSON.stringify({ activeId: 'other', fallbackTheme: 'dark' }, null, 2) + '\n'],
    ['light-theme', JSON.stringify({ activeId: null, fallbackTheme: 'light' }, null, 2) + '\n'],
    ['extra-seed-key', JSON.stringify({ activeId: null, fallbackTheme: 'dark', extra: false }, null, 2) + '\n'],
  ] as const
  for (const [name, seed] of invalidSeeds) {
    const roots = createFixtureRoots(root, `prepare-${name}`, seed)
    assert.throws(() => prepareProof(roots.fixture, roots.userData), /dark theme seed/u, name)
    assert.deepEqual(readdirSync(roots.fixture), [], `${name} must be rejected before fixture writes`)
    assert.deepEqual(readdirSync(roots.userData), ['skins.json'], `${name} must not create install state`)
    assert.equal(readFileSync(join(roots.userData, 'skins.json'), 'utf8'), seed)
    assert.equal(existsSync(join(roots.userData, 'launcher')), false)
  }
})

function isFakeNode(value: unknown): value is FakeNode {
  return value !== null && typeof value === 'object'
    && 'type' in value && typeof value.type === 'function'
    && 'props' in value && value.props !== null && typeof value.props === 'object'
    && 'children' in value && Array.isArray(value.children)
}

function localSnapshot(value: unknown): unknown {
  return JSON.parse(JSON.stringify(value) ?? 'null') as unknown
}

function clipboardHarness(source: string): ClipboardHarness {
  let clipboardValue: ClipboardValue | undefined
  const trace: ClipboardTrace[] = []
  const clipboard: ClipboardPort = {
    copy: async (value, options) => {
      trace.push({ kind: 'copy', value, ...(options === undefined ? {} : { options }) })
      if (typeof value === 'string') clipboardValue = { text: value }
      else if (typeof value === 'number' && Number.isFinite(value)) clipboardValue = { text: String(value) }
      else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        const content = value as Readonly<Record<string, unknown>>
        if (typeof content.file === 'string') clipboardValue = { text: '', file: content.file }
        else if (typeof content.text === 'string') clipboardValue = {
          text: content.text,
          ...(typeof content.html === 'string' ? { html: content.html } : {}),
        }
        else throw Error('Simulation received an unsupported clipboard fixture value')
      } else throw Error('Simulation received an unsupported clipboard fixture value')
    },
    clear: async () => { trace.push({ kind: 'clear' }); clipboardValue = undefined },
    read: async () => { trace.push({ kind: 'read' }); return clipboardValue && { ...clipboardValue } },
    readText: async () => { trace.push({ kind: 'readText' }); return clipboardValue?.text },
  }

  const component = (fixtureName: string): FakeComponent => Object.assign(function FixtureComponent() {}, { fixtureName })
  const List = component('List')
  List.Item = component('List.Item')
  const Action = component('Action')
  Action.CopyToClipboard = component('Action.CopyToClipboard')
  const LegacyCopyToClipboardAction = component('CopyToClipboardAction')
  const ActionPanel = component('ActionPanel')
  const stateSlots: unknown[] = []
  let hookIndex = 0
  const React: FakeReact = {
    beginRender: () => { hookIndex = 0 },
    createElement: (type, props, ...children) => ({
      type,
      props: props ?? {},
      children: children.flat().filter(isFakeNode),
    }),
    useState<T>(initial: T): readonly [T, (update: T | ((current: T) => T)) => void] {
      const index = hookIndex++
      if (!(index in stateSlots)) stateSlots[index] = initial
      return [stateSlots[index] as T, update => {
        const current = stateSlots[index] as T
        stateSlots[index] = typeof update === 'function' ? (update as (current: T) => T)(current) : update
      }]
    },
  }
  const moduleExports: { default?: () => FakeNode } = {}
  runInNewContext(source, {
    module: { exports: moduleExports },
    exports: moduleExports,
    require: (name: string): unknown => {
      if (name === 'react') return React
      if (name === '@raycast/api') return {
        List, Action, ActionPanel, CopyToClipboardAction: LegacyCopyToClipboardAction,
        Clipboard: clipboard, environment: { assetsPath: '/private/owned-clipboard-fixture/assets' },
      }
      throw Error('Unexpected module: ' + name)
    },
  })
  const render = (): FakeNode => {
    React.beginRender()
    const main = moduleExports.default
    assert.ok(main)
    return main()
  }
  const rows = (): readonly FakeNode[] => render().children
  const row = (id: string): FakeNode | undefined => rows().find(item => item.props.id === id)
  const actionFor = (id: string): FakeNode | undefined => {
    const selected = row(id)
    if (!selected || !isFakeNode(selected.props.actions)) return undefined
    return selected.props.actions.children[0]
  }
  return {
    rows, row, action: actionFor,
    status: () => row('owned-clipboard-proof-status')?.props.subtitle,
    clipboard, trace,
  }
}

test('VM-simulated actions cover all eight clipboard cases and update their matching statuses', async () => {
  const h = clipboardHarness(commandSource())
  assert.deepEqual(proofCases.map(item => [item.id, item.kind]), [
    ['current-action-copy', 'current-action'],
    ['legacy-action-copy', 'legacy-action'],
    ['direct-number-copy', 'direct-number'],
    ['rich-text-copy', 'rich-text'],
    ['owned-text-file-copy', 'text-file'],
    ['owned-image-file-copy', 'image-file'],
    ['clipboard-clear', 'clear'],
    ['final-text-copy', 'final-text'],
  ])
  assert.equal(h.status(), 'Clipboard Proof Ready')
  assert.equal(h.trace.length, 0, 'Rendering the prepared command must not access the simulated clipboard')
  const initialRows = h.rows()
  assert.equal(initialRows.length, proofCases.length + 1)
  for (const item of proofCases) {
    const row = h.row(item.id)
    assert.ok(row)
    assert.equal(row.props.title, item.rowTitle)
    assert.equal(row.props.subtitle, item.readyStatus)
    const panel = row.props.actions
    assert.ok(isFakeNode(panel))
    assert.equal(panel.type.fixtureName, 'ActionPanel')
    assert.equal(panel.children.length, 1, `${item.id} must expose exactly one action`)
    assert.equal(panel.children[0]?.props.title, item.actionTitle)
  }

  const current = h.action('current-action-copy')
  const legacy = h.action('legacy-action-copy')
  assert.ok(current && legacy)
  assert.equal(current.type.fixtureName, 'Action.CopyToClipboard')
  assert.equal(legacy.type.fixtureName, 'CopyToClipboardAction')
  const currentValue = current.props.content
  const legacyValue = legacy.props.content
  assert.equal(currentValue, 'Owned Current Action Clipboard Text')
  assert.equal(legacyValue, 'Owned Legacy Action Clipboard Text')
  const currentOnCopy = current.props.onCopy
  const legacyOnCopy = legacy.props.onCopy
  assert.ok(currentOnCopy)
  assert.ok(legacyOnCopy)
  await assert.rejects(currentOnCopy('changed current value'), /original copied argument/u)
  await assert.rejects(legacyOnCopy('changed legacy value'), /original copied argument/u)
  assert.equal(h.row('current-action-copy')?.props.subtitle, 'Current Action Copy Ready')
  assert.equal(h.row('legacy-action-copy')?.props.subtitle, 'Legacy Action Copy Ready')
  assert.equal(h.trace.length, 0, 'Invalid simulated callback arguments must be refused before clipboard reads')
  await h.clipboard.copy(currentValue)
  await currentOnCopy(currentValue)
  assert.equal(h.row('current-action-copy')?.props.subtitle, 'Current Action Copy Succeeded')
  await h.clipboard.copy(legacyValue)
  await legacyOnCopy(legacyValue)
  assert.equal(h.row('legacy-action-copy')?.props.subtitle, 'Legacy Action Copy Succeeded')

  const direct = h.action('direct-number-copy')
  assert.ok(direct)
  const directAction = direct.props.onAction
  assert.ok(directAction)
  await directAction()
  assert.equal((h.trace.findLast(item => item.kind === 'copy') as Extract<ClipboardTrace, { kind: 'copy' }>).value, 42)
  assert.equal(h.row('direct-number-copy')?.props.subtitle, 'Direct Number Copy Succeeded')

  const rich = h.action('rich-text-copy')
  assert.ok(rich)
  const richAction = rich.props.onAction
  assert.ok(richAction)
  await richAction()
  const richCopy = h.trace.findLast(item => item.kind === 'copy')
  assert.deepEqual(localSnapshot(richCopy), {
    kind: 'copy', value: { text: 'Owned Rich Clipboard Text', html: '<p>Owned <strong>Rich Clipboard Text</strong></p>' },
    options: { concealed: true, transient: true },
  })
  assert.equal(h.row('rich-text-copy')?.props.subtitle, 'Rich Text Copy Succeeded')

  const textFile = h.action('owned-text-file-copy')
  assert.ok(textFile)
  const textFileAction = textFile.props.onAction
  assert.ok(textFileAction)
  await textFileAction()
  assert.deepEqual(localSnapshot(h.trace.findLast(item => item.kind === 'copy')), {
    kind: 'copy', value: { file: '/private/owned-clipboard-fixture/assets/clipboard-document.txt' },
  })
  assert.equal(h.row('owned-text-file-copy')?.props.subtitle, 'Owned Text File Copy Succeeded')

  const imageFile = h.action('owned-image-file-copy')
  assert.ok(imageFile)
  const imageFileAction = imageFile.props.onAction
  assert.ok(imageFileAction)
  await imageFileAction()
  assert.deepEqual(localSnapshot(h.trace.findLast(item => item.kind === 'copy')), {
    kind: 'copy', value: { file: '/private/owned-clipboard-fixture/assets/clipboard-image.png' },
  })
  assert.equal(h.row('owned-image-file-copy')?.props.subtitle, 'Owned Image File Copy Succeeded')

  const clear = h.action('clipboard-clear')
  assert.ok(clear)
  const clearAction = clear.props.onAction
  assert.ok(clearAction)
  await clearAction()
  assert.equal(h.row('clipboard-clear')?.props.subtitle, 'Clipboard Clear Succeeded')
  assert.ok(h.trace.some(item => item.kind === 'clear'))

  const final = h.action('final-text-copy')
  assert.ok(final)
  const finalAction = final.props.onAction
  assert.ok(finalAction)
  await finalAction()
  assert.deepEqual(h.trace.findLast(item => item.kind === 'copy'), { kind: 'copy', value: finalText })
  assert.equal(h.row('final-text-copy')?.props.subtitle, 'Final Text Copy Succeeded')
  assert.equal(h.status(), 'TockLauncher Clipboard Check Complete')
  assert.deepEqual(proofCases.map(item => h.row(item.id)?.props.subtitle), proofCases.map(item => item.successStatus))
})
