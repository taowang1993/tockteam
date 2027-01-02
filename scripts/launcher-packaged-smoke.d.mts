export const PACKAGED_PREPARATION_PLAN: readonly Readonly<{
  name: string
  args: readonly string[]
}>[]

export function parseWindowsGitPaths(output: string): readonly string[]

export function selectWindowsGitPath(options?: Readonly<{
  whereOutput?: string
  fallbackPaths?: readonly string[]
  isFile?: (candidate: string) => boolean
}>): string | undefined

export function trustedPathEntries(options?: Readonly<{
  platform?: NodeJS.Platform
  nodeDirectory?: string
  repositoryRoot?: string
  systemRoot?: string
  gitExecutable?: string
}>): readonly string[]

export function currentTarget(): unknown

export function packagedBuilderConfig(outputDir: string, target: unknown, appDir: string): Record<string, unknown>

export function canonicalPath(candidatePath: string): Promise<string | undefined>

export function pathContained(rootPath: string, candidatePath: string): Promise<boolean>

export function withSmokeEnvironment<T>(operation: () => T | Promise<T>, disposableRoot?: string): Promise<T>

export function smokeEnvironment(overrides?: NodeJS.ProcessEnv, disposableRoot?: string, temporaryRoot?: string): NodeJS.ProcessEnv

export interface PackagedLaunchOptions {
  authorization?: string
  flag?: string
  env?: NodeJS.ProcessEnv
  inactiveVisualProof?: boolean
  foregroundManualFilePicker?: boolean
  foregroundManualPreferencePickers?: boolean
  foregroundManualKeyboardSession?: boolean
  keyboardSessionExtendedDisplay?: boolean
  extendedDisplay?: boolean
  preserveHome?: boolean
  workbenchOnly?: boolean
  focusProofTimeoutMs?: number
  onSpawn?: (child: import('node:child_process').ChildProcess) => void | Promise<void>
}

export function resolvePackagedLaunchEnvironment(options?: PackagedLaunchOptions, environment?: NodeJS.ProcessEnv): NodeJS.ProcessEnv

export function assertForegroundManualFilePickerLaunch(input: Readonly<{
  userData: string
  port: number
  extraArgs: readonly string[]
  launchOptions: PackagedLaunchOptions
  platform?: NodeJS.Platform
}>): boolean

export function assertForegroundManualPreferencePickersLaunch(input: Readonly<{
  userData: string
  port: number
  extraArgs: readonly string[]
  launchOptions: PackagedLaunchOptions
  platform?: NodeJS.Platform
}>): boolean

export function assertForegroundManualKeyboardSessionLaunch(input: Readonly<{
  userData: string
  port: number
  extraArgs: readonly string[]
  launchOptions: PackagedLaunchOptions
  platform?: NodeJS.Platform
}>): boolean

export function prepareSmokeEnvironmentRoots(disposableRoot: string, temporaryRoot?: string): Promise<readonly string[]>

export function freePort(): Promise<number>

export class CdpPage {
  static connect(url: string): Promise<CdpPage>
  call(method: string, params?: Record<string, unknown>): Promise<any>
  waitForEvent(method: string): Promise<any>
  evaluate(expression: string): Promise<any>
  close(): void
}

export function selectCdpDescriptor<T extends Readonly<{ title?: string; webSocketDebuggerUrl?: string }>>(
  pages: readonly T[],
  title: string,
  port: number,
): T | undefined

export function windowsCdpListenerOwned(output: string, pid: number, port: number): boolean

export function formatDiagnosticError(value: unknown): string

export function collectPackagedProcessDiagnostics(options?: Readonly<{
  child?: Readonly<{ pid?: number; exitCode?: number | null; signalCode?: NodeJS.Signals | null }>
  command?: string
  args?: readonly unknown[]
  userData?: string
  stdout?: string
  stderr?: string
}>): Promise<string>

export function formatPackagedProcessFailure(options: Readonly<{
  command: string
  args?: readonly string[]
  code?: number | null
  signal?: NodeJS.Signals | null
  error?: unknown
  stdout?: string
  stderr?: string
  lastFetchError?: unknown
}>): Error

export function inspectExtraResources(asarPath: string): Promise<Readonly<{
  checkedEntries: number
  roots: readonly string[]
  vendorScan: Readonly<{
    scope: 'bounded-no-follow'
    maxDepth: number
    maxEntries: number
    checkedEntries: number
    forbiddenSourceFound: boolean
  }>
}>>

export function inspectPackage(outputDir: string, target: unknown, options?: Readonly<{
  executable?: string
  staticOnly?: boolean
  reviewedMainSha256?: string
}>): Promise<unknown>

export function preparePackagedArtifact(options?: unknown): Promise<unknown>

export function launchPackaged(executable: string, userData: string, port: number, extraArgs?: readonly string[], launchOptions?: PackagedLaunchOptions): Promise<any>

export function searchPackagedBase64(
  launcher: Pick<CdpPage, 'evaluate'>,
  wait?: typeof waitFor,
): Promise<{ actionId: string; id: string; sourceExtension: string }>

export function runRendererSmoke(...args: readonly unknown[]): Promise<any>

export function stopPackagedChild(child: any): Promise<void>

export function waitFor<T>(fetcher: () => T | Promise<T>, predicate: (value: T) => boolean, timeout?: number): Promise<T>

export function waitForPackagedState<T>(
  fetcher: () => T | Promise<T>,
  predicate: (value: T) => boolean,
  child: { once: Function; removeListener: Function; exitCode: number | null; signalCode: NodeJS.Signals | null },
  options: Readonly<{
    command: string
    args?: readonly string[]
    timeout?: number
    output?: () => Readonly<{ stdout?: string; stderr?: string }>
    diagnostics?: () => string | Promise<string>
  }>,
): Promise<T>
