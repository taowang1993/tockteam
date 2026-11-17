import { lstatSync, realpathSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import type { UserRaycastAlertDisplayRequest } from './user-raycast-alert-presentation.ts'
import type { UserRaycastApplication, UserRaycastApplicationLookup } from './user-raycast-contract.ts'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { isUserRaycastDeepLinkProtocol, parseUserRaycastDeepLink } from './user-raycast-deep-link.ts'
import type { UserRaycastCandidate } from './user-raycast-install.ts'
import type { UserRaycastCommandLaunch } from './user-raycast-launch.ts'
import type { UserRaycastHudPresenter } from './user-raycast-hud-contract.ts'
import type { UserRaycastCommandLaunchOrigin } from './user-raycast-manager.ts'

export const LAUNCHER_INSTALLED_FIRST_USE_FLAG = '--tockteam-launcher-installed-first-use-smoke'
export const LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-cold-command-link-proof'
export const LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-warm-command-link-proof'
export const LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-open-url-command-link-proof'
export const LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG = '--tockteam-launcher-owned-window-close-proof'
export const LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG = '--tockteam-launcher-owned-window-options-proof'
export const LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG = '--tockteam-launcher-owned-preferences-proof'
export const LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG = '--tockteam-launcher-owned-finder-artwork-proof'
export const LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG = '--tockteam-launcher-owned-finder-presentations-proof'
export const LAUNCHER_OWNED_HUD_PROOF_FLAG = '--tockteam-launcher-owned-hud-proof'
export const LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG = '--tockteam-launcher-owned-file-picker-proof'
export const LAUNCHER_OWNED_FILE_PICKER_FOREGROUND_APPROVED_ENV = 'TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED'
export const LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG = '--tockteam-launcher-owned-application-open-proof'
export const LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED_ENV = 'TOCKTEAM_LAUNCHER_OWNED_APPLICATION_OPEN_APPROVED'
export const LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE = Object.freeze({
  extensionId: 'owned-application-open-proof',
  command: 'show',
  digest: '058b72c32de9af7dcfc2e205a9e694899da5f832c1a29612c107d09a392d0d92',
})
export const LAUNCHER_OWNED_FILE_PICKER_FIXTURE = Object.freeze({
  extensionId: 'owned-file-picker-proof',
  commands: Object.freeze(['check-files', 'replacement'] as const),
  digest: '9fff0a3d830a2a143bdfd76ff9286164aedea300efdc894c08f189ae333ebab4',
})
export const LAUNCHER_OWNED_HUD_FIXTURE = Object.freeze({
  extensionId: 'owned-hud-proof',
  command: 'show',
  digest: '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b',
  title: 'Owned HUD Fixture',
})
export const LAUNCHER_OWNED_WINDOW_CLOSE_FIXTURE = Object.freeze({
  extensionId: 'owned-window-close-proof',
  command: 'show',
  digest: 'b44c86d036244fce4190d4dfd88002e430dbf56ca69a66b146f4d5df996b06be',
})
export const LAUNCHER_OWNED_WINDOW_OPTIONS_FIXTURE = Object.freeze({
  extensionId: 'owned-window-options-proof',
  command: 'show',
  digest: 'f2d76d9f1a8020d5f4afe2c204f295cde68db524b2e527f72d6bec014c7e3d0c',
})
export const LAUNCHER_OWNED_PREFERENCES_FIXTURE = Object.freeze({
  extensionId: 'owned-preferences-proof',
  command: 'open',
  digest: 'e2fee41f4ce7897e118dfb38471dad155547636b1c89cde5de2ada578fcf7375',
})
export const LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE = Object.freeze({
  extensionId: 'owned-finder-artwork-proof',
  command: 'show',
  digest: '74e721e565c04b428d2f3a2e707fcde7e86a9b45b8358b83a9cce1e8faa77f03',
})
export const LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE = Object.freeze({
  extensionId: 'owned-finder-presentations-proof',
  command: 'show',
  menuCommand: 'menu',
  digest: 'e547e9559fe2c9e75ec5159859638cf2ad7c7c7eb5bb8fefff7f73a1350c02d1',
  alertTitle: 'Finder Artwork Confirmation',
  alertMessage: 'Confirm the synthetic Finder artwork.',
  confirmTitle: 'Confirm Finder Artwork',
  dismissTitle: 'Dismiss Finder Artwork',
})
export const LAUNCHER_COLD_COMMAND_LINK_FIXTURE = Object.freeze({
  // The offline command-owner fixture previously exercised through SDK internal links.
  installationId: 'legacy',
  digest: '5ed8673f1594b6cd7a78800ed8b6e170c61b10084495be04b289b1c39221dc2e',
  url: 'tockteam://extensions/Fixture%20Author/command-owner-proof/target?arguments='
    + encodeURIComponent(JSON.stringify({ query: '  Target 李  ' }))
    + '&fallbackText=' + encodeURIComponent('Fallback 文') + '&launchType=background',
})

export type LauncherProofModeOptions = Readonly<{
  isPackaged: boolean
  argv: readonly string[]
  packagedSmokeEnabled: boolean
  inactiveRequested: boolean
  // A separately authorized wrapper supplies this marker; it is not user consent.
  foregroundApprovalRequested?: boolean
  applicationOpenApprovalRequested?: boolean
  hiddenRequested?: boolean
  denyEffectsRequested: boolean
  ipcConnected: boolean
  nonce: string | undefined
  explicitUserDataDir?: boolean
  userDataDir?: string
}>

export type LauncherColdCommandLinkProof = typeof LAUNCHER_COLD_COMMAND_LINK_FIXTURE & Readonly<{ intent: UserRaycastCommandLaunch }>
type LauncherWarmCommandLinkProof = LauncherColdCommandLinkProof & Readonly<{ role: 'receiver' | 'sender' }>
export type LauncherProofMode = Readonly<{
  installedFirstUse: boolean
  inactive: boolean
  hidden: boolean
  coldCommandLink?: LauncherColdCommandLinkProof
  warmCommandLink?: LauncherWarmCommandLinkProof
  openUrlCommandLink?: LauncherColdCommandLinkProof
  ownedWindowClose?: typeof LAUNCHER_OWNED_WINDOW_CLOSE_FIXTURE | typeof LAUNCHER_OWNED_WINDOW_OPTIONS_FIXTURE
  ownedPreferences?: typeof LAUNCHER_OWNED_PREFERENCES_FIXTURE
  ownedFinderArtwork?: typeof LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE
  ownedFinderPresentations?: typeof LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE
  ownedHud?: typeof LAUNCHER_OWNED_HUD_FIXTURE
  ownedFilePicker?: typeof LAUNCHER_OWNED_FILE_PICKER_FIXTURE
  ownedApplicationOpen?: typeof LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE
}>

const validNonce = (value: string | undefined): boolean => typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value)
const ownedCommandProofs = [
  [LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG, { ownedWindowClose: LAUNCHER_OWNED_WINDOW_CLOSE_FIXTURE }, 'owned window close'],
  [LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG, { ownedWindowClose: LAUNCHER_OWNED_WINDOW_OPTIONS_FIXTURE }, 'owned window close'],
  [LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG, { ownedPreferences: LAUNCHER_OWNED_PREFERENCES_FIXTURE }, 'owned preferences'],
  [LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG, { ownedFinderArtwork: LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE }, 'owned Finder artwork'],
  [LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG, { ownedFinderPresentations: LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE }, 'owned Finder presentations'],
  [LAUNCHER_OWNED_HUD_PROOF_FLAG, { ownedHud: LAUNCHER_OWNED_HUD_FIXTURE }, 'owned HUD'],
  [LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG, { ownedApplicationOpen: LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE }, 'owned application open'],
] as const

