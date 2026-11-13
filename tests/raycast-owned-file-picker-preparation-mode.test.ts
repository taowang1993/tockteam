import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test from 'node:test'
import { runInNewContext } from 'node:vm'
// @ts-expect-error First-party proof module is JavaScript-only; import it dynamically so its main guard remains in effect.
const proofModule = await import('../scripts/raycast-packaged-desktop-proof.mjs')

type ModeOptions = {
  scene?: string
  foregroundMainDisplayApproved?: unknown
  mainDisplayAuthorized?: unknown
  disposableInstalled?: unknown
  singleInstall?: unknown
  inputRoot?: unknown
  extendedDisplay?: unknown
  prepareOnly?: unknown
  preparedPath?: unknown
  preparedSha256?: unknown
}
type ModeGate = (options?: ModeOptions) => boolean

const exports = proofModule as unknown as Record<string, unknown>
const rawModeGate = exports.assertOwnedFilePickerMode
const assertOwnedFilePickerMode = rawModeGate as ModeGate
const inputRoot = '/private/tmp/raycast-owned-file-picker-inputs.noindex-fixture'
const preparedPath = '/private/tmp/raycast-prepared.noindex/installation.json'
const preparedSha256 = 'a'.repeat(64)
const runtimeMode: ModeOptions = {
  scene: 'owned-file-picker',
  foregroundMainDisplayApproved: true,
  mainDisplayAuthorized: true,
  disposableInstalled: true,
  singleInstall: true,
  inputRoot,
}
const preparationMode: ModeOptions = {
  scene: 'owned-file-picker',
  prepareOnly: true,
  disposableInstalled: true,
  singleInstall: true,
  inputRoot,
}

function assertRejected(options: ModeOptions): void {
  assert.throws(() => assertOwnedFilePickerMode(options))
}

test('proof module exposes the mode gate without invoking its command entry point', () => {
  assert.equal(typeof rawModeGate, 'function')
})

test('existing runtime mode and ordinary scenes keep their current results', () => {
  assert.equal(assertOwnedFilePickerMode(runtimeMode), true)
  assert.equal(assertOwnedFilePickerMode({ scene: 'form-editing' }), false)
  assert.equal(assertOwnedFilePickerMode(), false)
})

test('valid file-only preparation is selected without foreground consent', () => {
  assert.equal(assertOwnedFilePickerMode(preparationMode), true)
})

test('prepareOnly must be boolean and exclusive to the owned FilePicker scene', () => {
  assertRejected({ ...preparationMode, prepareOnly: 'true' })
  assertRejected({ ...preparationMode, prepareOnly: 1 })
  assertRejected({ scene: 'form-editing', prepareOnly: true })
})

test('preparation requires a canonical nonempty input root and both install gates', () => {
  for (const value of [undefined, '', 'relative/input-root', '/private/tmp/../tmp/input-root']) {
    assertRejected({ ...preparationMode, inputRoot: value })
  }
  assertRejected({ ...preparationMode, disposableInstalled: false })
  assertRejected({ ...preparationMode, singleInstall: false })
})

test('preparation rejects foreground or main-display approval', () => {
  assertRejected({ ...preparationMode, foregroundMainDisplayApproved: true })
  assertRejected({ ...preparationMode, mainDisplayAuthorized: true })
  assertRejected({ ...preparationMode, foregroundMainDisplayApproved: true, mainDisplayAuthorized: true })
})

test('prepared runtime reference fields cannot be combined with prepareOnly', () => {
  assertRejected({ ...preparationMode, preparedPath })
  assertRejected({ ...preparationMode, preparedSha256 })
  assertRejected({ ...preparationMode, preparedPath, preparedSha256 })
})

test('valid prepared runtime mode returns the selected-scene result', () => {
  assert.equal(assertOwnedFilePickerMode({
    ...runtimeMode,
    prepareOnly: false,
    preparedPath,
    preparedSha256,
  }), true)
})

test('prepared runtime path and digest must be supplied together', () => {
  assertRejected({ ...runtimeMode, preparedPath })
  assertRejected({ ...runtimeMode, preparedSha256 })
})

test('prepared runtime path must be canonical and absolute', () => {
  for (const path of ['', 'relative/prepared.json', '/private/tmp/../tmp/prepared.json']) {
    assertRejected({ ...runtimeMode, preparedPath: path, preparedSha256 })
  }
})

test('prepared runtime digest must be lowercase hexadecimal with 64 characters', () => {
  for (const digest of ['', 'A'.repeat(64), 'a'.repeat(63), 'g'.repeat(64)]) {
    assertRejected({ ...runtimeMode, preparedPath, preparedSha256: digest })
  }
})

test('prepared runtime fields are exclusive to the owned FilePicker scene', () => {
  assertRejected({ scene: 'form-editing', preparedPath })
  assertRejected({ scene: 'form-editing', preparedSha256 })
  assertRejected({ scene: 'form-editing', preparedPath, preparedSha256 })
})

test('prepared runtime keeps foreground, install, input, and display gates', () => {
  const preparedRuntime = { ...runtimeMode, preparedPath, preparedSha256 }
  for (const key of ['foregroundMainDisplayApproved', 'mainDisplayAuthorized', 'disposableInstalled', 'singleInstall'] as const) {
    assertRejected({ ...preparedRuntime, [key]: false })
  }
  assertRejected({ ...preparedRuntime, inputRoot: undefined })
  assertRejected({ ...preparedRuntime, inputRoot: 'relative/input-root' })
  assertRejected({ ...preparedRuntime, extendedDisplay: 'true' })
})

