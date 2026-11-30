import type { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import type { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { RosterSnapshot } from './user-raycast-roster-saved-state.mjs'

export const MAX_BUNDLE_BYTES: number
export const MAX_MANIFEST_BYTES: number
export const MAX_SOURCE_FILES: number
export const MAX_COMMANDS: number

export function prepareRosterFixture(root: string, options: {
  keyedCount: number
  largeTarget: boolean
  savedMenus: boolean
  existingState: boolean
  ensureCurrent: () => void
  onSeedProgress?: (count: number) => void
}): Promise<{
  catalog: UserRaycastInstallCatalog
  keyed: Readonly<{
    id: string
    install: UserRaycastInstall
    extensionId: string
    owner: string
    command: string
    builtCount: number
    digest: string
  }>[]
  privateMetadata: {
    subtitleRecords: number
    subtitleBytesPerRecord: number
    preferenceNamespaces: number
    savedMenuRecords: number
    valuesVerified: true
  } | undefined
  seededPrivateStateFolders: number
  fixtureSnapshot: RosterSnapshot
}>