export function resolveLauncherProofMode(options: LauncherProofModeOptions): LauncherProofMode {
  const installedFirstUse = options.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG)
  const coldCommandLinkRequested = options.argv.includes(LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG)
  const warmCommandLinkRequested = options.argv.includes(LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG)
  const openUrlCommandLinkRequested = options.argv.includes(LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG)
  const ownedFilePickerRequested = options.argv.includes(LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG)
  const ownedApplicationOpenRequested = options.argv.includes(LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG)
  const ownedProofs = ownedCommandProofs.filter(([flag]) => options.argv.includes(flag))
  const [ownedProof] = ownedProofs
  if ([coldCommandLinkRequested, warmCommandLinkRequested, openUrlCommandLinkRequested, ownedFilePickerRequested].filter(Boolean).length + ownedProofs.length > 1) throw new Error('select one Launcher proof mode')
  if (options.foregroundApprovalRequested === true && !ownedFilePickerRequested) throw new Error('file-picker proof approval requires its dedicated mode')
  if (options.applicationOpenApprovalRequested === true && !ownedApplicationOpenRequested) throw new Error('application-open proof approval requires its dedicated mode')
  if (ownedApplicationOpenRequested && (options.applicationOpenApprovalRequested !== true
    || options.argv.filter(argument => argument === LAUNCHER_INSTALLED_FIRST_USE_FLAG).length !== 1
    || options.argv.slice(1).some(argument => argument.startsWith('--tockteam-launcher-') && argument.includes('-proof')
      && argument !== LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG))) throw new Error('application-open proof requires approval and one dedicated mode')
  if (ownedFilePickerRequested && !installedFirstUse) throw new Error('file-picker proof requires installed first-use')
  if (coldCommandLinkRequested && !installedFirstUse) throw new Error('cold command-link proof requires installed first-use')
  if (ownedProof && !installedFirstUse) throw new Error(ownedProof[2] + ' proof requires installed first-use')
  const receiverProof = warmCommandLinkRequested ? 'warm' : openUrlCommandLinkRequested ? 'open-url' : undefined
  if (receiverProof && (!installedFirstUse || options.explicitUserDataDir !== true)) {
    throw new Error(`${receiverProof} command-link proof requires installed first-use and an explicit user-data directory`)
  }
  const hiddenRequested = options.hiddenRequested
  if (hiddenRequested !== undefined && typeof hiddenRequested !== 'boolean') {
    throw new Error('Hidden verification request must be a boolean.')
  }
  if (hiddenRequested === true) {
    if (options.isPackaged !== false || installedFirstUse || options.inactiveRequested !== true || options.denyEffectsRequested !== true || options.ipcConnected !== true || !validNonce(options.nonce)) {
      throw new Error('Hidden verification requires a development build, inactive mode, denied effects, authenticated IPC, a valid nonce, and no installed first-use mode.')
    }
    return Object.freeze({ installedFirstUse: false, inactive: true, hidden: true })
  }
  if (!installedFirstUse) return Object.freeze({ installedFirstUse: false, inactive: options.inactiveRequested && !options.isPackaged, hidden: false })
  if (ownedFilePickerRequested) {
    const dataArgs = options.argv.filter(argument => argument === '--user-data-dir' || argument.startsWith('--user-data-dir='))
    if (options.isPackaged !== true || options.packagedSmokeEnabled !== true || options.inactiveRequested !== false
      || options.foregroundApprovalRequested !== true || options.denyEffectsRequested !== true
      || options.ipcConnected !== true || !validNonce(options.nonce)
      || options.explicitUserDataDir !== true || typeof options.userDataDir !== 'string'
      || !/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(options.userDataDir)
      || dataArgs.length !== 1 || dataArgs[0] !== '--user-data-dir=' + options.userDataDir
      || options.argv.filter(argument => argument === LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG).length !== 1
      || options.argv.filter(argument => argument === LAUNCHER_INSTALLED_FIRST_USE_FLAG).length !== 1
      || options.argv.slice(1).some(argument => argument === '--toggle' || !argument.startsWith('-')
        || argument.startsWith('--tockteam-launcher-') && argument.includes('-proof') && argument !== LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG)) {
      throw new Error('file-picker proof requires foreground approval, denied effects, authenticated packaged isolation and one dedicated mode')
    }
    return Object.freeze({ installedFirstUse: true, inactive: false, hidden: false, ownedFilePicker: LAUNCHER_OWNED_FILE_PICKER_FIXTURE })
  }
  if (!options.isPackaged || !options.packagedSmokeEnabled || !options.inactiveRequested || !options.denyEffectsRequested || !options.ipcConnected || !validNonce(options.nonce)) {
    throw new Error('installed first-use proof requires packaged smoke, inactive mode, denied effects, authenticated IPC, and a valid nonce')
  }
  const installed = { installedFirstUse: true, inactive: true, hidden: false } as const
  if (ownedProof) {
    const [flag, fixture] = ownedProof
    const dataArgs = options.argv.filter(argument => argument === '--user-data-dir' || argument.startsWith('--user-data-dir='))
    if (options.explicitUserDataDir !== true || typeof options.userDataDir !== 'string'
      || !/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(options.userDataDir)
      || dataArgs.length !== 1 || dataArgs[0] !== '--user-data-dir=' + options.userDataDir
      || options.argv.filter(argument => argument === flag).length !== 1
      || options.argv.slice(1).some(argument => argument === '--toggle' || !argument.startsWith('-'))) {
      throw new Error('owned command proof requires one dedicated flag and an isolated proof profile')
    }
    return Object.freeze({ ...installed, ...fixture })
  }
  if (!coldCommandLinkRequested && !receiverProof) return Object.freeze(installed)
  const links = options.argv.filter(isUserRaycastDeepLinkProtocol)
  if (receiverProof && (options.argv.includes('--toggle')
    || options.argv.slice(1).some(argument => !argument.startsWith('-') && !isUserRaycastDeepLinkProtocol(argument)))) {
    throw new Error(`${receiverProof} command-link proof cannot accept workspace, TockTutor, or toggle arguments`)
  }
  if (openUrlCommandLinkRequested && links.length > 0) throw new Error('open-url command-link proof requires delivery through the app event')
  const intent = parseUserRaycastDeepLink(LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url)
  const hasExactLink = links.length === 1 && links[0] === LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url
  if (!intent || ((coldCommandLinkRequested || links.length > 0) && !hasExactLink)) {
    throw new Error(`${coldCommandLinkRequested ? 'cold' : 'warm'} command-link proof requires one exact offline fixture link`)
  }
  const fixture = { ...LAUNCHER_COLD_COMMAND_LINK_FIXTURE, intent }
  if (openUrlCommandLinkRequested) return Object.freeze({ ...installed, openUrlCommandLink: Object.freeze(fixture) })
  if (warmCommandLinkRequested) {
    return Object.freeze({ ...installed, warmCommandLink: Object.freeze({ ...fixture, role: hasExactLink ? 'sender' : 'receiver' }) })
  }
  return Object.freeze({ ...installed, coldCommandLink: Object.freeze(fixture) })
}

