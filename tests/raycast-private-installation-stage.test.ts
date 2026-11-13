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
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { cp } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'
// @ts-expect-error First-party JavaScript helper; namespace import keeps the proposed API absence observable.
import * as privateInstallationModule from '../scripts/raycast-private-installation.mjs'
// First-party JavaScript installer.
import { validateMacBundle } from '../scripts/install-mac.mjs'
// @ts-expect-error First-party JavaScript bundle seal.
import { fingerprintMacBundle } from '../scripts/raycast-private-bundle.mjs'

const repo = resolve(import.meta.dirname, '..')
type BundleSeal = { schemaVersion: number; sha256: string; files: number; directories: number; symlinks: number; bytes: number }
type PreparedReference = {
  schema: 'private-mac-installation-prepared-reference/v1'
  path: string
  sha256: string
  identity: { dev: number; ino: number; uid: number; mode: number; size: number; mtimeMs: number; ctimeMs: number }
}
type InstallOptions = {
  root: string
  source: string
  asarSha256: string
  bundle?: BundleSeal
  validateBundle: (path: string) => Promise<void> | void
  copyBundle?: (source: string, pending: string) => Promise<void>
}
type Installation = {
  installationRoot: string
  root: string
  destination: string
  backupDirectory: string
  adoptedPreparedCopy?: boolean
  install(signal?: AbortSignal): Promise<{ backup?: string; destination: string }>
  prepareForHandoff?: (signal?: AbortSignal) => Promise<PreparedReference>
  forceRollback(signal?: AbortSignal): Promise<unknown>
  removeOwnedCopies(): Promise<unknown>
}
type CreateInstallation = (options: InstallOptions) => Installation
type AdoptInstallation = (options: InstallOptions & { prepared: unknown }) => Promise<Installation>

const api = privateInstallationModule as unknown as Record<string, unknown>
const createPrivateMacInstallation = api.createPrivateMacInstallation as CreateInstallation
const rawAdopt = api.adoptPrivateMacInstallation

function requirePrepare(installation: Installation): (signal?: AbortSignal) => Promise<PreparedReference> {
  assert.equal(typeof installation.prepareForHandoff, 'function', 'Producer exposes prepareForHandoff')
  if (typeof installation.prepareForHandoff !== 'function') throw new Error('prepareForHandoff API is missing')
  return installation.prepareForHandoff.bind(installation)
}

function requireAdopt(): AdoptInstallation {
  assert.equal(typeof rawAdopt, 'function', 'Private installation module exposes adoptPrivateMacInstallation')
  if (typeof rawAdopt !== 'function') throw new Error('adoptPrivateMacInstallation API is missing')
  return rawAdopt as AdoptInstallation
}

function privateMacFixture(t: TestContext, options: { withBundle?: boolean; countCopies?: { value: number } } = {}) {
  const root = mkdtempSync(join(repo, '.cache/raycast-installed-proof.noindex-'))
  const source = join(root, 'source.app')
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const file of [
    'Contents/MacOS/TockTeam Desktop',
    'Contents/Frameworks/Electron Framework.framework/Electron Framework',
    'Contents/Resources/app.asar',
  ]) {
    const path = join(source, file)
    mkdirSync(resolve(path, '..'), { recursive: true })
    writeFileSync(path, 'Inert Signed-Payload Fixture', { flag: 'wx' })
  }
  const asarSha256 = createHash('sha256')
    .update(readFileSync(join(source, 'Contents/Resources/app.asar')))
    .digest('hex')
  const bundle = fingerprintMacBundle(source) as BundleSeal
  const validateBundle = (path: string): Promise<void> => validateMacBundle(path, { verifySignature: false })
  const optionsFor = (includeBundle = options.withBundle !== false): InstallOptions => ({
    root,
    source,
    asarSha256,
    ...(includeBundle ? { bundle } : {}),
    validateBundle,
    ...(options.countCopies ? {
      copyBundle: async (from: string, pending: string) => {
        options.countCopies!.value += 1
        await cp(from, pending, { recursive: true, force: false, errorOnExist: true })
      },
    } : {}),
  })
  const create = (includeBundle = options.withBundle !== false): Installation =>
    createPrivateMacInstallation(optionsFor(includeBundle))
  const adopt = (prepared: unknown): Promise<Installation> => requireAdopt()({ ...optionsFor(true), prepared })
  return { root, source, asarSha256, bundle, optionsFor, create, adopt }
}

