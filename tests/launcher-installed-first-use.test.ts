import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, realpath, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { isOwnedFinderArtworkProofLookup, LAUNCHER_COLD_COMMAND_LINK_FIXTURE, LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG, resolveLauncherProofMode } from '../src/launcher-proof-mode.ts'
import { parseUserRaycastDeepLink } from '../src/user-raycast-deep-link.ts'
import { findFocusProofResidue } from '../scripts/trusted-raycast-focus-proof-client.ts'
import { runInstalledBundledVisual, runInstalledFirstUseSmoke } from '../scripts/launcher-installed-smoke.mjs'
// @ts-expect-error JavaScript harness helper is directly exercised here.
import { createInstalledBrowserErrorProof, installedPlaywrightPackagePath, shouldRemoveInstalledSmokeRoot } from '../scripts/launcher-installed-smoke.mjs'

test('bundled screenshots need a process observer and a browser connection before inspecting an installation', async () => {
  const request = { id: 'kaomoji', root: '', asarSha256: 'a'.repeat(64) } as const
  // JavaScript callers can omit these even though both are required by the declaration.
  const call = (extra: object) => Reflect.apply(runInstalledBundledVisual, undefined, [{ ...request, ...extra }])
  await assert.rejects(call({}), /process observer/i)
  await assert.rejects(call({ onStarted() {} }), /browser connection/i)
})

test('installed proof resolves Playwright from the package inventory, not the global root', () => {
  assert.equal(installedPlaywrightPackagePath([{ path: '/global/v11', dependencies: { '@playwright/cli': { path: '/global/v11/hash/node_modules/@playwright/cli' } } }]), join('/global/v11/hash/node_modules/@playwright/cli', 'package.json'))
  assert.throws(() => installedPlaywrightPackagePath([{ path: '/global/v11' }]), /one installed Playwright/u)
  assert.throws(() => installedPlaywrightPackagePath([{ dependencies: { '@playwright/cli': { path: 'relative' } } }]), /absolute/u)
  assert.throws(() => installedPlaywrightPackagePath([{ dependencies: { '@playwright/cli': { path: '/one' } } }, { dependencies: { '@playwright/cli': { path: '/two' } } }]), /one installed Playwright/u)
})

test('installed proof separates verified UI errors from expected connection teardown', () => {
  const observer = createInstalledBrowserErrorProof()
  observer.beginShutdown()
  observer.consoleError('Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING')
  observer.finishShutdown()
  assert.deepEqual(observer.proof.consoleErrors, [])
  assert.deepEqual(observer.proof.shutdownConsoleErrors, ['Failed to load resource: net::ERR_INCOMPLETE_CHUNKED_ENCODING'])
  for (const phase of ['active', 'shutdown']) {
    const unexpected = createInstalledBrowserErrorProof()
    if (phase === 'shutdown') unexpected.beginShutdown()
    unexpected.consoleError('Unhandled component failure')
    assert.throws(() => phase === 'active' ? unexpected.beginShutdown() : unexpected.finishShutdown())
  }
  const pageFailure = createInstalledBrowserErrorProof()
  pageFailure.beginShutdown(); pageFailure.pageError('Uncaught exception')
  assert.throws(() => pageFailure.finishShutdown())
})

const base = {
  isPackaged: true,
  argv: ['electron', '--tockteam-launcher-installed-smoke', '--tockteam-launcher-installed-first-use-smoke'],
  packagedSmokeEnabled: true,
  inactiveRequested: true,
  denyEffectsRequested: true,
  ipcConnected: true,
  nonce: 'a'.repeat(64),
}

for (const [name, patch] of [
  ['not packaged', { isPackaged: false }],
  ['packaged smoke gate missing', { packagedSmokeEnabled: false }],
  ['inactive flag missing', { inactiveRequested: false }],
  ['effect denial missing', { denyEffectsRequested: false }],
  ['inherited IPC missing', { ipcConnected: false }],
  ['nonce missing', { nonce: undefined }],
  ['nonce malformed', { nonce: 'not-a-nonce' }],
] as const) {
  test(`installed first-use proof fails closed when ${name}`, () => {
    assert.throws(() => resolveLauncherProofMode({ ...base, ...patch }), /installed first-use proof requires packaged smoke, inactive mode, denied effects, authenticated IPC, and a valid nonce/u)
  })
}

