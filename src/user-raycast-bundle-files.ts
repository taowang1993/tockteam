import { createHash } from 'node:crypto'
import { lstatSync, opendirSync, type BigIntStats, type Stats } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { hashTrustedRaycastFileSnapshot, readTrustedRaycastFileSnapshot } from './trusted-raycast-artifact-admission.ts'
import { UserRaycastFiles, userRaycastFileMode } from './user-raycast-file-modes.ts'
import { checkLinearDigest, linearPackageBudget } from './user-raycast-linear-package.ts'
import { USER_RAYCAST_SOURCE_LIMITS } from './user-raycast-source-limits.ts'

const MAX_FILES = 128
// Every file can have a distinct path at the depth limit.
export const USER_RAYCAST_BUNDLE_LIMITS = Object.freeze({ files: MAX_FILES, entries: MAX_FILES * 9, bytes: 16 * 1024 * 1024 })
export const USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT = 64
export const USER_RAYCAST_SAVED_MENU_BATCH_LIMIT = 8
const selectionLimit = 4096
const chunkLimit = 256 * 1024
const manifestLimit = 128n * 1024n
const iconLimit = 1024n * 1024n

type Stat = Stats | BigIntStats

function walkBundleFiles<T extends Stat>(
  directory: string,
  maximumEntries: number,
  statPath: (path: string) => T,
  visitFile: (name: string, path: string, stat: T) => void,
  visitDirectory?: (path: string, stat: T) => void,
): void {
  if (!isAbsolute(directory)) throw new Error('Extension folder must be a real directory')
  const root = statPath(directory)
  if (!root.isDirectory()) throw new Error('Extension folder must be a real directory')
  let entries = 0
  const walk = (path: string, relative: string, stat: T, depth: number): void => {
    if (depth > 8) throw new Error('Extension folder exceeds its depth bound')
    visitDirectory?.(path, stat)
    const names: string[] = [], folder = opendirSync(path)
    try {
      for (let entry = folder.readSync(); entry !== null; entry = folder.readSync()) {
        if (++entries > maximumEntries) throw new Error('Extension folder exceeds its directory-entry bound')
        names.push(entry.name)
      }
    } finally { folder.closeSync() }
    for (const name of names.sort()) {
      if (name === '.' || name === '..' || name.includes('/') || name.includes('\\') || name.length > 128) throw new Error('Invalid extension file name')
      const child = relative ? `${relative}/${name}` : name, childPath = join(path, name), childStat = statPath(childPath)
      if (childStat.isSymbolicLink()) throw new Error('Extension folder contains a link')
      if (childStat.isDirectory()) walk(childPath, child, childStat, depth + 1)
      else visitFile(child, childPath, childStat)
    }
  }
  walk(directory, '', root, 0)
}

// Share bounds across staging, immutable launch copies and every saved menu reader.
// Defer the manifest probe until we would otherwise refuse a built directory.
function bundleBudget(directory: string, kind: 'built' | 'source') {
  const limits = kind === 'source' ? USER_RAYCAST_SOURCE_LIMITS : USER_RAYCAST_BUNDLE_LIMITS
  let linear: ReturnType<typeof linearPackageBudget>
  return {
    entries: limits.entries,
    get linear() { return linear },
    remaining(name: string, stat: Stat, count: number, total: number) {
      const maximum = name === 'selection.json' ? selectionLimit : limits.bytes
      if (!stat.isFile() || stat.size > maximum) throw new Error('Extension folder exceeds its regular-file bound')
      if (!linear && (count >= limits.files || stat.size > limits.bytes - total)) {
        if (kind === 'built') linear = linearPackageBudget(directory)
        if (!linear) throw new Error('Extension folder exceeds its regular-file bound')
      }
      const remaining = (linear ? linear.bytes + selectionLimit : limits.bytes) - total
      if (count >= (linear ? linear.files + 1 : limits.files) || stat.size > remaining) throw new Error('Extension folder exceeds its regular-file bound')
      return Math.min(maximum, remaining)
    },
  }
}

export function readFiles(directory: string, kind: 'built' | 'source' = 'built'): UserRaycastFiles {
  return readBundle(directory, kind).files
}

