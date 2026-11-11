import { lstatSync, realpathSync } from 'node:fs'
import { join } from 'node:path'
import type { UserRaycastApplicationLookup } from './user-raycast-contract.ts'
import { isUserRaycastDeepLinkProtocol, parseUserRaycastDeepLink } from './user-raycast-deep-link.ts'
import type { UserRaycastCandidate } from './user-raycast-install.ts'
import type { UserRaycastCommandLaunch } from './user-raycast-launch.ts'

export const LAUNCHER_INSTALLED_FIRST_USE_FLAG = '--tockteam-launcher-installed-first-use-smoke'
export const LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-cold-command-link-proof'
export const LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-warm-command-link-proof'
export const LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-open-url-command-link-proof'
export const LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG = '--tockteam-launcher-owned-window-close-proof'
export const LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG = '--tockteam-launcher-owned-window-options-proof'
export const LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG = '--tockteam-launcher-owned-preferences-proof'
export const LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG = '--tockteam-launcher-owned-finder-artwork-proof'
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
}>

const validNonce = (value: string | undefined): boolean => typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value)

export function resolveLauncherProofMode(options: LauncherProofModeOptions): LauncherProofMode {
  const installedFirstUse = options.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG)
  const coldCommandLinkRequested = options.argv.includes(LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG)
  const warmCommandLinkRequested = options.argv.includes(LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG)
  const openUrlCommandLinkRequested = options.argv.includes(LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG)
  const ownedWindowCloseRequested = options.argv.includes(LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG)
  const ownedWindowOptionsRequested = options.argv.includes(LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG)
  const ownedPreferencesRequested = options.argv.includes(LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG)
  const ownedFinderArtworkRequested = options.argv.includes(LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG)
  if ([coldCommandLinkRequested, warmCommandLinkRequested, openUrlCommandLinkRequested, ownedWindowCloseRequested, ownedWindowOptionsRequested, ownedPreferencesRequested, ownedFinderArtworkRequested].filter(Boolean).length > 1) throw new Error('select one Launcher proof mode')
  if (coldCommandLinkRequested && !installedFirstUse) throw new Error('cold command-link proof requires installed first-use')
  if ((ownedWindowCloseRequested || ownedWindowOptionsRequested) && !installedFirstUse) throw new Error('owned window close proof requires installed first-use')
  if (ownedPreferencesRequested && !installedFirstUse) throw new Error('owned preferences proof requires installed first-use')
  if (ownedFinderArtworkRequested && !installedFirstUse) throw new Error('owned Finder artwork proof requires installed first-use')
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
  if (!options.isPackaged || !options.packagedSmokeEnabled || !options.inactiveRequested || !options.denyEffectsRequested || !options.ipcConnected || !validNonce(options.nonce)) {
    throw new Error('installed first-use proof requires packaged smoke, inactive mode, denied effects, authenticated IPC, and a valid nonce')
  }
  const installed = { installedFirstUse: true, inactive: true, hidden: false } as const
  if (ownedWindowCloseRequested || ownedWindowOptionsRequested || ownedPreferencesRequested || ownedFinderArtworkRequested) {
    const windowFlag = ownedWindowOptionsRequested ? LAUNCHER_OWNED_WINDOW_OPTIONS_PROOF_FLAG : LAUNCHER_OWNED_WINDOW_CLOSE_PROOF_FLAG
    const flag = ownedFinderArtworkRequested ? LAUNCHER_OWNED_FINDER_ARTWORK_PROOF_FLAG : ownedPreferencesRequested ? LAUNCHER_OWNED_PREFERENCES_PROOF_FLAG : windowFlag
    const dataArgs = options.argv.filter(argument => argument === '--user-data-dir' || argument.startsWith('--user-data-dir='))
    if (options.explicitUserDataDir !== true || typeof options.userDataDir !== 'string'
      || !/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(options.userDataDir)
      || dataArgs.length !== 1 || dataArgs[0] !== '--user-data-dir=' + options.userDataDir
      || options.argv.filter(argument => argument === flag).length !== 1
      || options.argv.slice(1).some(argument => argument === '--toggle' || !argument.startsWith('-'))) {
      throw new Error('owned command proof requires one dedicated flag and an isolated proof profile')
    }
    if (ownedFinderArtworkRequested) return Object.freeze({ ...installed, ownedFinderArtwork: LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE })
    if (ownedPreferencesRequested) return Object.freeze({ ...installed, ownedPreferences: LAUNCHER_OWNED_PREFERENCES_FIXTURE })
    return Object.freeze({ ...installed, ownedWindowClose: ownedWindowOptionsRequested ? LAUNCHER_OWNED_WINDOW_OPTIONS_FIXTURE : LAUNCHER_OWNED_WINDOW_CLOSE_FIXTURE })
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

export function isOwnedFinderArtworkProofLookup(candidate: Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest'>,
  assetsPath: string, request: UserRaycastApplicationLookup): boolean {
  const fixture = LAUNCHER_OWNED_FINDER_ARTWORK_FIXTURE
  if (candidate.extensionId !== fixture.extensionId || candidate.command !== fixture.command || candidate.digest !== fixture.digest
    || request.kind !== 'file-icon') return false
  const document = request.path === join(assetsPath, 'owned-document.txt')
  if (!document && request.path !== join(assetsPath, 'owned-folder')) return false
  try {
    // Both paths must still refer to the regular entries in the authenticated command snapshot.
    if (!lstatSync(assetsPath).isDirectory()) return false
    const entry = lstatSync(request.path)
    return (document ? entry.isFile() && entry.nlink === 1 : entry.isDirectory()) && realpathSync(request.path) === request.path
  } catch { return false }
}