test('ordinary packaged and development modes remain unchanged', () => {
  assert.deepEqual(resolveLauncherProofMode({ ...base, argv: ['electron'], inactiveRequested: false, denyEffectsRequested: false }), { installedFirstUse: false, inactive: false, hidden: false })
  assert.deepEqual(resolveLauncherProofMode({ ...base, isPackaged: false, argv: ['electron'], packagedSmokeEnabled: false, inactiveRequested: true, denyEffectsRequested: true }), { installedFirstUse: false, inactive: true, hidden: false })
})

test('dedicated flag cannot silently fall through to ordinary smoke', () => {
  assert.throws(() => resolveLauncherProofMode({ ...base, argv: ['electron', '--tockteam-launcher-installed-first-use-smoke'], packagedSmokeEnabled: false }), /requires packaged smoke/u)
})

test('cold command-link proof requires installed first-use and one exact offline fixture link', () => {
  const flag = '--tockteam-launcher-cold-command-link-proof'
  const query = 'arguments=' + encodeURIComponent(JSON.stringify({ query: '  Target 李  ' }))
    + '&fallbackText=' + encodeURIComponent('Fallback 文') + '&launchType=background'
  const url = 'tockteam://extensions/Fixture%20Author/command-owner-proof/target?' + query
  const proof = resolveLauncherProofMode({ ...base, argv: [...base.argv, flag, url] })
  assert.equal(proof.coldCommandLink?.url, url)
  assert.equal(proof.coldCommandLink?.intent.name, 'target')
  assert.equal(proof.inactive, true)
  assert.equal(resolveLauncherProofMode({ ...base, argv: [...base.argv, url] }).coldCommandLink, undefined)

  assert.throws(() => resolveLauncherProofMode({ ...base, argv: ['electron', flag, url] }), /cold command-link proof requires installed first-use/u)
  for (const links of [[], [url, url], [url, 'tockteam:unknown'], [url.replace('target?', 'background?')], [url + '&unknown=1']]) {
    assert.throws(() => resolveLauncherProofMode({ ...base, argv: [...base.argv, flag, ...links] }), /one exact offline fixture link/u)
  }
  assert.throws(() => resolveLauncherProofMode({ ...base, argv: [...base.argv, flag, url], denyEffectsRequested: false }), /denied effects/u)
})

test('warm command-link proof is a profile-scoped receiver or the exact fixture sender', () => {
  const flag = LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG
  const fixture = LAUNCHER_COLD_COMMAND_LINK_FIXTURE
  const warmBase = { ...base, argv: [...base.argv, flag], explicitUserDataDir: true }

  const receiver = resolveLauncherProofMode(warmBase)
  assert.equal(receiver.warmCommandLink?.role, 'receiver')

  const intent = parseUserRaycastDeepLink(fixture.url)
  assert.ok(intent)
  const sender = resolveLauncherProofMode({ ...warmBase, argv: [...warmBase.argv, fixture.url] })
  assert.equal(sender.warmCommandLink?.role, 'sender')
  assert.equal(sender.warmCommandLink?.digest, fixture.digest)
  assert.equal(sender.warmCommandLink?.url, fixture.url)
  assert.deepEqual(sender.warmCommandLink?.intent, intent)

  assert.throws(() => resolveLauncherProofMode({ ...warmBase, argv: [...warmBase.argv, '--tockteam-launcher-cold-command-link-proof', fixture.url] }))
  assert.throws(() => resolveLauncherProofMode({ ...warmBase, explicitUserDataDir: false, argv: [...warmBase.argv, fixture.url] }))
  assert.throws(() => resolveLauncherProofMode({ ...base, argv: [...warmBase.argv, fixture.url] }))
  assert.throws(() => resolveLauncherProofMode({ ...warmBase, argv: [...warmBase.argv, 'tockteam:unknown'] }))
  assert.throws(() => resolveLauncherProofMode({ ...warmBase, argv: [...warmBase.argv, fixture.url, fixture.url] }))
  for (const argument of ['--toggle', '/foreign-vault', 'tocktutor://open?vault=Notes']) {
    assert.throws(() => resolveLauncherProofMode({ ...warmBase, argv: [...warmBase.argv, fixture.url, argument] }))
  }

  for (const patch of [
    { isPackaged: false },
    { packagedSmokeEnabled: false },
    { inactiveRequested: false },
    { denyEffectsRequested: false },
    { ipcConnected: false },
    { nonce: undefined },
    { nonce: 'not-a-nonce' },
  ]) {
    assert.throws(() => resolveLauncherProofMode({ ...warmBase, ...patch, argv: [...warmBase.argv, fixture.url] }))
  }
})

