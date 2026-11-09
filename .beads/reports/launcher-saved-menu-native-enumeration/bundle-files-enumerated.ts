import { createHash } from 'node:crypto'
import { lstatSync, opendirSync, type BigIntStats, type Stats } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { hashTrustedRaycastFileSnapshot, readTrustedRaycastFileSnapshot } from './trusted-raycast-artifact-admission.ts'
import { UserRaycastFiles, userRaycastFileMode } from './user-raycast-file-modes.ts'
import { USER_RAYCAST_SOURCE_LIMITS } from './user-raycast-source-limits.ts'

const MAX_FILES = 128
// Every file can have a distinct path at the depth limit.
export const USER_RAYCAST_BUNDLE_LIMITS = Object.freeze({ files: MAX_FILES, entries: MAX_FILES * 9, bytes: 16 * 1024 * 1024 })
export const USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT = 64
const nativeBatchLimit = 8
const selectionLimit = 4096
const chunkLimit = 256 * 1024
const manifestLimit = 128n * 1024n
const iconLimit = 1024n * 1024n

type Stat = Stats | BigIntStats
type DirectoryScanner<T extends Stat> = (path: string, stat: T, remaining: number) => [string, T][] | undefined
type Revision = readonly [bigint, bigint, bigint, bigint, bigint, bigint]
type DirectoryRow = readonly [name: string, ...revision: Revision]
type NativeDirectoryScan = (path: string, revision: Revision, remaining: number) => readonly DirectoryRow[] | undefined

class EnumeratedStat {
  readonly dev: bigint
  readonly ino: bigint
  readonly mode: bigint
  readonly size: bigint
  readonly mtimeNs: bigint
  readonly ctimeNs: bigint

  constructor(row: DirectoryRow) {
    [, this.dev, this.ino, this.mode, this.size, this.mtimeNs, this.ctimeNs] = row
  }

  isFile() { return (this.mode & 0o170000n) === 0o100000n }
  isDirectory() { return (this.mode & 0o170000n) === 0o040000n }
  isSymbolicLink() { return (this.mode & 0o170000n) === 0o120000n }
}

function bindDirectoryScanner(scan: NativeDirectoryScan): DirectoryScanner<BigIntStats> {
  return (path, stat, remaining) => {
    const rows = scan(path, [stat.dev, stat.ino, stat.mode, stat.size, stat.mtimeNs, stat.ctimeNs], remaining)
    if (rows === undefined) return
    if (!Array.isArray(rows) || rows.length > remaining) throw new Error('Invalid native directory entries')
    return rows.map((row): [string, BigIntStats] => [row[0], new EnumeratedStat(row) as unknown as BigIntStats])
  }
}

function walkBundleFiles<T extends Stat>(
  directory: string,
  maximumEntries: number,
  statPath: (path: string) => T,
  visitFile: (name: string, path: string, stat: T) => void,
  visitDirectory?: (path: string, stat: T) => void,
  scan?: DirectoryScanner<T>,
): void {
  if (!isAbsolute(directory)) throw new Error('Extension folder must be a real directory')
  const root = statPath(directory)
  if (!root.isDirectory()) throw new Error('Extension folder must be a real directory')
  let entries = 0
  const walk = (path: string, relative: string, stat: T, depth: number): void => {
    if (depth > 8) throw new Error('Extension folder exceeds its depth bound')
    visitDirectory?.(path, stat)
    const snapshot = scan?.(path, stat, maximumEntries - entries)
    const children: [string, T?][] = snapshot ?? []
    if (snapshot) entries += snapshot.length
    else {
      const folder = opendirSync(path)
      try {
        for (let entry = folder.readSync(); entry !== null; entry = folder.readSync()) {
          if (++entries > maximumEntries) throw new Error('Extension folder exceeds its directory-entry bound')
          children.push([entry.name])
        }
      } finally { folder.closeSync() }
    }
    children.sort(([left], [right]) => left === right ? 0 : left < right ? -1 : 1)
    let previous: string | undefined
    for (const [name, observed] of children) {
      if (name === previous || name === '.' || name === '..' || name.includes('/') || name.includes('\\') || name.length > 128) throw new Error('Invalid extension file name')
      previous = name
      const child = relative ? relative + '/' + name : name, childPath = join(path, name), childStat = observed ?? statPath(childPath)
      if (childStat.isSymbolicLink()) throw new Error('Extension folder contains a link')
      if (childStat.isDirectory()) walk(childPath, child, childStat, depth + 1)
      else visitFile(child, childPath, childStat)
    }
  }
  walk(directory, '', root, 0)
}

