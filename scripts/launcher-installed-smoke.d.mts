export {
  PORTABLE_MANIFEST_MAX_ENTRIES,
  WINDOWS_PORTABLE_MARKER,
  normalizePortableManifestPath,
  writeWindowsPortableArchiveMetadata,
  windowsPortableArchiveArgs,
} from './windows-portable-archive.mjs'

export function assertPackageParity(expected: Record<string, any>, actual: Record<string, any>): void

export function macApplicationLaunchArgs(appPath: string, args: readonly string[]): readonly string[]

export function withMacApplicationRegistration<T>(
  appPath: string,
  operation: (appPath: string) => T | Promise<T>,
  run?: (command: string, args: string[]) => Promise<unknown>,
): Promise<T>

export function macMainProcessPids(output: string, executable: string): readonly number[]

export function runProcess(
  command: string,
  args: readonly string[],
  options?: Readonly<{ disposableRoot?: string; timeoutMs?: number; [key: string]: unknown }>,
): Promise<{ stdout: string; stderr: string }>

export function linuxDebInstallArgs(artifact: string, packageName: string): readonly string[]

export function verifyWorkbenchSetting(
  workbench: { evaluate(source: string): Promise<unknown> },
  key: string,
  expected: unknown,
  write?: boolean,
): Promise<unknown>

export function recoverDebTransition(options: Readonly<{
  candidate: string
  prior: string
  install: (artifact: string) => void | Promise<void>
  validatePrior?: () => void | Promise<void>
  validateCandidate: () => void | Promise<void>
  validateRecovery: () => void | Promise<void>
}>): Promise<unknown>

export function withInstalledSession<T>(
  session: unknown,
  operation: (session: unknown) => T | Promise<T>,
  cleanup: (session: unknown) => void | Promise<void>,
): Promise<T>

type ChromiumConnection = Readonly<{
  connectOverCDP: (endpoint: string, options: Readonly<{ timeout: number }>) => Promise<unknown>
}>

export function runInstalledBundledVisual(options: Readonly<{
  id: 'kaomoji' | 'can-i-use'
  root: string
  asarSha256: string
  chromium: ChromiumConnection
  onStarted: (pid: number) => void | Promise<void>
}>): Promise<void>

export function runInstalledFirstUseSmoke(
  artifact: Readonly<{
    inventory: Readonly<{ executable: string }>
    rootPath: string
    target: unknown
    userData: string
  }>,
  chromium: ChromiumConnection,
  options?: Readonly<{ launch?: typeof import('./launcher-packaged-smoke.mjs').launchPackaged }>,
): Promise<unknown>

export function writeInstalledSmokeDiagnostics(
  path: string,
  options: Readonly<{
    platform: string
    version: string
    sourceCommit?: string | null
    error: unknown
  }>,
): Promise<string>

export function installerBuildPlan(
  target: Readonly<{ key: string }>,
  formats: readonly string[],
  baseConfig: Record<string, unknown>,
): Readonly<{
  formats: readonly string[]
  config: Record<string, any>
}>

export function windowsPortableArchiveArgs(options: Readonly<{
  archive: string
  outputDir: string
  manifestPath: string
}>): readonly string[]
