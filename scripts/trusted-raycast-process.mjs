import { execFile, spawn } from 'node:child_process'

const children = new WeakMap()
let censusPending, mutation = 0

/** Register at spawn, before bookkeeping or consumer listeners can fail. Saved PIDs are never owners. */
export function trackOwnedChild(child, { detached = false } = {}) {
  const existing = children.get(child)
  if (existing) {
    if (existing.detached !== detached) throw Error('Owned child launch mode does not match')
    return child
  }
  let close
  const state = { detached, closed: false, errorObserved: false, closedPromise: new Promise(resolve => { close = resolve }),
    root: undefined, members: new Map(), stopping: undefined, stoppingGroup: false, stopped: false, groupStopped: false }
  children.set(child, state)
  mutation++
  const error = () => { state.errorObserved = true }
  child.on('error', error)
  child.once('close', () => { state.closed = true; mutation++; child.off('error', error); close() })
  return child
}

export function spawnOwnedChild(file, args, options) {
  const detached = (Array.isArray(args) || args == null ? options : args)?.detached === true
  return trackOwnedChild(spawn(file, args, options), { detached })
}

/** Read only completed ownership evidence for this exact child; never perform cleanup or query saved IDs. */
export function hasOwnedChildRetired(child, { group = false } = {}) {
  const state = children.get(child)
  return !!state && state.closed && state.stopped && (!group || state.groupStopped)
}

/** Remember current descendants while the owner is still observable. */
export async function observeOwnedChild(child) {
  const state = children.get(child)
  if (!state?.detached) throw Error('Detached child ownership was not registered at spawn')
  if (state.closed || state.stopping || state.groupStopped) return
  const rows = await census()
  if (!state.stopping && !state.groupStopped) capture(child, state, rows)
}

/** Proof runners require the original detached handle even when the root already closed. */
export async function stopTrackedChild(child, graceMs = 500) {
  if (!children.get(child)?.detached) throw Error('Detached child ownership was not registered at spawn')
  await stopOwnedChild(child, graceMs, true)
}

/** Sample a registered child until it closes so detached survivors can still be identified. */
export function watchTrackedChild(child) {
  const state = children.get(child)
  if (!state?.detached) throw Error('Detached child ownership was not registered at spawn')
  if (state.closed) return graceMs => stopTrackedChild(child, graceMs)
  let sampling, samplingFailure
  const sample = () => {
    sampling ??= observeOwnedChild(child)
      .catch(error => { samplingFailure ??= error })
      .finally(() => { sampling = undefined })
  }
  const timer = setInterval(sample, 250)
  timer.unref()
  const stopWatching = () => {
    clearInterval(timer)
    child.off('close', stopWatching)
  }
  child.once('close', stopWatching)
  sample()
  return async graceMs => {
    stopWatching()
    await sampling
    try { await stopTrackedChild(child, graceMs) }
    catch (error) {
      if (samplingFailure !== undefined) throw new AggregateError([samplingFailure, error], 'Owned child observation and cleanup failed')
      throw error
    }
    if (samplingFailure !== undefined) throw samplingFailure
  }
}

const live = (child, state) => !state.closed && child.exitCode === null && child.signalCode === null
const same = (a, b) => !!a.birth && a.pid === b.pid && a.uid === b.uid && a.birth === b.birth && a.pgid === b.pgid
  && (!a.session || !b.session || a.session === b.session)

class InvalidCensusRow extends Error {}

function parseCensus(output) {
  const rows = new Map()
  if (typeof output !== 'string' || Buffer.byteLength(output) > 2 * 1024 * 1024) throw Error('Owned child census exceeded its bound')
  for (const line of output.split('\n')) {
    if (!line.trim()) continue
    const fields = line.trim().split(/\s+/)
    const birth = fields.slice(4, -1).join(' ')
    const macNobody = process.platform === 'darwin' && fields[3] === '-2'
    if (fields.slice(0, 3).some(value => !/^\d+$/.test(value))
      || (!macNobody && !/^\d+$/.test(fields[3]))
      || !(fields.length === 6 && birth === '-' || fields.length === 10 && /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2} \d{2}:\d{2}:\d{2} \d{4}$/.test(birth))
      || !/^[0-9a-f]+$/i.test(fields.at(-1))) throw new InvalidCensusRow('Owned child census is invalid')
    const [pid, ppid, pgid, uid] = fields.slice(0, 4).map(Number)
    if ([pid, ppid, pgid, uid].some(value => !Number.isSafeInteger(value)) || rows.has(pid) || rows.size >= 32768) throw Error('Owned child census is invalid')
    const token = fields.at(-1).replace(/^0+/, '').toLowerCase()
    // macOS prints nobody as -2. Keep the row for group checks without assigning it to this user.
    rows.set(pid, { pid, ppid, pgid, uid: macNobody ? null : uid, birth: birth === '-' ? undefined : birth, session: token || undefined })
  }
  return rows
}

