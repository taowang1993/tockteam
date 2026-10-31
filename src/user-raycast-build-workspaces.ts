import { createHash, randomBytes } from 'node:crypto'
import { closeSync, constants, fchmodSync, fsyncSync, fstatSync, lstatSync, openSync, opendirSync, readSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { setImmediate as yieldToLoop } from 'node:timers/promises'
import { createUserRaycastDirectory } from './user-raycast-file-modes.ts'

export type UserRaycastBuildWorkspaceSource = Readonly<{ digest: string; command: string; title: string }>
export type UserRaycastBuildWorkspaceInfo = Readonly<UserRaycastBuildWorkspaceSource & { id: string; workspace: string; ownerPid: number; createdAt: number }>
export type UserRaycastBuildToolStage = 'install' | 'build'
export type UserRaycastBuildToolInfo = Readonly<{ id: string; stage: UserRaycastBuildToolStage; phase: 'pending' | 'not-started' }>
  | Readonly<{ id: string; stage: UserRaycastBuildToolStage; phase: 'running' | 'stopped'; pid: number; group: number }>
export type UserRaycastBuildActivity = Readonly<{ state: 'active' | 'released' | 'unknown'; tools: readonly UserRaycastBuildToolInfo[] }>
export type UserRaycastBuildToolWriter = Readonly<{ id: string; spawned: (pid: number) => void; stopped: () => void; notStarted: () => void }>
export type UserRaycastBuildWorkspaceLease = Readonly<{ id: string; workspace: string; assertCurrent: () => void
  beginTool: (stage: UserRaycastBuildToolStage) => UserRaycastBuildToolWriter; release: () => void }>
export type UserRaycastBuildInventoryEntry = Readonly<{ id: string; state: 'unknown' }>
  | Readonly<{ id: string; state: 'known'; info: UserRaycastBuildWorkspaceInfo; activity: UserRaycastBuildActivity }>
/** Host-only metadata. Renderer projection must omit workspace paths and process identifiers. */
export type UserRaycastBuildInventoryPage = Readonly<{ state: 'available' | 'missing' | 'unavailable'; entries: readonly UserRaycastBuildInventoryEntry[]
  unknownEntries: number; truncated: boolean; next?: string }>
export type UserRaycastBuildDirectoryIdentity = Readonly<{ dev: string; ino: string; birth: string; uid: string; mode: string }>
/** Correlates two fresh readers. It confers no write, cleanup or process authority. */
export type UserRaycastBuildInspectionPin = Readonly<{ id: string; namespaceDigest: string; recordDigest: string; root: UserRaycastBuildDirectoryIdentity }>
export type UserRaycastBuildInspection = Readonly<{ info: UserRaycastBuildWorkspaceInfo; pin: UserRaycastBuildInspectionPin; assertCurrent: () => void }>
/** Retains exact activity bytes across advisory liveness checks; never a cleanup lease. */
export type UserRaycastBuildRecoveryInspection = Readonly<UserRaycastBuildInspection & { activity: UserRaycastBuildActivity; activityDigest: string }>
/** Exclusive metadata coordination only; no worker, process or build-folder removal authority. */
export type UserRaycastBuildRecoveryActorWriter = Readonly<{ id: string; spawned: (pid: number) => void; stopped: () => void; notStarted: () => void }>
export type UserRaycastBuildRecoveryClaim = Readonly<{ id: string; nonce: string; assertCurrent: () => void; assertRemoved: () => void; assertUnmoved: () => void
  beginActor: () => UserRaycastBuildRecoveryActorWriter; retireRemoved: () => void; cancel: () => void }>
export type UserRaycastBuildFileIdentity = Readonly<{ dev: string; ino: string; birth: string; uid: string; mode: string; nlink: string; size: string; modified: string; changed: string }>
export type UserRaycastBuildRecoveryActor = Readonly<{ phase: 'none' }> | Readonly<{ phase: 'pending' | 'not-started'; id: string }>
  | Readonly<{ phase: 'running' | 'stopped'; id: string; pid: number }>
export type UserRaycastBuildRecoveryAdmissionPin = Readonly<{ id: string; nonce: string; base: UserRaycastBuildInspectionPin; activityDigest: string; evidenceDigest: string
  claim: UserRaycastBuildFileIdentity; actorDirectory: UserRaycastBuildDirectoryIdentity; files: readonly Readonly<{ name: string; file: UserRaycastBuildFileIdentity }>[] }>
/** Read-only correlation for a fresh worker; never a writer, process or cleanup capability. */
export type UserRaycastBuildRecoveryAdmission = Readonly<{ info: UserRaycastBuildWorkspaceInfo; claimantPid: number; actor: UserRaycastBuildRecoveryActor
  pin: UserRaycastBuildRecoveryAdmissionPin; assertCurrent: () => void }>
export type UserRaycastBuildRecoveryPlacement = Readonly<{ parent: string; proof: UserRaycastBuildDirectoryIdentity }>
export type UserRaycastBuildRemovalInspection = Readonly<{
  assertOriginal: () => void; moved: () => UserRaycastBuildRecoveryAdmission
  markerReady: () => Readonly<{ path: string; proof: UserRaycastBuildFileIdentity }>
  empty: () => void; rootRemoved: () => void; parentRemoved: () => void; assertCurrent: () => void
}>
type DirectoryIdentity = UserRaycastBuildDirectoryIdentity
type Namespace = Readonly<{ version: 1; kind: 'tockteam-build-registry'; id: string; root: DirectoryIdentity; entries: DirectoryIdentity }>
type Workspace = Readonly<UserRaycastBuildWorkspaceSource & { version: 1; kind: 'tockteam-build-workspace'; namespace: string; id: string
  ownerPid: number; createdAt: number; temporaryRoot: string; parent: DirectoryIdentity; root: DirectoryIdentity; entry: DirectoryIdentity }>
const ID = /^[a-f0-9]{32}$/u, DIGEST = /^[a-f0-9]{64}$/u, COMMAND = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u
const MARKER = '.tockteam-build-workspace.json'
const validPid = (value: unknown): value is number => Number.isSafeInteger(value) && (value as number) > 0 && (value as number) <= 2_147_483_647
const validStage = (value: unknown): value is UserRaycastBuildToolStage => value === 'install' || value === 'build'
const activity = (state: UserRaycastBuildActivity['state'], tools: readonly UserRaycastBuildToolInfo[]): UserRaycastBuildActivity => Object.freeze({ state, tools: Object.freeze([...tools]) })
const failure = () => Error('Build workspace ownership changed or is unavailable')
const guarded = <T>(work: () => T): T => { try { return work() } catch (cause) { throw Error(failure().message, { cause }) } }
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
function inspectionPin(value: unknown): UserRaycastBuildInspectionPin {
  const row = record(value, ['id', 'namespaceDigest', 'recordDigest', 'root'])
  if (typeof row.id !== 'string' || row.id.length !== 32 || !ID.test(row.id)
    || ![row.namespaceDigest, row.recordDigest].every(value => typeof value === 'string' && value.length === 64 && DIGEST.test(value))) throw failure()
  return Object.freeze({ id: row.id, namespaceDigest: row.namespaceDigest as string, recordDigest: row.recordDigest as string, root: identity(row.root) })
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

/** Host-only custody records; this module never probes, launches, signals or removes processes or folders. */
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
  type OwnedFile = Readonly<{ bytes: Buffer; proof: ReturnType<typeof checkedFile> }>
  type EntryEvidence = Readonly<{ record: Workspace; files: ReadonlyMap<string, OwnedFile> }>
  type AdmissionEvidence = Readonly<{ marker: OwnedFile; claim: OwnedFile; actorDirectory: DirectoryIdentity
    files: ReadonlyMap<string, OwnedFile>; entry: EntryEvidence }>
  const readPinned = (path: string): OwnedFile => {
    const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const stat = checkedFile(fd, path), bytes = Buffer.alloc(Number(stat.size))
      let offset = 0
      while (offset < bytes.length) { const count = readSync(fd, bytes, offset, bytes.length - offset, null); if (count === 0) throw failure(); offset += count }
      const current = checkedFile(fd, path)
      if (current.dev !== stat.dev || current.ino !== stat.ino || current.size !== stat.size || current.mtimeNs !== stat.mtimeNs || current.ctimeNs !== stat.ctimeNs) throw failure()
      return { bytes, proof: current }
    } finally { closeSync(fd) }
  }
  const read = (path: string): Buffer => readPinned(path).bytes
  const sameFile = (left: ReturnType<typeof checkedFile>, right: ReturnType<typeof checkedFile>) => left.dev === right.dev && left.ino === right.ino
    && left.birthtimeNs === right.birthtimeNs && left.mode === right.mode && left.uid === right.uid && left.nlink === right.nlink
    && left.size === right.size && left.mtimeNs === right.mtimeNs && left.ctimeNs === right.ctimeNs
  const fileIdentity = (stat: ReturnType<typeof checkedFile>): UserRaycastBuildFileIdentity => Object.freeze({ dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs),
    uid: String(stat.uid), mode: String(stat.mode), nlink: String(stat.nlink), size: String(stat.size), modified: String(stat.mtimeNs), changed: String(stat.ctimeNs) })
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
    let written: ReturnType<typeof checkedFile> | undefined
    try {
      fchmodSync(fd, 0o600); writeFileSync(fd, bytes); fsyncSync(fd)
      if (checkedFile(fd, path).size !== BigInt(bytes.length) || !read(path).equals(bytes)) throw failure()
      written = checkedFile(fd, path)
    } finally { closeSync(fd) }
    syncDirectory(parentPath, proof)
    return written!
  }
  const exactFile = (path: string, expected: OwnedFile) => {
    const check = () => {
      const stat = lstatSync(path, { bigint: true }), proof = expected.proof
      if (!stat.isFile() || stat.dev !== proof.dev || stat.ino !== proof.ino || stat.birthtimeNs !== proof.birthtimeNs
        || stat.mode !== proof.mode || stat.uid !== proof.uid || stat.nlink !== proof.nlink || stat.size !== proof.size
        || stat.mtimeNs !== proof.mtimeNs || stat.ctimeNs !== proof.ctimeNs) throw failure()
    }
    check(); if (!read(path).equals(expected.bytes)) throw failure(); check()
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
  type RootPhase = 'moved' | 'empty' | 'root-removed' | 'parent-removed'
  type Relocation = Readonly<UserRaycastBuildRecoveryPlacement & { actorId: string; phase?: RootPhase }>
  const absent = (path: string) => {
    try { lstatSync(path); throw failure() }
    catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw failure() }
  }
  const members = (path: string, expected: readonly string[]) => {
    const dir = opendirSync(path), names = new Set<string>()
    try {
      for (let row = dir.readSync(); row; row = dir.readSync()) {
        if (names.size === expected.length || !expected.includes(row.name) || names.has(row.name)) throw failure()
        names.add(row.name)
      }
    } finally { dir.closeSync() }
    if (names.size !== expected.length) throw failure()
  }
  const readWorkspace = (id: string, expectedRecord?: Buffer, relocation?: Relocation): UserRaycastBuildWorkspaceInfo => {
    if (!ID.test(id)) throw failure()
    const ns = loadNamespace(false), entry = join(entriesRoot, id), entryProof = directory(entry, true)
    const bytes = read(join(entry, 'identity.json'))
    if (expectedRecord && !expectedRecord.equals(bytes)) throw failure()
    const value = workspace(json(bytes))
    if (value.namespace !== ns.id || value.id !== id || !same(entryProof, value.entry) || realpathSync(value.temporaryRoot) !== value.temporaryRoot) throw failure()
    const originalPath = join(value.temporaryRoot, `tockteam-raycast-build-v1-${ns.id}-${id}`)
    const checkLocation = () => {
      // Absence is meaningful only beneath the original, still-pinned workspace parent.
      directory(value.temporaryRoot, false, value.parent)
      if (!relocation) return
      if (relocation.parent !== join(value.temporaryRoot, `tockteam-raycast-quarantine-v1-${id}-${relocation.actorId}`)
        || relocation.proof.dev !== value.root.dev) throw failure()
      absent(originalPath)
      if (relocation.phase === 'parent-removed') { absent(relocation.parent); return }
      directory(relocation.parent, true, relocation.proof)
      members(relocation.parent, relocation.phase === 'root-removed' ? [] : ['workspace'])
      directory(relocation.parent, true, relocation.proof)
    }
    checkLocation()
    const path = relocation ? join(relocation.parent, 'workspace') : originalPath
    if (relocation?.phase === 'root-removed' || relocation?.phase === 'parent-removed') absent(path)
    else {
      directory(path, true, value.root)
      if (relocation?.phase === 'empty') members(path, [])
      else if (!read(join(path, MARKER)).equals(bytes)) throw failure()
      directory(path, true, value.root)
    }
    checkLocation()
    directory(entry, true, value.entry); loadNamespace(false)
    return Object.freeze({ id, workspace: path, digest: value.digest, command: value.command, title: value.title, ownerPid: value.ownerPid, createdAt: value.createdAt })
  }
  const readOwned = (id: string, expectedRecord?: Buffer, relocation?: Relocation): UserRaycastBuildWorkspaceInfo => {
    try { if (typeof id !== 'string') throw failure(); return readWorkspace(id, expectedRecord, relocation) }
    catch { throw failure() }
  }
  const equalFiles = (left: ReadonlyMap<string, Buffer>, right: ReadonlyMap<string, Buffer>) => left.size === right.size
    && [...left].every(([name, bytes]) => right.get(name)?.equals(bytes))
  const decodeActivity = (id: string, ns: Namespace, files: ReadonlyMap<string, Buffer>): UserRaycastBuildActivity => {
    const used = new Set<string>(), tools: UserRaycastBuildToolInfo[] = []
    const event = (name: string, phase: string) => {
      const bytes = files.get(name)
      if (!bytes) throw failure()
      const withPid = phase === 'started' || phase === 'stopped'
      const row = record(json(bytes), ['version', 'kind', 'namespace', 'workspace', 'id', 'stage', 'event', ...(withPid ? ['pid', 'group'] : [])])
      if (row.version !== 1 || row.kind !== 'tockteam-build-tool' || row.namespace !== ns.id || row.workspace !== id
        || typeof row.id !== 'string' || !ID.test(row.id) || !validStage(row.stage) || row.event !== phase
        || withPid && (!validPid(row.pid) || row.group !== row.pid)) throw failure()
      used.add(name)
      return { id: row.id, stage: row.stage, ...(withPid ? { pid: row.pid as number, group: row.group as number } : {}) }
    }
    for (let index = 1; index <= 2; index++) {
      const prefix = `tool-${index}-`
      if (!files.has(`${prefix}intent.json`)) break
      if (tools.some(tool => tool.phase === 'pending' || tool.phase === 'running')) throw failure()
      const intent = event(`${prefix}intent.json`, 'intent')
      if (tools.some(tool => tool.id === intent.id)) throw failure()
      let tool: UserRaycastBuildToolInfo = { id: intent.id, stage: intent.stage, phase: 'pending' }
      if (files.has(`${prefix}started.json`)) {
        const started = event(`${prefix}started.json`, 'started')
        if (started.id !== intent.id || started.stage !== intent.stage) throw failure()
        tool = { id: intent.id, stage: intent.stage, phase: 'running', pid: started.pid!, group: started.group! }
        if (files.has(`${prefix}stopped.json`)) {
          const stopped = event(`${prefix}stopped.json`, 'stopped')
          if (JSON.stringify(stopped) !== JSON.stringify(started)) throw failure()
          tool = { ...tool, phase: 'stopped' }
        }
      } else if (files.has(`${prefix}not-started.json`)) {
        const stopped = event(`${prefix}not-started.json`, 'not-started')
        if (stopped.id !== intent.id || stopped.stage !== intent.stage) throw failure()
        tool = { ...tool, phase: 'not-started' }
      }
      tools.push(Object.freeze(tool))
    }
    let state: 'active' | 'released' = 'active'
    if (files.has('released.json')) {
      const row = record(json(files.get('released.json')!), ['version', 'kind', 'namespace', 'workspace', 'tools'])
      if (row.version !== 1 || row.kind !== 'tockteam-build-release' || row.namespace !== ns.id || row.workspace !== id
        || tools.some(tool => tool.phase === 'pending' || tool.phase === 'running') || JSON.stringify(row.tools) !== JSON.stringify(tools)) throw failure()
      used.add('released.json'); state = 'released'
    }
    if (used.size !== files.size) throw failure()
    return activity(state, tools)
  }
  const inspectActivity = (id: string, expectedRecord?: Buffer, relocation?: Relocation): { value: UserRaycastBuildActivity; files?: Map<string, Buffer> } => {
    readOwned(id, expectedRecord, relocation)
    try {
      const ns = loadNamespace(false), entry = join(entriesRoot, id), proof = directory(entry, true)
      const scan = () => {
        directory(entry, true, proof)
        const dir = opendirSync(entry), names: string[] = []
        try {
          for (let row = dir.readSync(); row; row = dir.readSync()) {
            if (names.length === 8) throw failure()
            names.push(row.name)
          }
        } finally { dir.closeSync() }
        if (!names.includes('identity.json')) throw failure()
        const files = new Map<string, Buffer>()
        for (const name of names.sort()) if (name !== 'identity.json') {
          if (!/^(?:tool-[12]-(?:intent|started|stopped|not-started)|released)\.json$/u.test(name)) throw failure()
          files.set(name, read(join(entry, name)))
        }
        directory(entry, true, proof)
        return files
      }
      const files = scan(), value = decodeActivity(id, ns, files)
      if (!equalFiles(files, scan())) throw failure()
      readOwned(id, expectedRecord, relocation)
      return { value, files }
    } catch {
      // Invalid base custody still throws; only the activity journal can be unknown.
      readOwned(id, expectedRecord, relocation)
      return { value: activity('unknown', []) }
    }
  }
  const assertEntryFiles = (id: string, record: Workspace, files: ReadonlyMap<string, OwnedFile>) => {
    const entry = join(entriesRoot, id)
    loadNamespace(false); directory(entry, true, record.entry)
    const dir = opendirSync(entry), names: string[] = []
    try {
      for (let row = dir.readSync(); row; row = dir.readSync()) {
        if (names.length === 8 || !files.has(row.name)) throw failure()
        names.push(row.name)
      }
    } finally { dir.closeSync() }
    if (names.length !== files.size || new Set(names).size !== names.length) throw failure()
    for (const [name, file] of files) exactFile(join(entry, name), file)
    directory(entry, true, record.entry); loadNamespace(false)
  }
  const assertEntryEvidence = (id: string, evidence: EntryEvidence) => assertEntryFiles(id, evidence.record, evidence.files)
  const captureEntryEvidence = (id: string): EntryEvidence => {
    const entry = join(entriesRoot, id), originalIdentity = readPinned(join(entry, 'identity.json')), value = workspace(json(originalIdentity.bytes))
    const ns = loadNamespace(false), selected = inspectActivity(id).files
    if (!selected || value.id !== id || value.namespace !== ns.id) throw failure()
    const files = new Map<string, OwnedFile>([['identity.json', originalIdentity]])
    for (const [name, bytes] of selected) {
      const file = readPinned(join(entry, name))
      if (!file.bytes.equals(bytes)) throw failure()
      files.set(name, file)
    }
    readOwned(id, originalIdentity.bytes)
    const evidence = Object.freeze({ record: value, files })
    assertEntryEvidence(id, evidence)
    return evidence
  }
  const inspectBase = (id: string, relocation?: Relocation): UserRaycastBuildInspection => {
    try {
      readOwned(id, undefined, relocation)
      const expectedRecord = read(join(entriesRoot, id, 'identity.json')), value = workspace(json(expectedRecord))
      const info = readOwned(id, expectedRecord, relocation)
      const pin = Object.freeze({ id, namespaceDigest: createHash('sha256').update(captured!).digest('hex'),
        recordDigest: createHash('sha256').update(expectedRecord).digest('hex'), root: value.root })
      // Every check re-reads the complete bytes, including the paired workspace marker.
      return Object.freeze({ info, pin, assertCurrent: () => { readOwned(id, expectedRecord, relocation) } })
    } catch { throw failure() }
  }
  const recoverySnapshots = new WeakSet<UserRaycastBuildRecoveryInspection>()
  const admissionSnapshots = new WeakMap<UserRaycastBuildRecoveryAdmission, AdmissionEvidence>()
  type Coordination = Readonly<{ id: string; proof: DirectoryIdentity }>
  const coordinating = new WeakSet<Coordination>()
  const claimPath = (id: string) => join(registryRoot, `recovery-claim-${id}.json`)
  const actorPath = (id: string) => join(registryRoot, `recovery-actor-${id}`)
  const lockPath = (id: string) => join(registryRoot, `recovery-lock-${id}`)
  const checkCoordination = (id: string, coordination: Coordination) => {
    if (!coordinating.has(coordination) || coordination.id !== id) throw failure()
    directory(lockPath(id), true, coordination.proof)
  }
  const noClaim = (id: string, coordination?: Coordination) => {
    loadNamespace(false)
    if (coordination !== undefined) checkCoordination(id, coordination)
    else {
      try { lstatSync(lockPath(id)); throw failure() }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw failure() }
    }
    for (const path of [claimPath(id), actorPath(id)]) {
      try { lstatSync(path) }
      catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue; throw failure() }
      throw failure()
    }
  }
  const coordinate = <T>(id: string, work: (coordination: Coordination) => T): T => {
    if (!ID.test(id)) throw failure()
    const ns = loadNamespace(false), path = lockPath(id)
    // An exclusive live mutex, not durable authority. Existing/partial locks are never adopted.
    createUserRaycastDirectory(path)
    const proof = directory(path, true), errors: unknown[] = [], coordination = Object.freeze({ id, proof })
    coordinating.add(coordination)
    let result: T | undefined
    try { loadNamespace(false); directory(path, true, proof); result = work(coordination) } catch (error) { errors.push(error) }
    try {
      loadNamespace(false); directory(path, true, proof)
      rmdirSync(path); syncDirectory(registryRoot, ns.root)
    } catch (error) { errors.push(error) }
    coordinating.delete(coordination)
    if (errors.length === 1) throw errors[0]
    if (errors.length > 1) throw new AggregateError(errors, failure().message)
    return result!
  }
  const inspectRecovery = (id: string, relocation?: Relocation): UserRaycastBuildRecoveryInspection => guarded(() => {
    const base = inspectBase(id, relocation), selected = inspectActivity(id, undefined, relocation), files = selected.files
    base.assertCurrent()
    if (!files) throw failure()
    const hash = createHash('sha256')
    for (const [name, bytes] of [...files].sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0)) hash.update(`${name.length}:`).update(name).update(`${bytes.length}:`).update(bytes)
    const inspected = Object.freeze({ info: base.info, pin: base.pin, activity: selected.value, activityDigest: hash.digest('hex'),
      assertCurrent: () => {
        base.assertCurrent()
        const current = inspectActivity(id, undefined, relocation)
        if (!current.files || !equalFiles(files, current.files)) throw failure()
        base.assertCurrent()
      } })
    if (!relocation) recoverySnapshots.add(inspected)
    return inspected
  })
  const readActorFiles = (path: string, proof: DirectoryIdentity): Map<string, OwnedFile> => {
    directory(path, true, proof)
    const dir = opendirSync(path), names: string[] = []
    try {
      for (let row = dir.readSync(); row; row = dir.readSync()) {
        if (names.length === 4 || !/^(?:intent|started|stopped|not-started)\.json$/u.test(row.name)) throw failure()
        names.push(row.name)
      }
    } finally { dir.closeSync() }
    const files = new Map(names.sort().map(name => [name, readPinned(join(path, name))]))
    directory(path, true, proof)
    return files
  }
  const decodeActor = (id: string, nonce: string, namespaceId: string, files: ReadonlyMap<string, OwnedFile>): UserRaycastBuildRecoveryActor => {
    if (!files.size) return Object.freeze({ phase: 'none' })
    const used = new Set<string>()
    const event = (name: string, phase: string, withPid = false) => {
      const file = files.get(name)
      if (!file) throw failure()
      const row = record(json(file.bytes), ['version', 'kind', 'namespace', 'workspace', 'claim', 'id', 'event', ...(withPid ? ['pid'] : [])])
      if (row.version !== 1 || row.kind !== 'tockteam-build-recovery-actor' || row.namespace !== namespaceId || row.workspace !== id || row.claim !== nonce
        || typeof row.id !== 'string' || row.id.length !== 32 || !ID.test(row.id) || row.event !== phase || withPid && !validPid(row.pid)) throw failure()
      used.add(name)
      return { id: row.id, ...(withPid ? { pid: row.pid as number } : {}) }
    }
    const intent = event('intent.json', 'intent')
    let actor: UserRaycastBuildRecoveryActor = { phase: 'pending', id: intent.id }
    if (files.has('started.json')) {
      const started = event('started.json', 'started', true)
      if (started.id !== intent.id) throw failure()
      actor = { phase: 'running', id: intent.id, pid: started.pid! }
      if (files.has('stopped.json')) {
        const stopped = event('stopped.json', 'stopped', true)
        if (stopped.id !== intent.id || stopped.pid !== started.pid) throw failure()
        actor = { ...actor, phase: 'stopped' }
      }
    } else if (files.has('not-started.json')) {
      const stopped = event('not-started.json', 'not-started')
      if (stopped.id !== intent.id) throw failure()
      actor = { phase: 'not-started', id: intent.id }
    }
    if (used.size !== files.size) throw failure()
    return Object.freeze(actor)
  }
  const inspectRecoveryActor = (id: string, nonce: string, relocation?: Relocation, original?: AdmissionEvidence): UserRaycastBuildRecoveryAdmission => guarded(() => {
    if (typeof id !== 'string' || id.length !== 32 || !ID.test(id) || typeof nonce !== 'string' || nonce.length !== 32 || !ID.test(nonce)) throw failure()
    const ns = loadNamespace(false), path = claimPath(id), claimFile = readPinned(path)
    const row = record(json(claimFile.bytes), ['version', 'kind', 'namespace', 'workspace', 'nonce', 'claimantPid', 'createdAt', 'pin', 'activityDigest', 'actorDirectory'])
    if (row.version !== 2 || row.kind !== 'tockteam-build-recovery-claim' || row.namespace !== ns.id || row.workspace !== id || row.nonce !== nonce
      || !validPid(row.claimantPid) || !Number.isSafeInteger(row.createdAt) || (row.createdAt as number) < 0
      || typeof row.activityDigest !== 'string' || row.activityDigest.length !== 64 || !DIGEST.test(row.activityDigest)) throw failure()
    const base = inspectRecovery(id, relocation), selected = inspectionPin(row.pin), actorProof = identity(row.actorDirectory), folder = actorPath(id)
    if (JSON.stringify(selected) !== JSON.stringify(base.pin) || row.activityDigest !== base.activityDigest) throw failure()
    const markerPath = join(base.info.workspace, MARKER), marker = original?.marker ?? readPinned(markerPath)
    const needsMarker = !relocation?.phase || relocation.phase === 'moved'
    const files = readActorFiles(folder, actorProof), actor = decodeActor(id, nonce, ns.id, files)
    const evidence = original ?? Object.freeze({ marker, claim: claimFile, actorDirectory: actorProof, files, entry: captureEntryEvidence(id) })
    const hash = createHash('sha256').update(`${claimFile.bytes.length}:`).update(claimFile.bytes)
    for (const [name, file] of files) hash.update(`${name.length}:`).update(name).update(`${file.bytes.length}:`).update(file.bytes)
    const pin = Object.freeze({ id, nonce, base: base.pin, activityDigest: base.activityDigest, evidenceDigest: hash.digest('hex'), claim: fileIdentity(claimFile.proof),
      actorDirectory: actorProof, files: Object.freeze([...files].map(([name, file]) => Object.freeze({ name, file: fileIdentity(file.proof) }))) })
    const assertCurrent = () => guarded(() => {
      base.assertCurrent(); assertEntryEvidence(id, evidence.entry); exactFile(path, evidence.claim)
      if (needsMarker) exactFile(markerPath, marker)
      const current = readActorFiles(folder, evidence.actorDirectory)
      if (current.size !== evidence.files.size || [...evidence.files].some(([name, file]) => !current.get(name)?.bytes.equals(file.bytes) || !sameFile(current.get(name)!.proof, file.proof))) throw failure()
      exactFile(path, evidence.claim)
      if (needsMarker) exactFile(markerPath, marker)
      base.assertCurrent(); assertEntryEvidence(id, evidence.entry)
    })
    assertCurrent()
    const inspected = Object.freeze({ info: base.info, claimantPid: row.claimantPid as number, actor, pin, assertCurrent })
    if (!relocation) admissionSnapshots.set(inspected, evidence)
    return inspected
  })
  const recoveryPlacement = (original: UserRaycastBuildRecoveryAdmission, placement: UserRaycastBuildRecoveryPlacement) => {
    const evidence = admissionSnapshots.get(original)
    if (!evidence || original.actor.phase !== 'running') throw failure()
    const row = record(placement, ['parent', 'proof'])
    if (typeof row.parent !== 'string' || row.parent.length > 4_096 || row.parent.includes('\0') || !isAbsolute(row.parent) || resolve(row.parent) !== row.parent) throw failure()
    const location = Object.freeze({ parent: row.parent, proof: identity(row.proof), actorId: original.actor.id })
    if (location.parent !== join(dirname(original.info.workspace), `tockteam-raycast-quarantine-v1-${original.info.id}-${original.actor.id}`)
      || location.proof.dev !== original.pin.base.root.dev) throw failure()
    return { evidence, location }
  }
  const relocatedAdmission = (original: UserRaycastBuildRecoveryAdmission, location: Relocation, evidence: AdmissionEvidence) => {
    const inspected = inspectRecoveryActor(original.info.id, original.pin.nonce, location, evidence)
    if (JSON.stringify(inspected.pin) !== JSON.stringify(original.pin) || inspected.claimantPid !== original.claimantPid) throw failure()
    inspected.assertCurrent()
    return inspected
  }
  return Object.freeze({
    create(value: UserRaycastBuildWorkspaceSource): UserRaycastBuildWorkspaceLease {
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
        const expectedFiles = new Map<string, Buffer>()
        const current = (allowReleased = false, coordination?: Coordination) => {
          noClaim(id, coordination)
          const inspected = inspectActivity(id, expectedRecord)
          if (!inspected.files || !equalFiles(inspected.files, expectedFiles) || !allowReleased && inspected.value.state === 'released') throw failure()
          noClaim(id, coordination)
          return inspected.value
        }
        const append = (name: string, value: unknown) => coordinate(id, coordination => {
          current(false, coordination)
          write(join(entry, name), value, entry, entryProof)
          expectedFiles.set(name, Buffer.from(`${JSON.stringify(value)}\n`))
          current(true, coordination)
        })
        current()
        return Object.freeze({ id, workspace: info.workspace, assertCurrent: () => { current() },
          beginTool: (stage: UserRaycastBuildToolStage) => {
            const value = current()
            if (!validStage(stage) || value.tools.length === 2 || value.tools.some(tool => tool.phase === 'pending' || tool.phase === 'running')) throw failure()
            const toolId = nextID(), index = value.tools.length + 1, prefix = `tool-${index}-`
            if (value.tools.some(tool => tool.id === toolId)) throw failure()
            const base = { version: 1, kind: 'tockteam-build-tool', namespace: ns.id, workspace: id, id: toolId, stage }
            append(`${prefix}intent.json`, { ...base, event: 'intent' })
            const selected = () => {
              const tool = current().tools[index - 1]
              if (!tool || tool.id !== toolId || tool.stage !== stage) throw failure()
              return tool
            }
            return Object.freeze({ id: toolId,
              spawned: (pid: number) => {
                if (!validPid(pid) || selected().phase !== 'pending') throw failure()
                append(`${prefix}started.json`, { ...base, event: 'started', pid, group: pid })
              },
              stopped: () => {
                const tool = selected()
                if (tool.phase === 'stopped') return
                if (tool.phase !== 'running') throw failure()
                append(`${prefix}stopped.json`, { ...base, event: 'stopped', pid: tool.pid, group: tool.group })
              },
              notStarted: () => {
                const tool = selected()
                if (tool.phase === 'not-started') return
                if (tool.phase !== 'pending') throw failure()
                append(`${prefix}not-started.json`, { ...base, event: 'not-started' })
              },
            })
          },
          release: () => {
            const value = current(true)
            if (value.state === 'released') return
            if (value.tools.some(tool => tool.phase === 'pending' || tool.phase === 'running')) throw failure()
            append('released.json', { version: 1, kind: 'tockteam-build-release', namespace: ns.id, workspace: id, tools: value.tools })
          },
        })
      } catch { throw failure() }
    },
    read: (id: string) => readOwned(id),
    inspect: (id: string) => inspectBase(id),
    inspectRecovery: (id: string) => inspectRecovery(id),
    inspectRecoveryActor: (id: string, nonce: string) => inspectRecoveryActor(id, nonce),
    inspectMovedRecoveryActor: (original: UserRaycastBuildRecoveryAdmission, placement: UserRaycastBuildRecoveryPlacement): UserRaycastBuildRecoveryAdmission => guarded(() => {
      const { evidence, location } = recoveryPlacement(original, placement)
      return relocatedAdmission(original, location, evidence)
    }),
    beginRecoveryRemoval: (original: UserRaycastBuildRecoveryAdmission, placement: UserRaycastBuildRecoveryPlacement): UserRaycastBuildRemovalInspection => guarded(() => {
      const { evidence, location } = recoveryPlacement(original, placement)
      type Phase = 'original' | RootPhase | 'marker-ready'
      let phase: Phase = 'original'
      // Retain only assertion closures and expected bytes. Every call still rereads current custody and contents.
      const inspections = new Map<RootPhase, UserRaycastBuildRecoveryAdmission>()
      const inspectAt = (selected: RootPhase) => {
        let inspected = inspections.get(selected)
        if (!inspected) {
          inspected = relocatedAdmission(original, Object.freeze({ ...location, phase: selected }), evidence)
          inspections.set(selected, inspected)
        }
        inspected.assertCurrent()
        return inspected
      }
      const assertOriginal = () => {
        if (phase !== 'original') throw failure()
        original.assertCurrent(); directory(location.parent, true, location.proof); members(location.parent, [])
        original.assertCurrent(); directory(location.parent, true, location.proof); members(location.parent, [])
      }
      const moved = () => inspectAt('moved')
      const markerReady = () => {
        const inspected = moved(), root = inspected.info.workspace, path = join(root, MARKER)
        directory(root, true, original.pin.base.root); members(root, [MARKER]); exactFile(path, evidence.marker)
        inspected.assertCurrent(); directory(root, true, original.pin.base.root); members(root, [MARKER]); exactFile(path, evidence.marker)
        return Object.freeze({ path, proof: fileIdentity(evidence.marker.proof) })
      }
      const check = (selected: RootPhase) => { inspectAt(selected) }
      const advance = <T>(from: Phase, to: Phase, verify: () => T): T => {
        if (phase !== from && phase !== to) throw failure()
        const result = verify(); phase = to; return result
      }
      assertOriginal()
      return Object.freeze({
        assertOriginal: () => guarded(assertOriginal),
        moved: () => guarded(() => advance('original', 'moved', moved)),
        markerReady: () => guarded(() => advance('moved', 'marker-ready', markerReady)),
        empty: () => guarded(() => advance('marker-ready', 'empty', () => check('empty'))),
        rootRemoved: () => guarded(() => advance('empty', 'root-removed', () => check('root-removed'))),
        parentRemoved: () => guarded(() => advance('root-removed', 'parent-removed', () => check('parent-removed'))),
        assertCurrent: () => guarded(() => {
          if (phase === 'original') assertOriginal()
          else if (phase === 'marker-ready') markerReady()
          else check(phase)
        }),
      })
    }),
    claimRecovery(snapshot: UserRaycastBuildRecoveryInspection): UserRaycastBuildRecoveryClaim {
      if (!snapshot || !recoverySnapshots.has(snapshot) || snapshot.activity.state === 'unknown'
        || snapshot.activity.tools.some(tool => tool.phase === 'pending')) throw failure()
      try {
        const id = snapshot.info.id
        return coordinate(id, coordination => {
          snapshot.assertCurrent(); noClaim(id, coordination)
          const ns = loadNamespace(false), nonce = nextID(), createdAt = now(), path = claimPath(id)
          if (!Number.isSafeInteger(createdAt) || createdAt < 0) throw failure()
          // Retain original entry evidence while the source still exists. Terminal checks must not adopt a later entry.
          const entryEvidence = captureEntryEvidence(id), originalRecord = entryEvidence.record
          const markerPath = join(snapshot.info.workspace, MARKER), originalMarker = readPinned(markerPath)
          const entryCurrent = () => assertEntryEvidence(id, entryEvidence)
          snapshot.assertCurrent(); entryCurrent()
          const actorDirectory = actorPath(id)
          createUserRaycastDirectory(actorDirectory)
          const actorProof = directory(actorDirectory, true)
          const metadata = { version: 2, kind: 'tockteam-build-recovery-claim', namespace: ns.id, workspace: id, nonce, claimantPid: ownerPid,
            createdAt, pin: snapshot.pin, activityDigest: snapshot.activityDigest, actorDirectory: actorProof }
          const bytes = Buffer.from(`${JSON.stringify(metadata)}\n`), proof = write(path, metadata, registryRoot, ns.root)
          let state: 'active' | 'retiring' | 'removed' | 'canceled' = 'active', actorRemoved = false
          let entryPhase: 'untouched' | 'retiring' | 'removed' | 'complete' = 'untouched'
          const entryDirectory = join(entriesRoot, id), remainingEntryFiles = new Map(entryEvidence.files)
          type Actor = { id: string; phase: 'pending' | 'not-started' } | { id: string; phase: 'running' | 'stopped'; pid: number }
          let actor: Actor | undefined
          const actorFiles = new Map<string, OwnedFile>()
          const exactClaim = () => {
            loadNamespace(false)
            exactFile(path, { bytes, proof }); loadNamespace(false)
          }
          const exactActor = () => {
            loadNamespace(false); directory(actorDirectory, true, actorProof)
            const dir = opendirSync(actorDirectory), names: string[] = []
            try {
              for (let row = dir.readSync(); row; row = dir.readSync()) {
                if (names.length === 4 || !/^(?:intent|started|stopped|not-started)\.json$/u.test(row.name)) throw failure()
                names.push(row.name)
              }
            } finally { dir.closeSync() }
            if (names.length !== actorFiles.size) throw failure()
            for (const name of names) {
              const file = actorFiles.get(name)
              if (!file) throw failure()
              exactFile(join(actorDirectory, name), file)
            }
            directory(actorDirectory, true, actorProof); loadNamespace(false)
          }
          const metadataCurrent = () => {
            if (state !== 'active') throw failure()
            exactClaim(); exactActor(); exactClaim()
          }
          const fullCurrent = () => {
            if (state !== 'active' || entryPhase !== 'untouched') throw failure()
            snapshot.assertCurrent(); exactFile(markerPath, originalMarker); metadataCurrent(); exactFile(markerPath, originalMarker); snapshot.assertCurrent()
          }
          const removedPlacement = () => {
            if (actor?.phase !== 'stopped' || realpathSync(originalRecord.temporaryRoot) !== originalRecord.temporaryRoot) throw failure()
            directory(originalRecord.temporaryRoot, false, originalRecord.parent)
            absent(snapshot.info.workspace)
            absent(join(originalRecord.temporaryRoot, `tockteam-raycast-quarantine-v1-${id}-${actor.id}`))
          }
          const retiredEntryCurrent = () => {
            loadNamespace(false); removedPlacement(); absent(entryDirectory)
            loadNamespace(false); removedPlacement(); absent(entryDirectory)
          }
          const appendActor = (name: string, value: unknown, coordination: Coordination) => {
            checkCoordination(id, coordination); metadataCurrent()
            const proof = write(join(actorDirectory, name), value, actorDirectory, actorProof)
            actorFiles.set(name, { bytes: Buffer.from(`${JSON.stringify(value)}\n`), proof })
            metadataCurrent()
          }
          const coordinateActiveClaim = <T>(work: (coordination: Coordination) => T): T => guarded(() => {
            if (state !== 'active' || entryPhase !== 'untouched') throw failure()
            return coordinate(id, work)
          })
          const claim: UserRaycastBuildRecoveryClaim = Object.freeze({ id, nonce,
            assertCurrent: () => guarded(fullCurrent),
            assertUnmoved: () => guarded(() => {
              if (state !== 'active' || actor?.phase !== 'stopped') throw failure()
              const holding = join(originalRecord.temporaryRoot, `tockteam-raycast-quarantine-v1-${id}-${actor.id}`)
              fullCurrent(); entryCurrent(); absent(holding)
              fullCurrent(); entryCurrent(); absent(holding)
            }),
            // The owner calls this only after a fixed-worker success reply and exact-child closure/stopped acknowledgement.
            assertRemoved: () => guarded(() => {
              if (state !== 'active' || entryPhase !== 'untouched' || actor?.phase !== 'stopped') throw failure()
              metadataCurrent(); entryCurrent(); removedPlacement()
              entryCurrent(); metadataCurrent(); removedPlacement()
            }),
            beginActor: () => coordinateActiveClaim(coordination => {
              fullCurrent()
              if (actor) throw failure()
              const actorId = nextID(), base = { version: 1, kind: 'tockteam-build-recovery-actor', namespace: ns.id, workspace: id, claim: nonce, id: actorId }
              appendActor('intent.json', { ...base, event: 'intent' }, coordination)
              actor = { id: actorId, phase: 'pending' }
              const selected = () => {
                metadataCurrent()
                if (!actor || actor.id !== actorId) throw failure()
                return actor
              }
              return Object.freeze({ id: actorId,
                spawned: (pid: number) => coordinateActiveClaim(coordination => {
                  fullCurrent()
                  if (!validPid(pid) || selected().phase !== 'pending') throw failure()
                  appendActor('started.json', { ...base, event: 'started', pid }, coordination)
                  actor = { id: actorId, phase: 'running', pid }
                }),
                // The Host must prove exact-child closure (or definitive no-spawn) before these acknowledgements.
                stopped: () => coordinateActiveClaim(coordination => {
                  const value = selected()
                  if (value.phase === 'stopped') return
                  if (value.phase !== 'running') throw failure()
                  appendActor('stopped.json', { ...base, event: 'stopped', pid: value.pid }, coordination)
                  actor = { ...value, phase: 'stopped' }
                }),
                notStarted: () => coordinateActiveClaim(coordination => {
                  const value = selected()
                  if (value.phase === 'not-started') return
                  if (value.phase !== 'pending') throw failure()
                  appendActor('not-started.json', { ...base, event: 'not-started' }, coordination)
                  actor = { id: actorId, phase: 'not-started' }
                }),
              })
            }),
            // Host-only: call after a correlated removed reply, exact-child close and assertRemoved().
            retireRemoved: () => guarded(() => {
              if (state === 'canceled') {
                if (entryPhase === 'complete') return
                throw failure()
              }
              if (entryPhase === 'untouched') {
                claim.assertRemoved()
                entryPhase = 'retiring'
              }
              if (entryPhase !== 'complete') {
                if (state !== 'active') throw failure()
                coordinate(id, coordination => {
                  const current = () => {
                    checkCoordination(id, coordination); metadataCurrent(); removedPlacement()
                    if (entryPhase === 'retiring') assertEntryFiles(id, originalRecord, remainingEntryFiles)
                    else if (entryPhase === 'removed') absent(entryDirectory)
                    else throw failure()
                    metadataCurrent(); removedPlacement(); checkCoordination(id, coordination)
                  }
                  current()
                  if (entryPhase === 'retiring') {
                    // A successful unlink updates private progress before its fallible durability acknowledgement.
                    syncDirectory(entryDirectory, originalRecord.entry); current()
                    const names = [...remainingEntryFiles.keys()].filter(name => name !== 'identity.json').sort()
                    if (remainingEntryFiles.has('identity.json')) names.push('identity.json')
                    for (const name of names) {
                      current(); exactFile(join(entryDirectory, name), remainingEntryFiles.get(name)!)
                      unlinkSync(join(entryDirectory, name)); remainingEntryFiles.delete(name)
                      syncDirectory(entryDirectory, originalRecord.entry)
                    }
                    current(); rmdirSync(entryDirectory); entryPhase = 'removed'
                  }
                  current(); syncDirectory(entriesRoot, ns.entries); current(); entryPhase = 'complete'
                })
              }
              claim.cancel()
            }),
            cancel: () => guarded(() => {
              if (state === 'canceled') return
              if (entryPhase !== 'untouched' && entryPhase !== 'complete') throw failure()
              const currentClaim = () => {
                exactClaim()
                if (entryPhase === 'complete') retiredEntryCurrent()
              }
              // Retire only exact known metadata, retaining the claim fence until its actor directory is gone.
              coordinate(id, coordination => {
                if (entryPhase === 'complete') retiredEntryCurrent()
                if (state === 'active') {
                  metadataCurrent()
                  if (actor?.phase === 'pending' || actor?.phase === 'running') throw failure()
                  state = 'retiring'
                }
                if (state === 'retiring') {
                  currentClaim()
                  if (!actorRemoved) {
                    exactActor()
                    for (const [name, file] of actorFiles) {
                      checkCoordination(id, coordination); currentClaim(); exactActor()
                      exactFile(join(actorDirectory, name), file)
                      unlinkSync(join(actorDirectory, name)); actorFiles.delete(name)
                    }
                    currentClaim(); exactActor(); checkCoordination(id, coordination)
                    rmdirSync(actorDirectory); actorRemoved = true
                  }
                  // Never adopt or remove a directory recreated after our own successful rmdir.
                  try { lstatSync(actorDirectory); throw failure() }
                  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw failure() }
                  currentClaim(); checkCoordination(id, coordination)
                  unlinkSync(path); state = 'removed'
                }
                // A failed durability acknowledgement can retry the sync without unlinking a newer claim.
                syncDirectory(registryRoot, ns.root)
              })
              state = 'canceled'
            }),
          })
          claim.assertCurrent(); entryCurrent()
          return claim
        })
      } catch { throw failure() }
    },
    readActivity: (id: string) => inspectActivity(id).value,
    async list(options: Readonly<{ after?: string | undefined; limit?: number | undefined; signal?: AbortSignal | undefined }> = {}): Promise<UserRaycastBuildInventoryPage> {
      const { after, limit = 64, signal } = options
      if (after !== undefined && (typeof after !== 'string' || after.length !== 32 || !ID.test(after))
        || !Number.isInteger(limit) || limit < 1 || limit > 128) throw failure()
      const canceled = () => { if (signal?.aborted) throw Error('Build storage inspection was canceled') }
      const page = (state: UserRaycastBuildInventoryPage['state'], entries: UserRaycastBuildInventoryEntry[] = [], unknownEntries = 0, truncated = false, next?: string): UserRaycastBuildInventoryPage =>
        Object.freeze({ state, entries: Object.freeze(entries), unknownEntries, truncated, ...(next ? { next } : {}) })
      canceled()
      try {
        checkParent()
        try { lstatSync(registryRoot) }
        catch (error) {
          if ((error as NodeJS.ErrnoException).code === 'ENOENT' && !captured) return page('missing')
          throw error
        }
        const ns = loadNamespace(false), names: string[] = []
        let unknownEntries = 0, truncated = false
        const dir = opendirSync(entriesRoot)
        try {
          let count = 0
          for (let row = dir.readSync(); row; row = dir.readSync()) {
            if (count++ === 2_048) { truncated = true; break }
            if (row.name.length === 32 && ID.test(row.name)) names.push(row.name)
            else unknownEntries++
          }
        } finally { dir.closeSync() }
        directory(entriesRoot, true, ns.entries); loadNamespace(false)
        const ids = names.sort().filter(id => after === undefined || id > after), entries: UserRaycastBuildInventoryEntry[] = []
        for (const id of ids.slice(0, limit)) {
          await yieldToLoop(); canceled(); loadNamespace(false)
          try {
            readOwned(id)
            const expectedRecord = read(join(entriesRoot, id, 'identity.json'))
            const info = readOwned(id, expectedRecord), activity = inspectActivity(id, expectedRecord).value
            // A row's activity and display metadata must use the same complete ownership record.
            readOwned(id, expectedRecord)
            entries.push(Object.freeze({ id, state: 'known', info, activity }))
          } catch { entries.push(Object.freeze({ id, state: 'unknown' })) }
        }
        canceled(); loadNamespace(false)
        return page('available', entries, unknownEntries, truncated, ids.length > limit ? entries.at(-1)?.id : undefined)
      } catch {
        canceled()
        return page('unavailable')
      }
    },
  })
}
