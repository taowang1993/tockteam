import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from '../saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam'
const node = join(repo, '.stage/node-runtime/bin/node')
const head = 'add30a15fa6973fcf3d9ccc140a3e88aed784ca4'
const product = 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'
const packagePath = join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/result.json')
const packageSha = '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535'
const [scopePath, expected] = process.argv.slice(2)
assert.equal(dirname(scopePath), import.meta.dirname)
assert.deepEqual([process.execPath, process.version, process.umask()], [node, 'v24.20.0', 0o022])
const scopeReceipt = checkedFile(scopePath, 65536)
assert.equal(scopeReceipt.sha256, expected)
const scope = JSON.parse(scopeReceipt.content)
assert.equal(scope.stage, import.meta.dirname)
assert.deepEqual(directoryPin(import.meta.dirname, true), scope.stageIdentity)
assert.equal(scope.role, 'current-reviewed-f25-guards')
assert.equal(scope.sourceRevision, head)
assert.equal(scope.signedProduct, product)
assert.deepEqual({ ...process.env }, scope.environment)
assert.equal(scope.environment.HOME, '/Users/taowang')
assert.equal(scope.environment.TMPDIR, join(scope.root, 'tmp'))
assert.deepEqual(directoryPin(scope.parent), scope.cacheIdentity)
for (const pin of scope.codePins) {
  assert.deepEqual({ path: pin.path, ...checkedFile(pin.path, 256 * 1024 ** 2, false) }, pin)
}
const bindingPins = scope.packageBinding
assert.deepEqual([bindingPins.draft.sha256, bindingPins.rootVerification.sha256, bindingPins.admission.sha256], [
  'aa7c3b47abd66d1b90974e8a9cf05d1fad88d8b573b38b34b4fe630171ff60da',
  'c0184f6ece5d1ba3f45f0e37426d86f938a5c3934214f0b708240b4375d249bf',
  'd79fc595ce800b4b383bdc27a28347c5cc6ce364d6b69bb1261a345ab12953c8',
])
const readPinnedJson = pin => JSON.parse(readFileSync(pin.path, 'utf8'))
const binding = readPinnedJson(bindingPins.draft)
const rootBinding = readPinnedJson(bindingPins.rootVerification)
const admission = readPinnedJson(bindingPins.admission)
assert.deepEqual([scope.guardFacts.path, scope.guardFacts.sha256], [
  '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-root-source.noindex-z6defF/matrix-guard-color-facts.json',
  '28cbb45f652db1a4b18e062fe5f2cc70df5b86eb56e88603878f70e9d0e91320',
])
const guardFacts = readPinnedJson(scope.guardFacts)
assert.equal(guardFacts.evidenceClass, 'source-evidence-only; historical accepted run facts for reuse in a separately reviewed current-source driver')
assert.deepEqual(guardFacts.guards.keys.map(row => [row.key.split('/')[0], row.key.split('/')[1], row.result]), scope.expected.guards)
assert.deepEqual(guardFacts.guards.captures, [])
assert.deepEqual(guardFacts.guards.controls, [])
assert.equal(guardFacts.guards.childWitnessCount, 7)
assert.deepEqual([
  guardFacts.restrictions.accounts, guardFacts.restrictions.globalInput, guardFacts.restrictions.realNativeEffects,
  guardFacts.restrictions.clipboardEffect, guardFacts.restrictions.keychain, guardFacts.restrictions.externalNetwork,
], [false, false, false, false, false, false])
assert.deepEqual([scope.limits.starts, scope.limits.extensionChildren, scope.expected.captureFiles.length], [1, 7, 0])
assert.deepEqual([binding.status, binding.product.sourceRevision, binding.product.packageProof.path, binding.product.packageProof.sha256],
  ['static_only', product, packagePath, packageSha])
assert.deepEqual([rootBinding.draftSha256, rootBinding.actualArchiveSha256, rootBinding.staticOnly, rootBinding.appLaunched, rootBinding.rootReviewFindings],
  [bindingPins.draft.sha256, scope.expected.asarSha256, true, false, 0])
assert.deepEqual([admission.packageProofSha256, admission.asarSha256, admission.mainSha256, admission.appLaunched,
  admission.extensionExecuted, admission.nativeEffects, admission.packageModified],
  [packageSha, scope.expected.asarSha256, '6f03987a51d2ad00e8a1cd627e3ebb56609c83c0759257a3f4a60acbbbff84f5', false, false, false, false])
assert.deepEqual(binding.debuggerHooks.map(row => [row.name, row.zeroBasedLine]), [
  ['color-before', 108940], ['color-native', 108943], ['notion-resolver', 25408], ['notion-caller', 33807],
])
assert.equal(scope.proofModule.path, join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'))
assert.equal(scope.scene.path, join(repo, 'scripts/raycast-reviewed-installed-proof-scene.mjs'))
assert.equal(scope.bundledScene.path, join(repo, 'scripts/raycast-bundled-installed-proof-scene.mjs'))
assert.equal(scope.packageProof.path, packagePath)
assert.equal(scope.packageProof.sha256, packageSha)
assert.equal(scope.authority.ownInactiveElectronOnly, true)
assert.equal(scope.authority.preEntryPlacementRequired, true)
assert.equal(scope.authority.ownCDPOnly, true)
assert.equal(scope.authority.appScopedInputOnly, true)
assert.equal(scope.authority.globalInput, false)
assert.equal(scope.authority.systemInstallation, false)
assert.equal(scope.authority.privateSingleInstallation, true)
assert.equal(scope.authority.privateInstallTransitions, false)
assert.equal(scope.authority.reviewedGuardsOnly, true)
assert.equal(scope.authority.focusable, false)
assert.equal(scope.authority.showInactive, true)
assert.equal(scope.authority.firstPartySyntheticStorageFixturesOnly, false)
assert.equal(scope.authority.exactApprovedDigestsOnly, true)
assert.equal(scope.authority.externalNetwork, false)
assert.equal(scope.authority.arbitraryThirdPartyExecution, false)
assert.equal(scope.authority.nativeLoadProbe, false)
assert.equal(scope.authority.accounts, false)
assert.equal(scope.authority.clipboard, false)
assert.equal(scope.authority.KeychainInteraction, false)
assert.equal(scope.authority.preserveHome, true)
assert.equal(scope.authority.stopOnNewSecurityAgent, true)
assert.deepEqual(scope.appArgs, [
  '--main-display-authorized',
  '--package-proof=' + packagePath,
  '--package-proof-sha256=' + packageSha,
  '--playwright-module=' + scope.playwright.physicalInput,
  '--disposable-installed',
  '--single-install',
  '--reviewed-installed-guards-only',
  '--reviewed-runtime-approved',
])
process.argv = [node, scope.proofModule.path, ...scope.appArgs]
await import(pathToFileURL(scope.proofModule.path).href)