export function readBundle(directory: string, kind: 'built' | 'source' = 'built'): { files: UserRaycastFiles; verifiedDigest?: string } {
  if (kind !== 'built' && kind !== 'source') throw new Error('Invalid extension file limits')
  const limits = bundleBudget(directory, kind)
  const files = new UserRaycastFiles()
  let total = 0
  walkBundleFiles(directory, limits.entries, path => lstatSync(path), (name, path, stat) => {
    const maxBytes = limits.remaining(name, stat, files.size, total)
    const { bytes, mode } = readTrustedRaycastFileSnapshot(path, maxBytes)
    if (mode & 0o7000) throw new Error('Extension folder contains a privileged file mode')
    total += bytes.length
    files.set(name, bytes, (mode & 0o100) !== 0)
  })
  if (!limits.linear) return { files }
  const verifiedDigest = bundleDigest(files, true)
  checkLinearDigest(verifiedDigest, limits.linear.digest)
  return { files, verifiedDigest }
}

const comparePaths = (left: string, right: string): number => left.localeCompare(right, 'en')
function startBundleDigest(executable: boolean) {
  const hash = createHash('sha256')
  // Keep existing non-executable approvals byte-identical.
  if (executable) hash.update('tockteam-executable-files-v1\0')
  return hash
}
function frameBundleFile(path: string, size: number, executable: boolean, ownerExecute: boolean): string {
  return `${executable ? ownerExecute ? 'x' : '-' : ''}${Buffer.byteLength(path)}:${path}:${size}:`
}

export function digestFiles(files: Map<string, Buffer>): string {
  return bundleDigest(files, false)
}

function bundleDigest(files: Map<string, Buffer>, excludeSelection: boolean): string {
  const entries = excludeSelection ? [...files].filter(([path]) => path !== 'selection.json') : [...files]
  const executable = entries.some(([path]) => userRaycastFileMode(files, path) === 0o700)
  const hash = startBundleDigest(executable)
  for (const [path, bytes] of entries.sort(([left], [right]) => comparePaths(left, right))) {
    hash.update(frameBundleFile(path, bytes.length, executable, userRaycastFileMode(files, path) === 0o700))
    hash.update(bytes)
  }
  return hash.digest('hex')
}

type CandidateMetadata = 'package.json' | 'icon.png'
export type UserRaycastCandidateFiles = Readonly<{ has(path: string): boolean; get(path: CandidateMetadata): Buffer | undefined }>
export type UserRaycastSavedMenuBundle = Readonly<{
  files: UserRaycastCandidateFiles; selection?: Buffer; digest: string
  revisionsCurrent: () => boolean
}>
type RetainedFile = 0 | 1 | 2
type NativeFilePlan = readonly [path: string, frame: string, dev: bigint, ino: bigint, mode: bigint, size: bigint, mtimeNs: bigint, ctimeNs: bigint, retain: RetainedFile]
type NativeJob = readonly [executable: boolean, files: readonly NativeFilePlan[]]
type NativeResult = readonly [digest: string, manifest: Buffer, icon: Buffer]
type NativeBatchResult = readonly (NativeResult | undefined)[] & Readonly<{ verifyRevisions?: () => readonly boolean[] }>
type FinishNativeBatch = (() => NativeBatchResult) & Readonly<{ ready?: () => boolean }>
type NativeBatch = NativeBatchResult | FinishNativeBatch | undefined
/** An absent bridge returns undefined. An individual undefined slot is a failed read. */
export type UserRaycastSavedMenuBatchReader = (jobs: readonly NativeJob[]) => NativeBatch
type FilePlan = Readonly<{ path: string; stat: BigIntStats }>
const ownsExecute = (stat: BigIntStats): boolean => (stat.mode & 0o100n) !== 0n

function retainedFile(name: string, stat: BigIntStats): RetainedFile {
  if (name === 'package.json' && stat.size <= manifestLimit) return 1
  if (name === 'icon.png' && stat.size <= iconLimit) return 2
  return 0
}

