import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx'
const SOURCE_ROOT = join(ROOT, 'kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow')
const BUILD_RECEIPT = join(ROOT, 'kaomoji-release-prep/build-canonical-0a3fbf12/receipts-cow/accepted-build-input.json')
const BUILD_RECEIPT_SHA256 = 'e6a8001d3ec033fa41182edd40eedef3483e597a54cabe5b891d96a7ce89cab3'
const ARCHIVE_RECEIPT = join(ROOT, 'kaomoji-release-prep/build-canonical-0a3fbf12/receipts-cow/prepared.json')
const ARCHIVE_RECEIPT_SHA256 = '86ae72b46cfe77c6acb09cf6717bcf321defa5e040cb62ec3795b9071535ea41'
const PACKAGE_RESULT = join(ROOT, 'kaomoji-packaging-plan/package/runs/run-bK0p90/package-result.json')
const PACKAGE_RESULT_SHA256 = '2c623f3e9929d8cd24e071b5597f1da4a3e5541a0361fcd5356087d184a489a4'
const PRODUCT = '0a3fbf121eb3af7aad7cc82e6cde9d4a11dd7815'
const API_MODULE = join(ROOT, 'kaomoji-packaging-plan/package/runs/run-bK0p90/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/api.mjs')
const API_MODULE_SHA256 = 'cfdc1240caeab345c344314924c0860d680b4f39941c00040764102fd45419d8'
const IDENTITY = Object.freeze({ extensionId: 'entrypoint-admission-proof', command: 'show', title: 'Entry Point Admission Check' })
const AUTHOR = 'TockTeam First-Party Fixture'
const EXPECTED_OAUTH_ERROR = 'OAuth provider registration is unavailable'
const OAUTH_INPUT = Object.freeze({ endpoint: 'https://example.invalid/authorize', clientId: 'entrypoint-check', scope: 'read' })
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const fileURL = path => pathToFileURL(path).href
const installationId = sha256(Buffer.from(JSON.stringify([IDENTITY.extensionId, AUTHOR])))

function assertPrivateDirectory(path, label) {
  assert.equal(realpathSync(path), path, `${label} must be canonical`)
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `${label} must be a real directory`)
  assert.equal(stat.uid, process.getuid(), `${label} must be user-owned`)
  assert.equal(stat.mode & 0o777, 0o700, `${label} must be mode 0700`)
  return { dev: stat.dev, ino: stat.ino, mode: stat.mode }
}

function readPinnedFile(path, expectedSha256, label) {
  assert.equal(realpathSync(path), path, `${label} must be canonical`)
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `${label} must be a regular file`)
  const bytes = readFileSync(path)
  assert.equal(sha256(bytes), expectedSha256, `${label} digest changed`)
  return { bytes, value: JSON.parse(bytes.toString('utf8')) }
}

function gitBlob(bytes) {
  return createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes])).digest('hex')
}

function verifyCatalogSourceClosure(archiveReceipt) {
  const pins = new Map(archiveReceipt.sourcePins.map(row => [row.path, row]))
  const pending = [join(SOURCE_ROOT, 'src/user-raycast-catalog.ts')]
  const verified = new Set()
  while (pending.length) {
    const path = pending.pop()
    if (verified.has(path)) continue
    assert.ok(path.startsWith(SOURCE_ROOT + sep), 'Catalog import escaped the accepted source root')
    assert.equal(realpathSync(path), path, 'Catalog imports must be canonical files')
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Catalog imports must be regular files')
    const bytes = readFileSync(path)
    const relativePath = relative(SOURCE_ROOT, path).split(sep).join('/')
    const pin = pins.get(relativePath)
    assert.ok(pin, `Catalog dependency is absent from source archive pins: ${relativePath}`)
    assert.equal(gitBlob(bytes), pin.gitBlob, `Catalog dependency differs from archived Git blob: ${relativePath}`)
    assert.equal((stat.mode & 0o111) === 0 ? '100644' : '100755', pin.mode, `Catalog dependency mode changed: ${relativePath}`)
    verified.add(path)
    for (const match of bytes.toString('utf8').matchAll(/from\s*['"](\.[^'"]+)['"]/gu)) {
      const specifier = match[1]
      let dependency = join(dirname(path), specifier)
      if (!/\.(?:mjs|js|ts)$/u.test(dependency)) {
        for (const extension of ['.ts', '.mjs', '.js']) {
          try { lstatSync(dependency + extension); dependency += extension; break }
          catch (error) { if (error.code !== 'ENOENT') throw error }
        }
      }
      if (dependency.startsWith(SOURCE_ROOT + sep)) pending.push(dependency)
    }
    assert.ok(verified.size <= 200, 'Catalog source closure exceeded its review bound')
  }
  assert.ok(verified.size > 1)
  return { entry: 'src/user-raycast-catalog.ts', pinnedFiles: verified.size, productCommit: PRODUCT }
}

