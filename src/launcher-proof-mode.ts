import { isUserRaycastDeepLinkProtocol, parseUserRaycastDeepLink } from './user-raycast-deep-link.ts'
import type { UserRaycastCommandLaunch } from './user-raycast-launch.ts'

export const LAUNCHER_INSTALLED_FIRST_USE_FLAG = '--tockteam-launcher-installed-first-use-smoke'
export const LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-cold-command-link-proof'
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
}>

export type LauncherColdCommandLinkProof = typeof LAUNCHER_COLD_COMMAND_LINK_FIXTURE & Readonly<{ intent: UserRaycastCommandLaunch }>
export type LauncherProofMode = Readonly<{ installedFirstUse: boolean; inactive: boolean; hidden: boolean; coldCommandLink?: LauncherColdCommandLinkProof }>

const validNonce = (value: string | undefined): boolean => typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value)

export function resolveLauncherProofMode(options: LauncherProofModeOptions): LauncherProofMode {
  const installedFirstUse = options.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG)
  const coldCommandLinkRequested = options.argv.includes(LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG)
  if (coldCommandLinkRequested && !installedFirstUse) throw new Error('cold command-link proof requires installed first-use')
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
  if (!coldCommandLinkRequested) return Object.freeze({ installedFirstUse: true, inactive: true, hidden: false })
  const links = options.argv.filter(isUserRaycastDeepLinkProtocol)
  const intent = parseUserRaycastDeepLink(LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url)
  if (links.length !== 1 || links[0] !== LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url || !intent) {
    throw new Error('cold command-link proof requires one exact offline fixture link')
  }
  return Object.freeze({ installedFirstUse: true, inactive: true, hidden: false,
    coldCommandLink: Object.freeze({ ...LAUNCHER_COLD_COMMAND_LINK_FIXTURE, intent }) })
}
