import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  chmodSync,
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { cp } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import test, { type TestContext } from 'node:test'
// @ts-expect-error First-party JavaScript module is staged separately; dynamic import keeps missing APIs observable.
const preparationModule = await import('../scripts/raycast-owned-file-picker-preparation.mjs').catch(error => {
  if (error && typeof error === 'object' && 'code' in error && error.code === 'ERR_MODULE_NOT_FOUND') return {}
  throw error
})
// @ts-expect-error Existing first-party private installer.
import * as privateInstallModule from '../scripts/raycast-private-installation.mjs'
// Existing first-party Mac bundle validator.
import { validateMacBundle } from '../scripts/install-mac.mjs'
// @ts-expect-error Existing first-party bundle fingerprint.
import { fingerprintMacBundle } from '../scripts/raycast-private-bundle.mjs'

const repo = resolve(import.meta.dirname, '..')
type ProtectedFile = { path: string; sha256: string }
type InputSnapshot = { files: { path: string; sha256: string }[] }
type NativeObserverIdentity = {
  dev: string
  ino: string
  uid: string
  mode: string
  size: string
  mtimeNs: string
  ctimeNs: string
}
type NativeObserver = { path: string; bytes: number; sha256: string; identity: NativeObserverIdentity }
type Inputs = {
  id: 'owned-file-picker-proof'
  command: 'check-files'
  digest: '9fff0a3d830a2a143bdfd76ff9286164aedea300efdc894c08f189ae333ebab4'
  sourceRoot: string
  source: InputSnapshot
  staged: { id: string; sha256: string }
}
type Bindings = {
  sourceRevision: string
  packageProof: { path: string; sha256: string }
  playwrightModule: null
  extendedDisplay: true
  home: '/Users/taowang'
  node: string
  nativeTimeout?: true
  nativeInterruption?: 'owner-close' | 'replacement' | 'both'
  nativeObserver?: NativeObserver
}
type InstallationReference = {
  schema: 'private-mac-installation-prepared-reference/v1'
  path: string
  sha256: string
  identity: Record<string, number>
}
type WriteOptions = {
  root: string
  profileRoot: string
  inputs: Inputs
  installationReference: InstallationReference
  bindings: Bindings
  protectedFiles: ProtectedFile[]
}
type ReadOptions = {
  path: string
  sha256: string
  bindings: Bindings
  inputRoot: string
  inputSnapshot: InputSnapshot
  protectedPaths: string[]
}
type ManifestReference = { path: string; sha256: string }
type FilePickerEnvelope = {
  root: string
  profileRoot: string
  inputs: Inputs
  installationReference: InstallationReference
  bindings: Bindings
  protectedFiles: ProtectedFile[]
}
type Writer = (options: WriteOptions) => ManifestReference
type Reader = (options: ReadOptions) => FilePickerEnvelope

type PrivateInstallation = {
  root: string
  destination: string
  install(): Promise<{ backup?: string }>
  prepareForHandoff(): Promise<InstallationReference>
}
type CreatePrivateInstallation = (options: {
  root: string
  source: string
  asarSha256: string
  bundle: { schemaVersion: number; sha256: string; files: number; directories: number; symlinks: number; bytes: number }
  validateBundle: (path: string) => Promise<void>
  copyBundle: (source: string, pending: string) => Promise<void>
}) => PrivateInstallation

const preparationExports = preparationModule as Record<string, unknown>
const rawWriter = preparationExports.writeOwnedFilePickerPreparation
const rawReader = preparationExports.readOwnedFilePickerPreparation
const installationExports = privateInstallModule as unknown as Record<string, unknown>
const createPrivateMacInstallation = installationExports.createPrivateMacInstallation as CreatePrivateInstallation

function writer(): Writer {
  assert.equal(typeof rawWriter, 'function', 'Preparation module exports writeOwnedFilePickerPreparation')
  if (typeof rawWriter !== 'function') throw new Error('Preparation writer API is missing')
  return rawWriter as Writer
}

function reader(): Reader {
  assert.equal(typeof rawReader, 'function', 'Preparation module exports readOwnedFilePickerPreparation')
  if (typeof rawReader !== 'function') throw new Error('Preparation reader API is missing')
  return rawReader as Reader
}

function sha256(bytes: string | Buffer): string {
  return createHash('sha256').update(bytes).digest('hex')
}

function preservationSlot(t: TestContext): string {
  const path = mkdtempSync(join(tmpdir(), 'raycast-preparation-preserved.noindex-'))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  return path
}