function census() {
  const snapshot = queryCensus()
  if (process.platform !== 'linux') return snapshot
  // Discard the entire malformed listing. One fresh, independently validated
  // snapshot may succeed during process churn. Never retry a timeout or limit.
  return snapshot.catch(error => {
    if (!(error instanceof InvalidCensusRow)) throw error
    return queryCensus()
  })
}

/** Share only an in-flight metadata query, and never reuse a query begun before an owned mutation. */
async function queryCensus() {
  const required = mutation
  for (;;) {
    if (censusPending) {
      if (censusPending.mutation >= required) return censusPending.promise
      await censusPending.promise
      continue
    }
    if (!['darwin', 'linux'].includes(process.platform)) throw Error('Owned child census is unavailable')
    const pending = { mutation, promise: undefined, child: undefined, closed: false, settled: false }
    censusPending = pending
    pending.promise = new Promise((resolve, reject) => {
      let timer
      try {
        const query = execFile('/bin/ps', ['-A', '-o', `pid=,ppid=,pgid=,uid=,lstart=,${process.platform === 'darwin' ? 'sess' : 'sid'}=`],
          { encoding: 'utf8', timeout: 1000, maxBuffer: 2 * 1024 * 1024, windowsHide: true, env: { LC_ALL: 'C', LANG: 'C', PATH: '/usr/bin:/bin' } },
          (error, stdout) => {
            clearTimeout(timer)
            if (error) { reject(Error('Owned child census failed', { cause: error })); return }
            try { resolve(parseCensus(stdout)) } catch (reason) { reject(reason) }
          })
        pending.child = query
        query.once('close', () => {
          pending.closed = true; pending.child = undefined; clearTimeout(timer)
          if (pending.settled && censusPending === pending) censusPending = undefined
        })
        timer = setTimeout(() => {
          // Retain this query's slot until actual close, even if the deadline rejects its callers.
          try { if (query.exitCode === null && query.signalCode === null) query.kill('SIGKILL') }
          catch (error) { reject(Error('Owned child census timed out and did not stop', { cause: error })); return }
          reject(Error('Owned child census timed out'))
        }, 1000)
      } catch (error) { pending.closed = true; clearTimeout(timer); reject(error) }
    }).finally(() => {
      pending.settled = true
      if (pending.closed && censusPending === pending) censusPending = undefined
    })
    return pending.promise
  }
}

function capture(child, state, rows) {
  const root = rows.get(child.pid), uid = process.getuid?.()
  const current = new Map()
  if (live(child, state) && root?.pid > 1 && root.birth && root.uid === uid && root.pgid === child.pid) {
    if (!state.root) state.root = root
    if (same(state.root, root)) current.set(root.pid, root)
  }
  for (const saved of state.members.values()) {
    const row = rows.get(saved.pid)
    if (row && same(saved, row)) current.set(row.pid, row)
  }
  const descendants = new Map()
  for (const row of rows.values()) {
    const siblings = descendants.get(row.ppid) ?? []
    siblings.push(row); descendants.set(row.ppid, siblings)
  }
  // Only a captured ancestor can confer ownership. PGID or session equality alone cannot.
  const queue = [...current.keys()]
  for (let index = 0; index < queue.length; index++) {
    for (const row of descendants.get(queue[index]) ?? []) {
      if (row.pid <= 1 || row.pid === child.pid || !row.birth || current.has(row.pid) || row.uid !== uid) continue
      const saved = state.members.get(row.pid)
      if (saved && !same(saved, row)) continue
      if (!saved && state.members.size >= 4096) throw Error('Owned child descendants exceeded their bound')
      state.members.set(row.pid, saved ?? row); current.set(row.pid, row); queue.push(row.pid)
    }
  }
  return [...current.values()].filter(row => row.pid !== child.pid)
}

async function waitClosed(state, milliseconds) {
  if (state.closed) return true
  let timer
  try { return await Promise.race([state.closedPromise.then(() => true), new Promise(resolve => { timer = setTimeout(() => resolve(false), milliseconds) })]) }
  finally { clearTimeout(timer) }
}

function signalRoot(child, state, signal) {
  if (!live(child, state) || child.pid === undefined) return
  mutation++
  try { child.kill(signal) } catch (error) { if (error.code !== 'ESRCH') throw error }
}

function signalMembers(rows, signal, delivered) {
  // The caller supplies a fresh identity-matched census; no await separates checks from signals.
  const errors = []
  for (const row of rows) {
    mutation++
    try {
      process.kill(row.pid, signal)
      delivered?.set(row.pid, row)
    } catch (error) { if (error.code !== 'ESRCH') errors.push(error) }
  }
  if (errors.length) throw new AggregateError(errors, 'Owned child signals failed')
}

