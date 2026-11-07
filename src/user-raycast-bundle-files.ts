import { createHash } from 'node:crypto'
import { lstatSync, opendirSync, type BigIntStats, type Stats } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { hashTrustedRaycastFileSnapshot, readTrustedRaycastFileSnapshot } from './trusted-raycast-artifact-admission.ts'
import { UserRaycastFiles, userRaycastFileMode } from './user-raycast-file-modes.ts'
import { USER_RAYCAST_SOURCE_LIMITS } from './user-raycast-source-limits.ts'

const MAX_FILES = 128
// Every file can have a distinct path at the depth limit.
export const USER_RAYCAST_BUNDLE_LIMITS = Object.freeze({ files: MAX_FILES, entries: MAX_FILES * 9, bytes: 16 * 1024 * 1024 })
const selectionLimit = 4096
const chunkLimit = 256 * 1024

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
type FilePlan = Readonly<{ path: string; stat: BigIntStats }>
const ownsExecute = (stat: BigIntStats): boolean => (stat.mode & 0o100n) !== 0n

/** Fresh cold-menu data retains metadata and names, while hashing every bundle byte. */
export function readSavedMenuBundle(directory: string): Readonly<{ files: UserRaycastCandidateFiles; selection?: Buffer; digest: string }> {
  const limits = USER_RAYCAST_BUNDLE_LIMITS, plan = new Map<string, FilePlan>(), directories: FilePlan[] = []
  let total = 0, largestBody = 0
  walkBundleFiles(directory, limits.entries, path => lstatSync(path, { bigint: true }), (name, path, stat) => {
    const maxBytes = Math.min(limits.bytes - total, name === 'selection.json' ? selectionLimit : limits.bytes)
    if (!stat.isFile() || plan.size >= limits.files || stat.size > BigInt(maxBytes)) throw new Error('Extension folder exceeds its regular-file bound')
    if (stat.mode & 0o7000n) throw new Error('Extension folder contains a privileged file mode')
    const size = Number(stat.size)
    total += size
    plan.set(name, { path, stat })
    if (name !== 'selection.json' && name !== 'package.json' && name !== 'icon.png') largestBody = Math.max(largestBody, size)
  }, (path, stat) => directories.push({ path, stat }))

  // The stored selection is read and checked, but is outside the approved bundle digest.
  const selectionFile = plan.get('selection.json')
  plan.delete('selection.json')
  const executable = [...plan.values()].some(({ stat }) => ownsExecute(stat)), hash = startBundleDigest(executable)
  const scratch = Buffer.alloc(Math.min(chunkLimit, largestBody))
  const metadata = new Map<CandidateMetadata, Buffer>()
  for (const [name, { path, stat }] of [...plan].sort(([left], [right]) => comparePaths(left, right))) {
    const size = Number(stat.size), frame = frameBundleFile(name, size, executable, ownsExecute(stat))
    if (name === 'package.json' || name === 'icon.png') {
      const { bytes } = readTrustedRaycastFileSnapshot(path, size, stat)
      hash.update(frame).update(bytes)
      metadata.set(name, bytes)
    } else hashTrustedRaycastFileSnapshot(path, stat, scratch, hash, frame)
  }
  const selection = selectionFile && readTrustedRaycastFileSnapshot(selectionFile.path, selectionLimit, selectionFile.stat).bytes
  // File checks bind the bytes to their descriptors. Recheck the directory namespace
  // too, so a new leaf added after enumeration cannot be omitted from approval.
  for (const { path, stat } of directories) {
    const current = lstatSync(path, { bigint: true })
    if (!current.isDirectory() || current.dev !== stat.dev || current.ino !== stat.ino || current.mode !== stat.mode
      || current.mtimeNs !== stat.mtimeNs || current.ctimeNs !== stat.ctimeNs) throw new Error('Extension directory changed while reading')
  }
  const files = Object.freeze({ has: (path: string) => plan.has(path), get: (path: CandidateMetadata) => metadata.get(path) })
  return { files, ...(selection ? { selection } : {}), digest: hash.digest('hex') }
}
