import { createHash, randomUUID } from 'node:crypto'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, opendirSync, readSync, unlinkSync, writeSync, type Stats } from 'node:fs'
import { dirname, join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { readBoundedRegularFile } from './trusted-raycast-bounded-file.ts'
import { directoryIdentity } from './user-raycast-owned-directory.ts'
import type { UserRaycastCacheLocators } from './user-raycast-install.ts'

const MIB = 1024 * 1024, CAPACITY = 10 * MIB, RECORD_SIZE = 65536, COPY_SIZE = 32764
const HASH = /^[a-f0-9]{64}$/, UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
const SLOT = /^[01]:[a-f0-9]{64}$/
const hash = (value: string | Buffer): string => createHash('sha256').update(value).digest('hex')
const nameHash = (value: string): string => hash(JSON.stringify(value))
const DEFAULT_HASH = nameHash('')
const SCHEMA = [
  'blobs(id TEXT PRIMARY KEY, data TEXT NOT NULL)',
  'directories(slot TEXT PRIMARY KEY, data TEXT NOT NULL)',
  'entries(slot TEXT NOT NULL, key_hash TEXT NOT NULL, key_json TEXT NOT NULL, blob_id TEXT NOT NULL, charge INTEGER NOT NULL, sequence INTEGER NOT NULL, PRIMARY KEY(slot,key_hash))',
  'masks(slot TEXT NOT NULL, key_hash TEXT NOT NULL, PRIMARY KEY(slot,key_hash))',
  'meta(cache_id TEXT NOT NULL, generation INTEGER NOT NULL, operation_id TEXT NOT NULL, clock INTEGER NOT NULL)',
  'previous(slot TEXT NOT NULL, key_hash TEXT NOT NULL, key_json TEXT NOT NULL, blob_id TEXT NOT NULL, charge INTEGER NOT NULL, sequence INTEGER NOT NULL, PRIMARY KEY(slot,key_hash))',
  'slots(slot TEXT PRIMARY KEY, cleared INTEGER NOT NULL)',
].map(table => `CREATE TABLE ${table}`)
type Identity = { dev: number; ino: number; mode: number; nlink: number }
type Blob = Identity & { id: string; slot: string; bytes: number; sha256: string; creationToken: string; mtimeMs: number; ctimeMs: number }
type Directory = { slot: string; creationToken: string; identity: Identity | null }
type Candidate = { id: string; slot: string; bytes: number; sha256: string; creationToken: string; identity: Identity | null }
type Body = { operation: { generation: number; id: string; phase: 'intent' | 'identity' | 'payload' | 'cleanup' } | null; directories: Directory[]; candidate: Candidate | null; cleanup: Blob[] }
type RecordCopy = { version: 1; cacheId: string; sequence: number; body: Body; sha256: string }
type Selected = { record: RecordCopy; index: number; healthy: boolean }
type Owner = { version: 1; extensionId: string; cacheId: string; root: Identity; database: Identity; journal: Identity; allocation: Identity; ancestors: UserRaycastCacheLocators['ancestors'] }
type Entry = { slot: string; key_hash: string; key_json: string; blob_id: string; charge: number; sequence: number }
type Meta = { cache_id: string; generation: number; operation_id: string; clock: number }
type State = { meta: Meta; entries: Entry[]; previous: Entry[]; blobs: Blob[]; directories: Directory[]; slots: Array<{ slot: string; cleared: number }>; masks: Array<{ slot: string; key_hash: string }> }
const oldestFirst = (left: Entry, right: Entry): number => left.sequence - right.sequence || Buffer.compare(Buffer.from(left.slot + left.key_hash), Buffer.from(right.slot + right.key_hash))
function metadataBudget(current: State): void {
  if (Buffer.byteLength(JSON.stringify({ ...current, previous: [] })) > 512 * 1024 || Buffer.byteLength(JSON.stringify(current.previous)) > 512 * 1024) throw new Error('Cache metadata limit exceeded')
}
type Subscriber = (key: string | undefined, data: string | undefined) => void
const subscribers = new Map<string, Map<string, Set<Subscriber>>>()
const emptyBody = (): Body => ({ operation: null, directories: [], candidate: null, cleanup: [] })
const exact = (value: unknown, fields: string): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === fields
const integer = (value: unknown, minimum = 0): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= minimum
const identity = (stat: Stats): Identity => ({ dev: stat.dev, ino: stat.ino, mode: stat.mode, nlink: stat.nlink })
const identityValid = (value: unknown, mode: number): value is Identity => exact(value, 'dev,ino,mode,nlink') && integer(value.dev, 1) && integer(value.ino, 1) && value.mode === mode && integer(value.nlink, 1) && (mode !== 0o100600 || value.nlink === 1)
const same = (left: Identity, right: Identity): boolean => left.dev === right.dev && left.ino === right.ino && left.mode === right.mode && (left.mode !== 0o100600 || right.nlink === 1)
const fail = (message = 'Unexpected ownership or bookkeeping'): never => { throw new Error(`Cache Needs Owner: ${message}`) }
const contention = (): never => { throw new Error('Cache Busy: allocation publication changed; retry the call') }
function present(path: string): Stats | undefined {
  try { return lstatSync(path) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined; throw error }
}
function writeAll(fd: number, bytes: Buffer, position = 0): void {
  let offset = 0
  while (offset < bytes.length) { const count = writeSync(fd, bytes, offset, bytes.length - offset, position + offset); if (!count) throw new Error('Cache write made no progress'); offset += count }
}
function syncDirectory(path: string): void {
  const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW)
  try { fsyncSync(fd) } finally { closeSync(fd) }
}
function file(path: string, expected: Identity, maximum: number, run?: (fd: number) => void, writable = false): Stats {
  const before = present(path)
  if (!before?.isFile() || !same(expected, identity(before)) || before.size > maximum) fail('File identity, mode, link count or size changed')
  const fd = openSync(path, (writable ? constants.O_RDWR : constants.O_RDONLY) | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const opened = fstatSync(fd)
    if (!opened.isFile() || !same(expected, identity(opened)) || opened.size > maximum) fail('File changed during admission')
    run?.(fd)
    const after = lstatSync(path), current = fstatSync(fd)
    if (!after.isFile() || !same(expected, identity(after)) || !same(expected, identity(current)) || after.size > maximum || current.size > maximum) fail('File changed during access')
    return current
  } finally { closeSync(fd) }
}
function bodyValid(value: unknown): value is Body {
  if (!exact(value, 'candidate,cleanup,directories,operation') || !Array.isArray(value.cleanup) || value.cleanup.length > 64 || !value.cleanup.every(blobValid)
    || !Array.isArray(value.directories) || value.directories.length > 2 || !value.directories.every(directoryValid)) return false
  const operation = value.operation, candidate = value.candidate
  if (operation !== null && (!exact(operation, 'generation,id,phase') || !integer(operation.generation, 1) || !UUID.test(String(operation.id)) || !['intent', 'identity', 'payload', 'cleanup'].includes(String(operation.phase)))) return false
  if (candidate !== null && (!exact(candidate, 'bytes,creationToken,id,identity,sha256,slot') || !UUID.test(String(candidate.id)) || !SLOT.test(String(candidate.slot))
    || !UUID.test(String(candidate.creationToken)) || !integer(candidate.bytes) || candidate.bytes > CAPACITY || !HASH.test(String(candidate.sha256)) || candidate.identity !== null && !identityValid(candidate.identity, 0o100600))) return false
  return operation !== null || candidate === null && value.directories.length === 0 && value.cleanup.length === 0
}
function directoryValid(value: unknown): value is Directory {
  return exact(value, 'creationToken,identity,slot') && (value.slot === 'custom' || SLOT.test(String(value.slot))) && UUID.test(String(value.creationToken)) && (value.identity === null || identityValid(value.identity, 0o40700))
}
function blobValid(value: unknown): value is Blob {
  return exact(value, 'bytes,creationToken,ctimeMs,dev,id,ino,mode,mtimeMs,nlink,sha256,slot') && UUID.test(String(value.id)) && SLOT.test(String(value.slot)) && integer(value.bytes) && value.bytes <= CAPACITY
    && HASH.test(String(value.sha256)) && UUID.test(String(value.creationToken)) && identityValid({ dev: value.dev, ino: value.ino, mode: value.mode, nlink: value.nlink }, 0o100600)
    && typeof value.mtimeMs === 'number' && Number.isFinite(value.mtimeMs) && value.mtimeMs >= 0 && typeof value.ctimeMs === 'number' && Number.isFinite(value.ctimeMs) && value.ctimeMs >= 0
}
function bank(cacheId: string, sequence: number, body: Body): Buffer {
  if (!UUID.test(cacheId) || !integer(sequence) || !bodyValid(body)) fail('Invalid allocation record')
  const base = { version: 1 as const, cacheId, sequence, body }, bytes = Buffer.from(JSON.stringify({ ...base, sha256: hash(JSON.stringify(base)) }))
  if (bytes.length > COPY_SIZE) throw new Error('Cache allocation record limit exceeded')
  const padded = Buffer.alloc(COPY_SIZE, 0x20); bytes.copy(padded); return padded
}
function frame(copy: Buffer): Buffer {
  const bytes = Buffer.alloc(RECORD_SIZE, 0x20)
  bytes.write('[\n'); copy.copy(bytes, 2); bytes.write(',\n', 32766); copy.copy(bytes, 32768); bytes.write('\n]\n\n', 65532)
  return bytes
}
function decode(bytes: Buffer, cacheId: string): RecordCopy | undefined {
  try {
    const value: unknown = JSON.parse(bytes.toString('utf8'))
    if (!exact(value, 'body,cacheId,sequence,sha256,version') || value.version !== 1 || value.cacheId !== cacheId || !integer(value.sequence) || !bodyValid(value.body) || !HASH.test(String(value.sha256))) return undefined
    const base = { version: 1, cacheId, sequence: value.sequence, body: value.body }
    return hash(JSON.stringify(base)) === value.sha256 ? value as RecordCopy : undefined
  } catch { return undefined }
}