function verifyAcceptedInputs() {
  const buildFile = readPinnedFile(BUILD_RECEIPT, BUILD_RECEIPT_SHA256, 'Accepted reproducible-build input')
  const build = buildFile.value
  assert.equal(build.schema, 'tockteam-reproducible-normal-build-acceptance-input/v1')
  assert.equal(build.productCommit, PRODUCT)
  assert.equal(build.sourceRoot, SOURCE_ROOT)
  assert.equal(build.reproducible, true)
  assert.equal(build.reproducibility?.identical, true)
  assert.equal(build.reproducibility?.fileCountBuild1, 208)
  assert.equal(build.reproducibility?.fileCountBuild2, 208)
  assert.deepEqual(build.reproducibility?.differences, [])
  assert.equal(build.sourceArchiveGitBlobReceipt, ARCHIVE_RECEIPT)
  assert.equal(build.sourceArchiveGitBlobReceiptSha256, ARCHIVE_RECEIPT_SHA256)

  const archiveFile = readPinnedFile(ARCHIVE_RECEIPT, ARCHIVE_RECEIPT_SHA256, 'Source archive receipt')
  const archive = archiveFile.value
  assert.equal(archive.productCommit, PRODUCT)
  assert.equal(archive.sourceRoot, SOURCE_ROOT)
  assert.equal(archive.gitFree, true)
  const catalogSource = verifyCatalogSourceClosure(archive)

  const packageFile = readPinnedFile(PACKAGE_RESULT, PACKAGE_RESULT_SHA256, 'Accepted signed package result')
  const packageResult = packageFile.value
  assert.equal(packageResult.target, PRODUCT)
  assert.equal(packageResult.source?.root, SOURCE_ROOT)
  assert.equal(packageResult.source?.sourceArchiveGitBlobReceiptSha256, ARCHIVE_RECEIPT_SHA256)
  assert.equal(packageResult.build?.path, BUILD_RECEIPT)
  assert.equal(packageResult.build?.sha256, BUILD_RECEIPT_SHA256)
  assert.equal(packageResult.package?.signatureVerified, true)
  assert.equal(packageResult.package?.adHoc, true)
  assert.equal(packageResult.package?.inspection?.electron?.architecture, 'arm64')
  assert.equal(packageResult.package?.inspection?.electron?.version, '42.3.0')
  assert.equal(packageResult.package?.inspection?.version, '0.1.14')
  assert.equal(packageResult.package?.inspection?.assetCount, 66)
  assert.equal(packageResult.package?.inspection?.assetsVerified, true)
  assert.equal(packageResult.package?.inspection?.noticesVerified, true)
  assert.equal(packageResult.launched, false)
  assert.equal(packageResult.installed, false)
  assert.equal(packageResult.published, false)

  assert.equal(realpathSync(API_MODULE), API_MODULE)
  const apiStat = lstatSync(API_MODULE)
  assert.ok(apiStat.isFile() && !apiStat.isSymbolicLink())
  const apiBytes = readFileSync(API_MODULE)
  assert.equal(sha256(apiBytes), API_MODULE_SHA256)
  assert.ok(apiBytes.toString('utf8').includes(EXPECTED_OAUTH_ERROR), 'Signed SDK API must contain the expected local OAuth refusal')
  const oauthSource = readFileSync(join(SOURCE_ROOT, 'src/user-raycast-oauth-client.ts'), 'utf8')
  assert.ok(oauthSource.includes("if (!this.registration || this.redirectMethod !== 'web') throw Error('OAuth provider registration is unavailable')"),
    'Pinned OAuth client must reject app redirects before registration/network handling')

  return {
    buildReceipt: { path: BUILD_RECEIPT, sha256: BUILD_RECEIPT_SHA256 },
    sourceArchiveReceipt: { path: ARCHIVE_RECEIPT, sha256: ARCHIVE_RECEIPT_SHA256 },
    packageResult: { path: PACKAGE_RESULT, sha256: PACKAGE_RESULT_SHA256 },
    product: PRODUCT,
    sourceRoot: SOURCE_ROOT,
    catalogSource,
    signedApiModule: { path: 'dist/user-raycast/api.mjs', sha256: API_MODULE_SHA256 },
    packageIdentity: { app: packageResult.package.privateApp, asar: packageResult.package.asarPath, bundleSha256: packageResult.package.bundle.sha256 },
    oauth: { redirectMethod: 'app', expectedError: EXPECTED_OAUTH_ERROR, noAuthorizeOrTokenOperation: true },
  }
}

