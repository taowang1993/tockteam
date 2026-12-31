import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, lstatSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, relative, resolve, sep } from 'node:path'
import { after, before, test } from 'node:test'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { admitTrustedRaycastArtifact, readTrustedRaycastFile } from '../src/trusted-raycast-artifact-admission.ts'
import { trustedRaycastDescriptors } from '../src/trusted-raycast-descriptors.ts'

type Api = typeof import('../src/trusted-raycast-compat-api.ts')
let React: typeof import('react')
let api: Api
// Namespace import keeps RED behavioral: a missing alias is undefined, not a linker error.
let legacy: Api & Partial<{
  ActionPanelItem: Api['Action']; ActionPanelSection: Api['ActionPanel']['Section']
  ListItem: Api['List']['Item']; ListSection: Api['List']['Section']
  FormCheckbox: Api['Form']['Checkbox']; FormTextArea: Api['Form']['TextArea']; FormTextField: Api['Form']['TextField']
  CopyToClipboardAction: Api['Action']['CopyToClipboard']; OpenInBrowserAction: Api['Action']['OpenInBrowser']
  PasteAction: Api['Action']['Paste']; PushAction: Api['Action']['Push']; SubmitFormAction: Api['Action']['SubmitForm']
}>
let panel: Api['ActionPanel'] & { Item?: Api['Action'] }
const repository = fileURLToPath(new URL('../', import.meta.url))
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const inputNames = [
  'src/launcher-command-aliases.ts', 'src/launcher-command-fallbacks.ts', 'src/launcher-command-shortcuts.ts',
  'src/launcher-extension-appearances.ts',
  'src/trusted-raycast-compat-api.ts', 'src/trusted-raycast-effect-callback.ts',
  'src/user-raycast-alert-contract.ts',
  'src/user-raycast-clipboard-api.ts', 'src/user-raycast-clipboard-write.ts',
  'src/user-raycast-clipboard.ts', 'src/user-raycast-common-shortcuts.ts', 'src/user-raycast-contract.ts',
  'src/user-raycast-date.ts', 'src/user-raycast-file-icon-contract.ts',
  'src/user-raycast-deep-link.ts', 'src/user-raycast-internal-link.ts', 'src/user-raycast-sdk-open.ts',
  'src/user-raycast-environment.ts', 'src/user-raycast-files.ts', 'src/user-raycast-grid-accessory.ts', 'src/user-raycast-grid-content.ts', 'src/user-raycast-detail-metadata.ts', 'src/user-raycast-empty-view.ts',
  'src/user-raycast-hud-contract.ts',
  'src/user-raycast-image-constants.ts',
  'src/user-raycast-item-icon.ts',
  'src/user-raycast-linear-signout.ts',
  'src/user-raycast-launch.ts', 'src/user-raycast-list-accessories.ts', 'src/user-raycast-oauth.ts', 'src/user-raycast-read.ts', 'src/user-raycast-selection.ts', 'src/user-raycast-shortcut.ts',
  'src/user-raycast-menu-symbol.ts', 'src/user-raycast-oauth-client.ts', 'src/user-raycast-oauth-credential-contract.ts', 'src/user-raycast-oauth-tokens.ts',
  'src/user-raycast-source-limits.ts', 'src/user-raycast-source-url.ts',
  'src/user-raycast-system-icon-contract.ts',
  'src/user-raycast-saved-text-actions-contract.ts', 'src/user-raycast-toast-contract.ts', 'src/user-raycast-toast.ts', 'src/user-raycast-unavailable-services.ts',
  'src/user-raycast-command-alias-contract.ts', 'src/user-raycast-command-shortcut-contract.ts', 'src/user-raycast-command-visibility-contract.ts',
  'src/user-raycast-window-contract.ts',
].sort()
const inputSnapshot = (name: string) => {
  const path = join(repository, name), before = lstatSync(path, { bigint: true })
  const bytes = readTrustedRaycastFile(path, 1048576), after = lstatSync(path, { bigint: true })
  const tuple = (s: typeof before) => ['dev', 'ino', 'size', 'mode', 'uid', 'gid', 'nlink', 'mtimeNs', 'ctimeNs'].map(k => String(s[k as keyof typeof s]))
  assert.deepEqual(tuple(after), tuple(before), `Source read changed: ${name}`)
  return { name, sha256: sha(bytes), tuple: tuple(after) }
}
let root: string | undefined, rootIdentity: { dev: bigint; ino: bigint } | undefined
let compiled: { path: string; sha256: string } | undefined
let inputs: ReturnType<typeof inputSnapshot>[] | undefined
// Registered before mkdtemp, tar or build: setup failure still receives cleanup.
after(() => {
  stop()
  try {
    if (compiled) assert.equal(sha(readTrustedRaycastFile(compiled.path, 1048576)), compiled.sha256, 'Compiled API changed')
    if (inputs) assert.deepEqual(inputNames.map(inputSnapshot), inputs, 'Source changed during check')
  } finally {
    if (root) {
      const selected = lstatSync(root, { bigint: true })
      assert.ok(selected.isDirectory() && !selected.isSymbolicLink(), 'Replaced fixture root: retain, do not delete')
      assert.equal(selected.dev, rootIdentity!.dev); assert.equal(selected.ino, rootIdentity!.ino)
      rmSync(root, { recursive: true, force: true })
      assert.throws(() => lstatSync(root!), { code: 'ENOENT' })
    }
  }
})

