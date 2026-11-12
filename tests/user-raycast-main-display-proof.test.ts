import assert from 'node:assert/strict'
import test from 'node:test'
import { spawnSync } from 'node:child_process'

// @ts-expect-error First-party reusable JavaScript proof supervisor.
const { mainDisplayLaunchSpec, mainDisplayProofScene } = await import('../scripts/user-raycast-main-display-proof.mjs')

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
