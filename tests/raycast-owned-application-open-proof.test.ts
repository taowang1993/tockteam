import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import { test, type TestContext } from 'node:test'
import {
  LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FIXTURE,
  OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME,
  OWNED_APPLICATION_OPEN_DOCUMENT_SHA256,
  OWNED_APPLICATION_OPEN_DOCUMENT_TEXT,
  ownedApplicationOpenCommandSource,
  ownedApplicationOpenFixtureDigest,
  prepareOwnedApplicationOpenProof,
} from
// @ts-expect-error First-party fixture script has no declaration file by task scope.
'../scripts/raycast-owned-application-open-proof-scene.mjs'

type FixtureMetadata = Readonly<{ extensionId: string; command: string; mode: 'view'; digest: string }>
type Candidate = Readonly<{ extensionId: string; command: string; digest: string; title: string }>
type PreferenceView = Readonly<{
  values: Readonly<{ viewerPath: string }>
  definitions: readonly Readonly<{ name: string; kind: string; required: boolean }>[]
  missingRequired: readonly string[]
}>
type InstallView = Readonly<{
  installedIdentity(): Readonly<{ candidate: Candidate }> | undefined
  preferences(command: string, digest: string): PreferenceView
  inventory(): Readonly<{ commands: readonly Readonly<{ mode: string; launch: Readonly<{ title: string }> }>[] }> | undefined
  status(): Readonly<{ enabled: boolean }>
}>
type PreparedFixture = Readonly<{
  install: InstallView
  identity: Readonly<{ digest: string; viewerPath: string }>
  installedDocumentPath: string
}>
type FixtureRoots = Readonly<{ fixture: string; userData: string; viewerPath: string }>
type PrepareFixture = (fixture: string, userData: string, options: Readonly<{ viewerPath: string; variant?: 'open-with'; home?: string }>) => PreparedFixture
type OpenEffect = (target: string, application: string) => Promise<void>
type OpenCallback = (target: string) => Promise<void>
type ActionCallback = () => Promise<void>
type FakeProps = Readonly<Record<string, unknown> & {
  id?: string
  title?: string
  subtitle?: string
  actions?: FakeNode
  target?: string
  path?: string
  application?: string
  onOpen?: OpenCallback
  onAction?: ActionCallback
}>
type FakeComponent = (() => void) & { fixtureName: string; Item?: FakeComponent; Open?: FakeComponent; OpenWith?: FakeComponent }
type FakeNode = Readonly<{ type: FakeComponent; props: FakeProps; children: readonly FakeNode[] }>
type StateUpdate = string | ((current: string) => string)
type FakeReact = Readonly<{
  createElement(type: FakeComponent, props: FakeProps | null, ...children: unknown[]): FakeNode
  useState(initial: string): readonly [string, (update: StateUpdate) => void]
}>
type FixtureModule = { default?: () => FakeNode }

const EXPECTED_FIXTURE_DIGEST = '058b72c32de9af7dcfc2e205a9e694899da5f832c1a29612c107d09a392d0d92'
const fixtureMetadata = LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FIXTURE as FixtureMetadata
const documentBasename = OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME as string
const documentSha256 = OWNED_APPLICATION_OPEN_DOCUMENT_SHA256 as string
const documentText = OWNED_APPLICATION_OPEN_DOCUMENT_TEXT as string
const commandSource = ownedApplicationOpenCommandSource as (variant?: 'open-with') => string
const fixtureDigest = ownedApplicationOpenFixtureDigest as () => string
const prepareFixture = prepareOwnedApplicationOpenProof as PrepareFixture

