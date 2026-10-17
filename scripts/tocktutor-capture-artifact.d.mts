export type CaptureIdentity = Readonly<Record<string, string>>
export interface CaptureFilePin {
  path: string
  identity: CaptureIdentity
  sha256: string
}
export interface CaptureFile extends CaptureFilePin {
  bytes: Buffer
}
export interface CaptureLimits {
  maxEntries: number
  maxBytes: number
  maxFileBytes: number
  timeoutMs: number
}
export type CaptureEntry = { path: string; identity: CaptureIdentity } & (
  | { kind: 'directory' | 'file' }
  | { kind: 'alias'; target: string; rawTarget: string }
)
export interface CaptureInventory {
  root: string
  entries: CaptureEntry[]
  files: number
  bytes: number
  limits: CaptureLimits
  elapsedMs: number
}
export interface CaptureCopy {
  destination: string
  files: number
  bytes: number
  aliases: number
  elapsedMs: number
}
export interface CaptureTreeOptions extends Partial<CaptureLimits> {
  originalInputs?: Readonly<Record<string, CaptureIdentity>>
}
export function readCaptureFile(input: string, options?: {
  links?: number
  maxBytes?: number
  expectedIdentity?: CaptureIdentity
}): CaptureFile
export function inspectCaptureReadAliases(input: string): {
  declared: string
  canonical: string
  literalReadPaths: string[]
  observations: { path: string; identity: CaptureIdentity }[]
}
export function inspectCaptureTree(input: string, options?: CaptureTreeOptions): CaptureInventory
export function verifyCaptureInventory(inventory: CaptureInventory, budget?: () => void): void
export function copyCaptureTree(inventory: CaptureInventory, destination: string, options: {
  ownedRoot: string
  timeoutMs?: number
}): CaptureCopy
export function verifyCaptureCopies(inputs: readonly CaptureFilePin[], sourceRoot: string, targetRoot: string, options: {
  ownedRoot: string
}): { files: number }
export function rebaseCaptureAliases(inventory: CaptureInventory, inputRoot: string, artifactRoot: string, options: {
  ownedRoot: string
}): { aliases: number }
