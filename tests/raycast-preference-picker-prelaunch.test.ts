import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, realpathSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import test, { type TestContext } from 'node:test'
import ts from 'typescript'
import { runInNewContext } from 'node:vm'

const repo = resolve(import.meta.dirname, '..')
type FailureSite = 'progress-census' | 'first-progress-phase'
const moduleAt = (path: string) => import(pathToFileURL(join(repo, path)).href)
const [cli, preparation, installer, bundle, scene] = await Promise.all([
  moduleAt('scripts/raycast-packaged-desktop-proof.mjs'),
  moduleAt('scripts/raycast-owned-preference-picker-preparation.mjs'),
  moduleAt('scripts/raycast-private-installation.mjs'),
  moduleAt('scripts/raycast-private-bundle.mjs'),
  moduleAt('scripts/raycast-preference-picker-proof-scene.mjs'),
])
const hash = (value: string | Buffer) => createHash('sha256').update(value).digest('hex')

function actualMainPrelaunchSlices() {
  const filename = join(repo, 'scripts/raycast-packaged-desktop-proof.mjs')
  const source = ts.createSourceFile(filename, readFileSync(filename, 'utf8'), ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const main = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'main')
  assert.ok(main, 'Locate the real packaged-desktop CLI main()')
  const found: { adoptionBranch?: ts.IfStatement; progressDeclaration?: ts.VariableStatement; phaseDeclaration?: ts.VariableStatement } = {}
  const visit = (node: ts.Node) => {
    if (ts.isIfStatement(node) && node.expression.getText(source) === 'ownedFilePickerOnly'
      && node.getText(source).includes('else if(preparedPreferencePickers)')) found.adoptionBranch = node
    if (ts.isVariableStatement(node) && node.getText(source).includes('createPackagedProofProgress(root,{baseline:census()})')) found.progressDeclaration = node
    if (ts.isVariableStatement(node) && node.getText(source).includes('const phase=(name,instruction)=>')) found.phaseDeclaration = node
    ts.forEachChild(node, visit)
  }
  visit(main)
  const { adoptionBranch, progressDeclaration, phaseDeclaration } = found
  assert.ok(adoptionBranch && progressDeclaration && phaseDeclaration, 'Locate the prepared-install branch and first progress phase')
  const owner = ts.findAncestor(adoptionBranch, ts.isTryStatement)
  assert.ok(owner && ts.isTryStatement(owner) && owner.catchClause, 'Prepared-install setup must have an outer failure handler')
  const cleanupCatch = owner.catchClause
  assert.ok(adoptionBranch.end < progressDeclaration.pos && progressDeclaration.pos < phaseDeclaration.pos && phaseDeclaration.end < owner.tryBlock.end)
  return { source, adoptionBranch, progressDeclaration, phaseDeclaration, cleanupCatch }
}

function actualModeGate(source: string) {
  const filename = join(repo, 'scripts/raycast-packaged-desktop-proof.mjs')
  const ast = ts.createSourceFile(filename, source, ts.ScriptTarget.ES2024, true, ts.ScriptKind.JS)
  const found: { preparationFlag?: ts.VariableStatement; preparedInputs?: ts.VariableStatement; modeGate?: ts.VariableStatement } = {}
  const visit = (node: ts.Node) => {
    if (ts.isVariableStatement(node)) {
      const text = node.getText(ast)
      if (text.includes('const preparePreferencePickersOnly=')) found.preparationFlag = node
      if (text.includes('const preparedPreferencePickersPath=')) found.preparedInputs = node
      if (text.includes('const preferencePickersOnly=assertOwnedPreferencePickersMode(')) found.modeGate = node
    }
    ts.forEachChild(node, visit)
  }
  visit(ast)
  const { preparationFlag, preparedInputs, modeGate } = found
  assert.ok(preparationFlag && preparedInputs && modeGate, 'Locate the real CLI prepared-stage mode gate')
  return [preparationFlag, preparedInputs, modeGate].map(node => node.getText(ast)).join('\n')
}

