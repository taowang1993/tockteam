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
  const state = { detached, closed: false, closedPromise: new Promise(resolve => { close = resolve }),
    root: undefined, members: new Map(), stopping: undefined, stopped: false }
  children.set(child, state)
  child.once('close', () => { state.closed = true; mutation++; close() })
  return child
}

export function spawnOwnedChild(file, args, options) {
  return trackOwnedChild(spawn(file, args, options), { detached: options?.detached === true })
}

const live = (child, state) => !state.closed && child.exitCode === null && child.signalCode === null
const same = (a, b) => a.pid === b.pid && a.uid === b.uid && a.birth === b.birth && a.pgid === b.pgid
  && (!a.session || !b.session || a.session === b.session)

function parseCensus(output) {
  const rows = new Map()
  if (typeof output !== 'string' || Buffer.byteLength(output) > 2 * 1024 * 1024) throw Error('Owned child census exceeded its bound')
  for (const line of output.split('\n')) {
    if (!line.trim()) continue
    const fields = line.trim().split(/\s+/)
    if (fields.length !== 10 || fields.slice(0, 4).some(value => !/^\d+$/.test(value))
      || !/^(Mon|Tue|Wed|Thu|Fri|Sat|Sun) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2} \d{2}:\d{2}:\d{2} \d{4}$/.test(fields.slice(4, 9).join(' '))
      || !/^[0-9a-f]+$/i.test(fields[9])) throw Error('Owned child census is invalid')
    const [pid, ppid, pgid, uid] = fields.slice(0, 4).map(Number)
    if ([pid, ppid, pgid, uid].some(value => !Number.isSafeInteger(value)) || rows.has(pid) || rows.size >= 32768) throw Error('Owned child census is invalid')
    const token = fields[9].replace(/^0+/, '').toLowerCase()
    rows.set(pid, { pid, ppid, pgid, uid, birth: fields.slice(4, 9).join(' '), session: token || undefined })
  }
  return rows
}

/** Share only an in-flight metadata query, and never reuse a query begun before an owned mutation. */
async function census() {
  for (;;) {
    if (censusPending) {
      if (censusPending.mutation >= mutation) return censusPending.promise
      await censusPending.promise
      continue
    }
    if (!['darwin', 'linux'].includes(process.platform)) throw Error('Owned child census is unavailable')
    const pending = { mutation, promise: undefined }
    censusPending = pending
    pending.promise = new Promise((resolve, reject) => {
      execFile('/bin/ps', ['-A', '-o', `pid=,ppid=,pgid=,uid=,lstart=,${process.platform === 'darwin' ? 'sess' : 'sid'}=`],
        { encoding: 'utf8', timeout: 1000, maxBuffer: 2 * 1024 * 1024, windowsHide: true, env: { LC_ALL: 'C', LANG: 'C', PATH: '/usr/bin:/bin' } },
        (error, stdout) => {
          if (error) { reject(Error('Owned child census failed', { cause: error })); return }
          try { resolve(parseCensus(stdout)) } catch (reason) { reject(reason) }
        })
    }).finally(() => { if (censusPending === pending) censusPending = undefined })
    return pending.promise
  }
}

function capture(child, state, rows) {
  const root = rows.get(child.pid), uid = process.getuid?.()
  const current = new Map()
  if (live(child, state) && root?.pid > 1 && root.uid === uid && root.pgid === child.pid) {
    if (!state.root) state.root = root
    if (same(state.root, root)) current.set(root.pid, root)
  }
  for (const saved of state.members.values()) {
    const row = rows.get(saved.pid)
    if (row && same(saved, row)) current.set(row.pid, row)
  }
  // Only a captured ancestor can confer ownership. PGID or session equality alone cannot.
  for (let changed = true; changed;) {
    changed = false
    for (const row of rows.values()) {
      if (row.pid <= 1 || row.pid === child.pid || current.has(row.pid) || row.uid !== uid || !current.has(row.ppid)) continue
      const saved = state.members.get(row.pid)
      if (saved && !same(saved, row)) continue
      state.members.set(row.pid, saved ?? row); current.set(row.pid, row); changed = true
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

function signalMembers(rows, signal) {
  // The caller supplies a fresh identity-matched census; no await separates checks from signals.
  for (const row of rows) {
    mutation++
    try { process.kill(row.pid, signal) } catch (error) { if (error.code !== 'ESRCH') throw error }
  }
}

/** Retire actual handles and observed descendants; uncertainty keeps the caller's custody fence. */
export function stopOwnedChild(child, graceMs = 500, group = false) {
  let state = children.get(child)
  if (!state) {
    // Root-only legacy workers have their own close observer. Group callers must register at spawn.
    if (!group && (child.exitCode !== null || child.signalCode !== null)) return Promise.resolve()
    trackOwnedChild(child); state = children.get(child)
  }
  if (state.stopped) return Promise.resolve()
  if (state.stopping) return state.stopping
  const owned = state
  const stopping = (async () => {
    const errors = []
    const observe = async () => {
      try { return await census() } catch (error) { errors.push(error); return undefined }
    }
    const rootSignal = signal => { try { signalRoot(child, owned, signal) } catch (error) { errors.push(error) } }
    const memberSignal = (rows, signal) => { try { signalMembers(capture(child, owned, rows), signal) } catch (error) { errors.push(error) } }
    const registeredGroup = group && owned.detached && Number.isSafeInteger(child.pid) && child.pid > 1
    if (group && !registeredGroup) errors.push(Error('Detached child ownership was not registered at spawn'))
    if (registeredGroup) { const before = await observe(); if (before) capture(child, owned, before) }
    // Even a failed census must not prevent stopping the actual registered root.
    rootSignal('SIGTERM')
    if (registeredGroup) { const after = await observe(); if (after) memberSignal(after, 'SIGTERM') }
    await waitClosed(owned, Math.max(0, Math.min(2000, graceMs)))
    rootSignal('SIGKILL')
    if (registeredGroup) { const after = await observe(); if (after) memberSignal(after, 'SIGKILL') }
    if (!await waitClosed(owned, 2000)) errors.push(Error('Trusted command did not close'))
    if (registeredGroup) {
      const final = await observe()
      if (final && (capture(child, owned, final).length || [...final.values()].some(row => row.pgid === child.pid))) errors.push(Error('Trusted command descendants did not stop or their ownership is unknown'))
    }
    if (errors.length) throw new AggregateError(errors, 'Trusted command cleanup did not finish')
    owned.stopped = true
  })()
  owned.stopping = stopping
  void stopping.finally(() => { if (owned.stopping === stopping) owned.stopping = undefined }).catch(() => {})
  return stopping
}
