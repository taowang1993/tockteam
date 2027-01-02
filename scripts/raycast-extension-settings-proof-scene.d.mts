interface SettingsFrame {
  route: string
  extensionId: string
  title: string
  visible: boolean
  saved: boolean
  advancedExpanded: boolean
  viewport: number[]
  colorScheme: string
  skin: string | null
  bodySkin: string | null
}

export function settingsCapturePixels(capture: SettingsFrame, screenshot: Buffer): [3024, 1898]

export function checkExtensionSettings(
  page: { url(): string; screenshot(options: { type: 'png'; scale: 'device'; animations: 'disabled' }): Promise<Buffer> },
  route: string,
  checkpoint: () => string,
): Promise<{ screenshot: Buffer; capture: SettingsFrame } & Record<string, unknown>>