export function readFiles(directory: string, kind: 'built' | 'source' = 'built'): UserRaycastFiles {
  if (kind !== 'built' && kind !== 'source') throw new Error('Invalid extension file limits')
  const limits = kind === 'source' ? USER_RAYCAST_SOURCE_LIMITS : USER_RAYCAST_BUNDLE_LIMITS
  const files = new UserRaycastFiles()
  let total = 0
  walkBundleFiles(directory, limits.entries, path => lstatSync(path), (name, path, stat) => {
    const maxBytes = Math.min(limits.bytes - total, name === 'selection.json' ? selectionLimit : limits.bytes)
    if (!stat.isFile() || files.size >= limits.files || stat.size > maxBytes) throw new Error('Extension folder exceeds its regular-file bound')
    const { bytes, mode } = readTrustedRaycastFileSnapshot(path, maxBytes)
    if (mode & 0o7000) throw new Error('Extension folder contains a privileged file mode')
    total += bytes.length
    files.set(name, bytes, (mode & 0o100) !== 0)
  })
  return files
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
  const executable = [...files.keys()].some(path => userRaycastFileMode(files, path) === 0o700)
  const hash = startBundleDigest(executable)
  for (const [path, bytes] of [...files].sort(([left], [right]) => comparePaths(left, right))) {
    hash.update(frameBundleFile(path, bytes.length, executable, userRaycastFileMode(files, path) === 0o700))
    hash.update(bytes)
  }
  return hash.digest('hex')
}

type CandidateMetadata = 'package.json' | 'icon.png'
export type UserRaycastCandidateFiles = Readonly<{ has(path: string): boolean; get(path: CandidateMetadata): Buffer | undefined }>
export type UserRaycastSavedMenuBundle = Readonly<{ files: UserRaycastCandidateFiles; selection?: Buffer; digest: string }>
type RetainedFile = 0 | 1 | 2
type NativeFilePlan = readonly [path: string, frame: string, dev: bigint, ino: bigint, mode: bigint, size: bigint, mtimeNs: bigint, ctimeNs: bigint, retain: RetainedFile]
type NativeJob = readonly [executable: boolean, files: readonly NativeFilePlan[]]
type NativeResult = readonly [digest: string, manifest: Buffer, icon: Buffer]
type NativeBatchResult = readonly (NativeResult | undefined)[] & Readonly<{ verifyRevisions?: () => readonly boolean[] }>
type FinishNativeBatch = () => NativeBatchResult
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