function makeFixture(t: TestContext) {
  const outer = mkdtempSync(join(repo, '.cache/raycast-installed-proof.noindex-'))
  const sourceApp = join(outer, 'source.app')
  const profileRoot = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const inputRoot = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-owned-file-picker-inputs.noindex-')))
  mkdirSync(join(profileRoot, 'user-data'), { mode: 0o700 })
  t.after(() => {
    rmSync(outer, { recursive: true, force: true })
    rmSync(profileRoot, { recursive: true, force: true })
    rmSync(inputRoot, { recursive: true, force: true })
  })
  for (const [path, bytes] of [
    ['Contents/MacOS/TockTeam Desktop', 'Inert Executable Fixture'],
    ['Contents/Frameworks/Electron Framework.framework/Electron Framework', 'Inert Framework Fixture'],
    ['Contents/Resources/app.asar', 'Inert ASAR Fixture'],
  ] as const) {
    const absolute = join(sourceApp, path)
    mkdirSync(resolve(absolute, '..'), { recursive: true })
    writeFileSync(absolute, bytes, { flag: 'wx' })
  }
  const sourceAsar = join(sourceApp, 'Contents/Resources/app.asar')
  const asarSha256 = sha256(readFileSync(sourceAsar))
  const bundle = fingerprintMacBundle(sourceApp) as {
    schemaVersion: number; sha256: string; files: number; directories: number; symlinks: number; bytes: number
  }
  const copyCount = { value: 0 }
  const producer = createPrivateMacInstallation({
    root: outer,
    source: sourceApp,
    asarSha256,
    bundle,
    validateBundle: (path: string) => validateMacBundle(path, { verifySignature: false }),
    copyBundle: async (from: string, pending: string) => {
      copyCount.value += 1
      await cp(from, pending, { recursive: true, dereference: false, force: false, errorOnExist: true })
    },
  })
  return { outer, sourceApp, sourceAsar, profileRoot, inputRoot, producer, copyCount }
}

async function prepareFixture(t: TestContext) {
  const fixture = makeFixture(t)
  const installResult = await fixture.producer.install()
  assert.equal(installResult.backup, undefined)
  const installationReference = await fixture.producer.prepareForHandoff()
  const root = fixture.producer.root
  const commandRoot = join(root, 'first-party-command')
  const unpublished = join(root, 'unpublished')
  mkdirSync(commandRoot, { mode: 0o700 })
  mkdirSync(unpublished, { mode: 0o700 })
  assert.deepEqual(readdirSync(unpublished), [])
  const fixtureFile = join(commandRoot, 'fixture.json')
  const fixtureBytes = '{"fixture":"owned-command"}'
  writeFileSync(fixtureFile, fixtureBytes, { mode: 0o600, flag: 'wx' })
  writeFileSync(join(commandRoot, 'command.json'), '{"command":"check-files"}', { mode: 0o600, flag: 'wx' })
  const profileFile = join(fixture.profileRoot, 'skin-state.json')
  writeFileSync(profileFile, '{"skin":"fixture"}', { mode: 0o600, flag: 'wx' })
  const sampleInput = join(fixture.inputRoot, 'input.json')
  const sampleBytes = '{"id":"sample-input"}'
  writeFileSync(sampleInput, sampleBytes, { mode: 0o600, flag: 'wx' })
  const inputs: Inputs = {
    id: 'owned-file-picker-proof',
    command: 'check-files',
    digest: '9fff0a3d830a2a143bdfd76ff9286164aedea300efdc894c08f189ae333ebab4',
    sourceRoot: fixture.inputRoot,
    source: { files: [{ path: 'input.json', sha256: sha256(sampleBytes) }] },
    staged: { id: 'staged-input', sha256: sha256('{"id":"staged-input"}') },
  }
  const protectedFiles: ProtectedFile[] = [{ path: fixture.sourceAsar, sha256: sha256(readFileSync(fixture.sourceAsar)) }]
  const protectedListPath = join(root, 'protected-files.json')
  writeFileSync(protectedListPath, JSON.stringify(protectedFiles) + '\n', { mode: 0o600, flag: 'wx' })
  const bindings: Bindings = {
    sourceRevision: 'a'.repeat(40),
    packageProof: { path: '/private/tmp/raycast-package-proof.json', sha256: 'b'.repeat(64) },
    playwrightModule: null,
    extendedDisplay: true,
    home: '/Users/taowang',
    node: process.execPath,
  }
  const writeOptions: WriteOptions = { root, profileRoot: fixture.profileRoot, inputs, installationReference, bindings, protectedFiles }
  const readOptions = (overrides: Partial<ReadOptions> = {}): ReadOptions => ({
    path: join(root, 'prepared-file-picker.json'),
    sha256: '',
    bindings,
    inputRoot: inputs.sourceRoot,
    inputSnapshot: inputs.source,
    protectedPaths: protectedFiles.map(file => file.path),
    ...overrides,
  })
  const writePrepared = (): ManifestReference => writer()(writeOptions)
  return {
    ...fixture,
    root,
    commandRoot,
    fixtureFile,
    fixtureBytes,
    unpublished,
    profileFile,
    sampleInput,
    inputs,
    protectedFiles,
    protectedListPath,
    installationReference,
    bindings,
    writeOptions,
    readOptions,
    writePrepared,
  }
}

