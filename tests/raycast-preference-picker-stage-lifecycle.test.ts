import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'
// @ts-expect-error First-party file-only stage helper.
const preparation = await import('../scripts/raycast-owned-preference-picker-preparation.mjs')
// @ts-expect-error Existing private installer, exercised with inert files and a file-only validator.
const { createPrivateMacInstallation, adoptPrivateMacInstallation } = await import('../scripts/raycast-private-installation.mjs')
// @ts-expect-error Existing bundle inventory helper.
const { fingerprintMacBundle } = await import('../scripts/raycast-private-bundle.mjs')
// @ts-expect-error This prepares source metadata without executing the fixture.
const { preparePreferencePickerProof } = await import('../scripts/raycast-preference-picker-proof-scene.mjs')

const repo = resolve(import.meta.dirname, '..')
const hash = (bytes: string | Buffer) => createHash('sha256').update(bytes).digest('hex')

function makeFixture(t: TestContext) {
  const outer = realpathSync(mkdtempSync(join(repo, '.cache/raycast-installed-proof.noindex-')))
  const profileRoot = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const sourceRoot = realpathSync(mkdtempSync('/tmp/raycast-preference-stage-source.noindex-'))
  const source = join(sourceRoot, 'Inert.app'), payload = join(source, 'Contents/Resources/app.asar')
  mkdirSync(join(source, 'Contents/Resources'), { recursive: true, mode: 0o700 })
  writeFileSync(payload, 'Inert installer test payload\n', { mode: 0o600, flag: 'wx' })
  const installationOptions = { root: outer, source, asarSha256: hash(readFileSync(payload)),
    bundle: fingerprintMacBundle(source), validateBundle: async () => {} }
  const privateInstall = createPrivateMacInstallation(installationOptions)
  const root = privateInstall.root, userData = join(profileRoot, 'user-data')
  for (const path of [userData, join(root, 'first-party-command'), join(root, 'unpublished')]) mkdirSync(path, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}\n', { mode: 0o600, flag: 'wx' })
  const protectedPath = join(repo, 'src/launcher-proof-mode.ts')
  const protectedFiles = [{ path: protectedPath, sha256: hash(readFileSync(protectedPath)) }]
  writeFileSync(join(root, 'protected-files.json'), JSON.stringify(protectedFiles) + '\n', { mode: 0o600, flag: 'wx' })
  const bindings = { sourceRevision: 'a'.repeat(40), packageProof: { path: join(sourceRoot, 'result.json'), sha256: 'b'.repeat(64) },
    playwrightModule: null, home: process.env.HOME, node: process.execPath }
  t.after(() => { for (const path of [outer, profileRoot, sourceRoot]) rmSync(path, { recursive: true, force: true }) })
  const options = { root, profileRoot, privateInstall, installationOptions, bindings, protectedFiles,
    signal: new AbortController().signal,
    prepare: () => preparePreferencePickerProof(join(root, 'first-party-command'), userData) }
  return { root, profileRoot, userData, privateInstall, options }
}

test('file-only staging seals a real private-install handoff without starting an app', async t => {
  const fixture = makeFixture(t)
  const reference = await preparation.prepareOwnedPreferencePickerStage(fixture.options)
  const accepted = preparation.readOwnedPreferencePickerPreparation({ ...reference,
    bindings: fixture.options.bindings, protectedPaths: fixture.options.protectedFiles.map(file => file.path) })
  assert.equal(accepted.root, fixture.root)
  assert.equal(existsSync(fixture.privateInstall.destination), true)
  const before = fingerprintMacBundle(fixture.profileRoot)
  const adopted = await adoptPrivateMacInstallation({ ...fixture.options.installationOptions, prepared: accepted.installationReference })
  await adopted.removeOwnedCopies()
  assert.equal(existsSync(fixture.privateInstall.destination), false)
  assert.deepEqual(fingerprintMacBundle(fixture.profileRoot), before)
})