test('app-owned open-url command-link proof is a private receiver with no launch payload', () => {
  const flag = '--tockteam-launcher-open-url-command-link-proof'
  const fixture = LAUNCHER_COLD_COMMAND_LINK_FIXTURE
  const options = { ...base, argv: [...base.argv, flag], explicitUserDataDir: true }
  const proof = resolveLauncherProofMode(options)
  assert.deepEqual(proof.openUrlCommandLink, { ...fixture, intent: parseUserRaycastDeepLink(fixture.url) })
  assert.equal(proof.inactive, true)
  for (const patch of [{ argv: ['electron', flag] }, { explicitUserDataDir: false }, { ipcConnected: false },
    { denyEffectsRequested: false }, { nonce: undefined }, { inactiveRequested: false }]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, ...patch }), /proof/u)
  }
  for (const extra of [fixture.url, '--toggle', '/foreign-vault', 'tocktutor://open?vault=Notes',
    '--tockteam-launcher-cold-command-link-proof', LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, argv: [...options.argv, extra] }), /proof|select one/u)
  }
})

test('owned window close proof admits one exact command in an inactive private profile', () => {
  const flag = '--tockteam-launcher-owned-window-close-proof'
  const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Window1/user-data'
  const options = { ...base, explicitUserDataDir: true, userDataDir, argv: [...base.argv, '--user-data-dir=' + userDataDir, flag] }
  const proof = resolveLauncherProofMode(options)
  assert.equal(proof.ownedWindowClose?.extensionId, 'owned-window-close-proof')
  assert.equal(proof.ownedWindowClose?.command, 'show')
  assert.match(proof.ownedWindowClose?.digest ?? '', /^[a-f0-9]{64}$/u)
  assert.ok(Object.isFrozen(proof.ownedWindowClose))
  assert.equal(proof.installedFirstUse, true)
  assert.equal(proof.inactive, true)

  for (const patch of [{ argv: ['electron', flag] }, { explicitUserDataDir: false }, { userDataDir: '/private/tmp/ordinary-profile' },
    { isPackaged: false }, { packagedSmokeEnabled: false }, { ipcConnected: false }, { denyEffectsRequested: false },
    { nonce: undefined }, { inactiveRequested: false }]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, ...patch }), /proof/u)
  }
  for (const extra of [flag, '--toggle', '/foreign-vault', '--user-data-dir', '--user-data-dir=' + userDataDir,
    '--user-data-dir=/private/tmp/ordinary-profile', LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url,
    '--tockteam-launcher-cold-command-link-proof', LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG, '--tockteam-launcher-open-url-command-link-proof']) {
    assert.throws(() => resolveLauncherProofMode({ ...options, argv: [...options.argv, extra] }), /proof|select one/u)
  }
})

