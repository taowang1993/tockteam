import { closeSync, constants, fchmodSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, opendirSync, renameSync, rmdirSync, unlinkSync,
  type BigIntStats, type Dir } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { setImmediate as yieldToLoop } from 'node:timers/promises'
import type { createUserRaycastBuildWorkspaceStore, UserRaycastBuildDirectoryIdentity, UserRaycastBuildFileIdentity, UserRaycastBuildRecoveryAdmission } from './user-raycast-build-workspaces.ts'
import { snapshotUserRaycastBuildRemovalLimits, type UserRaycastBuildRemovalLimits } from './user-raycast-build-recovery-protocol.ts'

const MARKER = '.tockteam-build-workspace.json'
class Limited extends Error {}
// A depth-weighted work allowance, scaled with time, rejects known-expensive shapes before mutation.
export const USER_RAYCAST_BUILD_REMOVAL_WORK_LIMIT = 4_000_000
const changed = () => Error('Build removal custody changed or is unavailable')
const identity = (stat: BigIntStats): UserRaycastBuildDirectoryIdentity => ({ dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) })
const fileIdentity = (stat: BigIntStats): UserRaycastBuildFileIdentity => ({ ...identity(stat), nlink: String(stat.nlink), size: String(stat.size), modified: String(stat.mtimeNs), changed: String(stat.ctimeNs) })
const same = (left: UserRaycastBuildDirectoryIdentity, right: UserRaycastBuildDirectoryIdentity) => left.dev === right.dev && left.ino === right.ino && left.birth === right.birth && left.uid === right.uid && left.mode === right.mode
const sameFile = (left: UserRaycastBuildFileIdentity, right: UserRaycastBuildFileIdentity) => same(left, right) && left.nlink === right.nlink && left.size === right.size
  && left.modified === right.modified && left.changed === right.changed
type Frame = { fd: number; stream: Dir; path: string; proof: UserRaycastBuildDirectoryIdentity; name: string }