type FinderProofCommand = Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest'>

export function isOwnedFilePickerProofOrigin(mode: LauncherProofMode, origin: UserRaycastCommandLaunchOrigin | undefined): boolean {
  const fixture = mode.ownedFilePicker
  return mode.installedFirstUse && !mode.inactive && !mode.hidden && fixture !== undefined && !!origin
    && origin.extensionId === fixture.extensionId && origin.digest === fixture.digest
    && fixture.commands.some(command => origin.command === command) && origin.mode === 'view' && origin.launchType === 'userInitiated'
}

function matchesProofCommand(candidate: FinderProofCommand, fixture: FinderProofCommand): boolean {
  return candidate.extensionId === fixture.extensionId && candidate.command === fixture.command && candidate.digest === fixture.digest
}

export function isOwnedApplicationOpenProofRequest(candidate: Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest' | 'mode'>,
  assetsPath: string, target: string, application: UserRaycastApplication, viewerPath: string): boolean {
  if (candidate.mode !== undefined || !matchesProofCommand(candidate, LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE)
    || target !== join(assetsPath, 'owned-document.txt') || application.kind !== 'path' || application.value !== viewerPath) return false
  try {
    const asset = lstatSync(target), viewer = lstatSync(viewerPath)
    return lstatSync(assetsPath).isDirectory() && realpathSync(assetsPath) === assetsPath
      && asset.isFile() && asset.nlink === 1 && realpathSync(target) === target
      && viewer.isDirectory() && realpathSync(viewerPath) === viewerPath
      && createHash('sha256').update(readTrustedRaycastFile(target, 256)).digest('hex') === 'd33e7fd4826334997a56fb59eed5a94308a4986692be42eec6fb91f7b00f2754'
  } catch { return false }
}