async function prepare(installation: Installation, signal?: AbortSignal): Promise<PreparedReference> {
  return requirePrepare(installation)(signal)
}

function roundTrip<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function assertPreparedReference(reference: PreparedReference, transitionRoot: string): void {
  assert.deepEqual(Object.keys(reference).sort(), ['identity', 'path', 'schema', 'sha256'])
  assert.equal(reference.schema, 'private-mac-installation-prepared-reference/v1')
  assert.equal(resolve(reference.path), reference.path)
  assert.ok(reference.path.startsWith(transitionRoot + '/'), 'Prepared state is inside the existing transition root')
  assert.match(reference.sha256, /^[a-f0-9]{64}$/u)
  assert.deepEqual(Object.keys(reference.identity).sort(), ['ctimeMs', 'dev', 'ino', 'mode', 'mtimeMs', 'size', 'uid'])
  const bytes = readFileSync(reference.path)
  const stat = lstatSync(reference.path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(stat.nlink, 1, 'Prepared state has no hard links')
  assert.equal(stat.uid, process.getuid?.())
  assert.equal(stat.mode & 0o777, 0o600)
  assert.ok(bytes.length > 0 && bytes.length <= 256 * 1024, 'Prepared state JSON is bounded')
  assert.equal(createHash('sha256').update(bytes).digest('hex'), reference.sha256)
  assert.deepEqual(reference.identity, {
    dev: stat.dev,
    ino: stat.ino,
    uid: stat.uid,
    mode: stat.mode,
    size: stat.size,
    mtimeMs: stat.mtimeMs,
    ctimeMs: stat.ctimeMs,
  })
  const state: unknown = JSON.parse(bytes.toString('utf8'))
  assert.ok(state && typeof state === 'object' && !Array.isArray(state), 'Prepared state is JSON object data')
  const stateObject = state as Record<string, unknown>
  assert.ok(['schema', 'schemaVersion', 'version'].some(key => Object.hasOwn(stateObject, key)), 'Prepared state is versioned')
}

function referenceWithCurrentFileIdentity(reference: PreparedReference): PreparedReference {
  const bytes = readFileSync(reference.path)
  const stat = lstatSync(reference.path)
  return {
    ...reference,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    identity: {
      dev: stat.dev,
      ino: stat.ino,
      uid: stat.uid,
      mode: stat.mode,
      size: stat.size,
      mtimeMs: stat.mtimeMs,
      ctimeMs: stat.ctimeMs,
    },
  }
}

async function installedAndPrepared(t: TestContext, options: { withBundle?: boolean; countCopies?: { value: number } } = {}) {
  const fixture = privateMacFixture(t, options)
  const installation = fixture.create()
  const installed = await installation.install()
  assert.equal(installed.backup, undefined)
  assert.deepEqual(readdirSync(installation.backupDirectory), [], 'Single-copy producer has no backups')
  const prepared = await prepare(installation)
  assertPreparedReference(prepared, installation.root)
  return { fixture, installation, prepared }
}

test('private installation handoff APIs are present without a missing named-export import failure', t => {
  const fixture = privateMacFixture(t)
  const installation = fixture.create()
  assert.equal(typeof createPrivateMacInstallation, 'function')
  assert.equal(typeof installation.prepareForHandoff, 'function', 'Producer exposes the intended handoff API')
  assert.equal(typeof rawAdopt, 'function', 'Module exposes the intended adoption API')
})

test('prepared installation survives JSON round-trip, adoption, and owned cleanup without recopying', async t => {
  const copies = { value: 0 }
  const fixture = privateMacFixture(t, { countCopies: copies })
  const installation = fixture.create()
  await installation.install()
  assert.deepEqual(readdirSync(installation.backupDirectory), [])
  const profileDirectory = join(installation.root, 'user-data')
  mkdirSync(profileDirectory)
  const profile = join(profileDirectory, 'keep.json')
  writeFileSync(profile, '{"Keep":"Private Profile"}', { flag: 'wx' })
  const prepared = await prepare(installation)
  assertPreparedReference(prepared, installation.root)
  const sourceBefore = lstatSync(fixture.source)
  const destinationBefore = lstatSync(installation.destination)
  const adopted = await fixture.adopt(roundTrip(prepared))
  assert.equal(adopted.adoptedPreparedCopy, true)
  assert.equal(lstatSync(adopted.destination).dev, destinationBefore.dev)
  assert.equal(lstatSync(adopted.destination).ino, destinationBefore.ino, 'Adoption claims the existing copy in place')
  assert.equal(copies.value, 1, 'Adoption does not copy the app again')
  assert.deepEqual(fingerprintMacBundle(adopted.destination), fixture.bundle)
  await adopted.removeOwnedCopies()
  assert.equal(existsSync(adopted.destination), false)
  assert.deepEqual(readdirSync(adopted.backupDirectory), [])
  assert.equal(readFileSync(profile, 'utf8'), '{"Keep":"Private Profile"}')
  assert.equal(lstatSync(fixture.source).ino, sourceBefore.ino)
  assert.deepEqual(fingerprintMacBundle(fixture.source), fixture.bundle)
})

test('preparation requires a successful installed copy', async t => {
  const fixture = privateMacFixture(t)
  const installation = fixture.create()
  await assert.rejects(prepare(installation), /installed|copy|destination/iu)
  assert.equal(existsSync(installation.destination), false)
})

test('preparation requires the full producer bundle seal', async t => {
  const fixture = privateMacFixture(t, { withBundle: false })
  const installation = fixture.create(false)
  await installation.install()
  await assert.rejects(prepare(installation), /bundle|seal/iu)
  assert.equal(existsSync(installation.destination), true)
})

test('preparation refuses backups after a second install', async t => {
  const fixture = privateMacFixture(t)
  const installation = fixture.create()
  await installation.install()
  const second = await installation.install()
  assert.ok(second.backup && existsSync(second.backup))
  await assert.rejects(prepare(installation), /backup|single|one install/iu)
  assert.equal(existsSync(installation.destination), true)
  assert.equal(existsSync(second.backup), true)
})

test('producer handoff seal invalidates install, rollback, removal, and repeat-seal methods', async t => {
  const { installation, prepared } = await installedAndPrepared(t)
  await assert.rejects(async () => installation.install(), /prepared|handoff|sealed|invalid/iu)
  await assert.rejects(async () => installation.forceRollback(), /prepared|handoff|sealed|invalid/iu)
  await assert.rejects(async () => installation.removeOwnedCopies(), /prepared|handoff|sealed|invalid/iu)
  await assert.rejects(prepare(installation), /prepared|handoff|sealed|already/iu)
  assert.equal(existsSync(prepared.path), true)
})

test('prepared state can be claimed only once, including concurrent adoption attempts', async t => {
  const { fixture, prepared, installation } = await installedAndPrepared(t)
  const first = await fixture.adopt(prepared)
  await assert.rejects(fixture.adopt(prepared), /claimed|adopt|consum|already/iu)
  const concurrentFixture = privateMacFixture(t)
  const concurrentProducer = concurrentFixture.create()
  await concurrentProducer.install()
  const concurrentReference = await prepare(concurrentProducer)
  const attempts = await Promise.allSettled([
    concurrentFixture.adopt(concurrentReference),
    concurrentFixture.adopt(concurrentReference),
  ])
  assert.equal(attempts.filter(result => result.status === 'fulfilled').length, 1)
  assert.equal(attempts.filter(result => result.status === 'rejected').length, 1)
  assert.equal(existsSync(installation.destination), true)
  assert.equal(existsSync(first.destination), true)
})

test('adoption rejects a non-private, replaced, or symlinked owner root without deleting its contents', async t => {
  await t.test('non-private owner root', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    chmodSync(fixture.root, 0o755)
    await assert.rejects(fixture.adopt(prepared), /owner-only|private|root/iu)
    assert.equal(existsSync(prepared.path), true)
    assert.equal(existsSync(join(fixture.root, 'transition.noindex/Applications/TockTeam Desktop.app')), true)
  })
  await t.test('replaced owner root', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    const moved = fixture.root + '-moved'
    assert.equal(existsSync(moved), false)
    t.after(() => rmSync(moved, { recursive: true, force: true }))
    renameSync(fixture.root, moved)
    mkdirSync(fixture.root, { mode: 0o700 })
    await assert.rejects(fixture.adopt(prepared), /ENOENT|root|source|prepared|identity|changed|path/iu)
    assert.equal(existsSync(join(moved, 'transition.noindex/Applications/TockTeam Desktop.app')), true)
    assert.equal(existsSync(join(moved, prepared.path.slice(fixture.root.length + 1))), true)
    assert.equal(existsSync(prepared.path), false)
  })
  await t.test('symlinked owner root', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    const moved = fixture.root + '-symlink-target'
    assert.equal(existsSync(moved), false)
    t.after(() => rmSync(moved, { recursive: true, force: true }))
    renameSync(fixture.root, moved)
    symlinkSync(moved, fixture.root, 'dir')
    await assert.rejects(fixture.adopt(prepared), /symlink|link|private|directory|root/iu)
    assert.equal(existsSync(join(moved, 'transition.noindex/Applications/TockTeam Desktop.app')), true)
    assert.equal(existsSync(prepared.path), true)
  })
})