function nativeObserverBindings(fixture: Awaited<ReturnType<typeof prepareFixture>>) {
  const path = join(fixture.root, 'native-menu-observer.node')
  const bytes = Buffer.from('Inert Native Observer Fixture')
  writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' })
  const stat = lstatSync(path, { bigint: true })
  const observer: NativeObserver = {
    path,
    bytes: bytes.length,
    sha256: sha256(bytes),
    identity: {
      dev: stat.dev.toString(),
      ino: stat.ino.toString(),
      uid: stat.uid.toString(),
      mode: stat.mode.toString(),
      size: stat.size.toString(),
      mtimeNs: stat.mtimeNs.toString(),
      ctimeNs: stat.ctimeNs.toString(),
    },
  }
  return { path, bytes, observer, bindings: { ...fixture.bindings, nativeTimeout: true, nativeObserver: observer } satisfies Bindings }
}

function nativeInterruptionBindings(fixture: Awaited<ReturnType<typeof prepareFixture>>, nativeInterruption: 'owner-close' | 'replacement' | 'both') {
  const native = nativeObserverBindings(fixture)
  const { nativeTimeout: _timeout, ...base } = native.bindings
  return { ...native, bindings: { ...base, nativeInterruption } satisfies Bindings }
}

function assertManifestReference(reference: ManifestReference, root: string): void {
  assert.deepEqual(Object.keys(reference).sort(), ['path', 'sha256'])
  assert.equal(reference.path, join(root, 'prepared-file-picker.json'))
  assert.equal(resolve(reference.path), reference.path)
  assert.match(reference.sha256, /^[a-f0-9]{64}$/u)
  const bytes = readFileSync(reference.path)
  const stat = lstatSync(reference.path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid?.())
  assert.equal(stat.nlink, 1)
  assert.equal(stat.mode & 0o777, 0o600)
  assert.ok(bytes.length > 0 && bytes.length <= 256 * 1024)
  assert.equal(sha256(bytes), reference.sha256)
  const manifest: unknown = JSON.parse(bytes.toString('utf8'))
  assert.ok(manifest && typeof manifest === 'object' && !Array.isArray(manifest))
  assert.ok(Object.hasOwn(manifest, 'schema') || Object.hasOwn(manifest, 'version') || Object.hasOwn(manifest, 'schemaVersion'))
}

function assertEnvelope(actual: FilePickerEnvelope, expected: ReturnType<typeof prepareFixture> extends Promise<infer T> ? T : never): void {
  assert.equal(actual.root, expected.root)
  assert.equal(actual.profileRoot, expected.profileRoot)
  assert.deepEqual(actual.inputs, expected.inputs)
  assert.deepEqual(actual.installationReference, expected.installationReference)
  assert.deepEqual(actual.bindings, expected.bindings)
  assert.deepEqual(actual.protectedFiles, expected.protectedFiles)
}

function readPrepared(fixture: Awaited<ReturnType<typeof prepareFixture>>, reference: ManifestReference): FilePickerEnvelope {
  return reader()({ ...fixture.readOptions(), ...reference })
}

test('preparation module exposes writer and reader without named-export import failure', () => {
  assert.equal(typeof rawWriter, 'function')
  assert.equal(typeof rawReader, 'function')
})

