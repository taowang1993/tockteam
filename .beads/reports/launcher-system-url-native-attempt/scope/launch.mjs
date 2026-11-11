import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from '../saved-menu-snapshot-custody-prepare.mjs'
import { readSystemUrlDeliveryHelper } from '/Users/taowang/projects/tockteam/scripts/raycast-system-url-delivery-host.mjs'
import { resolvePlaywrightBinding } from '/Users/taowang/projects/tockteam/scripts/capture-tocktutor.mjs'

const repo = '/Users/taowang/projects/tockteam', stage = import.meta.dirname
const [mode, head, expectedScopeSha] = process.argv.slice(2)
assert.ok(mode === '--prepare' || mode === '--run')
assert.match(head ?? '', /^[a-f0-9]{40}$/u)
assert.equal(process.execPath, repo + '/.stage/node-runtime/bin/node')
assert.deepEqual([process.version, process.umask(), process.env.HOME], ['v24.20.0', 0o022, '/Users/taowang'])
assert.equal(execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), head)
assert.equal(execFileSync('/usr/bin/git', ['status', '--porcelain=v1', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' }), '')
const hashPin = (path, maximum = 256 * 1024 ** 2) => ({ path, ...checkedFile(path, maximum, false) })
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const scopePath = join(stage, 'scope.json')

if (mode === '--prepare') {
  assert.equal(expectedScopeSha, undefined)
  directoryPin(stage, true)
  assert.throws(() => lstatSync(scopePath), { code: 'ENOENT' })
  const names = execFileSync('/bin/ps', ['-axo', 'comm='], { encoding: 'utf8', timeout: 5000, maxBuffer: 4 * 1024 ** 2 }).split('\n')
  assert.ok(names.every(row => row.trim().split('/').at(-1) !== 'SecurityAgent'), 'SecurityAgent present before proof')
  const packageProof = hashPin(repo + '/.cache/raycast-private-mac-package.noindex-dDaNco/result.json', 65_536)
  assert.equal(packageProof.sha256, '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535')
  const pkg = JSON.parse(readFileSync(packageProof.path, 'utf8'))
  assert.equal(pkg.sourceRevision, 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241')
  assert.deepEqual([pkg.signatureVerified, pkg.adHoc, pkg.homePreserved, pkg.installed, pkg.launched], [true, true, true, false, false])
  const helper = hashPin('/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-system-url-helper.noindex-DBz5U2/helper-proof.json', 65_536)
  assert.equal(helper.sha256, 'ad1cda5dc2fc46a9802dfebe09eb3367163f3e7a77e986b03087fcf531842491')
  const pinnedHelper = readSystemUrlDeliveryHelper(helper.path, helper.sha256)
  const previous = JSON.parse(readFileSync('/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-bundled-f25.noindex-v6p7o1/bundled-f25-scope.json', 'utf8'))
  const { proof: playwright } = resolvePlaywrightBinding(previous.playwright.physicalInput)
  assert.equal(playwright.moduleSha256, previous.playwright.moduleSha256)
  const controller = hashPin('/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-icon-editor-replay.noindex-GHPg97/owned-supervisor.mjs')
  assert.equal(controller.sha256, 'efaea5d5943423c237a71d51a8dcf3e0327350a1df4f218192439ff5c797be9e')
  const proofModule = hashPin(repo + '/scripts/raycast-packaged-desktop-proof.mjs')
  const lifecycleModule = hashPin(repo + '/scripts/tocktutor-installed-proof.mjs')
  const cleanupModule = hashPin(repo + '/scripts/trusted-raycast-process.mjs')
  const worker = hashPin(join(stage, 'worker.mjs'))
  const codePaths = [
    proofModule.path, lifecycleModule.path, cleanupModule.path, controller.path, worker.path, import.meta.filename,
    repo + '/scripts/launcher-packaged-smoke.mjs', repo + '/scripts/tocktutor-main-display-proof.mjs',
    repo + '/scripts/raycast-cold-command-link-proof-scene.mjs', repo + '/scripts/raycast-system-url-delivery-host.mjs',
    repo + '/scripts/raycast-system-url-delivery-proof.mjs', repo + '/scripts/raycast-private-installation.mjs',
    repo + '/scripts/raycast-private-bundle.mjs', repo + '/.stage/node-runtime/bin/node',
    helper.path, pinnedHelper.proof.executable.path, ...pinnedHelper.proof.sources.map(source => source.path),
    playwright.modulePath, playwright.manifestPath, ...playwright.bindings.map(binding => binding.path),
  ]
  const codePins = [...new Set(codePaths)].map(path => hashPin(path))
  assert.equal(codePins.find(pin => pin.path.endsWith('/.stage/node-runtime/bin/node')).sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
  const parent = join(repo, '.cache')
  directoryPin(parent)
  const root = realpathSync(mkdtempSync(join(parent, 'raycast-native-open-url-supervision.noindex-')))
  const temporary = join(root, 'tmp')
  mkdirSync(temporary, { mode: 0o700 })
  const environment = { ...process.env, TMPDIR: temporary }
  const appArgs = [
    '--main-display-authorized', '--open-url-command-link-only', '--disposable-installed', '--single-install',
    '--package-proof=' + packageProof.path, '--package-proof-sha256=' + packageProof.sha256,
    '--playwright-module=' + playwright.physicalInput,
    '--system-url-helper-proof=' + helper.path, '--system-url-helper-proof-sha256=' + helper.sha256,
    '--system-url-delivery-approved',
  ]
  const scope = {
    role: 'owned-native-open-url-f25-v1', sourceRevision: head, signedProduct: pkg.sourceRevision,
    stage, stageIdentity: directoryPin(stage, true), root, rootIdentity: identity(lstatSync(root, { bigint: true })),
    parent, parentIdentity: identity(lstatSync(parent, { bigint: true })), node: process.execPath,
    controller, worker, proofModule, lifecycleModule, cleanupModule, codePins, packageProof, helper, playwright, environment, appArgs,
    limits: { starts: 1, nativeInspect: 1, nativeSend: 1, extensionChildren: 1 },
    authority: {
      source: 'October 26 user permission for own inactive app checks; current goal and background app-scoped automation rule',
      ownInactiveElectronOnly: true, preEntryPlacementRequired: true, ownCDPOnly: true, appScopedInputOnly: true,
      preserveHome: true, stopOnNewSecurityAgent: true, exactFirstPartyLinkOnly: true, processAddressedURLDelivery: true,
      focusable: false, globalInput: false, systemInstallation: false, LaunchServicesRegistration: false,
      defaultHandlerChange: false, arbitraryThirdPartyExecution: false, accounts: false, clipboard: false,
      KeychainInteraction: false, externalNetwork: false,
    },
  }
  writeFileSync(scopePath, JSON.stringify(scope, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
  console.log(JSON.stringify({ phase: 'native-scope-prepared', scope: hashPin(scopePath, 65_536), root, appStarted: false, helperExecuted: false }))
} else {
  assert.match(expectedScopeSha ?? '', /^[a-f0-9]{64}$/u)
  const pin = hashPin(scopePath, 65_536)
  assert.equal(pin.sha256, expectedScopeSha)
  const scope = JSON.parse(readFileSync(scopePath, 'utf8'))
  assert.equal(scope.sourceRevision, head)
  assert.throws(() => lstatSync(join(scope.root, 'app-proof-started.json')), { code: 'ENOENT' }, 'This one-use native scope already started')
  for (const expected of scope.codePins) assert.deepEqual(hashPin(expected.path), expected)
  process.env.TMPDIR = scope.environment.TMPDIR
  assert.deepEqual({ ...process.env }, scope.environment)
  const { runStorageAppProof } = await import(pathToFileURL(scope.controller.path).href)
  await runStorageAppProof(pin)
}