test('extended display remains boolean and exclusive to the selected scene', () => {
  assert.equal(assertOwnedFilePickerMode({ ...runtimeMode, extendedDisplay: true }), true)
  assertRejected({ ...runtimeMode, extendedDisplay: 'true' })
  assertRejected({ scene: 'form-editing', extendedDisplay: true })
})

test('actual CLI preparation returns before the runtime and retains failure custody', async () => {
  const source = readFileSync(resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
  const begin = source.indexOf('  if(prepareOwnedFilePickerOnly){')
  const end = source.indexOf('  const report={startedAt:', begin)
  assert.ok(begin >= 0 && end > begin)
  assert.ok(source.indexOf('  try{await superviseMainDisplayCapture', end) > end)
  const failure = new Error('Inert preparation failed')
  for (const fail of [false, true]) {
    const calls: string[] = [], notices: Record<string, unknown>[] = []
    const listeners = new Map<string, unknown>(), owned = { held: true }
    const context = {
      prepareOwnedFilePickerOnly: true, AbortController,
      root: '/inert/transition.noindex', profileRoot: '/inert/profile',
      ownedFilePickerInputs: {}, filePickerPreparationBindings: {}, protectedFiles: [],
      pendingOwnedFilePickerSetup: owned, pendingOwnedFilePickerProfileRoot: '/inert/profile',
      process: {
        on: (signal: string, handler: unknown) => { listeners.set(signal, handler) },
        removeListener: (signal: string, handler: unknown) => { assert.equal(listeners.get(signal), handler); listeners.delete(signal) },
      },
      privateInstall: {
        install: async (signal: AbortSignal) => { calls.push('install'); assert.equal(signal.aborted, false); if (fail) throw failure },
        prepareForHandoff: async () => { calls.push('seal'); return { prepared: true } },
      },
      writeOwnedFilePickerPreparation: (options: Record<string, unknown>) => {
        calls.push('publish'); assert.equal(options.root, '/inert/transition.noindex')
        return { path: '/inert/prepared-file-picker.json', sha256: 'a'.repeat(64) }
      },
      console: { log: (value: string) => { notices.push(JSON.parse(value) as Record<string, unknown>) } },
      launchPackaged: () => { calls.push('app'); throw new Error('Preparation reached the app runtime') },
    }
    const execute = () => runInNewContext('(async()=>{' + source.slice(begin, end) + '\nlaunchPackaged()})()', context) as Promise<unknown>
    if (fail) {
      await assert.rejects(execute(), error => error === failure)
      assert.deepEqual(calls, ['install'])
      assert.equal(context.pendingOwnedFilePickerSetup, owned)
    } else {
      await execute()
      assert.deepEqual(calls, ['install', 'seal', 'publish'])
      assert.equal(context.pendingOwnedFilePickerSetup, undefined)
      const prepared = notices.find(notice => notice.phase === 'owned-file-picker-prepared')
      assert.ok(prepared)
      assert.equal(prepared.appSpawned, false)
      assert.equal(prepared.foregroundApprovalAsserted, false)
      assert.equal(prepared.nativeAcceptance, false)
      assert.equal(prepared.checksPassed, false)
    }
    assert.equal(listeners.size, 0)
  }
})

test('actual runtime CLI adopts a prepared copy without repeating installation', async () => {
  const source = readFileSync(resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
  const begin = source.indexOf('    if(privateInstall){\n      if(privateInstall.adoptedPreparedCopy)')
  const end = source.indexOf('    if(systemUrlPermissionOnly){', begin)
  assert.ok(begin >= 0 && end > begin)
  for (const adoptedPreparedCopy of [false, true]) {
    let copies = 0
    const report = { privateInstallation: { transactions: [] as Record<string, unknown>[] } }
    await runInNewContext('(async()=>{' + source.slice(begin, end) + '})()', {
      privateInstall: { adoptedPreparedCopy, install: async () => { copies++; return { destination: '/inert/app' } } },
      signal: new AbortController().signal, phase: () => {}, report,
      runtimeApp: '/inert/app', asarSha256: 'a'.repeat(64), nativePath: '/inert/menu-native.node', nativeSha256: 'b'.repeat(64),
      fileHash: () => 'b'.repeat(64), assert,
    })
    assert.equal(copies, adoptedPreparedCopy ? 0 : 1)
    assert.equal(report.privateInstallation.transactions[0]?.phase, adoptedPreparedCopy ? 'prepared-adoption' : 'initial')
  }
})

test('runtime ownership receipt preserves the original preparation receipt', async t => {
  // @ts-expect-error First-party JavaScript ownership helper.
  const { createOwnedFilePickerSetupOwnership } = await import('../scripts/raycast-owned-file-picker-setup.mjs')
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const producer = createOwnedFilePickerSetupOwnership({ root })
  producer.publish()
  const before = readFileSync(producer.receiptPath)
  const consumer = createOwnedFilePickerSetupOwnership({ root, receiptName: 'runtime-prelaunch-ownership.json' })
  consumer.publish()
  assert.notEqual(consumer.receiptPath, producer.receiptPath)
  assert.deepEqual(readFileSync(producer.receiptPath), before)
  assert.equal(consumer.receiptPath, join(root, 'runtime-prelaunch-ownership.json'))
  assert.throws(() => createOwnedFilePickerSetupOwnership({ root, receiptName: '../outside.json' }))
})