/** Fixed-worker only: this changes the disposable process's cwd. Never call from Main or concurrently. */
export async function removeUserRaycastBuildWorkspace(options: Readonly<{
  store: Pick<ReturnType<typeof createUserRaycastBuildWorkspaceStore>, 'beginRecoveryRemoval'>; original: UserRaycastBuildRecoveryAdmission
  limits: UserRaycastBuildRemovalLimits; milliseconds: number; signal: AbortSignal; assertReady: () => Promise<void>
}>): Promise<Readonly<{ state: 'removed' | 'preserved'; assertCurrent: () => void }>> {
  const { store, original, milliseconds, signal, assertReady } = options, limits = snapshotUserRaycastBuildRemovalLimits(options.limits), actor = original.actor
  const uid = process.getuid?.(), originalCwd = process.cwd(), deadline = performance.now() + milliseconds
  if (uid === undefined || actor.phase !== 'running' || actor.pid !== process.pid || original.claimantPid !== process.ppid
    || typeof assertReady !== 'function' || !Number.isSafeInteger(milliseconds) || milliseconds < 1 || milliseconds > 30_000) throw changed()
  const temporaryPath = dirname(original.info.workspace), parentPath = join(temporaryPath, `tockteam-raycast-quarantine-v1-${original.info.id}-${actor.id}`)
  const movedPath = join(parentPath, 'workspace'), fds = new Set<number>(), streams = new Set<Dir>(), stack: Frame[] = []
  const device = original.pin.base.root.dev
  const workLimit = Math.max(1, Math.floor(USER_RAYCAST_BUILD_REMOVAL_WORK_LIMIT * milliseconds / 30_000)), initialWork = 680
  let visited = 2, directories = 1, bytes = 0n, operations = 0, work = initialWork
  let primary: unknown, failed = false, mutationStarted = false
  const check = () => {
    signal.throwIfAborted()
    if (performance.now() >= deadline || visited > limits.entries || directories > limits.directories || bytes > BigInt(limits.bytes) || work > workLimit) throw new Limited('Build removal exceeded its limit')
  }
  const pathBound = (path: string) => { if (Buffer.byteLength(path, 'utf8') > limits.pathBytes) throw new Limited('Build removal path exceeded its limit') }
  const charge = (depth: number, isDirectory: boolean) => { work += 4 * (depth + 3) + 68 + (isDirectory ? 512 : 0) }
  const absent = (path: string) => {
    try { lstatSync(path); throw changed() }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw changed() }
  }
  const retain = (path: string) => { const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW); fds.add(fd); return fd }
  const close = (fd: number) => { closeSync(fd); fds.delete(fd) }
  const closeStream = (stream: Dir) => { stream.closeSync(); streams.delete(stream) }
  const directory = (fd: number, path: string, proof?: UserRaycastBuildDirectoryIdentity, owned = true) => {
    const opened = fstatSync(fd, { bigint: true }), selected = lstatSync(path, { bigint: true }), selectedProof = identity(opened)
    if (!opened.isDirectory() || !selected.isDirectory() || !same(selectedProof, identity(selected)) || proof && !same(selectedProof, proof)
      || owned && opened.uid !== BigInt(uid) || String(opened.dev) !== device) throw changed()
    return selectedProof
  }
  const stream = () => { const opened = opendirSync('.'); streams.add(opened); return opened }
  try {
    check(); pathBound(original.info.workspace); pathBound(join(movedPath, MARKER)); original.assertCurrent()
    const temporaryFd = retain(temporaryPath), temporaryProof = directory(temporaryFd, temporaryPath, undefined, false)
    const markerStat = lstatSync(join(original.info.workspace, MARKER), { bigint: true })
    if (!markerStat.isFile() || markerStat.uid !== BigInt(uid) || String(markerStat.dev) !== device || markerStat.size < 0n) throw changed()
    bytes = markerStat.size; check(); original.assertCurrent()
    await yieldToLoop(); check(); await assertReady(); check(); original.assertCurrent()
    absent(parentPath)
    const rootFd = retain(original.info.workspace), scanFds = new Set<number>()
    directory(rootFd, original.info.workspace, original.pin.base.root)
    let scanFailure: unknown, scanFailed = false, scanOperations = 0
    try {
      process.chdir(original.info.workspace)
      stack.push({ fd: rootFd, stream: stream(), path: original.info.workspace, proof: original.pin.base.root, name: 'workspace' })
      const scanChain = () => {
        check(); directory(temporaryFd, temporaryPath, temporaryProof, false)
        for (const frame of stack) directory(frame.fd, frame.path, frame.proof)
        const frame = stack.at(-1)
        if (frame) directory(frame.fd, '.', frame.proof)
      }
      while (stack.length) {
        scanChain()
        const frame = stack.at(-1)!, entry = frame.stream.readSync()
        if (!entry) {
          closeStream(frame.stream)
          if (stack.length === 1) break
          stack.pop(); process.chdir('..'); scanChain(); close(frame.fd); scanFds.delete(frame.fd)
        } else {
          const name = entry.name
          if (!name || name === '.' || name === '..' || name.includes('/') || name.includes('\0')) throw changed()
          if (stack.length === 1 && name === MARKER) continue
          const path = join(frame.path, name); pathBound(path)
          const selected = lstatSync(name, { bigint: true })
          if (selected.uid !== BigInt(uid) || String(selected.dev) !== device || selected.size < 0n) throw changed()
          if (!selected.isDirectory() && !selected.isFile() && !selected.isSymbolicLink()) throw changed()
          visited++; charge(stack.length, selected.isDirectory())
          if (selected.isDirectory()) {
            directories++; check()
            if (stack.length === limits.depth) throw new Limited('Build removal depth exceeded its limit')
            const proof = identity(selected), fd = retain(name); scanFds.add(fd)
            directory(fd, name, proof); scanChain(); process.chdir(name); directory(fd, '.', proof)
            stack.push({ fd, stream: stream(), path, proof, name })
          } else { bytes += selected.size; check() }
        }
        if (++scanOperations % 32 === 0) { await yieldToLoop(); scanChain(); original.assertCurrent() }
      }
      scanChain(); original.assertCurrent()
    } catch (error) { scanFailed = true; scanFailure = error; throw error }
    finally {
      const errors: unknown[] = []
      for (const frame of [...stack].reverse()) if (streams.has(frame.stream)) try { closeStream(frame.stream) } catch (error) { errors.push(error) }
      for (const fd of scanFds) try { close(fd) } catch (error) { errors.push(error) }
      stack.length = 0
      try { process.chdir(originalCwd) } catch (error) { errors.push(error) }
      if (errors.length) throw new AggregateError([...(scanFailed ? [scanFailure] : []), ...errors], 'Build removal preflight cleanup failed')
    }
    // The estimate never replaces checks in the deletion pass, and a fresh readiness check crosses its awaits.
    visited = 2; directories = 1; bytes = markerStat.size; work = initialWork
    await assertReady(); check(); original.assertCurrent(); absent(parentPath)
    // A pre-existing or partially created holding directory is never adopted.
    mutationStarted = true
    mkdirSync(parentPath, { mode: 0o700 })
    const created = lstatSync(parentPath, { bigint: true })
    const parentFd = retain(parentPath)
    directory(parentFd, parentPath, identity(created))
    fchmodSync(parentFd, 0o700)
    const parentProof = directory(parentFd, parentPath)
    fsyncSync(parentFd); directory(temporaryFd, temporaryPath, temporaryProof, false); fsyncSync(temporaryFd)
    const removal = store.beginRecoveryRemoval(original, { parent: parentPath, proof: parentProof })
    directory(rootFd, original.info.workspace, original.pin.base.root)
    await assertReady(); check(); removal.assertOriginal()
    renameSync(original.info.workspace, movedPath)
    // Any failed sync or ambiguous rename leaves this placement unknown; there is no rollback.
    directory(temporaryFd, temporaryPath, temporaryProof, false); fsyncSync(temporaryFd)
    directory(parentFd, parentPath, parentProof); fsyncSync(parentFd)
    removal.moved()
    process.chdir(movedPath)
    directory(rootFd, '.', original.pin.base.root)
    stack.push({ fd: rootFd, stream: stream(), path: movedPath, proof: original.pin.base.root, name: 'workspace' })
    const chain = () => {
      check(); directory(temporaryFd, temporaryPath, temporaryProof, false); directory(parentFd, parentPath, parentProof)
      for (const frame of stack) directory(frame.fd, frame.path, frame.proof)
      const current = stack.at(-1)
      if (current) directory(current.fd, '.', current.proof)
    }
    const checkpoint = async () => {
      if (++operations % 32 !== 0) return
      await yieldToLoop(); check(); chain(); removal.assertCurrent()
    }
    while (stack.length) {
      chain()
      const frame = stack.at(-1)!, entry = frame.stream.readSync()
      if (!entry) {
        closeStream(frame.stream)
        if (stack.length === 1) break
        stack.pop(); process.chdir('..'); chain()
        const current = lstatSync(frame.name, { bigint: true })
        if (!current.isDirectory() || !same(identity(current), frame.proof)) throw changed()
        directory(frame.fd, frame.path, frame.proof)
        fsyncSync(frame.fd)
        rmdirSync(frame.name); fsyncSync(stack.at(-1)!.fd); close(frame.fd)
        await checkpoint(); continue
      }
      const name = entry.name
      if (!name || name === '.' || name === '..' || name.includes('/') || name.includes('\0')) throw changed()
      if (stack.length === 1 && name === MARKER) continue
      const path = join(frame.path, name); pathBound(path)
      const selected = lstatSync(name, { bigint: true })
      if (selected.uid !== BigInt(uid) || String(selected.dev) !== device || selected.size < 0n) throw changed()
      visited++; charge(stack.length, selected.isDirectory()); check()
      if (selected.isDirectory()) {
        directories++; check()
        if (stack.length === limits.depth) throw new Limited('Build removal depth exceeded its limit')
        const proof = identity(selected), fd = retain(name)
        directory(fd, name, proof); chain()
        process.chdir(name); directory(fd, '.', proof)
        stack.push({ fd, stream: stream(), path, proof, name })
      } else {
        if (!selected.isFile() && !selected.isSymbolicLink()) throw changed()
        bytes += selected.size; check(); chain()
        const current = lstatSync(name, { bigint: true })
        if (!sameFile(fileIdentity(selected), fileIdentity(current))) throw changed()
        // lstat plus unlink acts on the link itself; neither a symlink nor a hard link opens its target.
        unlinkSync(name)
      }
      await checkpoint()
    }
    await yieldToLoop(); chain(); removal.assertCurrent(); check()
    // Marker-last finalization has no yield. Any interruption or failed sync is an unknown partial result.
    const marker = removal.markerReady()
    check(); chain()
    const currentMarker = lstatSync(MARKER, { bigint: true })
    if (!currentMarker.isFile() || !sameFile(fileIdentity(currentMarker), marker.proof)) throw changed()
    unlinkSync(MARKER); fsyncSync(rootFd); removal.empty()
    stack.length = 0; process.chdir(parentPath)
    check(); directory(parentFd, '.', parentProof); directory(rootFd, movedPath, original.pin.base.root); removal.empty()
    rmdirSync('workspace'); fsyncSync(parentFd); close(rootFd); removal.rootRemoved()
    process.chdir(temporaryPath)
    check(); directory(temporaryFd, '.', temporaryProof, false); directory(parentFd, parentPath, parentProof); removal.rootRemoved()
    rmdirSync(basename(parentPath)); fsyncSync(temporaryFd); removal.parentRemoved()
    return Object.freeze({ state: 'removed', assertCurrent: removal.assertCurrent })
  } catch (error) {
    if (error instanceof Limited && !mutationStarted) {
      signal.throwIfAborted(); original.assertCurrent(); absent(parentPath)
      return Object.freeze({ state: 'preserved', assertCurrent: () => { original.assertCurrent(); absent(parentPath) } })
    }
    failed = true; primary = error; throw error
  }
  finally {
    const errors: unknown[] = []
    for (const opened of streams) try { opened.closeSync() } catch (error) { errors.push(error) }
    for (const fd of fds) try { closeSync(fd) } catch (error) { errors.push(error) }
    try { process.chdir(originalCwd) } catch (error) { errors.push(error) }
    if (errors.length) throw new AggregateError([...(failed ? [primary] : []), ...errors], 'Build removal resource cleanup failed')
  }
}