function planSavedMenuBundle(directory: string) {
  const limits = bundleBudget(directory, 'built'), plan = new Map<string, FilePlan>(), directories: FilePlan[] = []
  let total = 0, largestBody = 0
  walkBundleFiles(directory, limits.entries, path => lstatSync(path, { bigint: true }), (name, path, stat) => {
    limits.remaining(name, stat, plan.size, total)
    if (stat.mode & 0o7000n) throw new Error('Extension folder contains a privileged file mode')
    const size = Number(stat.size)
    total += size
    plan.set(name, { path, stat })
    if (name !== 'selection.json' && !retainedFile(name, stat)) largestBody = Math.max(largestBody, size)
  }, (path, stat) => directories.push({ path, stat }))

  // The stored selection is read and checked, but is outside the approved bundle digest.
  const selectionFile = plan.get('selection.json')
  plan.delete('selection.json')
  const executable = [...plan.values()].some(({ stat }) => ownsExecute(stat))
  const frames = [...plan].sort(([left], [right]) => comparePaths(left, right)).map(([name, { path, stat }]) => ({
    path, stat, frame: frameBundleFile(name, Number(stat.size), executable, ownsExecute(stat)), retain: retainedFile(name, stat),
  }))
  return { plan, directories, selectionFile, largestBody, executable, frames, linear: limits.linear }
}
type BundlePlan = ReturnType<typeof planSavedMenuBundle>
type BundleBytes = Readonly<{ get: UserRaycastCandidateFiles['get']; digest: string }>

function currentEntry({ path, stat }: FilePlan): boolean {
  const current = lstatSync(path, { bigint: true })
  return current.dev === stat.dev && current.ino === stat.ino && current.mode === stat.mode && current.size === stat.size
    && current.mtimeNs === stat.mtimeNs && current.ctimeNs === stat.ctimeNs
}
function completeBundle({ plan, directories, selectionFile, linear }: BundlePlan, { get, digest }: BundleBytes): UserRaycastSavedMenuBundle {
  if (linear) checkLinearDigest(digest, linear.digest)
  const selection = selectionFile && readTrustedRaycastFileSnapshot(selectionFile.path, selectionLimit, selectionFile.stat).bytes
  // File checks bind the bytes to their descriptors. Recheck the directory namespace
  // too, so a new leaf added after enumeration cannot be omitted from approval.
  if (!directories.every(currentEntry)) throw new Error('Extension directory changed while reading')
  const files = Object.freeze({ has: (path: string) => plan.has(path), get })
  // A later draw must check the original file identities again, including same-size edits.
  // The native verifier is single-use. Reuse the bounded plan, never its cached verdict.
  const revisionsCurrent = () => {
    try {
      for (const file of plan.values()) if (!currentEntry(file)) return false
      return (!selectionFile || currentEntry(selectionFile)) && directories.every(currentEntry)
    } catch { return false }
  }
  return { files, ...(selection ? { selection } : {}), digest, revisionsCurrent }
}

function readPlannedBytes(plan: BundlePlan): BundleBytes {
  const hash = startBundleDigest(plan.executable)
  const scratch = Buffer.alloc(Math.min(chunkLimit, plan.largestBody))
  const metadata = new Map<CandidateMetadata, Buffer>()
  for (const { path, stat, frame, retain } of plan.frames) {
    if (retain) {
      const { bytes } = readTrustedRaycastFileSnapshot(path, Number(stat.size), stat)
      hash.update(frame).update(bytes)
      metadata.set(retain === 1 ? 'package.json' : 'icon.png', bytes)
    } else hashTrustedRaycastFileSnapshot(path, stat, scratch, hash, frame)
  }
  return { get: path => metadata.get(path), digest: hash.digest('hex') }
}

/** Fresh cold-menu data retains metadata and names, while hashing every bundle byte. */
export function readSavedMenuBundle(directory: string): UserRaycastSavedMenuBundle {
  const plan = planSavedMenuBundle(directory)
  return completeBundle(plan, readPlannedBytes(plan))
}

function nativeJob({ plan, executable, frames, linear }: BundlePlan): NativeJob | undefined {
  if (linear) return // The native reader retains the ordinary 128-file, 16 MiB caps.
  const manifest = plan.get('package.json'), icon = plan.get('icon.png')
  // A non-menu selection can legitimately lack an icon. Keep the general reader
  // for any bundle outside the native metadata limits.
  if (!manifest || manifest.stat.size > manifestLimit || !icon || icon.stat.size > iconLimit) return
  return [executable, frames.map(({ path, stat, frame, retain }) => [
    path, frame, stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeNs, stat.ctimeNs, retain,
  ])]
}