function planSavedMenuBundle(directory: string, scan?: DirectoryScanner<BigIntStats>) {
  const limits = USER_RAYCAST_BUNDLE_LIMITS, plan = new Map<string, FilePlan>(), directories: FilePlan[] = []
  let total = 0, largestBody = 0
  walkBundleFiles(directory, limits.entries, path => lstatSync(path, { bigint: true }), (name, path, stat) => {
    const maxBytes = Math.min(limits.bytes - total, name === 'selection.json' ? selectionLimit : limits.bytes)
    if (!stat.isFile() || plan.size >= limits.files || stat.size > BigInt(maxBytes)) throw new Error('Extension folder exceeds its regular-file bound')
    if (stat.mode & 0o7000n) throw new Error('Extension folder contains a privileged file mode')
    const size = Number(stat.size)
    total += size
    plan.set(name, { path, stat })
    if (name !== 'selection.json' && !retainedFile(name, stat)) largestBody = Math.max(largestBody, size)
  }, (path, stat) => directories.push({ path, stat }), scan)

  // The stored selection is read and checked, but is outside the approved bundle digest.
  const selectionFile = plan.get('selection.json')
  plan.delete('selection.json')
  const executable = [...plan.values()].some(({ stat }) => ownsExecute(stat))
  const frames = [...plan].sort(([left], [right]) => comparePaths(left, right)).map(([name, { path, stat }]) => ({
    path, stat, frame: frameBundleFile(name, Number(stat.size), executable, ownsExecute(stat)), retain: retainedFile(name, stat),
  }))
  return { plan, directories, selectionFile, largestBody, executable, frames }
}
type BundlePlan = ReturnType<typeof planSavedMenuBundle>
type BundleBytes = Readonly<{ get: UserRaycastCandidateFiles['get']; digest: string }>

function currentEntry({ path, stat }: FilePlan): boolean {
  const current = lstatSync(path, { bigint: true })
  return current.dev === stat.dev && current.ino === stat.ino && current.mode === stat.mode && current.size === stat.size
    && current.mtimeNs === stat.mtimeNs && current.ctimeNs === stat.ctimeNs
}
function completeBundle({ plan, directories, selectionFile }: BundlePlan, { get, digest }: BundleBytes): UserRaycastSavedMenuBundle {
  const selection = selectionFile && readTrustedRaycastFileSnapshot(selectionFile.path, selectionLimit, selectionFile.stat).bytes
  // File checks bind the bytes to their descriptors. Recheck the directory namespace
  // too, so a new leaf added after enumeration cannot be omitted from approval.
  if (!directories.every(currentEntry)) throw new Error('Extension directory changed while reading')
  const files = Object.freeze({ has: (path: string) => plan.has(path), get })
  return { files, ...(selection ? { selection } : {}), digest }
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

function nativeJob({ plan, executable, frames }: BundlePlan): NativeJob | undefined {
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
function planBundleGroup(directories: readonly (string | undefined)[], scan?: DirectoryScanner<BigIntStats>) {
  const jobs: NativeJob[] = []
  const entries = directories.map(directory => {
    if (directory === undefined) return
    try {
      const plan = planSavedMenuBundle(directory, scan), job = nativeJob(plan)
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
export function readSavedMenuBundles(directories: readonly (string | undefined)[], readBatch: UserRaycastSavedMenuBatchReader, readDirectory?: NativeDirectoryScan): readonly (UserRaycastSavedMenuBundle | undefined)[] {
  if (directories.length > USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT) throw new Error('Too many saved menu bundle reads')
  const scan = readDirectory === undefined ? undefined : bindDirectoryScanner(readDirectory)
  const read: (ReadBundle | undefined)[] = []
  let pending: { group: BundleGroup; finish: FinishNativeBatch } | undefined
  const joinPending = () => {
    const ready = pending
    pending = undefined
    if (ready) read.push(...finishBundleGroup(ready.group, ready.finish))
  }
  try {
    for (let offset = 0; offset < directories.length; offset += nativeBatchLimit) {
      // Plan one batch while the prior group reads. Join it before starting another.
      const group = planBundleGroup(directories.slice(offset, offset + nativeBatchLimit), scan)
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
  return read.map(entry => {
    if (!entry) return
    try {
      // An in-place edit during any later group's read leaves its directory unchanged.
      const filesCurrent = entry.verifyFiles ? entry.verifyFiles() : entry.plan.frames.every(currentEntry)
      if (!filesCurrent) return
      return completeBundle(entry.plan, entry.bytes)
    } catch { return }
  })
}