before(async () => {
  root = mkdtempSync(join(tmpdir(), 'tockteam-action-aliases-')); chmodSync(root, 0o700)
  const selected = lstatSync(root, { bigint: true }); rootIdentity = { dev: selected.dev, ino: selected.ino }
  inputs = inputNames.map(inputSnapshot)
  const descriptor = trustedRaycastDescriptors['google-translate']
  assert.equal(descriptor.artifactRoot, 'tockteam-raycast-artifact')
  assert.equal(descriptor.artifactSha256, '5445d02e4a45c2e9d196445e7d3adadb6db499b9ea2182a64c1022d495e71c54')
  const bytes = admitTrustedRaycastArtifact(descriptor, join(repository, 'plugins/trusted-raycast/vendor/google-translate.tar'))
  assert.equal(bytes.length, 8902656)
  execFileSync('/usr/bin/tar', ['xf', '-', '-C', root, 'tockteam-raycast-artifact/runtime/node_modules/react'], { input: bytes, timeout: 5000, maxBuffer: 65536, env: { PATH: '/usr/bin:/bin', TMPDIR: root, TMP: root, TEMP: root, LANG: 'C', TZ: 'UTC' } })
  const runtime = join(root, 'tockteam-raycast-artifact/runtime'), modules = join(runtime, 'node_modules'), reactRoot = join(modules, 'react')
  assert.deepEqual(readdirSync(root), ['tockteam-raycast-artifact'])
  assert.deepEqual(readdirSync(join(root, 'tockteam-raycast-artifact')), ['runtime'])
  assert.deepEqual(readdirSync(runtime), ['node_modules']); assert.deepEqual(readdirSync(modules), ['react'])
  let fileCount = 0, reactBytes = 0
  const walk = (path: string) => { const s = lstatSync(path); assert.ok(!s.isSymbolicLink()); if (s.isDirectory()) { chmodSync(path, 0o700); for (const name of readdirSync(path)) walk(join(path, name)) } else { assert.ok(s.isFile()); assert.equal(s.nlink, 1); chmodSync(path, 0o600); fileCount++; reactBytes += s.size } }
  walk(reactRoot); assert.equal(fileCount, 27); assert.equal(reactBytes, 237477)
  const packageBytes = readTrustedRaycastFile(join(reactRoot, 'package.json'), 4096)
  assert.equal(sha(packageBytes), '9000ced5f7bfae3479981149e94f5e3ac9025e6a5fb08ab95c0cebb186123161')
  const metadata = JSON.parse(packageBytes.toString('utf8'))
  assert.equal(metadata.name, 'react'); assert.equal(metadata.version, '19.0.0'); assert.equal(metadata.main, 'index.js')
  for (const name of ['dependencies', 'optionalDependencies', 'peerDependencies']) assert.equal(Object.hasOwn(metadata, name), false)
  assert.equal(sha(readTrustedRaycastFile(join(reactRoot, 'index.js'), 4096)), '60caffdecbdc5db3bc4ec4e83df9488345ccb271d07533b9210bf5750918d97e')
  const path = join(runtime, 'api.mjs')
  try {
    const built = await build({ absWorkingDir: repository, entryPoints: [join(repository, 'src/trusted-raycast-compat-api.ts')], outfile: path, bundle: true, packages: 'external', format: 'esm', platform: 'node', target: 'node24', write: false, metafile: true, logLevel: 'silent' })
    assert.equal(built.outputFiles!.length, 1); assert.ok(built.outputFiles![0]!.contents.length <= 1048576)
    const graph = Object.keys(built.metafile!.inputs).map(p => relative(repository, resolve(repository, p)).split(sep).join('/')).sort()
    assert.deepEqual(graph, inputNames, 'Only the explicit first-party API inputs are bundled')
    const externals = [...new Set(Object.values(built.metafile!.outputs).flatMap(out => out.imports.filter(i => i.external).map(i => i.path)))].sort()
    assert.deepEqual(externals, ['node:crypto', 'node:http', 'node:path', 'node:url', 'react'])
    assert.deepEqual(inputNames.map(inputSnapshot), inputs, 'Source changed during build')
    writeFileSync(path, built.outputFiles![0]!.contents, { flag: 'wx', mode: 0o600 })
    const compiledBytes = readTrustedRaycastFile(path, 1048576)
    assert.deepEqual(compiledBytes, Buffer.from(built.outputFiles![0]!.contents)); compiled = { path, sha256: sha(compiledBytes) }
    console.log(JSON.stringify({ workerPid: process.pid, argv: process.argv, execArgv: process.execArgv, nodeVersion: process.version, root, sources: inputs, compiled, graph, externals, reactVersion: metadata.version, reactFiles: fileCount, reactBytes }))
  } finally { stop() }
  const require = createRequire(pathToFileURL(path))
  assert.equal(realpathSync(require.resolve('react')), realpathSync(join(reactRoot, 'index.js')), 'Use this private React19, not root/transitive React')
  React = require('react') as typeof import('react')
  assert.equal(React.version, '19.0.0')
  assert.equal(sha(readTrustedRaycastFile(path, 1048576)), compiled!.sha256)
  api = await import(pathToFileURL(path).href) as Api
  legacy = api
  panel = api.ActionPanel as typeof api.ActionPanel & { Item?: typeof api.Action }
})