function nativeBytes(plan: BundlePlan, result: NativeResult | undefined): BundleBytes | undefined {
  if (!result || !Array.isArray(result) || result.length !== 3) return
  const [digest, manifest, icon] = result
  if (typeof digest !== 'string' || !/^[a-f0-9]{64}$/.test(digest) || !Buffer.isBuffer(manifest) || !Buffer.isBuffer(icon)
    || BigInt(manifest.length) !== plan.plan.get('package.json')!.stat.size || BigInt(icon.length) !== plan.plan.get('icon.png')!.stat.size) return
  return { get: path => path === 'package.json' ? manifest : icon, digest }
}

function bindRevisionCheck(verify: () => readonly boolean[], count: number): (index: number) => boolean {
  let revisions: readonly boolean[] | undefined
  return index => {
    if (revisions === undefined) {
      // A throw or malformed result refuses the group without retrying.
      revisions = []
      const result = verify()
      if (Array.isArray(result) && result.length === count) {
        const slots = Array.from({ length: count }, (_, index) => Object.getOwnPropertyDescriptor(result, index)?.value)
        if (slots.every(slot => typeof slot === 'boolean')) revisions = slots
      }
    }
    return revisions[index] === true
  }
}

type ReadBundle = Readonly<{ plan: BundlePlan; bytes: BundleBytes; verifyFiles?: () => boolean }>
type FinishBundleReads = () => readonly (UserRaycastSavedMenuBundle | undefined)[]

function completeBundleReads(read: readonly (ReadBundle | undefined)[]): ReturnType<FinishBundleReads> {
  return read.map(entry => {
    if (!entry) return
    try {
      // All bytes are private until the final, full-roster revision and namespace checks.
      const filesCurrent = entry.verifyFiles ? entry.verifyFiles() : entry.plan.frames.every(currentEntry)
      if (!filesCurrent) return
      return completeBundle(entry.plan, entry.bytes)
    } catch { return }
  })
}

function planBundleGroup(directories: readonly (string | undefined)[]) {
  const jobs: NativeJob[] = []
  const entries = directories.map(directory => {
    if (directory === undefined) return
    try {
      const plan = planSavedMenuBundle(directory), job = nativeJob(plan)
      const index = job ? jobs.push(job) - 1 : undefined
      return { plan, index }
    } catch { return }
  })
  return { jobs, entries }
}
type BundleGroup = ReturnType<typeof planBundleGroup>
function finishBundleGroup({ jobs, entries }: BundleGroup, batch: NativeBatch): (ReadBundle | undefined)[] {
  let results: NativeBatchResult | undefined
  let verifyRevision: ReturnType<typeof bindRevisionCheck> | undefined
  if (batch !== undefined) {
    try {
      const completed = typeof batch === 'function' ? batch() : batch
      if (!Array.isArray(completed) || completed.length !== jobs.length) throw new Error('Invalid saved menu batch result')
      const revision = Object.getOwnPropertyDescriptor(completed, 'verifyRevisions')
      if (revision) {
        if (typeof revision.value !== 'function') throw new Error('Invalid saved menu revision check')
        verifyRevision = bindRevisionCheck(revision.value, jobs.length)
      }
      results = completed
    } catch {
      results = jobs.map(() => undefined)
    }
  }
  return entries.map(entry => {
    if (!entry) return
    try {
      const { plan, index } = entry
      if (!results || index === undefined) return { plan, bytes: readPlannedBytes(plan) }
      const bytes = nativeBytes(plan, results[index])
      const check = verifyRevision
      return bytes && { plan, bytes, ...(check ? { verifyFiles: () => check(index) } : {}) }
    } catch { return }
  })
}

