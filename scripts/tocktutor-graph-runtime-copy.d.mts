import type { CaptureCopy, CaptureIdentity } from './tocktutor-capture-artifact.mjs'

export function copyGraphRuntimeResources(input: {
  stageRoot: string
  ownedRoot: string
  originalInputs?: Readonly<Record<string, CaptureIdentity>>
}): {
  resourcesRoot: string
  dsh: CaptureCopy
  node: { source: string; path: string; identity: CaptureIdentity; sha256: string }
  scope: string
}
