import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, mkdirSync, opendirSync, readdirSync, renameSync, rmdirSync, unlinkSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { atomicWrite } from './launcher-persistence.ts'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { USER_RAYCAST_SAVED_MENU_BATCH_LIMIT, USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT, type UserRaycastSavedMenuBatchReader } from './user-raycast-bundle-files.ts'
import { isUserRaycastCreatorName } from './user-raycast-environment.ts'
import { UserRaycastInstall, type UserRaycastCandidate, type UserRaycastInstalledInventory, type UserRaycastInstallIdentity, type UserRaycastInventoryOptions, type UserRaycastSavedMenuSnapshot } from './user-raycast-install.ts'
import { canonicalSupportRoot, directoryIdentity, sameDirectory, type SavedMenuDirectoryWalk } from './user-raycast-owned-directory.ts'

type Identity = ReturnType<typeof directoryIdentity>
type Base = Readonly<Identity & { version: 1; token: string }>
type Namespace = Readonly<{ extensionId: string; ownerOrAuthorName?: string }>
type Store = Readonly<{ id: string; install: UserRaycastInstall }>
type Member = Readonly<Base & { kind: 'extension' | 'review'; namespace?: Namespace }>
type CatalogAdmission = Readonly<{ base: Base; member: Identity; walk: SavedMenuDirectoryWalk | undefined }>
type Pending = Readonly<{ id: string; digest: string }>
export type UserRaycastCatalogEntry = Readonly<{ id: string; inventory?: UserRaycastInstalledInventory; recoveryAvailable?: true }>
export type UserRaycastCatalogIdentityEntry = Readonly<{ id: string; identity?: UserRaycastInstallIdentity }>
type SavedMenuEntry = Readonly<{ id: string; snapshot?: UserRaycastSavedMenuSnapshot }>
type SavedMenuVisitor = (id: string, snapshot: UserRaycastSavedMenuSnapshot | undefined) => boolean
const SHA = /^[a-f0-9]{64}$/
const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const MAX_INSTALLATIONS = 64
const namespace = (review: UserRaycastInstallIdentity): Namespace => Object.freeze({ extensionId: review.candidate.extensionId, ...(review.ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName: review.ownerOrAuthorName }) })
const keyOf = (value: Namespace): string => createHash('sha256').update(JSON.stringify([value.extensionId, value.ownerOrAuthorName ?? null])).digest('hex')
const sameNamespace = (left: Namespace, right: Namespace): boolean => left.extensionId === right.extensionId && left.ownerOrAuthorName === right.ownerOrAuthorName
const present = (path: string): boolean => { try { lstatSync(path); return true } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return false; throw error } }
const record = (value: unknown): Record<string, unknown> => { if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Installation catalog needs recovery'); return value as Record<string, unknown> }
const exact = (value: object, keys: string[]): boolean => Object.keys(value).sort().join(',') === keys.sort().join(',')
const json = (path: string): unknown => JSON.parse(readTrustedRaycastFile(path, 4096).toString('utf8'))
const validIdentity = (value: Record<string, unknown>): boolean => [value.dev, value.ino].every(part => typeof part === 'number' && Number.isSafeInteger(part) && part >= 0)
const validId = (value: unknown): value is string => value === 'legacy' || typeof value === 'string' && SHA.test(value)
function parseNamespace(value: unknown): Namespace {
  const data = record(value)
  if (!exact(data, ['extensionId', ...(Object.hasOwn(data, 'ownerOrAuthorName') ? ['ownerOrAuthorName'] : [])]) || typeof data.extensionId !== 'string' || !ID.test(data.extensionId)
    || Object.hasOwn(data, 'ownerOrAuthorName') && !isUserRaycastCreatorName(data.ownerOrAuthorName)) throw new Error('Installation namespace is invalid')
  return Object.freeze({ extensionId: data.extensionId, ...(data.ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName: data.ownerOrAuthorName as string }) })
}

