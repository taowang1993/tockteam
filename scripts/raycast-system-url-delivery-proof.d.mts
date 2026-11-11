export type SystemUrlObservationOperation = 'arm' | 'read' | 'dispose'
export type SystemUrlObservationRequest = Readonly<{
  flag: string
  url: string
  nonce: string
  pid: number
  executable: string
}>
export type SystemUrlObservation = Readonly<{
  succeeded: true
  pid: number
  executable: string
  url: string
  nonce: string
  armed: boolean
  matchingEvents: number
  unexpectedEvents: number
  overflow: boolean
}>
export function observePackagedSystemUrl(
  operation: SystemUrlObservationOperation,
  request: SystemUrlObservationRequest,
): SystemUrlObservation

export type SystemUrlDeliveryModeOptions = Readonly<{
  scene: string
  disposableInstalled?: boolean
  singleInstall?: boolean
  helperProofPath?: string
  helperProofSha256?: string
  approved?: boolean
}>
export function assertSystemUrlDeliveryMode(options: SystemUrlDeliveryModeOptions): boolean