function makeFixtureBytes() {
  const manifest = {
    name: IDENTITY.extensionId,
    title: IDENTITY.title,
    author: AUTHOR,
    version: '1.0.0',
    commands: [{ name: IDENTITY.command, title: IDENTITY.title, mode: 'view' }],
    tools: [{ name: 'private-tool-check', title: 'Private Tool Check' }],
    ai: { modelProvider: 'private-provider-check.js', instructions: 'Local entry-point admission fixture.' },
  }
  const command = `'use strict'\n\nconst React = require('react')\nconst { Detail, OAuth } = require('@raycast/api')\n\nconst EXPECTED = ${JSON.stringify(EXPECTED_OAUTH_ERROR)}\nconst PARAMS = Object.freeze(${JSON.stringify(OAUTH_INPUT)})\n\nexports.default = function EntryPointAdmissionCheck() {\n  const [oauthText, setOAuthText] = React.useState('Checking local OAuth admission…')\n  React.useEffect(() => {\n    let current = true\n    const client = new OAuth.PKCEClient({ redirectMethod: OAuth.RedirectMethod.App })\n    client.authorizationRequest(PARAMS).then(() => {\n      if (current) setOAuthText('Unexpected: authorizationRequest unexpectedly succeeded')\n    }, error => {\n      if (!current) return\n      const message = error instanceof Error ? error.message : String(error)\n      setOAuthText(message === EXPECTED ? message : 'Unexpected local OAuth refusal: ' + message)\n    })\n    return () => { current = false }\n  }, [])\n  return React.createElement(Detail, { markdown: 'Entry Point Admission Ready\\n\\nLocal OAuth refusal: ' + oauthText })\n}\n`
  const toolMarker = `'use strict'\n// Inert manifest companion. It is neither a command nor imported by the fixture.\nmodule.exports = Object.freeze({ name: 'private-tool-check' })\n`
  const providerMarker = `'use strict'\n// Inert model-provider path marker. It is never imported or executed by this fixture.\nmodule.exports = Object.freeze({ name: 'private-provider-check' })\n`
  const files = Object.freeze({
    'package.json': Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`),
    'show.js': Buffer.from(command),
    'private-tool-check.js': Buffer.from(toolMarker),
    'private-provider-check.js': Buffer.from(providerMarker),
  })
  const hashes = Object.fromEntries(Object.entries(files).map(([name, bytes]) => [name, Object.freeze({ bytes: bytes.length, sha256: sha256(bytes) })]))
  return { manifest, files, hashes }
}

/**
 * Prepare one ordinary installed view and retain the manifest's unsupported non-command
 * declarations. This function seeds only an owned fixture/profile and never starts code.
 */
export async function prepare(fixture, userData) {
  const production = verifyAcceptedInputs()
  assert.equal(realpathSync(SOURCE_ROOT), SOURCE_ROOT)
  const runRoot = dirname(dirname(fixture))
  assert.equal(fixture, join(runRoot, 'first-party-command', IDENTITY.extensionId))
  assert.equal(userData, join(runRoot, 'user-data'))
  assertPrivateDirectory(runRoot, 'Owned run root')
  assertPrivateDirectory(dirname(fixture), 'Owned first-party fixture parent')
  assertPrivateDirectory(fixture, 'Owned fixture directory')
  assertPrivateDirectory(userData, 'Private app profile')
  assert.deepEqual(readdirSync(fixture), [], 'Fixture directory must start empty')

  const { manifest, files, hashes } = makeFixtureBytes()
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(fixture, name), bytes, { flag: 'wx', mode: 0o600 })
  for (const [name, expected] of Object.entries(hashes)) {
    const stat = lstatSync(join(fixture, name))
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && stat.uid === process.getuid())
    assert.equal(stat.mode & 0o777, 0o600)
    assert.equal(sha256(readFileSync(join(fixture, name))), expected.sha256)
  }

  const launcher = join(userData, 'launcher')
  if (!existsSync(launcher)) mkdirSync(launcher, { mode: 0o700 })
  assertPrivateDirectory(launcher, 'Private launcher state')
  const catalogOptions = { root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') }
  const { UserRaycastInstallCatalog } = await import(fileURL(join(SOURCE_ROOT, 'src/user-raycast-catalog.ts')))
  const catalog = new UserRaycastInstallCatalog(catalogOptions)
  const beforeIds = [...catalog.iterateIdentities()].filter(row => row.identity).map(row => row.id).sort()
  assert.deepEqual(beforeIds, [], 'Fresh private catalog must not contain prior extension entries')
  assert.equal(catalog.selected().id, 'legacy')
  assert.deepEqual(catalog.entry('legacy'), { id: 'legacy' })

  const candidate = await catalog.prepare(fixture, IDENTITY.command)
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.title, candidate.mode],
    [IDENTITY.extensionId, IDENTITY.command, IDENTITY.title, undefined])
  const approved = await catalog.approve(candidate.digest)
  assert.ok(approved?.install)
  assert.equal(approved.id, installationId)
  approved.install.enable()
  const inventory = approved.install.inventory()
  assert.equal(inventory?.enabled, true)
  assert.equal(inventory?.candidate.digest, candidate.digest)
  assert.deepEqual(inventory?.commands.map(command => command.command), [IDENTITY.command],
    'Tools and the AI model provider must not appear as installed commands')
  assert.equal(inventory?.commands[0]?.mode, 'view')
  assert.equal(catalog.selected().id, approved.id, 'Approval must select the installed extension')

  const installedRoot = join(catalogOptions.root, approved.id, 'current')
  const installedManifestBytes = readFileSync(join(installedRoot, 'package.json'))
  const installedManifest = JSON.parse(installedManifestBytes.toString('utf8'))
  assert.deepEqual(installedManifest, manifest, 'Catalog install must retain the non-command manifest metadata')
  for (const name of ['private-tool-check.js', 'private-provider-check.js']) {
    assert.equal(sha256(readFileSync(join(installedRoot, name))), hashes[name].sha256)
  }
  assert.deepEqual(readdirSync(fixture).sort(), Object.keys(files).sort())

  const reopened = new UserRaycastInstallCatalog(catalogOptions)
  const reopenedEntry = reopened.entry(approved.id)
  assert.deepEqual(reopenedEntry.inventory?.commands.map(command => command.command), [IDENTITY.command])
  assert.equal(reopenedEntry.inventory?.enabled, true)
  assert.deepEqual(JSON.parse(readFileSync(join(catalogOptions.root, approved.id, 'current', 'package.json'), 'utf8')), manifest)
  assert.deepEqual([...reopened.iterateIdentities()].filter(row => row.identity).map(row => row.id), [approved.id])
  assert.equal(reopened.selected().id, approved.id)

  const bundle = await import(fileURL(join(SOURCE_ROOT, 'scripts/raycast-private-bundle.mjs')))
  const sourceSeal = bundle.fingerprintMacBundle(fixture)
  assert.equal(sourceSeal.files, Object.keys(files).length)
  const fixtureContract = Object.freeze({
    schema: 'owned-entrypoint-admission-fixture/v1',
    identity: IDENTITY,
    author: AUTHOR,
    manifestSha256: sha256(files['package.json']),
    files: hashes,
    declarations: Object.freeze({ tools: Object.freeze(['private-tool-check']), modelProvider: 'private-provider-check.js' }),
    expectedInventoryCommands: Object.freeze(['show']),
    oauth: Object.freeze({ redirectMethod: 'app', ...OAUTH_INPUT, expectedError: EXPECTED_OAUTH_ERROR }),
  })
  const setupEvidence = Object.freeze({
    catalogPrepared: true, catalogApproved: true, commandEnabled: true, catalogReopened: true,
    inventoryCommandNames: [...(reopenedEntry.inventory?.commands.map(command => command.command) ?? [])],
    manifestAfterReopen: JSON.parse(readFileSync(join(catalogOptions.root, approved.id, 'current', 'package.json'), 'utf8')),
    markerFilesPreserved: Object.freeze(['private-tool-check.js', 'private-provider-check.js']),
    importOrExecutionRequested: false, oauthAuthorizationRequestOnly: true,
    authorizeCalled: false, tokenMethodsCalled: false, externalNetworkRequested: false,
    selectedIdBefore: 'legacy', selectedIdAfter: approved.id, sourceSeal,
    fixtureRootIdentity: assertPrivateDirectory(fixture, 'Owned fixture directory'),
    userDataIdentity: assertPrivateDirectory(userData, 'Private app profile'),
  })
  return {
    fixture, userData, catalogRoot: catalogOptions.root, install: reopenedEntry && reopened.installation(approved.id),
    inventory: reopenedEntry.inventory,
    identity: { ...IDENTITY, installationId: approved.id, digest: candidate.digest, sourceSeal },
    production, setupEvidence, fixtureContract,
  }
}
