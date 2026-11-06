export interface NativeQuitExpected {
  readonly nonce: string
  readonly pid: number
  readonly windowId: number
  readonly helperSha256: string
  readonly nativeSha256: string
}

export interface NativeQuitExit {
  readonly code: number | null
  readonly signal: string | null
}

export interface NativeQuitEventSummary {
  readonly passed: true
  readonly nativeJobs: 8
  readonly peakPendingNativeJobs: 8
  readonly pendingAtFirstQuit: 8
  readonly beforeQuitAttempts: number
  readonly settledJobs: number
  readonly staleCompletionRefusals: number
  readonly pendingAtWillQuit: number
  readonly pendingAtQuit: number
  readonly pendingAtLastObservation: number
  readonly nodeVersion: string
  readonly ownerWindowId: number
  readonly ownerWindowClosedBeforeWillQuit: true
  readonly nativeWorkCancelled: false
  readonly quitRequestedWhileNativeJobsPending: true
  readonly nativeJobsDrainedBeforeEnvironmentExit: boolean
  readonly nativeJobsDrainedBeforeWillQuit: boolean
  readonly exactEnvironmentDestroyedWhileJobsPending: false
  readonly fullNativeArtworkMatrix: false
  readonly wholeGoalComplete: false
}

export declare function assessNativeQuitEvents(bytes: Buffer | string, expected: NativeQuitExpected, exit: NativeQuitExit): NativeQuitEventSummary
