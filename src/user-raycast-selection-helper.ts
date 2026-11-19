import type { ChildProcess } from 'node:child_process'
import { isAbsolute } from 'node:path'
import { stopOwnedChild, spawnOwnedChild } from './user-raycast-process.ts'

export type UserRaycastSelectionLease = Readonly<{ target: unknown; read: (signal: AbortSignal) => Promise<unknown> }>
export type UserRaycastSelectionCapture = (excludeProcessId: number, signal: AbortSignal) => Promise<UserRaycastSelectionLease>
type Pending = { sequence: number; resolve: (value: unknown) => void; reject: (error: Error) => void }
type Owned = { child: ChildProcess; stopping?: Promise<void>; abort: () => void; aborted: () => boolean }
const valueByteLimit = 65536, frameByteLimit = valueByteLimit + 128

/** An opening owns one isolated AX element, never its text. Only this pipe can read it. */
export function createUserRaycastSelectionHelper(helperPath: string): Readonly<{ captureSelection: UserRaycastSelectionCapture; close: () => Promise<void> }> {
  if (!isAbsolute(helperPath) || helperPath.includes('\0')) throw Error('Invalid selection helper path')
  const children = new Set<Owned>(), active = new Set<Promise<unknown>>(), lifetime = new AbortController()
  let closed = false, cleanupPending = false, closing: Promise<void> | undefined
  const retire = (entry: Owned): Promise<void> => {
    if (!children.has(entry)) return Promise.resolve()
    if (entry.stopping) return entry.stopping
    entry.stopping = Promise.resolve().then(() => stopOwnedChild(entry.child, 250, true)).then(() => {
      children.delete(entry)
      if (!children.size) cleanupPending = false
    }, () => { cleanupPending = true; throw Error('Selection helper cleanup is still pending') }).finally(() => { delete entry.stopping })
    return entry.stopping
  }
  const captureSelection: UserRaycastSelectionCapture = async (excludeProcessId, openingSignal) => {
    if (closed) throw Error('Selection helper is closed')
    if (!Number.isSafeInteger(excludeProcessId) || excludeProcessId < 1 || excludeProcessId > 0x7fffffff) throw Error('Invalid selection owner process')
    if (cleanupPending) throw Error('Selection helper cleanup is still pending')
    // A superseded opening must retire before its replacement can acquire an AX reference.
    await Promise.all([...children].filter(entry => entry.aborted()).map(retire))
    const signal = AbortSignal.any([openingSignal, lifetime.signal])
    if (closed || signal.aborted) throw Error('Selection is no longer current')
    if (children.size >= 8) throw Error('Selection helper is busy')
    const child = spawnOwnedChild(helperPath, ['--selection-session'], { shell: false, detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
    let failure: Error | undefined, pending: Pending | undefined, input = Buffer.alloc(0), stderrBytes = 0, sequence = 0, queued = 0
    let tail: Promise<unknown> = Promise.resolve()
    const entry: Owned = { child, abort: () => fail(Error('Selection is no longer current')), aborted: () => signal.aborted || !!failure }
    children.add(entry)
    const fail = (error: Error): void => {
      failure ??= error
      pending?.reject(failure); pending = undefined
      void retire(entry).catch(() => {})
    }
    const check = (ownerSignal: AbortSignal): void => {
      if (closed || signal.aborted || ownerSignal.aborted) throw Error('Selection is no longer current')
      if (failure) throw failure
      if (!children.has(entry)) throw Error('Selection helper is closed')
    }
    signal.addEventListener('abort', entry.abort, { once: true })
    child.once('error', () => fail(Error('Selection helper failed')))
    child.once('close', () => {
      signal.removeEventListener('abort', entry.abort)
      fail(Error('Selection helper closed'))
    })
    child.stdin!.on('error', () => fail(Error('Selection helper input failed')))
    child.stderr!.on('data', (chunk: Buffer) => { stderrBytes += chunk.length; if (stderrBytes > 65536) fail(Error('Selection helper output exceeded its bound')) })
    child.stdout!.on('data', (chunk: Buffer) => {
      try {
        if (failure || input.length + chunk.length > frameByteLimit + 1) throw Error('Selection helper output exceeded its bound')
        input = Buffer.concat([input, chunk])
        let end: number
        while ((end = input.indexOf(10)) !== -1) {
          const line = input.subarray(0, end); input = input.subarray(end + 1)
          if (line.length > frameByteLimit || !pending) throw Error('Invalid selection helper response')
          const frame = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(line)) as Record<string, unknown>
          if (!frame || typeof frame !== 'object' || Array.isArray(frame) || Object.keys(frame).length !== 2
            || !Object.hasOwn(frame, 'value') || frame.sequence !== pending.sequence
            || Buffer.byteLength(JSON.stringify(frame.value)) > valueByteLimit) throw Error('Invalid selection helper response')
          const reply = pending; pending = undefined; reply.resolve(frame.value)
        }
        if (input.length > frameByteLimit) throw Error('Selection helper output exceeded its bound')
      } catch { fail(Error('Invalid selection helper response')) }
    })
    const exchange = (request: Readonly<{ kind: 'capture'; excludeProcessId: number }> | Readonly<{ kind: 'read' }>, ownerSignal: AbortSignal): Promise<unknown> => {
      try { check(ownerSignal) } catch (error) { return Promise.reject(error) }
      if (queued >= 8) return Promise.reject(Error('Selection helper is busy'))
      queued++
      const work = tail.then(async () => {
        check(ownerSignal)
        let timer: ReturnType<typeof setTimeout> | undefined
        const abort = () => fail(Error('Selection is no longer current'))
        ownerSignal.addEventListener('abort', abort, { once: true })
        try {
          const response = new Promise<unknown>((resolve, reject) => {
            if (!Number.isSafeInteger(++sequence)) { reject(Error('Selection request limit exceeded')); return }
            pending = { sequence, resolve, reject }
            timer = setTimeout(() => fail(Error('Selection helper timed out')), 5000)
            child.stdin!.write(JSON.stringify({ sequence, ...request }) + '\n')
          })
          const value = await response
          check(ownerSignal)
          return value
        } catch {
          fail(failure ?? Error('Selection helper failed'))
          await retire(entry)
          throw failure
        } finally { clearTimeout(timer); ownerSignal.removeEventListener('abort', abort) }
      }).finally(() => { queued--; active.delete(work) })
      active.add(work); tail = work.catch(() => {})
      return work
    }
    try {
      const target = await exchange({ kind: 'capture', excludeProcessId }, signal)
      check(signal)
      return Object.freeze({ target, read: (ownerSignal: AbortSignal) => exchange({ kind: 'read' }, ownerSignal) })
    } catch (error) { fail(failure ?? Error('Selection helper failed')); await retire(entry); throw error }
  }
  return {
    captureSelection,
    close: () => {
      if (closing) return closing
      closed = true; lifetime.abort()
      closing = (async () => {
        await Promise.allSettled([...children].map(retire))
        if (children.size) throw Error('Selection helper cleanup is still pending')
        await Promise.allSettled([...active])
      })().finally(() => { closing = undefined })
      return closing
    },
  }
}