function physicalLocation(path: string): string {
  let ancestor = resolve(path)
  const suffix: string[] = []
  while (!present(ancestor)) {
    if (suffix.length >= 64) throw new Error('Installation root exceeds its path bound')
    suffix.unshift(basename(ancestor)); ancestor = dirname(ancestor)
  }
  return join(canonicalSupportRoot(ancestor).path, ...suffix)
}

/** One Desktop writer; only installed data custody, never command execution or enablement. */
export class UserRaycastInstallCatalog {
  private readonly root: string
  private readonly legacy: UserRaycastInstall
  private readonly legacyRoot: string
  private tail: Promise<unknown> = Promise.resolve()
  constructor(options: Readonly<{ root: string; legacyRoot: string }>) {
    if (!isAbsolute(options.root) || !isAbsolute(options.legacyRoot)) throw new Error('Catalog and legacy roots must be separate absolute directories')
    this.root = resolve(options.root); this.legacyRoot = resolve(options.legacyRoot)
    this.assertSeparateRoots(); this.legacy = new UserRaycastInstall(this.legacyRoot)
  }
  private assertSeparateRoots(): void {
    const nested = (left: string, right: string) => { const path = relative(left, right); return path === '' || !isAbsolute(path) && path !== '..' && !path.startsWith('..' + sep) }
    const root = physicalLocation(this.root), legacy = physicalLocation(this.legacyRoot)
    if (nested(root, legacy) || nested(legacy, root)) throw new Error('Catalog and legacy roots must be separate absolute directories')
  }
  private path(name: string): string { return join(this.root, name) }
  private mutate<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.tail.then(operation, operation)
    this.tail = result.catch(() => undefined)
    return result
  }
  private base(walk?: SavedMenuDirectoryWalk): Base | undefined {
    if (!present(this.root)) return
    canonicalSupportRoot(this.root, walk)
    const value = record(json(this.path('catalog.v1.json')))
    if (!exact(value, ['version', 'token', 'dev', 'ino']) || value.version !== 1 || typeof value.token !== 'string' || !UUID.test(value.token) || !validIdentity(value)) throw new Error('Installation catalog needs recovery')
    const base = value as Base; directoryIdentity(this.root, base)
    return base
  }
  private async ensureBase(): Promise<Base> {
    this.assertSeparateRoots()
    const existing = this.base(); if (existing) return existing
    canonicalSupportRoot(dirname(this.root)); mkdirSync(this.root, { mode: 0o700 })
    const base: Base = Object.freeze({ version: 1, token: randomUUID(), ...directoryIdentity(this.root) })
    await atomicWrite(this.path('catalog.v1.json'), JSON.stringify(base), { backup: false, preserveDirectoryMode: true })
    const current = this.base(); if (!current || current.token !== base.token) throw new Error('Installation catalog changed')
    return current
  }
  private assertBase(base: Base, current: Base | undefined): void {
    if (!current || current.token !== base.token || !sameDirectory(current, base)) throw new Error('Installation catalog changed')
  }
  private member(id: string, base: Base, walk?: SavedMenuDirectoryWalk): Member {
    const directory = this.path(id); canonicalSupportRoot(directory, walk)
    const value = record(json(join(directory, 'member.v1.json'))), review = id === 'review'
    if (!exact(value, ['version', 'token', 'dev', 'ino', 'kind', ...(!review ? ['namespace'] : [])]) || value.version !== 1 || value.token !== base.token
      || value.kind !== (review ? 'review' : 'extension') || !validIdentity(value)) throw new Error('Installation folder is not owned by this catalog')
    const member = value as Member; directoryIdentity(directory, member)
    if (!review && keyOf(parseNamespace(value.namespace)) !== id) throw new Error('Installation namespace changed')
    this.assertBase(base, this.base(walk))
    return member
  }
  private keys(base: Base, reserved: readonly string[] = []): string[] {
    this.assertBase(base, this.base())
    const directory = opendirSync(this.root), keys: string[] = []; let entries = 0
    try { for (let entry = directory.readSync(); entry !== null; entry = directory.readSync()) { if (++entries > MAX_INSTALLATIONS + 32) throw new Error('Installation catalog exceeds its entry bound'); if (SHA.test(entry.name)) keys.push(entry.name) } }
    finally { directory.closeSync() }
    if (entries + [...new Set(reserved)].filter(name => !present(this.path(name))).length > MAX_INSTALLATIONS + 32) throw new Error('Installation catalog exceeds its entry bound')
    if (keys.length > MAX_INSTALLATIONS) throw new Error('Installation catalog exceeds its installation bound')
    return keys.sort()
  }
  private async ownedStore(id: string, base: Base, declared?: Namespace): Promise<Store> {
    const keys = this.keys(base, [id, 'pending.v1.json', 'selected.v1.json'])
    if (present(this.path(id))) {
      const member = this.member(id, base)
      if (declared && !sameNamespace(parseNamespace(member.namespace), declared)) throw new Error('Installation namespace changed')
    } else {
      if (id !== 'review' && keys.length >= MAX_INSTALLATIONS) throw new Error('Installation catalog is full')
      this.assertBase(base, this.base()); mkdirSync(this.path(id), { mode: 0o700 })
      const member: Member = Object.freeze({ version: 1, token: base.token, ...directoryIdentity(this.path(id)), kind: id === 'review' ? 'review' : 'extension', ...(declared ? { namespace: declared } : {}) })
      await atomicWrite(join(this.path(id), 'member.v1.json'), JSON.stringify(member), { backup: false, preserveDirectoryMode: true })
      this.member(id, base)
    }
    return Object.freeze({ id, install: new UserRaycastInstall(this.path(id)) })
  }
  installation(id: string): UserRaycastInstall {
    return this.readInstallation(id).install
  }
  private readInstallation(id: string, readBase = () => this.base(), walk?: SavedMenuDirectoryWalk): Readonly<{ install: UserRaycastInstall; admission?: CatalogAdmission }> {
    if (!validId(id)) throw new Error('Unknown installation')
    if (id === 'legacy') return { install: this.legacy }
    const base = readBase(); if (!base) throw new Error('Unknown installation')
    const member = this.member(id, base, walk)
    return { install: new UserRaycastInstall(this.path(id)), admission: { base, member, walk } }
  }
  /** Resolve an already owned Host installer without accepting a child or renderer path. */
  idOf(install: UserRaycastInstall): string {
    for (const id of this.entryIds(true)) if (this.installation(id).sameInstallation(install)) return id
    throw Error('Unknown installation')
  }
  private selection(): string {
    const base = this.base(); if (!base || !present(this.path('selected.v1.json'))) return 'legacy'
    const value = record(json(this.path('selected.v1.json')))
    if (!exact(value, ['version', 'id']) || value.version !== 1 || !validId(value.id)) throw new Error('Installation selection needs recovery')
    return value.id
  }
  private assertNamespace(id: string, identity: UserRaycastInstallIdentity, readBase = () => this.base(), admission?: CatalogAdmission): void {
    if (id === 'legacy') return
    const base = readBase()
    if (!base) throw new Error('Installed namespace changed')
    const member = this.member(id, base, admission?.walk)
    if (!sameNamespace(namespace(identity), parseNamespace(member.namespace))) throw new Error('Installed namespace changed')
    if (admission) {
      this.assertBase(admission.base, base)
      if (!sameDirectory(member, admission.member)) throw new Error('Installation folder changed during restore')
    }
  }
  selected(): Store {
    const id = this.selection(), install = this.installation(id), identity = install.installedIdentity()
    if (identity) this.assertNamespace(id, identity)
    return Object.freeze({ id, install })
  }
  entries(options?: UserRaycastInventoryOptions): readonly UserRaycastCatalogEntry[] {
    return Object.freeze([...this.iterateEntries(options)].filter(entry => entry.inventory !== undefined || entry.recoveryAvailable === true))
  }
  /** Current identities reserve their namespace without granting approval or enablement. */
  *iterateIdentities(): Generator<UserRaycastCatalogIdentityEntry> {
    for (const id of this.entryIds(true)) {
      const identity = this.installation(id).reviewCurrentIdentity()
      if (identity) this.assertNamespace(id, identity)
      yield Object.freeze({ id, ...(identity ? { identity } : {}) })
    }
  }
  /** Read one namespace through the same ownership checks as roster discovery. */
  entry(id: string, options?: UserRaycastInventoryOptions): UserRaycastCatalogEntry {
    const install = this.installation(id), inventory = install.inventory(options)
    if (inventory) {
      this.assertNamespace(id, inventory)
      return Object.freeze({ id, inventory })
    }
    return Object.freeze({ id, ...(install.status().hasPrevious ? { recoveryAvailable: true as const } : {}) })
  }
  /** Read current menu data once, with the same fresh owned-member and namespace checks. */
  savedMenuSnapshot(id: string): UserRaycastSavedMenuSnapshot | undefined {
    const { install, admission } = this.readInstallation(id)
    return this.admitMenu(id, install.savedMenuSnapshot(), admission)
  }
  private admitMenu(id: string, snapshot: UserRaycastSavedMenuSnapshot | undefined, admission: CatalogAdmission | undefined, readBase?: () => Base | undefined) {
    if (!snapshot) return
    this.assertNamespace(id, snapshot, readBase, admission)
    const read = snapshot.readCurrentRecords
    if (!read) return snapshot
    // A replacement can have the same command and digest. Bind every deferred read to this member.
    return Object.freeze({ ...snapshot, readCurrentRecords: () => {
      const records = read()
      this.assertNamespace(id, snapshot, () => this.base(admission?.walk), admission)
      return records
    } })
  }
  /** Keep final reads synchronous and stop at the first rejected snapshot. */
  visitFinalSavedMenuSnapshots(
    ids: readonly string[],
    visit: SavedMenuVisitor,
    readBatch?: UserRaycastSavedMenuBatchReader,
  ): boolean {
    if (ids.length > USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT) throw new Error('Too many saved menu installations')
    if (!readBatch) {
      for (const id of ids) if (!visit(id, this.savedMenuSnapshot(id))) return false
      return true
    }
    const admission = this.savedMenuReadAdmission(ids)
    const snapshots = UserRaycastInstall.savedMenuSnapshots(admission.installs, readBatch)
    return admission.visit(snapshots, visit)
  }
  /** Capture ownership before starting private byte reads; validate it again only after joining. */
  prepareFinalSavedMenuSnapshots(ids: readonly string[], readBatch: UserRaycastSavedMenuBatchReader, isCurrent: () => boolean, walk?: SavedMenuDirectoryWalk) {
    return this.prepareMenuScan(ids, readBatch, isCurrent, walk)
  }
  private prepareMenuScan(ids: readonly string[], readBatch: UserRaycastSavedMenuBatchReader, isCurrent: () => boolean, walk?: SavedMenuDirectoryWalk) {
    const admission = this.savedMenuReadAdmission(ids, walk)
    const prepared = UserRaycastInstall.prepareSavedMenuSnapshots(admission.installs, readBatch, isCurrent, walk)
    const bind = (finish: () => readonly (UserRaycastSavedMenuSnapshot | undefined)[]) =>
      (visit: SavedMenuVisitor) => admission.visit(finish(), visit)
    return typeof prepared === 'function' ? bind(prepared) : prepared.then(bind)
  }
  private savedMenuReadAdmission(ids: readonly string[], walk?: SavedMenuDirectoryWalk) {
    if (ids.length > USER_RAYCAST_SAVED_MENU_RESTORE_LIMIT) throw new Error('Too many saved menu installations')
    // Share the opening receipt within each scan. Every member still rechecks it,
    // and the final scan must belong to the installation that supplied the snapshot.
    let base: Base | undefined
    const readBase = () => base ??= this.base(walk)
    const members = ids.map(id => {
      try { return { id, ...this.readInstallation(id, readBase, walk) } }
      catch (error) { return { id, error } }
    })
    return {
      installs: members.map(member => 'error' in member ? undefined : member.install),
      visit: (snapshots: readonly (UserRaycastSavedMenuSnapshot | undefined)[], visit: SavedMenuVisitor): boolean => {
        base = undefined // Open a fresh namespace receipt after every native read has joined.
        for (const [index, member] of members.entries()) {
          if ('error' in member) throw member.error
          const snapshot = this.admitMenu(member.id, snapshots[index], member.admission, readBase)
          if (!visit(member.id, snapshot)) return false
        }
        return true
      },
    }
  }
  private *entryIds(requireOwned = false): Generator<string> {
    const base = this.base(), ids = ['legacy', ...(base ? this.keys(base) : [])]
    for (const id of ids) {
      // Discovery can omit loose slots; resolution must prove that no identity was hidden.
      if (id !== 'legacy' && (!lstatSync(this.path(id)).isDirectory() || !present(join(this.path(id), 'member.v1.json')))) {
        if (requireOwned) throw new Error('Installation namespace is unavailable; recovery is required')
        continue
      }
      yield id
    }
  }
  /** Each step admits one installation; async consumers can yield without retaining the entire roster. */
  *iterateEntries(options?: UserRaycastInventoryOptions): Generator<UserRaycastCatalogEntry> {
    for (const id of this.entryIds()) yield this.entry(id, options)
  }
  /** Only proven state-directory absence is omitted; possible menu state retains full entry authentication. */
  *iterateMenuEntries(): Generator<UserRaycastCatalogEntry> {
    for (const id of this.entryIds()) {
      if (!this.installation(id).mayHaveSavedMenuState()) continue
      const entry = this.entry(id)
      if (entry.inventory || entry.recoveryAvailable) yield entry
    }
  }
  private *savedMenuIds(): Generator<string> {
    for (const id of this.entryIds()) {
      if (this.installation(id).mayHaveSavedMenuState()) yield id
    }
  }
  /** Bound retained icons and the synchronous checks between discovery yields to one native group. */
  *savedMenuDiscoveryGroups(): Generator<readonly string[]> {
    let ids: string[] = []
    for (const id of this.savedMenuIds()) {
      // The optional legacy root is outside the keyed catalog. An absent root
      // must not take a worker slot and leave the last installation reading alone.
      if (id === 'legacy') { yield [id]; continue }
      ids.push(id)
      if (ids.length === USER_RAYCAST_SAVED_MENU_BATCH_LIMIT) { yield ids; ids = [] }
    }
    if (ids.length) yield ids
  }
  async discoverSavedMenuGroup(ids: readonly string[], readBatch: UserRaycastSavedMenuBatchReader, isCurrent: () => boolean) {
    if (ids.length > USER_RAYCAST_SAVED_MENU_BATCH_LIMIT) throw new Error('Too many saved menu discovery entries')
    const finish = await this.prepareMenuScan(ids, readBatch, isCurrent)
    const entries: SavedMenuEntry[] = []
    if (isCurrent()) finish((id, snapshot) => {
      if (snapshot) entries.push({ id, snapshot })
      return true
    })
    return entries
  }
  /** Preserve discovery boundaries for current snapshots and recoverable installations. */
  *iterateSavedMenuSnapshots(): Generator<SavedMenuEntry> {
    for (const id of this.savedMenuIds()) {
      const snapshot = this.savedMenuSnapshot(id)
      if (snapshot || this.installation(id).status().hasPrevious) yield Object.freeze({ id, ...(snapshot ? { snapshot } : {}) })
    }
  }
  resolveInstall(request: Readonly<{ extensionName: string; ownerOrAuthorName: string }>): UserRaycastInstall | undefined {
    if (typeof request.extensionName !== 'string' || !ID.test(request.extensionName) || !isUserRaycastCreatorName(request.ownerOrAuthorName)) return
    const declared = Object.freeze({ extensionId: request.extensionName, ownerOrAuthorName: request.ownerOrAuthorName }), matches: UserRaycastInstall[] = []
    const legacy = this.legacy.installedIdentity()
    if (legacy && sameNamespace(namespace(legacy), declared)) matches.push(this.legacy)
    const base = this.base(), id = keyOf(declared)
    if (base && present(this.path(id))) {
      const install = this.installation(id), identity = install.installedIdentity()
      if (identity) this.assertNamespace(id, identity)
      if (identity && sameNamespace(namespace(identity), declared)) matches.push(install)
    }
    return matches.length === 1 ? matches[0] : undefined
  }
  private pendingRecord(): Pending | null | undefined {
    if (!this.base() || !present(this.path('pending.v1.json'))) return
    const value = record(json(this.path('pending.v1.json')))
    if (!exact(value, ['version', 'pending']) || value.version !== 1) throw new Error('Installation review needs recovery')
    if (value.pending === null) return null
    const pending = record(value.pending)
    if (!exact(pending, ['id', 'digest']) || !validId(pending.id) || typeof pending.digest !== 'string' || !SHA.test(pending.digest)) throw new Error('Installation review needs recovery')
    return pending as Pending
  }
  private pendingTarget(): Readonly<{ store: Store; review: UserRaycastInstallIdentity; applied: boolean }> | undefined {
    const pending = this.pendingRecord()
    if (pending === null) return
    if (pending === undefined) { const review = this.legacy.reviewCandidate(); return review ? { store: { id: 'legacy', install: this.legacy }, review, applied: false } : undefined }
    const install = this.installation(pending.id), staged = install.reviewCandidate()
    if (staged?.candidate.digest === pending.digest) { this.assertNamespace(pending.id, staged); return { store: { id: pending.id, install }, review: staged, applied: false } }
    const identity = install.installedIdentity()
    if (identity?.candidate.digest !== pending.digest) return
    this.assertNamespace(pending.id, identity)
    return { store: { id: pending.id, install }, review: identity, applied: true }
  }
  pending(): UserRaycastCandidate | undefined { return this.pendingTarget()?.review.candidate }
  private async publish(name: 'selected.v1.json' | 'pending.v1.json', value: unknown, base: Base): Promise<void> {
    this.assertBase(base, this.base())
    if (name === 'selected.v1.json') this.selection(); else this.pendingRecord()
    this.keys(base, [name])
    await atomicWrite(this.path(name), JSON.stringify(value), { backup: false, preserveDirectoryMode: true })
    this.assertBase(base, this.base())
  }
  private async target(review: UserRaycastInstallIdentity, base: Base): Promise<Store> {
    const declared = namespace(review), id = keyOf(declared), legacy = this.legacy.installedIdentity()
    if (legacy && sameNamespace(namespace(legacy), declared)) {
      if (present(this.path(id)) && this.installation(id).installedIdentity()) throw new Error('Installed namespace is ambiguous')
      return Object.freeze({ id: 'legacy', install: this.legacy })
    }
    return this.ownedStore(id, base, declared)
  }
  prepare(folder: string, command?: string): Promise<UserRaycastCandidate> {
    return this.mutate(async () => {
      this.selected(); this.pendingRecord()
      const base = await this.ensureBase(), reviewStore = await this.ownedStore('review', base)
      const candidate = reviewStore.install.prepare(folder, command), review = reviewStore.install.reviewCandidate()
      if (!review || review.candidate.digest !== candidate.digest) throw new Error('Candidate changed during review')
      const target = await this.target(review, base)
      target.install.prepareReviewed(reviewStore.install, candidate.digest)
      await this.publish('pending.v1.json', { version: 1, pending: { id: target.id, digest: candidate.digest } }, base)
      return candidate
    })
  }
  approve(expectedDigest: string): Promise<Store> {
    return this.mutate(async () => {
      this.selected()
      const pending = this.pendingTarget()
      if (!pending || pending.review.candidate.digest !== expectedDigest) throw new Error('Reviewed candidate changed; review it again')
      const base = await this.ensureBase()
      this.keys(base, ['pending.v1.json', 'selected.v1.json'])
      const target = pending.store.id === 'legacy' ? await this.target(pending.review, base) : pending.store
      if (!pending.applied) {
        if (target.id !== pending.store.id) target.install.prepareReviewed(pending.store.install, expectedDigest)
        const receipt = this.pendingRecord()
        if (receipt?.id !== target.id || receipt.digest !== expectedDigest) await this.publish('pending.v1.json', { version: 1, pending: { id: target.id, digest: expectedDigest } }, base)
        target.install.approve(expectedDigest)
      }
      await this.publish('selected.v1.json', { version: 1, id: target.id }, base)
      await this.publish('pending.v1.json', { version: 1, pending: null }, base)
      return Object.freeze(target)
    })
  }
  /** Caller drains owned runtimes first, as with UserRaycastInstall.remove(). */
  remove(id: string): Promise<void> {
    return this.mutate(async () => {
      const selected = this.selected(), install = this.installation(id), pending = this.pendingRecord(), base = await this.ensureBase()
      if (selected.id === id && id !== 'legacy') await this.publish('selected.v1.json', { version: 1, id: 'legacy' }, base)
      if (pending?.id === id || pending === undefined && id === 'legacy') await this.publish('pending.v1.json', { version: 1, pending: null }, base)
      install.remove()
      if (id === 'legacy') return
      const member = this.member(id, base), directory = this.path(id), expected = ['member.v1.json', 'trust.json']
      if (readdirSync(directory).sort().join(',') !== expected.join(',')) return
      const trust = record(json(join(directory, 'trust.json')))
      if (!exact(trust, ['digest', 'enabled']) || trust.digest !== '' || trust.enabled !== false) throw new Error('Removed installation changed')
      // Release the namespace before optional empty-folder cleanup; a crash leaves no unowned keyed slot.
      const retired = this.path('.removed-' + randomUUID())
      if (present(retired)) throw new Error('Retired installation folder exists')
      this.assertBase(base, this.base()); directoryIdentity(directory, member); renameSync(directory, retired)
      try {
        directoryIdentity(retired, member)
        if (readdirSync(retired).sort().join(',') !== expected.join(',')) return
        for (const name of expected) unlinkSync(join(retired, name))
        rmdirSync(retired)
      } catch { /* Unknown or changed retired contents are preserved, never recursively removed. */ }
    })
  }
  /** Read-only selection admission before a Desktop owner retires any running command. */
  reviewSelection(id: string, expectedDigest: string): Store {
    if (typeof expectedDigest !== 'string' || expectedDigest !== '' && !SHA.test(expectedDigest)) throw new Error('Invalid installation selection')
    const install = this.installation(id), identity = install.installedIdentity()
    if (identity) this.assertNamespace(id, identity)
    if (install.status().digest !== expectedDigest) throw new Error('Installed selection changed; refresh it again')
    return Object.freeze({ id, install })
  }
  reviewRecovery(id: string, expectedDigest: string): Store {
    const selected = this.reviewSelection(id, expectedDigest), previous = selected.install.previousIdentity()
    if (!previous) throw new Error('No previous extension to recover')
    this.assertNamespace(id, previous)
    return selected
  }
  recover(id: string, expectedDigest: string): Promise<Store> {
    return this.mutate(async () => {
      const selected = this.reviewRecovery(id, expectedDigest)
      selected.install.recoverPrevious()
      return selected
    })
  }
  select(id: string, expectedDigest: string): Promise<Store> {
    return this.mutate(async () => {
      const selected = this.reviewSelection(id, expectedDigest), base = await this.ensureBase()
      await this.publish('selected.v1.json', { version: 1, id }, base)
      return selected
    })
  }
}