test('writer and repeatable reader round-trip the inert prepared installation without claiming or recopying', async t => {
  const fixture = await prepareFixture(t)
  const destination = fixture.producer.destination
  const installedBefore = lstatSync(destination)
  const protectedBefore = readFileSync(fixture.sourceAsar)
  const reference = fixture.writePrepared()
  assertManifestReference(reference, fixture.root)
  assert.equal(fixture.copyCount.value, 1)
  assert.deepEqual(readFileSync(fixture.sourceAsar), protectedBefore, 'Protected source bytes remain untouched')
  assert.equal(existsSync(join(fixture.root, 'prepared-installation.claimed')), false, 'Writing the envelope does not claim installation consent')
  const first = readPrepared(fixture, reference)
  const second = readPrepared(fixture, reference)
  assertEnvelope(first, fixture)
  assert.deepEqual(second, first, 'Reader can repeat before a later adoption step')
  assert.equal(lstatSync(destination).ino, installedBefore.ino, 'Preparation does not recopy or replace the app')
  assert.equal(fixture.copyCount.value, 1)
})

test('native timeout preparation bindings round-trip the inert observer file', async t => {
  const fixture = await prepareFixture(t)
  const native = nativeObserverBindings(fixture)
  const bindings = native.bindings
  assert.equal(bindings.nativeObserver?.identity.size, String(native.bytes.length))

  const reference = writer()({ ...fixture.writeOptions, bindings })
  assertManifestReference(reference, fixture.root)
  const actual = reader()({ ...fixture.readOptions({ bindings }), ...reference })
  assert.equal(actual.root, fixture.root)
  assert.deepEqual(actual.bindings, bindings)
  assert.deepEqual(readFileSync(native.path), native.bytes)
})

test('native interruption preparation bindings round-trip all inert observer variants', async t => {
  for (const nativeInterruption of ['owner-close', 'replacement', 'both'] as const) await t.test(nativeInterruption, async t => {
    const fixture = await prepareFixture(t)
    const native = nativeInterruptionBindings(fixture, nativeInterruption)
    const reference = writer()({ ...fixture.writeOptions, bindings: native.bindings })
    assertManifestReference(reference, fixture.root)
    const actual = reader()({ ...fixture.readOptions({ bindings: native.bindings }), ...reference })
    assert.equal(actual.root, fixture.root)
    assert.deepEqual(actual.bindings, native.bindings)
    assert.deepEqual(readFileSync(native.path), native.bytes, 'The observer fixture stays inert data')
  })
})

test('writer rejects incomplete, malformed, conflicting, or stray native interruption bindings', async t => {
  const cases: { name: string; alter: (bindings: Bindings) => Bindings }[] = [
    {
      name: 'native interruption with omitted observer',
      alter: bindings => {
        const { nativeObserver: _observer, ...rest } = bindings
        return rest
      },
    },
    {
      name: 'observer without native interruption',
      alter: bindings => {
        const { nativeInterruption: _interruption, ...rest } = bindings
        return rest
      },
    },
    {
      name: 'false native interruption marker',
      alter: bindings => ({ ...bindings, nativeInterruption: false } as unknown as Bindings),
    },
    {
      name: 'empty native interruption marker',
      alter: bindings => ({ ...bindings, nativeInterruption: '' } as unknown as Bindings),
    },
    {
      name: 'unknown native interruption marker',
      alter: bindings => ({ ...bindings, nativeInterruption: 'close' } as unknown as Bindings),
    },
    {
      name: 'timeout and interruption markers together',
      alter: bindings => ({ ...bindings, nativeTimeout: true }),
    },
    {
      name: 'unexpected interruption binding field',
      alter: bindings => ({ ...bindings, unexpectedNativeBinding: true } as unknown as Bindings),
    },
    {
      name: 'native interruption reuses strict observer digest validation',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, sha256: 'A'.repeat(64) } }),
    },
  ]

  for (const scenario of cases) {
    await t.test(scenario.name, async t => {
      const fixture = await prepareFixture(t)
      const native = nativeInterruptionBindings(fixture, 'owner-close')
      const bindings = scenario.alter(native.bindings)
      assert.throws(() => writer()({ ...fixture.writeOptions, bindings }))
    })
  }
})

