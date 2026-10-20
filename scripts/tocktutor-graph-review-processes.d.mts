export interface GraphReviewProcessRow {
  readonly pid: number
  readonly ppid: number
  readonly pgid: number
  readonly startedAt: string
  readonly command: string
}

export type GraphReviewProcessExecutor = (
  command: string,
  args: readonly string[],
  options: Readonly<{ encoding: 'utf8'; timeout: number }>,
) => Promise<Readonly<{ stdout: string }>>

export function parseGraphReviewProcessSnapshot(output: string): readonly GraphReviewProcessRow[]
export function readGraphReviewProcessSnapshot(execute?: GraphReviewProcessExecutor): Promise<readonly GraphReviewProcessRow[]>
export function graphReviewProcessIdentity(row: GraphReviewProcessRow): string
export function selectObservedGraphReviewProcesses(
  observedRows: readonly GraphReviewProcessRow[],
  currentRows: readonly GraphReviewProcessRow[],
): readonly GraphReviewProcessRow[]
export function signalObservedGraphReviewProcesses(
  observedRows: readonly GraphReviewProcessRow[],
  currentRows: readonly GraphReviewProcessRow[],
  signal: (pid: number, signal: 'SIGTERM') => unknown,
): readonly GraphReviewProcessRow[]
