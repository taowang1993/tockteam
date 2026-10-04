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
let legacy: Api & { ActionPanelItem?: Api['Action']; ActionPanelSection?: Api['ActionPanel']['Section'] }
let panel: Api['ActionPanel'] & { Item?: Api['Action'] }
const repository = fileURLToPath(new URL('../', import.meta.url))
const sha = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const inputNames = ['src/trusted-raycast-compat-api.ts', 'src/trusted-raycast-effect-callback.ts', 'src/user-raycast-oauth.ts', 'src/user-raycast-contract.ts', 'src/user-raycast-environment.ts'].sort()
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
  assert.equal(descriptor.artifactSha256, '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac')
  const bytes = admitTrustedRaycastArtifact(descriptor, join(repository, 'plugins/trusted-raycast/vendor/google-translate.tar'))
  assert.equal(bytes.length, 9031680)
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
    assert.deepEqual(graph, inputNames, 'Only the current five first-party API inputs are bundled')
    const externals = [...new Set(Object.values(built.metafile!.outputs).flatMap(out => out.imports.filter(i => i.external).map(i => i.path)))].sort()
    assert.deepEqual(externals, ['node:crypto', 'node:http', 'react'])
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
  legacy = api as typeof api & { ActionPanelItem?: typeof api.Action; ActionPanelSection?: typeof api.ActionPanel.Section }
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