test('writer rejects incomplete, malformed, false, or stray native timeout preparation bindings', async t => {
  const cases: { name: string; alter: (bindings: Bindings) => Bindings }[] = [
    {
      name: 'native timeout with omitted observer',
      alter: bindings => {
        const { nativeObserver: _observer, ...rest } = bindings
        return rest
      },
    },
    {
      name: 'observer without native timeout',
      alter: bindings => {
        const { nativeTimeout: _timeout, ...rest } = bindings
        return rest
      },
    },
    {
      name: 'false timeout marker',
      alter: bindings => {
        const { nativeObserver: _observer, ...rest } = bindings
        return { ...rest, nativeTimeout: false } as unknown as Bindings
      },
    },
    {
      name: 'unexpected binding field',
      alter: bindings => ({ ...bindings, unexpectedNativeBinding: true } as unknown as Bindings),
    },
    {
      name: 'observer with a different basename',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, path: `${bindings.nativeObserver!.path}.bad` } }),
    },
    {
      name: 'observer path is not absolute',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, path: 'native-menu-observer.node' } }),
    },
    {
      name: 'observer byte count is zero',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, bytes: 0 } }),
    },
    {
      name: 'observer byte count exceeds eight MiB',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, bytes: 8 * 1024 * 1024 + 1 } }),
    },
    {
      name: 'observer digest is not lowercase hexadecimal SHA-256',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, sha256: 'A'.repeat(64) } }),
    },
    {
      name: 'observer identity is missing a required key',
      alter: bindings => {
        const { ctimeNs: _ctimeNs, ...identity } = bindings.nativeObserver!.identity
        return { ...bindings, nativeObserver: { ...bindings.nativeObserver!, identity } as NativeObserver }
      },
    },
    {
      name: 'observer identity contains a non-unsigned decimal value',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, identity: { ...bindings.nativeObserver!.identity, mtimeNs: '-1' } } }),
    },
    {
      name: 'observer identity value is not a string',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, identity: { ...bindings.nativeObserver!.identity, mtimeNs: 1 as unknown as string } } }),
    },
    {
      name: 'observer identity byte size differs from the byte count',
      alter: bindings => ({ ...bindings, nativeObserver: { ...bindings.nativeObserver!, identity: { ...bindings.nativeObserver!.identity, size: '1' } } }),
    },
  ]

  for (const scenario of cases) {
    await t.test(scenario.name, async t => {
      const fixture = await prepareFixture(t)
      const native = nativeObserverBindings(fixture)
      const bindings = scenario.alter(native.bindings)
      assert.throws(() => writer()({ ...fixture.writeOptions, bindings }))
    })
  }
})

test('reader rejects changed native observer bindings after preparation', async t => {
  const fixture = await prepareFixture(t)
  const native = nativeObserverBindings(fixture)
  const reference = writer()({ ...fixture.writeOptions, bindings: native.bindings })
  const changedBindings: Bindings = {
    ...native.bindings,
    nativeObserver: { ...native.observer, sha256: '0'.repeat(64) },
  }
  assert.throws(() => reader()({ ...fixture.readOptions({ bindings: changedBindings }), ...reference }))
})

test('reader rejects a wrong digest, binding, input root, or source snapshot', async t => {
  const fixture = await prepareFixture(t)
  const reference = fixture.writePrepared()
  assert.throws(() => readPrepared(fixture, { ...reference, sha256: '0'.repeat(64) }))
  assert.throws(() => reader()({ ...fixture.readOptions(), ...reference, bindings: { ...fixture.bindings, sourceRevision: 'c'.repeat(40) } }))
  assert.throws(() => reader()({ ...fixture.readOptions(), ...reference, inputRoot: fixture.profileRoot }))
  assert.throws(() => reader()({ ...fixture.readOptions(), ...reference, inputSnapshot: { files: [] } }))
})

test('reader rejects a changed protected path inventory and a changed protected file', async t => {
  const fixture = await prepareFixture(t)
  const reference = fixture.writePrepared()
  const extraProtected = join(fixture.outer, 'extra-protected.json')
  writeFileSync(extraProtected, '{"owned":"fixture"}', { mode: 0o600, flag: 'wx' })
  assert.throws(() => reader()({ ...fixture.readOptions(), ...reference, protectedPaths: [...fixture.protectedFiles.map(file => file.path), extraProtected] }))
  writeFileSync(fixture.sourceAsar, 'Changed protected source bytes')
  assert.throws(() => readPrepared(fixture, reference))
})

test('reader detects profile and first-party fixture byte changes', async t => {
  await t.test('profile bytes changed', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    writeFileSync(fixture.profileFile, '{"skin":"changed"}')
    assert.throws(() => readPrepared(fixture, reference))
  })
  await t.test('fixture bytes changed', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    writeFileSync(fixture.fixtureFile, '{"fixture":"changed"}')
    assert.throws(() => readPrepared(fixture, reference))
  })
})

