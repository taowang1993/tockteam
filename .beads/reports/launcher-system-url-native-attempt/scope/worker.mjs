import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from '../saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam'
const node = repo + '/.stage/node-runtime/bin/node'
const [scopePath, sha256] = process.argv.slice(2)
assert.equal(dirname(scopePath), import.meta.dirname)
const receipt = checkedFile(scopePath, 65_536)
assert.equal(receipt.sha256, sha256)
const scope = JSON.parse(receipt.content)
assert.equal(scope.role, 'owned-native-open-url-f25-v1')
assert.equal(scope.stage, import.meta.dirname)
assert.deepEqual(directoryPin(scope.stage, true), scope.stageIdentity)
assert.deepEqual({ ...process.env }, scope.environment)
assert.equal(scope.environment.HOME, '/Users/taowang')
assert.deepEqual([process.execPath, process.version, process.umask()], [node, 'v24.20.0', 0o022])
assert.equal(execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), scope.sourceRevision)
assert.equal(execFileSync('/usr/bin/git', ['status', '--porcelain=v1', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' }), '')
for (const pin of scope.codePins) assert.deepEqual({ path: pin.path, ...checkedFile(pin.path, 256 * 1024 ** 2, false) }, pin)
assert.deepEqual(scope.limits, { starts: 1, nativeInspect: 1, nativeSend: 1, extensionChildren: 1 })
for (const key of ['ownInactiveElectronOnly', 'preEntryPlacementRequired', 'ownCDPOnly', 'appScopedInputOnly', 'preserveHome', 'stopOnNewSecurityAgent', 'exactFirstPartyLinkOnly', 'processAddressedURLDelivery']) assert.equal(scope.authority[key], true)
for (const key of ['focusable', 'globalInput', 'systemInstallation', 'LaunchServicesRegistration', 'defaultHandlerChange', 'arbitraryThirdPartyExecution', 'accounts', 'clipboard', 'KeychainInteraction', 'externalNetwork']) assert.equal(scope.authority[key], false)
assert.deepEqual(scope.appArgs, [
  '--main-display-authorized', '--open-url-command-link-only', '--disposable-installed', '--single-install',
  '--package-proof=' + scope.packageProof.path, '--package-proof-sha256=' + scope.packageProof.sha256,
  '--playwright-module=' + scope.playwright.physicalInput,
  '--system-url-helper-proof=' + scope.helper.path, '--system-url-helper-proof-sha256=' + scope.helper.sha256,
  '--system-url-delivery-approved',
])
process.argv = [node, scope.proofModule.path, ...scope.appArgs]
await import(pathToFileURL(scope.proofModule.path).href)
