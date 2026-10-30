import { randomBytes } from 'node:crypto'
import { closeSync, constants, fchmodSync, fsyncSync, fstatSync, lstatSync, openSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { createUserRaycastDirectory } from './user-raycast-file-modes.ts'

export type UserRaycastBuildWorkspaceSource = Readonly<{ digest: string; command: string; title: string }>
export type UserRaycastBuildWorkspaceInfo = Readonly<UserRaycastBuildWorkspaceSource & { id: string; workspace: string; ownerPid: number; createdAt: number }>
type DirectoryIdentity = Readonly<{ dev: string; ino: string; birth: string; uid: string; mode: string }>
type Namespace = Readonly<{ version: 1; kind: 'tockteam-build-registry'; id: string; root: DirectoryIdentity; entries: DirectoryIdentity }>
type Workspace = Readonly<UserRaycastBuildWorkspaceSource & { version: 1; kind: 'tockteam-build-workspace'; namespace: string; id: string
  ownerPid: number; createdAt: number; temporaryRoot: string; parent: DirectoryIdentity; root: DirectoryIdentity; entry: DirectoryIdentity }>
const ID = /^[a-f0-9]{32}$/u, DIGEST = /^[a-f0-9]{64}$/u, COMMAND = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u
const MARKER = '.tockteam-build-workspace.json'
const failure = () => Error('Build workspace ownership changed or is unavailable')
const same = (left: DirectoryIdentity, right: DirectoryIdentity) => left.dev === right.dev && left.ino === right.ino && left.birth === right.birth && left.uid === right.uid && left.mode === right.mode

function record(value: unknown, keys: readonly string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.getPrototypeOf(value) !== Object.prototype
    || Reflect.ownKeys(value).length !== keys.length) throw failure()
  const copy: Record<string, unknown> = {}
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw failure()
    copy[key] = descriptor.value
  }
  return copy
}
function identity(value: unknown): DirectoryIdentity {
  const row = record(value, ['dev', 'ino', 'birth', 'uid', 'mode'])
  if (Object.values(row).some(item => typeof item !== 'string' || !/^\d{1,30}$/u.test(item))) throw failure()
  return Object.freeze({ dev: row.dev as string, ino: row.ino as string, birth: row.birth as string, uid: row.uid as string, mode: row.mode as string })
}
function source(value: unknown): UserRaycastBuildWorkspaceSource {
  const row = record(value, ['digest', 'command', 'title'])
  if (typeof row.digest !== 'string' || !DIGEST.test(row.digest) || typeof row.command !== 'string' || !COMMAND.test(row.command)
    || typeof row.title !== 'string' || !row.title.trim() || row.title.length > 256) throw failure()
  return Object.freeze({ digest: row.digest, command: row.command, title: row.title })
}
function namespace(value: unknown): Namespace {
  const row = record(value, ['version', 'kind', 'id', 'root', 'entries'])
  if (row.version !== 1 || row.kind !== 'tockteam-build-registry' || typeof row.id !== 'string' || !ID.test(row.id)) throw failure()
  return Object.freeze({ version: 1, kind: 'tockteam-build-registry', id: row.id, root: identity(row.root), entries: identity(row.entries) })
}
function workspace(value: unknown): Workspace {
  const row = record(value, ['version', 'kind', 'namespace', 'id', 'digest', 'command', 'title', 'ownerPid', 'createdAt', 'temporaryRoot', 'parent', 'root', 'entry'])
  if (row.version !== 1 || row.kind !== 'tockteam-build-workspace' || typeof row.namespace !== 'string' || !ID.test(row.namespace)
    || typeof row.id !== 'string' || !ID.test(row.id) || !Number.isSafeInteger(row.ownerPid) || (row.ownerPid as number) <= 0 || (row.ownerPid as number) > 2_147_483_647
    || !Number.isSafeInteger(row.createdAt) || (row.createdAt as number) < 0 || typeof row.temporaryRoot !== 'string' || !isAbsolute(row.temporaryRoot)) throw failure()
  return Object.freeze({ version: 1, kind: 'tockteam-build-workspace', namespace: row.namespace, id: row.id,
    ...source({ digest: row.digest, command: row.command, title: row.title }), ownerPid: row.ownerPid as number, createdAt: row.createdAt as number,
    temporaryRoot: row.temporaryRoot, parent: identity(row.parent), root: identity(row.root), entry: identity(row.entry) })
}