test('owned preferences proof admits only its dedicated inactive installed profile', () => {
  const flag = '--tockteam-launcher-owned-preferences-proof'
  const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Preferences1/user-data'
  const options = { ...base, explicitUserDataDir: true, userDataDir, argv: [...base.argv, '--user-data-dir=' + userDataDir, flag] }
  const proof = resolveLauncherProofMode(options)
  assert.equal(proof.ownedPreferences?.extensionId, 'owned-preferences-proof')
  assert.equal(proof.ownedPreferences?.command, 'open')
  assert.match(proof.ownedPreferences?.digest ?? '', /^[a-f0-9]{64}$/u)
  assert.ok(Object.isFrozen(proof.ownedPreferences))
  assert.equal(proof.ownedCommandPreferences?.extensionId, 'owned-command-preferences-proof')
  assert.equal(proof.ownedCommandPreferences?.command, 'open')
  assert.equal(proof.ownedCommandPreferences?.digest, '08255c843ae1792cfda68414acd7e523250412bec44f168cacb26bdeb12f81b5')
  assert.ok(Object.isFrozen(proof.ownedCommandPreferences))
  assert.equal(proof.installedFirstUse && proof.inactive && !proof.hidden, true)
  assert.equal(resolveLauncherProofMode(base).ownedPreferences, undefined)
  assert.equal(resolveLauncherProofMode(base).ownedCommandPreferences, undefined)

  for (const patch of [{ argv: ['electron', flag] }, { explicitUserDataDir: false }, { userDataDir: '/private/tmp/ordinary-profile' },
    { isPackaged: false }, { packagedSmokeEnabled: false }, { ipcConnected: false }, { denyEffectsRequested: false },
    { nonce: undefined }, { inactiveRequested: false }]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, ...patch }), /proof/u)
  }
  for (const extra of [flag, '--toggle', '/foreign-vault', '--user-data-dir', '--user-data-dir=' + userDataDir,
    '--tockteam-launcher-owned-window-close-proof', '--tockteam-launcher-cold-command-link-proof',
    '--tockteam-launcher-open-url-command-link-proof', LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, argv: [...options.argv, extra] }), /proof|select one/u)
  }
})

test('owned window options proof admits its pinned command with the same private profile gates', () => {
  const flag = '--tockteam-launcher-owned-window-options-proof'
  const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Options1/user-data'
  const options = { ...base, explicitUserDataDir: true, userDataDir, argv: [...base.argv, '--user-data-dir=' + userDataDir, flag] }
  const proof = resolveLauncherProofMode(options)
  assert.equal(proof.ownedWindowClose?.extensionId, 'owned-window-options-proof')
  assert.equal(proof.ownedWindowClose?.command, 'show')
  assert.ok(Object.isFrozen(proof.ownedWindowClose))
  assert.equal(proof.inactive && proof.installedFirstUse, true)
  for (const patch of [{ argv: ['electron', flag] }, { explicitUserDataDir: false }, { userDataDir: '/private/tmp/ordinary-profile' },
    { isPackaged: false }, { packagedSmokeEnabled: false }, { ipcConnected: false }, { denyEffectsRequested: false },
    { nonce: undefined }, { inactiveRequested: false }]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, ...patch }), /proof/u)
  }
  for (const extra of [flag, '--toggle', '/foreign-vault', '--user-data-dir=' + userDataDir,
    '--tockteam-launcher-owned-window-close-proof', '--tockteam-launcher-owned-preferences-proof',
    '--tockteam-launcher-cold-command-link-proof', '--tockteam-launcher-open-url-command-link-proof', LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, argv: [...options.argv, extra] }), /proof|select one/u)
  }
})