test('legacy action component names are callable references to their canonical components', () => {
  assert.equal(typeof legacy.ActionPanelItem, 'function')
  assert.equal(legacy.ActionPanelItem, api.Action)
  assert.equal(typeof panel.Item, 'function')
  assert.equal(panel.Item, api.Action)
  assert.equal(typeof legacy.ActionPanelSection, 'function')
  assert.equal(legacy.ActionPanelSection, api.ActionPanel.Section)
})

test('unavailable convenience actions render normally and reject only when invoked', () => {
  const actions = api.Action as Api['Action'] & Partial<Record<'CreateQuicklink' | 'CreateSnippet' | 'ToggleQuickLook', (props: Record<string, unknown>) => any>>
  let callbackCalls = 0
  for (const [name, title] of [['CreateQuicklink', 'Create Quicklink'], ['CreateSnippet', 'Create Snippet'], ['ToggleQuickLook', 'Quick Look']] as const) {
    const component = actions[name]
    assert.equal(typeof component, 'function', `${name} must not crash a command that renders it`)
    const defaultAction = component!({})
    assert.equal(React.isValidElement(defaultAction), true)
    assert.equal(defaultAction.props.title, title)
    const shortcut = { modifiers: ['cmd'], key: 's' }
    const custom = component!({ title: 'Custom Action', shortcut, onCreate: () => callbackCalls++ })
    assert.equal(custom.props.title, 'Custom Action')
    assert.equal(custom.props.shortcut, JSON.stringify(shortcut))
    const invoke = custom.props.onAction
    assert.ok(typeof invoke === 'function')
    assert.throws(() => invoke(), new RegExp(`Action\\.${name}.*unavailable.*TockTeam`))
  }
  assert.equal(callbackCalls, 0)
})

test('legacy action component names preserve titles, children, shortcuts and callbacks without invoking effects', () => {
  let invoked = false
  const callback = () => { invoked = true; throw Error('Effect invocation is prohibited') }
  const children = React.createElement('span', null, 'Child')
  const shortcut = { modifiers: ['cmd'], key: 'k' }, props = { title: 'Existing Action', children, shortcut, onAction: callback }
  const canonical = api.Action(props)
  for (const component of [legacy.ActionPanelItem, panel.Item]) {
    assert.equal(typeof component, 'function')
    const element = component!(props)
    assert.equal(React.isValidElement(element), true)
    assert.equal(element.type, canonical.type)
    assert.deepEqual(element.props, canonical.props)
    assert.equal(element.props.title, props.title)
    assert.equal(element.props.children, children)
    assert.equal(element.props.onAction, callback)
    assert.equal(element.props.shortcut, JSON.stringify(shortcut))
  }
  assert.equal(invoked, false)
})