/** A native refusal stays refused. Finish all reads before checking the full roster's revisions. */
export function readSavedMenuBundles(directories: readonly (string | undefined)[], readBatch: UserRaycastSavedMenuBatchReader): readonly (UserRaycastSavedMenuBundle | undefined)[] {
  if (directories.length > USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT) throw new Error('Too many saved menu bundle reads')
  const read: (ReadBundle | undefined)[] = []
  let pending: { group: BundleGroup; finish: FinishNativeBatch } | undefined
  const joinPending = () => {
    const ready = pending
    pending = undefined
    if (ready) read.push(...finishBundleGroup(ready.group, ready.finish))
  }
  try {
    for (let offset = 0; offset < directories.length; offset += USER_RAYCAST_SAVED_MENU_BATCH_LIMIT) {
      // Plan one batch while the prior group reads. Join it before starting another.
      const group = planBundleGroup(directories.slice(offset, offset + USER_RAYCAST_SAVED_MENU_BATCH_LIMIT))
      joinPending()
      let batch: NativeBatch
      try { if (group.jobs.length > 1) batch = readBatch(group.jobs) }
      catch { batch = group.jobs.map(() => undefined) }
      if (typeof batch === 'function') pending = { group, finish: batch }
      else read.push(...finishBundleGroup(group, batch))
    }
    joinPending()
  } finally {
    // Join an outstanding group even if planning throws.
    if (pending) try { pending.finish() } catch { /* Preserve the planning error. */ }
  }
  return completeBundleReads(read)
}

/** Fresh byte reads may yield; the returned one-use revision check must run with publication. */
export function prepareSavedMenuBundles(
  directories: readonly (string | undefined)[], readBatch: UserRaycastSavedMenuBatchReader, isCurrent: () => boolean,
): FinishBundleReads | Promise<FinishBundleReads> {
  if (directories.length > USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT) throw new Error('Too many saved menu bundle reads')
  const read: (ReadBundle | undefined)[] = []
  let pending: { group: BundleGroup; finish: FinishNativeBatch } | undefined
  let offset = 0, consumed = false, cancelled = false
  const current = (): boolean => { if (!isCurrent()) cancelled = true; return !cancelled }
  const finish = (): ReturnType<FinishBundleReads> => {
    if (consumed) throw new Error('Saved menu reads already finished')
    consumed = true
    return cancelled ? directories.map(() => undefined) : completeBundleReads(read)
  }
  const joinPending = (): void | Promise<void> => {
    const waiting = pending
    pending = undefined
    if (!waiting) return
    const collect = (): void => { read.push(...finishBundleGroup(waiting.group, waiting.finish)) }
    const refused = (): void => {
      // Even a malformed readiness signal must relinquish its native worker before refusal.
      try { waiting.finish() } catch { /* Keep the entire group refused. */ }
      read.push(...waiting.group.entries.map(() => undefined))
    }
    let ready: PropertyDescriptor | undefined
    try { ready = Object.getOwnPropertyDescriptor(waiting.finish, 'ready') }
    catch { refused(); return }
    if (!ready) { collect(); return }
    if (typeof ready.value !== 'function') { refused(); return }
    const readiness = ready.value
    const available = (): boolean => {
      const value = readiness()
      if (typeof value !== 'boolean') throw new Error('Invalid saved menu readiness')
      return value
    }
    try { if (available()) { collect(); return } }
    catch { refused(); return }
    return new Promise<void>(resolve => {
      const poll = (): void => {
        try {
          if (!available()) { setTimeout(poll, 4); return }
          collect()
        } catch { refused() }
        resolve()
      }
      setTimeout(poll, 4)
    })
  }
  const start = (group: BundleGroup): void => {
    if (!current()) return
    let batch: NativeBatch
    try { if (group.jobs.length > 1) batch = readBatch(group.jobs) }
    catch { batch = group.jobs.map(() => undefined) }
    if (typeof batch === 'function') pending = { group, finish: batch }
    else read.push(...finishBundleGroup(group, batch))
  }
  const advance = (): FinishBundleReads | Promise<FinishBundleReads> => {
    try {
      while (offset < directories.length && current()) {
        // Keep the existing one-group read/planning overlap and its eight-job bound.
        const group = planBundleGroup(directories.slice(offset, offset + USER_RAYCAST_SAVED_MENU_BATCH_LIMIT))
        offset += USER_RAYCAST_SAVED_MENU_BATCH_LIMIT
        const joined = joinPending()
        if (joined) return joined.then(() => { start(group); return advance() })
        start(group)
      }
      const joined = joinPending()
      return joined ? joined.then(() => finish) : finish
    } catch (error) {
      const joined = joinPending()
      if (joined) return joined.then(() => { throw error })
      throw error
    }
  }
  return advance()
}