function makeFixture(t: TestContext) {
  const outer = mkdtempSync(join(repo, '.cache/raycast-installed-proof.noindex-'))
  const profileRoot = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const packageRoot = mkdtempSync(join(repo, '.cache/raycast-private-mac-package.noindex-'))
  const source = join(packageRoot, 'Fixture.app')
  const contents = join(source, 'Contents')
  const resources = join(contents, 'Resources')
  const executable = join(contents, 'MacOS', 'TockTeam Desktop')
  const archive = join(resources, 'app.asar')
  mkdirSync(dirname(executable), { recursive: true, mode: 0o700 })
  mkdirSync(resources, { recursive: true, mode: 0o700 })
  writeFileSync(join(contents, 'Info.plist'), '<plist><dict><key>CFBundleIdentifier</key><string>dev.tockteam.inert-test</string></dict></plist>\n', { mode: 0o600, flag: 'wx' })
  writeFileSync(executable, 'inert fixture executable; never launched\n', { mode: 0o700, flag: 'wx' })
  writeFileSync(archive, 'inert fixture archive bytes\n', { mode: 0o600, flag: 'wx' })
  const asarSha256 = hash(readFileSync(archive))
  const bundleSeal = bundle.fingerprintMacBundle(source)
  const proofPath = join(packageRoot, 'result.json')
  const proof = { built: true, installed: false, work: packageRoot, privateApp: source,
    executable, inspection: { appPath: archive }, bundle: bundleSeal }
  writeFileSync(proofPath, JSON.stringify(proof) + '\n', { mode: 0o600, flag: 'wx' })
  const proofSha256 = hash(readFileSync(proofPath))
  const pkg = cli.readPrivateMacProof(proofPath, proofSha256, { requireBundleSeal: true })
  const installOptions = { root: outer, source, asarSha256, bundle: bundleSeal, validateBundle: async () => {} }
  const privateInstall = installer.createPrivateMacInstallation(installOptions)
  const root = privateInstall.root
  const userData = join(profileRoot, 'user-data')
  const fixtureRoot = join(root, 'first-party-command')
  const output = join(root, 'unpublished')
  for (const path of [userData, fixtureRoot, output]) mkdirSync(path, { mode: 0o700 })
  writeFileSync(join(userData, 'skins.json'), '{"activeId":null,"fallbackTheme":"dark"}\n', { mode: 0o600, flag: 'wx' })
  const protectedPath = join(repo, 'src/launcher-proof-mode.ts')
  const protectedFiles = [{ path: protectedPath, sha256: hash(readFileSync(protectedPath)) }]
  writeFileSync(join(root, 'protected-files.json'), JSON.stringify(protectedFiles) + '\n', { mode: 0o600, flag: 'wx' })
  const bindings = { sourceRevision: '1'.repeat(40), packageProof: { path: proofPath, sha256: proofSha256 },
    playwrightModule: null, home: process.env.HOME, node: process.execPath }
  const options = { root, profileRoot, privateInstall, installationOptions: installOptions,
    prepare: () => scene.preparePreferencePickerProof(fixtureRoot, userData), bindings, protectedFiles,
    signal: new AbortController().signal }
  t.after(() => { for (const path of [outer, profileRoot, packageRoot]) rmSync(path, { recursive: true, force: true }) })
  return { outer, profileRoot, packageRoot, source, pkg, asarSha256, privateInstall, root, userData,
    fixtureRoot, proofPath, proofSha256, protectedFiles, bindings, options }
}

async function preparedFixture(t: TestContext, failureSite: FailureSite) {
  const fixture = makeFixture(t)
  const ref = await preparation.prepareOwnedPreferencePickerStage(fixture.options)
  const state = preparation.readOwnedPreferencePickerPreparation({ ...ref,
    bindings: fixture.bindings, protectedPaths: fixture.protectedFiles.map(row => row.path) })
  if (failureSite === 'first-progress-phase') {
    // A deterministic exclusive-create collision makes the real phase writer fail
    // after one-consumer adoption. It is test data inside this private transition root.
    writeFileSync(join(fixture.root, 'proof-phase-0001.json'), 'preserve this collision\n', { mode: 0o600, flag: 'wx' })
  }
  return { ...fixture, ref, state }
}