test('owned Finder artwork requires an exclusive inactive proof and the exact fixture snapshot', async t => {
  const flag = '--tockteam-launcher-owned-finder-artwork-proof'
  const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Finder1/user-data'
  const options = { ...base, explicitUserDataDir: true, userDataDir, argv: [...base.argv, '--user-data-dir=' + userDataDir, flag] }
  const proof = resolveLauncherProofMode(options)
  assert.equal(proof.inactive && proof.installedFirstUse && !proof.hidden, true)
  assert.equal(proof.ownedFinderArtwork?.extensionId, 'owned-finder-artwork-proof')
  assert.equal(proof.ownedFinderArtwork?.command, 'show')
  assert.match(proof.ownedFinderArtwork?.digest ?? '', /^[a-f0-9]{64}$/u)
  assert.ok(Object.isFrozen(proof.ownedFinderArtwork))
  assert.equal(resolveLauncherProofMode(base).ownedFinderArtwork, undefined)

  for (const patch of [{ argv: ['electron', flag] }, { explicitUserDataDir: false }, { userDataDir: '/private/tmp/ordinary-profile' },
    { isPackaged: false }, { packagedSmokeEnabled: false }, { ipcConnected: false }, { denyEffectsRequested: false },
    { nonce: undefined }, { inactiveRequested: false }]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, ...patch }), /proof/u)
  }
  for (const extra of [flag, '--toggle', '/foreign-vault', '--user-data-dir=' + userDataDir,
    '--tockteam-launcher-owned-window-options-proof', '--tockteam-launcher-owned-preferences-proof',
    LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, argv: [...options.argv, extra] }), /proof|select one/u)
  }

  const root = await realpath(await mkdtemp(join(tmpdir(), 'tockteam-finder-proof-policy-')))
  t.after(() => rm(root, { recursive: true, force: true }))
  const assets = join(root, 'assets'), document = join(assets, 'owned-document.txt'), folder = join(assets, 'owned-folder')
  await mkdir(folder, { recursive: true, mode: 0o700 })
  await writeFile(document, 'Synthetic Finder icon input\n', { flag: 'wx', mode: 0o600 })
  const fixture = proof.ownedFinderArtwork!
  const read = (path: string, candidate: Parameters<typeof isOwnedFinderArtworkProofLookup>[0] = fixture) =>
    isOwnedFinderArtworkProofLookup(candidate, assets, { kind: 'file-icon', path })
  assert.equal(read(document), true)
  assert.equal(read(folder), true)
  assert.equal(read(join(root, 'other.txt')), false)
  assert.equal(read(join(assets, 'other.txt')), false)
  assert.equal(read(document, { ...fixture, command: 'sibling' }), false)
  assert.equal(read(document, { ...fixture, extensionId: 'other-fixture' }), false)
  assert.equal(read(document, { ...fixture, digest: '0'.repeat(64) }), false)
  assert.equal(isOwnedFinderArtworkProofLookup(fixture, assets, { kind: 'system-icon', path: document }), false)
  assert.equal(isOwnedFinderArtworkProofLookup(fixture, assets, { kind: 'all' }), false)
  await rm(document)
  await symlink(folder, document)
  assert.equal(read(document), false)
  await rm(document)
  await mkdir(document)
  assert.equal(read(document), false)
})

test('owned Finder presentations require a dedicated inactive profile and exact confirmation', async () => {
  const flag = '--tockteam-launcher-owned-finder-presentations-proof'
  const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-FinderPresentations1/user-data'
  const argv = [...base.argv, '--user-data-dir=' + userDataDir, flag]
  const options = { ...base, argv, explicitUserDataDir: true, userDataDir }
  const fixture = resolveLauncherProofMode(options).ownedFinderPresentations
  assert.ok(fixture)
  assert.equal(fixture.extensionId, 'owned-finder-presentations-proof')
  assert.equal(fixture.command, 'show')
  assert.equal(fixture.menuCommand, 'menu')
  assert.ok(Object.isFrozen(fixture))
  assert.equal(resolveLauncherProofMode(base).ownedFinderPresentations, undefined)

  for (const patch of [{ argv: ['electron', flag] }, { explicitUserDataDir: false }, { userDataDir: '/private/tmp/ordinary-profile' },
    { isPackaged: false }, { denyEffectsRequested: false }, { inactiveRequested: false }, { ipcConnected: false }, { nonce: undefined }]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, ...patch }), /proof/u)
  }
  for (const extra of [flag, '--toggle', '--tockteam-launcher-owned-finder-artwork-proof', '/foreign-vault', '--user-data-dir=' + userDataDir]) {
    assert.throws(() => resolveLauncherProofMode({ ...options, argv: [...argv, extra] }), /proof|select one/u)
  }

  const { isOwnedFinderPresentationAlert } = await import('../src/launcher-proof-mode.ts')
  const request = {
    origin: { extensionId: fixture.extensionId, command: fixture.command, digest: fixture.digest, sessionId: 'fixture', revision: 1, requestId: 'alert-1' },
    title: 'Finder Artwork Confirmation', message: 'Confirm the synthetic Finder artwork.',
    primaryAction: { title: 'Confirm Finder Artwork', style: 'default' as const },
    dismissAction: { title: 'Dismiss Finder Artwork', style: 'cancel' as const }, rememberUserChoice: false,
    icon: { fileIcon: '/fixture/owned-document.txt' }, resolveArtwork: async () => 'owned',
  }
  assert.equal(isOwnedFinderPresentationAlert(request), true)
  const { resolveArtwork: _resolveArtwork, ...withoutArtwork } = request
  for (const changed of [{ ...request, origin: { ...request.origin, command: 'sibling' } },
    { ...request, origin: { ...request.origin, digest: '0'.repeat(64) } },
    { ...request, title: 'Another Alert' }, { ...request, rememberUserChoice: true },
    { ...request, primaryAction: { ...request.primaryAction, style: 'destructive' as const } },
    withoutArtwork]) assert.equal(isOwnedFinderPresentationAlert(changed), false)
})

