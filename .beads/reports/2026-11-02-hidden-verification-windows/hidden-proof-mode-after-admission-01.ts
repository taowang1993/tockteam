export const LAUNCHER_INSTALLED_FIRST_USE_FLAG = '--tockteam-launcher-installed-first-use-smoke'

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

export type LauncherProofMode = Readonly<{ installedFirstUse: boolean; inactive: boolean; hidden: boolean }>

const validNonce = (value: string | undefined): boolean => typeof value === 'string' && /^[0-9a-f]{64}$/u.test(value)

export function resolveLauncherProofMode(options: LauncherProofModeOptions): LauncherProofMode {
  const installedFirstUse = options.argv.includes(LAUNCHER_INSTALLED_FIRST_USE_FLAG)
  if (options.hiddenRequested !== undefined && typeof options.hiddenRequested !== 'boolean') {
    throw new Error('Hidden verification request must be a boolean.')
  }
  if (options.hiddenRequested === true) {
    if (options.isPackaged || installedFirstUse || !options.inactiveRequested || !options.denyEffectsRequested || !options.ipcConnected || !validNonce(options.nonce)) {
      throw new Error('Hidden verification requires a development build, inactive mode, denied effects, authenticated IPC, a valid nonce, and no installed first-use mode.')
    }
    return Object.freeze({ installedFirstUse: false, inactive: true, hidden: true })
  }
  if (!installedFirstUse) return Object.freeze({ installedFirstUse: false, inactive: options.inactiveRequested && !options.isPackaged, hidden: false })
  if (!options.isPackaged || !options.packagedSmokeEnabled || !options.inactiveRequested || !options.denyEffectsRequested || !options.ipcConnected || !validNonce(options.nonce)) {
    throw new Error('installed first-use proof requires packaged smoke, inactive mode, denied effects, authenticated IPC, and a valid nonce')
  }
  return Object.freeze({ installedFirstUse: true, inactive: true, hidden: false })
}