test('adoption validates reference hash, identity, schema, and closed fields', async t => {
  const { fixture, prepared } = await installedAndPrepared(t)
  const badHash = { ...prepared, sha256: '0'.repeat(64) }
  await assert.rejects(fixture.adopt(badHash), /hash|digest|prepared|state/iu)
  const badIdentity = { ...prepared, identity: { ...prepared.identity, ino: prepared.identity.ino + 1 } }
  await assert.rejects(fixture.adopt(badIdentity), /identity|prepared|state/iu)
  const unknownReference = { ...prepared, unexpected: true }
  await assert.rejects(fixture.adopt(unknownReference as PreparedReference), /unknown|field|reference|prepared/iu)
  const unknownIdentity = { ...prepared, identity: { ...prepared.identity, unexpected: true } }
  await assert.rejects(fixture.adopt(unknownIdentity as PreparedReference), /unknown|field|identity|prepared/iu)
  const badSchema = { ...prepared, schema: 'private-mac-installation-prepared-reference/v9' }
  await assert.rejects(fixture.adopt(badSchema), /schema|version|reference|prepared/iu)
})

test('adoption rejects modified, non-private, symlinked, hard-linked, oversized, or open-shape prepared state', async t => {
  await t.test('modified bytes', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    writeFileSync(prepared.path, '{"tampered":true}')
    await assert.rejects(fixture.adopt(prepared), /hash|identity|state|prepared/iu)
  })
  await t.test('non-private state mode', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    chmodSync(prepared.path, 0o644)
    await assert.rejects(fixture.adopt(prepared), /mode|private|state|prepared/iu)
  })
  await t.test('symlinked state file', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    const original = prepared.path + '.fixture-owned'
    renameSync(prepared.path, original)
    symlinkSync(original, prepared.path)
    await assert.rejects(fixture.adopt(prepared), /symlink|link|regular|state|prepared/iu)
    assert.equal(existsSync(original), true)
  })
  await t.test('hard-linked state file', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    const alias = prepared.path + '.fixture-owned-link'
    linkSync(prepared.path, alias)
    await assert.rejects(fixture.adopt(prepared), /hard|link|identity|state|prepared/iu)
    assert.equal(existsSync(alias), true)
  })
  await t.test('oversized state file', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    writeFileSync(prepared.path, Buffer.alloc(2 * 1024 * 1024, 0x78))
    await assert.rejects(fixture.adopt(prepared), /bound|size|large|hash|state|prepared/iu)
  })
  await t.test('unknown field in state document', async t => {
    const { fixture, prepared } = await installedAndPrepared(t)
    const document: unknown = JSON.parse(readFileSync(prepared.path, 'utf8'))
    assert.ok(document && typeof document === 'object' && !Array.isArray(document))
    writeFileSync(prepared.path, JSON.stringify({ ...(document as Record<string, unknown>), unexpected: true }))
    const refreshed = referenceWithCurrentFileIdentity(prepared)
    await assert.rejects(fixture.adopt(refreshed), /unknown|field|closed|state|prepared/iu)
  })
})