/** Create and reopen only new Host-owned build folders; this foundation never probes or removes them. */
export function createUserRaycastBuildWorkspaceStore(options: Readonly<{ registryRoot: string; temporaryRoot: string; ownerPid: number; now?: () => number; randomId?: () => string }>) {
  const uid = process.getuid?.()
  const { registryRoot: requestedRegistryRoot, temporaryRoot: requestedTemporaryRoot, ownerPid, now = Date.now, randomId = () => randomBytes(16).toString('hex') } = options
  if (uid === undefined || !isAbsolute(requestedRegistryRoot) || !isAbsolute(requestedTemporaryRoot)
    || resolve(requestedRegistryRoot) !== requestedRegistryRoot || resolve(requestedTemporaryRoot) !== requestedTemporaryRoot
    || !Number.isSafeInteger(ownerPid) || ownerPid <= 0 || ownerPid > 2_147_483_647) throw failure()
  const openedDirectory = (path: string, privateMode: boolean, expected?: DirectoryIdentity) => {
    const selected = lstatSync(path, { bigint: true })
    if (!selected.isDirectory() || privateMode && (selected.uid !== BigInt(uid) || (selected.mode & 0o7777n) !== 0o700n)) throw failure()
    const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
    try {
      const opened = fstatSync(fd, { bigint: true }), current = lstatSync(path, { bigint: true })
      const proof = Object.freeze({ dev: String(opened.dev), ino: String(opened.ino), birth: String(opened.birthtimeNs), uid: String(opened.uid), mode: String(opened.mode) })
      if (!opened.isDirectory() || opened.dev !== selected.dev || opened.ino !== selected.ino || opened.mode !== selected.mode || opened.uid !== selected.uid
        || !current.isDirectory() || current.dev !== opened.dev || current.ino !== opened.ino || current.mode !== opened.mode || current.uid !== opened.uid || current.birthtimeNs !== opened.birthtimeNs
        || expected && !same(expected, proof)) throw failure()
      return { fd, proof }
    } catch (error) { closeSync(fd); throw error }
  }
  const directory = (path: string, privateMode: boolean, expected?: DirectoryIdentity) => {
    const opened = openedDirectory(path, privateMode, expected)
    closeSync(opened.fd); return opened.proof
  }
  const syncDirectory = (path: string, proof: DirectoryIdentity, privateMode = true) => {
    const opened = openedDirectory(path, privateMode, proof)
    try { fsyncSync(opened.fd) } finally { closeSync(opened.fd) }
  }
  const parent = realpathSync(dirname(requestedRegistryRoot)), parentProof = directory(parent, false)
  const registryRoot = join(parent, basename(requestedRegistryRoot)), entriesRoot = join(registryRoot, 'entries')
  const checkParent = () => {
    if (realpathSync(dirname(requestedRegistryRoot)) !== parent) throw failure()
    directory(parent, false, parentProof)
  }
  const checkedFile = (fd: number, path: string) => {
    const stat = fstatSync(fd, { bigint: true }), current = lstatSync(path, { bigint: true })
    if (!stat.isFile() || stat.uid !== BigInt(uid) || stat.nlink !== 1n || (stat.mode & 0o7777n) !== 0o600n || stat.size > 16_384n
      || !current.isFile() || current.dev !== stat.dev || current.ino !== stat.ino || current.birthtimeNs !== stat.birthtimeNs
      || current.size !== stat.size || current.mode !== stat.mode || current.uid !== stat.uid || current.nlink !== stat.nlink) throw failure()
    return stat
  }
  const read = (path: string): Buffer => {
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const stat = checkedFile(fd, path), bytes = Buffer.alloc(Number(stat.size))
      let offset = 0
      while (offset < bytes.length) { const count = readSync(fd, bytes, offset, bytes.length - offset, null); if (count === 0) throw failure(); offset += count }
      const current = checkedFile(fd, path)
      if (current.dev !== stat.dev || current.ino !== stat.ino || current.size !== stat.size || current.mtimeNs !== stat.mtimeNs || current.ctimeNs !== stat.ctimeNs) throw failure()
      return bytes
    } finally { closeSync(fd) }
  }
  const json = (bytes: Buffer): unknown => {
    const value: unknown = JSON.parse(bytes.toString('utf8'))
    if (!Buffer.from(`${JSON.stringify(value)}\n`).equals(bytes)) throw failure()
    return value
  }
  const write = (path: string, value: unknown, parentPath: string, proof: DirectoryIdentity) => {
    directory(parentPath, true, proof)
    const bytes = Buffer.from(`${JSON.stringify(value)}\n`)
    if (bytes.length > 16 * 1024) throw failure()
    const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
    try {
      fchmodSync(fd, 0o600); writeFileSync(fd, bytes); fsyncSync(fd)
      if (checkedFile(fd, path).size !== BigInt(bytes.length) || !read(path).equals(bytes)) throw failure()
    } finally { closeSync(fd) }
    syncDirectory(parentPath, proof)
  }
  const nextID = () => {
    const id = randomId()
    if (typeof id !== 'string' || !ID.test(id)) throw failure()
    return id
  }
  let captured: Buffer | undefined
  const loadNamespace = (create: boolean): Namespace => {
    checkParent()
    let exists = true
    try { lstatSync(registryRoot) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') exists = false; else throw error }
    if (!exists) {
      if (!create || captured) throw failure()
      const id = nextID()
      createUserRaycastDirectory(registryRoot)
      const root = directory(registryRoot, true)
      createUserRaycastDirectory(entriesRoot)
      const entries = directory(entriesRoot, true)
      write(join(registryRoot, 'identity.json'), { version: 1, kind: 'tockteam-build-registry', id, root, entries }, registryRoot, root)
      syncDirectory(parent, parentProof, false)
    }
    const root = directory(registryRoot, true), bytes = read(join(registryRoot, 'identity.json')), value = namespace(json(bytes))
    if (!same(root, value.root) || captured && !captured.equals(bytes)) throw failure()
    directory(entriesRoot, true, value.entries); directory(registryRoot, true, value.root); checkParent()
    captured ??= bytes
    return value
  }
  const readWorkspace = (id: string, expectedRecord?: Buffer): UserRaycastBuildWorkspaceInfo => {
    if (!ID.test(id)) throw failure()
    const ns = loadNamespace(false), entry = join(entriesRoot, id), entryProof = directory(entry, true)
    const bytes = read(join(entry, 'identity.json'))
    if (expectedRecord && !expectedRecord.equals(bytes)) throw failure()
    const value = workspace(json(bytes))
    if (value.namespace !== ns.id || value.id !== id || !same(entryProof, value.entry) || realpathSync(value.temporaryRoot) !== value.temporaryRoot) throw failure()
    directory(value.temporaryRoot, false, value.parent)
    const path = join(value.temporaryRoot, `tockteam-raycast-build-v1-${ns.id}-${id}`)
    directory(path, true, value.root)
    if (!read(join(path, MARKER)).equals(bytes)) throw failure()
    directory(path, true, value.root); directory(value.temporaryRoot, false, value.parent)
    directory(entry, true, value.entry); loadNamespace(false)
    return Object.freeze({ id, workspace: path, digest: value.digest, command: value.command, title: value.title, ownerPid: value.ownerPid, createdAt: value.createdAt })
  }
  const readOwned = (id: string, expectedRecord?: Buffer): UserRaycastBuildWorkspaceInfo => {
    try { if (typeof id !== 'string') throw failure(); return readWorkspace(id, expectedRecord) }
    catch { throw failure() }
  }
  return Object.freeze({
    create(value: UserRaycastBuildWorkspaceSource): Readonly<{ id: string; workspace: string; assertCurrent: () => void }> {
      try {
        const selected = source(value), createdAt = now(), id = nextID()
        if (!Number.isSafeInteger(createdAt) || createdAt < 0) throw failure()
        const ns = loadNamespace(true), temporaryRoot = realpathSync(requestedTemporaryRoot), temporaryProof = directory(temporaryRoot, false)
        const entry = join(entriesRoot, id), path = join(temporaryRoot, `tockteam-raycast-build-v1-${ns.id}-${id}`)
        createUserRaycastDirectory(entry); const entryProof = directory(entry, true)
        directory(entriesRoot, true, ns.entries); directory(temporaryRoot, false, temporaryProof)
        createUserRaycastDirectory(path); const root = directory(path, true)
        const metadata: Workspace = { version: 1, kind: 'tockteam-build-workspace', namespace: ns.id, id, ...selected,
          ownerPid, createdAt, temporaryRoot, parent: temporaryProof, root, entry: entryProof }
        const expectedRecord = Buffer.from(`${JSON.stringify(metadata)}\n`)
        write(join(path, MARKER), metadata, path, root)
        write(join(entry, 'identity.json'), metadata, entry, entryProof)
        syncDirectory(temporaryRoot, temporaryProof, false)
        syncDirectory(entriesRoot, ns.entries)
        const info = readOwned(id, expectedRecord)
        return Object.freeze({ id, workspace: info.workspace, assertCurrent: () => { readOwned(id, expectedRecord) } })
      } catch { throw failure() }
    },
    read: (id: string) => readOwned(id),
  })
}
