import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'

// @ts-expect-error First-party reusable JavaScript proof supervisor.
const { mainDisplayLaunchSpec, mainDisplayProofScene } = await import('../scripts/user-raycast-main-display-proof.mjs')
// Shared first-party capture lifecycle.
const { superviseMainDisplayCapture } = await import('../scripts/tocktutor-main-display-proof.mjs')

test('a child handle remains owned when it exits before the first identity sample', () => {
  const source = ts.createSourceFile('supervisor.mjs', readFileSync(new URL('../scripts/user-raycast-main-display-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  let initializer = ''
  const find = (node: ts.Node): void => {
    if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'own') initializer = node.initializer!.getText(source)
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(initializer)
  const child = Object.assign(new EventEmitter(), { pid: 123, stdout: new EventEmitter(), stderr: new EventEmitter() })
  const owned: { child: unknown }[] = []
  const own = runInNewContext(`(${initializer})`, { assert, census: () => [], process: { pid: 22 }, owned, observed: new Map(), output: [], watchTrackedChild: () => async () => {} }) as (child: unknown) => void
  assert.throws(() => own(child), /Fresh child parent\/group identity/)
  assert.equal(owned.length, 1, 'A failed first census must not drop the original child handle')
  assert.equal(owned[0]!.child, child)
})

test('the app remains supervised while its registered children stop', async () => {
  const source = ts.createSourceFile('supervisor.mjs', readFileSync(new URL('../scripts/user-raycast-main-display-proof.mjs', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  let options: ts.ObjectLiteralExpression | undefined
  const find = (node: ts.Node): void => {
    if (ts.isCallExpression(node) && node.expression.getText(source) === 'superviseMainDisplayCapture') {
      let launchesCapture = false
      const inspect = (child: ts.Node): void => {
        if (ts.isBinaryExpression(child) && child.left.getText(source) === 'captureChild') launchesCapture = true
        ts.forEachChild(child, inspect)
      }
      inspect(node)
      if (launchesCapture) { assert.equal(options, undefined); assert.ok(ts.isObjectLiteralExpression(node.arguments[0]!)); options = node.arguments[0] as ts.ObjectLiteralExpression }
    }
    ts.forEachChild(node, find)
  }
  find(source); assert.ok(options)
  const controlled = ts.factory.updateObjectLiteralExpression(options, options.properties.map(property =>
    ts.isPropertyAssignment(property) && property.name.getText(source) === 'capture'
      ? ts.factory.updatePropertyAssignment(property, property.name, ts.factory.createIdentifier('fixtureCapture')) : property))
  const started = Promise.withResolvers<void>(), inspected = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  let stopping = false, stopped = false, stopCalls = 0, timer: ReturnType<typeof setTimeout> | undefined
  const stopOwned = async () => { stopCalls++; stopping = true; started.resolve(); await release.promise; stopped = true }
  const inspect = () => { if (stopping) inspected.resolve() }
  const configured = runInNewContext(`(${ts.createPrinter().printNode(ts.EmitHint.Expression, controlled, source)})`, { observe: inspect, stopOwned, fixtureCapture: async () => 'captured' })
  const capture = superviseMainDisplayCapture({ ...configured, intervalMs: 1 })
  try {
    const phase = await Promise.race([capture.then(() => 'returned'), started.promise.then(() => 'stopping')])
    assert.equal(phase, 'stopping', 'Capture must not leave supervision before owned cleanup')
    await Promise.race([inspected.promise, new Promise((_, reject) => { timer = setTimeout(() => reject(Error('Cleanup inspection was not observed')), 1000) })])
  } finally { clearTimeout(timer); release.resolve(); await capture }
  assert.equal(stopped, true); assert.equal(stopCalls, 1)
})

test('main-display scenes permit only the existing offline first-party flows', () => {
  assert.equal(mainDisplayProofScene('command-owner').script, 'user-raycast-command-owner-proof.mjs')
  assert.equal(mainDisplayProofScene('internal-links').script, 'user-raycast-command-owner-proof.mjs')
  assert.equal(mainDisplayProofScene('arguments').script, 'user-raycast-argument-proof.mjs')
  assert.equal(mainDisplayProofScene('native-menu').script, 'raycast-native-menu-proof.mjs')
  assert.equal(mainDisplayProofScene('native-interaction').script, 'user-raycast-native-interaction-proof.mjs')
  assert.equal(mainDisplayProofScene('form-keys').script, 'user-raycast-form-keys-proof.mjs')
  assert.equal(mainDisplayProofScene('installation-selection').script, 'user-raycast-installation-proof.mjs')
  assert.equal(mainDisplayProofScene('installation-selection').prepare.name, 'prepareInstallationPreview')
  for (const name of ['', '../entry.mjs', 'third-party']) assert.throws(() => mainDisplayProofScene(name), /offline first-party scene/)
})

test('a separately approved reviewed-command scene reuses the owned display supervisor', () => {
  assert.equal(mainDisplayProofScene('reviewed-command').script, 'user-raycast-reviewed-command-proof.mjs')
})

test('manual native checks have a bounded half hour while automated scenes keep ten minutes', () => {
  assert.equal(mainDisplayProofScene('native-interaction').workMs, 30 * 60 * 1000)
  for (const name of ['command-owner', 'internal-links', 'arguments', 'native-menu', 'reviewed-command', 'form-keys', 'installation-selection']) {
    assert.equal(mainDisplayProofScene(name).workMs ?? 10 * 60 * 1000, 10 * 60 * 1000)
  }
})

test('main-display permission alone cannot prepare reviewed extension execution', () => {
  const result = spawnSync(process.execPath, ['scripts/user-raycast-main-display-proof.mjs', '--main-display-authorized', '--authorization-text=Owned Test', '--authorization-date=2026-10-29', '--scene=reviewed-command'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /separate reviewed runtime approval/)
  assert.equal(result.stdout, '')
})

test('main-display permission alone cannot prepare native interaction', () => {
  const result = spawnSync(process.execPath, ['scripts/user-raycast-main-display-proof.mjs', '--main-display-authorized', '--authorization-text=Owned Test', '--authorization-date=2026-10-29', '--scene=native-interaction'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /separate native interaction approval/)
  assert.equal(result.stdout, '')
})

test('chooser-only mode is limited to the separately approved native-interaction scene', () => {
  const result = spawnSync(process.execPath, ['scripts/user-raycast-main-display-proof.mjs', '--main-display-authorized', '--authorization-text=Owned Test', '--authorization-date=2026-10-29', '--scene=command-owner', '--native-chooser-only'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /native-chooser-only.*native-interaction/u)
  assert.equal(result.stdout, '')
})

test('chooser-only mode does not replace the separate native interaction approval', () => {
  const result = spawnSync(process.execPath, ['scripts/user-raycast-main-display-proof.mjs', '--main-display-authorized', '--authorization-text=Owned Test', '--authorization-date=2026-10-29', '--scene=native-interaction', '--native-chooser-only'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /separate native interaction approval/)
  assert.equal(result.stdout, '')
})

test('authorized main-display proof preserves HOME and isolates Electron and temporary data', () => {
  const original = { HOME: '/Users/fixture', PATH: '/fixture/bin', NODE_OPTIONS: '--inspect', ELECTRON_RUN_AS_NODE: '1', TOCKTEAM_SOURCE_ROOT: '/unrelated', DSH_SOURCE: '/unrelated' }
  const options = { authorized: true, entry: '/tmp/scene/entry.mjs', userData: '/tmp/scene/user-data', temporary: '/tmp/scene/tmp', port: 43210, env: original }
  const spec = mainDisplayLaunchSpec(options)
  assert.deepEqual(spec.args, ['--use-mock-keychain', '--user-data-dir=/tmp/scene/user-data', '--remote-debugging-address=127.0.0.1', '--remote-debugging-port=43210', options.entry])
  assert.equal(spec.env.HOME, original.HOME)
  assert.equal(spec.env.PATH, original.PATH)
  for (const key of ['TMPDIR', 'TMP', 'TEMP']) assert.equal(spec.env[key], options.temporary)
  for (const key of ['NODE_OPTIONS', 'ELECTRON_RUN_AS_NODE', 'TOCKTEAM_SOURCE_ROOT', 'DSH_SOURCE']) assert.equal(spec.env[key], undefined)
  assert.equal(original.NODE_OPTIONS, '--inspect')
})

test('the main-display command refuses an unapproved invocation before preparing an app', () => {
  const result = spawnSync(process.execPath, ['scripts/user-raycast-main-display-proof.mjs'], { cwd: new URL('..', import.meta.url), encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /direct human main-display authorization/)
  assert.equal(result.stdout, '')
})

test('main-display proof rejects absent approval and invalid debug ports before launch', () => {
  const options = { authorized: true, entry: '/tmp/entry.mjs', userData: '/tmp/user-data', temporary: '/tmp/tmp', port: 43210, env: { HOME: '/Users/fixture' } }
  for (const authorized of [undefined, false, 'true']) assert.throws(() => mainDisplayLaunchSpec({ ...options, authorized }), /direct human main-display authorization/)
  for (const port of [0, -1, 65536, 1.5, '43210']) assert.throws(() => mainDisplayLaunchSpec({ ...options, port }), /debug port/)
})
