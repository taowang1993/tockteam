export interface SavedMenuComparisonObserverPorts<ImmediateHandle, TimerHandle> {
  ensureCurrent(): void
  performance: { now(): number }
  setImmediate(callback: () => void): ImmediateHandle
  clearImmediate(handle: ImmediateHandle | undefined): void
  setTimeout(callback: () => void, delay: number): TimerHandle
  clearTimeout(handle: TimerHandle | undefined): void
  sampleMs?: number
}

export interface SavedMenuComparisonResult<T> {
  readonly value: T
  readonly wallMs: number
  readonly initialTimerLatenessMs: number | null
  readonly maxEventLoopGapMs: number
  readonly maximumGap: Readonly<{ startMs: number; endMs: number }> | null
}

export function createSavedMenuComparisonObserver<ImmediateHandle, TimerHandle>(
  ports: SavedMenuComparisonObserverPorts<ImmediateHandle, TimerHandle>,
): Readonly<{
  measure<T>(call: () => T | PromiseLike<T>): Promise<SavedMenuComparisonResult<Awaited<T>>>
}>
