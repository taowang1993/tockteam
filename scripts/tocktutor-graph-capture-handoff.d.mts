export interface GraphPlaywrightBinding {
  chromium: Record<string, unknown> & {
    connectOverCDP(endpoint: string, options?: { timeout?: number }): Promise<unknown>
  }
  proof: {
    requested: string
    physicalInput: string
    manifestPath: string
    packageName: string
    packageVersion: string
    manifestSha256: string
    modulePath: string
    moduleSha256: string
    connectOnlyApiVerified: true
    bindings: { name: string; path: string; version: string; sha256: string }[]
  }
}
export function primeGraphPlaywrightBinding(playwrightModule: unknown, outputRoot: string): GraphPlaywrightBinding
