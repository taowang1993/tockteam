import { createHash } from 'node:crypto'
import { lstatSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { readTrustedRaycastFileSnapshot } from './trusted-raycast-artifact-admission.ts'

// SDK 1.104.19, recorded in 2026-10-29-raycast-reviewed-builds.json. The manifest
// only permits a bounded read. Only the complete normalized digest admits the result.
// This grants neither execution approval nor access to a Linear account.
export const LINEAR_BUILD = Object.freeze({
  source: 'https://github.com/raycast/extensions/tree/1063bfaa34be81528c4e397c91b57c42ec370d79/extensions/linear',
  rawCommandBytes: 222_172_154,
  files: 302,
  bytes: 43_850_613,
  digest: 'c6dd5924c9c9ba22cf3d2ed9035c4919607e933038c5a3f5b2f3040209b9b38b',
})

// An explicitly prepared copy keeps every command and adapts the search view and provider.
// It has its own review identity and requires its own public client registration.
export const LINEAR_SEARCH = Object.freeze({
  files: LINEAR_BUILD.files,
  bytes: 43_834_170,
  digest: '03f1279d65a790ab2cdd98fc59e176111261a72f766014bde71510a87cad0664',
})

// An independent review identity for the nine interactive, read-only commands.
// The other five entry points are absent from both the manifest and the file set.
export const LINEAR_VIEWS = Object.freeze({
  commands: Object.freeze(['search-issues', 'assigned-issues', 'created-issues', 'active-cycle', 'search-projects',
    'search-custom-views', 'search-documents', 'notifications', 'favorites']),
  files: 297,
  bytes: 29_455_644,
  digest: '8e76c62fdceaf15e7564bf1113a9c971d59ecc1e08665c7fed5794b83b2f81f4',
})

// Keep existing installations readable for recovery. Approval and registration
// still require the exact digest and never move to the corrected copy.
const previousViews = Object.freeze({
  files: 297,
  bytes: 29_455_200,
  digest: '0a866591a9b758233b06abf5c23edfab221cd5d06aeff7f3b7bbcc416ef6bc07',
})

const previousInbox = Object.freeze({
  files: 297,
  bytes: 29_455_708,
  digest: 'da4c951f6d0abe93a85f3ed6a46ca14087222956d68f23d988eb2f90441b3a30',
})

// The combined package reuses the nine exact read-only entry points. Installing
// it, approving it and registering its action provider are independent choices.
export const LINEAR_COMMANDS = Object.freeze({
  files: 302,
  bytes: 29_584_438,
  digest: '3ad77ad7315113539f5731bd5aac623e25c0dfc61451a14f5a561e810debcfbf',
})

// The previous menu showed recovery warnings but omitted empty inbox messages.
const warningCommands = Object.freeze({
  files: 302,
  bytes: 29_583_851,
  digest: '5028b2bdb31a61c0ffbc0f7db36874a3c6ab64631947b1d574eb920a2483d415',
})

// Existing menu installations keep their own approval and action registrations.
const previousCommands = Object.freeze({
  files: 302,
  bytes: 29_577_807,
  digest: '64f9524e6fac46e0ec393b961a6c6a8e48e572be32ac8919c89128972c1625b5',
})

const actionPackages = [previousCommands, warningCommands, LINEAR_COMMANDS]

export function linearActionScope(extensionId: string, digest: string, command: string, mode: string) {
  if (extensionId !== 'linear' || !actionPackages.some(pkg => pkg.digest === digest)) return
  if (command === 'create-issue' && mode === 'view' || command === 'create-issue-for-myself' && mode === 'no-view') return 'read,issues:create'
  if (command === 'quick-add-comment-to-issue' && mode === 'no-view') return 'read,comments:create'
  if (command === 'create-project' && mode === 'view' || command === 'unread-notifications' && mode === 'menu-bar') return 'read,write'
}

const reviewedViews = [previousViews, previousInbox, LINEAR_VIEWS, ...actionPackages]
export const REVIEWED_LINEAR_PACKAGES = Object.freeze([LINEAR_BUILD, LINEAR_SEARCH, ...reviewedViews])

export function isReadOnlyLinearView(extensionId: string, digest: string, command: string): boolean {
  return extensionId === 'linear' && ((digest === LINEAR_SEARCH.digest && command === 'search-issues')
    || (reviewedViews.some(view => view.digest === digest) && LINEAR_VIEWS.commands.includes(command)))
}

const emitted = { bytes: 9669, hash: 'be683c4133ada3a83db09a89ac7e817a7462e5a4abe57899aabe3ac2bb5e489d' }
const normalized = { bytes: 7115, hash: 'd5d53e9df33c6ecc81e9706352198d59a9cc14c9ba8057b0ea91c7591a5037c3' }

const search = { bytes: 7126, hash: '3ae429d1255133d734b6e9b3dc0d41acee417b06381f614d11db7cfe296ebba7' }
const priorViews = { bytes: 4194, hash: '70b93d52b64b5968c6eba43151e97e7f714707e39df042b13feadfc13dd4479f' }
const priorInbox = { bytes: 4228, hash: 'f99911b331aeeec8c07e65ee852de71db1d4c6d9c712578f959959e66f92279f' }
const views = { bytes: 4236, hash: '6d0efb10d7d82cfabb5cf31f053e7a869f7b5be74706e89a29c7e9c4fe450d97' }
const commands = { bytes: 6920, hash: '836b478e9fc2f306fdd945d418f0fd118cd6fe546ba18c30d2f311d5a2b56130' }
const warningManifest = { bytes: 6883, hash: '4136f6ca09efee8e51170db3bb6940c90d96674ccb400a5cd0b4d87eb7520195' }
const priorCommands = { bytes: 6849, hash: '955cc4ca2e785cc2c17d74aca3d029bd2ba05a4ecc2dad662945d8d97e4be11b' }
const manifests = { emitted, normalized, search, priorViews, priorInbox, views, priorCommands, warningManifest, commands }

export function matchesLinearManifest(bytes: Buffer, kind: keyof typeof manifests): boolean {
  const pin = manifests[kind]
  return bytes.length === pin.bytes && createHash('sha256').update(bytes).digest('hex') === pin.hash
}

export function readLinearManifest(directory: string, kind: keyof typeof manifests): Buffer | undefined {
  if (!isAbsolute(directory) || !lstatSync(directory).isDirectory()) return
  const file = join(directory, 'package.json')
  const stat = lstatSync(file, { bigint: true, throwIfNoEntry: false })
  const size = manifests[kind].bytes
  if (!stat?.isFile() || stat.size !== BigInt(size)) return
  const raw = readTrustedRaycastFileSnapshot(file, size, stat)
  if (!(raw.mode & 0o7000) && matchesLinearManifest(raw.bytes, kind)) return raw.bytes
}

export function linearPackageBudget(directory: string) {
  if (readLinearManifest(directory, 'normalized')) return LINEAR_BUILD
  if (readLinearManifest(directory, 'search')) return LINEAR_SEARCH
  if (readLinearManifest(directory, 'views')) return LINEAR_VIEWS
  if (readLinearManifest(directory, 'commands')) return LINEAR_COMMANDS
  if (readLinearManifest(directory, 'warningManifest')) return warningCommands
  if (readLinearManifest(directory, 'priorCommands')) return previousCommands
  if (readLinearManifest(directory, 'priorViews')) return previousViews
  if (readLinearManifest(directory, 'priorInbox')) return previousInbox
}

export function checkLinearDigest(digest: string, expected: string): void {
  if (digest !== expected) throw new Error('Extension exceeds the ordinary bundle bound and does not match the reviewed Linear digest')
}
