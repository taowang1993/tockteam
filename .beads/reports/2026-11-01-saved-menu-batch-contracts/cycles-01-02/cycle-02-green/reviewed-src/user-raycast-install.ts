import { createHash, randomUUID } from 'node:crypto'
import { closeSync, existsSync, fchmodSync, fsyncSync, lstatSync, mkdirSync, openSync, opendirSync, renameSync, rmdirSync, rmSync, writeFileSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { readTrustedRaycastFile, readTrustedRaycastFileSnapshot } from '/Users/taowang/projects/tockteam/src/trusted-raycast-artifact-admission.ts'
import { UserRaycastFiles, userRaycastFileMode, writeUserRaycastFiles } from '/Users/taowang/projects/tockteam/src/user-raycast-file-modes.ts'
import { USER_RAYCAST_SOURCE_LIMITS } from '/Users/taowang/projects/tockteam/src/user-raycast-source-limits.ts'
import { validMenuIcon, userRaycastMenuButton } from '/Users/taowang/projects/tockteam/src/user-raycast-menu.ts'
import { createUserRaycastMenuState, type UserRaycastMenuRefresh, type UserRaycastSavedMenu } from '/Users/taowang/projects/tockteam/src/user-raycast-menu-state.ts'
import { userRaycastRefreshInterval } from '/Users/taowang/projects/tockteam/src/user-raycast-refresh-policy.ts'
import { snapshotUserRaycastArgumentDefinitions, snapshotUserRaycastCommandMetadata, type UserRaycastLaunchInfo, type UserRaycastRefreshSetting, type UserRaycastRefreshStatus } from '/Users/taowang/projects/tockteam/src/user-raycast-contract.ts'
import { createUserRaycastStorage } from '/Users/taowang/projects/tockteam/src/user-raycast-storage.ts'
import { canonicalSupportRoot, directoryIdentity, sameDirectory } from '/Users/taowang/projects/tockteam/src/user-raycast-owned-directory.ts'
import { prepareUserRaycastLaunch, UserRaycastCommandLaunchError, type UserRaycastLaunchInput, type UserRaycastLaunchProps } from '/Users/taowang/projects/tockteam/src/user-raycast-launch.ts'
import { userRaycastOwnerOrAuthorName } from '/Users/taowang/projects/tockteam/src/user-raycast-environment.ts'
import { createUserRaycastAlertChoices } from '/Users/taowang/projects/tockteam/src/user-raycast-alert-choices.ts'
import type { UserRaycastAlertChoices } from '/Users/taowang/projects/tockteam/src/user-raycast-alert-presentation.ts'
import { userRaycastInvalidPreferences, userRaycastPreferenceDefinitions, userRaycastPreferencePatch, userRaycastPreferenceValues } from '/Users/taowang/projects/tockteam/src/user-raycast-preferences.ts'
import { createUserRaycastPreferenceStore, type UserRaycastSavedPreferences } from '/Users/taowang/projects/tockteam/src/user-raycast-preference-store.ts'
import { createUserRaycastOAuthCredentialStore, snapshotUserRaycastOAuthCredentialIdentity } from '/Users/taowang/projects/tockteam/src/user-raycast-oauth-credentials.ts'
import { admitUserRaycastOAuthCredentialBytes } from '/Users/taowang/projects/tockteam/src/user-raycast-oauth-credential-quota.ts'
import { snapshotUserRaycastOAuthTokens, type UserRaycastOAuthTokenOptions, type UserRaycastOAuthTokenResponse } from '/Users/taowang/projects/tockteam/src/user-raycast-oauth-tokens.ts'
import type { LauncherSecretCodec } from '/Users/taowang/projects/tockteam/src/launcher-persistence.ts'
import { createUserRaycastNoViewRefreshState, type UserRaycastNoViewRefresh, type UserRaycastNoViewRefreshTarget } from '/Users/taowang/projects/tockteam/src/user-raycast-no-view-refresh.ts'
import { createUserRaycastLauncherArtwork, type UserRaycastLauncherArtwork } from '/Users/taowang/projects/tockteam/src/user-raycast-launcher-artwork.ts'

const ID = /^[a-z0-9][a-z0-9_-]{0,63}$/
const COMMAND = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/
const MAX_FILES = 128
// Enough entries for every admitted file to have a distinct path at the depth limit.
const MAX_ENTRIES = MAX_FILES * 9
const MAX_BYTES = 16 * 1024 * 1024
const NO_VIEW_REFRESH_ERROR = 'The background refresh failed. Try again later.'
export type UserRaycastCandidate = Readonly<{ command: string; digest: string; extensionId: string; title: string; mode?: 'no-view' | 'menu-bar'; version?: string; license?: string; source?: string }>
export type UserRaycastPreparedCommand = Readonly<{ candidate: UserRaycastCandidate; launch: UserRaycastLaunchProps; info: UserRaycastLaunchInfo; interval?: number; ownerOrAuthorName?: string }>
export type UserRaycastInstalledCommand = Readonly<
  { command: string; mode: 'view' | 'no-view' | 'menu-bar'; launch: UserRaycastLaunchInfo; backgroundRefresh?: UserRaycastRefreshStatus; canEnableBackgroundRefresh?: true; launcherArtwork?: UserRaycastLauncherArtwork; unavailableReason?: never }
  | { command: string; unavailableReason: 'not-built' | 'unsupported-mode' | 'unsupported-menu-icon' | 'unsupported-metadata' | 'metadata-unavailable'; mode?: never; launch?: never; backgroundRefresh?: never; launcherArtwork?: never }
>
export type UserRaycastInventoryOptions = Readonly<{ launcherArtwork?: true }>
export type UserRaycastInstalledInventory = Readonly<{ candidate: UserRaycastCandidate; enabled: boolean; ownerOrAuthorName?: string; commands: readonly UserRaycastInstalledCommand[] }>
export type UserRaycastInstallIdentity = Readonly<{ candidate: UserRaycastCandidate; ownerOrAuthorName?: string }>
export type UserRaycastSavedMenuSnapshot = UserRaycastInstallIdentity & Readonly<{
  enabled: boolean; records: readonly UserRaycastSavedMenu[]; icon?: Buffer; error?: Error
}>
type InstallSnapshot = { candidate: UserRaycastCandidate; files: UserRaycastFiles }
type ManifestCommand = { name: string; mode?: unknown; title?: unknown; subtitle?: unknown; arguments?: unknown; interval?: unknown; icon?: unknown }
type Decision = { digest: string; enabled: boolean }
export type UserRaycastCacheLocators = Readonly<{
  extensionId: string; supportPath: string; root: string; ownershipReceipt: string
  ancestors: ReturnType<typeof canonicalSupportRoot>['ancestors']
}>

export function readFiles(directory: string, kind: 'built' | 'source' = 'built'): UserRaycastFiles {
  if (kind !== 'built' && kind !== 'source') throw new Error('Invalid extension file limits')
  if (!isAbsolute(directory) || !lstatSync(directory).isDirectory()) throw new Error('Extension folder must be a real directory')
  const maximumFiles = kind === 'source' ? USER_RAYCAST_SOURCE_LIMITS.files : MAX_FILES
  const maximumEntries = kind === 'source' ? USER_RAYCAST_SOURCE_LIMITS.entries : MAX_ENTRIES
  const maximumBytes = kind === 'source' ? USER_RAYCAST_SOURCE_LIMITS.bytes : MAX_BYTES
  const files = new UserRaycastFiles()
  let total = 0
  let entries = 0
  const walk = (relative: string, depth: number): void => {
    if (depth > 8) throw new Error('Extension folder exceeds its depth bound')
    const names: string[] = []
    const folder = opendirSync(join(directory, relative))
    try {
      for (let entry = folder.readSync(); entry !== null; entry = folder.readSync()) {
        if (++entries > maximumEntries) throw new Error('Extension folder exceeds its directory-entry bound')
        names.push(entry.name)
      }
    } finally { folder.closeSync() }
    for (const name of names.sort()) {
      if (name === '.' || name === '..' || name.includes('/') || name.includes('\\') || name.length > 128) throw new Error('Invalid extension file name')
      const child = relative ? `${relative}/${name}` : name
      const path = join(directory, child)
      const stat = lstatSync(path)
      if (stat.isSymbolicLink()) throw new Error('Extension folder contains a link')
      if (stat.isDirectory()) { walk(child, depth + 1); continue }
      const maxBytes = Math.min(maximumBytes - total, child === 'selection.json' ? 4096 : maximumBytes)
      if (!stat.isFile() || files.size >= maximumFiles || stat.size > maxBytes) throw new Error('Extension folder exceeds its regular-file bound')
      const { bytes, mode } = readTrustedRaycastFileSnapshot(path, maxBytes)
      if (mode & 0o7000) throw new Error('Extension folder contains a privileged file mode')
      total += bytes.length
      files.set(child, bytes, (mode & 0o100) !== 0)
    }
  }
  walk('', 0)
  return files
}

export function digestFiles(files: Map<string, Buffer>): string {
  const hash = createHash('sha256')
  const executable = [...files.keys()].some(path => userRaycastFileMode(files, path) === 0o700)
  // Keep existing non-executable approvals byte-identical; executable bundles have their own domain.
  if (executable) hash.update('tockteam-executable-files-v1\0')
  for (const [path, bytes] of [...files].sort(([left], [right]) => left.localeCompare(right, 'en'))) {
    if (executable) hash.update(userRaycastFileMode(files, path) === 0o700 ? 'x' : '-')
    hash.update(`${Buffer.byteLength(path)}:${path}:${bytes.length}:`)
    hash.update(bytes)
  }
  return hash.digest('hex')
}

type SavedMenuCapture = { files: UserRaycastFiles; declared: UserRaycastCandidate }
export type UserRaycastHashBatch = (jobs: Uint8Array[][]) => readonly string[]
export type UserRaycastSavedMenuOutcome = Readonly<{ ok: true; snapshot?: UserRaycastSavedMenuSnapshot } | { ok: false; error: unknown }>

/** Same framing and original mode-module instance as digestFiles. */
export function frameSavedMenuFiles(files: UserRaycastFiles): Uint8Array[] {
  const executable = [...files.keys()].some(path => userRaycastFileMode(files, path) === 0o700)
  const spans: Uint8Array[] = []
  if (executable) spans.push(Buffer.from('tockteam-executable-files-v1\0'))
  for (const [path, bytes] of [...files].sort(([left], [right]) => left.localeCompare(right, 'en'))) {
    if (executable) spans.push(Buffer.from(userRaycastFileMode(files, path) === 0o700 ? 'x' : '-'))
    spans.push(Buffer.from(`${Buffer.byteLength(path)}:${path}:${bytes.length}:`), bytes)
  }
  return spans
}

function candidate(files: UserRaycastFiles, selectedCommand?: string, verifiedDigest?: string): UserRaycastCandidate {
  const raw = files.get('package.json')
  if (!raw || raw.length > 128 * 1024) throw new Error('Extension manifest is missing or oversized')
  const manifest: unknown = JSON.parse(raw.toString('utf8'))
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) throw new Error('Invalid extension manifest')
  const record = manifest as Record<string, unknown>
  if (typeof record.name !== 'string' || !ID.test(record.name) || typeof record.title !== 'string' || record.title.length < 1 || record.title.length > 128 || !Array.isArray(record.commands) || record.commands.length > 128) throw new Error('Invalid extension identity or commands')
  const commands = record.commands as unknown[]
  const names = commands.map(value => value !== null && typeof value === 'object' ? (value as Record<string, unknown>).name : undefined)
  if (names.some(name => typeof name !== 'string' || !COMMAND.test(name)) || new Set(names).size !== names.length) throw new Error('Invalid or duplicate extension commands')
  const built = commands.filter(value => value !== null && typeof value === 'object' && files.has(`${String((value as Record<string, unknown>).name)}.js`) && ['view', 'no-view', 'menu-bar'].includes((value as Record<string, unknown>).mode as string))
  const chosen = selectedCommand === undefined
    ? built.length === 1 ? built[0] : built.find(value => (value as Record<string, unknown>).mode === 'view')
    : commands.find(value => value !== null && typeof value === 'object' && (value as Record<string, unknown>).name === selectedCommand)
  if (!chosen || typeof chosen !== 'object' || !['view', 'no-view', 'menu-bar'].includes((chosen as Record<string, unknown>).mode as string) || typeof (chosen as Record<string, unknown>).name !== 'string' || !COMMAND.test((chosen as Record<string, unknown>).name as string)) throw new Error('Selected command is unavailable')
  const command = (chosen as { name: string }).name
  if (!files.has(`${command}.js`)) throw new Error('Selected command has no built JavaScript')
  if ((chosen as Record<string, unknown>).mode === 'menu-bar' && !validMenuIcon(files.get('icon.png'))) throw new Error('Selected menu icon is missing or unsupported')
  if (files.has('selection.json')) throw new Error('Extension bundle contains a reserved file')
  const sourceValue = typeof record.repository === 'string' ? record.repository : record.repository && typeof record.repository === 'object' ? (record.repository as Record<string, unknown>).url : undefined
  let source: string | undefined
  try {
    if (typeof sourceValue === 'string' && sourceValue.length <= 512) {
      const url = new URL(sourceValue)
      if (url.protocol === 'https:' && !url.username && !url.password) source = url.href
    }
  } catch { /* Unverifiable repository metadata remains unspecified. */ }
  return Object.freeze({ extensionId: record.name, title: record.title, command, digest: verifiedDigest ?? digestFiles(files),
    ...((chosen as Record<string, unknown>).mode === 'view' ? {} : { mode: (chosen as Record<string, unknown>).mode as 'no-view' | 'menu-bar' }),
    ...(typeof record.version === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9.+_-]{0,63}$/.test(record.version) ? { version: record.version } : {}),
    ...(typeof record.license === 'string' && /^[\w+(). -]{1,128}$/.test(record.license) ? { license: record.license } : {}),
    ...(source ? { source } : {}),
  })
}