function makeTestRoot(t: TestContext): string {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-owned-application-open-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

function createFixtureRoots(root: string, name: string): FixtureRoots {
  const testRoot = join(root, name)
  const fixture = join(testRoot, 'fixture')
  const profile = join(testRoot, 'profile')
  const userData = join(profile, 'userData')
  mkdirSync(testRoot, { mode: 0o700 })
  mkdirSync(fixture, { mode: 0o700 })
  mkdirSync(profile, { mode: 0o700 })
  mkdirSync(userData, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}', { flag: 'wx', mode: 0o600 })
  return { fixture, userData, viewerPath: join(dirname(userData), 'owned-viewer', 'TockLauncher File Check.app') }
}

test('prepares the fixed owned view command, document, and typed viewer preference', t => {
  const root = makeTestRoot(t)
  const roots = createFixtureRoots(root, 'prepare-valid')
  const prepared = prepareFixture(roots.fixture, roots.userData, { viewerPath: roots.viewerPath })
  const secondRoots = createFixtureRoots(root, 'prepare-valid-second-path')
  const secondPrepared = prepareFixture(secondRoots.fixture, secondRoots.userData, { viewerPath: secondRoots.viewerPath })
  const manifest = JSON.parse(readFileSync(join(roots.fixture, 'package.json'), 'utf8')) as { commands: readonly Readonly<{ name: string; mode: string }>[] }
  const documentBytes = readFileSync(join(roots.fixture, 'assets', documentBasename))
  const installedDocumentBytes = readFileSync(prepared.installedDocumentPath)
  const commandBytes = readFileSync(join(roots.fixture, 'show.js'), 'utf8')
  const installedIdentity = prepared.install.installedIdentity()
  assert.ok(installedIdentity)
  const candidate = installedIdentity.candidate
  const preference = prepared.install.preferences('show', EXPECTED_FIXTURE_DIGEST)

  assert.equal(fixtureDigest(), EXPECTED_FIXTURE_DIGEST)
  assert.deepEqual(fixtureMetadata, {
    extensionId: 'owned-application-open-proof', command: 'show', mode: 'view', digest: EXPECTED_FIXTURE_DIGEST,
  })
  assert.equal(candidate.extensionId, fixtureMetadata.extensionId)
  assert.equal(candidate.command, 'show')
  assert.equal(candidate.digest, EXPECTED_FIXTURE_DIGEST)
  assert.notEqual(roots.viewerPath, secondRoots.viewerPath)
  assert.equal(secondPrepared.identity.digest, EXPECTED_FIXTURE_DIGEST, 'Changing only the per-run viewer path must preserve the source digest')
  assert.equal(candidate.title, 'Owned Application Open Proof')
  const inventory = prepared.install.inventory()
  assert.ok(inventory)
  assert.equal(inventory.commands[0]?.mode, 'view')
  assert.equal(inventory.commands[0]?.launch.title, 'Show Application Open Proof')
  assert.deepEqual(manifest.commands.map(command => [command.name, command.mode]), [['show', 'view']])
  assert.equal(commandBytes, commandSource())
  assert.equal(documentBytes.toString('utf8'), documentText)
  assert.deepEqual(installedDocumentBytes, documentBytes, 'The installed owned asset must preserve its deterministic source bytes')
  assert.equal(documentBasename, 'owned-document.txt')
  assert.equal(documentSha256, 'd33e7fd4826334997a56fb59eed5a94308a4986692be42eec6fb91f7b00f2754')
  assert.equal(prepared.installedDocumentPath, join(roots.userData, 'launcher', 'user-raycast-install', 'current', 'assets', documentBasename))
  assert.equal(existsSync(roots.viewerPath), false, 'Preparation must not inspect or create the viewer app')
  assert.equal(preference.values.viewerPath, roots.viewerPath)
  const viewerPreference = preference.definitions.find(definition => definition.name === 'viewerPath')
  assert.ok(viewerPreference)
  assert.equal(viewerPreference.kind, 'textfield')
  assert.equal(viewerPreference.required, true)
  assert.deepEqual(preference.missingRequired, [])
  assert.equal(prepared.install.status().enabled, true)
})

test('refuses a viewer path that is not the canonical owned app path before writing fixture files', t => {
  const root = makeTestRoot(t)
  const roots = createFixtureRoots(root, 'prepare-invalid')
  const wrongOwnedPath = join(dirname(roots.userData), 'owned-viewer', 'Other Viewer.app')
  const noncanonicalPath = join(dirname(roots.userData), 'owned-viewer') + '/../owned-viewer/TockLauncher File Check.app'
  assert.throws(() => prepareFixture(roots.fixture, roots.userData, { viewerPath: wrongOwnedPath }), /owned viewer application path/u)
  assert.throws(() => prepareFixture(roots.fixture, roots.userData, { viewerPath: noncanonicalPath }), /canonical absolute path/u)
  assert.deepEqual(readdirSync(roots.fixture), [])
  assert.deepEqual(readdirSync(roots.userData), ['skins.json'])
  assert.equal(existsSync(join(roots.userData, 'launcher')), false)
})

test('prepares a separate Open With chooser command without changing the accepted explicit-open fixture', t => {
  const root = makeTestRoot(t), roots = createFixtureRoots(root, 'prepare-open-with')
  const viewerPath = join(root, 'Applications', 'TockLauncher File Check.app')
  assert.throws(() => prepareFixture(roots.fixture, roots.userData, { viewerPath: roots.viewerPath, variant: 'open-with', home: root }), /owned viewer application path/u)
  const prepared = prepareFixture(roots.fixture, roots.userData, { viewerPath, variant: 'open-with', home: root })
  const candidate = prepared.install.installedIdentity()?.candidate
  assert.ok(candidate)
  assert.equal(candidate.extensionId, 'owned-open-with-proof')
  assert.notEqual(candidate.digest, EXPECTED_FIXTURE_DIGEST)
  assert.equal(candidate.command, 'show')
  assert.equal(prepared.installedDocumentPath.endsWith('/assets/owned-document.tockteam-open-proof'), true)
  assert.equal(readFileSync(prepared.installedDocumentPath, 'utf8'), documentText)
  assert.equal(existsSync(join(roots.fixture, 'assets', 'owned-document.txt')), false)
  assert.equal(prepared.identity.viewerPath, viewerPath)
  assert.equal(existsSync(viewerPath), false, 'Source preparation cannot register or launch a viewer')
  assert.equal(fixtureDigest(), EXPECTED_FIXTURE_DIGEST, 'The previously accepted fixture stays byte-identical')
  const invalid = createFixtureRoots(root, 'prepare-unknown-variant')
  assert.throws(() => prepareFixture(invalid.fixture, invalid.userData, { viewerPath: invalid.viewerPath, variant: 'foreign' as never }), /Unknown owned application proof variant/u)
  assert.deepEqual(readdirSync(invalid.fixture), [])
  assert.deepEqual(readdirSync(invalid.userData), ['skins.json'])
})

function isFakeNode(value: unknown): value is FakeNode {
  return value !== null && typeof value === 'object'
    && 'type' in value && typeof value.type === 'function'
    && 'props' in value && value.props !== null && typeof value.props === 'object'
    && 'children' in value && Array.isArray(value.children)
}

function commandHarness(source: string, viewerPath: string, openEffect: OpenEffect = async () => {}) {
  let status: string | undefined
  const openCalls: Array<readonly [string, string]> = []
  const component = (name: string): FakeComponent => Object.assign(function FixtureComponent() {}, { fixtureName: name })
  const List = component('List')
  List.Item = component('List.Item')
  const Action = component('Action')
  Action.Open = component('Action.Open')
  Action.OpenWith = component('Action.OpenWith')
  const ActionPanel = component('ActionPanel')
  const api = {
    List,
    Action,
    ActionPanel,
    OpenAction: component('OpenAction'),
    OpenWithAction: component('OpenWithAction'),
    environment: { assetsPath: '/private/owned-fixture/assets' },
    getPreferenceValues: () => ({ viewerPath }),
    open: async (target: string, application: string): Promise<void> => {
      openCalls.push([target, application])
      await openEffect(target, application)
    },
  }
  const React: FakeReact = {
    createElement: (type, props, ...children) => ({
      type,
      props: props ?? {},
      children: children.flat().filter(isFakeNode),
    }),
    useState: initial => {
      if (status === undefined) status = initial
      return [status, update => { status = typeof update === 'function' ? update(status!) : update }]
    },
  }
  const moduleExports: FixtureModule = {}
  runInNewContext(source, {
    module: { exports: moduleExports },
    exports: moduleExports,
    require: (name: string): unknown => {
      if (name === 'react') return React
      if (name === '@raycast/api') return api
      throw Error('Unexpected module: ' + name)
    },
  })
  const collect = (node: unknown): FakeNode[] => {
    if (!isFakeNode(node)) return []
    const actions = node.props.actions
    return [node,
      ...node.children.flatMap(collect),
      ...(isFakeNode(actions) ? collect(actions) : []),
    ]
  }
  const render = (): FakeNode => {
    const main = moduleExports.default
    assert.ok(main)
    return main()
  }
  const all = (): FakeNode[] => collect(render())
  const row = (id = 'owned-application-open-status'): FakeNode | undefined => all().find(node => node.props.id === id)
  const action = (title: string): FakeNode | undefined => all().find(node => node.props.title === title)
  return { action, row, status: (id?: string) => row(id)?.props.subtitle, openCalls }
}

test('the new fixture offers only current and legacy chooser actions and accepts their original target callbacks', async () => {
  const h = commandHarness(commandSource('open-with'), '/private/owned-viewer/TockLauncher File Check.app')
  const id = 'owned-open-with-status', target = '/private/owned-fixture/assets/owned-document.tockteam-open-proof'
  assert.equal(h.status(id), 'Application Chooser Ready')
  for (const [title, component, status] of [
    ['Choose an Application', 'Action.OpenWith', 'Current Action.OpenWith Succeeded'],
    ['Choose an Application (Legacy)', 'OpenWithAction', 'Legacy OpenWithAction Succeeded'],
  ]) {
    const action = h.action(title!)
    assert.ok(action)
    assert.equal(action.type.fixtureName, component)
    assert.equal(action.props.path, target)
    assert.equal(action.props.target, undefined)
    assert.equal(action.props.application, undefined, 'A chooser cannot bypass discovery with an explicit app')
    assert.ok(action.props.onOpen)
    const before = h.status(id)
    await assert.rejects(action.props.onOpen(target + '.foreign'), /target changed/u)
    assert.equal(h.status(id), before)
    await action.props.onOpen(target)
    assert.equal(h.status(id), status)
  }
  assert.equal(h.action('Open With Viewer'), undefined)
  assert.equal(h.action('Open With Viewer API'), undefined)
  assert.deepEqual(h.openCalls, [])
})

test('current and legacy open callbacks use the exact owned target and update their own status only for that target', async () => {
  const source = commandSource()
  const viewerPath = '/private/owned-viewer/TockLauncher File Check.app'
  const h = commandHarness(source, viewerPath)
  const documentPath = '/private/owned-fixture/assets/owned-document.txt'
  assert.equal(h.status(), 'File Opening Ready')
  const current = h.action('Open With Viewer')
  const legacy = h.action('Legacy Open With Viewer')
  assert.ok(current)
  assert.ok(legacy)
  assert.equal(current.type.fixtureName, 'Action.Open')
  assert.equal(legacy.type.fixtureName, 'OpenAction')
  for (const action of [current, legacy]) {
    assert.equal(action.props.target, documentPath)
    assert.equal(action.props.application, viewerPath)
    const onOpen = action.props.onOpen
    assert.ok(onOpen)
    await assert.rejects(onOpen(documentPath + '.changed'), /target changed/u)
    assert.equal(h.status(), 'File Opening Ready')
  }
  const currentOnOpen = current.props.onOpen
  const legacyOnOpen = legacy.props.onOpen
  assert.ok(currentOnOpen)
  assert.ok(legacyOnOpen)
  await currentOnOpen(documentPath)
  assert.equal(h.status(), 'Current Action.Open Succeeded')
  await legacyOnOpen(documentPath)
  assert.equal(h.status(), 'Legacy OpenAction Succeeded')
  assert.deepEqual(h.openCalls, [])
})

test('direct open uses the same target and viewer and reports success only after it resolves', async () => {
  const viewerPath = '/private/owned-viewer/TockLauncher File Check.app'
  let finishOpen: (() => void) | undefined
  const h = commandHarness(commandSource(), viewerPath, async () => new Promise<void>(resolve => { finishOpen = () => resolve() }))
  const action = h.action('Open With Viewer API')
  assert.ok(action)
  const onAction = action.props.onAction
  assert.ok(onAction)
  const completion = onAction()
  await Promise.resolve()
  assert.equal(h.status(), 'File Opening Ready')
  assert.ok(finishOpen)
  finishOpen()
  await completion
  assert.deepEqual(h.openCalls, [['/private/owned-fixture/assets/owned-document.txt', viewerPath]])
  assert.equal(h.status(), 'Direct Open API Succeeded')
})

test('a rejected direct open leaves the visible status at File Opening Ready', async () => {
  const viewerPath = '/private/owned-viewer/TockLauncher File Check.app'
  const h = commandHarness(commandSource(), viewerPath, async () => { throw Error('Owned viewer refused') })
  const action = h.action('Open With Viewer API')
  assert.ok(action)
  const onAction = action.props.onAction
  assert.ok(onAction)
  await assert.rejects(onAction(), /Owned viewer refused/u)
  assert.deepEqual(h.openCalls, [['/private/owned-fixture/assets/owned-document.txt', viewerPath]])
  assert.equal(h.status(), 'File Opening Ready')
})
