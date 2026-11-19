import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { createLauncherIpcGuard, createLauncherUrlPolicy } from '../src/launcher-security.ts'
import { EventEmitter } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
// @ts-expect-error First-party capture supervisor.
import { armMainDisplayWindows, mainDisplayProofScene } from '../scripts/user-raycast-main-display-proof.mjs'
// @ts-expect-error First-party effect proof.
import { assertOwnedWorkbenchEffectsApproval, ownedWorkbenchEffectsMain, ownedWorkbenchEffectsScope } from '../scripts/raycast-owned-workbench-effects-proof.mjs'

test('the owned workbench scene uses the existing capture supervisor and a dedicated effect check', () => {
  const scene = mainDisplayProofScene('workbench-effects')
  assert.equal(scene.script, 'raycast-owned-workbench-effects-proof.mjs')
  assert.equal(typeof scene.prepare, 'function')
  const approval = { approved: true, text: 'Run the Fixed Selection and Paste Check', date: '2026-11-18' }
  assert.doesNotThrow(() => assertOwnedWorkbenchEffectsApproval(approval))
  for (const value of [undefined, {}, { ...approval, approved: false }, { ...approval, text: '' }, { ...approval, date: '2026-99-99' }]) {
    assert.throws(() => assertOwnedWorkbenchEffectsApproval(value), /approval/i)
  }
  const values = { 'workbench-effects-approved': true, 'native-authorization-text': approval.text, 'native-authorization-date': approval.date,
    'workbench-native-path': '/private/fixture/clipboard-native.node', 'workbench-native-sha256': 'a'.repeat(64),
    'workbench-preparer-path': '/private/fixture/clipboard-preparer.mjs', 'workbench-preparer-sha256': 'b'.repeat(64) }
  assert.equal(ownedWorkbenchEffectsScope(values).workbenchEffectsApproval.approved, true)
  assert.throws(() => ownedWorkbenchEffectsScope({ ...values, 'workbench-effects-approved': false }), /approval/i)
  assert.throws(() => ownedWorkbenchEffectsScope({ ...values, 'workbench-native-sha256': 'unreviewed' }), /native inputs/i)
})

test('the generated own-document entry can be compiled without embedding build tooling', async () => {
  const { build, stop } = await import('esbuild')
  try {
    const source = ownedWorkbenchEffectsMain('/private/tmp/raycast-main-display.noindex-fixture', { files: [], pasteCases: [], effectInputPins: [] })
    const result = await build({ stdin: { contents: source, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', external: ['electron'], metafile: true, logLevel: 'silent' })
    assert.ok(result.outputFiles[0]!.contents.length > 0)
    assert.equal(Object.keys(result.metafile!.inputs).some(path => path.includes('node_modules') && /(?:^|\/)(?:esbuild|typescript)(?:\/|$)/u.test(path)), false)
  } finally { stop() }
})

test('main-display permission cannot launch the workbench clipboard and focus check', () => {
  const result = spawnSync(process.execPath, ['scripts/user-raycast-main-display-proof.mjs', '--scene=workbench-effects', '--main-display-authorized', '--authorization-text=Use the Main Display', '--authorization-date=2026-11-18'], { cwd: process.cwd(), encoding: 'utf8' })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Fresh selection\/Paste effect approval is required/)
  assert.doesNotMatch(result.stdout, /owned-root|preparing|capturing/)
})

test('the generated session owner matches the identity returned by the real IPC guard', () => {
  const urlPolicy = createLauncherUrlPolicy({ launcherHtmlPath: '/private/fixture/launcher.html' })
  const session = {}, frame = { url: urlPolicy.entryUrl }
  const sender = { id: 61, mainFrame: frame, session, getURL: () => frame.url }
  const window = { webContents: sender, isDestroyed: () => false }
  const guard = createLauncherIpcGuard({ launcherSession: session, resolveWindow: () => window, roleOf: () => 'launcher', urlPolicy })
  const source = ts.createSourceFile('owned-entry.ts', ownedWorkbenchEffectsMain('/private/fixture', {}), ts.ScriptTarget.ES2024, true)
  const owners: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'owner' && node.initializer) owners.push(node.initializer.getText(source))
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(owners.length, 1)
  const actual = runInNewContext(ts.transpileModule(`(${owners[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, { window })
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), guard.assert({ sender, senderFrame: frame }))
})

for (const receiverFirst of [true, false]) test(`two owned windows may finish loading ${receiverFirst ? 'receiver' : 'launcher'} first without colliding with the display receipt`, t => {
  const root = mkdtempSync(join(tmpdir(), 'workbench-display.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const app = new EventEmitter()
  const screen = { getPrimaryDisplay: () => ({ id: 1, workArea: { x: 0, y: 33, width: 1512, height: 949 } }), getDisplayMatching: () => ({ id: 1 }) }
  const window = (id: number) => ({ id, webContents: new EventEmitter(), setPosition: (_x: number, _y: number) => {}, getBounds: () => ({ x: 0, y: 33, width: 760, height: 440 }) })
  const launcher = window(1), receiver = window(2)
  armMainDisplayWindows(app, screen, root)
  app.emit('browser-window-created', {}, launcher)
  app.emit('browser-window-created', {}, receiver)
  for (const loaded of receiverFirst ? [receiver, launcher] : [launcher, receiver]) assert.doesNotThrow(() => loaded.webContents.emit('did-finish-load'))
  assert.equal(JSON.parse(readFileSync(join(root, 'display.json'), 'utf8')).windowId, 1)
  assert.equal(JSON.parse(readFileSync(join(root, 'display-window-2.json'), 'utf8')).windowId, 2)
})
