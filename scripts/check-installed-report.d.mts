export function inspectInstalledReport(
  report: unknown,
  expected: Readonly<{ appId: string; platform: string; productName: string; version: string; commit?: string; assetCount?: number }>,
): Readonly<{ failures: readonly string[] }>

export function main(): Promise<void>
