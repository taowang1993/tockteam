// Actual composed private Mac app, first-party commands, no global input or real accounts.
import assert from 'node:assert/strict'
import { createWarmCopyGate } from './command-link-warm-copy-gate.mjs'
import { prepareOpenUrlCommandLinkProof, runOpenUrlCommandLinkProof, emitPackagedOpenUrlCommandLink } from '/Users/taowang/projects/tockteam/scripts/raycast-cold-command-link-proof-scene.mjs'
import { execFile, execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs, promisify } from 'node:util'
import { SKIN_ID } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/plugins/skins/src/skin-ids.ts"
import { CdpPage, launchPackaged, freePort, waitFor, resolvePackagedLaunchEnvironment, smokeEnvironment } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/launcher-packaged-smoke.mjs"
import { armInstalledBeforeEntry, installInstalledPrimaryPlacement, collectInstalledProcesses } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/tocktutor-installed-proof.mjs"
import { superviseMainDisplayCapture } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/tocktutor-main-display-proof.mjs"
import { observeOwnedChild, spawnOwnedChild, stopTrackedChild } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/trusted-raycast-process.mjs"
import { commandOwnerCommands } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/user-raycast-command-owner-proof.mjs"
import { UserRaycastInstall } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/src/user-raycast-install.ts"
import { createUserRaycastApplicationHelper } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/src/user-raycast-application-helper.ts"
import { LAUNCHER_COLD_COMMAND_LINK_FIXTURE, LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG, LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG, LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED_ENV, LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG, LAUNCHER_OWNED_CLIPBOARD_APPROVED_ENV, LAUNCHER_OWNED_CLIPBOARD_PROOF_FLAG, LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG, LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG, LAUNCHER_OWNED_HUD_PROOF_FLAG, LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG, LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG, LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG, LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG, LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG, LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/src/launcher-proof-mode.ts"
import { resolvePlaywrightBinding, pngDimensions } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/capture-tocktutor.mjs"
import { adoptPrivateMacInstallation, createPrivateMacInstallation } from "/Users/taowang/projects/tockteam/scripts/raycast-private-installation.mjs"
import { fingerprintMacBundle, fingerprintMacBundleFile } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-private-bundle.mjs"
import { prepareBuildStorageProof, runBuildStorageProof } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-build-storage-proof-scene.mjs"
import { createOwnedFilePickerSetupOwnership } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-owned-file-picker-setup.mjs"
import { readOwnedFilePickerPreparation, writeOwnedFilePickerPreparation } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-owned-file-picker-preparation.mjs"
import { readOwnedPreferencePickerPreparation, prepareOwnedPreferencePickerStage, retireUnlaunchedPreferencePickerStage } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-owned-preference-picker-preparation.mjs"
import { readPrivateSavedMenuRestoreModule, verifyPackagedSavedMenuRestore } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-saved-menu-restore-proof-scene.mjs"
import { observeOwnedHudWindow } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-owned-hud-observation.mjs"
import { assertSystemUrlDeliveryMode, assertSystemUrlPermissionMode } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-system-url-delivery-proof.mjs"
import { readSystemUrlDeliveryHelper, invokeSystemUrlDeliveryHelper, runSystemUrlDeliveryFlow, invokeSystemUrlPermissionHelper, runSystemUrlPermissionFlow } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-macos-command-link-readiness.noindex-5xkQw1/warm-delivery-host-current.mjs'
import { readOwnedApplicationOpenPreparation, assertOwnedApplicationViewerCurrent, startOwnedApplicationViewer, runOwnedApplicationOpenProof, runOwnedApplicationViewerRegistration, summarizeOwnedOpenWithDiscovery } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-owned-application-open-runtime.mjs"
import { OWNED_APPLICATION_OPEN_DOCUMENT_SHA256, OWNED_OPEN_WITH_DOCUMENT_BASENAME } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-owned-application-open-proof-scene.mjs"
import { runOwnedClipboardProof } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-owned-clipboard-runtime.mjs"
import { waitForKeyboardSessionConsent, startKeyboardSessionWithApproval } from "/private/var/tmp/tockteam-open-refusal-release.noindex-lUdr7C/source/scripts/raycast-keyboard-session-consent.mjs"
export { createPrivateMacInstallation } from "/Users/taowang/projects/tockteam/scripts/raycast-private-installation.mjs"
export { prepareOpenUrlCommandLinkProof }

export function assertOwnedClipboardMode({ scene, approved = false, disposableInstalled = false, singleInstall = false } = {}) {
  assert.equal(typeof approved, 'boolean', 'Owned clipboard approval must be a boolean')
  if (scene !== 'owned-clipboard') {
    assert.equal(approved, false, 'Clipboard approval is exclusive to its scene')
    return false
  }
  assert.equal(approved, true, 'Owned clipboard verification requires explicit effect approval')
  assert.ok(disposableInstalled === true && singleInstall === true,
    'Owned clipboard verification requires --disposable-installed and --single-install')
  return true
}

export function assertOwnedKeyboardSessionMode({ scene, approved = false, stageAndWait = false, disposableInstalled = false, singleInstall = false } = {}) {
  assert.equal(typeof approved, 'boolean', 'Keyboard-session approval must be a boolean')
  assert.equal(typeof stageAndWait, 'boolean', 'Keyboard-session stage-and-wait mode must be a boolean')
  if (scene !== 'keyboard-session') {
    assert.ok(!approved && !stageAndWait, 'Keyboard-session approval is exclusive to its scene')
    return false
  }
  assert.ok(approved !== stageAndWait, 'Keyboard-session verification requires exactly one foreground approval path')
  assert.ok(disposableInstalled === true && singleInstall === true,
    'Keyboard-session verification requires --disposable-installed and --single-install')
  return true
}

export function assertOwnedPreferencePickersMode({ scene, approved = false, mainDisplayAuthorized = false,
  disposableInstalled = false, singleInstall = false, prepareOnly = false, preparedPath, preparedSha256 } = {}) {
  assert.equal(typeof approved, 'boolean', 'Preference picker approval must be a boolean')
  assert.equal(typeof prepareOnly, 'boolean', 'Preference picker preparation marker must be a boolean')
  const selected = scene === 'preference-pickers'
  if (!selected) {
    assert.ok(!approved && !prepareOnly && preparedPath === undefined && preparedSha256 === undefined,
      'Preference picker preparation and approval are exclusive to their scene')
    return false
  }
  assert.ok(disposableInstalled === true && singleInstall === true,
    'Preference picker verification requires --disposable-installed and --single-install')
  assert.ok(!(prepareOnly && approved), 'File-only preparation cannot assert native preference-picker approval')
  if (prepareOnly) {
    assert.equal(mainDisplayAuthorized, false, 'File-only preparation must not assert main-display authorization')
    assert.ok(preparedPath === undefined && preparedSha256 === undefined,
      'Preparation cannot consume an existing preference-picker stage')
  } else {
    assert.equal(approved, true, 'Native preference pickers require separate explicit approval')
    assert.equal(mainDisplayAuthorized, true, 'Native preference pickers require main-display authorization')
  }
  if (preparedPath !== undefined || preparedSha256 !== undefined) {
    assert.ok(!prepareOnly, 'Prepared preference-picker input is exclusive to runtime adoption')
    assert.ok(typeof preparedPath === 'string' && preparedPath.length > 0 && isAbsolute(preparedPath)
      && resolve(preparedPath) === preparedPath, 'Prepared preference-picker path must be canonical and absolute')
    assert.match(preparedSha256 ?? '', /^[a-f0-9]{64}$/u, 'Prepared preference-picker input requires a SHA-256 digest')
  }
  return true
}

export function assertOwnedApplicationOpenMode({ scene, disposableInstalled = false, singleInstall = false,
  approved = false, preparedPath, preparedSha256, installationReferenceText } = {}) {
  assert.equal(typeof approved, 'boolean', 'Owned application opening approval must be a boolean')
  const selected = scene === 'owned-application-open' || scene === 'owned-open-with'
  if (!selected) {
    assert.ok(!approved && preparedPath === undefined && preparedSha256 === undefined && installationReferenceText === undefined,
      'Application-opening preparation, installation reference, and approval are exclusive to their scene')
    return false
  }
  assert.equal(approved, true, 'Owned application opening requires explicit effect approval')
  assert.ok(disposableInstalled === true && singleInstall === true,
    'Owned application opening requires --disposable-installed and --single-install')
  assert.ok(typeof preparedPath === 'string' && isAbsolute(preparedPath) && resolve(preparedPath) === preparedPath,
    'Owned application opening requires a canonical preparation path')
  assert.match(preparedSha256 ?? '', /^[a-f0-9]{64}$/u, 'Owned application opening requires its preparation SHA-256')
  return true
}

export function parseOwnedApplicationOpenInstallationReference(value) {
  if (value === undefined) return undefined
  assert.equal(typeof value, 'string', 'Prepared installation reference must be a JSON string')
  assert.ok(Buffer.byteLength(value, 'utf8') <= 4096, 'Prepared installation reference exceeds 4096 UTF-8 bytes')
  const reference = JSON.parse(value)
  assert.ok(reference && typeof reference === 'object' && !Array.isArray(reference) &&
    Object.getPrototypeOf(reference) === Object.prototype, 'Prepared installation reference must be a plain JSON object')
  assert.deepEqual(Object.keys(reference).sort(), ['identity', 'path', 'schema', 'sha256'], 'Prepared installation reference has unexpected fields')
  assert.equal(reference.schema, 'private-mac-installation-prepared-reference/v1', 'Unknown prepared installation reference schema')
  assert.equal(typeof reference.path, 'string', 'Prepared installation path must be a string')
  assert.ok(isAbsolute(reference.path) && resolve(reference.path) === reference.path, 'Prepared installation path must be absolute and canonical')
  const cachePrefix = join(repo, '.cache') + '/raycast-installed-proof.noindex-'
  assert.ok(reference.path.startsWith(cachePrefix), 'Prepared installation must be inside an owned installed-proof cache root')
  const pathParts = reference.path.slice(cachePrefix.length).split('/')
  assert.equal(pathParts.length, 3, 'Prepared installation path has an unexpected depth')
  assert.match(pathParts[0], /^[A-Za-z0-9]+$/u, 'Prepared installation cache suffix is invalid')
  assert.deepEqual(pathParts.slice(1), ['transition.noindex', 'prepared-installation.json'],
    'Prepared installation path must use the canonical transition reference location')
  assert.match(reference.sha256 ?? '', /^[a-f0-9]{64}$/u, 'Prepared installation reference requires a SHA-256 digest')
  const identity = reference.identity
  assert.ok(identity && typeof identity === 'object' && !Array.isArray(identity) &&
    Object.getPrototypeOf(identity) === Object.prototype, 'Prepared installation identity must be a plain object')
  const identityKeys = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeMs', 'ctimeMs']
  assert.deepEqual(Object.keys(identity).sort(), [...identityKeys].sort(), 'Prepared installation identity has unexpected fields')
  for (const key of identityKeys) {
    assert.equal(typeof identity[key], 'number', 'Prepared installation ' + key + ' must be numeric')
    assert.ok(Number.isFinite(identity[key]) && identity[key] >= 0, 'Prepared installation ' + key + ' must be finite and nonnegative')
    if (!key.endsWith('Ms')) assert.ok(Number.isSafeInteger(identity[key]), 'Prepared installation ' + key + ' must be an integer')
  }
  assert.ok(identity.size > 0 && identity.size <= 256 * 1024, 'Prepared installation reference must be a bounded nonempty file')
  assert.equal(identity.mode, 0o100600, 'Prepared installation reference must identify a regular file with mode 0600')
  return reference
}

export async function retireUnlaunchedOwnedApplicationInstallation(privateInstall, error) {
  const receipt = { schema: 'owned-application-open-prelaunch-failure/v1', root: privateInstall.root,
    appSpawned: false, failure: String(error).slice(0, 4096), cleanupPassed: false, cleanupFailure: null }
  try {
    assert.equal(privateInstall.adoptedPreparedCopy, true, 'Prelaunch retirement requires an adopted copy')
    await privateInstall.settle()
    const removal = await privateInstall.removeOwnedCopies()
    assert.deepEqual(removal, { temporaryInstallRemoved: true, backupsRemoved: true, sourcePreserved: true })
    receipt.removal = removal
    receipt.cleanupPassed = true
  } catch (failure) { receipt.cleanupFailure = String(failure).slice(0, 4096) }
  return receipt
}

export function assertFinderConfirmationCancelMode({ requested = false, scene, disposableInstalled = false, singleInstall = false } = {}) {
  assert.equal(typeof requested, 'boolean', 'Confirmation cancel mode must be a boolean')
  if (!requested) return false
  assert.equal(scene, 'owned-finder-presentations', 'Confirmation cancel requires --owned-finder-presentations-only')
  assert.ok(disposableInstalled === true && singleInstall === true, 'Confirmation cancel requires --disposable-installed and --single-install')
  return true
}

export function assertFinderConfirmationPrimaryMode({ requested = false, scene, disposableInstalled = false, singleInstall = false, cancelRequested = false } = {}) {
  assert.equal(typeof requested, 'boolean', 'Confirmation primary mode must be a boolean')
  if (!requested) return false
  assert.equal(scene, 'owned-finder-presentations', 'Confirmation primary requires --owned-finder-presentations-only')
  assert.ok(disposableInstalled === true && singleInstall === true, 'Confirmation primary requires --disposable-installed and --single-install')
  assert.equal(cancelRequested, false, 'Select one confirmation result; primary and cancel modes are exclusive')
  return true
}

const dateProofAppearances = {
  // A fresh profile applies this fallback before its appearance is migrated.
  'default-dark': { activeId: null, fallbackTheme: 'dark' },
  'default-light': { activeId: null, fallbackTheme: 'light', version: 2 },
  'jade-light': { activeId: SKIN_ID.jade, fallbackTheme: 'light', version: 2 },
}

let pendingOwnedFilePickerSetup
let pendingOwnedFilePickerProfileRoot

export function packagedProofScene({ storageOnly = false, imageOnly = false, nativeOnly = false, iconEditorOnly = false, artworkOnly = false, nativeSVGArtworkOnly = false, nativeOwnerOnly = false, nativeQuitOnly = false, savedMenuRestoreOnly = false, backgroundRefreshOnly = false, commandNicknamesOnly = false, commandVisibilityOnly = false, commandArgumentsOnly = false, formEditingOnly = false, searchFallbacksOnly = false, noViewLifecycleOnly = false, noViewFeedbackOnly = false, noViewSchedulerOnly = false, bundledInstalledOnly = false, reviewedInstalledOnly = false, reviewedInstalledGuardsOnly = false, reviewedInstalledColorMenuOnly = false, reviewedInstalledNotionDefaultOnly = false, coldCommandLinkOnly = false, warmCommandLinkOnly = false, openUrlCommandLinkOnly = false, systemUrlPermissionOnly = false, dateControlsOnly = false, formPresentationOnly = false, preferencesEditorOnly = false, preferencePickersOnly = false, preferencePickersPreviewOnly = false, commandPreferencesOnly = false, extensionActionsOnly = false, sdkStorageOnly = false, sdkEnvironmentOnly = false, sdkToastOnly = false, sdkToastExpiryOnly = false, sdkToastMenuOnly = false, ownedWindowCloseOnly = false, ownedWindowOptionsOnly = false, ownedFinderArtworkOnly = false, ownedFinderPresentationsOnly = false, ownedHudOnly = false, ownedApplicationOpenOnly = false, ownedOpenWithOnly = false, ownedClipboardOnly = false, keyboardSessionOnly = false, collectionViewportOnly = false, collectionGridOnly = false, collectionGridArtworkOnly = false, detailOnly = false, detailMediaOnly = false, installApprovalOnly = false, submenuFormOnly = false, collectionChoicesOnly = false, collectionGridColorSvgOnly = false, collectionEmptyViewOnly = false, ownedFilePickerOnly = false } = {}) {
  assert.ok([storageOnly,imageOnly,nativeOnly,iconEditorOnly,artworkOnly,nativeSVGArtworkOnly,nativeOwnerOnly,nativeQuitOnly,savedMenuRestoreOnly,backgroundRefreshOnly,commandNicknamesOnly,commandVisibilityOnly,commandArgumentsOnly,formEditingOnly,searchFallbacksOnly,noViewLifecycleOnly,noViewFeedbackOnly,noViewSchedulerOnly,bundledInstalledOnly,reviewedInstalledOnly,reviewedInstalledGuardsOnly,reviewedInstalledColorMenuOnly,reviewedInstalledNotionDefaultOnly,coldCommandLinkOnly,warmCommandLinkOnly,openUrlCommandLinkOnly,systemUrlPermissionOnly,dateControlsOnly,formPresentationOnly,preferencesEditorOnly,preferencePickersOnly,preferencePickersPreviewOnly,commandPreferencesOnly,extensionActionsOnly,sdkStorageOnly,sdkEnvironmentOnly,sdkToastOnly,sdkToastExpiryOnly,sdkToastMenuOnly,ownedWindowCloseOnly,ownedWindowOptionsOnly,ownedFinderArtworkOnly,ownedFinderPresentationsOnly,ownedHudOnly,ownedApplicationOpenOnly,ownedOpenWithOnly,ownedClipboardOnly,keyboardSessionOnly,collectionViewportOnly,collectionGridOnly,collectionGridArtworkOnly,detailOnly,detailMediaOnly,installApprovalOnly,submenuFormOnly,collectionChoicesOnly,collectionGridColorSvgOnly,collectionEmptyViewOnly,ownedFilePickerOnly].filter(Boolean).length<=1, 'Select one exclusive proof scene')
  if(ownedFilePickerOnly)return 'owned-file-picker'
  if(keyboardSessionOnly)return 'keyboard-session'
  if(nativeSVGArtworkOnly)return 'native-svg-artwork'
  if(collectionEmptyViewOnly)return 'collection-empty-view'
  if(collectionChoicesOnly)return 'collection-choices'
  if(collectionGridColorSvgOnly)return 'collection-grid-color-svg'
  if(submenuFormOnly)return 'submenu-form'
  if(installApprovalOnly)return 'install-approval'
  if(detailMediaOnly)return 'detail-media'
  if(detailOnly)return 'detail'
  if(collectionGridArtworkOnly)return 'collection-grid-artwork'
  if(collectionGridOnly)return 'collection-grid'
  if(collectionViewportOnly)return 'collection-viewport'
  if(ownedWindowOptionsOnly)return 'owned-window-options'
  if(ownedWindowCloseOnly)return 'owned-window-close'
  if(ownedFinderArtworkOnly)return 'owned-finder-artwork'
  if(ownedFinderPresentationsOnly)return 'owned-finder-presentations'
  if(ownedHudOnly)return 'owned-hud'
  if(ownedOpenWithOnly)return 'owned-open-with'
  if(ownedApplicationOpenOnly)return 'owned-application-open'
  if(ownedClipboardOnly)return 'owned-clipboard'
  if(dateControlsOnly)return 'date-controls'
  if(formPresentationOnly)return 'form-presentation'
  if(preferencePickersPreviewOnly)return 'preference-pickers-preview'
  if(preferencePickersOnly)return 'preference-pickers'
  if(preferencesEditorOnly)return 'preferences-editor'
  if(commandPreferencesOnly)return 'command-preferences'
  if(sdkStorageOnly)return 'sdk-storage'
  if(sdkEnvironmentOnly)return 'sdk-environment'
  if(sdkToastOnly)return 'sdk-toast'
  if(sdkToastExpiryOnly)return 'sdk-toast-expiry'
  if(sdkToastMenuOnly)return 'sdk-toast-menu'
  if(commandArgumentsOnly)return 'command-arguments'
  if(formEditingOnly)return 'form-editing'
  if(extensionActionsOnly)return 'extension-actions'
  if(openUrlCommandLinkOnly)return 'open-url-command-link'
  if(systemUrlPermissionOnly)return 'system-url-permission'
  if(warmCommandLinkOnly)return 'warm-command-link'
  if(coldCommandLinkOnly)return 'cold-command-link'
  if(reviewedInstalledOnly)return 'reviewed-installed'
  if(reviewedInstalledGuardsOnly)return 'reviewed-installed-guards'
  if(reviewedInstalledColorMenuOnly)return 'reviewed-installed-color-menu'
  if(reviewedInstalledNotionDefaultOnly)return 'reviewed-installed-notion-default'
  if(bundledInstalledOnly)return 'bundled-installed'
  if(noViewFeedbackOnly)return 'no-view-feedback'
  if(noViewSchedulerOnly)return 'no-view-scheduler'
  if(noViewLifecycleOnly)return 'no-view-lifecycle'
  if(commandNicknamesOnly)return 'command-nicknames'
  if(commandVisibilityOnly)return 'command-visibility'
  if(searchFallbacksOnly)return 'search-fallbacks'
  if(backgroundRefreshOnly)return 'background-refresh'
  if(savedMenuRestoreOnly)return 'saved-menu-restore'
  return nativeQuitOnly ? 'native-quit' : nativeOwnerOnly ? 'native-owner' : artworkOnly ? 'native-artwork' : iconEditorOnly ? 'icon-editor' : nativeOnly ? 'native' : imageOnly ? 'images' : storageOnly ? 'storage' : 'commands'
}

/** A mode flag records the caller's separate approval step; it does not query or grant macOS permission. */
export function assertOwnedFilePickerMode({ scene, foregroundMainDisplayApproved = false, mainDisplayAuthorized = false, disposableInstalled = false, singleInstall = false, inputRoot, extendedDisplay = false, prepareOnly = false, preparedPath, preparedSha256, nativeTimeout = false, nativeInterruption, nativeObserverPath, nativeObserverSha256 } = {}) {
  const selected = scene === 'owned-file-picker'
  assert.equal(typeof nativeTimeout, 'boolean', 'Native FilePicker timeout marker must be a boolean')
  assert.ok(nativeInterruption === undefined || ['owner-close', 'replacement', 'both'].includes(nativeInterruption), 'Native FilePicker interruption kind must be owner-close, replacement, or both')
  assert.ok(!(nativeTimeout && nativeInterruption !== undefined), 'Native FilePicker timeout and interruption modes are exclusive')
  if (nativeTimeout || nativeInterruption !== undefined) {
    assert.ok(selected, 'Native FilePicker timeout is exclusive to its owned scene')
    assert.ok(typeof nativeObserverPath === 'string' && isAbsolute(nativeObserverPath) && resolve(nativeObserverPath) === nativeObserverPath
      && nativeObserverPath.endsWith('/native-menu-observer.node'), 'Native FilePicker timeout requires its pinned private observer path')
    assert.match(nativeObserverSha256 ?? '', /^[a-f0-9]{64}$/u, 'Native FilePicker timeout requires its observer SHA-256')
  } else assert.ok(nativeObserverPath === undefined && nativeObserverSha256 === undefined, 'Native observer options require a native FilePicker mode')
  assert.equal(typeof extendedDisplay, 'boolean', 'Owned FilePicker extended display marker must be a boolean')
  assert.ok(!extendedDisplay || selected, 'Owned FilePicker extended display marker is exclusive to its scene')
  assert.equal(typeof prepareOnly, 'boolean', 'Owned FilePicker preparation marker must be a boolean')
  assert.ok(!prepareOnly || selected, 'Owned FilePicker preparation is exclusive to its scene')
  assert.equal(foregroundMainDisplayApproved, selected && !prepareOnly, 'Foreground approval flag is exclusive to the owned FilePicker runtime')
  assert.ok(!prepareOnly || !mainDisplayAuthorized, 'File-only preparation must not assert foreground display approval')
  if (preparedPath !== undefined || preparedSha256 !== undefined) {
    assert.ok(selected && !prepareOnly, 'Prepared FilePicker input is exclusive to its runtime')
    assert.ok(typeof preparedPath === 'string' && preparedPath.length > 0 && isAbsolute(preparedPath) && resolve(preparedPath) === preparedPath, 'Prepared FilePicker path must be canonical and absolute')
    assert.match(preparedSha256 ?? '', /^[a-f0-9]{64}$/u, 'Prepared FilePicker requires a SHA-256 digest')
  }
  if (selected) {
    assert.ok(typeof inputRoot === 'string' && inputRoot.length > 0 && resolve(inputRoot) === inputRoot,
      'The owned FilePicker scene requires a nonempty canonical --owned-file-picker-input-root')
  } else {
    assert.ok(inputRoot === undefined, '--owned-file-picker-input-root is exclusive to the owned FilePicker scene')
  }
  if (selected) assert.ok((prepareOnly || mainDisplayAuthorized) && disposableInstalled && singleInstall,
    'Owned FilePicker requires --main-display-authorized, --foreground-main-display-approved, --disposable-installed, and --single-install')
  return selected
}

const installApprovalReloadConsoleDiagnostic = Object.freeze({
  "phase": "approval-reload-current-launcher",
  "text": "The Content Security Policy directive 'frame-ancestors' is ignored when delivered via a <meta> element."
})

const archivedProofAdapter = "/private/var/tmp/tockteam-command-links-warning.noindex-HcFrpd/read-current-package.mjs"
assert.equal(createHash('sha256').update(readFileSync(archivedProofAdapter)).digest('hex'), "1b58a5ca70ff0e3aab4c8a9edcafb0f164e60169538a8a7f4a57ca9b485a4511")
const { readArchivedMatrixPackage } = await import(pathToFileURL(archivedProofAdapter).href)
const repo='/Users/taowang/projects/tockteam',hash=bytes=>createHash('sha256').update(bytes).digest('hex'),read=path=>JSON.parse(readFileSync(path)),save=(path,value)=>writeFileSync(path,JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'})
const fileHash = path => fingerprintMacBundleFile(path).sha256
function privateProofDirectory(root) {
  const stat=lstatSync(root)
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===process.getuid()&&(stat.mode&0o077)===0,'Proof progress requires an owned private directory')
  assert.equal(realpathSync(root),root,'Proof progress requires a canonical root')
  return stat
}
/** Write diagnostic evidence before throwing, so an external guard can stop this process safely. */
export function createPackagedProofProgress(root, { baseline = [], now = () => new Date(), readConsumerPhase } = {}) {
  const stat=privateProofDirectory(root)
  const security=row=>/\/SecurityAgent(?:\s|$)/u.test(row.command)
  const existing=new Set(baseline.filter(security).map(identity))
  const record=(path,event)=>{
    const current=lstatSync(root)
    assert.ok(current.isDirectory()&&!current.isSymbolicLink()&&current.dev===stat.dev&&current.ino===stat.ino&&current.uid===stat.uid&&current.mode===stat.mode&&realpathSync(root)===root,'Proof progress directory changed')
    save(path,event)
  }
  let lastPhase,sequence=0,interruption
  return {
    phase: name => {
      if(interruption)throw interruption
      assert.ok(typeof name==='string'&&name.length>0&&name.length<=120,'Invalid proof phase')
      assert.ok(sequence<128,'Too many proof phases')
      const next=sequence+1,path=join(root,`proof-phase-${String(next).padStart(4,'0')}.json`)
      const event=Object.freeze({phase:name,sequence:next,recordedAt:now().toISOString(),path})
      record(path,event)
      lastPhase=event;sequence=next
      return event
    },
    checkpoint: report => {
      const path=join(root,'checks-before-cleanup.json')
      record(path,JSON.parse(JSON.stringify(report)))
      return path
    },
    inspectSecurityAgent: rows => {
      if(interruption)throw interruption
      const processes=rows.filter(row=>security(row)&&!existing.has(identity(row))).map(row=>Object.freeze({...row}))
      if(!processes.length)return
      let consumer={}
      if(readConsumerPhase)try{consumer={consumerPhase:JSON.parse(JSON.stringify(readConsumerPhase()))}}
      catch(error){consumer={consumerPhase:null,consumerPhaseFailure:String(error)}}
      const event=Object.freeze({kind:'security-agent',detectedAt:now().toISOString(),phase:lastPhase?.phase??'not-started',phaseReceipt:lastPhase??null,processes:Object.freeze(processes),...consumer})
      interruption=Object.assign(new Error('SecurityAgent appeared; stopping owned proof'),{proofInterruption:event})
      try{record(join(root,'security-agent-interruption.json'),event)}
      catch(error){interruption=Object.assign(new AggregateError([interruption,error],'SecurityAgent appeared; interruption evidence could not be saved'),{proofInterruption:event})}
      throw interruption
    },
    finalize: async (report, cleanup) => {
      await cleanup()
      const path=join(root,'result.json')
      record(path,report)
      return path
    },
  }
}
/** Outer guard only: capture supplies an owned consumer, never launch or attachment authority. */
export function supervisePackagedProof({ root, baseline, now, readConsumerPhase, capture, inspect, stop, cleanup, intervalMs }) {
  privateProofDirectory(root)
  const progressRoot=join(root,'supervisor-progress')
  mkdirSync(progressRoot,{mode:0o700})
  const progress=createPackagedProofProgress(progressRoot,{baseline,now,readConsumerPhase})
  progress.phase('supervisor-started')
  return superviseMainDisplayCapture({capture,stop,cleanup,intervalMs,inspect:()=>progress.inspectSecurityAgent(inspect())})
}
export function recordPackagedMainFaults(process, writeProof) {
  process.on('uncaughtExceptionMonitor', (error, origin) => {
    writeProof({ origin, message: String(error?.message ?? error), stack: String(error?.stack ?? error) })
  })
}
export function installPackagedNativeLoad(electron, path, expectedSha256, writeProof) {
  if (process.platform !== 'darwin' || process.type !== 'browser') throw Error('Native load proof requires macOS Electron Main')
  return electron.app.whenReady().then(() => {
    const fs=process.getBuiltinModule('fs'),paths=process.getBuiltinModule('path'),crypto=process.getBuiltinModule('crypto')
    if(!paths.isAbsolute(path)||paths.basename(path)!=='menu-native.node')throw Error('Invalid packaged native path')
    const file=fs.lstatSync(path)
    if(!file.isFile()||file.isSymbolicLink()||file.size<=0||file.size>8*1024*1024)throw Error('Invalid packaged native file')
    const sha256=crypto.createHash('sha256').update(fs.readFileSync(path)).digest('hex')
    if(sha256!==expectedSha256)throw Error('Packaged native file changed')
    const module=process.getBuiltinModule('module').createRequire(process.execPath)(path)
    if(module.abiVersion!==6||typeof module.create!=='function')throw Error('Packaged native ABI mismatch')
    const unexpected=()=>{throw Error('Unused native controller emitted a callback')},controller=module.create(unexpected,unexpected)
    controller.close()
    writeProof({succeeded:true,path,sha256,abiVersion:module.abiVersion,constructorClosed:true,visibleMenuCreated:false,globalInputPosted:false})
  })
}
/** Runs only inside an already authenticated owned Main inspector; draws offscreen. */
export async function verifyPackagedSymbolJobs(path, expectedSha256) {
  if (process.platform !== 'darwin' || process.type !== 'browser') throw Error('Symbol job proof requires macOS Electron Main')
  const fs=process.getBuiltinModule('fs'),paths=process.getBuiltinModule('path'),crypto=process.getBuiltinModule('crypto')
  const check=(value,message)=>{if(!value)throw Error(message)}
  check(paths.isAbsolute(path)&&paths.basename(path)==='menu-native.node','Invalid packaged native path')
  const stat=fs.lstatSync(path)
  check(stat.isFile()&&!stat.isSymbolicLink()&&stat.size>0&&stat.size<=8*1024*1024,'Invalid packaged native file')
  const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex')
  check(digest(fs.readFileSync(path))===expectedSha256,'Packaged native file changed')
  const module=process.getBuiltinModule('module').createRequire(process.execPath)(path)
  check(module.abiVersion===6&&module.launcherSymbolAbiVersion===1&&module.launcherArtworkAbiVersion===1,'Packaged symbol ABI mismatch')
  check(typeof module.renderLauncherSymbol==='function'&&typeof module.renderLauncherArtwork==='function','Packaged drawing exports missing')
  const queued=[]
  const describe=bytes=>{
    check(Buffer.isBuffer(bytes)&&bytes.length>=33&&bytes.length<=65536,'Invalid native PNG body')
    check(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))&&bytes.toString('ascii',12,16)==='IHDR','Invalid native PNG header')
    check(bytes.readUInt32BE(16)===80&&bytes.readUInt32BE(20)===80,'Native PNG geometry changed')
    return{bytes:bytes.length,sha256:digest(bytes),pixels:[80,80]}
  }
  const expectBusy=(operation,expected)=>{
    let value
    try{value=operation()}catch(error){check(error?.message===expected,'Unexpected capacity refusal: '+String(error));return true}
    if(value&&typeof value.then==='function')queued.push(value)
    throw Error('Native shared capacity did not refuse a ninth job')
  }
  try{
    // Completion callbacks cannot run during this synchronous admission loop.
    for(let index=0;index<8;index++)queued.push(module.renderLauncherSymbol('star.fill','#dc2626'))
    const symbolBusy=expectBusy(()=>module.renderLauncherSymbol('star.fill','#dc2626'),'Extension symbol rendering is busy.')
    const artworkBusy=expectBusy(()=>module.renderLauncherArtwork(Buffer.alloc(0)),'Extension icon rendering is busy.')
    const initial=await Promise.allSettled(queued)
    check(initial.length===8&&initial.every(result=>result.status==='fulfilled'),'An admitted native symbol job failed')
    const pngs=initial.map(result=>describe(result.value))
    const missing=module.renderLauncherSymbol('tockteam.proof.missing.symbol.20261106','#dc2626');queued.push(missing)
    let invalidNameRejected=false
    try{await missing}catch(error){invalidNameRejected=error?.message==='The extension icon could not be drawn.'}
    check(invalidNameRejected,'A missing native symbol must reject')
    const recovered=module.renderLauncherSymbol('star.fill','#dc2626');queued.push(recovered)
    const recoveredPNG=describe(await recovered)
    const artwork=module.renderLauncherArtwork(initial[0].value);queued.push(artwork)
    const artworkPNG=describe(await artwork)
    return{succeeded:true,pid:process.pid,executable:process.execPath,sha256:expectedSha256,abiVersion:6,launcherSymbolAbiVersion:1,launcherArtworkAbiVersion:1,admitted:8,symbolBusy,artworkBusy,initialCompleted:8,pngs,invalidNameRejected,recoveredPNG,artworkPNG,allQueuedJobsSettled:true,visibleMenuCreated:false,globalInputPosted:false}
  }finally{await Promise.allSettled(queued)}
}
export function readPrivateMacProof(path, expectedSha256, options = {}) {
  assert.equal(path, "/private/var/tmp/tockteam-artwork-warning-package.noindex-cgyLdv/package/signed-package.json", 'Require the exact current private package')
  assert.equal(expectedSha256, "9a2cfaff14ecad9443ab0638fcd3dd0e9a09413834841c1f134d2b5963dd3a97", 'Wrong current private package digest')
  const proof = readArchivedMatrixPackage(path, expectedSha256)
  assert.equal(proof.built, true)
  assert.equal(proof.installed, false)
  assert.equal(proof.launched, false)
  if (options.requireSigned) assert.equal(proof.signatureVerified, true)
  const root = dirname(path), app = realpathSync(proof.privateApp)
  assert.equal(proof.work, realpathSync(root))
  assert.ok(app.startsWith(root + '/') && app.endsWith('.app'))
  assert.equal(proof.executable, join(app,'Contents/MacOS/TockTeam Desktop'))
  assert.equal(proof.inspection.appPath, join(app,'Contents/Resources/app.asar'))
  assert.equal(proof.asarSha256, "4f3a63a57705e28fbd7e56ba682e17f22c9ed18cb6129c821be4f47d4e7a784f")
  for(const name of [proof.executable,proof.inspection.appPath]) {
    const stat = lstatSync(name)
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && realpathSync(name) === name)
  }
  if (options.requireBundleSeal || options.requireSigned) {
    assert.equal(proof.bundle?.sha256, "8d2cf933ef3a01fdc9f3b91b183c35f4df9a004510987b0a2348b5a8807b2c98")
  }
  assert.deepEqual(fingerprintMacBundle(app), proof.bundle)
  return proof
}
export function packagedProofFiles(root) {
  assert.equal(resolve(root),root);assert.equal(realpathSync(root),root);assert.ok(lstatSync(root).isDirectory(),'Protected output root must be a canonical directory')
  const files=[]
  const visit=directory=>{for(const entry of readdirSync(directory,{withFileTypes:true})){const path=join(directory,entry.name);if(entry.isDirectory())visit(path);else if(entry.isFile())files.push(path)}}
  visit(root);return files.sort()
}
const identity=row=>`${row.pid}:${row.birth}`
export function observePackagedExtensionChildren(rows, witnessed) {
  for (const row of rows) {
    const key = identity(row)
    if (!witnessed.has(key) && /tockteam-user-raycast-[^/]+\/child\.mjs(?:\s|$)/u.test(row.command)) witnessed.set(key, row)
  }
  return rows.filter(row => witnessed.has(identity(row)))
}
const census=()=>execFileSync('/bin/ps',['-axo','pid=,ppid=,pgid=,lstart=,command='],{encoding:'utf8',timeout:5000,env:{...process.env,LC_ALL:'C'}}).split('\n').flatMap(line=>{const m=line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u);return m?[{pid:+m[1],parent:+m[2],group:+m[3],birth:m[4],command:m[5]}]:[]})
// Capture links as links; never traverse profile links during a transition check.
const profileInventory = root => {
  const entries=[]
  const visit=relative=>{const path=join(root,relative),stat=lstatSync(path);if(stat.isSymbolicLink())entries.push({path:relative,link:readlinkSync(path)});else if(stat.isDirectory()){entries.push({path:relative,directory:true});for(const name of readdirSync(path).sort())visit(join(relative,name))}else{assert.ok(stat.isFile(),'Unexpected private profile entry');entries.push({path:relative,sha256:fileHash(path)})}}
  visit('');return entries
}