function installationIdentity(snapshot: InstallSnapshot): UserRaycastInstallIdentity {
  const ownerOrAuthorName = userRaycastOwnerOrAuthorName(JSON.parse(snapshot.files.get('package.json')!.toString('utf8')))
  return Object.freeze({ candidate: snapshot.candidate, ...(ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName }) })
}

function commandLaunchInfo(selected: UserRaycastCandidate, command: ManifestCommand, readSubtitle: () => string | undefined): UserRaycastLaunchInfo {
  const definitions = snapshotUserRaycastArgumentDefinitions(command.arguments)
  if (!definitions || command.title !== undefined && (typeof command.title !== 'string' || !command.title.isWellFormed() || Buffer.byteLength(command.title) > 512)) throw new Error('This command declares unsupported argument metadata.')
  const subtitle = readSubtitle() ?? command.subtitle
  if (subtitle !== undefined && (typeof subtitle !== 'string' || !snapshotUserRaycastCommandMetadata({ subtitle }))) throw new Error('Invalid command metadata')
  return Object.freeze({ digest: selected.digest, command: selected.command, title: typeof command.title === 'string' && command.title ? command.title : selected.command, ...(subtitle === undefined ? {} : { subtitle }), arguments: definitions })
}

function save(path: string, value: unknown): void {
  const temporary = `${path}.${randomUUID()}.tmp`
  try {
    const fd = openSync(temporary, 'wx', 0o600)
    try { fchmodSync(fd, 0o600); writeFileSync(fd, JSON.stringify(value)); fsyncSync(fd) } finally { closeSync(fd) }
    renameSync(temporary, path)
  } finally { rmSync(temporary, { force: true }) }
}

