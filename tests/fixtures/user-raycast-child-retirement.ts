import childProcess, { type ChildProcess } from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import type { TestContext } from 'node:test'
import { hasOwnedChildRetired } from '../../src/user-raycast-process.ts'

export type CapturedChildRetirement = Readonly<{
  pid: number
  assertRunning(): void
  assertRetired(options?: Readonly<{ group?: boolean }>): void
}>

type Observer = Readonly<{
  capture(pid: unknown): CapturedChildRetirement
  matching(matches: (args: readonly string[]) => boolean): readonly CapturedChildRetirement[]
}>
type ChildRecord = { closed: boolean; receipt?: CapturedChildRetirement }

const observers = new WeakMap<TestContext, Observer>()
let activeContext: TestContext | undefined

const validPid = (value: unknown): value is number => Number.isSafeInteger(value) && typeof value === 'number' && value > 1

/** Observe only children emitted by the current test's spawn calls. Receipts are read-only. */
export function observeSpawnedChildren(t: TestContext): Observer {
  const existing = observers.get(t)
  if (existing) return existing
  if (activeContext && activeContext !== t) throw new Error('A child spawn observer is already active for another test context')

  const childrenByPid = new Map<number, ChildProcess[]>()
  const records = new Map<ChildProcess, ChildRecord>()
  const originalSpawn = childProcess.spawn
  const observedSpawn = function (this: unknown, ...args: unknown[]): ChildProcess {
    const child = Reflect.apply(originalSpawn, this, args) as ChildProcess
    const record: ChildRecord = { closed: false }
    records.set(child, record)
    child.once('close', () => { record.closed = true })
    if (validPid(child.pid)) {
      const children = childrenByPid.get(child.pid) ?? []
      children.push(child)
      childrenByPid.set(child.pid, children)
    }
    return child
  } as unknown as typeof childProcess.spawn
  const mock = t.mock.method(childProcess, 'spawn', observedSpawn)
  activeContext = t
  syncBuiltinESMExports()

  let restored = false
  const restore = (): void => {
    if (restored) return
    restored = true
    try {
      mock.mock.restore()
    } finally {
      syncBuiltinESMExports()
      observers.delete(t)
      if (activeContext === t) activeContext = undefined
    }
  }
  t.after(restore)

  const receiptFor = (child: ChildProcess): CapturedChildRetirement => {
    const record = records.get(child)
    const pid = child.pid
    if (!record || !validPid(pid)) throw new Error('The observed child record has no valid PID')
    record.receipt ??= Object.freeze({
      pid,
      assertRunning(): void {
        if (record.closed || child.exitCode !== null || child.signalCode !== null) throw new Error('The exact observed child has exited')
      },
      assertRetired(options: Readonly<{ group?: boolean }> = { group: true }): void {
        const group = options.group ?? true
        if (!record.closed) throw new Error('The observed child has not emitted close')
        if (!hasOwnedChildRetired(child, { group })) throw new Error('The exact observed child lacks the requested retirement proof')
      },
    })
    return record.receipt
  }
  const observer: Observer = Object.freeze({
    capture(pid: unknown): CapturedChildRetirement {
      if (!validPid(pid)) throw new Error('A valid child PID is required for a retirement receipt')
      const matches = childrenByPid.get(pid) ?? []
      if (matches.length === 0) throw new Error('No observed child matches this PID')
      if (matches.length !== 1) throw new Error('Multiple observed children match this PID')
      // Validate the current PID mapping before reusing an earlier object's proof.
      return receiptFor(matches[0]!)
    },
    matching(matches: (args: readonly string[]) => boolean): readonly CapturedChildRetirement[] {
      return [...records.keys()].filter(child => matches(child.spawnargs)).map(receiptFor)
    },
  })
  observers.set(t, observer)
  return observer
}