test('installed first-use harness is inactive, authenticated, direct, and first-use-only', async () => {
  const main = await readFile(new URL('../src/main.ts', import.meta.url), 'utf8')
  const packaged = await readFile(new URL('../scripts/launcher-packaged-smoke.mjs', import.meta.url), 'utf8')
  const installed = await readFile(new URL('../scripts/launcher-installed-smoke.mjs', import.meta.url), 'utf8')
  const canIUse = await readFile(new URL('../scripts/trusted-raycast-can-i-use-installed-proof.mjs', import.meta.url), 'utf8')
  assert.match(main, /resolveLauncherProofMode\(/u)
  assert.match(main, /launcherProofMode\.installedFirstUse/u)
  assert.match(main, /app\.isPackaged && !launcherProofMode\.installedFirstUse/u)
  assert.match(packaged, /const manualMode = foregroundManualMode\(launchOptions\)/u)
  assert.match(packaged, /const foregroundManual = manualMode !== undefined/u)
  assert.match(packaged, /stdio: inactiveVisualProof \|\| foregroundManual \? \['ignore', 'pipe', 'pipe', 'ipc'\]/u)
  assert.match(packaged, /clearStartupDialogs\(workbench, inactiveVisualProof \? clickExactTextInactive/u)
  assert.match(packaged, /async function clickExactTextInactive[\s\S]*element\.click\(\)/u)
  const inactiveClick = packaged.slice(packaged.indexOf('async function clickExactTextInactive'), packaged.indexOf('async function clearStartupDialogs'))
  assert.doesNotMatch(inactiveClick, /bringToFront|Input\.dispatchMouseEvent/u)
  const canIUseStart = canIUse.indexOf('export async function runCanIUseInstalledSmoke')
  const canIUseFlow = canIUse.slice(canIUse.indexOf('const wait', canIUseStart), canIUse.indexOf('const paths', canIUseStart))
  assert.doesNotMatch(canIUseFlow, /launcher\.clickSelector\(/u)
  assert.match(packaged, /--use-mock-keychain/u)
  assert.match(packaged, /LAUNCHER_INSTALLED_FIRST_USE_FLAG/u)
  assert.match(installed, /installedFirstUseSession[\s\S]*runCanIUseInstalledSmoke[\s\S]*firstUseOnly: true/u)
  assert.match(installed, /evidence = process\.argv\.includes\(LAUNCHER_INSTALLED_FIRST_USE_FLAG\)\s*\n\s*\? await runInstalledFirstUseSmoke\(artifact, chromium\)\s*\n\s*: process\.platform/u)
  assert.match(installed, /launched\.assertRendererCdp\(\)\s+browser = await options\.chromium\.connectOverCDP\(/u)
  assert.match(installed, /directExecutable: identity\.executable/u)
  assert.match(installed, /findFocusProofResidue[\s\S]*observedProcesses/u)
  assert.match(installed, /focusProofDescendants[\s\S]*pathMarkers/u)
  assert.doesNotMatch(installed, /tockteam-trusted-raycast-/u)
  assert.match(installed, /processEvidence[\s\S]*cleanup\(\)/u)
  assert.match(installed, /checkpoints: Object\.freeze\(\{ final: finalCheckpoint, startup: startupCheckpoint \}\)/u)
  assert.match(installed, /launch: Object\.freeze\(\{ argv: Object\.freeze\(\[\.\.\.\(launched\.child\.spawnargs/u)
  assert.match(installed, /cleanupEvidence: cleanup\.processEvidence/u)
  assert.doesNotMatch(canIUseFlow, /Approve and Open/u)
  assert.match(canIUse, /bundled Can I Use was not installed on first launch/u)
  const firstUse = installed.slice(installed.indexOf('async function runInstalledFirstUseSmoke'), installed.indexOf('async function runMacInstalledSmoke'))
  assert.doesNotMatch(firstUse, /processTreesGone: true/u)
  assert.doesNotMatch(installed, /finalCheckpoint\.focusInconclusiveCount/u)
  assert.doesNotMatch(installed, /runSecondInstanceSmoke\([^)]*firstUse/iu)
})

test('private first-use and restart can use the same pre-entry guarded app launch', async () => {
  const installed = await readFile(new URL('../scripts/launcher-installed-smoke.mjs', import.meta.url), 'utf8')
  const transaction = installed.slice(installed.indexOf('async function runInstalledFirstUseSmoke'), installed.indexOf('async function runMacInstalledSmoke'))
  const session = installed.slice(installed.indexOf('async function installedFirstUseSession'), installed.indexOf('async function closeInstalledSession'))
  assert.equal(typeof runInstalledFirstUseSmoke, 'function')
  assert.match(transaction, /const first = await installedFirstUseSession\([^;\n]*\{\s*installRoot: destination, chromium, launch \}/u)
  assert.match(transaction, /const restarted = await installedFirstUseSession\([\s\S]*?\{\s*installRoot: destination,\s*chromium,\s*launch,/u)
  assert.match(session, /const launched = await launch\(/u)
  assert.match(session, /installed-first-use-ready[\s\S]*if \(workbenchOnly\) await launched\.workbench\.evaluate[\s\S]*launched\.assertRendererCdp\(\)[\s\S]*connectOverCDP/u)
  assert.match(session, /if \(workbenchOnly\) await cdp\.send\('Emulation\.setFocusEmulationEnabled', \{ enabled: true \}\)/u)
  assert.match(installed, /session\.launched\.launcher\?\.close\(\)/u)
})

test('first-use cleanup failure preserves the disposable root', () => {
  assert.equal(shouldRemoveInstalledSmokeRoot({ firstUse: true, processTreesGone: false }), false)
  assert.equal(shouldRemoveInstalledSmokeRoot({ firstUse: true, processTreesGone: true }), true)
  assert.equal(shouldRemoveInstalledSmokeRoot({ firstUse: false, processTreesGone: false }), true)
})

test('detached descendant identity remains residue until owned cleanup', () => {
  const before = [{ command: '/usr/bin/other', pgid: 1, pid: 10, ppid: 1 }]
  const observed = [{ command: '/tmp/tockteam-trusted-raycast-unique/child.mjs', pgid: 901, pid: 901, ppid: 900 }]
  const after = [...before, ...observed]
  assert.deepEqual(findFocusProofResidue(before, after, { gatePgid: 900, markers: ['/tmp/tockteam-first-use'], observedDescendants: observed }), observed)
  assert.deepEqual(findFocusProofResidue(before, before, { gatePgid: 900, markers: ['/tmp/tockteam-first-use'], observedDescendants: observed }), [])
})