export function isOwnedHudProofPresentation(candidate: Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest' | 'mode'>,
  request: Parameters<UserRaycastHudPresenter>[1]): boolean {
  const fixture = LAUNCHER_OWNED_HUD_FIXTURE
  return candidate.mode === 'no-view' && matchesProofCommand(candidate, fixture)
    && request.origin.extensionId === fixture.extensionId && request.title === fixture.title
    && request.options.clearRootSearch === false && request.options.popToRootType === 'default'
}

export function isOwnedFinderArtworkProofLookup(candidate: FinderProofCommand, assetsPath: string, request: UserRaycastApplicationLookup,
  fixture: FinderProofCommand = LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE): boolean {
  if (!matchesProofCommand(candidate, fixture) || request.kind !== 'file-icon') return false
  const document = request.path === join(assetsPath, 'owned-document.txt')
  if (!document && request.path !== join(assetsPath, 'owned-folder')) return false
  try {
    // Both paths must still refer to the regular entries in the authenticated command snapshot.
    if (!lstatSync(assetsPath).isDirectory()) return false
    const entry = lstatSync(request.path)
    return (document ? entry.isFile() && entry.nlink === 1 : entry.isDirectory()) && realpathSync(request.path) === request.path
  } catch { return false }
}

export function isOwnedFinderPresentationAlert(request: UserRaycastAlertDisplayRequest): boolean {
  const fixture = LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE
  return matchesProofCommand(request.origin, fixture) && request.title === fixture.alertTitle && request.message === fixture.alertMessage
    && request.primaryAction.title === fixture.confirmTitle && request.primaryAction.style === 'default'
    && request.dismissAction.title === fixture.dismissTitle && request.dismissAction.style === 'cancel' && !request.rememberUserChoice
    && request.icon !== undefined && typeof request.resolveArtwork === 'function'
}
