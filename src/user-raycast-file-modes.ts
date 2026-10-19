import { closeSync, constants, fchmodSync, fstatSync, lstatSync, mkdirSync, openSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'

/** Regular-file bytes plus the owner-execute bit retained by Git and private copies. */
export class UserRaycastFiles extends Map<string, Buffer> {
  private readonly executable = new Set<string>()
  constructor() { super() }
  override set(path: string, bytes: Buffer, executable = false): this {
    super.set(path, bytes)
    if (executable) this.executable.add(path); else this.executable.delete(path)
    return this
  }
  override delete(path: string): boolean { this.executable.delete(path); return super.delete(path) }
  override clear(): void { this.executable.clear(); super.clear() }
  isExecutable(path: string): boolean { return this.has(path) && this.executable.has(path) }
}

export function userRaycastFileMode(files: Map<string, Buffer>, path: string): 0o600 | 0o700 {
  return files instanceof UserRaycastFiles && files.isExecutable(path) ? 0o700 : 0o600
}
type DirectoryIdentity = Readonly<{ dev: bigint; ino: bigint }>
function sameDirectory(path: string, identity: DirectoryIdentity): boolean {
  try {
    const current = lstatSync(path, { bigint: true })
    return current.isDirectory() && current.dev === identity.dev && current.ino === identity.ino
  } catch { return false }
}

/** Normalize only a newly created, no-follow opened directory; unreadable creation fails closed. */
export function createUserRaycastDirectory(path: string): DirectoryIdentity {
  mkdirSync(path, { mode: 0o700 })
  let identity: DirectoryIdentity | undefined
  try {
    const selected = lstatSync(path, { bigint: true })
    if (!selected.isDirectory()) throw new Error('Extension copy directory changed after creation')
    identity = { dev: selected.dev, ino: selected.ino }
    const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    try {
      const opened = fstatSync(fd, { bigint: true })
      if (!opened.isDirectory() || opened.dev !== selected.dev || opened.ino !== selected.ino || opened.mode !== selected.mode) throw new Error('Extension copy directory changed while opening')
      fchmodSync(fd, 0o700)
      if (!sameDirectory(path, identity)) throw new Error('Extension copy directory changed while copying')
    } finally { closeSync(fd) }
    return identity
  } catch (error) {
    if (identity && sameDirectory(path, identity)) rmdirSync(path)
    throw error
  }
}

/** Exclusive creation binds private permissions to the same descriptor as the copied bytes. */
export function writeUserRaycastFile(path: string, bytes: Buffer | string, mode: 0o600 | 0o700 = 0o600): void {
  const fd = openSync(path, 'wx', mode)
  try { fchmodSync(fd, mode); writeFileSync(fd, bytes) } finally { closeSync(fd) }
}

/** Create a fresh private tree, cleaning only our own tree on failure; callers own later transactions. */
export function writeUserRaycastFiles(directory: string, files: UserRaycastFiles): void {
  if (!isAbsolute(directory)) throw new Error('Extension copy destination must be absolute')
  for (const path of files.keys()) {
    if (!/^[a-zA-Z0-9_.@\/-]+$/.test(path) || isAbsolute(path) || path.split('/').length > 8 || path.split('/').some(part => !part || part === '.' || part === '..' || part.length > 128)) throw new Error('Invalid extension copy path')
  }
  const identity = createUserRaycastDirectory(directory)
  const directories = new Set([directory])
  try {
    for (const [path, bytes] of files) {
      let parent = directory
      for (const part of path.split('/').slice(0, -1)) {
        parent = join(parent, part)
        if (!directories.has(parent)) { createUserRaycastDirectory(parent); directories.add(parent) }
      }
      writeUserRaycastFile(join(directory, path), bytes, userRaycastFileMode(files, path))
    }
  } catch (error) {
    if (sameDirectory(directory, identity)) rmSync(directory, { recursive: true, force: true })
    throw error
  }
}