test('adoption rejects full-bundle changes in installed ASAR or another installed file', async t => {
  for (const relativePath of [
    'Contents/Resources/app.asar',
    'Contents/MacOS/TockTeam Desktop',
  ]) await t.test(relativePath, async t => {
    const { fixture, prepared, installation } = await installedAndPrepared(t)
    const path = join(installation.destination, relativePath)
    writeFileSync(path, 'Changed Installed Payload')
    await assert.rejects(fixture.adopt(prepared), /bundle|payload|installed|changed|seal/iu)
    assert.equal(readFileSync(path, 'utf8'), 'Changed Installed Payload')
    assert.equal(readFileSync(join(fixture.source, 'Contents/Resources/app.asar'), 'utf8'), 'Inert Signed-Payload Fixture')
  })
})

test('adoption rejects a changed source package without changing the installed copy', async t => {
  const { fixture, prepared, installation } = await installedAndPrepared(t)
  const installedAsar = readFileSync(join(installation.destination, 'Contents/Resources/app.asar'))
  writeFileSync(join(fixture.source, 'Contents/Resources/app.asar'), 'Changed Source Payload')
  await assert.rejects(fixture.adopt(prepared), /source|changed|bundle|seal/iu)
  assert.deepEqual(readFileSync(join(installation.destination, 'Contents/Resources/app.asar')), installedAsar)
})