test('legacy action section names preserve existing title and children output', () => {
  const props = { title: 'Existing Section', children: [React.createElement(api.Action, { title: 'First Action' }), 'Child'] }
  assert.equal(typeof legacy.ActionPanelSection, 'function')
  const element = legacy.ActionPanelSection!(props), canonical = api.ActionPanel.Section(props)
  assert.equal(React.isValidElement(element), true)
  assert.equal(element.type, canonical.type)
  assert.deepEqual(element.props, canonical.props)
})

test('legacy action component names share existing styles and convenience references without invoking them', () => {
  for (const component of [legacy.ActionPanelItem, panel.Item]) {
    assert.equal(typeof component, 'function')
    assert.equal(component!.Style, api.Action.Style)
    for (const key of ['CopyToClipboard', 'OpenInBrowser', 'Paste', 'Push', 'SubmitForm'] as const) assert.equal(component![key], api.Action[key])
  }
})

for (const name of ['ListItem', 'ListSection', 'FormCheckbox', 'FormTextArea', 'FormTextField', 'CopyToClipboardAction', 'OpenInBrowserAction', 'PasteAction', 'PushAction', 'SubmitFormAction'] as const) {
  test(`legacy ${name} is a callable reference to its supported canonical component`, () => {
    const canonical = {
      ListItem: api.List.Item, ListSection: api.List.Section,
      FormCheckbox: api.Form.Checkbox, FormTextArea: api.Form.TextArea, FormTextField: api.Form.TextField,
      CopyToClipboardAction: api.Action.CopyToClipboard, OpenInBrowserAction: api.Action.OpenInBrowser,
      PasteAction: api.Action.Paste, PushAction: api.Action.Push, SubmitFormAction: api.Action.SubmitForm,
    }
    assert.equal(typeof legacy[name], 'function', `Missing callable ${name}`)
    assert.equal(legacy[name], canonical[name])
    let invoked = false
    const callback = () => { invoked = true; throw Error('Callback invocation is prohibited') }
    const props = { id: 'legacy-field', title: 'Existing Component', onAction: callback, onChange: callback, onSubmit: callback, children: React.createElement('span', null, 'Child') }
    const element = React.createElement(legacy[name]!, props)
    assert.equal(React.isValidElement(element), true)
    assert.equal(element.type, canonical[name])
    assert.deepEqual(element.props, React.createElement(canonical[name], props).props)
    assert.equal(invoked, false)
  })
}

test('legacy ListItem preserves detail, actions, keywords and existing input rejection', () => {
  assert.equal(typeof legacy.ListItem, 'function')
  assert.equal(legacy.ListItem!.Detail, api.List.Item.Detail)
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  process.env.TOCKTEAM_USER_RAYCAST_ID = 'legacy-alias-fixture'
  try {
    const detail = React.createElement(api.List.Item.Detail, { markdown: 'Existing Detail' })
    const actions = React.createElement(api.ActionPanel, null, React.createElement(api.Action, { title: 'Existing Action' }))
    const props = { id: 'existing-item', title: 'Existing Item', subtitle: 'Existing Subtitle', keywords: ['Existing Keyword'], detail, actions }
    const element = legacy.ListItem!(props)!, canonical = api.List.Item(props)!
    assert.equal(element.type, canonical.type)
    assert.deepEqual(element.props, canonical.props)
    for (const invalid of [{ ...props, id: 1 }, { ...props, keywords: [1] }]) {
      assert.throws(() => legacy.ListItem!(invalid), /Invalid collection/)
      assert.throws(() => api.List.Item(invalid), /Invalid collection/)
    }
  } finally {
    if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID
    else process.env.TOCKTEAM_USER_RAYCAST_ID = previous
  }
})

test('legacy ListSection preserves the existing title and ordered children', () => {
  assert.equal(typeof legacy.ListSection, 'function')
  const props = { title: 'Existing Section', children: [React.createElement('span', null, 'First Child'), 'Second Child'] }
  const element = legacy.ListSection!(props), canonical = api.List.Section(props)
  assert.equal(element.type, canonical.type)
  assert.deepEqual(element.props, canonical.props)
})

