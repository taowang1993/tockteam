import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam'
const node = join(repo, '.stage/node-runtime/bin/node')
const head = 'add30a15fa6973fcf3d9ccc140a3e88aed784ca4'
const product = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const packagePath = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/result.json')
const packageSha = '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535'
const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-bundled-f25.noindex-v6p7o1'
const [scopePath, expectedScopeSha] = process.argv.slice(2)
assert.equal(dirname(scopePath), stage)
assert.deepEqual([process.execPath, process.version, process.umask()], [node, 'v24.20.0', 0o022])
const scopeReceipt = checkedFile(scopePath, 65536)
assert.equal(scopeReceipt.sha256, expectedScopeSha)
const scope = JSON.parse(scopeReceipt.content)
assert.equal(scope.stage, stage)
assert.deepEqual(directoryPin(stage, true), scope.stageIdentity)
assert.equal(scope.role, 'current-bundled-f25')
assert.equal(scope.sourceRevision, head)
assert.equal(scope.signedProduct, product)
assert.deepEqual({ ...process.env }, scope.environment)
assert.equal(scope.environment.HOME, '/Users/taowang')
assert.equal(scope.environment.TMPDIR, join(scope.root, 'tmp'))
assert.deepEqual(directoryPin(scope.parent), scope.cacheIdentity)
const rootPin = directoryPin(scope.root, true)
for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(String(rootPin[key]), scope.rootIdentity[key])
for (const pin of scope.codePins) {
  assert.deepEqual({ path: pin.path, ...checkedFile(pin.path, 256 * 1024 ** 2, false) }, pin)
}
const readPinnedJson = pin => JSON.parse(readFileSync(pin.path, 'utf8'))
const historical = readPinnedJson(scope.historicalBundledScope)
assert.deepEqual(scope.authority, historical.authority)
assert.deepEqual(scope.limits, { ...historical.limits, starts: 2, extensionChildren: 8 })
assert.deepEqual([scope.authority.accounts, scope.authority.clipboard, scope.authority.KeychainInteraction, scope.authority.globalInput, scope.authority.externalNetwork, scope.authority.nativeLoadProbe, scope.authority.nativeMenuApply], [false, false, false, false, false, false, false])
assert.deepEqual([scope.authority.ownInactiveElectronOnly, scope.authority.preEntryPlacementRequired, scope.authority.showInactive, scope.authority.ownCDPOnly, scope.authority.appScopedInputOnly, scope.authority.exactBundledTrustedOutputsOnly, scope.authority.singlePrivateInstall], [true, true, true, true, true, true, true])
assert.deepEqual([scope.packageProof.path, scope.packageProof.sha256, scope.expected.appPath], [packagePath, packageSha, join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/output/mac-arm64/TockTeam Desktop.app')])
assert.deepEqual(scope.appArgs, [
  '--main-display-authorized',
  '--package-proof=' + packagePath,
  '--package-proof-sha256=' + packageSha,
  '--playwright-module=' + scope.playwright.physicalInput,
  '--disposable-installed', '--single-install', '--bundled-installed-only',
])
assert.equal(scope.proofModule.path, join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'))
assert.equal(scope.scene.path, join(repo, 'scripts/raycast-bundled-installed-proof-scene.mjs'))
assert.deepEqual([scope.expected.captureFiles, scope.expected.geometry, scope.expected.pixels, scope.expected.colorScheme], [
  ['packaged-bundled-google-translate.png', 'packaged-bundled-kaomoji.png', 'packaged-bundled-can-i-use.png'],
  [1512, 949, 2], [3024, 1898], 'dark',
])
const binding = scope.packageBinding
assert.deepEqual([binding.draft.sha256, binding.rootVerification.sha256, binding.admission.sha256], [
  'aa7c3b47abd66d1b90974e8a9cf05d1fad88d8b573b38b34b4fe630171ff60da',
  'c0184f6ece5d1ba3f45f0e37426d86f938a5c3934214f0b708240b4375d249bf',
  'd79fc595ce800b4b383bdc27a28347c5cc6ce364d6b69bb1261a345ab12953c8',
])
const draft = readPinnedJson(binding.draft)
const rootVerification = readPinnedJson(binding.rootVerification)
const admission = readPinnedJson(binding.admission)
assert.deepEqual([draft.status, draft.product.sourceRevision, draft.product.packageProof.path, draft.product.packageProof.sha256], ['static_only', product, packagePath, packageSha])
assert.deepEqual([rootVerification.draftSha256, rootVerification.actualArchiveSha256, rootVerification.compiledSha256, rootVerification.staticOnly, rootVerification.appLaunched, rootVerification.rootReviewFindings], [binding.draft.sha256, scope.expected.asarSha256, scope.expected.mainSha256, true, false, 0])
assert.deepEqual([admission.packageProofSha256, admission.asarSha256, admission.mainSha256, admission.appLaunched, admission.extensionExecuted, admission.nativeEffects, admission.packageModified], [packageSha, scope.expected.asarSha256, scope.expected.mainSha256, false, false, false, false])
assert.deepEqual(Object.keys(scope.expected.identities).sort(), ['can-i-use', 'google-translate', 'kaomoji-search'])
assert.deepEqual(Object.values(scope.expected.identities).map(row => row.resolutionSha256), [draft.bundledChildren.resolutionHash, draft.bundledChildren.resolutionHash, draft.bundledChildren.resolutionHash])
process.argv = [node, scope.proofModule.path, ...scope.appArgs]
await import(pathToFileURL(scope.proofModule.path).href)