/** Metadata preparation never imports extension code. Approval is a Host-only explicit user action. */
export class UserRaycastInstall {
  private readonly root: string
  constructor(root: string) { if (!isAbsolute(root)) throw new Error('Install root must be absolute'); this.root = root }
  sameInstallation(other: UserRaycastInstall): boolean { return this.root === other.root }
  private path(name: string): string { return join(this.root, name) }
  private ensureRoot(): void {
    if (existsSync(this.root) && !lstatSync(this.root).isDirectory()) throw new Error('Install root is not a real directory')
    mkdirSync(this.root, { recursive: true, mode: 0o700 })
  }
  private readDecision(): Decision {
    try {
      const data: unknown = JSON.parse(readTrustedRaycastFile(this.path('trust.json'), 4096).toString('utf8'))
      if (data && typeof data === 'object' && !Array.isArray(data) && typeof (data as Decision).digest === 'string' && /^[a-f0-9]{64}$/.test((data as Decision).digest)) return { digest: (data as Decision).digest, enabled: (data as Decision).enabled === true }
    } catch { /* No approved installation. */ }
    return { digest: '', enabled: false }
  }
  private captureSnapshot(directory: string): SavedMenuCapture | undefined {
    let files: UserRaycastFiles | undefined
    try {
      files = readFiles(directory)
      const selection = files.get('selection.json')
      if (!selection || selection.length > 4096) throw new Error('Saved selection is unavailable')
      const declared = JSON.parse(selection.toString('utf8')) as UserRaycastCandidate | null
      if (!declared || typeof declared !== 'object' || Array.isArray(declared)) throw new Error('Saved selection is invalid')
      files.delete('selection.json')
      return { files, declared }
    } catch { files?.clear(); return undefined }
  }
  private completeSnapshot(capture: SavedMenuCapture, digest?: string): InstallSnapshot | undefined {
    try {
      const actual = candidate(capture.files, capture.declared.command, digest)
      return JSON.stringify(actual) === JSON.stringify(capture.declared) ? { candidate: actual, files: capture.files } : undefined
    } catch { return undefined }
  }
  private inspectSnapshot(directory: string): InstallSnapshot | undefined {
    const capture = this.captureSnapshot(directory)
    return capture && this.completeSnapshot(capture)
  }
  private inspect(name: 'stage' | 'current' | 'previous'): UserRaycastCandidate | undefined { return this.inspectSnapshot(this.path(name))?.candidate }
  private commandMetadataStore(extensionId: string, create = false) {
    if (!ID.test(extensionId)) throw new Error('Invalid command metadata identity')
    const state = this.path('state')
    if (create) this.statePath(extensionId)
    else if (!existsSync(state)) return
    if (!lstatSync(state).isDirectory()) throw new Error('Command metadata storage changed')
    // A separate owned namespace reuses the bounded atomic string store, never SDK Cache/LocalStorage bytes.
    return createUserRaycastStorage(join(state, `${extensionId}.json.command-metadata.v1.json`))
  }
  private menuState(extensionId: string, create = false) {
    if (!ID.test(extensionId)) throw new Error('Invalid saved menu identity')
    if (create) this.statePath(extensionId)
    const state = this.path('state')
    if (!existsSync(state)) return
    return createUserRaycastMenuState(join(state, `${extensionId}.json.menu-commands.v1.json`), extensionId)
  }
  private noViewRefreshState(extensionId: string, create = false) {
    if (!ID.test(extensionId)) throw new Error('Invalid refresh storage identity')
    if (create) this.statePath(extensionId)
    const state = this.path('state')
    if (!existsSync(state)) return
    return createUserRaycastNoViewRefreshState(join(state, extensionId + '.json.command-refresh.v1.json'), extensionId)
  }
  private noViewRefreshContext(command: string, expectedDigest: string) {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot || snapshot.candidate.digest !== expectedDigest || decision.digest !== expectedDigest) throw new Error('Refresh command identity changed or is not approved')
    const selected = candidate(snapshot.files, command), manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { commands: ManifestCommand[] }
    const definition = manifest.commands.find(item => item.name === command)!, interval = userRaycastRefreshInterval(definition.interval, 'no-view')
    if (selected.mode !== 'no-view' || interval === undefined) throw new Error('This command has no background refresh interval')
    const store = (create = false) => this.noViewRefreshState(selected.extensionId, create)
    const validate = (entry: UserRaycastNoViewRefresh | undefined) => {
      if (entry?.launch && JSON.stringify(prepareUserRaycastLaunch(definition, entry.launch)) !== JSON.stringify(entry.launch)) throw new Error('Saved refresh inputs changed')
      return entry
    }
    return { selected, definition, interval, enabled: decision.enabled, store, validate }
  }
  /** Cold settings read: disabled installations remain manageable; no file or runtime is created. */
  noViewRefresh(command: string, expectedDigest: string): Readonly<{ interval: number; record?: UserRaycastNoViewRefresh }> {
    const context = this.noViewRefreshContext(command, expectedDigest)
    const record = context.validate(context.store()?.read().find(entry => entry.command === command && entry.digest === expectedDigest))
    return Object.freeze({ interval: context.interval, ...(record ? { record } : {}) })
  }
  /** Inert one-shot admission snapshot; never creates a saved choice or imports command code. */
  prepareNoViewRefreshNow(command: string, expectedDigest: string): UserRaycastNoViewRefreshTarget {
    const context = this.noViewRefreshContext(command, expectedDigest)
    if (!context.enabled) throw new Error('The refresh extension is disabled')
    const record = context.validate(context.store()?.read().find(entry => entry.command === command && entry.digest === expectedDigest))
    const launch = record?.launch ?? prepareUserRaycastLaunch(context.definition)
    return Object.freeze({ command, digest: expectedDigest, interval: context.interval, launch, ...(record ? { revision: record.revision } : {}) })
  }
  /** Inert scheduler inventory, authenticated once per installation and never an activation. */
  noViewRefreshRecords(): readonly Readonly<{ record: UserRaycastNoViewRefresh; interval: number }>[] {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot || !decision.enabled || snapshot.candidate.digest !== decision.digest) return Object.freeze([])
    const manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { commands: ManifestCommand[] }
    return Object.freeze((this.noViewRefreshState(snapshot.candidate.extensionId)?.read() ?? []).filter(record => record.enabled && record.digest === snapshot.candidate.digest).map(record => {
      const definition = manifest.commands.find(command => command.name === record.command), interval = userRaycastRefreshInterval(definition?.interval, 'no-view')
      if (!definition || definition.mode !== 'no-view' || interval === undefined || !record.launch
        || JSON.stringify(prepareUserRaycastLaunch(definition, record.launch)) !== JSON.stringify(record.launch)) throw new Error('Saved refresh command changed')
      return Object.freeze({ record, interval })
    }))
  }
  /** Selected-installation settings only; private inputs and run revisions never leave the Host. */
  noViewRefreshSettings(expectedDigest: string): readonly UserRaycastRefreshSetting[] {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot || snapshot.candidate.digest !== expectedDigest || decision.digest !== expectedDigest) throw new Error('Refresh installation changed or is not approved')
    const manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { commands: ManifestCommand[] }
    return this.readNoViewRefreshSettings(snapshot, manifest.commands)
  }
  private readNoViewRefreshSettings(snapshot: InstallSnapshot, commands: readonly ManifestCommand[]): readonly UserRaycastRefreshSetting[] {
    const expectedDigest = snapshot.candidate.digest
    const definitions = commands.filter(command => command.mode === 'no-view' && snapshot.files.has(command.name + '.js') && userRaycastRefreshInterval(command.interval, 'no-view') !== undefined)
    if (!definitions.length) return Object.freeze([])
    const records = this.noViewRefreshState(snapshot.candidate.extensionId)?.read() ?? []
    return Object.freeze(definitions.flatMap((definition): UserRaycastRefreshSetting[] => {
      const arguments_ = snapshotUserRaycastArgumentDefinitions(definition.arguments), title = definition.title ?? definition.name
      if (!arguments_ || typeof title !== 'string' || !title.length || !title.isWellFormed() || Buffer.byteLength(title) > 512) return []
      const record = records.find(entry => entry.command === definition.name && entry.digest === expectedDigest)
      if (record?.launch && JSON.stringify(prepareUserRaycastLaunch(definition, record.launch)) !== JSON.stringify(record.launch) || record?.enabled && !record.launch) throw new Error('Saved refresh inputs changed')
      return [Object.freeze({ command: definition.name, title, interval: userRaycastRefreshInterval(definition.interval, 'no-view')!, configured: record !== undefined && !record.defaultChoice, enabled: record?.enabled ?? false,
        requiresManualRun: !record?.launch && arguments_.some(argument => argument.required),
        ...(record?.lastRun === undefined ? {} : { lastRun: record.lastRun }), ...(record?.lastError === undefined ? {} : { lastError: NO_VIEW_REFRESH_ERROR }) })]
    }))
  }
  private changeNoViewRefresh(command: string, expectedDigest: string, enabledRequired: boolean, change: (entry: UserRaycastNoViewRefresh | undefined) => UserRaycastNoViewRefresh | undefined): UserRaycastNoViewRefresh | undefined {
    const context = this.noViewRefreshContext(command, expectedDigest)
    if (enabledRequired && !context.enabled) throw new Error('The refresh extension is disabled')
    const previousDigest = this.inspect('previous')?.digest
    let result: UserRaycastNoViewRefresh | undefined
    context.store(true)!.update(records => {
      const current = this.noViewRefreshContext(command, expectedDigest)
      if (enabledRequired && !current.enabled) throw new Error('The refresh extension is disabled')
      const previous = current.validate(records.find(entry => entry.command === command && entry.digest === expectedDigest))
      result = change(previous)
      if (result === previous) return records
      if (!result) throw new Error('Refresh state changed')
      return [...records.filter(entry => (entry.digest === expectedDigest || entry.digest === previousDigest) && (entry.command !== command || entry.digest !== expectedDigest)), result]
    })
    return result
  }
  /** Explicit setting; an off record can precede the first run and needs no argument values. */
  setNoViewRefresh(command: string, expectedDigest: string, enabled: boolean, input?: UserRaycastLaunchInput): UserRaycastNoViewRefresh {
    if (typeof enabled !== 'boolean') throw new Error('Invalid background refresh choice')
    const context = this.noViewRefreshContext(command, expectedDigest), previous = this.noViewRefresh(command, expectedDigest).record
    const supplied = input === undefined && (!enabled || previous?.launch) ? undefined : prepareUserRaycastLaunch(context.definition, input)
    if (supplied && supplied.launchType !== 'userInitiated') throw new Error('Automatic refresh cannot opt itself in')
    return this.changeNoViewRefresh(command, expectedDigest, enabled, previous => {
      if (previous?.enabled === enabled && input === undefined && !previous.defaultChoice) return previous
      const launch = supplied ?? previous?.launch ?? (enabled ? prepareUserRaycastLaunch(context.definition) : undefined)
      const { defaultChoice: _defaultChoice, ...retained } = previous ?? {}
      return Object.freeze({ ...retained, command, digest: expectedDigest, enabled, revision: randomUUID(), failures: previous?.failures ?? 0, ...(launch ? { launch } : {}) })
    })!
  }
  /** Called only when an explicit foreground run is actually admitted; this does not execute it. */
  recordNoViewManualRun(command: string, expectedDigest: string, input: UserRaycastLaunchInput, now: number): UserRaycastNoViewRefresh {
    if (!Number.isSafeInteger(now) || now < 0 || now > 8_640_000_000_000_000) throw new Error('Refresh clock is unavailable')
    const context = this.noViewRefreshContext(command, expectedDigest), launch = prepareUserRaycastLaunch(context.definition, input)
    if (launch.launchType !== 'userInitiated') throw new Error('Automatic refresh cannot opt itself in')
    return this.changeNoViewRefresh(command, expectedDigest, true, previous => {
      const { defaultChoice, ...retained } = previous ?? {}
      return Object.freeze({ ...retained, command, digest: expectedDigest, launch,
        enabled: defaultChoice ? true : previous?.enabled ?? true, revision: randomUUID(), lastRun: now, failures: previous?.failures ?? 0 })
    })!
  }
  /** Called after the Owner claims the one-shot slot; choice and exact captured inputs must still match. */
  beginNoViewRefreshNow(target: UserRaycastNoViewRefreshTarget, now: number): UserRaycastNoViewRefresh {
    if (!Number.isSafeInteger(now) || now < 0 || now > 8_640_000_000_000_000) throw new Error('Refresh clock is unavailable')
    const captured = this.prepareNoViewRefreshNow(target.command, target.digest)
    if (captured.revision !== target.revision || captured.interval !== target.interval || JSON.stringify(captured.launch) !== JSON.stringify(target.launch)) throw new Error('Refresh request changed')
    return this.changeNoViewRefresh(target.command, target.digest, true, previous => {
      if (previous?.revision !== target.revision || JSON.stringify(previous?.launch ?? captured.launch) !== JSON.stringify(target.launch)) throw new Error('Refresh request changed')
      return Object.freeze({ ...previous, command: target.command, digest: target.digest, launch: captured.launch, enabled: previous?.enabled ?? false,
        ...(!previous || previous.defaultChoice ? { defaultChoice: true as const } : {}), revision: randomUUID(), lastRun: now, failures: previous?.failures ?? 0 })
    })!
  }
  /** A scheduled run can only consume an enabled, unchanged choice and its already saved inputs. */
  beginNoViewRefresh(command: string, expectedDigest: string, revision: string, now: number): UserRaycastNoViewRefresh {
    if (!Number.isSafeInteger(now) || now < 0 || now > 8_640_000_000_000_000) throw new Error('Refresh clock is unavailable')
    return this.changeNoViewRefresh(command, expectedDigest, true, previous => {
      if (!previous || previous.revision !== revision) throw new Error('Refresh state changed')
      if (!previous.enabled || !previous.launch) throw new Error('Background refresh is not enabled')
      return Object.freeze({ ...previous, revision: randomUUID(), lastRun: now })
    })!
  }
  /** An outcome consumes its private run revision once; settings edits retire that receipt too. */
  finishNoViewRefresh(command: string, expectedDigest: string, revision: string, failed: boolean): boolean {
    if (typeof failed !== 'boolean') throw new Error('Invalid refresh outcome')
    if (!this.noViewRefreshContext(command, expectedDigest).enabled) return false
    const record = this.noViewRefresh(command, expectedDigest).record
    if (!record || record.revision !== revision) return false
    let accepted = false
    this.changeNoViewRefresh(command, expectedDigest, true, previous => {
      if (!previous || previous.revision !== revision) return previous
      if (previous.lastRun === undefined) throw new Error('Refresh run has not started')
      const { lastError: _lastError, ...retained } = previous
      accepted = true
      return Object.freeze({ ...retained, revision: randomUUID(), failures: failed ? Math.min(16, previous.failures + 1) : 0,
        ...(failed ? { lastError: NO_VIEW_REFRESH_ERROR } : {}) })
    })
    return accepted
  }
  confirmationChoices(extensionId: string, command: string, expectedDigest: string): UserRaycastAlertChoices {
    const current = (): void => {
      this.requireSupportIdentity(extensionId, expectedDigest)
      const snapshot = this.inspectSnapshot(this.path('current'))!
      if (candidate(snapshot.files, command).extensionId !== extensionId) throw Error('Confirmation command identity changed')
    }
    current(); this.statePath(extensionId)
    return createUserRaycastAlertChoices(join(this.path('state'), `${extensionId}.json.confirmation-dialogs.v1.json`), extensionId).bind(command, expectedDigest, current)
  }
  /** An explicit command-settings operation; disabled commands remain manageable. */
  resetConfirmationDialogs(command: string, expectedDigest: string): void {
    const snapshot = this.inspectSnapshot(this.path('current')), trust = this.readDecision()
    if (!snapshot || snapshot.candidate.digest !== expectedDigest || trust.digest !== expectedDigest) throw Error('Confirmation installation changed')
    const selected = candidate(snapshot.files, command)
    this.statePath(selected.extensionId)
    createUserRaycastAlertChoices(join(this.path('state'), `${selected.extensionId}.json.confirmation-dialogs.v1.json`), selected.extensionId).reset(command, expectedDigest)
  }
  /** A negative discovery hint only; any present or uncertain state still needs full authentication. */
  mayHaveSavedMenuState(): boolean {
    try {
      const root = canonicalSupportRoot(this.root)
      try { lstatSync(join(root.path, 'state')); return true }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return true }
      const current = canonicalSupportRoot(this.root)
      return current.path !== root.path || !sameDirectory(current.identity, root.identity) || current.ancestors.length !== root.ancestors.length
        || root.ancestors.some((before, index) => before.path !== current.ancestors[index]!.path || !sameDirectory(before, current.ancestors[index]!))
    } catch { return true }
  }
  /** Negative discovery only: present or uncertain sidecars still require full bundle authentication. */
  mayHaveNoViewRefreshState(extensionId: string): boolean {
    if (!ID.test(extensionId)) return true
    if (!this.mayHaveSavedMenuState()) {
      try { lstatSync(this.path('state')); return true }
      catch (error) { return (error as NodeJS.ErrnoException).code !== 'ENOENT' }
    }
    try {
      const root = canonicalSupportRoot(this.path('state')), file = join(root.path, extensionId + '.json.command-refresh.v1.json')
      try { lstatSync(file); return true }
      catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') return true }
      const current = canonicalSupportRoot(this.path('state'))
      if (current.path !== root.path || !sameDirectory(current.identity, root.identity) || current.ancestors.length !== root.ancestors.length
        || root.ancestors.some((before, index) => before.path !== current.ancestors[index]!.path || !sameDirectory(before, current.ancestors[index]!))) return true
      // A concurrent creation can only delay discovery, never grant execution authority.
      try { lstatSync(file); return true }
      catch (error) { return (error as NodeJS.ErrnoException).code !== 'ENOENT' }
    } catch { return true }
  }
  /** Inert cold reads never activate a command, create files, or import its JavaScript. */
  menuRecords(): readonly UserRaycastSavedMenu[] {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot || !decision.enabled || decision.digest !== snapshot.candidate.digest) return Object.freeze([])
    return this.snapshotMenuRecords(snapshot)
  }
  private snapshotMenuRecords(snapshot: InstallSnapshot): readonly UserRaycastSavedMenu[] {
    const manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { commands: ManifestCommand[] }
    return Object.freeze((this.menuState(snapshot.candidate.extensionId)?.read() ?? []).filter(entry => entry.digest === snapshot.candidate.digest).map(entry => {
      const command = manifest.commands.find(item => item.name === entry.command)
      if (!command || candidate(snapshot.files, entry.command, snapshot.candidate.digest).mode !== 'menu-bar' || JSON.stringify(prepareUserRaycastLaunch(command, entry.launch)) !== JSON.stringify(entry.launch)) throw new Error('Saved menu command changed')
      return entry
    }))
  }
  /** One fresh authenticated read for cold restoration, without unrelated command inventory metadata. */
  /** Captures never escape this synchronous call; each digest slot completes its own creator once. */
  static savedMenuSnapshotBatch(installs: readonly UserRaycastInstall[], hashBatch: UserRaycastHashBatch): readonly UserRaycastSavedMenuOutcome[] {
    if (!Array.isArray(installs) || installs.length < 1 || installs.length > 8
      || installs.some((install, index) => installs.slice(0, index).some(previous => previous.sameInstallation(install)))) throw new Error('Invalid saved-menu snapshot batch')
    const captures: Array<{ install: UserRaycastInstall; capture?: SavedMenuCapture; job?: number }> = []
    const jobs: Uint8Array[][] = []
    try {
      for (const install of installs) {
        const capture = install.captureSnapshot(install.path('current'))
        const item = { install, ...(capture ? { capture, job: jobs.length } : {}) }
        captures.push(item)
        if (capture) jobs.push(frameSavedMenuFiles(capture.files))
      }
      let digests: readonly string[] = []
      let hashFailure: { error: unknown } | undefined
      try {
        digests = jobs.length ? hashBatch(jobs) : []
        if (!Array.isArray(digests) || digests.length !== jobs.length) throw new Error('Invalid saved-menu batch digests')
        for (let index = 0; index < digests.length; index++) {
          const item = Object.getOwnPropertyDescriptor(digests, String(index))
          if (!item || !Object.hasOwn(item, 'value') || typeof item.value !== 'string' || !/^[a-f0-9]{64}$/.test(item.value)) throw new Error('Invalid saved-menu batch digest')
        }
      } catch (error) { hashFailure = { error } }
      return Object.freeze(captures.map(({ install, capture, job }): UserRaycastSavedMenuOutcome => {
        if (capture && hashFailure) return Object.freeze({ ok: false, error: hashFailure.error })
        try {
          const snapshot = install.savedMenuSnapshotFrom(capture ? install.completeSnapshot(capture, digests[job!]) : undefined)
          return Object.freeze({ ok: true, ...(snapshot ? { snapshot } : {}) })
        } catch (error) { return Object.freeze({ ok: false, error }) }
      }))
    } finally {
      for (const item of captures) item.capture?.files.clear()
      for (const spans of jobs) spans.length = 0
      jobs.length = 0
      captures.length = 0
    }
  }
  savedMenuSnapshot(): UserRaycastSavedMenuSnapshot | undefined {
    return this.savedMenuSnapshotFrom(this.inspectSnapshot(this.path('current')))
  }
  private savedMenuSnapshotFrom(snapshot: InstallSnapshot | undefined): UserRaycastSavedMenuSnapshot | undefined {
    const decision = this.readDecision()
    if (!snapshot || decision.digest !== snapshot.candidate.digest) return
    const identity = installationIdentity(snapshot)
    if (!decision.enabled) return Object.freeze({ ...identity, enabled: false, records: Object.freeze([]) })
    try {
      const records = this.snapshotMenuRecords(snapshot)
      const icon = records.some(record => record.button) ? Buffer.from(snapshot.files.get('icon.png')!) : undefined
      return Object.freeze({ ...identity, enabled: true, records, ...(icon ? { icon } : {}) })
    } catch (error) {
      // Catalog membership/namespace must still be checked before callers handle a state error.
      return Object.freeze({ ...identity, enabled: true, records: Object.freeze([]), error: error instanceof Error ? error : new Error('Saved extension menus are unavailable') })
    }
  }
  /** Authenticated inert artwork for cold native buttons; never reads or imports a module. */
  menuIcon(command: string, expectedDigest: string): Buffer {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot || !decision.enabled || decision.digest !== expectedDigest || snapshot.candidate.digest !== expectedDigest
      || candidate(snapshot.files, command, snapshot.candidate.digest).mode !== 'menu-bar' || !validMenuIcon(snapshot.files.get('icon.png'))) throw new Error('Saved menu icon changed')
    return Buffer.from(snapshot.files.get('icon.png')!)
  }
  /** Explicit Host activation only; enablement and discovery never call this method. */
  activateMenu(command: string, input: UserRaycastLaunchInput, expectedDigest: string): void {
    const prepared = this.prepareCommandLaunch(command, input, expectedDigest)
    if (prepared.candidate.mode !== 'menu-bar') throw new Error('Only menu commands can be activated')
    const entry = Object.freeze({ command, digest: expectedDigest, launch: prepared.launch })
    const previousDigest = this.inspect('previous')?.digest
    this.menuState(prepared.candidate.extensionId, true)!.update(records => {
      const previous = records.find(record => record.command === command && record.digest === expectedDigest)
      return [...records.filter(record => (record.digest === expectedDigest || record.digest === previousDigest) && (record.command !== command || record.digest !== expectedDigest)),
        { ...(previous && JSON.stringify(previous.launch) === JSON.stringify(entry.launch) ? previous : {}), ...entry }]
    })
  }
  updateMenuButton(extensionId: string, command: string, expectedDigest: string, launch: UserRaycastLaunchInput, root: unknown): void {
    const button = userRaycastMenuButton(root)
    if (button === undefined) return
    const prepared = this.prepareCommandLaunch(command, launch, expectedDigest)
    if (prepared.candidate.extensionId !== extensionId || prepared.candidate.mode !== 'menu-bar') throw new Error('Saved menu identity changed')
    const store = this.menuState(extensionId)
    if (!store) throw new Error('This menu has not been explicitly activated')
    store.update(records => {
      const entry = records.find(entry => entry.digest === expectedDigest && entry.command === command)
      if (!entry || JSON.stringify(entry.launch) !== JSON.stringify(prepared.launch)) throw new Error('Saved menu launch changed')
      const { button: _previousButton, ...retained } = entry
      return records.map(record => record !== entry ? record : { ...retained, ...(button === null ? {} : { button }) })
    }, { preserveOnCapacity: true })
  }
  /** Bounded Host-derived timing, bound to the existing explicit activation; never activates code. */
  updateMenuRefresh(command: string, expectedDigest: string, launch: UserRaycastLaunchInput, refresh: UserRaycastMenuRefresh): void {
    const prepared = this.prepareCommandLaunch(command, launch, expectedDigest)
    if (prepared.candidate.mode !== 'menu-bar' || prepared.interval === undefined) throw new Error('This menu has no refresh interval')
    const store = this.menuState(prepared.candidate.extensionId)
    if (!store) throw new Error('This menu has not been explicitly activated')
    store.update(records => {
      const entry = records.find(entry => entry.digest === expectedDigest && entry.command === command)
      if (!entry || JSON.stringify(entry.launch) !== JSON.stringify(prepared.launch)) throw new Error('Saved menu launch changed')
      return records.map(record => record !== entry ? record : { ...entry, refresh })
    })
  }
  deactivateMenu(command: string, expectedDigest: string): void {
    const selected = this.inspect('current'), trust = this.readDecision()
    if (!selected || selected.digest !== expectedDigest || trust.digest !== expectedDigest || !COMMAND.test(command)) throw new Error('Saved menu identity changed')
    this.menuState(selected.extensionId)?.update(records => records.filter(entry => entry.command !== command || entry.digest !== expectedDigest))
  }
  /** Inert metadata from the same bytes whose digest was admitted; no live-source reread or command import. */
  launchInfo(selectedCommand?: string): UserRaycastLaunchInfo | undefined {
    const snapshot = this.inspectSnapshot(this.path('current'))
    if (!snapshot || snapshot.candidate.digest !== this.readDecision().digest) return
    const selected = selectedCommand === undefined ? snapshot.candidate : candidate(snapshot.files, selectedCommand)
    const manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { commands: ManifestCommand[] }
    const command = manifest.commands.find(command => command.name === selected.command)!
    return commandLaunchInfo(selected, command, () => this.commandMetadataStore(selected.extensionId)?.get(selected.command))
  }
  /** Read-only Host discovery; visibility is not execution approval or an enablement action. */
  inventory(options?: UserRaycastInventoryOptions): UserRaycastInstalledInventory | undefined {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot || snapshot.candidate.digest !== decision.digest) return
    const manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { icon?: unknown; commands: ManifestCommand[] }
    const readArtwork = options?.launcherArtwork === true ? createUserRaycastLauncherArtwork(snapshot.files, manifest.icon) : undefined
    const refresh = new Map<string, UserRaycastRefreshStatus>()
    const canEnableRefresh = new Set<string>()
    if (decision.enabled) {
      try {
        for (const setting of this.readNoViewRefreshSettings(snapshot, manifest.commands)) {
          refresh.set(setting.command,
          Object.freeze({ state: setting.enabled ? 'on' : 'off', ...(setting.lastError === undefined ? {} : { error: setting.lastError }) }))
          if (!setting.requiresManualRun) canEnableRefresh.add(setting.command)
        }
      } catch {
        // Mutable refresh metadata must not hide otherwise authenticated commands.
        for (const command of manifest.commands) if (command.mode === 'no-view' && userRaycastRefreshInterval(command.interval, 'no-view') !== undefined) refresh.set(command.name,
          Object.freeze({ state: 'unavailable', error: 'Background refresh details could not be read. Review this installation.' }))
      }
    }
    const commands = manifest.commands.map((command): UserRaycastInstalledCommand => {
      if (!['view', 'no-view', 'menu-bar'].includes(command.mode as string)) return Object.freeze({ command: command.name, unavailableReason: 'unsupported-mode' })
      if (!snapshot.files.has(`${command.name}.js`)) return Object.freeze({ command: command.name, unavailableReason: 'not-built' })
      if (command.mode === 'menu-bar' && !validMenuIcon(snapshot.files.get('icon.png'))) return Object.freeze({ command: command.name, unavailableReason: 'unsupported-menu-icon' })
      // The whole installed bundle was authenticated once above, not once per command.
      const selected = candidate(snapshot.files, command.name, snapshot.candidate.digest)
      let privateMetadata = false
      const readSubtitle = () => {
        privateMetadata = true
        const value = this.commandMetadataStore(snapshot.candidate.extensionId)?.get(command.name)
        privateMetadata = value !== undefined
        return value
      }
      const backgroundRefresh = refresh.get(command.name)
      try { return Object.freeze({ command: command.name, mode: selected.mode ?? 'view', launch: commandLaunchInfo(selected, command, readSubtitle), ...(backgroundRefresh === undefined ? {} : { backgroundRefresh }), ...(canEnableRefresh.has(command.name) ? { canEnableBackgroundRefresh: true as const } : {}), ...(readArtwork === undefined ? {} : { launcherArtwork: readArtwork(command) }) }) }
      catch { return Object.freeze({ command: command.name, unavailableReason: privateMetadata ? 'metadata-unavailable' : 'unsupported-metadata' }) }
    })
    const ownerOrAuthorName = userRaycastOwnerOrAuthorName(manifest)
    return Object.freeze({ candidate: snapshot.candidate, enabled: decision.enabled, ...(ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName }), commands: Object.freeze(commands) })
  }
  private preferenceContext(command: string, expectedDigest: string) {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot || snapshot.candidate.digest !== expectedDigest || decision.digest !== expectedDigest) throw Error('Extension preference identity changed')
    const selected = candidate(snapshot.files, command), manifest: unknown = JSON.parse(snapshot.files.get('package.json')!.toString('utf8'))
    const definitions = userRaycastPreferenceDefinitions(manifest, selected.command), root = canonicalSupportRoot(this.root)
    const current = (): void => {
      const next = canonicalSupportRoot(this.root), installed = this.inspect('current')
      if (next.path !== root.path || !sameDirectory(next.identity, root.identity) || next.ancestors.length !== root.ancestors.length
        || root.ancestors.some((before, index) => before.path !== next.ancestors[index]!.path || !sameDirectory(before, next.ancestors[index]!))
        || !installed || installed.extensionId !== selected.extensionId || installed.digest !== expectedDigest || this.readDecision().digest !== expectedDigest) throw Error('Extension preference identity changed')
    }
    const store = (create: boolean) => {
      current()
      const state = this.path('state')
      if (create) this.statePath(selected.extensionId)
      else {
        try { if (!lstatSync(state).isDirectory()) throw Error('Preference storage must be a real directory') }
        catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error }
      }
      return createUserRaycastPreferenceStore(join(state, `${selected.extensionId}.json.preferences.v1.json`), selected.extensionId, current)
    }
    const result = (saved: UserRaycastSavedPreferences) => {
      current()
      const values = userRaycastPreferenceValues(definitions, saved.values)
      return Object.freeze({ extensionId: selected.extensionId, command: selected.command, digest: selected.digest, definitions, values, revision: saved.revision, invalidSaved: userRaycastInvalidPreferences(definitions, saved.values),
        missingRequired: Object.freeze(definitions.filter(definition => definition.required && (!Object.hasOwn(values, definition.name) || values[definition.name] === '')).map(definition => definition.name)) })
    }
    return { definitions, store, result }
  }
  /** Private Host metadata for an exact approved command, including disabled installations. Never imports code or creates state on discovery. */
  preferences(command: string, expectedDigest: string) {
    const context = this.preferenceContext(command, expectedDigest)
    return context.result(context.store(false)?.read() ?? { revision: null, values: Object.freeze({}) })
  }
  updatePreferences(command: string, expectedDigest: string, revision: string | null, patch: unknown): ReturnType<UserRaycastInstall['preferences']> {
    const context = this.preferenceContext(command, expectedDigest), edits = userRaycastPreferencePatch(context.definitions, patch)
    const saved = context.store(true)!.update(revision, edits, values => { userRaycastPreferenceValues(context.definitions, values) })
    return context.result(saved)
  }
  /** Admit a command intent before any old runtime is retired; execution still rechecks the pinned digest. */
  prepareCommandLaunch(selectedCommand?: string, input?: UserRaycastLaunchInput, expectedDigest?: string): UserRaycastPreparedCommand {
    const snapshot = this.inspectSnapshot(this.path('current')), decision = this.readDecision()
    if (!snapshot) throw new UserRaycastCommandLaunchError('not-installed')
    if (snapshot.candidate.digest !== decision.digest) throw new UserRaycastCommandLaunchError('not-approved')
    if (!decision.enabled) throw new UserRaycastCommandLaunchError('disabled')
    if (expectedDigest !== undefined && expectedDigest !== snapshot.candidate.digest) throw new UserRaycastCommandLaunchError('changed')
    let target: UserRaycastCandidate
    try { target = selectedCommand === undefined ? snapshot.candidate : candidate(snapshot.files, selectedCommand) }
    catch { throw new UserRaycastCommandLaunchError('not-installed') }
    const manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { commands: ManifestCommand[] }
    let launch: UserRaycastLaunchProps, info: UserRaycastLaunchInfo | undefined
    try {
      launch = prepareUserRaycastLaunch(manifest.commands.find(item => item.name === target.command), input)
      info = commandLaunchInfo(target, manifest.commands.find(item => item.name === target.command)!, () => this.commandMetadataStore(target.extensionId)?.get(target.command))
    }
    catch { throw new UserRaycastCommandLaunchError('invalid-input') }
    if (!info || info.digest !== target.digest) throw new UserRaycastCommandLaunchError('changed')
    const ownerOrAuthorName = userRaycastOwnerOrAuthorName(manifest)
    const interval = target.mode === undefined ? undefined : userRaycastRefreshInterval(manifest.commands.find(item => item.name === target.command)?.interval, target.mode)
    return Object.freeze({ candidate: target, launch, info, ...(interval === undefined ? {} : { interval }), ...(ownerOrAuthorName === undefined ? {} : { ownerOrAuthorName }) })
  }
  /** Called by the current approved child service; the caller never chooses its namespace. */
  updateCommandMetadata(extensionId: string, command: string, expectedDigest: string, value: unknown): string | null | undefined {
    const metadata = snapshotUserRaycastCommandMetadata(value)
    if (!metadata) throw new Error('Invalid command metadata')
    this.requireSupportIdentity(extensionId, expectedDigest)
    const snapshot = this.inspectSnapshot(this.path('current'))!, selected = candidate(snapshot.files, command)
    if (selected.extensionId !== extensionId || selected.digest !== expectedDigest) throw new Error('Command metadata identity changed')
    if (metadata.subtitle === undefined) return
    const manifest = JSON.parse(snapshot.files.get('package.json')!.toString('utf8')) as { commands: Array<{ name: string; subtitle?: unknown }> }
    const subtitle = metadata.subtitle === null ? manifest.commands.find(item => item.name === command)!.subtitle : metadata.subtitle
    if (subtitle !== undefined && (typeof subtitle !== 'string' || !snapshotUserRaycastCommandMetadata({ subtitle }))) throw new Error('Invalid command metadata')
    const store = this.commandMetadataStore(extensionId, true)!
    if (metadata.subtitle === null) { if (store.has(command)) store.remove(command) }
    else if (store.get(command) !== metadata.subtitle) store.set(command, metadata.subtitle)
    return subtitle as string | undefined ?? null
  }
  status(): Readonly<{ candidate?: UserRaycastCandidate; digest: string; enabled: boolean; hasPrevious: boolean; installed: boolean; mode?: 'no-view' | 'menu-bar' }> {
    const trust = this.readDecision()
    const current = this.inspect('current')
    const candidate = this.inspect('stage')
    return Object.freeze({ ...(candidate ? { candidate } : {}), ...(current?.mode ? { mode: current.mode } : {}), digest: current?.digest ?? '', enabled: trust.enabled, hasPrevious: this.inspect('previous') !== undefined, installed: current !== undefined && current.digest === trust.digest })
  }
  /** Inert staged identity only; this is never an installed or enabled command. */
  reviewCandidate(): UserRaycastInstallIdentity | undefined {
    const snapshot = this.inspectSnapshot(this.path('stage'))
    return snapshot ? installationIdentity(snapshot) : undefined
  }
  /** Inert current-byte identity for resolution, including unapproved bytes; never execution admission. */
  reviewCurrentIdentity(): UserRaycastInstallIdentity | undefined {
    const directory = this.path('current'), snapshot = this.inspectSnapshot(directory)
    if (snapshot) return installationIdentity(snapshot)
    try { lstatSync(directory) } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error }
    throw new Error('Installed identity is unavailable; recovery is required')
  }
  /** Authenticated installed identity without reading or depending on mutable private command state. */
  installedIdentity(): UserRaycastInstallIdentity | undefined {
    const snapshot = this.inspectSnapshot(this.path('current'))
    return snapshot && snapshot.candidate.digest === this.readDecision().digest ? installationIdentity(snapshot) : undefined
  }
  /** Read-only recovery admission; callers bind this identity to their owned namespace before rotation. */
  previousIdentity(): UserRaycastInstallIdentity | undefined {
    const snapshot = this.inspectSnapshot(this.path('previous'))
    return snapshot ? installationIdentity(snapshot) : undefined
  }
  prepare(folder: string, command?: string): UserRaycastCandidate {
    this.ensureRoot()
    return this.prepareFiles(readFiles(folder), command)
  }
  /** Host-only transfer of an already reviewed immutable candidate; never reread its live source. */
  prepareReviewed(source: UserRaycastInstall, expectedDigest: string): UserRaycastCandidate {
    const snapshot = source.inspectSnapshot(source.path('stage'))
    if (!snapshot || snapshot.candidate.digest !== expectedDigest) throw new Error('Reviewed candidate changed; review it again')
    this.ensureRoot()
    return this.prepareFiles(snapshot.files, snapshot.candidate.command)
  }
  private prepareFiles(files: UserRaycastFiles, command?: string): UserRaycastCandidate {
    if (files.size >= MAX_FILES || [...files.values()].reduce((total, bytes) => total + bytes.length, 0) > MAX_BYTES - 4096) throw new Error('Extension bundle leaves no room for selection metadata')
    const selected = candidate(files, command)
    const temporary = this.path(`stage.${randomUUID()}`)
    writeUserRaycastFiles(temporary, files)
    try {
      save(join(temporary, 'selection.json'), selected)
      if (this.inspectDirectory(temporary)?.digest !== selected.digest) throw new Error('Extension candidate changed during staging')
      rmSync(this.path('stage'), { recursive: true, force: true })
      renameSync(temporary, this.path('stage'))
      return selected
    } finally { rmSync(temporary, { recursive: true, force: true }) }
  }
  private inspectDirectory(directory: string): UserRaycastCandidate | undefined { return this.inspectSnapshot(directory)?.candidate }
  approve(expectedDigest: string): void {
    const staged = this.inspect('stage')
    if (!staged || staged.digest !== expectedDigest) throw new Error('Candidate digest changed; review it again')
    this.ensureRoot()
    const current = this.inspect('current')
    const previous = this.inspect('previous')
    if (existsSync(this.path('current')) && !current) throw new Error('Current installation is invalid; recover it before updating')
    if (existsSync(this.path('previous')) && !previous) throw new Error('Previous installation is invalid; recover it before updating')
    if (previous && current?.digest !== this.readDecision().digest) throw new Error('Interrupted installation; recover the previous version before updating')
    // State is written last. On interruption the old current remains recoverable in previous.
    rmSync(this.path('previous'), { recursive: true, force: true })
    if (existsSync(this.path('current'))) renameSync(this.path('current'), this.path('previous'))
    renameSync(this.path('stage'), this.path('current'))
    save(this.path('trust.json'), { digest: staged.digest, enabled: false })
    if (current && !this.inspect('previous')) throw new Error('Previous installation was not retained')
  }
  enable(): void {
    const status = this.status()
    if (!status.installed) throw new Error('Approved extension is unavailable')
    save(this.path('trust.json'), { digest: status.digest, enabled: true })
  }
  disable(): void { this.ensureRoot(); save(this.path('trust.json'), { ...this.readDecision(), enabled: false }) }
  runtimeDir(): string | undefined { const status = this.status(); return status.installed && status.enabled ? this.path('current') : undefined }
  statePath(extensionId: string): string {
    if (!ID.test(extensionId)) throw new Error('Invalid extension storage identity')
    this.ensureRoot()
    const state = this.path('state')
    if (existsSync(state) && !lstatSync(state).isDirectory()) throw new Error('Extension state must be a real directory')
    mkdirSync(state, { recursive: true, mode: 0o700 })
    return join(state, `${extensionId}.json`)
  }
  private requireSupportIdentity(extensionId: string, expectedDigest: string): void {
    if (!ID.test(extensionId)) throw new Error('Invalid extension support identity')
    const selected = this.inspect('current'), trust = this.readDecision()
    if (!selected || selected.extensionId !== extensionId || selected.digest !== expectedDigest || trust.digest !== selected.digest || !trust.enabled) throw new Error('Approved extension must be enabled with matching support identity')
  }
  /** Private Host token storage; logical installation/provider identity is never selected by a renderer path. */
  oauthTokens(installationId: string, providerId: string, expectedDigest: string, codec: LauncherSecretCodec, isCurrent: () => boolean = () => true) {
    const selected = this.inspect('current')
    if (!selected) throw Error('Approved extension OAuth identity is unavailable')
    const identity = snapshotUserRaycastOAuthCredentialIdentity({ installationId, extensionId: selected.extensionId, providerId }), root = canonicalSupportRoot(this.root)
    const current = (): void => {
      if (!isCurrent()) throw Error('OAuth caller is no longer current')
      const next = canonicalSupportRoot(this.root)
      if (next.path !== root.path || !sameDirectory(next.identity, root.identity) || next.ancestors.length !== root.ancestors.length
        || root.ancestors.some((before, index) => before.path !== next.ancestors[index]!.path || !sameDirectory(before, next.ancestors[index]!))) throw Error('OAuth installation identity changed')
      this.requireSupportIdentity(identity.extensionId, expectedDigest)
      if (!isCurrent()) throw Error('OAuth caller is no longer current')
    }
    current()
    const store = (create: boolean) => {
      current(); const state = this.path('state')
      if (create) this.statePath(identity.extensionId)
      else { try { if (!lstatSync(state).isDirectory()) throw Error('OAuth state is unavailable') } catch (error) { if ((error as NodeJS.ErrnoException).code === 'ENOENT') return; throw error } }
      const providerKey = createHash('sha256').update(identity.providerId).digest('hex')
      const file = join(state, `${identity.extensionId}.oauth.${providerKey}.v1.json`)
      return createUserRaycastOAuthCredentialStore(file, identity, codec, current, undefined, (bytes, staging) => admitUserRaycastOAuthCredentialBytes(state, file, bytes, staging))
    }
    return Object.freeze({
      get: () => store(false)?.get(),
      set: (raw: UserRaycastOAuthTokenOptions | UserRaycastOAuthTokenResponse): void => { const values = snapshotUserRaycastOAuthTokens(raw); store(true)!.set(values) },
      remove: (): void => { store(false)?.remove() },
    })
  }
  /** Locators only, not proof of cache ownership. Existing reserved contents must be admitted by the private backend. */
  cacheLocators(extensionId: string, expectedDigest: string): UserRaycastCacheLocators {
    this.requireSupportIdentity(extensionId, expectedDigest)
    const install = canonicalSupportRoot(this.root), state = join(install.path, 'state')
    const support = canonicalSupportRoot(join(state, `${extensionId}.support`))
    const locators = Object.freeze({ extensionId, supportPath: support.path, root: join(support.path, 'tockteam-cache-v1'),
      ownershipReceipt: join(state, `${extensionId}.cache-owner.v1.json`), ancestors: Object.freeze([...install.ancestors, ...support.ancestors]) })
    if (Buffer.byteLength(JSON.stringify(locators)) > 32 * 1024) throw new Error('Cache ancestry exceeds its receipt bound')
    return locators
  }
  /** Called only by the Host's approved manual start, never by discovery or snapshot reads. */
  prepareSupportDirectory(extensionId: string, expectedDigest: string): Readonly<{ path: string; discardIfEmpty(): void }> {
    this.requireSupportIdentity(extensionId, expectedDigest)
    const root = canonicalSupportRoot(this.root)
    this.statePath(extensionId) // Keep the existing state path and its directory-creation contract.
    const state = join(root.path, 'state'), stateIdentity = directoryIdentity(state), path = join(state, `${extensionId}.support`)
    const checkParents = (): void => {
      const current = canonicalSupportRoot(this.root)
      if (current.path !== root.path || !sameDirectory(current.identity, root.identity) || current.ancestors.length !== root.ancestors.length
        || root.ancestors.some((before, index) => before.path !== current.ancestors[index]!.path || !sameDirectory(before, current.ancestors[index]!))) throw new Error('Support ancestry changed')
      directoryIdentity(state, stateIdentity)
    }
    checkParents()
    let created = false
    try { lstatSync(path) } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
      mkdirSync(path, { mode: 0o700 }) // Exclusive, final component only; existing contents are user data.
      created = true
    }
    const identity = directoryIdentity(path)
    const discardIfEmpty = (): void => {
      if (!created) return
      try { checkParents(); directoryIdentity(path, identity); rmdirSync(path) }
      catch { /* Nonempty, missing, replaced or unprovable data is never recursively removed. */ }
    }
    try { checkParents() } catch (error) { discardIfEmpty(); throw error }
    return Object.freeze({ path, discardIfEmpty })
  }
  snapshotTo(directory: string, selectedCommand?: string): UserRaycastCandidate {
    const status = this.status()
    if (!status.installed || !status.enabled) throw new Error('Approved extension is not enabled')
    if (!isAbsolute(directory) || existsSync(directory)) throw new Error('Snapshot destination must not exist')
    const files = readFiles(this.path('current'))
    const selected = JSON.parse(files.get('selection.json')?.toString('utf8') ?? 'null') as UserRaycastCandidate
    files.delete('selection.json')
    const actual = candidate(files, selected?.command)
    if (actual.digest !== status.digest || JSON.stringify(actual) !== JSON.stringify(selected)) throw new Error('Approved extension changed before launch')
    // Resolve another command only after authenticating the saved selection and the entire approved bundle.
    const target = selectedCommand === undefined ? actual : candidate(files, selectedCommand)
    writeUserRaycastFiles(directory, files)
    return target
  }
  recoverPrevious(): void {
    const previous = this.inspect('previous')
    if (!previous) throw new Error('No previous extension to recover')
    // Publish the recovered approval before consuming the retryable previous copy.
    save(this.path('trust.json'), { digest: previous.digest, enabled: false })
    rmSync(this.path('current'), { recursive: true, force: true })
    renameSync(this.path('previous'), this.path('current'))
  }
  remove(): void {
    this.ensureRoot()
    this.disable()
    for (const name of ['stage', 'current', 'previous', 'state']) rmSync(this.path(name), { recursive: true, force: true })
    save(this.path('trust.json'), { digest: '', enabled: false })
  }
}