test('adoption refuses foreign Applications and Backups entries and preserves each sentinel', async t => {
  await t.test('Applications sentinel', async t => {
    const { fixture, prepared, installation } = await installedAndPrepared(t)
    const sentinel = join(installation.root, 'Applications', 'fixture-owned-foreign.txt')
    assert.equal(existsSync(sentinel), false)
    writeFileSync(sentinel, 'Keep Applications sentinel', { flag: 'wx' })
    await assert.rejects(fixture.adopt(prepared), /Applications|unowned|inventory/iu)
    assert.equal(readFileSync(sentinel, 'utf8'), 'Keep Applications sentinel')
    assert.equal(existsSync(installation.destination), true)
  })
  await t.test('Backups sentinel', async t => {
    const { fixture, prepared, installation } = await installedAndPrepared(t)
    const sentinel = join(installation.backupDirectory, 'fixture-owned-foreign.txt')
    assert.equal(existsSync(sentinel), false)
    writeFileSync(sentinel, 'Keep Backups sentinel', { flag: 'wx' })
    await assert.rejects(fixture.adopt(prepared), /Backups|unowned|inventory/iu)
    assert.equal(readFileSync(sentinel, 'utf8'), 'Keep Backups sentinel')
    assert.equal(existsSync(installation.destination), true)
  })
})

test('an aborted handoff keeps producer custody available for owned cleanup', async t => {
  const fixture = privateMacFixture(t)
  const installation = fixture.create()
  await installation.install()
  const controller = new AbortController()
  const reason = new Error('Fixture handoff canceled')
  controller.abort(reason)
  await assert.rejects(prepare(installation, controller.signal), error => error === reason)
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination), false)
  assert.deepEqual(fingerprintMacBundle(fixture.source), fixture.bundle)
})

test('cancellation during handoff validation preserves producer cleanup custody', async t => {
  const fixture = privateMacFixture(t)
  let paused = false
  let entered!: () => void
  let release!: () => void
  const validating = new Promise<void>(resolve => { entered = resolve })
  const resume = new Promise<void>(resolve => { release = resolve })
  const installation = createPrivateMacInstallation({
    ...fixture.optionsFor(),
    validateBundle: async path => {
      await validateMacBundle(path, { verifySignature: false })
      if (paused) { entered(); await resume }
    },
  })
  await installation.install()
  paused = true
  const controller = new AbortController(), reason = new Error('Canceled during destination validation')
  const pending = prepare(installation, controller.signal)
  try {
    await validating
    controller.abort(reason)
  } finally { release() }
  await assert.rejects(pending, error => error === reason)
  await installation.removeOwnedCopies()
  assert.equal(existsSync(installation.destination), false)
  assert.deepEqual(fingerprintMacBundle(fixture.source), fixture.bundle)
})

test('adoption rejects a byte-identical replacement of the installed directory', async t => {
  const { fixture, prepared, installation } = await installedAndPrepared(t)
  const held = join(fixture.root, 'held-original.app'), before = lstatSync(installation.destination)
  renameSync(installation.destination, held)
  await cp(fixture.source, installation.destination, { recursive: true, force: false, errorOnExist: true })
  assert.deepEqual(fingerprintMacBundle(installation.destination), fixture.bundle)
  assert.notEqual(lstatSync(installation.destination).ino, before.ino)
  await assert.rejects(fixture.adopt(prepared), /bundle|identity|installed|changed/iu)
  assert.equal(existsSync(held), true)
  assert.equal(existsSync(installation.destination), true)
  assert.equal(existsSync(prepared.path), true)
})