/** Private Node-only Cache. SQLite publishes metadata; value files and legacy storage stay separate. */
export function createUserRaycastCache(locators: UserRaycastCacheLocators, legacyCache: (namespace?: string) => { get(key: string): string | undefined; readonly isEmpty: boolean; hasUnmasked(masked: ReadonlySet<string>): boolean }) {
  if (!locators || locators.root !== join(locators.supportPath, 'tockteam-cache-v1') || locators.ownershipReceipt !== join(dirname(locators.supportPath), `${locators.extensionId}.cache-owner.v1.json`)
    || !/^[a-z0-9][a-z0-9_-]{0,63}$/.test(locators.extensionId) || !Array.isArray(locators.ancestors) || Buffer.byteLength(JSON.stringify(locators)) > 32768) fail('Invalid approved locators')
  const paths = { db: join(locators.root, 'index.v1.sqlite'), journal: join(locators.root, 'index.v1.sqlite-journal'), allocation: join(locators.root, 'allocation.v1.json') }
  const directoryPath = (slot: string): string => {
    if (slot === 'custom') return join(locators.root, 'custom')
    if (!SLOT.test(slot)) return fail('Invalid namespace slot')
    return join(slot[0] === '1' ? join(locators.root, 'custom') : locators.root, slot.slice(2) === DEFAULT_HASH ? 'default' : `n-${slot.slice(2)}`)
  }
  const blobPath = (blob: Pick<Blob, 'id' | 'slot'>): string => {
    if (!UUID.test(blob.id) || !SLOT.test(blob.slot)) return fail('Invalid value identity')
    return join(directoryPath(blob.slot), `data-${blob.id}.json`)
  }
  const ancestors = (): void => {
    for (const expected of locators.ancestors) {
      const actual = lstatSync(expected.path)
      if (actual.dev !== expected.dev || actual.ino !== expected.ino) fail('Approved ancestry changed')
      if (actual.isSymbolicLink()) { if (process.platform !== 'darwin' || !['/var', '/tmp'].includes(expected.path)) fail('Ancestor link') }
      else directoryIdentity(expected.path, expected)
    }
  }
  let receiptIdentity: Identity | undefined
  const admit = (owner: Owner): void => {
    ancestors()
    const root = present(locators.root)
    if (!root?.isDirectory() || !same(owner.root, identity(root))) fail('Cache root identity or mode changed')
    directoryIdentity(locators.root, owner.root)
    // Closing ANY additional DB descriptor releases this process's SQLite/POSIX locks.
    // Node's native open owns the descriptor; only passive pre/post identity checks are safe here.
    const database = present(paths.db)
    if (!database?.isFile() || !same(owner.database, identity(database)) || database.size > 2 * MIB) fail('Database identity or bound changed')
    file(paths.journal, owner.journal, 3 * MIB)
    if (file(paths.allocation, owner.allocation, RECORD_SIZE).size !== RECORD_SIZE) fail('Allocation record size changed')
    if (receiptIdentity) file(locators.ownershipReceipt, receiptIdentity, 32768)
  }
  const owner = (): Owner | undefined => {
    ancestors()
    const root = present(locators.root), receipt = present(locators.ownershipReceipt)
    if (!root && !receipt) return undefined
    if (!root || !receipt?.isFile() || receipt.nlink !== 1 || receipt.mode !== 0o100600 || receipt.size > 32768) return fail('Missing or unreceipted cache root')
    if (receiptIdentity && !same(receiptIdentity, identity(receipt))) fail('Ownership receipt replaced')
    let value: unknown
    try { value = JSON.parse(readBoundedRegularFile(locators.ownershipReceipt, 32768)) }
    catch { return fail('Invalid ownership receipt bytes') }
    if (!exact(value, 'allocation,ancestors,cacheId,database,extensionId,journal,root,version') || value.version !== 1 || value.extensionId !== locators.extensionId || !UUID.test(String(value.cacheId))
      || JSON.stringify(value.ancestors) !== JSON.stringify(locators.ancestors) || !identityValid(value.root, 0o40700) || !identityValid(value.database, 0o100600) || !identityValid(value.journal, 0o100600) || !identityValid(value.allocation, 0o100600)) fail('Invalid ownership receipt')
    receiptIdentity ??= identity(receipt)
    admit(value as Owner); return value as Owner
  }
  const reviewedRuntime = (database: DatabaseSync): void => {
    if (process.versions.node !== '24.20.0' || database.prepare('SELECT sqlite_version() AS version').get()?.version !== '3.53.4'
      || !database.prepare('PRAGMA compile_options').all().some(row => row.compile_options === 'TEMP_STORE=1')) throw new Error('Cache requires the reviewed runtime')
  }
  const initialize = (): Owner => {
    const existing = owner(); if (existing) return existing
    const probe = new DatabaseSync(':memory:', { allowExtension: false, defensive: true, timeout: 250 })
    try { reviewedRuntime(probe) } finally { probe.close() }
    // Check the worst identity encoding BEFORE creating any reserved files.
    const maximum: Identity = { dev: Number.MAX_SAFE_INTEGER, ino: Number.MAX_SAFE_INTEGER, mode: 0o100600, nlink: 1 }
    const preview: Owner = { version: 1, extensionId: locators.extensionId, cacheId: randomUUID(), ancestors: locators.ancestors, root: { ...maximum, mode: 0o40700 }, database: maximum, journal: maximum, allocation: maximum }
    if (Buffer.byteLength(JSON.stringify(preview)) > 32768) throw new Error('Cache ownership receipt limit exceeded')
    mkdirSync(locators.root, { mode: 0o700 }); syncDirectory(locators.supportPath)
    const create = (path: string, bytes: Buffer = Buffer.alloc(0)): Identity => {
      const fd = openSync(path, constants.O_RDWR | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
      try { writeAll(fd, bytes); fsyncSync(fd); return identity(fstatSync(fd)) } finally { closeSync(fd) }
    }
    const result: Owner = { version: 1, extensionId: locators.extensionId, cacheId: preview.cacheId, ancestors: locators.ancestors,
      root: identity(lstatSync(locators.root)), database: create(paths.db), journal: create(paths.journal), allocation: create(paths.allocation, frame(bank(preview.cacheId, 0, emptyBody()))) }
    syncDirectory(locators.root); create(locators.ownershipReceipt, Buffer.from(JSON.stringify(result))); syncDirectory(dirname(locators.ownershipReceipt))
    return owner()!
  }
  const selected = (ownership: Owner): Selected => {
    const bytes = Buffer.alloc(RECORD_SIZE)
    file(paths.allocation, ownership.allocation, RECORD_SIZE, fd => {
      let offset = 0
      while (offset < bytes.length) { const count = readSync(fd, bytes, offset, bytes.length - offset, offset); if (!count) fail('Short allocation record'); offset += count }
    })
    if (bytes.subarray(0, 2).toString() !== '[\n' || bytes.subarray(32766, 32768).toString() !== ',\n' || bytes.subarray(65532).toString() !== '\n]\n\n') fail('Damaged allocation framing')
    const copies = [2, 32768].flatMap((offset, index) => { const record = decode(bytes.subarray(offset, offset + COPY_SIZE), ownership.cacheId); return record ? [{ record, index }] : [] })
    if (!copies.length) return fail('Damaged allocation copies')
    if (copies.length === 2 && copies[0]!.record.sequence === copies[1]!.record.sequence && copies[0]!.record.sha256 !== copies[1]!.record.sha256) fail('Conflicting allocation copies')
    copies.sort((a, b) => b.record.sequence - a.record.sequence || a.index - b.index)
    return { ...copies[0]!, healthy: copies.length === 2 }
  }
  const publish = (ownership: Owner, body: Body): void => {
    admit(ownership)
    const old = selected(ownership)
    if (!old.healthy) fail('Damaged copy is not automatically repaired')
    if (old.record.sequence === Number.MAX_SAFE_INTEGER) throw new Error('Cache allocation counter exhausted')
    const bytes = bank(ownership.cacheId, old.record.sequence + 1, body)
    file(paths.allocation, ownership.allocation, RECORD_SIZE, fd => { writeAll(fd, bytes, old.index === 0 ? 32768 : 2); fsyncSync(fd) }, true)
    const next = selected(ownership)
    if (!next.healthy || next.record.sequence !== old.record.sequence + 1 || JSON.stringify(next.record.body) !== JSON.stringify(body)) fail('Allocation publication changed')
  }
  const unchanged = (ownership: Owner, before: Selected): void => {
    const after = selected(ownership)
    if (after.record.sequence !== before.record.sequence || after.record.sha256 !== before.record.sha256 || after.healthy !== before.healthy) contention()
    if (!after.healthy) fail('Damaged allocation copy')
  }
  const open = (ownership: Owner, writable: boolean): DatabaseSync => {
    admit(ownership)
    const database = new DatabaseSync(paths.db, { readOnly: !writable, allowExtension: false, timeout: 250, defensive: true })
    try {
      reviewedRuntime(database); admit(ownership)
      if (Object.values(database.prepare('PRAGMA page_size').get()!)[0] !== 4096 || Number(Object.values(database.prepare('PRAGMA page_count').get()!)[0]) > 512) fail('Native page geometry changed')
      if (writable) {
        for (const [name, setting, expected] of [['journal_mode', 'TRUNCATE', 'truncate'], ['synchronous', 'FULL', 2], ['locking_mode', 'NORMAL', 'normal'], ['page_size', '4096', 4096], ['max_page_count', '512', 512], ['cache_spill', 'OFF', 0], ['cache_size', '-4096', -4096], ['temp_store', 'MEMORY', 2], ['busy_timeout', '250', 250]] as const) {
          database.exec(`PRAGMA ${name}=${setting}`)
          if (Object.values(database.prepare(`PRAGMA ${name}`).get()!)[0] !== expected) fail(`Required SQLite setting ${name} unavailable`)
          admit(ownership) // Early native recovery can remove the known journal; never recreate it.
        }
      }
      admit(ownership); return database
    } catch (error) { database.close(); throw error }
  }
  const schema = (database: DatabaseSync, ownership: Owner, writable: boolean): void => {
    const tables = database.prepare("SELECT name, sql FROM sqlite_schema WHERE name NOT LIKE 'sqlite_%' ORDER BY name").all()
    if (!tables.length) {
      if (!writable) throw new Error('Cache Needs Initialization')
      database.exec(SCHEMA.join(';'))
      database.prepare('INSERT INTO meta VALUES(?,0,?,0)').run(ownership.cacheId, ownership.cacheId)
    } else if (tables.length !== SCHEMA.length || tables.some((row, index) => row.sql !== SCHEMA[index])) fail('Unknown native schema')
  }
  const state = (database: DatabaseSync, ownership: Owner): State => {
    const metaRows = database.prepare('SELECT * FROM meta LIMIT 2').all() as Meta[]
    if (metaRows.length !== 1) return fail('Invalid cache metadata')
    const meta = metaRows[0]!
    if (!exact(meta, 'cache_id,clock,generation,operation_id') || meta.cache_id !== ownership.cacheId || !UUID.test(meta.operation_id) || !integer(meta.generation) || !integer(meta.clock)) fail('Invalid metadata counters')
    const entries = database.prepare('SELECT * FROM entries LIMIT 257').all() as Entry[], previous = database.prepare('SELECT * FROM previous LIMIT 257').all() as Entry[]
    const blobs = database.prepare('SELECT id,data FROM blobs LIMIT 514').all().map(row => {
      const blob = JSON.parse(String(row.data)) as Blob
      if (row.id !== blob.id) fail('Blob registry identity changed')
      return blob
    })
    const directories = database.prepare('SELECT slot,data FROM directories LIMIT 34').all().map(row => {
      const directory = JSON.parse(String(row.data)) as Directory
      if (row.slot !== directory.slot) fail('Directory registry identity changed')
      return directory
    })
    const slots = database.prepare('SELECT * FROM slots LIMIT 33').all() as State['slots'], masks = database.prepare('SELECT * FROM masks LIMIT 257').all() as State['masks']
    if (entries.length > 256 || previous.length > 256 || blobs.length > 513 || directories.length > 33 || slots.length > 32 || masks.length > 256 || !blobs.every(blobValid)
      || !directories.every(value => directoryValid(value) && value.identity !== null) || new Set(blobs.map(value => value.id)).size !== blobs.length || new Set(directories.map(value => value.slot)).size !== directories.length
      || !slots.every(value => exact(value, 'cleared,slot') && SLOT.test(value.slot) && [0, 1].includes(value.cleared)) || !masks.every(value => exact(value, 'key_hash,slot') && SLOT.test(value.slot) && HASH.test(value.key_hash))) fail('Invalid bounded bookkeeping')
    for (const entry of [...entries, ...previous]) {
      if (!exact(entry, 'blob_id,charge,key_hash,key_json,sequence,slot') || !SLOT.test(entry.slot) || !HASH.test(entry.key_hash) || !UUID.test(entry.blob_id) || !integer(entry.charge, 1) || !integer(entry.sequence, 1) || entry.sequence > meta.clock) fail('Invalid cache entry')
      const key: unknown = JSON.parse(entry.key_json)
      if (typeof key !== 'string' || !key.length || key.length > 128 || JSON.stringify(key) !== entry.key_json || nameHash(key) !== entry.key_hash || !blobs.some(blob => blob.id === entry.blob_id && blob.slot === entry.slot)) fail('Invalid cache reference')
    }
    const result = { meta, entries, previous, blobs, directories, slots, masks }
    metadataBudget(result); return result
  }
  const insertBlob = (database: DatabaseSync, blob: Blob): void => { database.prepare('INSERT OR REPLACE INTO blobs VALUES(?,?)').run(blob.id, JSON.stringify(blob)) }
  const insertDirectory = (database: DatabaseSync, directory: Directory): void => { database.prepare('INSERT OR REPLACE INTO directories VALUES(?,?)').run(directory.slot, JSON.stringify(directory)) }
  const readBytes = (path: string, expected: Identity, size: number): Buffer => {
    if (!integer(size) || size > CAPACITY) fail('Invalid value byte bound')
    const bytes = Buffer.alloc(size)
    file(path, expected, size, fd => {
      let offset = 0
      while (offset < size) { const count = readSync(fd, bytes, offset, size - offset, offset); if (!count) fail('Short value file'); offset += count }
    })
    return bytes
  }
  const readBlob = (blob: Blob, payload = false): string => {
    const path = blobPath(blob), current = file(path, blob, CAPACITY)
    if (current.size !== blob.bytes || current.mtimeMs !== blob.mtimeMs || current.ctimeMs !== blob.ctimeMs) fail('Value bytes or timestamps changed')
    const bytes = readBytes(path, blob, blob.bytes)
    if (hash(bytes) !== blob.sha256) fail('Value checksum changed')
    file(path, blob, CAPACITY)
    if (!payload) return bytes.toString('utf8')
    const value: unknown = JSON.parse(bytes.toString('utf8'))
    if (typeof value !== 'string' || !Buffer.from(JSON.stringify(value)).equals(bytes)) fail('Invalid exact-string payload')
    return value as string
  }
  const inventory = (ownership: Owner, current: State, allocation: Selected): void => {
    const body = allocation.record.body, operation = body.operation
    if (!allocation.healthy) fail('Damaged allocation copy')
    if (operation && !(current.meta.generation === operation.generation && current.meta.operation_id === operation.id || current.meta.generation === operation.generation - 1)) fail('Unclassifiable pending operation')
    const referenced = new Set([...current.entries, ...current.previous].map(entry => entry.blob_id)), missing = new Set<string>()
    const directories = [...current.directories]
    for (const directory of body.directories) {
      const existing = present(directoryPath(directory.slot))
      if (directory.identity === null) { if (existing) fail('Unreceipted namespace creation'); continue }
      if (!existing || !same(directory.identity, identity(existing))) fail('Pending namespace identity changed')
      if (!directories.some(value => value.slot === directory.slot)) directories.push(directory)
    }
    for (const blob of current.blobs) {
      if (!present(blobPath(blob))) {
        if (referenced.has(blob.id) || !body.cleanup.some(value => JSON.stringify(value) === JSON.stringify(blob))) fail('Missing value has no cleanup proof')
        missing.add(blob.id)
      } else {
        const value = readBlob(blob, referenced.has(blob.id))
        for (const entry of [...current.entries, ...current.previous].filter(entry => entry.blob_id === blob.id)) {
          if (entry.charge !== Buffer.byteLength(JSON.parse(entry.key_json) as string) + Buffer.byteLength(value)) fail('Logical charge disagrees with the exact payload')
        }
      }
    }
    if (body.candidate && !current.blobs.some(value => value.id === body.candidate!.id)) {
      const candidate = body.candidate, actual = present(blobPath(candidate))
      if (candidate.identity === null) { if (actual) fail('Unreceipted candidate creation') }
      else {
        if (!actual || !same(candidate.identity, identity(actual)) || actual.size > candidate.bytes) fail('Pending candidate changed')
        if (operation?.phase === 'payload') {
          const bytes = readBytes(blobPath(candidate), candidate.identity!, candidate.bytes)
          if (actual!.size !== candidate.bytes || hash(bytes) !== candidate.sha256 || typeof JSON.parse(bytes.toString('utf8')) !== 'string') fail('Pending payload changed')
        }
      }
    }
    if (directories.length > 33 || directories.filter(value => value.slot !== 'custom').length > 32) throw new Error('Cache namespace directory limit exceeded')
    for (const directory of directories) {
      directoryIdentity(directoryPath(directory.slot), directory.identity!)
      if (!same(directory.identity!, identity(lstatSync(directoryPath(directory.slot))))) fail('Namespace directory mode changed')
    }
    const allowed = new Set([paths.db, paths.journal, paths.allocation, ...directories.map(value => directoryPath(value.slot)), ...current.blobs.filter(blob => !missing.has(blob.id)).map(blobPath)])
    if (body.candidate?.identity) allowed.add(blobPath(body.candidate))
    let count = 0
    for (const directory of [locators.root, ...directories.map(value => directoryPath(value.slot))]) {
      const stream = opendirSync(directory)
      try { for (let entry = stream.readSync(); entry !== null; entry = stream.readSync()) { if (++count > 550 || !allowed.has(join(directory, entry.name))) fail('Unexpected file or directory; nothing was adopted') } }
      finally { stream.closeSync() }
    }
    const actual = current.blobs.filter(blob => !missing.has(blob.id))
    if (body.candidate?.identity && !actual.some(value => value.id === body.candidate!.id)) {
      const candidate = body.candidate, stat = lstatSync(blobPath(candidate))
      actual.push({ ...candidate.identity!, id: candidate.id, slot: candidate.slot, bytes: stat.size, sha256: candidate.sha256, creationToken: candidate.creationToken, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs })
    }
    budgets(current.entries, current.previous, actual)
    unchanged(ownership, allocation); admit(ownership)
  }
  const budgets = (entries: Entry[], previous: Entry[], blobs: Blob[]): void => {
    const currentIds = new Set(entries.map(value => value.blob_id)), previousIds = new Set(previous.map(value => value.blob_id))
    const amounts = [0, 0, 0]
    for (const blob of blobs) { const category = currentIds.has(blob.id) ? 0 : previousIds.has(blob.id) ? 1 : 2; amounts[category]! += blob.bytes }
    if (amounts.some(bytes => bytes > CAPACITY) || blobs.length > 513 || entries.length > 256 || previous.length > 256 || entries.reduce((bytes, entry) => bytes + entry.charge, 0) > CAPACITY) throw new Error('Cache work or data reserve limit exceeded; retry after explicit cleanup')
  }
  const normalizeError = (error: unknown): never => {
    if (error instanceof SyntaxError) return fail('Malformed bookkeeping or payload JSON')
    const code = (error as { errcode?: number }).errcode
    if (code === 776) throw new Error('Cache Needs Recovery: read-only hot journal', { cause: error })
    if (code === 5 || code === 6) throw new Error('Cache Busy: native lock wait expired; retry the call', { cause: error })
    throw error
  }
  const transaction = <T>(ownership: Owner, writable: boolean, run: (database: DatabaseSync, current: State, allocation: Selected) => T): T => {
    let database: DatabaseSync | undefined, before: Meta | undefined, expected: Meta | undefined, attempted = false, known = false
    try {
      database = open(ownership, writable)
      database.exec(writable ? 'BEGIN IMMEDIATE' : 'BEGIN')
      schema(database, ownership, writable)
      const current = state(database, ownership), allocation = selected(ownership)
      before = current.meta
      try { inventory(ownership, current, allocation) }
      catch (error) { unchanged(ownership, allocation); throw error }
      const result = run(database, current, allocation)
      expected = state(database, ownership).meta
      attempted = true; database.exec('COMMIT'); known = true; admit(ownership)
      return result
    } catch (error) {
      try { database?.exec('ROLLBACK') } catch { /* Native failure may already have committed or rolled back; retain allocation proof. */ }
      if (database && writable && attempted && !known) {
        if (!before || !expected || expected.generation === before.generation) return fail('Uncertain native touch or bookkeeping commit; preserve its receipt')
        try {
          admit(ownership)
          const actual = state(database, ownership).meta
          if (actual.generation === expected.generation && actual.operation_id === expected.operation_id) known = true
          else if (actual.generation !== before.generation || actual.operation_id !== before.operation_id) fail('Indeterminate metadata commit')
        } catch (proofError) { throw new Error('Cache Needs Owner: metadata commit outcome could not be proved', { cause: proofError }) }
      }
      if (known && writable && expected && before && expected.generation !== before.generation) throw Object.assign(error instanceof Error ? error : new Error(String(error)), { committed: true })
      return normalizeError(error)
    } finally {
      try { database?.close() } catch (error) {
        if (known && writable && expected && before && expected.generation !== before.generation) throw Object.assign(error instanceof Error ? error : new Error(String(error)), { committed: true })
        throw error
      }
    }
  }
  const factory = (namespace = '', options: Readonly<{ capacity?: number; directory?: string }> = {}) => {
    if (typeof namespace !== 'string' || namespace.length > 128) throw new Error('Invalid Cache Namespace')
    const capacity = options.capacity ?? CAPACITY
    if (!integer(capacity, 1) || capacity > CAPACITY) throw new Error('Invalid Cache Capacity')
    const parent = options.directory ?? locators.root
    if (parent !== locators.root && parent !== join(locators.root, 'custom')) throw new Error('Invalid Cache Directory: only approved canonical cache parents are admitted')
    ancestors()
    const slot = `${parent === locators.root ? 0 : 1}:${nameHash(namespace)}`, directory = directoryPath(slot), legacy = parent === locators.root ? legacyCache(namespace) : undefined
    const keyOf = (key: string): string => { if (typeof key !== 'string' || !key.length || key.length > 128) throw new Error('Invalid Cache Key'); return nameHash(key) }
    const lookup = (current: State, key: string, keyHash: string): { entry?: Entry; value?: string } => {
      const entry = current.entries.find(value => value.slot === slot && value.key_hash === keyHash)
      if (entry) return { entry, value: readBlob(current.blobs.find(value => value.id === entry.blob_id)!, true) }
      const masked = current.slots.some(value => value.slot === slot && value.cleared === 1) || current.masks.some(value => value.slot === slot && value.key_hash === keyHash)
      const value = masked ? undefined : legacy?.get(key)
      return value === undefined ? {} : { value }
    }
    const read = (key: string): { entry?: Entry; value?: string } => {
      const keyHash = keyOf(key), ownership = owner()
      if (!ownership) { const value = legacy?.get(key); return value === undefined ? {} : { value } }
      return transaction(ownership, false, (_database, current) => lookup(current, key, keyHash))
    }
    const notify = (events: Array<{ slot: string; key?: string; value?: string }>): void => {
      const errors: unknown[] = [], rootListeners = subscribers.get(locators.root)
      for (const event of events) for (const listener of [...(rootListeners?.get(event.slot) ?? [])]) { try { listener(event.key, event.value) } catch (error) { errors.push(error) } }
      if (errors.length) throw Object.assign(new AggregateError(errors, 'Cache subscriber failed after commit'), { committed: true })
    }
    const finalize = (ownership: Owner, operationId: string): void => {
      transaction(ownership, true, (_database, _current, allocation) => {
        if (allocation.record.body.operation?.id === operationId) publish(ownership, emptyBody())
      })
    }
    const mutate = (kind: 'set' | 'remove' | 'clear', key?: string, value?: string, quiet = false): boolean => {
      const keyHash = kind === 'clear' ? undefined : keyOf(key!)
      if (kind === 'set' && typeof value !== 'string') throw new Error('Invalid Cache Value: expected a string')
      const encoded = value === undefined ? undefined : JSON.stringify(value)
      if (kind === 'set' && (Buffer.byteLength(key!) + Buffer.byteLength(value!) > capacity || Buffer.byteLength(encoded!) > CAPACITY)) throw new Error('Invalid Cache Value: requested entry exceeds its logical or encoded capacity')
      const ownership = initialize(), operationId = randomUUID(), events: Array<{ slot: string; key?: string; value?: string }> = []
      let committed = false, changed = false, cleanupOnly = false
      let settleOperation: string = operationId
      try {
        transaction(ownership, true, (database, current, allocation) => {
          const pending = allocation.record.body
          if (pending.operation) {
            const alreadyCommitted = current.meta.generation === pending.operation.generation && current.meta.operation_id === pending.operation.id
            if (alreadyCommitted) {
              if (pending.candidate && !current.blobs.some(blob => blob.id === pending.candidate!.id) || pending.directories.some(directory => !current.directories.some(value => value.slot === directory.slot))) fail('Committed allocation facts missing')
              // Its metadata pruning is already durable; settling this previous writer cannot lose rollback proof.
              publish(ownership, emptyBody())
            } else {
              // Aborted allocation/cleanup still needs its own metadata commit before its proof is settled.
              for (const cleaned of pending.cleanup) if (!present(blobPath(cleaned))) database.prepare('DELETE FROM blobs WHERE id=?').run(cleaned.id)
              for (const directory of pending.directories) if (directory.identity) insertDirectory(database, directory)
              if (pending.candidate?.identity && !current.blobs.some(blob => blob.id === pending.candidate!.id)) {
                const candidate = pending.candidate, stat = lstatSync(blobPath(candidate)), bytes = readBytes(blobPath(candidate), candidate.identity!, stat.size)
                insertBlob(database, { ...candidate.identity!, id: candidate.id, slot: candidate.slot, bytes: stat.size, sha256: hash(bytes), creationToken: candidate.creationToken, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs })
              }
              settleOperation = pending.operation.id; cleanupOnly = true; changed = false; return
            }
          }
          const old = key === undefined ? {} : lookup(current, key, keyHash!)
          changed = kind !== 'remove' || old.value !== undefined
          if (!changed) return
          if (current.meta.generation === Number.MAX_SAFE_INTEGER || kind === 'set' && current.meta.clock === Number.MAX_SAFE_INTEGER) throw new Error('Cache counter exhausted')
          const addMask = kind !== 'clear' && !current.slots.some(value => value.slot === slot && value.cleared === 1)
            && !current.masks.some(value => value.slot === slot && value.key_hash === keyHash) && legacy?.get(key!) !== undefined
          if (addMask && current.masks.length === 256) throw new Error('Cache legacy mask limit exceeded')
          const needed = (slot[0] === '1' && !current.directories.some(value => value.slot === 'custom') ? ['custom', slot] : [slot]).filter(id => !current.directories.some(value => value.slot === id))
          if (current.directories.length + needed.length > 33 || current.directories.filter(value => value.slot !== 'custom').length + needed.filter(id => id !== 'custom').length > 32
            || !current.slots.some(value => value.slot === slot) && current.slots.length === 32) throw new Error('Cache namespace slot limit exceeded')
          const body: Body = { operation: { generation: current.meta.generation + 1, id: operationId, phase: 'intent' }, directories: [], candidate: null, cleanup: [] }
          const referenced = new Set([...current.entries, ...current.previous].map(entry => entry.blob_id))
          const work = current.blobs.filter(blob => !referenced.has(blob.id))
          body.cleanup = work.slice(0, 64)
          const candidate: Candidate | null = kind === 'set' ? { id: randomUUID(), slot, bytes: Buffer.byteLength(encoded!), sha256: hash(encoded!), creationToken: randomUUID(), identity: null } : null
          body.candidate = candidate
          let next = current.entries.filter(entry => kind === 'clear' ? entry.slot !== slot : !(entry.slot === slot && entry.key_hash === keyHash))
          const victims: Entry[] = []
          if (kind === 'set') {
            const entry: Entry = { slot, key_hash: keyHash!, key_json: JSON.stringify(key), blob_id: candidate!.id, charge: Buffer.byteLength(key!) + Buffer.byteLength(value!), sequence: current.meta.clock + 1 }
            const ordered = next.toSorted(oldestFirst), encodedBytes = new Map(current.blobs.map(blob => [blob.id, blob.bytes]))
            const evict = (victim: Entry): void => {
              if (!next.includes(victim)) return
              next = next.filter(value => value !== victim); victims.push(victim)
            }
            // ponytail: scans are bounded to 256 entries; use running totals if that ceiling grows.
            for (const victim of ordered.filter(value => value.slot === slot)) {
              if (next.filter(value => value.slot === slot).reduce((bytes, value) => bytes + value.charge, entry.charge) <= capacity) break
              evict(victim)
            }
            for (const victim of ordered) {
              if (next.length < 256 && next.reduce((bytes, value) => bytes + value.charge, entry.charge) <= CAPACITY
                && [...new Set(next.map(value => value.blob_id))].reduce((bytes, id) => bytes + encodedBytes.get(id)!, candidate!.bytes) <= CAPACITY) break
              evict(victim)
            }
            next.push(entry)
          }
          const remaining = current.blobs.filter(blob => !body.cleanup.some(cleaned => cleaned.id === blob.id))
          const staged = candidate && work.length <= 64 ? [...remaining, { id: candidate.id, slot: candidate.slot, bytes: candidate.bytes, sha256: candidate.sha256, creationToken: candidate.creationToken, dev: 1, ino: 1, mode: 0o100600, nlink: 1, mtimeMs: 0, ctimeMs: 0 }] : remaining
          budgets(current.entries, current.previous, staged)
          if (work.length <= 64) {
            budgets(next, current.entries, staged)
            // Unknown creation facts use their largest admitted encoding; logical metadata is preflighted before any filesystem effect.
            const maximum: Identity = { dev: Number.MAX_SAFE_INTEGER, ino: Number.MAX_SAFE_INTEGER, mode: 0o100600, nlink: 1 }
            metadataBudget({ ...current, entries: next, previous: current.entries,
              meta: { ...current.meta, generation: body.operation!.generation, operation_id: operationId, clock: current.meta.clock + (candidate ? 1 : 0) },
              blobs: candidate ? [...remaining, { ...staged.at(-1)!, ...maximum, mtimeMs: Number.MAX_VALUE, ctimeMs: Number.MAX_VALUE }] : remaining,
              directories: [...current.directories, ...needed.map(slot => ({ slot, creationToken: operationId, identity: { ...maximum, mode: 0o40700, nlink: Number.MAX_SAFE_INTEGER } }))],
              slots: current.slots.some(value => value.slot === slot) ? current.slots.map(value => kind === 'clear' && value.slot === slot ? { ...value, cleared: 1 } : value) : [...current.slots, { slot, cleared: kind === 'clear' ? 1 : 0 }],
              masks: kind === 'clear' ? current.masks.filter(value => value.slot !== slot) : addMask ? [...current.masks, { slot, key_hash: keyHash! }] : current.masks,
            })
          } else body.candidate = null
          bank(ownership.cacheId, allocation.record.sequence + 1, body) // Bounds before the first unlink or allocation.
          publish(ownership, body)
          for (const blob of body.cleanup) { readBlob(blob); unlinkSync(blobPath(blob)); syncDirectory(directoryPath(blob.slot)); database.prepare('DELETE FROM blobs WHERE id=?').run(blob.id) }
          if (work.length > 64) { body.candidate = null; body.operation!.phase = 'cleanup'; publish(ownership, body); cleanupOnly = true; changed = false; return }
          for (const id of needed) {
            const directory: Directory = { slot: id, creationToken: randomUUID(), identity: null }; body.directories.push(directory); publish(ownership, body)
            mkdirSync(directoryPath(id), { mode: 0o700 }); syncDirectory(dirname(directoryPath(id)))
            directory.identity = identity(lstatSync(directoryPath(id))); publish(ownership, body); insertDirectory(database, directory)
          }
          if (candidate) {
            publish(ownership, body)
            const fd = openSync(blobPath(candidate), constants.O_RDWR | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
            try {
              fsyncSync(fd); syncDirectory(directory)
              candidate.identity = identity(fstatSync(fd)); body.operation!.phase = 'identity'; publish(ownership, body)
              writeAll(fd, Buffer.from(encoded!)); fsyncSync(fd)
            } finally { closeSync(fd) }
            syncDirectory(directory)
            const stat = lstatSync(blobPath(candidate))
            const blob: Blob = { ...candidate.identity!, id: candidate.id, slot, bytes: stat.size, sha256: candidate.sha256, creationToken: candidate.creationToken, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs }
            readBlob(blob, true); body.operation!.phase = 'payload'; publish(ownership, body); insertBlob(database, blob)
          }
          database.exec('DELETE FROM previous; INSERT INTO previous SELECT * FROM entries; DELETE FROM entries')
          const insert = database.prepare('INSERT INTO entries VALUES(?,?,?,?,?,?)')
          for (const entry of next) insert.run(entry.slot, entry.key_hash, entry.key_json, entry.blob_id, entry.charge, entry.sequence)
          database.prepare('INSERT OR IGNORE INTO slots VALUES(?,0)').run(slot)
          if (kind === 'clear') { database.prepare('UPDATE slots SET cleared=1 WHERE slot=?').run(slot); database.prepare('DELETE FROM masks WHERE slot=?').run(slot) }
          else if (addMask) database.prepare('INSERT OR IGNORE INTO masks VALUES(?,?)').run(slot, keyHash!)
          database.prepare('UPDATE meta SET generation=?, operation_id=?, clock=?').run(current.meta.generation + 1, operationId, current.meta.clock + (kind === 'set' ? 1 : 0))
          const final = state(database, ownership); inventory(ownership, final, selected(ownership))
          if (!quiet) events.push(...victims.toSorted(oldestFirst).map(entry => ({ slot: entry.slot, key: JSON.parse(entry.key_json) as string })), { slot, ...(key === undefined ? {} : { key }), ...(value === undefined ? {} : { value }) })
        })
        committed = changed
        if (changed || cleanupOnly) {
          // Never sample an unlocked record and finalize another writer's still-pending operation.
          finalize(ownership, settleOperation)
          if (cleanupOnly) throw new Error('Cache work cleanup completed; retry the explicit mutation')
        }
      } catch (error) {
        if (changed && error instanceof Error && 'committed' in error && error.committed === true) committed = true
        if (committed) {
          try { notify(events) } catch (subscriberError) { throw Object.assign(new AggregateError([error, subscriberError], 'Cache failed after commit'), { committed: true }) }
          throw Object.assign(error instanceof Error ? error : new Error(String(error)), { committed: true })
        }
        throw error
      }
      notify(events); return changed
    }
    return {
      storageDirectory: directory,
      get: (key: string): string | undefined => {
        const classified = read(key)
        if (!classified.entry) return classified.value
        const ownership = owner()!
        return transaction(ownership, true, (database, current) => {
          const latest = lookup(current, key, keyOf(key))
          if (!latest.entry) return latest.value
          if (current.meta.clock === Number.MAX_SAFE_INTEGER) throw new Error('Cache touch counter exhausted')
          database.prepare('UPDATE entries SET sequence=? WHERE slot=? AND key_hash=?').run(current.meta.clock + 1, slot, keyOf(key))
          database.prepare('UPDATE meta SET clock=?').run(current.meta.clock + 1)
          state(database, ownership); return latest.value
        })
      },
      has: (key: string): boolean => read(key).value !== undefined,
      get isEmpty(): boolean {
        const ownership = owner()
        if (!ownership) return legacy?.isEmpty ?? true
        return transaction(ownership, false, (_database, current) => {
          if (current.entries.some(entry => entry.slot === slot)) return false
          if (current.slots.some(value => value.slot === slot && value.cleared === 1)) return true
          return !(legacy?.hasUnmasked(new Set(current.masks.filter(value => value.slot === slot).map(value => value.key_hash))) ?? false)
        })
      },
      set: (key: string, value: string): void => { mutate('set', key, value) },
      remove: (key: string): boolean => mutate('remove', key),
      clear: (options?: { notifySubscribers: boolean }): void => {
        if (options !== undefined && (!exact(options, 'notifySubscribers') || typeof options.notifySubscribers !== 'boolean')) throw new Error('Invalid Cache clear options')
        mutate('clear', undefined, undefined, options?.notifySubscribers === false)
      },
      subscribe: (listener: Subscriber): (() => void) => {
        if (typeof listener !== 'function') throw new Error('Invalid Cache subscriber')
        const roots = subscribers.get(locators.root) ?? new Map<string, Set<Subscriber>>()
        const listeners = roots.get(slot) ?? new Set<Subscriber>()
        listeners.add(listener); roots.set(slot, listeners); subscribers.set(locators.root, roots)
        return () => { listeners.delete(listener); if (!listeners.size && roots.get(slot) === listeners) roots.delete(slot); if (!roots.size && subscribers.get(locators.root) === roots) subscribers.delete(locators.root) }
      },
    }
  }
  return Object.assign(factory, { options: true as const })
}