test('legacy convenience actions preserve output without invoking native effects or navigation', () => {
  const callback = () => { throw Error('Effect callback invocation is prohibited') }
  const props = { title: 'Existing Action', content: 'Fixture Content', url: 'https://example.invalid/', target: React.createElement(api.List, null), icon: 'Copy', shortcut: { modifiers: ['cmd'], key: 'k' }, onCopy: callback, onPaste: callback }
  for (const [alias, canonical] of [[legacy.CopyToClipboardAction, api.Action.CopyToClipboard], [legacy.OpenInBrowserAction, api.Action.OpenInBrowser], [legacy.PasteAction, api.Action.Paste], [legacy.PushAction, api.Action.Push]] as const) {
    assert.equal(typeof alias, 'function')
    const element = alias!(props), expected = canonical(props)
    assert.equal(element.type, expected.type)
    const { onAction, ...projected } = element.props, { onAction: expectedAction, ...expectedProps } = expected.props
    assert.equal(typeof onAction, 'function'); assert.equal(typeof expectedAction, 'function')
    assert.deepEqual(projected, expectedProps)
  }
  assert.equal(api.navigationDepth(), 0)
})

test('bundled actions retain raw icons and leave previously ignored icon properties unread', () => {
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  delete process.env.TOCKTEAM_USER_RAYCAST_ID
  try {
    const props = Object.defineProperty({ title: 'Legacy Action', target: 'https://example.invalid/', url: 'https://example.invalid/' }, 'icon', {
      enumerable: true, get() { throw Error('An ignored legacy icon must not be read') },
    })
    for (const component of [api.Action.Open, api.Action.OpenInBrowser, api.Action.Push]) {
      const element = component(props)
      assert.equal(element.type, 'raycast-action')
      assert.equal(Object.hasOwn(element.props, 'icon'), false)
      assert.equal(Object.hasOwn(element.props, 'iconLight'), false)
    }
    assert.equal(api.Action({ title: 'Legacy', icon: 'Copy' }).props.icon, 'Copy')
    assert.equal(api.Action.CopyToClipboard({ icon: 'Copy', content: 'Fixture' }).props.icon, 'Copy')
  } finally {
    if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID
    else process.env.TOCKTEAM_USER_RAYCAST_ID = previous
  }
})

test('bundled Grid items retain their existing output without reading an ignored accessory', () => {
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  delete process.env.TOCKTEAM_USER_RAYCAST_ID
  try {
    const actions = React.createElement(api.ActionPanel, null, React.createElement(api.Action, { title: 'Existing Action' }))
    const props = Object.defineProperty({ title: 'Existing Grid Tile', content: { source: { light: 'old-light.png', dark: 'old-dark.png' } }, actions }, 'accessory', {
      enumerable: true, get() { throw Error('An ignored legacy accessory must not be read') },
    })
    const item = api.Grid.Item(props)!
    assert.equal(item.type, 'raycast-grid-item')
    assert.deepEqual(item.props, { title: 'Existing Grid Tile', contentLight: 'old-light.png', contentDark: 'old-dark.png', children: actions })
  } finally {
    if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID
    else process.env.TOCKTEAM_USER_RAYCAST_ID = previous
  }
})

test('bundled Detail metadata retains plain output and rejects the new selected-only image and color forms', () => {
  const previous = process.env.TOCKTEAM_USER_RAYCAST_ID
  delete process.env.TOCKTEAM_USER_RAYCAST_ID
  try {
    assert.deepEqual(api.Detail.Metadata.Label({ title: 'Existing Label', text: 'Literal <b>text</b>' }).props, { title: 'Existing Label', text: 'Literal <b>text</b>' })
    assert.deepEqual(api.Detail.Metadata.TagList.Item({ text: 'Existing Tag', icon: null, color: null }).props, { text: 'Existing Tag' })
    assert.throws(() => api.Detail.Metadata.Label({ title: 'Label', icon: 'Star' }), /Invalid static Detail label/)
    assert.throws(() => api.Detail.Metadata.Label({ title: 'Label', text: { value: 'Colored', color: 'raycast-red' } }), /Invalid static Detail label/)
    assert.throws(() => api.Detail.Metadata.TagList.Item({ icon: 'Star' }), /Invalid static Detail tag/)
    assert.throws(() => api.Detail.Metadata.TagList.Item({ text: 'Colored', color: 'raycast-red' }), /Invalid static Detail tag/)
    assert.throws(() => api.Detail.Metadata.TagList.Item({ text: 'Action', onAction: () => { throw Error('Must not run') } }), /Invalid static Detail tag/)
  } finally {
    if (previous === undefined) delete process.env.TOCKTEAM_USER_RAYCAST_ID
    else process.env.TOCKTEAM_USER_RAYCAST_ID = previous
  }
})