test('reader detects byte-identical profile or fixture replacement by inode', async t => {
  await t.test('profile replacement', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    const preserved = join(preservationSlot(t), 'profile-original.json')
    renameSync(fixture.profileFile, preserved)
    writeFileSync(fixture.profileFile, '{"skin":"fixture"}', { mode: 0o600, flag: 'wx' })
    assert.equal(readFileSync(preserved, 'utf8'), '{"skin":"fixture"}')
    assert.throws(() => readPrepared(fixture, reference))
  })
  await t.test('fixture replacement', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    const preserved = join(preservationSlot(t), 'fixture-original.json')
    renameSync(fixture.fixtureFile, preserved)
    writeFileSync(fixture.fixtureFile, fixture.fixtureBytes, { mode: 0o600, flag: 'wx' })
    assert.equal(readFileSync(preserved, 'utf8'), fixture.fixtureBytes)
    assert.throws(() => readPrepared(fixture, reference))
  })
})

test('reader refuses a foreign output entry and preserves its sentinel', async t => {
  const fixture = await prepareFixture(t)
  const reference = fixture.writePrepared()
  const sentinel = join(fixture.unpublished, 'fixture-owned-sentinel.txt')
  writeFileSync(sentinel, 'Keep unpublished sentinel', { mode: 0o600, flag: 'wx' })
  assert.throws(() => readPrepared(fixture, reference))
  assert.equal(readFileSync(sentinel, 'utf8'), 'Keep unpublished sentinel')
})

test('reader rejects a replaced, symlinked, hard-linked, or oversized manifest', async t => {
  await t.test('manifest replaced with different bytes', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    const preserved = join(preservationSlot(t), 'manifest-original.json')
    renameSync(reference.path, preserved)
    writeFileSync(reference.path, '{"replacement":true}\n', { mode: 0o600, flag: 'wx' })
    assert.equal(existsSync(preserved), true)
    assert.throws(() => readPrepared(fixture, reference))
  })
  await t.test('byte-identical manifest replacement', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    const bytes = readFileSync(reference.path)
    const preserved = join(preservationSlot(t), 'manifest-original.json')
    renameSync(reference.path, preserved)
    writeFileSync(reference.path, bytes, { mode: 0o600, flag: 'wx' })
    assert.deepEqual(readFileSync(preserved), bytes)
    // This API binds immutable JSON by digest; the low-level installation reference
    // separately binds the owned directory and app identities.
    assertEnvelope(readPrepared(fixture, reference), fixture)
  })
  await t.test('manifest symlink', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    const preserved = join(preservationSlot(t), 'manifest-original.json')
    renameSync(reference.path, preserved)
    symlinkSync(preserved, reference.path)
    assert.throws(() => readPrepared(fixture, reference))
    assert.equal(existsSync(preserved), true)
  })
  await t.test('manifest hard link', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    const alias = join(fixture.outer, 'manifest-fixture-owned-link')
    assert.equal(existsSync(alias), false)
    linkSync(reference.path, alias)
    assert.throws(() => readPrepared(fixture, reference))
    assert.equal(existsSync(alias), true)
  })
  await t.test('manifest mode changed to non-private', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    chmodSync(reference.path, 0o644)
    assert.throws(() => readPrepared(fixture, reference))
  })
  await t.test('oversized manifest', async t => {
    const fixture = await prepareFixture(t)
    const reference = fixture.writePrepared()
    const preserved = join(preservationSlot(t), 'manifest-original.json')
    renameSync(reference.path, preserved)
    writeFileSync(reference.path, Buffer.alloc(2 * 1024 * 1024, 0x78), { mode: 0o600, flag: 'wx' })
    const refreshed = { ...reference, sha256: sha256(readFileSync(reference.path)) }
    assert.throws(() => readPrepared(fixture, refreshed))
  })
})

test('reader rejects an unknown manifest field even when the caller refreshes its digest', async t => {
  const fixture = await prepareFixture(t)
  const reference = fixture.writePrepared()
  const current: unknown = JSON.parse(readFileSync(reference.path, 'utf8'))
  assert.ok(current && typeof current === 'object' && !Array.isArray(current))
  const preserved = join(preservationSlot(t), 'manifest-original.json')
  renameSync(reference.path, preserved)
  writeFileSync(reference.path, JSON.stringify({ ...(current as Record<string, unknown>), unexpected: true }) + '\n', { mode: 0o600, flag: 'wx' })
  const refreshed = { ...reference, sha256: sha256(readFileSync(reference.path)) }
  assert.throws(() => readPrepared(fixture, refreshed), /Unknown|fields/iu)
})
