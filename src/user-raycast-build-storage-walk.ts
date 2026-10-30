import { closeSync, constants, fstatSync, lstatSync, openSync, opendirSync, type BigIntStats } from 'node:fs'
import { setImmediate as yieldToLoop } from 'node:timers/promises'
import { createUserRaycastBuildWorkspaceStore, type UserRaycastBuildDirectoryIdentity } from './user-raycast-build-workspaces.ts'
import { snapshotUserRaycastBuildStorageRequest, type UserRaycastBuildStorageRequest, type UserRaycastBuildStorageResponse } from './user-raycast-build-storage-protocol.ts'

const identity = (stat: BigIntStats): UserRaycastBuildDirectoryIdentity => ({ dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) })
const same = (left: UserRaycastBuildDirectoryIdentity, right: UserRaycastBuildDirectoryIdentity) => left.dev === right.dev && left.ino === right.ino && left.birth === right.birth && left.uid === right.uid && left.mode === right.mode
class Limited extends Error {}
const changed = () => Error('Build storage directory changed')
export type UserRaycastBuildStorageWalkCheckpoint = Readonly<{ phase: 'root-opened' | 'child-opened' | 'entered' | 'returning' | 'yield'; id: string; name?: string }>

/** Worker-only: changes this disposable process's cwd. Never call from Main or run concurrently. No file content is read. */
export async function measureUserRaycastBuildStorage(value: UserRaycastBuildStorageRequest, options: Readonly<{
  signal: AbortSignal; checkpoint?: (event: UserRaycastBuildStorageWalkCheckpoint) => void | Promise<void>
}>): Promise<UserRaycastBuildStorageResponse> {
  const request = snapshotUserRaycastBuildStorageRequest(value), originalCwd = process.cwd(), uid = process.getuid?.()
  if (uid === undefined) throw changed()
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: request.registryRoot, temporaryRoot: request.temporaryRoot, ownerPid: process.pid })
  const deadline = performance.now() + request.limits.milliseconds, results: UserRaycastBuildStorageResponse['results'][number][] = []
  let visited = 0, totalBytes = 0
  const check = () => {
    options.signal.throwIfAborted()
    if (performance.now() >= deadline || visited > request.limits.entries || totalBytes > request.limits.bytes) throw new Limited()
  }
  const checkpoint = async (event: UserRaycastBuildStorageWalkCheckpoint) => { await options.checkpoint?.(event); check() }
  const cursor = (fd: number, expected?: UserRaycastBuildDirectoryIdentity) => {
    check()
    const opened = fstatSync(fd, { bigint: true }), current = lstatSync('.', { bigint: true }), proof = identity(opened)
    if (!opened.isDirectory() || !current.isDirectory() || opened.uid !== BigInt(uid) || !same(proof, identity(current)) || expected && !same(expected, proof)) throw changed()
  }
  for (const pin of request.targets) {
    options.signal.throwIfAborted()
    let rootFd: number | undefined
    try {
      check()
      const inspected = store.inspect(pin.id)
      if (JSON.stringify(inspected.pin) !== JSON.stringify(pin)) throw changed()
      rootFd = openSync(inspected.info.workspace, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
      await checkpoint({ phase: 'root-opened', id: pin.id })
      process.chdir(inspected.info.workspace); cursor(rootFd, pin.root); inspected.assertCurrent()
      let bytes = 0, files = 0, directories = 0
      const walk = async (fd: number, depth: number): Promise<void> => {
        cursor(fd)
        if (depth > request.limits.depth) throw new Limited()
        visited++; directories++; check()
        const dir = opendirSync('.')
        try {
          for (let entry = dir.readSync(); entry; entry = dir.readSync()) {
            cursor(fd)
            const name = entry.name
            if (!name || name === '.' || name === '..' || name.includes('/') || name.includes('\\') || name.includes('\0')) throw changed()
            const stat = lstatSync(name, { bigint: true })
            if (stat.isDirectory()) {
              const childFd = openSync(name, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
              try {
                if (!same(identity(stat), identity(fstatSync(childFd, { bigint: true })))) throw changed()
                await checkpoint({ phase: 'child-opened', id: pin.id, name })
                process.chdir(name); cursor(childFd, identity(stat))
                await checkpoint({ phase: 'entered', id: pin.id, name })
                await walk(childFd, depth + 1)
                await checkpoint({ phase: 'returning', id: pin.id, name })
                process.chdir('..'); cursor(fd)
              } finally { closeSync(childFd) }
            } else {
              // Logical sizes include symlink metadata, never its target; hard links can be counted more than once.
              if (!stat.isFile() && !stat.isSymbolicLink() || stat.uid !== BigInt(uid) || stat.size < 0n) throw changed()
              if (stat.size > BigInt(request.limits.bytes)) throw new Limited()
              visited++; files++; bytes += Number(stat.size); totalBytes += Number(stat.size); check()
            }
            if (visited % 32 === 0) {
              await yieldToLoop(); await checkpoint({ phase: 'yield', id: pin.id }); cursor(fd); inspected.assertCurrent()
            }
          }
        } finally { dir.closeSync() }
        cursor(fd)
      }
      await walk(rootFd, 1)
      cursor(rootFd, pin.root); inspected.assertCurrent(); check()
      results.push(Object.freeze({ id: pin.id, state: 'measured', bytes, files, directories }))
    } catch (error) {
      options.signal.throwIfAborted()
      results.push(Object.freeze({ id: pin.id, state: error instanceof Limited ? 'limited' : 'unavailable' }))
    } finally {
      if (rootFd !== undefined) closeSync(rootFd)
      // Never try to recover from an unexpected child by traversing more relative names.
      process.chdir(originalCwd)
    }
  }
  return Object.freeze({ version: 1, nonce: request.nonce, results: Object.freeze(results) })
}
