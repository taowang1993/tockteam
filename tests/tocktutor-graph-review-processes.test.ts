import assert from 'node:assert/strict'
import test from 'node:test'
import {
  graphReviewProcessIdentity,
  readGraphReviewProcessSnapshot,
  signalObservedGraphReviewProcesses,
} from '../scripts/tocktutor-graph-review-processes.mjs'

const oldProcess = {
  pid: 4123,
  ppid: 1,
  pgid: 4000,
  startedAt: 'Mon Oct 19 12:00:00 2026',
  command: 'owned-browser-session',
}

test('Graph Review census records a parseable process birth time through an injected reader', async () => {
  const output = '  4123     1  4000 Mon Oct 19 12:00:00 2026 owned-browser-session\n'
  const calls: unknown[][] = []
  const rows = await readGraphReviewProcessSnapshot(async (...args: unknown[]) => {
    calls.push(args)
    return { stdout: output }
  })

  assert.deepEqual(rows, [oldProcess])
  assert.equal(graphReviewProcessIdentity(rows[0]!), '4123:4000:Mon Oct 19 12:00:00 2026')
  assert.equal(calls.length, 1)
})

test('Graph Review cleanup does not signal a different process that reused an observed PID', () => {
  const replacements = [
    { ...oldProcess, pgid: 4100, command: 'unrelated-process' },
    { ...oldProcess, startedAt: 'Mon Oct 19 12:05:00 2026', command: 'unrelated-process' },
  ]
  for (const replacement of replacements) {
    const signals: Array<{ pid: number; signal: string }> = []
    signalObservedGraphReviewProcesses([oldProcess], [replacement], (pid, signal) => signals.push({ pid, signal }))
    assert.deepEqual(signals, [])
  }
})

test('Graph Review cleanup still signals the exact observed process through the injected callback', () => {
  const signals: Array<{ pid: number; signal: string }> = []

  const selected = signalObservedGraphReviewProcesses([oldProcess], [oldProcess], (pid, signal) => signals.push({ pid, signal }))

  assert.deepEqual(selected, [oldProcess])
  assert.deepEqual(signals, [{ pid: oldProcess.pid, signal: 'SIGTERM' }])
})
