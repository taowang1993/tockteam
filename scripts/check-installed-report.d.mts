export function inspectInstalledReport(
  report: unknown,
  expected: Readonly<{ appId: string; platform: string; productName: string; version: string; commit?: string; assetCount?: number; launcherCsp?: string; launcherPreloadKeys?: readonly string[] }>,
): Readonly<{ failures: readonly string[] }>

export function main(): Promise<void>
