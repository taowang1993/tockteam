import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { chmodSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'

// @ts-expect-error First-party file-only preparation helper is JavaScript.
const preparationModule = await import('../scripts/raycast-owned-preference-picker-preparation.mjs')
// @ts-expect-error Existing first-party scene provides the exact { identity, initial } snapshot; no app is launched.
const sceneModule = await import('../scripts/raycast-preference-picker-proof-scene.mjs')

type Inputs = { identity: Record<string, unknown>; initial: Record<string, unknown> }
type ProtectedFile = { path: string; sha256: string }
type Bindings = {
  sourceRevision: string
  packageProof: { path: string; sha256: string }
  playwrightModule: string | null
  home: string
  node: string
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
type ManifestReference = { path: string; sha256: string }
type ReadResult = {
  schema: string
  inputs: Inputs
  protectedFiles: ProtectedFile[]
  installationReference: InstallationReference
}
type PreparationApi = {
  writeOwnedPreferencePickerPreparation(options: WriteOptions): ManifestReference
  readOwnedPreferencePickerPreparation(options: {
    path: string; sha256: string; bindings: Bindings; protectedPaths: string[]
  }): ReadResult
}
type PreferenceScene = {
  preparePreferencePickerProof(fixture: string, userData: string): Promise<{ identity: Inputs['identity']; initial: Inputs['initial'] }>
}

const repo = resolve(import.meta.dirname, '..')
const preparation = preparationModule as PreparationApi
const scene = sceneModule as PreferenceScene
const hash = (bytes: string | Buffer): string => createHash('sha256').update(bytes).digest('hex')

async function makePreparedFixture(t: TestContext) {
  const outer = mkdtempSync(join(repo, '.cache/raycast-installed-proof.noindex-'))
  const root = join(outer, 'transition.noindex')
  const profileRoot = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const userData = join(profileRoot, 'user-data')
  const fixture = join(root, 'first-party-command')
  const output = join(root, 'unpublished')
  mkdirSync(root, { mode: 0o700 })
  mkdirSync(userData, { mode: 0o700 })
  mkdirSync(fixture, { mode: 0o700 })
  mkdirSync(output, { mode: 0o700 })
  for (const directory of [outer, root, profileRoot, userData, fixture, output]) chmodSync(directory, 0o700)
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}\n', { mode: 0o600, flag: 'wx' })

  t.after(() => {
    rmSync(outer, { recursive: true, force: true })
    rmSync(profileRoot, { recursive: true, force: true })
  })

  const result = await scene.preparePreferencePickerProof(fixture, userData)
  const inputs: Inputs = { identity: result.identity, initial: result.initial }
  const installationPath = join(root, 'prepared-installation.json')
  const installationBytes = '{"fixture":"prepared handoff"}\n'
  writeFileSync(installationPath, installationBytes, { mode: 0o600, flag: 'wx' })
  const installationStat = lstatSync(installationPath)
  const installationIdentity = Object.fromEntries(
    ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeMs', 'ctimeMs'].map(key => [key, installationStat[key as keyof typeof installationStat] as number]),
  )
  const installationReference: InstallationReference = {
    schema: 'private-mac-installation-prepared-reference/v1',
    path: installationPath,
    sha256: hash(installationBytes),
    identity: installationIdentity,
  }
  const protectedPath = join(repo, 'src/launcher-proof-mode.ts')
  const protectedFiles: ProtectedFile[] = [{ path: protectedPath, sha256: hash(readFileSync(protectedPath)) }]
  writeFileSync(join(root, 'protected-files.json'), JSON.stringify(protectedFiles) + '\n', { mode: 0o600, flag: 'wx' })
  const bindings: Bindings = {
    sourceRevision: 'a'.repeat(40),
    packageProof: { path: join(repo, '.cache/raycast-private-mac-package.noindex-fixture/result.json'), sha256: 'b'.repeat(64) },
    playwrightModule: null,
    home: process.env.HOME ?? '/Users/taowang',
    node: process.execPath,
  }
  const writeOptions: WriteOptions = { root, profileRoot, inputs, installationReference, bindings, protectedFiles }
  const readOptions = (reference: ManifestReference) => ({
    ...reference,
    bindings,
    protectedPaths: protectedFiles.map(file => file.path),
  })
  return { outer, root, profileRoot, userData, inputs, installationReference, bindings, protectedFiles, writeOptions, readOptions }
}

test('preference-picker preparation publishes a sealed profile, exact fixture identity, and handoff reference', async t => {
  const fixture = await makePreparedFixture(t)
  const reference = preparation.writeOwnedPreferencePickerPreparation(fixture.writeOptions)
  assert.deepEqual(Object.keys(reference).sort(), ['path', 'sha256'])
  assert.equal(reference.path, join(fixture.root, 'prepared-preference-pickers.json'))
  assert.match(reference.sha256, /^[a-f0-9]{64}$/u)
  const accepted = preparation.readOwnedPreferencePickerPreparation(fixture.readOptions(reference))
  assert.equal(accepted.schema, 'owned-preference-picker-prepared-stage/v1')
  assert.deepEqual(accepted.inputs, fixture.inputs)
  assert.deepEqual(accepted.protectedFiles, fixture.protectedFiles)
  assert.deepEqual(accepted.installationReference, fixture.installationReference)
})

test('preference-picker preparation rejects extra inputs and changed capability identity', async t => {
  const fixture = await makePreparedFixture(t)
  assert.throws(() => preparation.writeOwnedPreferencePickerPreparation({
    ...fixture.writeOptions,
    inputs: { ...fixture.inputs, extra: 'not admitted' } as Inputs,
  }), /unknown or missing prepared preference-picker fields/iu)
  const changedIdentity = { ...fixture.inputs.identity, digest: '0'.repeat(64) }
  assert.throws(() => preparation.writeOwnedPreferencePickerPreparation({
    ...fixture.writeOptions,
    inputs: { ...fixture.inputs, identity: changedIdentity },
  }), /digest|identity/iu)
})

test('preference-picker reader rejects changed profile, source bindings, or a consumed installation handoff', async t => {
  const fixture = await makePreparedFixture(t)
  const reference = preparation.writeOwnedPreferencePickerPreparation(fixture.writeOptions)
  assert.throws(() => preparation.readOwnedPreferencePickerPreparation({
    ...fixture.readOptions(reference),
    bindings: { ...fixture.bindings, sourceRevision: 'c'.repeat(40) },
  }), /source or execution bindings changed/iu)

  const visibleFile = join(fixture.userData, 'launcher/preference-picker-samples/Visible.txt')
  writeFileSync(visibleFile, 'Changed after preparation\n')
  assert.throws(() => preparation.readOwnedPreferencePickerPreparation(fixture.readOptions(reference)), /sample file content changed|seal changed|profile changed/iu)
})

test('preference-picker staging rejects symlinks, hard links, and a claimed install reference', async t => {
  const symlinkFixture = await makePreparedFixture(t)
  symlinkSync(join(symlinkFixture.userData, 'skins.json'), join(symlinkFixture.userData, 'foreign-link'))
  assert.throws(() => preparation.writeOwnedPreferencePickerPreparation(symlinkFixture.writeOptions), /must not contain links/iu)

  const hardlinkFixture = await makePreparedFixture(t)
  linkSync(join(hardlinkFixture.userData, 'skins.json'), join(hardlinkFixture.userData, 'linked-skin'))
  assert.throws(() => preparation.writeOwnedPreferencePickerPreparation(hardlinkFixture.writeOptions), /hard links/iu)

  const consumedFixture = await makePreparedFixture(t)
  const reference = preparation.writeOwnedPreferencePickerPreparation(consumedFixture.writeOptions)
  writeFileSync(join(consumedFixture.root, 'prepared-installation.claimed'), 'consumed\n', { mode: 0o600, flag: 'wx' })
  assert.throws(() => preparation.readOwnedPreferencePickerPreparation(consumedFixture.readOptions(reference)), /already consumed/iu)
})
