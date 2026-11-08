import { isUserRaycastDeepLinkProtocol, parseUserRaycastDeepLink } from './user-raycast-deep-link.ts'
import type { UserRaycastCommandLaunch } from './user-raycast-launch.ts'

export const LAUNCHER_INSTALLED_FIRST_USE_FLAG = '--tockteam-launcher-installed-first-use-smoke'
export const LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-cold-command-link-proof'
export const LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-warm-command-link-proof'
export const LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG = '--tockteam-launcher-open-url-command-link-proof'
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
}>

const validNonce = (value: string | undefined): boolean => typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value)

export function resolveLauncherProofMode(options: LauncherProofModeOptions): LauncherProofMode {
  const installedFirstUse = options.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG)
  const coldCommandLinkRequested = options.argv.includes(LAUNCHER_COLD_COMMAND_LINK_PROOF_FLAG)
  const warmCommandLinkRequested = options.argv.includes(LAUNCHER_WARM_COMMAND_LINK_PROOF_FLAG)
  const openUrlCommandLinkRequested = options.argv.includes(LAUNCHER_OPEN_URL_COMMAND_LINK_PROOF_FLAG)
  if ([coldCommandLinkRequested, warmCommandLinkRequested, openUrlCommandLinkRequested].filter(Boolean).length > 1) throw new Error('select one command-link proof mode')
  if (coldCommandLinkRequested && !installedFirstUse) throw new Error('cold command-link proof requires installed first-use')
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