async function confirmGroupExit(groupPid, members, killRecipients) {
  // The root's close event can precede the OS reaping a descendant that received SIGKILL.
  for (const delay of [0, 25, 75, 150]) {
    if (delay) await new Promise(resolve => setTimeout(resolve, delay))
    const rows = await census()
    const remaining = [...rows.values()].filter(row => {
      const saved = members.get(row.pid)
      return row.pgid === groupPid || (saved && (!row.birth || row.birth === saved.birth))
    })
    if (!remaining.length) return
    if (!remaining.every(row => {
      const recipient = killRecipients.get(row.pid)
      return recipient && same(recipient, row)
    })) break
  }
  throw Error('Trusted command descendants did not stop or their ownership is unknown')
}

/** Retire actual handles and observed descendants; uncertainty keeps the caller's custody fence. */
export function stopOwnedChild(child, graceMs = 500, group = false, options) {
  let state = children.get(child)
  if (!state) {
    // Root-only legacy workers have their own close observer. Group callers must register at spawn.
    if (!group && (child.exitCode !== null || child.signalCode !== null)) return Promise.resolve()
    trackOwnedChild(child); state = children.get(child)
  }
  if (state.stopped && (!group || state.groupStopped)) return Promise.resolve()
  if (state.stopping) return group && !state.stoppingGroup ? state.stopping.then(() => stopOwnedChild(child, graceMs, group, options)) : state.stopping
  // Linear gets two 3.5-second revocations and 500 ms to report and exit.
  // Ordinary callers still have a two-second cap, even if they request longer.
  const maxGraceMs = options?.allowExtendedGrace === true ? 7500 : 2000
  const owned = state
  const stopping = (async () => {
    if (group && owned.detached && child.pid === undefined) {
      if (!await waitClosed(owned, 2000) || child.pid !== undefined || !owned.errorObserved) throw Error('Child launch failure did not close')
      owned.stopped = true; owned.groupStopped = true
      return
    }
    const errors = []
    const observe = async () => {
      try { return await census() } catch (error) { errors.push(error); return undefined }
    }
    const rootSignal = signal => { try { signalRoot(child, owned, signal) } catch (error) { errors.push(error) } }
    const killRecipients = new Map()
    const memberSignal = (rows, signal, delivered) => {
      try { signalMembers(capture(child, owned, rows), signal, delivered) } catch (error) { errors.push(error) }
    }
    const registeredGroup = group && owned.detached && Number.isSafeInteger(child.pid) && child.pid > 1
    if (group && !registeredGroup) errors.push(Error('Detached child ownership was not registered at spawn'))
    if (registeredGroup) {
      const before = await observe()
      if (before) { try { capture(child, owned, before) } catch (error) { errors.push(error) } }
    }
    // Even a failed census must not prevent stopping the actual registered root.
    rootSignal('SIGTERM')
    if (registeredGroup) { const after = await observe(); if (after) memberSignal(after, 'SIGTERM') }
    await waitClosed(owned, Math.max(0, Math.min(maxGraceMs, graceMs)))
    rootSignal('SIGKILL')
    if (registeredGroup) { const after = await observe(); if (after) memberSignal(after, 'SIGKILL', killRecipients) }
    if (!await waitClosed(owned, 2000)) errors.push(Error('Trusted command did not close'))
    if (registeredGroup) {
      try { await confirmGroupExit(child.pid, owned.members, killRecipients) } catch (error) { errors.push(error) }
    }
    if (errors.length) throw new AggregateError(errors, 'Trusted command cleanup did not finish')
    owned.stopped = true; owned.groupStopped = group
  })()
  owned.stopping = stopping; owned.stoppingGroup = group
  void stopping.finally(() => { if (owned.stopping === stopping) owned.stopping = undefined }).catch(() => {})
  return stopping
}

/** One active operation and one retained cleanup closure; retries never allocate a new workspace. */
export function createOwnedChildCleanupGate() {
  let active = false, pending
  const enter = () => { if (active) throw Error('Owned process work is busy'); active = true }
  const retry = async () => { if (pending) { await pending('retry'); pending = undefined } }
  return Object.freeze({
    run: async work => {
      enter()
      try {
        await retry()
        let value, error, failed = false, accepting = true
        try {
          value = await work(cleanup => {
            if (!accepting || pending || typeof cleanup !== 'function') throw Error('Owned process cleanup is already registered or closed')
            pending = cleanup
          })
        } catch (reason) { error = reason; failed = true }
        finally { accepting = false }
        if (pending) {
          try { await pending('finish'); pending = undefined }
          catch (cleanupError) {
            if (failed && error !== cleanupError) throw new AggregateError([error, cleanupError], `Owned process operation failed and cleanup did not finish: ${String(cleanupError)}`)
            throw cleanupError
          }
        }
        if (failed) throw error
        return value
      } finally { active = false }
    },
    retryPending: async () => { enter(); try { await retry() } finally { active = false } },
  })
}