test('a fixture-preparation failure removes its installed copy and retains a durable profile receipt', async t => {
  const fixture = makeFixture(t)
  await assert.rejects(async () => preparation.prepareOwnedPreferencePickerStage({ ...fixture.options,
    prepare: async () => { throw Error('Fixture preparation failed') } }), /Fixture preparation failed/u)
  assert.equal(existsSync(fixture.privateInstall.destination), false)
  const receipt = JSON.parse(readFileSync(join(fixture.root, 'preference-picker-preparation-failure.json'), 'utf8'))
  assert.equal(receipt.appSpawned, false)
  assert.equal(receipt.removal.temporaryInstallRemoved, true)
  assert.equal(receipt.profileRetained, true)
  assert.deepEqual(receipt.profile.bundle, fingerprintMacBundle(fixture.profileRoot))
  assert.equal(readFileSync(join(fixture.userData, 'skins.json'), 'utf8'), '{"activeId":null,"fallbackTheme":"dark"}\n')
})

test('a publication failure adopts its sealed handoff for cleanup and preserves the colliding file', async t => {
  const fixture = makeFixture(t)
  const path = join(fixture.root, 'prepared-preference-pickers.json')
  writeFileSync(path, 'Existing file\n', { mode: 0o600, flag: 'wx' })
  await assert.rejects(async () => preparation.prepareOwnedPreferencePickerStage(fixture.options), /EEXIST/u)
  assert.equal(existsSync(fixture.privateInstall.destination), false)
  assert.equal(existsSync(join(fixture.root, 'prepared-installation.claimed')), true)
  assert.equal(readFileSync(path, 'utf8'), 'Existing file\n')
  const receipt = JSON.parse(readFileSync(join(fixture.root, 'preference-picker-preparation-failure.json'), 'utf8'))
  assert.equal(receipt.sealedHandoffAdoptedForCleanup, true)
  assert.equal(receipt.removal.temporaryInstallRemoved, true)
  assert.deepEqual(receipt.profile.bundle, fingerprintMacBundle(fixture.profileRoot))
})

test('a failure before runtime supervision retires the adopted copy and keeps the prepared profile', async t => {
  const fixture = makeFixture(t)
  const reference = await preparation.prepareOwnedPreferencePickerStage(fixture.options)
  const state = preparation.readOwnedPreferencePickerPreparation({ ...reference,
    bindings: fixture.options.bindings, protectedPaths: fixture.options.protectedFiles.map(file => file.path) })
  const privateInstall = await adoptPrivateMacInstallation({ ...fixture.options.installationOptions, prepared: state.installationReference })
  const before = fingerprintMacBundle(fixture.profileRoot)
  const failure = await preparation.retireUnlaunchedPreferencePickerStage({ state, reference, privateInstall }, Error('Prelaunch setup failed'))
  const receipt = JSON.parse(readFileSync(failure.path, 'utf8'))
  assert.equal(receipt.appSpawned, false)
  assert.equal(receipt.removal.temporaryInstallRemoved, true)
  assert.equal(receipt.profileRetained, true)
  assert.equal(existsSync(fixture.privateInstall.destination), false)
  assert.deepEqual(fingerprintMacBundle(fixture.profileRoot), before)
  assert.equal(hash(readFileSync(reference.path)), reference.sha256)
})

test('a changed preparation root is held without deletion or writes into its replacement', async t => {
  const fixture = makeFixture(t), held = fixture.root + '-held'
  await assert.rejects(async () => preparation.prepareOwnedPreferencePickerStage({ ...fixture.options,
    prepare: async () => {
      renameSync(fixture.root, held)
      mkdirSync(fixture.root, { mode: 0o700 })
      writeFileSync(join(fixture.root, 'User File.txt'), 'Keep this file\n', { mode: 0o600, flag: 'wx' })
      throw Error('Fixture preparation failed after root replacement')
    } }), /preparation|identity|directory/iu)
  assert.equal(readFileSync(join(fixture.root, 'User File.txt'), 'utf8'), 'Keep this file\n')
  assert.equal(existsSync(join(fixture.root, 'preference-picker-preparation-failure.json')), false)
  assert.equal(existsSync(join(held, 'Applications/TockTeam Desktop.app')), true)
  assert.equal(existsSync(join(held, 'preference-picker-preparation-owner.json')), true)
})
