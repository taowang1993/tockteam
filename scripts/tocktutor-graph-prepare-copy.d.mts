import type { CaptureFilePin, CaptureIdentity } from './tocktutor-capture-artifact.mjs'

export interface GraphProofInput {
  path: string
  kind: string
  identity: CaptureIdentity
}
export function copyGraphProofInputs(input: {
  sourceRoot: string
  privateRoot: string
  entries: readonly GraphProofInput[]
}): { destination: string; inputs: CaptureFilePin[]; bytes: number }
export function prepareCurrentGraphCopy(input: {
  privateRoot: string
  resources: string
  playwrightModule: string
  inventory: { complete: boolean; entries: readonly GraphProofInput[] }
  sourceRoot: string
}): Promise<Record<string, unknown> & {
  snapshotFiles: number
  snapshotBytes: number
  sourceSnapshot: string
  rebasedAliases: number
  appStarted: false
  publication: false
}>