const protectedProofPaths = () => {
  const tracked=execFileSync('/usr/bin/git',['ls-files','-z'],{cwd:repo,maxBuffer:4*1024*1024,timeout:30000}).toString().split('\0').filter(Boolean)
  const outputs=packagedProofFiles(join(repo,'dist')).map(path=>path.slice(repo.length+1))
  return [...new Set([...tracked,...outputs])].filter(path=>lstatSync(join(repo,path)).isFile()).map(path=>join(repo,path))
}

export function assertKeyboardSessionExtendedDisplayMode({ scene, requested = false } = {}) {
  assert.equal(typeof requested, 'boolean', 'Keyboard-session extended-display request must be a boolean')
  assert.ok(!requested || scene === 'keyboard-session', '--keyboard-session-extended-display requires --keyboard-session-only')
  return requested
}

async function main(){
  const{values}=parseArgs({options:{'main-display-authorized':{type:'boolean'},'foreground-main-display-approved':{type:'boolean'},'owned-file-picker-only':{type:'boolean'},'owned-file-picker-timeout':{type:'boolean'},'owned-file-picker-interruption':{type:'string'},'owned-file-picker-observer':{type:'string'},'owned-file-picker-observer-sha256':{type:'string'},'owned-file-picker-extended-display':{type:'boolean'},'owned-file-picker-input-root':{type:'string'},'prepare-owned-file-picker':{type:'boolean'},'prepared-owned-file-picker':{type:'string'},'prepared-owned-file-picker-sha256':{type:'string'},'package-proof':{type:'string'},'package-proof-sha256':{type:'string'},'playwright-module':{type:'string'},'disposable-installed':{type:'boolean'},'single-install':{type:'boolean'},'build-storage-only':{type:'boolean'},'image-only':{type:'boolean'},'wider-raster-images':{type:'boolean'},'native-only':{type:'boolean'},'icon-editor-only':{type:'boolean'},'artwork-only':{type:'boolean'},'native-svg-artwork-only':{type:'boolean'},'native-svg-observer':{type:'string'},'native-svg-observer-sha256':{type:'string'},'native-owner-only':{type:'boolean'},'native-quit-only':{type:'boolean'},'native-owner-module':{type:'string'},'native-owner-module-sha256':{type:'string'},'saved-menu-restore-only':{type:'boolean'},'saved-menu-restore-module':{type:'string'},'saved-menu-restore-module-sha256':{type:'string'},'background-refresh-only':{type:'boolean'},'command-nicknames-only':{type:'boolean'},'command-visibility-only':{type:'boolean'},'command-arguments-only':{type:'boolean'},'form-editing-only':{type:'boolean'},'search-fallbacks-only':{type:'boolean'},'no-view-lifecycle-only':{type:'boolean'},'no-view-feedback-only':{type:'boolean'},'no-view-scheduler-only':{type:'boolean'},'bundled-installed-only':{type:'boolean'},'reviewed-installed-only':{type:'boolean'},'reviewed-installed-guards-only':{type:'boolean'},'reviewed-installed-color-menu-only':{type:'boolean'},'reviewed-installed-notion-default-only':{type:'boolean'},'reviewed-runtime-approved':{type:'boolean'},'cold-command-link-only':{type:'boolean'},'warm-command-link-only':{type:'boolean'},'open-url-command-link-only':{type:'boolean'},'system-url-helper-proof':{type:'string'},'system-url-helper-proof-sha256':{type:'string'},'system-url-delivery-approved':{type:'boolean'},'system-url-permission-only':{type:'boolean'},'system-url-permission-helper-proof':{type:'string'},'system-url-permission-helper-proof-sha256':{type:'string'},'system-url-permission-approved':{type:'boolean'},'date-controls-only':{type:'boolean'},'date-controls-remaining-only':{type:'boolean'},'form-presentation-only':{type:'boolean'},'preferences-editor-only':{type:'boolean'},'preference-pickers-only':{type:'boolean'},'preference-pickers-preview-only':{type:'boolean'},'prepare-preference-pickers':{type:'boolean'},'prepared-preference-pickers':{type:'string'},'prepared-preference-pickers-sha256':{type:'string'},'preference-pickers-approved':{type:'boolean'},'command-preferences-only':{type:'boolean'},'extension-actions-only':{type:'boolean'},'sdk-storage-only':{type:'boolean'},'sdk-environment-only':{type:'boolean'},'sdk-toast-only':{type:'boolean'},'sdk-toast-expiry-only':{type:'boolean'},'sdk-toast-menu-only':{type:'boolean'},'date-appearance':{type:'string'},'owned-window-close-only':{type:'boolean'},'owned-window-options-only':{type:'boolean'},'owned-finder-artwork-only':{type:'boolean'},'owned-finder-presentations-only':{type:'boolean'},'owned-finder-confirmation-cancel-only':{type:'boolean'},'owned-finder-confirmation-primary-only':{type:'boolean'},'owned-hud-only':{type:'boolean'},'owned-clipboard-only':{type:'boolean'},'owned-clipboard-approved':{type:'boolean'},'keyboard-session-only':{type:'boolean'},'keyboard-session-approved':{type:'boolean'},'keyboard-session-stage-and-wait':{type:'boolean'},'keyboard-session-extended-display':{type:'boolean'},'owned-application-open-only':{type:'boolean'},'owned-open-with-only':{type:'boolean'},'owned-application-open-approved':{type:'boolean'},'owned-application-open-prepared':{type:'string'},'owned-application-open-prepared-sha256':{type:'string'},'owned-application-open-installation':{type:'string'},'collection-viewport-only':{type:'boolean'},'collection-grid-only':{type:'boolean'},'collection-grid-artwork-source':{type:'string'},'detail-only':{type:'boolean'},'detail-media-only':{type:'boolean'},'install-approval-only':{type:'boolean'},'submenu-form-only':{type:'boolean'},'collection-choices-only':{type:'boolean'},'collection-grid-color-svg-only':{type:'boolean'},'collection-empty-view-only':{type:'boolean'}}})
  const dateControlsOnly = values['date-controls-only'] === true
  const dateControlsRemainingOnly = values['date-controls-remaining-only'] === true
  assert.ok(!(dateControlsOnly && dateControlsRemainingOnly), 'Choose either --date-controls-only or --date-controls-remaining-only')
  const dateControlsSelected = dateControlsOnly || dateControlsRemainingOnly
  const singleInstall=values['single-install']===true
  const reviewedInstalledOnly=values['reviewed-installed-only']===true
  const reviewedInstalledGuardsOnly=values['reviewed-installed-guards-only']===true
  const reviewedInstalledColorMenuOnly=values['reviewed-installed-color-menu-only']===true
  const reviewedInstalledNotionDefaultOnly=values['reviewed-installed-notion-default-only']===true
  const reviewedInstalledGuards=reviewedInstalledGuardsOnly||reviewedInstalledColorMenuOnly||reviewedInstalledNotionDefaultOnly
  const reviewedInstalled=reviewedInstalledOnly||reviewedInstalledGuards
  assert.ok(!reviewedInstalled||singleInstall&&values['disposable-installed']===true,'Reviewed command verification requires --disposable-installed and --single-install')
  assert.ok(reviewedInstalled||!values['reviewed-runtime-approved'],'--reviewed-runtime-approved requires --reviewed-installed-only, --reviewed-installed-guards-only, --reviewed-installed-color-menu-only or --reviewed-installed-notion-default-only')
  assert.ok(!reviewedInstalled||values['reviewed-runtime-approved']===true,'Requires separate reviewed runtime approval')
  assert.ok(values['bundled-installed-only']!==true||singleInstall&&values['disposable-installed']===true,'Bundled command verification requires --disposable-installed and --single-install')
  assert.ok(!singleInstall||values['disposable-installed']===true,'Single-install mode requires --disposable-installed')
  assert.ok(!(values['native-owner-only']===true&&values['disposable-installed']===true),'--native-owner-only cannot be combined with --disposable-installed')
  assert.ok(!(values['native-quit-only']===true&&values['disposable-installed']===true),'--native-quit-only cannot be combined with --disposable-installed')
  const collectionGridArtworkSource=values['collection-grid-artwork-source']
  const scene=packagedProofScene({storageOnly:values['build-storage-only']===true,imageOnly:values['image-only']===true,nativeOnly:values['native-only']===true,iconEditorOnly:values['icon-editor-only']===true,artworkOnly:values['artwork-only']===true,nativeSVGArtworkOnly:values['native-svg-artwork-only']===true,nativeOwnerOnly:values['native-owner-only']===true,nativeQuitOnly:values['native-quit-only']===true,savedMenuRestoreOnly:values['saved-menu-restore-only']===true,backgroundRefreshOnly:values['background-refresh-only']===true,commandNicknamesOnly:values['command-nicknames-only']===true,commandVisibilityOnly:values['command-visibility-only']===true,commandArgumentsOnly:values['command-arguments-only']===true,formEditingOnly:values['form-editing-only']===true,searchFallbacksOnly:values['search-fallbacks-only']===true,noViewLifecycleOnly:values['no-view-lifecycle-only']===true,noViewFeedbackOnly:values['no-view-feedback-only']===true,noViewSchedulerOnly:values['no-view-scheduler-only']===true,bundledInstalledOnly:values['bundled-installed-only']===true,reviewedInstalledOnly,reviewedInstalledGuardsOnly,reviewedInstalledColorMenuOnly,reviewedInstalledNotionDefaultOnly,coldCommandLinkOnly:values['cold-command-link-only']===true,warmCommandLinkOnly:values['warm-command-link-only']===true,openUrlCommandLinkOnly:values['open-url-command-link-only']===true,systemUrlPermissionOnly:values['system-url-permission-only']===true,dateControlsOnly:dateControlsSelected,formPresentationOnly:values['form-presentation-only']===true,preferencesEditorOnly:values['preferences-editor-only']===true,preferencePickersOnly:values['preference-pickers-only']===true,preferencePickersPreviewOnly:values['preference-pickers-preview-only']===true,commandPreferencesOnly:values['command-preferences-only']===true,extensionActionsOnly:values['extension-actions-only']===true,sdkStorageOnly:values['sdk-storage-only']===true,sdkEnvironmentOnly:values['sdk-environment-only']===true,sdkToastOnly:values['sdk-toast-only']===true,sdkToastExpiryOnly:values['sdk-toast-expiry-only']===true,sdkToastMenuOnly:values['sdk-toast-menu-only']===true,ownedWindowCloseOnly:values['owned-window-close-only']===true,ownedWindowOptionsOnly:values['owned-window-options-only']===true,ownedFinderArtworkOnly:values['owned-finder-artwork-only']===true,ownedFinderPresentationsOnly:values['owned-finder-presentations-only']===true,ownedHudOnly:values['owned-hud-only']===true,ownedApplicationOpenOnly:values['owned-application-open-only']===true,ownedOpenWithOnly:values['owned-open-with-only']===true,ownedClipboardOnly:values['owned-clipboard-only']===true,keyboardSessionOnly:values['keyboard-session-only']===true,collectionViewportOnly:values['collection-viewport-only']===true,collectionGridOnly:values['collection-grid-only']===true,collectionGridArtworkOnly:collectionGridArtworkSource!==undefined,detailOnly:values['detail-only']===true,detailMediaOnly:values['detail-media-only']===true,installApprovalOnly:values['install-approval-only']===true,submenuFormOnly:values['submenu-form-only']===true,collectionChoicesOnly:values['collection-choices-only']===true,collectionGridColorSvgOnly:values['collection-grid-color-svg-only']===true,collectionEmptyViewOnly:values['collection-empty-view-only']===true,ownedFilePickerOnly:values['owned-file-picker-only']===true}),storageOnly=scene==='storage',imageOnly=scene==='images',nativeOnly=scene==='native',iconEditorOnly=scene==='icon-editor',artworkOnly=scene==='native-artwork',nativeSVGArtworkOnly=scene==='native-svg-artwork',nativeOwnerOnly=scene==='native-owner',nativeQuitOnly=scene==='native-quit'
  const disposableInstalled=values['disposable-installed']===true
  const ownedApplicationOpenOnly=assertOwnedApplicationOpenMode({scene,disposableInstalled,singleInstall,approved:values['owned-application-open-approved']===true,
    preparedPath:values['owned-application-open-prepared'],preparedSha256:values['owned-application-open-prepared-sha256'],installationReferenceText:values['owned-application-open-installation']})
  const ownedApplicationOpenInstallationReference=ownedApplicationOpenOnly?parseOwnedApplicationOpenInstallationReference(values['owned-application-open-installation']):undefined
  const ownedClipboardOnly=assertOwnedClipboardMode({scene,disposableInstalled,singleInstall,approved:values['owned-clipboard-approved']===true})
  const keyboardSessionOnly=scene==='keyboard-session'
  const keyboardSessionExtendedDisplay=assertKeyboardSessionExtendedDisplayMode({scene,requested:values['keyboard-session-extended-display']===true})
  const keyboardSessionApproved=values['keyboard-session-approved']===true
  const keyboardSessionStageAndWait=values['keyboard-session-stage-and-wait']===true
  assertOwnedKeyboardSessionMode({scene,disposableInstalled,singleInstall,approved:keyboardSessionApproved,stageAndWait:keyboardSessionStageAndWait})
  const preparePreferencePickersOnly=values['prepare-preference-pickers']===true
  const preparedPreferencePickersPath=values['prepared-preference-pickers'],preparedPreferencePickersSha256=values['prepared-preference-pickers-sha256']
  const preferencePickersOnly=assertOwnedPreferencePickersMode({scene,disposableInstalled,singleInstall,mainDisplayAuthorized:values['main-display-authorized']===true,approved:values['preference-pickers-approved']===true,prepareOnly:preparePreferencePickersOnly,preparedPath:preparedPreferencePickersPath,preparedSha256:preparedPreferencePickersSha256})
  const preferencePickersPreviewOnly=scene==='preference-pickers-preview'
  const foregroundMainDisplayApproved=values['foreground-main-display-approved']===true
  const ownedFilePickerNativeTimeout=values['owned-file-picker-timeout']===true
  const ownedFilePickerNativeInterruption=values['owned-file-picker-interruption']
  const ownedFilePickerObserverPath=values['owned-file-picker-observer'],ownedFilePickerObserverSha256=values['owned-file-picker-observer-sha256']
  const ownedFilePickerExtendedDisplay=values['owned-file-picker-extended-display']===true
  const ownedFilePickerInputRoot=values['owned-file-picker-input-root']
  const prepareOwnedFilePickerOnly=values['prepare-owned-file-picker']===true
  const preparedOwnedFilePickerPath=values['prepared-owned-file-picker'],preparedOwnedFilePickerSha256=values['prepared-owned-file-picker-sha256']
  const ownedFilePickerOnly=assertOwnedFilePickerMode({scene,foregroundMainDisplayApproved,extendedDisplay:ownedFilePickerExtendedDisplay,mainDisplayAuthorized:values['main-display-authorized']===true,
    disposableInstalled,singleInstall,inputRoot:ownedFilePickerInputRoot,prepareOnly:prepareOwnedFilePickerOnly,preparedPath:preparedOwnedFilePickerPath,preparedSha256:preparedOwnedFilePickerSha256,
    nativeTimeout:ownedFilePickerNativeTimeout,nativeInterruption:ownedFilePickerNativeInterruption,nativeObserverPath:ownedFilePickerObserverPath,nativeObserverSha256:ownedFilePickerObserverSha256})
  const foregroundPicker=ownedFilePickerOnly||preferencePickersOnly||keyboardSessionOnly
  const savedMenuRestoreOnly=scene==='saved-menu-restore'
  const bundledInstalledOnly=scene==='bundled-installed'
  const coldCommandLinkOnly=scene==='cold-command-link'
  const warmCommandLinkOnly=scene==='warm-command-link'
  const openUrlCommandLinkOnly=scene==='open-url-command-link'
  const systemUrlPermissionOnly=scene==='system-url-permission'
  const permissionHelperPath=values['system-url-permission-helper-proof']
  const permissionHelperSha256=values['system-url-permission-helper-proof-sha256']
  const permissionApproval=values['system-url-permission-approved']===true
  const systemUrlPermission=assertSystemUrlPermissionMode({scene,disposableInstalled:values['disposable-installed'],singleInstall,helperProofPath:permissionHelperPath,helperProofSha256:permissionHelperSha256,approved:permissionApproval})
  assert.equal(systemUrlPermission,systemUrlPermissionOnly,'Permission-only CLI flags must select exactly the permission scene')
  const systemUrlDelivery=assertSystemUrlDeliveryMode({scene,disposableInstalled:values['disposable-installed'],singleInstall,helperProofPath:values['system-url-helper-proof'],helperProofSha256:values['system-url-helper-proof-sha256'],approved:values['system-url-delivery-approved']})
  assert.equal(scene, 'open-url-command-link', 'This prepared runner is limited to the running-app command link')
  assert.equal(systemUrlDelivery, true)
  const warmGate = createWarmCopyGate(process.env.TOCKTEAM_RAYCAST_WARM_GATE, process.env.TOCKTEAM_RAYCAST_WARM_GATE_SHA256)
  delete process.env.TOCKTEAM_RAYCAST_WARM_GATE
  delete process.env.TOCKTEAM_RAYCAST_WARM_GATE_SHA256
  assert.deepEqual(warmGate.control.package, { path: values['package-proof'], sha256: values['package-proof-sha256'] })
  const systemUrlHelper=systemUrlDelivery?readSystemUrlDeliveryHelper(values['system-url-helper-proof'],values['system-url-helper-proof-sha256']):undefined
  const systemUrlPermissionHelper=systemUrlPermissionOnly?readSystemUrlDeliveryHelper(permissionHelperPath,permissionHelperSha256):undefined
  const ownedWindowCloseOnly=scene==='owned-window-close',ownedWindowOptionsOnly=scene==='owned-window-options'
  const ownedFinderArtworkOnly=scene==='owned-finder-artwork'
  const ownedFinderPresentationsOnly=scene==='owned-finder-presentations'
  const confirmationCancelOnly=assertFinderConfirmationCancelMode({requested:values['owned-finder-confirmation-cancel-only']===true,
    scene,disposableInstalled,singleInstall})
  const confirmationPrimaryOnly=assertFinderConfirmationPrimaryMode({requested:values['owned-finder-confirmation-primary-only']===true,
    scene,disposableInstalled,singleInstall,cancelRequested:confirmationCancelOnly})
  const ownedHudOnly=scene==='owned-hud'
  const commandPreferencesOnly=scene==='command-preferences'
  assert.ok(!commandPreferencesOnly||singleInstall&&values['disposable-installed']===true,'Command preferences requires --disposable-installed and --single-install')
  const dateAppearance = values['date-appearance'] ?? 'default-dark'
  assert.ok(values['date-appearance'] === undefined || scene === 'date-controls', '--date-appearance requires --date-controls-only')
  assert.ok(Object.hasOwn(dateProofAppearances, dateAppearance), 'Unknown date proof appearance')
  const datePreferences = scene === 'date-controls' ? dateProofAppearances[dateAppearance] : undefined
  const signedScenes={
    'owned-file-picker': {label:'Owned FilePicker',reportKey:'ownedFilePicker',checkpoint:'afterOwnedFilePicker',singleDisposableInstall:true},
    'collection-choices': {label:'Collection Choices',reportKey:'collectionChoices',checkpoint:'afterCollectionChoices',singleDisposableInstall:true,
      load:()=>import('./raycast-collection-choices-proof-scene.mjs').then(({prepareCollectionChoicesProof:prepare,runCollectionChoicesProof:run})=>({prepare,run}))},
    'submenu-form': {label:'Submenu and Form',reportKey:'submenuForm',checkpoint:'afterSubmenuForm',singleDisposableInstall:true,
      load:()=>import('./raycast-submenu-form-proof-scene.mjs').then(({prepareSubmenuFormProof:prepare,runSubmenuFormProof:run})=>({prepare,run}))},
    'install-approval': {label:'Local extension approval',reportKey:'installApproval',checkpoint:'afterInstallApproval',
      load:()=>import('./raycast-install-approval-proof-scene.mjs').then(({prepareInstallApprovalProof:prepare,runInstallApprovalProof:run,installApprovalBeforeEntry:beforeEntry})=>({prepare,run,beforeEntry}))},
    'detail-media': {label:'Detail Media',reportKey:'detailMedia',checkpoint:'afterDetailMedia',singleDisposableInstall:true,
      load:()=>import('./raycast-detail-media-proof-scene.mjs').then(({prepareDetailMediaProof:prepare,runDetailMediaProof:run})=>({prepare,run}))},
    'detail': {label:'Detail',reportKey:'detail',checkpoint:'afterDetail',
      load:()=>import('./raycast-detail-proof-scene.mjs').then(({prepareDetailProof:prepare,runDetailProof:run})=>({prepare,run}))},
    'collection-grid-color-svg': {label:'Grid Color and SVG',reportKey:'collectionGridColorSvg',checkpoint:'afterCollectionGridColorSvg',
      load:()=>import('./raycast-grid-color-svg-proof-scene.mjs').then(({prepareCollectionGridColorSvgProof:prepare,runCollectionGridColorSvgProof:run})=>({prepare,run}))},
    'collection-grid-artwork': {label:'Grid artwork',reportKey:'collectionGridArtwork',checkpoint:'afterCollectionGridArtwork',
      load:()=>import('./raycast-collection-grid-artwork-proof-scene.mjs').then(({prepareCollectionGridArtworkProof,runCollectionGridArtworkProof:run})=>({
        prepare:(fixture,userData)=>prepareCollectionGridArtworkProof(fixture,userData,collectionGridArtworkSource),run,
      }))},
    'collection-grid': {label:'Collection Grid',reportKey:'collectionGrid',checkpoint:'afterCollectionGrid',singleDisposableInstall:true,
      load:()=>import('./raycast-collection-grid-proof-scene.mjs').then(({prepareCollectionGridProof:prepare,runCollectionGridProof:run})=>({prepare,run}))},
    'collection-viewport': {label:'Collection viewport',reportKey:'collectionViewport',checkpoint:'afterCollectionViewport',
      load:()=>import('./raycast-collection-viewport-proof-scene.mjs').then(({prepareCollectionViewportProof:prepare,runCollectionViewportProof:run})=>({prepare,run}))},
    'owned-window-options': {label:'Owned Window Options',reportKey:'ownedWindowOptions',checkpoint:'afterOwnedWindowOptions',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-window-options-proof-scene.mjs').then(({prepareOwnedWindowOptionsProof:prepare,runOwnedWindowOptionsProof:run})=>({prepare,run}))},
    'owned-clipboard': {label:'Owned Clipboard',reportKey:'ownedClipboard',checkpoint:'afterOwnedClipboard',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-clipboard-proof-scene.mjs').then(({prepareOwnedClipboardProof:prepare})=>({prepare,run:runOwnedClipboardProof}))},
    'keyboard-session': {label:'Keyboard and VoiceOver Check',reportKey:'keyboardSession',checkpoint:'afterKeyboardSession',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-keyboard-session-proof-scene.mjs').then(scene=>({
        prepare:(fixture,userData)=>scene.prepareKeyboardSessionProof(fixture,userData,keyboardSessionInputSnapshot),
        verify:scene.verifyPreparedKeyboardSessionProof,open:scene.openKeyboardSessionCommand,wait:scene.waitForKeyboardSessionSelections,readProgress:scene.readKeyboardSessionProgress,
      }))},
    'owned-application-open': {label:'Owned Application Opening',reportKey:'ownedApplicationOpen',checkpoint:'afterOwnedApplicationOpen',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-application-open-proof-scene.mjs').then(scene=>({
        prepare:(fixture,userData)=>({...scene.prepareOwnedApplicationOpenProof(fixture,userData,{viewerPath:ownedApplicationOpenPreparation.viewer.app}),startupArgs:[LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG]}),
        run:runOwnedApplicationOpenProof,
      }))},
    'owned-open-with': {label:'Owned Open With',reportKey:'ownedApplicationOpen',checkpoint:'afterOwnedOpenWith',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-application-open-proof-scene.mjs').then(scene=>({
        prepare:(fixture,userData)=>({...scene.prepareOwnedApplicationOpenProof(fixture,userData,{viewerPath:ownedApplicationOpenPreparation.viewer.app,variant:'open-with'}),startupArgs:[LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG]}),
        run:(page,options)=>runOwnedApplicationOpenProof(page,{...options,variant:'open-with'}),
      }))},
    'owned-hud': {label:'Owned HUD',reportKey:'ownedHud',checkpoint:'afterOwnedHud',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-hud-proof-scene.mjs').then(({prepareOwnedHudProof:prepare,runOwnedHudProof:run})=>({prepare,run}))},
    'owned-window-close': {label:'Owned window close',reportKey:'ownedWindowClose',checkpoint:'afterOwnedWindowClose',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-window-close-proof-scene.mjs').then(({prepareOwnedWindowCloseProof:prepare,runOwnedWindowCloseProof:run})=>({prepare,run}))},
    'owned-finder-artwork': {label:'Owned Finder Artwork',reportKey:'ownedFinderArtwork',checkpoint:'afterOwnedFinderArtwork',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-finder-artwork-proof-scene.mjs').then(({prepareOwnedFinderArtworkProof:prepare,runOwnedFinderArtworkProof:run})=>({prepare,run}))},
    'owned-finder-presentations': {label:confirmationPrimaryOnly?'Owned Confirmation Primary':confirmationCancelOnly?'Owned Confirmation Cancel':'Owned Finder Presentations',
      reportKey:confirmationPrimaryOnly?'ownedFinderConfirmationPrimary':confirmationCancelOnly?'ownedFinderConfirmationCancel':'ownedFinderPresentations',checkpoint:'afterOwnedFinderPresentations',singleDisposableInstall:true,
      load:()=>import('./raycast-owned-finder-presentations-proof-scene.mjs').then(scene=>({
        prepare:confirmationPrimaryOnly?scene.prepareOwnedFinderConfirmationPrimaryProof:confirmationCancelOnly?scene.prepareOwnedFinderConfirmationCancelProof:scene.prepareOwnedFinderPresentationsProof,
        run:scene.runOwnedFinderPresentationsProof,
      }))},
    'form-presentation': {label:'Form presentation',reportKey:'formPresentation',checkpoint:'afterFormPresentation',singleDisposableInstall:true,
      load:()=>import('./raycast-form-presentation-proof-scene.mjs').then(({prepareFormPresentationProof:prepare,runFormPresentationProof:run,verifyFormPresentationFixture:prepareReopen})=>({prepare,run,prepareReopen}))},
    'form-editing': {label:'Installed Form Editing',reportKey:'formEditing',checkpoint:'afterFormEditing',singleDisposableInstall:true,
      load:()=>import('./raycast-form-editing-proof-scene.mjs').then(({prepareFormEditingProof:prepare,runFormEditingProof:run})=>({prepare,run}))},
    'preferences-editor': {label:'Preferences editor',reportKey:'preferencesEditor',checkpoint:'afterPreferencesEditor',singleDisposableInstall:true,
      load:()=>import('./raycast-preferences-editor-proof-scene.mjs').then(({preparePreferencesEditorProof:prepare,runPreferencesEditorProof:run,preparePreferencesEditorReopen:prepareReopen})=>({prepare,run,prepareReopen}))},
    'preference-pickers-preview': {label:'Preference Picker Preview',reportKey:'preferencePickerPreview',checkpoint:'afterPreferencePickerPreview',singleDisposableInstall:true,
      load:()=>import('./raycast-preference-picker-proof-scene.mjs').then(({preparePreferencePickerProof:prepare,runPreferencePickerProof:run})=>({
        prepare:(fixture,userData)=>prepare(fixture,userData,{previewOnly:true}),run:(page,options)=>run(page,{...options,previewOnly:true})}))},
    'preference-pickers': {label:'Native Preference Pickers',reportKey:'preferencePickers',checkpoint:'afterPreferencePickers',singleDisposableInstall:true,
      load:()=>import('./raycast-preference-picker-proof-scene.mjs').then(({preparePreferencePickerProof:prepare,runPreferencePickerProof:run,adoptPreparedPreferencePickerProof:adopt})=>({prepare,run,adopt}))},
    'command-preferences': {label:'Command preferences',reportKey:'commandPreferences',checkpoint:'afterCommandPreferences',singleDisposableInstall:true,
      load:()=>import('./raycast-command-preferences-proof-scene.mjs').then(({prepareCommandPreferencesProof:prepare,runCommandPreferencesProof:run})=>({prepare,run}))},
    'sdk-storage': {label:'SDK Storage',reportKey:'sdkStorage',checkpoint:'afterSdkStorage',singleDisposableInstall:true,
      load:()=>import('./raycast-sdk-storage-proof-scene.mjs').then(({prepareSdkStorageProof:prepare,runSdkStorageProof:run,verifySdkStorageBeforeReopen:prepareReopen})=>({prepare,run,prepareReopen}))},
    'sdk-environment': {label:'SDK Environment',reportKey:'sdkEnvironment',checkpoint:'afterSdkEnvironment',singleDisposableInstall:true,
      load:()=>import('./raycast-sdk-environment-proof-scene.mjs').then(({prepareSdkEnvironmentProof:prepare,runSdkEnvironmentProof:run})=>({prepare,run}))},
    'sdk-toast': {label:'SDK Toast',reportKey:'sdkToast',checkpoint:'afterSdkToast',singleDisposableInstall:true,
      load:()=>import('./raycast-sdk-toast-proof-scene.mjs').then(({prepareSdkToastProof:prepare,runSdkToastProof:run})=>({prepare,run}))},
    'sdk-toast-menu': {label:'SDK Toast Menu',reportKey:'sdkToastMenu',checkpoint:'afterSdkToastMenu',singleDisposableInstall:true,
      load:()=>import('./raycast-sdk-toast-proof-scene.mjs').then(({prepareSdkToastMenuProof:prepare,runSdkToastMenuProof:run})=>({prepare,run}))},
    'sdk-toast-expiry': {label:'SDK Toast Expiry',reportKey:'sdkToastExpiry',checkpoint:'afterSdkToastExpiry',singleDisposableInstall:true,
      load:()=>import('./raycast-sdk-toast-proof-scene.mjs').then(({prepareSdkToastProof:prepare,runSdkToastExpiryProof:run})=>({prepare,run}))},
    'extension-actions': {label:'Extension Actions',reportKey:'extensionActions',checkpoint:'afterExtensionActions',singleDisposableInstall:true,
      load:()=>import('./raycast-extension-actions-proof-scene.mjs').then(({prepareExtensionActionsProof:prepare,runExtensionActionsProof:run})=>({prepare,run}))},
    'date-controls': {label:'Date controls',reportKey:'dateControls',checkpoint:'afterDateControls',singleDisposableInstall:true,
      load:()=>import('./raycast-date-controls-proof-scene.mjs').then(({prepareDateControlsProof:prepare,runDateControlsProof:run})=>({prepare,run}))},
    'open-url-command-link': {label:'Open URL command link',reportKey:'openUrlCommandLink',checkpoint:'afterOpenUrlCommandLink',singleDisposableInstall:true,
      load:()=>({prepare:prepareOpenUrlCommandLinkProof,run:runOpenUrlCommandLinkProof,emit:emitPackagedOpenUrlCommandLink})},
    'warm-command-link': {label:'Warm command link',reportKey:'warmCommandLink',checkpoint:'afterWarmCommandLink',singleDisposableInstall:true,
      load:()=>import('./raycast-cold-command-link-proof-scene.mjs').then(({prepareWarmCommandLinkProof:prepare,runWarmCommandLinkProof:run})=>({prepare,run}))},
    'cold-command-link': {label:'Cold command link',reportKey:'coldCommandLink',checkpoint:'afterColdCommandLink',singleDisposableInstall:true,
      load:()=>import('./raycast-cold-command-link-proof-scene.mjs').then(({prepareColdCommandLinkProof:prepare,runColdCommandLinkProof:run})=>({prepare,run}))},
    'background-refresh': {label:'Background refresh',reportKey:'backgroundRefresh',checkpoint:'afterBackgroundRefresh',singleDisposableInstall:true,
      load:()=>import('./raycast-background-refresh-proof-scene.mjs').then(({prepareBackgroundRefreshProof:prepare,runBackgroundRefreshProof:run})=>({prepare,run}))},
    'command-nicknames': {label:'Command nicknames',reportKey:'commandNicknames',checkpoint:'afterCommandNicknames',singleDisposableInstall:true,
      load:()=>import('./raycast-command-nicknames-proof-scene.mjs').then(({prepareCommandNicknamesProof:prepare,runCommandNicknamesProof:run,prepareCommandNicknamesReopen:prepareReopen})=>({prepare,run,prepareReopen}))},
    'command-visibility': {label:'Command visibility and order',reportKey:'commandVisibility',checkpoint:'afterCommandVisibility',singleDisposableInstall:true,
      load:()=>import('./raycast-command-visibility-proof-scene.mjs').then(({prepareCommandVisibilityProof:prepare,runCommandVisibilityProof:run,prepareCommandVisibilityReopen:prepareReopen})=>({prepare,run,prepareReopen}))},
    'command-arguments': {label:'Installed Command Arguments',reportKey:'commandArguments',checkpoint:'afterCommandArguments',singleDisposableInstall:true,
      load:()=>import('./raycast-command-arguments-proof-scene.mjs').then(({prepareCommandArgumentsProof:prepare,runCommandArgumentsProof:run})=>({prepare,run}))},
    'search-fallbacks': {label:'Search fallbacks',reportKey:'searchFallbacks',checkpoint:'afterSearchFallbacks',singleDisposableInstall:true,
      load:()=>import('./raycast-search-fallbacks-proof-scene.mjs').then(({prepareSearchFallbacksProof:prepare,runSearchFallbacksProof,verifySearchFallbacksBeforeReopen})=>({
        prepare,
        run:(page, options)=>runSearchFallbacksProof(page,{...options,withRestart:disposableInstalled}),
        ...(disposableInstalled?{prepareReopen:verifySearchFallbacksBeforeReopen}:{}),
      }))},
    'no-view-feedback': {label:'No-View Feedback',reportKey:'noViewFeedback',checkpoint:'afterNoViewFeedback',singleDisposableInstall:true,
      load:()=>import('./raycast-no-view-feedback-proof-scene.mjs').then(({prepareNoViewFeedbackProof:prepare,runNoViewFeedbackProof:run})=>({prepare,run}))},
    'no-view-scheduler': {label:'No-View Scheduler',reportKey:'noViewScheduler',checkpoint:'afterNoViewScheduler',singleDisposableInstall:true,
      load:()=>import('./raycast-no-view-scheduler-proof-scene.mjs').then(({prepareNoViewSchedulerProof:prepare,runNoViewSchedulerProof:run})=>({prepare,run}))},
    'no-view-lifecycle': {label:'No-view lifecycle',reportKey:'noViewLifecycle',checkpoint:'afterNoViewLifecycle',singleDisposableInstall:true,
      load:()=>import('./raycast-no-view-lifecycle-proof-scene.mjs').then(({prepareNoViewLifecycleProof:prepare,runNoViewLifecycleProof,prepareNoViewLifecycleReopen})=>({
        prepare,
        run:(page, options)=>runNoViewLifecycleProof(page,{...options,recurrence:disposableInstalled}),
        ...(disposableInstalled?{prepareReopen:prepareNoViewLifecycleReopen}:{}),
      }))},
    'collection-empty-view': {label:'Collection Empty View',reportKey:'collectionEmptyView',checkpoint:'afterCollectionEmptyView',
      load:()=>import('./raycast-collection-empty-view-proof-scene.mjs').then(({prepareCollectionEmptyViewProof:prepare,runCollectionEmptyViewProof:run})=>({prepare,run}))},
  }
  const signedProof=signedScenes[scene]
  const signedCommandScene=signedProof!==undefined
  const widerRasters=values['wider-raster-images']===true
  assert.ok(!widerRasters||imageOnly&&disposableInstalled&&singleInstall,
    'Wider raster image verification requires --image-only, --disposable-installed and --single-install')
  if(scene==='keyboard-session'||scene==='owned-file-picker'||scene==='collection-choices'||scene==='submenu-form'||scene==='form-presentation'||scene==='preferences-editor'||scene==='preference-pickers'||scene==='preference-pickers-preview'||scene==='extension-actions'||scene==='sdk-storage'||scene==='sdk-environment'||scene==='sdk-toast'||scene==='sdk-toast-expiry'||scene==='sdk-toast-menu'||scene==='command-arguments'||scene==='form-editing'||scene==='no-view-feedback'||scene==='no-view-scheduler')assert.ok(disposableInstalled&&singleInstall,
    signedProof.label+' verification requires --disposable-installed and --single-install')
  const installedIconEditor=iconEditorOnly&&disposableInstalled
  const emptyNative=nativeOnly||artworkOnly||nativeSVGArtworkOnly||nativeOwnerOnly||nativeQuitOnly
  assert.ok(!(emptyNative&&disposableInstalled),'Native-only scenes require the direct private signed app')
  assert.ok(nativeSVGArtworkOnly||(values['native-svg-observer']===undefined&&values['native-svg-observer-sha256']===undefined),'Native SVG observer options require --native-svg-artwork-only')
  if(nativeSVGArtworkOnly)assert.ok(typeof values['native-svg-observer']==='string'&&typeof values['native-svg-observer-sha256']==='string','A private SVG observer proof is required')
  if(!prepareOwnedFilePickerOnly&&!preparePreferencePickersOnly)assert.equal(values['main-display-authorized'],true,'Requires direct human main-display authorization')
  assert.equal(process.platform,'darwin')
  const nativeSVGScene=nativeSVGArtworkOnly?await import('./raycast-native-svg-artwork-proof-scene.mjs'):undefined
  const nativeSVGObserver=nativeSVGArtworkOnly?nativeSVGScene.readPrivateNativeSVGObserver(values['native-svg-observer'],values['native-svg-observer-sha256']):undefined
  const reviewedScene=reviewedInstalled?await import('./raycast-reviewed-installed-proof-scene.mjs'):undefined
  const reviewedPackage=reviewedScene?.reviewedInstalledPackage(values['package-proof-sha256'],reviewedInstalledNotionDefaultOnly)
  assert.ok(!savedMenuRestoreOnly||values['disposable-installed']!==true,'Saved menu restore requires the direct private signed app')
  if((signedProof||iconEditorOnly)&&disposableInstalled){
    const label=signedProof?.label??'Icon editor'
    assert.ok(iconEditorOnly||signedProof?.singleDisposableInstall,label+' requires the direct private signed app')
    assert.ok(singleInstall,label+' disposable installation requires --single-install')
  }
  assert.ok(savedMenuRestoreOnly||(values['saved-menu-restore-module']===undefined&&values['saved-menu-restore-module-sha256']===undefined),'Saved menu restore module options require --saved-menu-restore-only')
  const savedMenuRestoreModule=savedMenuRestoreOnly?readPrivateSavedMenuRestoreModule(values['saved-menu-restore-module'],values['saved-menu-restore-module-sha256']):undefined
  assert.ok(nativeOwnerOnly||nativeQuitOnly||(values['native-owner-module']===undefined&&values['native-owner-module-sha256']===undefined),'Native owner module options require --native-owner-only or --native-quit-only')
  if(nativeQuitOnly)assert.ok(typeof values['native-owner-module']==='string'&&typeof values['native-owner-module-sha256']==='string','A native quit module proof is required')
  if(nativeOwnerOnly)assert.ok(typeof values['native-owner-module']==='string'&&typeof values['native-owner-module-sha256']==='string','A native owner module proof is required')
  const nativeOwnerScene=(nativeOwnerOnly||nativeQuitOnly)?await import('./raycast-native-owner-proof-scene.mjs'):undefined
  const nativeOwnerModule=(nativeOwnerOnly||nativeQuitOnly)?nativeOwnerScene.readPrivateNativeOwnerModule(values['native-owner-module'],values['native-owner-module-sha256']):undefined
  const nativeQuitScene=nativeQuitOnly?await import('./raycast-native-quit-proof-scene.mjs'):undefined
  const ownedApplicationOpenPreparation=ownedApplicationOpenOnly?readOwnedApplicationOpenPreparation(values['owned-application-open-prepared'],values['owned-application-open-prepared-sha256'],{variant:scene==='owned-open-with'?'open-with':undefined,atApplications:scene==='owned-open-with'}):undefined
  const ownedFilePickerScene=ownedFilePickerOnly?await import('./raycast-owned-file-picker-proof-scene.mjs'):undefined
  const keyboardSessionScene=scene==='keyboard-session'?await import('./raycast-owned-keyboard-session-proof-scene.mjs'):undefined
  const preferencePickerScene=preferencePickersOnly?await import('./raycast-preference-picker-proof-scene.mjs'):undefined
  const ownedFilePickerNativeMode=ownedFilePickerNativeTimeout||ownedFilePickerNativeInterruption!==undefined
  const filePickerNativeObserver=ownedFilePickerNativeMode
    ?(await import('./raycast-native-svg-artwork-proof-scene.mjs')).readPrivateNativeSVGObserver(ownedFilePickerObserverPath,ownedFilePickerObserverSha256):undefined
  // Validate every externally supplied fixture byte and directory identity
  // before creating any disposable installation, profile, or proof root.
  const ownedFilePickerInputSnapshot=ownedFilePickerOnly?ownedFilePickerScene.snapshotOwnedFilePickerInputs(ownedFilePickerInputRoot):undefined
  const keyboardSessionInputSnapshot=keyboardSessionOnly?keyboardSessionScene.snapshotKeyboardSessionInput():undefined
  let setupOwnership
  const pkg=readPrivateMacProof(values['package-proof'],values['package-proof-sha256'],{requireBundleSeal:disposableInstalled||signedCommandScene||systemUrlPermissionOnly||nativeSVGArtworkOnly,requireSigned:nativeSVGArtworkOnly||savedMenuRestoreOnly||signedCommandScene||bundledInstalledOnly||reviewedInstalled||installedIconEditor||systemUrlPermissionOnly}),sourceAsar=pkg.inspection.appPath,asarSha256=fileHash(sourceAsar),sourceNative=join(pkg.privateApp,'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node'),nativeSha256=fileHash(sourceNative),binding=savedMenuRestoreOnly||systemUrlPermissionOnly?undefined:resolvePlaywrightBinding(values['playwright-module'])
  execFileSync('/usr/bin/codesign',['--verify','--deep','--strict',pkg.privateApp],{timeout:60000})
  const applicationHelperRelative='Contents/Resources/app.asar.unpacked/dist/user-raycast/applications-helper'
  const sourceApplicationHelperSha256=scene==='owned-open-with'?fileHash(join(pkg.privateApp,applicationHelperRelative)):undefined
  const bundledScene=bundledInstalledOnly?await import('./raycast-bundled-installed-proof-scene.mjs'):undefined
  const reviewedGuards=reviewedInstalledGuards?await import('./raycast-reviewed-installed-guards.mjs'):undefined
  reviewedScene?.assertReviewedInstalledPackage(pkg,asarSha256,reviewedPackage)
  const bundledIdentities=bundledScene?.readBundledInstalledInputs(pkg.privateApp,asarSha256)
  const filePickerPreparationBindings=ownedFilePickerOnly?{
    sourceRevision:execFileSync('/usr/bin/git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),
    packageProof:{path:values['package-proof'],sha256:values['package-proof-sha256']},
    playwrightModule:values['playwright-module']??null,extendedDisplay:ownedFilePickerExtendedDisplay,home:process.env.HOME,node:process.execPath,
    ...(ownedFilePickerNativeTimeout?{nativeTimeout:true,nativeObserver:filePickerNativeObserver}:{}),
    ...(ownedFilePickerNativeInterruption!==undefined?{nativeInterruption:ownedFilePickerNativeInterruption,nativeObserver:filePickerNativeObserver}:{}),
  }:undefined
  const preferencePickerPreparationBindings=preferencePickersOnly?{
    sourceRevision:execFileSync('/usr/bin/git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),
    packageProof:{path:values['package-proof'],sha256:values['package-proof-sha256']},
    playwrightModule:values['playwright-module']??null,home:process.env.HOME,node:process.execPath,
  }:undefined
  const preparedOwnedFilePicker=preparedOwnedFilePickerPath?readOwnedFilePickerPreparation({path:preparedOwnedFilePickerPath,sha256:preparedOwnedFilePickerSha256,
    bindings:filePickerPreparationBindings,inputRoot:ownedFilePickerInputRoot,inputSnapshot:ownedFilePickerInputSnapshot,protectedPaths:protectedProofPaths()}):undefined
  const preparedPreferencePickers=preparedPreferencePickersPath?readOwnedPreferencePickerPreparation({path:preparedPreferencePickersPath,
    sha256:preparedPreferencePickersSha256,bindings:preferencePickerPreparationBindings,protectedPaths:protectedProofPaths()}):undefined
  let prelaunchCleanup
  try{
  let privateInstall,root,profileRoot
  if(ownedFilePickerOnly){
    profileRoot=preparedOwnedFilePicker?.profileRoot??mkdtempSync('/tmp/raycast-packaged-desktop.noindex-')
    pendingOwnedFilePickerProfileRoot=profileRoot
    profileRoot=realpathSync(profileRoot)
    pendingOwnedFilePickerProfileRoot=profileRoot
    setupOwnership=createOwnedFilePickerSetupOwnership({root:profileRoot,receiptName:preparedOwnedFilePicker?'runtime-prelaunch-ownership.json':undefined})
    pendingOwnedFilePickerSetup=setupOwnership
    setupOwnership.publish()
    const installationRoot=preparedOwnedFilePicker?dirname(preparedOwnedFilePicker.root):mkdtempSync(join(repo,'.cache/raycast-installed-proof.noindex-'))
    setupOwnership.registerDirectory(installationRoot,'private-installation-root')
    const installationOptions={
      root:installationRoot,source:pkg.privateApp,asarSha256,bundle:pkg.bundle,
      copyBundle:async (from,pending,signal)=>{
        assert.equal(from,pkg.privateApp)
        assert.equal(lstatSync(from).dev,lstatSync(dirname(pending)).dev)
        await promisify(execFile)('/bin/cp',['-cRpP',from,pending],{signal,timeout:180000})
      },
    }
    privateInstall=preparedOwnedFilePicker?await adoptPrivateMacInstallation({...installationOptions,prepared:preparedOwnedFilePicker.installationReference}):createPrivateMacInstallation(installationOptions)
    setupOwnership.registerDirectory(privateInstall.root,'private-installation-transition-root')
    setupOwnership.registerDirectory(join(privateInstall.root,'Applications'),'private-installation-applications')
    setupOwnership.registerDirectory(privateInstall.backupDirectory,'private-installation-backups')
    root=privateInstall.root
  }else if(preparedPreferencePickers){
    root=preparedPreferencePickers.root
    profileRoot=preparedPreferencePickers.profileRoot
    prelaunchCleanup=error=>retireUnlaunchedPreferencePickerStage({state:preparedPreferencePickers,
      reference:{path:preparedPreferencePickersPath,sha256:preparedPreferencePickersSha256},privateInstall},error)
    privateInstall=await adoptPrivateMacInstallation({root:dirname(root),source:pkg.privateApp,asarSha256,bundle:pkg.bundle,
      prepared:preparedPreferencePickers.installationReference})
  }else if(ownedApplicationOpenInstallationReference){
    const installationRoot=dirname(dirname(ownedApplicationOpenInstallationReference.path))
    privateInstall=await adoptPrivateMacInstallation({root:installationRoot,source:pkg.privateApp,asarSha256,bundle:pkg.bundle,
      prepared:ownedApplicationOpenInstallationReference})
    prelaunchCleanup=async error=>{
      const receipt=await retireUnlaunchedOwnedApplicationInstallation(privateInstall,error)
      receipt.installationReference=ownedApplicationOpenInstallationReference
      console.error(JSON.stringify(receipt))
      if(!receipt.cleanupPassed)throw new AggregateError([error,Error(receipt.cleanupFailure)],'Prepared Open setup failed; owned state is held or unverified')
    }
    root=privateInstall.root
  }else{
    privateInstall=values['disposable-installed']?createPrivateMacInstallation({root:realpathSync(mkdtempSync(join(repo,'.cache/raycast-installed-proof.noindex-'))),source:pkg.privateApp,asarSha256,bundle:pkg.bundle}):undefined
    root=privateInstall?.root??realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  }
  const runtimeApp=privateInstall?.destination??pkg.privateApp,executable=join(runtimeApp,'Contents/MacOS/TockTeam Desktop'),asar=join(runtimeApp,'Contents/Resources/app.asar'),nativePath=join(runtimeApp,'Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node')
  // Signed owned-command proofs require a dedicated temporary profile.
  if(preparedPreferencePickers)profileRoot=preparedPreferencePickers.profileRoot
  else if(ownedApplicationOpenOnly)profileRoot=ownedApplicationOpenPreparation.root.path
  else if(!ownedFilePickerOnly)profileRoot=(ownedWindowCloseOnly||ownedWindowOptionsOnly||ownedFinderArtworkOnly||ownedFinderPresentationsOnly||ownedHudOnly||ownedClipboardOnly||commandPreferencesOnly||preferencePickersOnly||preferencePickersPreviewOnly||keyboardSessionOnly)&&privateInstall?realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-')):root
  const userData=join(profileRoot,'user-data'),fixture=join(root,'first-party-command'),output=join(root,'unpublished'),deadline=Date.now()+(privateInstall?1800000:600000)
  for(const path of emptyNative||savedMenuRestoreOnly||bundledInstalledOnly||systemUrlPermissionOnly?[userData,output]:[userData,fixture,output]){
    if(!preparedOwnedFilePicker&&!preparedPreferencePickers)mkdirSync(path,{mode:0o700})
    if(ownedFilePickerOnly)setupOwnership.registerDirectory(path,path===userData?'private-user-data-root':path===fixture?'first-party-fixture-root':'unpublished-output-root')
  }
  if(!preparedOwnedFilePicker&&!preparedPreferencePickers&&!emptyNative&&!savedMenuRestoreOnly&&!systemUrlPermissionOnly)save(join(userData,'skins.json'),datePreferences ?? {activeId:null,fallbackTheme:'dark'})
  if(bundledScene)await bundledScene.prepareBundledInstalledProof(userData)
  const storageFixtures=storageOnly?prepareBuildStorageProof(userData):undefined
  const imageScene=imageOnly?await import('./raycast-image-proof-scene.mjs'):undefined
  const imageFixtures=imageOnly?imageScene.prepareImageProofFixture(fixture,
    'http://127.0.0.1:'+await freePort()+(widerRasters?'/image.webp':'/image.png'),{widerRasters}):undefined
  const iconScene=iconEditorOnly?await import('./raycast-icon-editor-proof-scene.mjs'):undefined
  const iconFixtures=iconEditorOnly?iconScene.prepareIconEditorProofFixture(fixture):undefined
  const artworkScene=artworkOnly?await import('./raycast-native-artwork-proof-scene.mjs'):undefined
  let install,candidate,ownedFilePickerInputs
  if(ownedFilePickerOnly){
    const preparedInputs=preparedOwnedFilePicker?.inputs??ownedFilePickerScene.prepareOwnedFilePickerFixture(fixture,ownedFilePickerInputRoot)
    assert.deepEqual(preparedInputs.source,ownedFilePickerInputSnapshot,'Owned FilePicker inputs changed after pre-allocation validation')
    ownedFilePickerInputs=preparedInputs
    const extensionStateParent=join(userData,'launcher')
    if(!preparedOwnedFilePicker)mkdirSync(extensionStateParent,{mode:0o700})
    setupOwnership.registerDirectory(extensionStateParent,'extension-state-parent')
    install=new UserRaycastInstall(join(userData,'launcher/user-raycast-install'))
    if(preparedOwnedFilePicker){
      const state=install.status(),current=install.installedIdentity()
      assert.deepEqual([state.installed,state.enabled,state.digest,current?.candidate.command],[true,true,ownedFilePickerScene.OWNED_FILE_PICKER_DIGEST,ownedFilePickerScene.OWNED_FILE_PICKER_COMMAND],'Prepared FilePicker approval state changed')
      candidate=current.candidate
    }else candidate=install.prepare(fixture,ownedFilePickerScene.OWNED_FILE_PICKER_COMMAND)
    assert.equal(candidate.digest,ownedFilePickerScene.OWNED_FILE_PICKER_DIGEST,'Owned FilePicker command digest changed')
    if(!preparedOwnedFilePicker){install.approve(candidate.digest);install.enable()}
    setupOwnership.registerDirectory(join(userData,'launcher/user-raycast-install'),'approved-extension-install-root')
  }
  if(!storageOnly&&!emptyNative&&!savedMenuRestoreOnly&&!signedCommandScene&&!bundledInstalledOnly&&!reviewedInstalled&&!systemUrlPermissionOnly){
  if(!imageOnly&&!iconEditorOnly){
  save(join(fixture,'package.json'),{name:'command-owner-proof',title:'Offline Full Desktop Proof',author:'Fixture Author',commands:[{name:'show',title:'Primary Command',mode:'view',arguments:[{name:'query',type:'text',placeholder:'Primary Query',required:true},{name:'secret',type:'password',placeholder:'Primary Password',required:true}]},{name:'target',title:'Target Command',mode:'view',arguments:[{name:'query',type:'text',required:true}]},{name:'background',title:'Background Command',mode:'no-view',arguments:[{name:'query',type:'text',required:true}]}]})
  for(const[name,source]of Object.entries(commandOwnerCommands()))writeFileSync(join(fixture,name),source,{mode:0o600,flag:'wx'})
  }
  install=new UserRaycastInstall(join(userData,'launcher/user-raycast-install'));candidate=install.prepare(fixture,'show');install.approve(candidate.digest);if(!iconEditorOnly)install.enable()
  }
  const protectedFiles=preparedPreferencePickers?.protectedFiles??preparedOwnedFilePicker?.protectedFiles??protectedProofPaths().map(path=>({path,sha256:fileHash(path)}))
  if(!preparedOwnedFilePicker&&!preparedPreferencePickers)save(join(root,'protected-files.json'),protectedFiles)
  if(prepareOwnedFilePickerOnly){
    const controller=new AbortController(),handlers=new Map(['SIGINT','SIGTERM','SIGHUP'].map(signal=>[signal,()=>controller.abort(Error('File-only preparation interrupted: '+signal))]))
    for(const [signal,handler]of handlers)process.on(signal,handler)
    try{
      console.log(JSON.stringify({phase:'preparing-owned-file-picker-installation',root,isolatedProfileRoot:profileRoot,appSpawned:false}))
      await privateInstall.install(controller.signal)
      const installationReference=await privateInstall.prepareForHandoff(controller.signal)
      const prepared=writeOwnedFilePickerPreparation({root,profileRoot,inputs:ownedFilePickerInputs,installationReference,bindings:filePickerPreparationBindings,protectedFiles})
      console.log(JSON.stringify({phase:'owned-file-picker-prepared',...prepared,root,isolatedProfileRoot:profileRoot,appSpawned:false,foregroundApprovalAsserted:false,checksPassed:false,nativeAcceptance:false}))
      pendingOwnedFilePickerSetup=undefined;pendingOwnedFilePickerProfileRoot=undefined
      return
    }finally{for(const [signal,handler]of handlers)process.removeListener(signal,handler)}
  }
  if(preparePreferencePickersOnly){
    assert.ok(privateInstall&&preferencePickerScene&&preferencePickerPreparationBindings)
    const controller=new AbortController(),handlers=new Map(['SIGINT','SIGTERM','SIGHUP'].map(signal=>[signal,()=>controller.abort(Error('File-only preference-picker preparation interrupted: '+signal))]))
    for(const [signal,handler]of handlers)process.on(signal,handler)
    try{
      console.log(JSON.stringify({phase:'preparing-owned-preference-picker-installation',root,isolatedProfileRoot:profileRoot,appSpawned:false}))
      const prepared=await prepareOwnedPreferencePickerStage({root,profileRoot,privateInstall,
        installationOptions:{root:dirname(root),source:pkg.privateApp,asarSha256,bundle:pkg.bundle},
        prepare:()=>preferencePickerScene.preparePreferencePickerProof(fixture,userData),
        bindings:preferencePickerPreparationBindings,protectedFiles,signal:controller.signal})
      console.log(JSON.stringify({phase:'owned-preference-picker-stage-prepared',...prepared,root,isolatedProfileRoot:profileRoot,
        appSpawned:false,approvalAsserted:false,mainDisplayAuthorizationAsserted:false,checksPassed:false,nativeAcceptance:false}))
      return
    }finally{await privateInstall.settle();for(const [signal,handler]of handlers)process.removeListener(signal,handler)}
  }
  const report={startedAt:new Date().toISOString(),sourceRevision:execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),root,authorization:keyboardSessionExtendedDisplay?{provider:'user-authorized-extended-display',requestedBy:'--keyboard-session-extended-display',extendedDisplayGuardUsed:true}:ownedFilePickerExtendedDisplay?{text:'You can use the extended display now.',date:'2026-11-13',provider:'user-authorized-extended-display',extendedDisplayGuardUsed:true}:{text:'You can use the main display.',date:'2026-10-26',provider:'user-authorized-main-display',extendedDisplayGuardUsed:false},packageProof:{path:values['package-proof'],sha256:values['package-proof-sha256'],sourceAsar,sourceNative,asar,asarSha256,nativePath,nativeSha256,bundle:pkg.bundle},privateInstallation:privateInstall?{source:pkg.privateApp,destination:runtimeApp,systemInstallation:false,singleInstall,sameArtifactReinstall:!singleInstall,skippedTransitionRequest:singleInstall?'same-artifact-reinstall-and-forced-final-validation-rollback':null,transactions:[]}:undefined,systemUrlPermissionOnly,permissionPromptApproval:systemUrlPermissionOnly?permissionApproval:undefined,storageOnly,imageOnly,nativeOnly,iconEditorOnly,artworkOnly,nativeSVGArtworkOnly,nativeSVGObserver,nativeOwnerOnly,nativeQuitOnly,nativeOwnerModule,iconFixtures,commandDigest:candidate?.digest,ownedFilePickerOnly,keyboardSessionOnly,keyboardSessionApprovalAssertion:keyboardSessionOnly?{mode:keyboardSessionStageAndWait?'stage-and-wait':'upfront-approved',requiredFlag:keyboardSessionStageAndWait?'--keyboard-session-stage-and-wait':'--keyboard-session-approved',supplied:!keyboardSessionStageAndWait,readyGatePending:keyboardSessionStageAndWait,extendedDisplayRequested:keyboardSessionExtendedDisplay,approvalReceiptVerified:false}:undefined,confirmationCancelOnly,confirmationPrimaryOnly,foregroundApprovalAssertion:ownedFilePickerOnly?{requiredFlag:'--foreground-main-display-approved',supplied:true,extendedDisplayRequested:ownedFilePickerExtendedDisplay,permissionStateQueried:false,approvalReceiptVerified:false}:undefined,ownedFilePicker:ownedFilePickerOnly?{fixture:ownedFilePickerInputs,manualInteractionOnly:!ownedFilePickerNativeMode,manualInteractionScope:ownedFilePickerNativeTimeout?'no-file-choices; owned-renderer-open-and-timeout':ownedFilePickerNativeInterruption!==undefined?'native-picker-interruption-and-normal-quit':'native-picker-and-normal-quit',commandSetupMode:'owned-renderer',normalQuitRequired:true,...(ownedFilePickerNativeTimeout?{nativeTimeout:true,nativeObserver:filePickerNativeObserver,normalQuitMode:'owned-main'}:{}),...(ownedFilePickerNativeInterruption!==undefined?{nativeInterruption:ownedFilePickerNativeInterruption,nativeObserver:filePickerNativeObserver,interruptionRuns:[]}:{}),mainFaultObserver:'not-installed',nativeCancelEventObserved:false,manualCancelConfirmation:'not-collected-by-runner'}:undefined,sessions:[],captures:[],errors:[],failedRequests:[],checksPassed:false,cleanupPassed:false,publication:false}
  if(ownedApplicationOpenOnly)report.ownedApplicationOpen={preparation:{path:values['owned-application-open-prepared'],sha256:values['owned-application-open-prepared-sha256']}}
  if(ownedApplicationOpenInstallationReference){const preparedCopy={path:ownedApplicationOpenInstallationReference.path,sha256:ownedApplicationOpenInstallationReference.sha256,adoptedWithoutRecopy:true};report.ownedApplicationOpen.installation=preparedCopy;report.privateInstallation.preparedCopy=preparedCopy}
  if(profileRoot!==root)report.isolatedProfileRoot=profileRoot
  if(preparedOwnedFilePicker)report.privateInstallation.preparedCopy={path:preparedOwnedFilePickerPath,sha256:preparedOwnedFilePickerSha256,adoptedWithoutRecopy:true}
  if(preparedPreferencePickers)report.privateInstallation.preparedPreferencePickerCopy={path:preparedPreferencePickersPath,sha256:preparedPreferencePickersSha256,adoptedWithoutRecopy:true}
  let child,sender,launched,browser,page,cdp,imageServer,reviewedFixtures,ownedViewer,ownedViewerChild,ownedOpenWithLookupHelper,ownedViewerUnregistrationConfirmed=false,securityAgentAppeared=false
  const ownedViewerRegistrationChildren=new Set()
  const systemUrlChildren=new Set()
  const appExits=new WeakMap(),observed=new Map(),commandSceneChildren=new Map(),progress=createPackagedProofProgress(root,{baseline:census()})
  const observeCommandSceneChildren=rows=>observePackagedExtensionChildren(collectInstalledProcesses(rows,observed),commandSceneChildren)
  const activeChildren=()=>observeCommandSceneChildren(census()).map(identity)
  const phase=(name,instruction)=>{
    const event=progress.phase(name)
    report.progress??=[]
    if((preferencePickersOnly||keyboardSessionOnly)&&instruction!==undefined){
      assert.ok(typeof instruction==='string'&&instruction.length<=2048)
      report.progress.push({...event,instruction})
      console.log(JSON.stringify({phase:name,instruction}))
    }else report.progress.push(event)
  }
  const cleanupPhase=name=>{try{if(!securityAgentAppeared)phase(name)}catch(error){report.progressFailure??=String(error)}}
  phase('prepared')
  const runtimeInterruptionController=new AbortController()
  let runtimeInterruption
  const runtimeSignalHandlers=['SIGINT','SIGTERM','SIGHUP'].map(signal=>{
    const handler=()=>{
      if(runtimeInterruption)return
      runtimeInterruption=Error('Packaged Desktop proof interrupted: '+signal)
      report.operatorInterruption={signal,recordedAt:new Date().toISOString()}
      report.checksPassed=false;report.failure??=runtimeInterruption.stack??String(runtimeInterruption)
      runtimeInterruptionController.abort(runtimeInterruption)
      try{phase('operator-interrupted-'+signal)}catch(error){report.progressFailure??=String(error)}
    }
    return [signal,handler]
  })
  const inspect=(observerReleaseCleanup=false,{registrationCleanupSignal}={})=>{
    if(registrationCleanupSignal)registrationCleanupSignal.throwIfAborted()
    else assert.ok(Date.now()<deadline,'Packaged Desktop proof deadline exceeded')
    const rows=census()
    if(imageOnly||signedCommandScene||reviewedInstalled||systemUrlPermissionOnly)observeCommandSceneChildren(rows)
    else collectInstalledProcesses(rows,observed)
    try{progress.inspectSecurityAgent(rows)}catch(error){securityAgentAppeared=true;report.interruption=error.proofInterruption;throw error}
    if(registrationCleanupSignal)registrationCleanupSignal.throwIfAborted()
    else ownedViewer?.inspect()
    if(runtimeInterruption&&!observerReleaseCleanup&&!registrationCleanupSignal)throw runtimeInterruption
    for(const index of [1,2]){const path=join(root,`main-fault-${index}.json`);if(existsSync(path)){report.mainFault={path,...read(path)};throw Error(`Packaged Main fault recorded: ${path}`)}}
  }
  const stop=async()=>{
    cleanupPhase('cleanup-stop-processes')
    try {
      await browser?.close().catch(()=>{})
      launched?.workbench.close()
    } finally {
      const retirements=[...systemUrlChildren,...ownedViewerRegistrationChildren,sender,child,ownedViewerChild].filter(Boolean).map(actual=>stopTrackedChild(actual))
      if(imageServer)retirements.push(imageServer.close())
      if(ownedOpenWithLookupHelper)retirements.push(ownedOpenWithLookupHelper.close())
      const results=await Promise.allSettled(retirements)
      const errors=results.filter(result=>result.status==='rejected').map(result=>result.reason)
      if(errors.length)throw new AggregateError(errors,'Packaged proof process cleanup failed')
    }
    cleanupPhase('cleanup-settle-installation');await privateInstall?.settle()
  }
  const observeAppSpawn=(actual,{registrationCleanupSignal}={})=>{
    const exit=new Promise((resolve,reject)=>{
      actual.once('error',reject)
      actual.once('close',(code,signal)=>{actual.removeListener('error',reject);resolve({code,signal})})
    })
    void exit.catch(()=>{})
    appExits.set(actual,exit)
    const row=census().find(row=>row.pid===actual.pid&&row.parent===process.pid&&row.group===actual.pid)
    assert.ok(row,'Fresh packaged app identity missing')
    observed.set(identity(row),row)
    if(registrationCleanupSignal){
      registrationCleanupSignal.throwIfAborted()
      inspect(false,{registrationCleanupSignal})
      registrationCleanupSignal.throwIfAborted()
    }else inspect()
    return row
  }
  const runViewerRegistration=async(operation,registrationSignal,{cleanupObserver=false}={})=>{
    assertOwnedApplicationViewerCurrent(ownedApplicationOpenPreparation)
    if(cleanupObserver){assert.equal(operation,'unregister');registrationSignal.throwIfAborted()}
    const evidence=await runOwnedApplicationViewerRegistration({prepared:ownedApplicationOpenPreparation,approved:true,operation,signal:registrationSignal,
      onSpawn:actual=>{
        ownedViewerRegistrationChildren.add(actual)
        if(cleanupObserver){
          registrationSignal.throwIfAborted()
          const row=observeAppSpawn(actual,{registrationCleanupSignal:registrationSignal})
          registrationSignal.throwIfAborted()
          return row
        }
        return observeAppSpawn(actual)
      }})
    assert.equal(evidence.operation,operation,'Owned viewer registration operation changed')
    assert.equal(evidence.succeeded,true,'Owned viewer registration did not succeed')
    assert.deepEqual(evidence.exit,{code:0,signal:null},'Owned viewer registration helper did not exit normally')
    assert.equal(evidence.originalHandleRetired,true,'Owned viewer registration helper was not retired')
    assert.equal(evidence.viewerUnchanged,true,'Owned viewer changed during registration')
    assert.equal(evidence.viewerApp,ownedApplicationOpenPreparation.viewer.app,'Owned viewer registration path changed')
    if(cleanupObserver){registrationSignal.throwIfAborted();assertOwnedApplicationViewerCurrent(ownedApplicationOpenPreparation)}
    return evidence
  }
  const start=async(signal,index,startupArgs=[],beforeEntrySigned='',filePickerInterruptionKind)=>{
    assert.equal(typeof beforeEntrySigned,'string')
    assert.equal(beforeEntrySigned.length>0,scene==='install-approval')
    assert.deepEqual(startupArgs,ownedFilePickerOnly?[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG]:preferencePickersOnly?[LAUNCHER_OWNED_PREFERENCE_PICKERS_PROOF_FLAG]:coldCommandLinkOnly?[LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG,LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url]:warmCommandLinkOnly?[LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG]:openUrlCommandLinkOnly?[LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG]:ownedWindowCloseOnly?[LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG]:ownedWindowOptionsOnly?[LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG]:ownedFinderPresentationsOnly?[LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG]:ownedFinderArtworkOnly?[LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG]:ownedHudOnly?[LAUNCHER_OWNED_HUD_PROOF_FLAG]:ownedApplicationOpenOnly?[LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG]:ownedClipboardOnly?[LAUNCHER_OWNED_CLIPBOARD_PROOF_FLAG]:keyboardSessionOnly?[LAUNCHER_OWNED_KEYBOARD_SESSION_PROOF_FLAG]:commandPreferencesOnly?[LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG]:[])
    phase(`launch-${index}-bundle-validation`);signal.throwIfAborted();if(pkg.bundle)assert.deepEqual(fingerprintMacBundle(runtimeApp),pkg.bundle,'Installed bundle changed before launch');const port=await freePort(),placementPath=join(root,`placement-${index}.json`),nativeProofPath=join(root,`native-load-${index}.json`)
    const writePlacement=`proof=>{const fs=process.getBuiltinModule('fs'),path=${JSON.stringify(placementPath)};fs.writeFileSync(path+'.next',JSON.stringify(proof),{mode:0o600,flag:'wx'});fs.renameSync(path+'.next',path)}`
    const writeFault=`proof=>{process.getBuiltinModule('fs').writeFileSync(${JSON.stringify(join(root,`main-fault-${index}.json`))},JSON.stringify(proof),{mode:0o600,flag:'wx'})}`
    const writeNative=`proof=>{process.getBuiltinModule('fs').writeFileSync(${JSON.stringify(nativeProofPath)},JSON.stringify(proof),{mode:0o600,flag:'wx'})}`
    const skipNativeLoad=storageOnly||imageOnly||savedMenuRestoreOnly||signedCommandScene||bundledInstalledOnly||reviewedInstalled||systemUrlPermissionOnly||ownedClipboardOnly
    const beforeEntryNative=skipNativeLoad?'':`void (${installPackagedNativeLoad.toString()})(electron,${JSON.stringify(nativePath)},${JSON.stringify(nativeSha256)},${writeNative}).catch(error=>(${writeNative})({succeeded:false,message:String(error)}));`
    const beforeEntryReviewed=reviewedFixtures ? reviewedScene.reviewedInstalledBeforeEntry(reviewedFixtures) : ''
    assert.equal(Boolean(beforeEntryReviewed),reviewedInstalled)
    phase(`launch-${index}-starting`)
    const appArgs=foregroundPicker?[...startupArgs,...(ownedFilePickerNativeMode?['--inspect=127.0.0.1:0']:[])]:['--inspect-brk=127.0.0.1:0','--lang=en-US',...startupArgs]
    if(!foregroundPicker&&(imageOnly||bundledInstalledOnly||reviewedInstalled||installedIconEditor||coldCommandLinkOnly||warmCommandLinkOnly||openUrlCommandLinkOnly
      ||signedProof?.singleDisposableInstall||scene==='collection-viewport'||scene==='collection-grid-artwork'||scene==='detail'||scene==='install-approval'))appArgs.push('--no-proxy-server')
    const beforeEntry=foregroundPicker?undefined:`(()=>{(${recordPackagedMainFaults.toString()})(process,${writeFault});const electron=process.getBuiltinModule('module').createRequire(process.execPath)('electron');const placement=(${installInstalledPrimaryPlacement.toString()})(electron,${writePlacement});${beforeEntryNative}${beforeEntryReviewed}${beforeEntrySigned}return placement})()`
    const onSpawn=async actual=>{child=actual;observeAppSpawn(child);if(!foregroundPicker)await armInstalledBeforeEntry(child,0,beforeEntry,{signal,onFailure:stop,excludedPorts:[port]})}
    const launchOptions=ownedFilePickerOnly
      ?{authorization:'user-approved-main-display',foregroundManualFilePicker:true,...(ownedFilePickerNativeMode?{nativeFilePickerObservation:true}:{}),extendedDisplay:ownedFilePickerExtendedDisplay,inactiveVisualProof:false,preserveHome:true,workbenchOnly:true,flag:'--tockteam-launcher-installed-smoke',env:{TOCKTEAM_INSTALLED_SMOKE:'1'},onSpawn:async actual=>{child=actual;observeAppSpawn(child)}}
      :preferencePickersOnly
      ?{authorization:'user-approved-main-display',foregroundManualPreferencePickers:true,inactiveVisualProof:false,preserveHome:true,workbenchOnly:true,flag:'--tockteam-launcher-installed-smoke',env:{TOCKTEAM_INSTALLED_SMOKE:'1'},onSpawn:async actual=>{child=actual;observeAppSpawn(child)}}
      :keyboardSessionOnly
      ?{authorization:'user-approved-main-display',foregroundManualKeyboardSession:true,...(keyboardSessionExtendedDisplay?{keyboardSessionExtendedDisplay:true}:{}),inactiveVisualProof:false,preserveHome:true,workbenchOnly:true,flag:'--tockteam-launcher-installed-smoke',env:{TOCKTEAM_INSTALLED_SMOKE:'1'},onSpawn:async actual=>{child=actual;observeAppSpawn(child)}}
      :{authorization:'user-approved-main-display',inactiveVisualProof:true,preserveHome:true,workbenchOnly:true,focusProofTimeoutMs:60000,onSpawn,
        ...(ownedApplicationOpenOnly?{env:{TOCKTEAM_PACKAGED_SMOKE:'1',[LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED_ENV]:'1'}}:{}),
        ...(ownedClipboardOnly?{env:{TOCKTEAM_PACKAGED_SMOKE:'1',[LAUNCHER_OWNED_CLIPBOARD_APPROVED_ENV]:'1'}}:{})}
    signal.throwIfAborted()
    assert.equal(index, 1, 'The warm command-link proof starts only one private app')
    phase('warm-signed-copy-ready')
    report.warmCopyGate = await warmGate.waitForApproval({
      root, app: runtimeApp, asarSha256, bundleSha256: pkg.bundle.sha256, package: warmGate.control.package,
      rootIdentity: Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,lstatSync(root)[key]])),
      profileRoot,
    }, signal)
    if (report.warmCopyGate.outcome !== 'approved') return null
    signal.throwIfAborted()
    try { warmGate.admitLaunch() }
    catch (error) {
      report.warmCopyGate = { ...report.warmCopyGate, outcome: 'refused', reason: String(error.message).slice(0, 512) }
      return null
    }
    const inheritedInterruption=process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION
    if(filePickerInterruptionKind===undefined)delete process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION
    else process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION=filePickerInterruptionKind
    try{launched=await launchPackaged(executable,userData,port,appArgs,launchOptions)}
    finally{if(inheritedInterruption===undefined)delete process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION;else process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION=inheritedInterruption}
    if(foregroundPicker)assert.equal(launched.child,child,'Foreground picker spawn callback must retain the launched child handle')
    await observeOwnedChild(child)
    const session={index,rootPid:child.pid,args:child.spawnargs.slice(1),launchTiming:launched.launchTiming,...(foregroundPicker?{foregroundManual:true}:{placementPath,focus:await launched.focus.checkpoint('ready-'+index)})};if(!skipNativeLoad){session.nativeLoad=read(nativeProofPath);assert.equal(session.nativeLoad.succeeded,true);assert.equal(session.nativeLoad.constructorClosed,true);assert.equal(session.nativeLoad.sha256,nativeSha256)}else session.nativeLoad={performed:false,reason:ownedFilePickerOnly?'Manual FilePicker scene':signedProof?signedProof.label+' scene':reviewedInstalled?'Reviewed installed command scene':bundledInstalledOnly?'Bundled command scene':savedMenuRestoreOnly?'Saved-menu restore scene':systemUrlPermissionOnly?'System URL permission-only scene':imageOnly?'Image-only scene':'Storage-only scene'};report.sessions.push(session)
    assert.equal(session.args[0],'--use-mock-keychain');assert.equal(session.args.includes('--toggle'),false)
    if(savedMenuRestoreOnly||systemUrlPermissionOnly){phase(`launch-${index}-ready`);return session}
    if(foregroundPicker)session[keyboardSessionOnly?'manualKeyboardSessionWindow':'manualFilePickerWindow']=await launched.workbench.evaluate(`(async()=>{
      const settings=window.dshDesktop.launcher.settings
      const before=(await settings.getSnapshot()).values['window.hideWindowOn']
      const result=await settings.updateSetting('window.hideWindowOn',[])
      if(result?.ok!==true)throw Error('Could not prepare the private FilePicker window')
      const after=(await settings.getSnapshot()).values['window.hideWindowOn']
      if(!Array.isArray(after)||after.length!==0)throw Error('Could not keep the private FilePicker window visible')
      return {hideWindowOnBefore:before??null,hideWindowOn:after,privateProfile:true,defaultFocusBehaviorTested:false}
    })()`)
    if(!coldCommandLinkOnly)await launched.workbench.evaluate('(async()=>await window.dshDesktop.launcher.show())()')
    launched.assertRendererCdp();session.rendererListenerOwned=true
    browser=await binding.chromium.connectOverCDP(`http://127.0.0.1:${port}/`,{timeout:10000})
    await waitFor(()=>browser.contexts().flatMap(context=>context.pages()).find(page=>page.url().endsWith('/dist/launcher.html')),Boolean,30000)
    page=browser.contexts().flatMap(context=>context.pages()).find(page=>page.url().endsWith('/dist/launcher.html'));assert.ok(page);page.setDefaultTimeout(15000)
    page.on('pageerror',error=>report.errors.push(String(error)))
    page.on('console',message=>{
      if(message.type()!=='error')return
      const text=message.text(),currentPhase=report.progress?.at(-1)?.phase
      if(scene==='install-approval'&&currentPhase===installApprovalReloadConsoleDiagnostic.phase
        &&text===installApprovalReloadConsoleDiagnostic.text&&page.url()===pathToFileURL(join(asar,'dist/launcher.html')).href){
        (report.consoleDiagnostics??=[]).push({phase:currentPhase,text})
        return
      }
      report.errors.push(text)
    })
    page.on('requestfailed',request=>report.failedRequests.push({url:request.url(),error:request.failure()?.errorText}))
    cdp=await page.context().newCDPSession(page)
    if(!foregroundPicker){await cdp.send('Emulation.setFocusEmulationEnabled',{enabled:true});await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})}
    await page.waitForFunction(()=>document.documentElement.dataset.launcherReady==='true')
    if (datePreferences) await page.waitForFunction(({ activeId, fallbackTheme }) => {
      const root = document.documentElement
      return root.style.colorScheme === fallbackTheme && (root.dataset.tockteamSkin ?? null) === activeId
    }, datePreferences)
    phase(`launch-${index}-ready`)
    return session
  }
  const shot = async (name, theme = datePreferences?.fallbackTheme ?? 'dark', target = page, confirmationUrlSha256) => {
    const confirmation = confirmationUrlSha256 !== undefined
    const assertCaptureRoute = () => {
      if (confirmation) {
        assert.ok(ownedFinderPresentationsOnly && target !== page && target.context() === page.context())
        if (confirmationCancelOnly || confirmationPrimaryOnly) {
          assert.equal(theme, 'dark')
          const kind = confirmationPrimaryOnly ? 'primary' : 'cancel'
          assert.ok([`confirmation-${kind}-first-dark.png`, `confirmation-${kind}-repeat-dark.png`].includes(name))
        } else assert.equal(name, 'finder-confirmation-' + theme + '.png')
        assert.ok(target.url().startsWith('data:text/html;charset=utf-8,'))
        assert.equal(hash(target.url()), confirmationUrlSha256)
      } else {
        assert.equal(target, page)
        assert.ok(page.url().startsWith(pathToFileURL(asar).href + '/'))
      }
    }
    assertCaptureRoute()
    const state = await target.evaluate(async confirmation => {
      await document.fonts.ready
      return {
        geometry: [innerWidth, innerHeight, devicePixelRatio], route: confirmation ? 'data:text/html;charset=utf-8' : location.pathname,
        colorScheme: confirmation ? getComputedStyle(document.documentElement).colorScheme : document.documentElement.style.colorScheme,
        skin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null,
        node: typeof window.require, text: document.body.innerText,
      }
    }, confirmation)
    const expectedSkin = datePreferences?.activeId ?? null
    if(!preferencePickersOnly&&!keyboardSessionOnly)assert.deepEqual(state.geometry, [1512, 949, 2])
    else assert.ok(state.geometry.every(value=>Number.isSafeInteger(value)&&value>0)
      &&state.geometry[0]<=8192&&state.geometry[1]<=8192&&state.geometry[2]<=4,'Invalid foreground renderer geometry')
    assert.ok(theme === 'dark' || theme === 'light')
    assert.equal(state.colorScheme, theme)
    assert.equal(state.skin, expectedSkin)
    assert.equal(state.bodySkin, null)
    assert.equal(state.node, 'undefined')
    const bytes = await target.screenshot({ type: 'png', animations: 'disabled', scale: 'device' })
    assertCaptureRoute()
    const pixels=preferencePickersOnly||keyboardSessionOnly?state.geometry.slice(0,2).map(value=>value*state.geometry[2]):[3024,1898]
    assert.deepEqual(pngDimensions(bytes), pixels)
    assert.ok(bytes.length <= 8 * 1024 * 1024)
    writeFileSync(join(output, name), bytes, { mode: 0o600, flag: 'wx' })
    report.captures.push({
      file: name, sha256: hash(bytes), bytes: bytes.length, pixels, state,
      geometryEmulated: !(preferencePickersOnly||keyboardSessionOnly), mode: keyboardSessionOnly?'composed-packaged-keyboard-session':preferencePickersOnly ? 'composed-packaged-preference-pickers' : confirmation ? 'composed-packaged-confirmation' : 'composed-packaged-launcher',
      canonicalDark: theme === 'dark' && expectedSkin === null,
      ...(confirmation ? { confirmationUrlSha256 } : {}),
    })
    return bytes
  }
  const assertNativeOnlyEmptyState=async name=>{phase(name);const state=await page.evaluate(()=>window.tockteamLauncher.userRaycastState());assert.equal(state.installed,false);assert.equal(state.enabled,false);const ownedChildren=collectInstalledProcesses(census(),observed).filter(row=>/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(row.command));assert.equal(ownedChildren.length,0);return{installed:false,enabled:false,ownedRaycastChildren:0}}
  const evaluateOwnedMain=async(proofFunction,inputs,phaseName,signal,{announce=true,observerReleaseCleanup=false}={})=>{
    if(announce)phase(phaseName)
    assert.equal(typeof proofFunction,'function');assert.ok(Array.isArray(inputs)&&inputs.length<=4)
    assert.equal(typeof observerReleaseCleanup,'boolean')
    if(observerReleaseCleanup)assert.ok(ownedFilePickerNativeMode&&proofFunction===ownedFilePickerScene.observeOwnedFilePickerSheet
      &&inputs.length===3&&inputs[2]==='release','Interrupted Main cleanup permits only the owned native observer release')
    signal.throwIfAborted();inspect(observerReleaseCleanup)
    assert.ok(child&&child.exitCode===null&&child.signalCode===null,'Main proof requires the current live app handle')
    const live=census().find(row=>row.pid===child.pid&&row.parent===process.pid&&row.group===child.pid&&observed.has(identity(row)))
    assert.ok(live,'Current owned Main identity missing')
    const endpoint=launched.output().match(/Debugger listening on (ws:\/\/127\.0\.0\.1:\d+\/[-a-f0-9]+)/u)?.[1]
    assert.ok(endpoint,'Current app inspector endpoint missing')
    const port=Number(new URL(endpoint).port)
    const listeners=execFileSync('/usr/sbin/lsof',['-nP','-a','-p',String(child.pid),'-iTCP:'+port,'-sTCP:LISTEN','-Fpn'],{encoding:'utf8',timeout:5000})
    assert.ok(listeners.includes('p'+child.pid+'\n')&&listeners.includes('n127.0.0.1:'+port+'\n'),'Inspector listener is not owned by this live app')
    let client, rejectAbort
    const aborted=new Promise((_,reject)=>{rejectAbort=reject})
    const onAbort=()=>rejectAbort(signal.reason??Error('Owned Main proof request aborted'))
    signal.addEventListener('abort',onAbort,{once:true})
    try{
      const connecting=Promise.resolve().then(()=>{signal.throwIfAborted();return CdpPage.connect(endpoint)}).then(actual=>{
        if(signal.aborted){actual.close();signal.throwIfAborted()}
        return actual
      })
      if(signal.aborted)onAbort()
      client=await Promise.race([connecting,aborted])
      const args=inputs.map(value=>JSON.stringify(value)).join(',')
      const expression='('+proofFunction.toString()+')('+args+')';assert.ok(Buffer.byteLength(expression)<=512*1024)
      const response=await Promise.race([client.call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true}),aborted])
      assert.equal(response.exceptionDetails,undefined,'Packaged Main proof failed')
      const value=response.result?.value;assert.equal(value?.succeeded,true);assert.equal(value.pid,child.pid);assert.equal(value.executable,executable)
      assert.ok(census().some(row=>identity(row)===identity(live)),'Main identity changed during proof');signal.throwIfAborted();inspect(observerReleaseCleanup)
      return value
    }finally{signal.removeEventListener('abort',onAbort);client?.close()}
  }
  const evaluateOwnedNativeMain=async(proofFunction,extraArgs,phaseName,signal)=>{
    assert.ok(Array.isArray(extraArgs)&&extraArgs.length<=2)
    const value=await evaluateOwnedMain(proofFunction,[nativePath,nativeSha256,...extraArgs],phaseName,signal)
    assert.equal(value.sha256,nativeSha256)
    return value
  }
  const verifyIconEditorJobs=async signal=>{report.symbolJobs=await evaluateOwnedNativeMain(verifyPackagedSymbolJobs,[],'icon-editor-native-job-capacity',signal)}
  const assertIconEditorCommandsInactive=()=>{const rows=collectInstalledProcesses(census(),observed).filter(row=>/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(row.command));assert.equal(rows.length,0,'Icon Editor proof must not execute an extension command');return rows.length}
  const waitForAppExit=async(actual,signal,timeoutMs=60000)=>{
    const exit=appExits.get(actual);assert.ok(exit,'Missing retained Main close observation')
    assert.ok(Number.isSafeInteger(timeoutMs)&&timeoutMs>0&&timeoutMs<=1800000,'Owned Main quit wait must stay within the proof deadline')
    let timer,onAbort
    const interrupted=new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('Owned Main did not finish its normal quit')),timeoutMs)
      onAbort=()=>reject(signal.reason??Error('Packaged proof interrupted'))
      signal.addEventListener('abort',onAbort,{once:true});if(signal.aborted)onAbort()
    })
    try{const status=await Promise.race([exit,interrupted]);assert.deepEqual(status,{code:0,signal:null},'Owned Main must quit normally');inspect();return status}
    finally{clearTimeout(timer);signal.removeEventListener('abort',onAbort)}
  }
  const waitForNativeQuit=async signal=>{
    const actual=child,exit=await waitForAppExit(actual,signal)
    assert.equal(child,actual)
    return exit
  }
  const deliverWarmCommandLink=async(signal,commandReport)=>{
    phase('warm-command-link-before-sender')
    assert.equal(sender,undefined,'Only one packaged link sender is admitted')
    signal.throwIfAborted();inspect()
    const receiver=census().find(row=>row.pid===child.pid&&row.parent===process.pid&&observed.has(identity(row)))
    assert.ok(receiver,'The owned receiver must be running before the sender starts')
    const placementPath=join(root,'placement-2.json')
    const args=['--use-mock-keychain',LAUNCHER_INSTALLED_FIRST_USE_FLAG,'--inspect-brk=127.0.0.1:0','--lang=en-US',
      '--no-proxy-server','--tockteam-launcher-packaged-smoke','--user-data-dir='+userData,
      LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG,LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url]
    const env=resolvePackagedLaunchEnvironment({authorization:'user-approved-main-display',inactiveVisualProof:true,workbenchOnly:true,preserveHome:true},
      smokeEnvironment({TOCKTEAM_PACKAGED_SMOKE:'1',TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF:'1',
        TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF:'1',TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE:randomBytes(32).toString('hex')},userData))
    sender=spawnOwnedChild(executable,args,{cwd:repo,env,detached:true,stdio:['ignore','pipe','pipe','ipc']})
    const senderReport=commandReport.sender={args,placementPath}
    let stdout='',stderr=''
    sender.stdout.on('data',chunk=>{stdout=(stdout+chunk).slice(-16000)})
    sender.stderr.on('data',chunk=>{stderr=(stderr+chunk).slice(-16000)})
    try {
      const row=observeAppSpawn(sender)
      senderReport.identity=identity(row)
      await observeOwnedChild(sender)
      const writeFault=`proof=>process.getBuiltinModule('fs').writeFileSync(${JSON.stringify(join(root,'main-fault-2.json'))},JSON.stringify(proof),{mode:0o600,flag:'wx'})`
      const armSender=`(()=>{(${recordPackagedMainFaults.toString()})(process,${writeFault});
        const electron=process.getBuiltinModule('module').createRequire(process.execPath)('electron');
        if(electron.BrowserWindow.getAllWindows().length)throw Error('Sender already has a window');
        electron.app.prependListener('browser-window-created',(_event,window)=>{window.destroy();throw Error('The command-link sender must never create a window')});
        const proof={armedBeforeWindows:true,windows:[]};
        process.getBuiltinModule('fs').writeFileSync(${JSON.stringify(placementPath)},JSON.stringify(proof),{mode:0o600,flag:'wx'});
        return proof})()`
      // The sender can announce its inspector while the owned-process census is pending.
      await armInstalledBeforeEntry(sender,0,armSender,{signal,onFailure:stop,bufferedStderr:stderr})
      senderReport.normalExit=await waitForAppExit(sender,signal)
      await stopTrackedChild(sender)
      senderReport.placement=read(placementPath)
      assert.deepEqual(senderReport.placement,{armedBeforeWindows:true,windows:[]})
      const rows=census()
      assert.ok(rows.some(row=>identity(row)===identity(receiver)),'The same receiver must survive the sender')
      assert.ok(!rows.some(row=>row.group===sender.pid),'Sender process group still exists after normal exit')
      phase('warm-command-link-sender-retired')
    } finally {
      senderReport.output={stdout,stderr}
    }
  }
  const shutdown=async(session,normalExit)=>{
    phase(`launch-${session.index}-quitting`)
    const actual=launched.child
    await observeOwnedChild(actual)
    await cdp?.detach().catch(()=>{});cdp=undefined;await browser?.close().catch(()=>{});browser=undefined
    launched.workbench.close()
    if(normalExit){assert.deepEqual(normalExit,{code:0,signal:null});session.normalExit=normalExit}
    else await launched.focus.shutdownAndWait()
    await waitFor(()=>collectInstalledProcesses(census(),observed).length,count=>count===0,10000)
    await stopTrackedChild(actual)
    session.cleanQuit=true;session.output=launched.output()
    if(!preferencePickersOnly&&!keyboardSessionOnly){session.placement=read(session.placementPath)
      assert.equal(session.placement.armedBeforeWindows,true);assert.ok(session.placement.windows.every(window=>window.focusable===false&&window.primaryDisplayId===window.displayId))}
    launched=undefined;phase(`launch-${session.index}-stopped`)
  }
  const transitionPrivateInstall=async signal=>{
    if(!privateInstall)return
    inspect();assert.equal(collectInstalledProcesses(census(),observed).length,0,'Install transitions require a fully stopped app')
    const profileBefore=profileInventory(userData)
    if(!singleInstall){
      phase('reinstall-app');report.privateInstallation.transactions.push({phase:'reinstall',...await privateInstall.install(signal)})
      phase('forced-rollback');report.privateInstallation.transactions.push({phase:'forced-final-validation-rollback',...await privateInstall.forceRollback(signal)})
    }
    assert.deepEqual(profileInventory(userData),profileBefore,'Private profile changed during app replacement')
    report.privateInstallation.profilePreserved={entries:profileBefore.length,sha256:hash(JSON.stringify(profileBefore))}
    assert.equal(fileHash(nativePath),nativeSha256)
  }
  console.log(JSON.stringify(keyboardSessionStageAndWait
    ?{phase:'preparing-keyboard-session-install-without-launch',root,installationRoot:privateInstall?.installationRoot,privateApp:runtimeApp,
      disposableInstalled:true,isolatedProfileRoot:report.isolatedProfileRoot,appSpawned:false}
    :{phase:'starting-composed-private-app',root,installationRoot:privateInstall?.installationRoot,privateApp:runtimeApp,disposableInstalled:Boolean(privateInstall),isolatedProfileRoot:report.isolatedProfileRoot}))
  if(ownedFilePickerOnly){
    report.ownedFilePicker.prelaunchOwnershipReceipt=setupOwnership.receiptPath
  }
  if(ownedFilePickerOnly)report.ownedFilePicker.prelaunchOwnership=setupOwnership.transferToSupervisor()
  if(ownedFilePickerOnly){pendingOwnedFilePickerSetup=undefined;pendingOwnedFilePickerProfileRoot=undefined}
  try{
    prelaunchCleanup=undefined
    for(const [signal,handler]of runtimeSignalHandlers)process.on(signal,handler)
    await superviseMainDisplayCapture({inspect,stop,capture:async supervisedSignal=>{const signal=AbortSignal.any([supervisedSignal,runtimeInterruptionController.signal]);try{signal.throwIfAborted()
    if(savedMenuRestoreOnly){
      const session=await start(signal,1)
      const countExtensionChildren=()=>collectInstalledProcesses(census(),observed).filter(row=>/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(row.command)).length
      assert.equal(countExtensionChildren(),0)
      report.savedMenuRestore=await evaluateOwnedNativeMain(verifyPackagedSavedMenuRestore,[savedMenuRestoreModule,userData],'saved-menu-restore',signal)
      session.afterSavedMenuRestore=await launched.focus.checkpoint('after-saved-menu-restore')
      const exit=appExits.get(child)
      await shutdown(session)
      session.normalExit=await exit
      assert.deepEqual(session.normalExit,{code:0,signal:null})
      assert.equal(countExtensionChildren(),0)
      assert.ok([...observed.values()].every(row=>!/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(row.command)))
      assert.deepEqual(readPrivateSavedMenuRestoreModule(savedMenuRestoreModule.path,savedMenuRestoreModule.sha256),savedMenuRestoreModule)
      report.checksPassed=true
      return
    }
    if(privateInstall&&!openUrlCommandLinkOnly){
      if(privateInstall.adoptedPreparedCopy){phase('prepared-installation-adopted');report.privateInstallation.transactions.push({phase:'prepared-adoption',destination:runtimeApp,asarSha256,adoptedWithoutRecopy:true})}
      else{phase('initial-installation');report.privateInstallation.transactions.push({phase:'initial',...await privateInstall.install(signal)})}
      assert.equal(fileHash(nativePath),nativeSha256)
    }
    if(systemUrlPermissionOnly){
      const session=await start(signal,1)
      const original=child
      const originalRow=[...observed.values()].find(row=>row.pid===original.pid)
      assert.ok(originalRow,'Permission target must be a freshly observed packaged app')
      const originalIdentity=identity(originalRow)
      const receiver=Object.freeze({pid:original.pid,path:runtimeApp,executable})
      const permissionReport=report.systemUrlPermission={
        helper:{path:systemUrlPermissionHelper.proofPath,sha256:systemUrlPermissionHelper.sha256,executable:systemUrlPermissionHelper.proof.executable,toolchain:systemUrlPermissionHelper.proof.toolchain},
        nativeHelperAttempts:[],focusCheckpoints:[],target:null,permission:null,
      }
      const assertReceiver=async expected=>{
        signal.throwIfAborted()
        assert.deepEqual(expected,receiver,'Permission flow changed its receiver')
        assert.equal(child,original,'Permission receiver process changed')
        assert.equal(original.exitCode,null);assert.equal(original.signalCode,null)
        assert.ok(census().some(row=>identity(row)===originalIdentity&&row.pid===original.pid&&row.parent===process.pid&&row.group===original.pid),'Original permission receiver identity changed')
        assert.deepEqual(activeChildren(),[],'Permission flow must not launch a Raycast command child')
        inspect()
        const index=permissionReport.focusCheckpoints.length+1
        permissionReport.focusCheckpoints.push(await launched.focus.checkpoint(`system-url-permission-receiver-${index}`))
      }
      const permissionFlow=await runSystemUrlPermissionFlow({
        approvedPermissionPrompt:permissionApproval,receiver,signal,assertReceiver,
        requestPermission:async(operation,request)=>{
          phase('system-url-'+operation+'-starting')
          const result=await invokeSystemUrlPermissionHelper(systemUrlPermissionHelper,operation,request,{
            signal,onChild:actual=>systemUrlChildren.add(actual),
            onResult:row=>permissionReport.nativeHelperAttempts.push(row),
          })
          phase('system-url-'+operation+'-finished')
          return result
        },
      })
      permissionReport.target=permissionFlow.target
      permissionReport.permission=permissionFlow.permission
      assert.equal(typeof permissionFlow.permission.authorized,'boolean','Permission result must preserve a typed authorized value')
      const exit=appExits.get(child)
      await shutdown(session)
      session.normalExit=await exit
      assert.deepEqual(session.normalExit,{code:0,signal:null})
      assert.deepEqual(activeChildren(),[])
      assert.deepEqual(report.errors,[])
      assert.deepEqual(report.failedRequests,[])
      report.checksPassed=permissionFlow.permission.authorized===true
      if(!report.checksPassed)permissionReport.outcome='permission-not-authorized'
      else permissionReport.outcome='permission-authorized'
      return
    }
  if(ownedFilePickerOnly&&ownedFilePickerNativeInterruption!==undefined){
    const commandReport=report.ownedFilePicker
    commandReport.interruptionRuns=[]
    const kinds=ownedFilePickerNativeInterruption==='both'?['owner-close','replacement']:[ownedFilePickerNativeInterruption]
    for(const kind of kinds){
      const index=report.sessions.length+1
      phase('owned-file-picker-'+kind+'-launching')
      const session=await start(signal,index,[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG],'',kind)
      const run={kind,sessionIndex:session.index,commandPreparation:undefined}
      commandReport.interruptionRuns.push(run)
      run.commandPreparation=await ownedFilePickerScene.openOwnedFilePickerCommand({page,phase,activeChildren,signal})
      run.activation=await evaluateOwnedMain(ownedFilePickerScene.activateOwnedFilePickerWindow,[userData],
        'owned-file-picker-'+kind+'-window-activation',signal)
      assert.equal(run.activation.ready,true,'Owned file-picker window is not ready: '+JSON.stringify(run.activation))
      const {path,bytes,sha256}=filePickerNativeObserver
      const {runOwnedFilePickerInterruptionProof}=ownedFilePickerScene
      run.interruptionObservation=await runOwnedFilePickerInterruptionProof({kind,page,phase,activeChildren,signal,
        expectedOwner:run.activation,
        observe:(operation,requestSignal)=>evaluateOwnedMain(ownedFilePickerScene.observeOwnedFilePickerSheet,[userData,{path,bytes,sha256},operation],
          'owned-file-picker-'+kind+'-sheet-'+operation,requestSignal,
          {announce:operation!=='read',observerReleaseCleanup:operation==='release'}),
        interrupt:requestSignal=>evaluateOwnedMain(ownedFilePickerScene.requestOwnedFilePickerInterruption,[userData,kind,run.activation.windowId],
          'owned-file-picker-'+kind+'-interruption-request',requestSignal),
        onEvidence:value=>{run.interruptionObservation=value},
      })
      assert.deepEqual(run.interruptionObservation.childWitnesses,run.commandPreparation.childWitnesses)
      const sourceInputsAfterInteraction=ownedFilePickerScene.snapshotOwnedFilePickerInputs(ownedFilePickerInputRoot)
      run.inputComparisonAfterInteraction=ownedFilePickerScene.compareOwnedFilePickerInputsAfterInteraction(ownedFilePickerInputs.source,sourceInputsAfterInteraction)
      run.normalQuitRequest=await evaluateOwnedMain(ownedFilePickerScene.requestOwnedFilePickerQuit,
        [userData,run.interruptionObservation.finished.windowId],'owned-file-picker-'+kind+'-normal-quit',signal)
      assert.equal(run.normalQuitRequest.normalQuitRequested,true)
      run.quit=run.normalQuitRequest
      session.normalExit=await waitForAppExit(child,signal)
      session.exit=session.normalExit
      run.exit=session.normalExit
      assert.deepEqual(session.normalExit,{code:0,signal:null})
      await waitFor(()=>collectInstalledProcesses(census(),observed).length,count=>count===0,10000)
      await waitFor(()=>activeChildren(),rows=>rows.length===0,10000)
      assert.deepEqual(activeChildren(),[])
      const inputsAfterQuit=ownedFilePickerScene.snapshotOwnedFilePickerInputs(ownedFilePickerInputRoot)
      run.inputComparisonAfterQuit=ownedFilePickerScene.compareOwnedFilePickerInputsAfterInteraction(ownedFilePickerInputs.source,inputsAfterQuit)
      run.inputsAfterQuit=inputsAfterQuit
      session.applicationOutput=launched.output()
      assert.ok(Buffer.byteLength(session.applicationOutput)<=32000)
      run.applicationOutput=session.applicationOutput
      await cdp?.detach().catch(()=>{});cdp=undefined
      await browser?.close().catch(()=>{});browser=undefined
      launched.workbench.close()
      await stopTrackedChild(child)
      const retirementRows=census(),retirementGroups=new Set([...observed.values()].map(row=>row.group))
      run.retirement={remainingOwned:collectInstalledProcesses(retirementRows,observed).map(identity),
        unownedGroupMatches:retirementRows.filter(row=>!observed.has(identity(row))&&retirementGroups.has(row.group)).map(identity),
        unownedMarkerMatches:retirementRows.filter(row=>row.pid!==process.pid&&!observed.has(identity(row))&&(row.command.includes(root)||row.command.includes(profileRoot))).map(identity)}
      assert.deepEqual(run.retirement.remainingOwned,[],'Prior FilePicker app actors remain before the next launch')
      assert.deepEqual(run.retirement.unownedGroupMatches,[],'Unowned prior FilePicker app group members remain before the next launch')
      assert.deepEqual(run.retirement.unownedMarkerMatches,[],'Unowned FilePicker profile markers remain before the next launch')
      assert.deepEqual(report.errors,[]);assert.deepEqual(report.failedRequests,[])
      run.retired=true
    }
    report.checksPassed=commandReport.interruptionRuns.length===kinds.length
      &&commandReport.interruptionRuns.every(run=>run.interruptionObservation?.checksPassed===true&&run.exit?.code===0&&run.exit?.signal===null&&run.retired===true)
    assert.equal(report.checksPassed,true)
    return
  }
    if(ownedFilePickerOnly){
      const commandReport=report.ownedFilePicker
      phase('manual-file-picker-launching')
      const session=await start(signal,1,[LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG])
      commandReport.sessionIndex=session.index
      commandReport.commandPreparation=await ownedFilePickerScene.openOwnedFilePickerCommand({page,phase,activeChildren,signal})
      if(ownedFilePickerNativeTimeout){
        commandReport.windowActivation=await evaluateOwnedMain(ownedFilePickerScene.activateOwnedFilePickerWindow,[userData],
          'owned-file-picker-window-activation',signal)
        assert.equal(commandReport.windowActivation.ready,true,'Owned file-picker window is not ready: '+JSON.stringify(commandReport.windowActivation))
        const {path,bytes,sha256}=filePickerNativeObserver
        commandReport.timeoutObservation=await ownedFilePickerScene.runOwnedFilePickerTimeoutProof({page,phase,activeChildren,signal,
          expectedOwner:commandReport.windowActivation,
          observe:operation=>evaluateOwnedMain(ownedFilePickerScene.observeOwnedFilePickerSheet,[userData,{path,bytes,sha256},operation],
            'owned-file-picker-sheet-'+operation,operation==='release'?new AbortController().signal:signal,{announce:operation!=='read',observerReleaseCleanup:operation==='release'}),
          onEvidence:value=>{commandReport.timeoutObservation=value},
        })
        assert.deepEqual(commandReport.timeoutObservation.childWitnesses,commandReport.commandPreparation.childWitnesses)
        const sourceInputsAfterInteraction=ownedFilePickerScene.snapshotOwnedFilePickerInputs(ownedFilePickerInputRoot)
        commandReport.inputComparisonAfterInteraction=ownedFilePickerScene.compareOwnedFilePickerInputsAfterInteraction(ownedFilePickerInputs.source,sourceInputsAfterInteraction)
        commandReport.normalQuitRequest=await evaluateOwnedMain(ownedFilePickerScene.requestOwnedFilePickerQuit,
          [userData,commandReport.timeoutObservation.finished.windowId],'owned-file-picker-timeout-normal-quit',signal)
        assert.equal(commandReport.normalQuitRequest.normalQuitRequested,true)
        session.normalExit=await waitForAppExit(child,signal)
        commandReport.normalExit=session.normalExit;commandReport.normalExitObserved=true
        await waitFor(()=>activeChildren(),rows=>rows.length===0,10000)
        assert.deepEqual(activeChildren(),[])
        const inputsAfterQuit=ownedFilePickerScene.snapshotOwnedFilePickerInputs(ownedFilePickerInputRoot)
        commandReport.inputComparisonAfterQuit=ownedFilePickerScene.compareOwnedFilePickerInputsAfterInteraction(ownedFilePickerInputs.source,inputsAfterQuit)
        commandReport.inputsAfterQuit=inputsAfterQuit
        session.applicationOutput=launched.output()
        assert.ok(Buffer.byteLength(session.applicationOutput)<=32000)
        await cdp?.detach().catch(()=>{});cdp=undefined
        await browser?.close().catch(()=>{});browser=undefined
        assert.deepEqual(report.errors,[]);assert.deepEqual(report.failedRequests,[])
        report.checksPassed=true
        return
      }
      commandReport.operatorActions=[
        'Select visible.txt in Files Only, Sample Folder in Folders Only, and .hidden.txt, second.txt, and Sample Folder in Multiple Files and Folders; submit Verify Fixture Selections.',
        'Reopen Files Only, cancel its native sheet without changing the other fields, then submit Verify Cancel Kept Selections.',
        'Quit TockTeam Desktop normally from its own UI.',
      ]
      console.log(JSON.stringify({phase:'manual-file-picker-actions-required',scene:'owned-file-picker',actions:commandReport.operatorActions,automatedPickerInput:false}))
      const flow=await ownedFilePickerScene.runOwnedFilePickerProof({page,phase,activeChildren,signal})
      assert.deepEqual(flow.childWitnesses,commandReport.commandPreparation.childWitnesses,'FilePicker command child changed after automatic setup')
      const sourceInputsAfterInteraction=ownedFilePickerScene.snapshotOwnedFilePickerInputs(ownedFilePickerInputRoot)
      commandReport.inputComparisonAfterInteraction=ownedFilePickerScene.compareOwnedFilePickerInputsAfterInteraction(ownedFilePickerInputs.source,sourceInputsAfterInteraction)
      commandReport.childWitnesses=[...commandSceneChildren.values()]
      assert.equal(commandReport.childWitnesses.length,1,'One owned extension command child must witness the manual scene')
      commandReport.flow=ownedFilePickerScene.assembleOwnedFilePickerReport(flow,{sourceInputsAfterInteraction,childWitnesses:commandReport.childWitnesses})
      phase('manual-normal-application-quit-required')
      const remainingMs=Math.max(1,deadline-Date.now())
      const normalExit=await waitForAppExit(child,signal,Math.min(20*60_000,remainingMs))
      session.normalExit=normalExit
      commandReport.normalExit=normalExit
      commandReport.normalExitObserved=normalExit.code===0&&normalExit.signal===null
      assert.equal(commandReport.normalExitObserved,true)
      const applicationOutput=launched.output()
      assert.equal(typeof applicationOutput,'string')
      assert.ok(Buffer.byteLength(applicationOutput)<=32_000,'Captured Main stdout/stderr exceeded its existing bound')
      session.applicationOutput=applicationOutput
      session.mainFaultObserver='not-installed-for-the-foreground-mode'
      session.rendererErrors=report.errors
      session.failedRequests=report.failedRequests
      await waitFor(()=>activeChildren(),rows=>rows.length===0,10000)
      assert.deepEqual(activeChildren(),[],'The FilePicker extension child must retire with the app')
      const inputsAfterQuit=ownedFilePickerScene.snapshotOwnedFilePickerInputs(ownedFilePickerInputRoot)
      commandReport.inputComparisonAfterQuit=ownedFilePickerScene.compareOwnedFilePickerInputsAfterInteraction(ownedFilePickerInputs.source,inputsAfterQuit)
      commandReport.inputsAfterQuit=inputsAfterQuit
      await cdp?.detach().catch(()=>{});cdp=undefined
      await browser?.close().catch(()=>{});browser=undefined
      assert.deepEqual(report.errors,[])
      assert.deepEqual(report.failedRequests,[])
      report.checksPassed=true
      return
    }
    if(signedProof){
      const proof=await signedProof.load()
      const fixtures=preparedPreferencePickers
        ?proof.adopt(userData,{identity:preparedPreferencePickers.inputs.identity,initial:preparedPreferencePickers.inputs.initial})
        :await proof.prepare(fixture,userData)
      const commandReport={fixtures:fixtures.identity}
      if (datePreferences) commandReport.appearance = { id: dateAppearance, ...datePreferences }
      report[signedProof.reportKey]=commandReport
      if(keyboardSessionStageAndWait)report.keyboardSessionPreparation={identity:fixtures.identity,
        stagedMembers:fixtures.stagedMembers.length,preConsentAppSpawned:false,fixturePreparedOnce:true}
      if(ownedClipboardOnly)commandReport.effectApprovalAssertion={requiredFlag:'--owned-clipboard-approved',supplied:true,approvalReceiptVerified:false,
        requestedEffects:'Replace clipboard with fixed test data, clear it, and finish with known test text.',originalContentsPreserved:false}
      if(keyboardSessionOnly)commandReport.evidenceLimits={runnerSentGlobalKeyboardInput:false,voiceOverSpeechObservedByRunner:false,
        physicalKeypressObservedByRunner:false,confirmationAssertionsEnabled:false,confirmationRequiresExactOriginMainGate:true,
        progressCountersRead:['toast','confirmation','formDate','actionDate','dropdown','tag']}
      if(scene==='owned-open-with'){
        commandReport.viewerRegistration={registerAttempted:false,unregisterAttempted:false}
        commandReport.lookupObservations=[]
      }
      if(ownedApplicationOpenOnly){
        commandReport.preparation={path:values['owned-application-open-prepared'],sha256:values['owned-application-open-prepared-sha256']}
        commandReport.effectApprovalAssertion={requiredFlag:'--owned-application-open-approved',supplied:true,approvalReceiptVerified:false}
        phase('owned-application-viewer-starting')
        try{ownedViewer=await startOwnedApplicationViewer({prepared:ownedApplicationOpenPreparation,approved:true,signal,
          onSpawn:actual=>{ownedViewerChild=actual;observeAppSpawn(actual)}})}
        catch(error){commandReport.viewerStartupFailure=error.viewerEvidence??String(error);throw error}
        commandReport.viewerReady=ownedViewer.snapshot()
        if(scene==='owned-open-with'){
          assertOwnedApplicationViewerCurrent(ownedApplicationOpenPreparation)
          phase('owned-open-with-viewer-registering')
          commandReport.viewerRegistration.registerAttempted=true
          try{commandReport.viewerRegistration.register=await runViewerRegistration('register',signal)}
          catch(error){commandReport.viewerRegistration.registerFailure=String(error).slice(0,512);throw error}
          phase('owned-open-with-discovery')
          signal.throwIfAborted()
          const target=fixtures.installedDocumentPath
          assert.equal(target,join(fixtures.install.runtimeDir(),'assets',OWNED_OPEN_WITH_DOCUMENT_BASENAME))
          assert.equal(realpathSync(target),target)
          assert.equal(fileHash(target),OWNED_APPLICATION_OPEN_DOCUMENT_SHA256)
          const helperPath=join(runtimeApp,applicationHelperRelative)
          assert.equal(realpathSync(helperPath),helperPath)
          assert.equal(fileHash(helperPath),sourceApplicationHelperSha256)
          ownedOpenWithLookupHelper=createUserRaycastApplicationHelper(helperPath)
          const stage='installed-fixture-before-window-launch'
          try{
            const applications=await ownedOpenWithLookupHelper.query({kind:'suitable',path:target},signal)
            commandReport.nativeDiscovery={target,stage,succeeded:true,...summarizeOwnedOpenWithDiscovery(applications,fixtures.viewerPath)}
          }catch{commandReport.nativeDiscovery={target,stage,succeeded:false,failure:'native-lookup-failed'}}
          finally{await ownedOpenWithLookupHelper.close();ownedOpenWithLookupHelper=undefined}
          signal.throwIfAborted()
        }
      }
      if (openUrlCommandLinkOnly) {
        assert.ok(privateInstall && !privateInstall.adoptedPreparedCopy)
        phase('initial-installation')
        report.privateInstallation.transactions.push({phase:'initial',...await privateInstall.install(signal)})
        assert.equal(fileHash(nativePath),nativeSha256)
      }
      const startPrepared=currentFixtures=>start(signal,1,currentFixtures.startupArgs,proof.beforeEntry?.(currentFixtures,{executable,asar}))
      let session
      if(keyboardSessionOnly){
        const started=await startKeyboardSessionWithApproval({
          mode:keyboardSessionStageAndWait?'stage-and-wait':'upfront-approved',fixtures,verify:proof.verify,
          waitForApproval:async waitSignal=>{
            phase('keyboard-session-ready-for-operator-approval')
            const approved=await waitForKeyboardSessionConsent({input:process.stdin,output:process.stdout,signal:waitSignal,deadlineAt:deadline})
            report.keyboardSessionApprovalAssertion={mode:'stage-and-wait',requiredFlag:'--keyboard-session-stage-and-wait',
              supplied:true,approvalReceiptVerified:approved.approved,challengeSha256:approved.challengeSha256,
              acceptedAt:new Date(approved.acceptedAt).toISOString(),deadlineAt:new Date(deadline).toISOString(),
              remainingAtAcceptanceMs:Math.max(0,deadline-approved.acceptedAt),responseTextRecorded:false}
            phase('keyboard-session-approval-accepted')
            return approved
          },
          start:startPrepared,
          signal,
        })
        session=started.session
      }else session=await startPrepared(fixtures)
      if (session === null) {
        assert.ok(['rehearsed', 'refused'].includes(report.warmCopyGate.outcome))
        assert.equal(child, undefined, 'An unopened warm copy has no app process')
        report.checksPassed = true
        return
      }
      assert.ok(session,'The Keyboard session launch did not complete')
      if(scene==='detail-media')assert.ok(session.args.includes('--tockteam-launcher-installed-first-use-smoke'), 'Detail Media link activation requires the installed first-use effect guard')
      if(warmCommandLinkOnly){
        await page.locator('#launcher-search').waitFor({state:'visible'})
        assert.deepEqual(activeChildren(),[],'The warm receiver must be idle before the link is sent')
        session.beforeWarmCommandLink=await launched.focus.checkpoint('before-warm-command-link')
        await deliverWarmCommandLink(signal,commandReport)
      }
      if(openUrlCommandLinkOnly){
        await page.locator('#launcher-search').waitFor({state:'visible'})
        assert.deepEqual(activeChildren(),[],'The open-url receiver must be idle before delivery')
        session.beforeOpenUrlCommandLink=await launched.focus.checkpoint('before-open-url-command-link')
        const url=LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url
        if(!systemUrlDelivery){
          commandReport.event=await evaluateOwnedMain(proof.emit,[LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG,url],'open-url-command-link-delivery',signal)
          assert.equal(commandReport.event.url,url);assert.equal(commandReport.event.ingress,'open-url');assert.equal(commandReport.event.prevented,1)
        }
      }
      const evaluateMain=(fn,args,name)=>evaluateOwnedMain(fn,args,name,signal)
      const applyLightAppearance=scene==='sdk-environment'||scene==='collection-grid-artwork'||scene==='collection-grid-color-svg'||ownedFinderArtworkOnly||ownedFinderPresentationsOnly?async()=>{
        signal.throwIfAborted()
        launched.assertRendererCdp()
        const acknowledged=await launched.workbench.evaluate('(async()=>{await window.dshDesktop.syncLauncherTheme({mode:"light",skinId:null});return true})()')
        assert.equal(acknowledged,true)
        signal.throwIfAborted()
      }:undefined
      const showOwnedLauncher=ownedWindowOptionsOnly||ownedFinderPresentationsOnly||ownedHudOnly?async()=>{
        signal.throwIfAborted()
        launched.assertRendererCdp()
        await launched.workbench.evaluate('(async()=>await window.dshDesktop.launcher.show())()')
        await launched.focus.checkpoint(ownedWindowOptionsOnly ? 'window-options-reopened' : ownedHudOnly ? 'owned-hud-launcher-reopened' : 'finder-menu-launcher-reopened')
        await cdp.send('Emulation.setDeviceMetricsOverride',{width:1512,height:949,deviceScaleFactor:2,mobile:false})
        await page.waitForFunction(()=>innerWidth===1512&&innerHeight===949&&devicePixelRatio===2)
        signal.throwIfAborted()
      }:undefined
      const recordFinderMenu=ownedFinderPresentationsOnly?sample=>{commandReport.menuReadback=sample}:undefined
      const observeHud=ownedHudOnly?async stage=>{
        if(stage==='arm'){
          signal.throwIfAborted();launched.assertRendererCdp()
          assert.equal(await launched.workbench.evaluate('(async()=>{await window.dshDesktop.syncLauncherTheme({mode:"dark",skinId:null});return true})()'),true)
        }
        const observation=await evaluateMain(observeOwnedHudWindow,[userData,LAUNCHER_OWNED_HUD_PROOF_FLAG,stage],'owned-hud-'+stage)
        assert.equal(Object.hasOwn(observation,'bitmap'),stage==='finish')
        if(stage==='finish'){
          assert.equal(commandReport.nativeCapture,undefined)
          const {bitmap}=observation
          assert.equal(typeof bitmap.base64,'string');assert.ok(bitmap.base64.length<=1400000)
          assert.ok([1,2].includes(bitmap.scaleFactor));assert.equal(bitmap.bounds.width,640);assert.equal(bitmap.bounds.height,160)
          const bytes=Buffer.from(bitmap.base64,'base64')
          assert.ok(bytes.length>=33&&bytes.length<=1024*1024)
          assert.deepEqual(pngDimensions(bytes),[640*bitmap.scaleFactor,160*bitmap.scaleFactor])
          assert.deepEqual([bitmap.width,bitmap.height],pngDimensions(bytes))
          const name='packaged-owned-hud-native.png'
          writeFileSync(join(output,name),bytes,{mode:0o600,flag:'wx'})
          commandReport.nativeCapture={file:name,bytes:bytes.length,sha256:hash(bytes),pixels:pngDimensions(bytes),
            bounds:bitmap.bounds,scaleFactor:bitmap.scaleFactor,primaryDisplayId:observation.primaryDisplayId,
            geometryEmulated:false,mode:'composed-packaged-native-hud',canonicalDark:true}
          delete observation.bitmap
        }
        return observation
      }:undefined
      const runFlow=()=>proof.run(page,{fixtures,phase,shot,activeChildren,cdp,evaluateMain,applyLightAppearance,showOwnedLauncher,recordFinderMenu,observeHud,signal,viewer:ownedViewer,
        ...(scene==='owned-open-with'?{onLookup:observation=>commandReport.lookupObservations.push(observation)}:{}),
        verifyCurrentExpressions:scene==='date-controls'&&Boolean(privateInstall),...(scene==='date-controls'?{remainingOnly:dateControlsRemainingOnly}:{})})
      if(systemUrlDelivery){
        const original=child,receiver=Object.freeze({pid:original.pid,path:runtimeApp,executable})
        commandReport.systemUrlHelper={path:systemUrlHelper.proofPath,sha256:systemUrlHelper.sha256,executable:systemUrlHelper.proof.executable,toolchain:systemUrlHelper.proof.toolchain}
        commandReport.nativeHelperAttempts=[]
        const assertReceiver=expected=>{
          signal.throwIfAborted();assert.equal(expected,receiver);assert.equal(child,original)
          assert.equal(original.exitCode,null);assert.equal(original.signalCode,null)
          assert.ok(census().some(row=>row.pid===original.pid&&row.parent===process.pid&&row.group===original.pid&&observed.has(identity(row))),'Original command-link receiver changed')
          inspect()
        }
        const delivered=await runSystemUrlDeliveryFlow({receiver,evaluateMain,signal,assertReceiver,runFlow,
          deliver:(operation,request)=>{
            warmGate.assertDeliveryAllowed()
            return invokeSystemUrlDeliveryHelper(systemUrlHelper,operation,request,{signal,
              onChild:actual=>systemUrlChildren.add(actual),onResult:result=>commandReport.nativeHelperAttempts.push(result)})
          }})
        commandReport.event=delivered.event;commandReport.flow=delivered.flow
      }else if(keyboardSessionOnly){
        commandReport.commandOpening=await proof.open({page,fixtures,phase,activeChildren,signal})
        commandReport.operatorActions=[
          'Keep VoiceOver on and use your usual VoiceOver activation command. Move to Color, open the Dropdown, type Green, then press Down and Return. Confirm Dropdown Results says Green Search Yes · Green Selected Yes.',
          'Move to Tags, open the TagPicker, type Blue, then press Down and Return. Confirm Red and Blue are selected.',
          'Close the TagPicker with Escape. From its search control, press Left twice to focus Red, then Backspace. Confirm Tag Results says Red Removed · Blue Present.',
          'Press ⌘K, search for Record Search Choice, then press Return. Look for Search Choice 1.',
          'In Actions, choose Show Session Toast. Listen for Session Toast and activate Record Primary. Show the notification again and activate Record Secondary.',
          'Choose Open Session Confirmation. Note which control VoiceOver focuses. Check Do Not Show This Message Again and choose Dismiss Choice. Run the same action again and note whether the dialog returns.',
          'In Form Date, enter tomorrow, choose the suggestion, then choose Submit Form Date. In Pick Action Date, choose Cancel, reopen it and select tomorrow at 10am.',
          'Quit the temporary app when you finish. Report any unexpected focus or spoken label separately.',
        ]
        phase('keyboard-session-operator-actions-required',commandReport.operatorActions.join(' '))
        console.log(JSON.stringify({phase:'keyboard-session-operator-actions-required',scene:'keyboard-session',actions:commandReport.operatorActions,runnerSentGlobalKeyboardInput:false}))
        commandReport.operatorObservation=await proof.wait({page,phase,activeChildren,signal,childWitnesses:commandReport.commandOpening.childWitnesses})
        commandReport.flow={children:commandReport.commandOpening.childWitnesses,statuses:commandReport.operatorObservation.statuses}
      }else commandReport.flow=await runFlow()
      if(ownedApplicationOpenOnly){
        ownedViewer.quit();commandReport.viewerNormalExit=await waitForAppExit(ownedViewerChild,signal,10000)
        commandReport.viewerAfterQuit=ownedViewer.evidence()
      }
      if(ownedFinderPresentationsOnly)delete commandReport.menuReadback
      if(!preferencePickersOnly&&!keyboardSessionOnly)session[signedProof.checkpoint]=await launched.focus.checkpoint('after-'+scene)
      else session[signedProof.checkpoint]={foregroundManual:true,inactiveFocusProofPerformed:false}
      const exit=appExits.get(child)
      if(preferencePickersOnly||keyboardSessionOnly){
        phase(keyboardSessionOnly?'keyboard-session-await-normal-quit':'preference-picker-await-normal-quit',keyboardSessionOnly
          ?'The Dropdown and TagPicker choices are recorded. Finish the search, notification, confirmation and date steps, then quit the temporary app normally.'
          :'The choices and SDK readback are complete. Quit the temporary TockTeam app normally.')
        const normalExit=await waitForAppExit(child,signal,Math.max(1,Math.min(deadline-Date.now(),1800000)))
        await shutdown(session,normalExit)
        if(keyboardSessionOnly){
          commandReport.progress=proof.readProgress(fixtures)
          const missing=Object.entries(commandReport.progress.callbackChecks).filter(([,passed])=>!passed).map(([name])=>name)
          assert.equal(missing.length,0,'Keyboard session callbacks still pending: '+missing.join(', '))
        }
      }else await shutdown(session)
      session.normalExit=await exit
      assert.deepEqual(session.normalExit,{code:0,signal:null})
      assert.deepEqual(activeChildren(),[])
      if(proof.prepareReopen){
        await proof.prepareReopen(fixtures,{activeChildren,signal})
        const reopened=await start(signal,2)
        commandReport.reopened=await proof.run(page,{fixtures,phase,shot,activeChildren,cdp,evaluateMain,reopened:true,signal})
        reopened[signedProof.checkpoint]=await launched.focus.checkpoint('after-'+scene+'-reopen')
        const reopenedExit=appExits.get(child)
        await shutdown(reopened)
        reopened.normalExit=await reopenedExit
        assert.deepEqual(reopened.normalExit,{code:0,signal:null})
        assert.deepEqual(activeChildren(),[])
      }
      commandReport.childWitnesses=[...commandSceneChildren.values()]
      assert.deepEqual([...commandSceneChildren.keys()].sort(),[...commandReport.flow.children,...(commandReport.reopened?.children??[])].sort())
      if(scene==='install-approval')assert.deepEqual(report.consoleDiagnostics,[installApprovalReloadConsoleDiagnostic])
      assert.deepEqual(report.errors,[])
      assert.deepEqual(report.failedRequests,[])
      report.checksPassed=true
      return
    }
    if(reviewedScene){
      phase('reviewed-installed-catalog')
      reviewedFixtures=await reviewedScene.prepareReviewedInstalledProof(fixture,userData,runtimeApp,{
        guardsOnly:reviewedInstalledGuards,colorOnly:reviewedInstalledColorMenuOnly,notionDefaultOnly:reviewedInstalledNotionDefaultOnly,reviewedPackage,
      })
      const {inputs,rows}=reviewedFixtures
      const record=reviewedGuards?{inputs,rows,runs:[]}:{inputs,rows,search:[],views:[]}
      if(reviewedInstalledColorMenuOnly)report.reviewedInstalledColorMenu=record
      else if(reviewedInstalledNotionDefaultOnly)report.reviewedInstalledNotionDefault=record
      else if(reviewedGuards)report.reviewedInstalledGuards=record
      else report.reviewedInstalled=record
      const session=await start(signal,1)
      const observeChildren=()=>observeCommandSceneChildren(census())
      const runReviewed=reviewedGuards?.runReviewedInstalledGuards??reviewedScene.runReviewedInstalledProof
      await runReviewed(page,{fixtures:reviewedFixtures,record,phase,shot,observeChildren,appPid:child.pid})
      session.afterReviewedInstalled=await launched.focus.checkpoint('after-reviewed-installed')
      const exit=appExits.get(child)
      await shutdown(session)
      session.normalExit=await exit
      assert.deepEqual(session.normalExit,{code:0,signal:null})
      assert.deepEqual(observeChildren(),[])
      if(reviewedGuards){
        reviewedGuards.finishReviewedInstalledGuards(reviewedFixtures,record,[...commandSceneChildren.values()])
        assert.deepEqual(report.errors,[])
        assert.deepEqual(report.failedRequests,[])
        report.checksPassed=true
        return
      }
      report.reviewedInstalled.childWitnesses=[...commandSceneChildren.values()]
      assert.deepEqual([...commandSceneChildren.keys()].sort(),report.reviewedInstalled.views.flatMap(view=>view.child?[identity(view.child)]:[]).sort())
      const searchFailures=report.reviewedInstalled.search.filter(row=>!row.visible).map(row=>row.resultId)
      assert.deepEqual(searchFailures,[],'Every reviewed command must appear in search')
      const projectionFailures=report.reviewedInstalled.views.filter(view=>!view.projection).map(view=>view.row.folder)
      assert.deepEqual(projectionFailures,[],'Every reviewed view must show its pinned fixture')
      const unexpectedDenials=report.reviewedInstalled.views.flatMap(view=>view.unexpectedDenials??[])
      assert.deepEqual(unexpectedDenials,[],'Unexpected reviewed child requests were denied')
      assert.deepEqual(report.errors,[])
      assert.deepEqual(report.failedRequests,[])
      report.checksPassed=true
      return
    }
    if(bundledScene){
      assert.deepEqual(bundledScene.readBundledInstalledInputs(runtimeApp,fileHash(asar)),bundledIdentities)
      const sessions=[]
      report.bundledInstalled={identities:bundledIdentities,sessions}
      const commandRoot=join(userData,'tmp','tockteam-trusted-raycast-')
      const node=join(runtimeApp,'Contents/Resources/node-runtime/bin/node')
      const prefix=`${node} --import ${commandRoot}`
      const observeCommand=async()=>{
        const [row]=await waitFor(()=>collectInstalledProcesses(census(),observed).filter(row=>row.command.startsWith(prefix)),rows=>rows.length===1,5000)
        const token=row.command.slice(prefix.length).match(/^([A-Za-z0-9]+)\/resolution\.mjs /u)?.[1]
        assert.ok(token,'Trusted command workspace is missing')
        const workspace=commandRoot+token
        assert.equal(realpathSync(workspace),workspace)
        assert.equal(row.command,`${node} --import ${join(workspace,'resolution.mjs')} ${join(workspace,'child.mjs')}`)
        assert.equal(row.parent,child.pid);assert.equal(row.group,row.pid)
        return {...row,workspace}
      }
      for(const index of [1,2]){
        const session=await start(signal,index)
        sessions.push(await bundledScene.runBundledInstalledProof(page,{userData,identities:bundledIdentities,phase,shot,observeCommand,reopened:index===2}))
        session.afterBundledInstalled=await launched.focus.checkpoint('after-bundled-installed-'+index)
        const exit=appExits.get(child)
        await shutdown(session)
        session.normalExit=await exit
        assert.deepEqual(session.normalExit,{code:0,signal:null})
      }
      const children=sessions.flatMap(result=>result.observed.map(identity))
      assert.equal(children.length,8)
      assert.equal(new Set(children).size,8)
      assert.deepEqual(report.errors,[]);assert.deepEqual(report.failedRequests,[])
      report.checksPassed=true
      return
    }
    if(imageOnly){
      if(widerRasters)report.widerRasters=true
      imageServer=await imageScene.startImageProofServer(imageFixtures.remoteURL,imageFixtures.remoteBytes,{widerRasters})
      report.imageRequests=imageServer.requests
      const run=async(index,theme)=>{
        const session=await start(signal,index)
        const state=await page.evaluate(()=>window.tockteamLauncher.userRaycastState())
        assert.deepEqual([state.installed,state.enabled,state.launch.command,state.digest],[true,true,imageFixtures.command,candidate.digest])
        const priorRequests=imageServer.requests.length
        const flow=await imageScene.runImageProof(page,{phase,shot,theme,activeChildren,widerRasters,remoteURL:imageFixtures.remoteURL})
        const requests=imageServer.requests.slice(priorRequests)
        assert.ok(requests.length>0&&requests.every(request=>request.status===200),'Image fixture must receive only successful owned loopback requests')
        session.afterImages=await launched.focus.checkpoint(index===1?'after-image-flow':'after-image-reopen')
        const exit=appExits.get(child)
        await shutdown(session)
        session.normalExit=await exit
        assert.deepEqual(session.normalExit,{code:0,signal:null})
        return {...flow,loopbackRequests:requests.length}
      }
      report.firstRun=await run(1,'dark')
      await transitionPrivateInstall(signal)
      const themeFile=join(userData,'skins.json'),themeStat=lstatSync(themeFile)
      assert.ok(themeStat.isFile()&&!themeStat.isSymbolicLink()&&themeStat.uid===process.getuid())
      assert.equal(read(themeFile).activeId,null)
      // The disposable profile uses the migration path to apply this appearance to the DSH theme service.
      writeFileSync(themeFile,JSON.stringify({activeId:null,fallbackTheme:'light'})+'\n',{mode:0o600})
      report.reopened={...await run(2,'light'),commandDidNotAutoRun:true}
      report.imageChildWitnesses=[...commandSceneChildren.values()]
      const children=[...report.firstRun.children,...report.reopened.children]
      assert.equal(new Set(children).size,2)
      assert.deepEqual([...commandSceneChildren.keys()].sort(),children.sort())
      assert.deepEqual(report.errors,[]);assert.deepEqual(report.failedRequests,[])
      report.checksPassed=true
      return
    }
    const first=await start(signal,1);if(storageOnly){report.firstRun=await runBuildStorageProof(page,{fixtures:storageFixtures,phase,shot});first.afterStorage=await launched.focus.checkpoint('after-storage-flow');await shutdown(first)}else if(iconEditorOnly){assertIconEditorCommandsInactive();report.firstRun=await iconScene.runIconEditorProof(page,{phase,shot});report.firstRun.ownedRaycastChildren=assertIconEditorCommandsInactive();await verifyIconEditorJobs(signal);first.afterIconEditor=await launched.focus.checkpoint('after-icon-editor-flow');await shutdown(first)}else if(emptyNative){report.firstRun=await assertNativeOnlyEmptyState(nativeQuitOnly?'native-quit-first-state-check':nativeOwnerOnly?'native-owner-first-state-check':artworkOnly?'native-artwork-first-state-check':'native-only-first-state-check');if(artworkOnly)report.artwork=await artworkScene.runNativeArtworkProof(page,{evaluateMain:(proof,args,name)=>evaluateOwnedNativeMain(proof,args,name,signal),nativePath,nativeSha256,output,phase});if(nativeSVGArtworkOnly)report.nativeSVGArtwork=await nativeSVGScene.runNativeSVGArtworkProof({evaluateMain:(proof,args,name)=>evaluateOwnedNativeMain(proof,args,name,signal),nativePath,nativeSha256,observerProof:nativeSVGObserver,output,phase});if(nativeOwnerOnly)report.nativeOwner=await nativeOwnerScene.runNativeOwnerProof(page,{evaluateMain:(proof,args,name)=>evaluateOwnedNativeMain(proof,args,name,signal),moduleProof:nativeOwnerModule,output,phase});first.afterNativeOnly=await launched.focus.checkpoint('after-native-only-check');if(nativeQuitOnly){report.nativeQuit=await nativeQuitScene.runNativeQuitProof(page,{evaluateMain:(proof,args,name)=>evaluateOwnedNativeMain(proof,args,name,signal),waitForExit:async()=>{const exit=await waitForNativeQuit(signal);first.normalExit=exit;return exit},expectedPid:child.pid,nativePath,nativeSha256,moduleProof:nativeOwnerModule,output,phase});await shutdown(first,report.nativeQuit.normalExit)}else await shutdown(first)}else{phase('first-command-flow');const search=page.locator('#launcher-search');await search.fill('Primary Command');await page.getByRole('option').filter({hasText:'Primary Command'}).first().waitFor();await search.press('Enter');const query=page.getByRole('textbox',{name:'Primary Query',exact:true}),password=page.getByLabel('Primary Password',{exact:true});await query.waitFor();await query.fill('Full Desktop Draft');await password.fill('Not a Real Password');await shot('packaged-command-inputs.png');await query.press('Enter');await page.getByRole('button',{name:'Actions',exact:true}).waitFor();assert.equal(await page.locator('[data-slot="action-panel"]').isVisible(),false);await page.getByRole('button',{name:'Actions',exact:true}).click();await page.getByRole('button',{name:'Start Background',exact:true}).waitFor();await shot('packaged-actions-open.png');await page.getByRole('dialog',{name:'Extension Actions',exact:true}).getByRole('option',{name:'Start Background',exact:true}).click();await page.waitForFunction(()=>document.querySelector('[data-item-id="source"]')?.textContent==='Source CommandBackground Started');await page.getByRole('button',{name:'Actions',exact:true}).click();await page.getByRole('dialog',{name:'Extension Actions',exact:true}).getByRole('option',{name:'Open Sibling View',exact:true}).click();const draft=page.getByRole('textbox',{name:'Draft',exact:true});await draft.waitFor();await draft.fill('Packaged Target Only 李');await page.getByText('Target Draft: Packaged Target Only 李',{exact:true}).waitFor();assert.equal(await page.getByRole('button',{name:'Start Background',exact:true}).count(),0);report.actionPanelVisibility=await page.locator('[data-slot="action-panel"]').evaluate(element=>({hidden:element.hidden,display:getComputedStyle(element).display,containerHidden:element.parentElement.hidden,containerDisplay:getComputedStyle(element.parentElement).display}));assert.equal(await page.locator('[data-slot="action-panel"]').isVisible(),false,'A target with no actions must not show an Actions popup');assert.equal(await page.getByRole('button',{name:'Actions',exact:true}).isVisible(),false,'A target with no actions must not show an Actions trigger');await shot('packaged-command-handoff.png');await waitFor(()=>install.launchInfo('background')?.subtitle,value=>value==='Background Finished',15000);assert.equal(install.launchInfo().command,'show');assert.equal(install.launchInfo('target').subtitle,'Target Draft: Packaged Target Only 李');assert.notEqual(install.launchInfo('show').subtitle,'RETIRED SOURCE RESUMED');report.firstRun={backgroundComplete:true,primaryPreserved:true,targetSubtitle:install.launchInfo('target').subtitle};first.afterCommands=await launched.focus.checkpoint('after-real-command-flow');await page.getByRole('button',{name:'Back to Search',exact:true}).click();await search.waitFor();await shutdown(first)}
    await transitionPrivateInstall(signal)
    const second=await start(signal,2);if(storageOnly){report.reopened=await runBuildStorageProof(page,{fixtures:storageFixtures,phase,shot,reopened:true});second.afterReopen=await launched.focus.checkpoint('after-storage-reopen')}else if(iconEditorOnly){assertIconEditorCommandsInactive();report.reopened=await iconScene.runIconEditorProof(page,{phase,shot,reopened:true});report.reopened.ownedRaycastChildren=assertIconEditorCommandsInactive();report.reopened.commandDidNotAutoRun=true;second.afterIconEditor=await launched.focus.checkpoint('after-icon-editor-reopen')}else if(emptyNative){report.reopened=await assertNativeOnlyEmptyState(nativeQuitOnly?'native-quit-reopen-state-check':nativeOwnerOnly?'native-owner-reopen-state-check':artworkOnly?'native-artwork-reopen-state-check':'native-only-reopen-state-check');if(artworkOnly||nativeSVGArtworkOnly||nativeOwnerOnly||nativeQuitOnly)report.reopened.drawingMatrixReplayed=false;second.afterNativeOnly=await launched.focus.checkpoint('after-native-only-reopen')}else{phase('reopen-metadata-check');const state=await page.evaluate(()=>window.tockteamLauncher.userRaycastState());assert.equal(state.installed,true);assert.equal(state.enabled,true);assert.equal(state.launch.command,'show');assert.equal(collectInstalledProcesses(census(),observed).filter(row=>/tockteam-user-raycast-[^/]+\/child\.mjs/u.test(row.command)).length,0);await page.locator('#launcher-search').fill('Target Command');await page.getByRole('option').filter({hasText:'Target Command'}).first().waitFor();await page.getByText('Target Draft: Packaged Target Only 李',{exact:true}).waitFor();await shot('packaged-command-reopened.png');report.reopened={selectedPrimary:state.launch.command,installed:true,enabled:true,metadataPreserved:true,commandDidNotAutoRun:true};second.afterReopen=await launched.focus.checkpoint('after-reopen')}await shutdown(second);assert.deepEqual(report.errors,[]);assert.deepEqual(report.failedRequests,[]);report.checksPassed=true
  }catch(error){if(page&&!page.isClosed())report.failureVisibleText=await page.locator('body').innerText({timeout:1000}).catch(()=>null);report.failureOutput=launched?.output();throw error}}})}catch(error){report.failure=error.stack??String(error)}finally{
    try{
    if(runtimeInterruption)report.checksPassed=false
    try{progress.checkpoint(report)}catch(error){report.progressFailure??=String(error)}
    await progress.finalize(report,async()=>{
    try {await stop()}
    catch(error){report.cleanupFailure=String(error)}
    try {
      const rows=census()
      report.remainingOwned=collectInstalledProcesses(rows,observed)
      report.processTree=[...observed.values()]
      const groups=new Set(report.processTree.map(row=>row.group))
      report.unownedGroupMatches=rows.filter(row=>!observed.has(identity(row))&&groups.has(row.group))
      report.unownedMarkerMatches=rows.filter(row=>row.pid!==process.pid&&!observed.has(identity(row))&&(row.command.includes(root)||row.command.includes(profileRoot)))
      report.cleanupPassed=report.cleanupFailure===undefined&&report.remainingOwned.length===0&&report.unownedGroupMatches.length===0&&report.unownedMarkerMatches.length===0
    } catch(error){report.cleanupFailure??=String(error)}
    if(scene==='owned-open-with'){
      // The Applications location can register a viewer before the explicit register step.
      const registrationReport=report.ownedApplicationOpen.viewerRegistration??(report.ownedApplicationOpen.viewerRegistration={registerAttempted:false,unregisterAttempted:false})
      const ownerTreeCertain=report.cleanupPassed===true&&!securityAgentAppeared
      if(!ownerTreeCertain){
        report.cleanupPassed=false
        report.cleanupFailure??='Owned Open With registration cleanup was held because process ownership or path certainty was incomplete'
      }else{
        try{
          assertOwnedApplicationViewerCurrent(ownedApplicationOpenPreparation)
          registrationReport.unregisterAttempted=true
          const cleanupSignal=AbortSignal.timeout(30000)
          registrationReport.unregister=await runViewerRegistration('unregister',cleanupSignal,{cleanupObserver:true})
          ownedViewerUnregistrationConfirmed=true
          registrationReport.cleanupSignalBoundMs=30000
        }catch(error){
          registrationReport.unregisterFailure=String(error).slice(0,512)
          report.cleanupPassed=false
          report.cleanupFailure??=String(error).slice(0,512)
        }
        const helperRetirements=await Promise.allSettled([...ownedViewerRegistrationChildren].map(actual=>stopTrackedChild(actual)))
        const helperRetirementErrors=helperRetirements.filter(result=>result.status==='rejected').map(result=>result.reason)
        if(helperRetirementErrors.length){
          report.cleanupPassed=false
          report.cleanupFailure??=String(new AggregateError(helperRetirementErrors,'Owned viewer registration helper cleanup failed')).slice(0,512)
        }
        try{
          const rows=census()
          report.processTree=[...observed.values()]
          report.remainingOwned=collectInstalledProcesses(rows,observed)
          const groups=new Set(report.processTree.map(row=>row.group))
          report.unownedGroupMatches=rows.filter(row=>!observed.has(identity(row))&&groups.has(row.group))
          report.unownedMarkerMatches=rows.filter(row=>row.pid!==process.pid&&!observed.has(identity(row))&&(row.command.includes(root)||row.command.includes(profileRoot)))
          report.cleanupPassed=report.cleanupFailure===undefined&&report.remainingOwned.length===0&&report.unownedGroupMatches.length===0&&report.unownedMarkerMatches.length===0
        }catch(error){report.cleanupPassed=false;report.cleanupFailure??=String(error).slice(0,512)}
      }
    }
    // Copy removal is allowed only after the complete observed app tree has stopped.
    report.asarUnchanged=existsSync(asar)&&fileHash(asar)===asarSha256
    report.nativeUnchanged=existsSync(nativePath)&&fileHash(nativePath)===nativeSha256
    const removeOwnedViewer=()=>{
      try{
        cleanupPhase('cleanup-remove-owned-viewer')
        assertOwnedApplicationViewerCurrent(ownedApplicationOpenPreparation)
        rmSync(ownedApplicationOpenPreparation.viewer.app,{recursive:true})
        report.ownedApplicationOpen.viewerAppRemoved=true
      }catch(error){report.cleanupPassed=false;report.cleanupFailure=String(error)}
    }
    if(ownedViewer)report.ownedApplicationOpen.viewerTerminal=ownedViewer.evidence()
    if(scene==='owned-open-with'){
      if(!ownedViewerUnregistrationConfirmed){report.cleanupPassed=false;report.cleanupFailure??='Owned Open With viewer was retained because unregister was not confirmed'}
      if(report.cleanupPassed&&!securityAgentAppeared)removeOwnedViewer()
    }
    if(privateInstall&&report.cleanupPassed&&!securityAgentAppeared){try{cleanupPhase('cleanup-remove-owned-copies');if(existsSync(runtimeApp))assert.deepEqual(fingerprintMacBundle(runtimeApp),pkg.bundle,'Installed bundle changed before removal');const beforeRemoval=profileInventory(userData);report.privateInstallation.removal=await privateInstall.removeOwnedCopies();assert.deepEqual(profileInventory(userData),beforeRemoval,'Private profile changed during copy removal');report.privateInstallation.removal.profilePreserved={entries:beforeRemoval.length,sha256:hash(JSON.stringify(beforeRemoval))}}catch(error){report.cleanupPassed=false;report.cleanupFailure=String(error)}}
    if(scene==='owned-application-open'&&report.cleanupPassed&&!securityAgentAppeared)removeOwnedViewer()
    cleanupPhase('cleanup-source-payload-validation');report.sourceAsarUnchanged=fileHash(sourceAsar)===asarSha256
    report.sourceNativeUnchanged=fileHash(sourceNative)===nativeSha256
    if(pkg.bundle)try{cleanupPhase('cleanup-source-bundle-validation');assert.deepEqual(fingerprintMacBundle(pkg.privateApp),pkg.bundle,'Source bundle changed');report.sourceBundleMatches=true}catch(error){report.sourceBundleMatches=false;report.payloadFailure=String(error)}
    cleanupPhase('cleanup-protected-files');report.securityAgentAppeared=securityAgentAppeared;report.changedProtectedFiles=protectedFiles.filter(file=>!existsSync(file.path)||fileHash(file.path)!==file.sha256);report.endedAt=new Date().toISOString()
    if(runtimeInterruption)report.checksPassed=false
    })
    console.log(JSON.stringify({phase:'terminal',result:join(root,'result.json'),checksPassed:report.checksPassed,cleanupPassed:report.cleanupPassed,failure:report.failure}))
    }finally{for(const [signal,handler]of runtimeSignalHandlers)process.removeListener(signal,handler)}
  }
  if(!report.checksPassed||!report.cleanupPassed||report.progressFailure||securityAgentAppeared||report.changedProtectedFiles.length||!report.asarUnchanged||!report.nativeUnchanged||!report.sourceAsarUnchanged||!report.sourceNativeUnchanged||report.sourceBundleMatches===false)process.exitCode=1
  }catch(error){
    if(prelaunchCleanup)await prelaunchCleanup(error)
    throw error
  }
}
if(resolve(process.argv[1]??'')===import.meta.filename)main().catch(error=>{
  if(pendingOwnedFilePickerSetup){
    try{
      const ownership=pendingOwnedFilePickerSetup.recordFailure(error)
      console.error(JSON.stringify({phase:'owned-file-picker-prelaunch-failure',receiptPath:pendingOwnedFilePickerSetup.receiptPath,ownership}))
    }catch(ownershipError){
      console.error(JSON.stringify({phase:'owned-file-picker-prelaunch-failure-unrecorded',root:pendingOwnedFilePickerProfileRoot,
        failure:String(error?.message??error).slice(0,2000),ownershipFailure:String(ownershipError?.message??ownershipError).slice(0,1000),appSpawned:false}))
    }
  }else if(pendingOwnedFilePickerProfileRoot){
    console.error(JSON.stringify({phase:'owned-file-picker-prelaunch-failure-untracked',root:pendingOwnedFilePickerProfileRoot,
      failure:String(error?.message??error).slice(0,2000),appSpawned:false}))
  }
  console.error(error);process.exitCode=1
})
