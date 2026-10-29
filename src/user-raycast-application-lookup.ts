import { isUserRaycastApplicationLookup, snapshotUserRaycastApplicationInfo, snapshotUserRaycastApplications, type UserRaycastApplicationLookup } from './user-raycast-contract.ts'
import { createUserRaycastReadChannel } from './user-raycast-read.ts'
import { snapshotUserRaycastFileIcon } from './user-raycast-file-icon.ts'

/** Private application reads, independent of action/native-mutation authority. */
export function createUserRaycastApplicationLookup(
  owner: Readonly<{ extensionId: string; sessionId: string; revision: () => number }>,
  send: (frame: object) => void,
): Readonly<{ lookup: (request: UserRaycastApplicationLookup, signal?: AbortSignal) => Promise<unknown>; receive: (frame: unknown) => boolean; close: () => void }> {
  return createUserRaycastReadChannel(owner, send, {
    channel: 'application', label: 'Application lookup', isRequest: isUserRaycastApplicationLookup,
    snapshot: (request, value) => request.kind === 'file-icon' || request.kind === 'system-icon' ? snapshotUserRaycastFileIcon({ source: value }) : request.kind === 'all' || request.kind === 'suitable' ? snapshotUserRaycastApplications(value)
      : value === null ? null : snapshotUserRaycastApplicationInfo(value),
  })
}
