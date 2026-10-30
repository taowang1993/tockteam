export interface MainDisplayProcess {
  pid: number
  parent: number
  group: number
  birth: string
  command: string
}

export function collectMainDisplayProcesses<T extends MainDisplayProcess>(
  rows: readonly T[],
  observed: Map<string, T>,
): T[]

export function superviseMainDisplayCapture<T>(options: {
  capture: (signal: AbortSignal) => T | Promise<T>
  inspect: () => void
  stop: () => void | Promise<void>
  cleanup?: (signal: AbortSignal) => void | Promise<void>
  intervalMs?: number
}): Promise<T>

export function bootMainDisplayProof(preparedPath: string): Promise<void>