async function runActualCliPrelaunchBoundary(fixture: Awaited<ReturnType<typeof preparedFixture>>, failureSite: FailureSite) {
  const { source, adoptionBranch, progressDeclaration, phaseDeclaration, cleanupCatch } = actualMainPrelaunchSlices()
  const values = { 'prepare-preference-pickers': false, 'main-display-authorized': true,
    'prepared-preference-pickers': fixture.ref.path,
    'prepared-preference-pickers-sha256': fixture.ref.sha256,
    'preference-pickers-approved': true }
  const modeContext = { modeAccepted: false, assert, assertOwnedPreferencePickersMode: cli.assertOwnedPreferencePickersMode,
    values, scene: 'preference-pickers', disposableInstalled: true, singleInstall: true,
    mainDisplayAuthorized: true, preparePreferencePickersOnly: false,
    preparedPreferencePickersPath: fixture.ref.path, preparedPreferencePickersSha256: fixture.ref.sha256 }
  runInNewContext(actualModeGate(source.text) + '\nglobalThis.modeAccepted = preferencePickersOnly', modeContext, { timeout: 1000 })
  assert.equal(modeContext.modeAccepted, true, 'The real CLI prepared preference-picker flags must admit this exact stage')

  const adoption = adoptionBranch.getText(source)
  const progress = progressDeclaration.getText(source)
  const phase = phaseDeclaration.getText(source)
  const cleanup = cleanupCatch.getText(source)
  const code = `(async function actualCliPrelaunchBoundary(){
    let privateInstall,root,profileRoot,prelaunchCleanup
    const report={},preferencePickersOnly=true
    try {
      ${adoption}
      ${progress}
      ${phase}
      phase('prepared')
    } ${cleanup}
  })()`
  const launched = { count: 0 }
  const context = {
    assert, join, dirname, values, pkg: fixture.pkg, asarSha256: fixture.asarSha256,
    ownedFilePickerOnly: false, preparedOwnedFilePicker: undefined,
    preparedPreferencePickers: fixture.state, preparedPreferencePickersPath: fixture.ref.path,
    preparedPreferencePickersSha256: fixture.ref.sha256,
    adoptPrivateMacInstallation: (options: object) => installer.adoptPrivateMacInstallation({ ...options, validateBundle: async () => {} }),
    retireUnlaunchedPreferencePickerStage: preparation.retireUnlaunchedPreferencePickerStage,
    createPackagedProofProgress: cli.createPackagedProofProgress,
    census: () => {
      if (failureSite === 'progress-census') throw Error('Injected prelaunch census failure')
      return []
    },
    console: { log() {} }, launchPackaged: () => { launched.count++; throw Error('Application launch is forbidden in this test') },
  }
  const run = runInNewContext(code, context, { timeout: 3000 })
  const expected = failureSite === 'progress-census' ? /Injected prelaunch census failure/u : /EEXIST/u
  await assert.rejects(run, expected)
  assert.equal(launched.count, 0, 'The test stops before any app launch path')
  assert.equal(existsSync(fixture.privateInstall.destination), false, 'The adopted app copy must be retired on prelaunch failure')
  assert.equal(existsSync(join(fixture.root, 'prepared-installation.claimed')), true, 'The actual adopter must consume its one-use claim')
  const receipt = JSON.parse(readFileSync(join(fixture.root, 'preference-picker-prelaunch-failure.json'), 'utf8'))
  assert.equal(receipt.schema, 'owned-preference-picker-prelaunch-failure/v1')
  assert.equal(receipt.appSpawned, false)
  assert.equal(receipt.removal.temporaryInstallRemoved, true)
  assert.equal(receipt.profileRetained, true)
  assert.deepEqual(receipt.preparedStage, fixture.ref)
  assert.deepEqual(receipt.profile, fixture.state.profile, 'Failure receipt must preserve the sealed private profile inventory')
  assert.deepEqual(bundle.fingerprintMacBundle(fixture.profileRoot), fixture.state.profile.bundle)
  assert.equal(readFileSync(join(fixture.userData, 'skins.json'), 'utf8'), '{"activeId":null,"fallbackTheme":"dark"}\n')
  assert.equal(hash(readFileSync(fixture.ref.path)), fixture.ref.sha256, 'The consumed prepared manifest remains byte-identical')
  if (failureSite === 'first-progress-phase') assert.equal(readFileSync(join(fixture.root, 'proof-phase-0001.json'), 'utf8'), 'preserve this collision\n')
}

test('actual preference-picker CLI census failure after prepared install adoption retires only the app', async t => {
  const fixture = await preparedFixture(t, 'progress-census')
  await runActualCliPrelaunchBoundary(fixture, 'progress-census')
})

test('actual preference-picker CLI first phase failure after prepared install adoption records cleanup', async t => {
  const fixture = await preparedFixture(t, 'first-progress-phase')
  await runActualCliPrelaunchBoundary(fixture, 'first-progress-phase')
})
