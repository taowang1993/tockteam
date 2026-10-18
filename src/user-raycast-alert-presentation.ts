import type { UserRaycastAlertRequest } from './user-raycast-alert-contract.ts'
import type { UserRaycastAlertArtwork } from './user-raycast-alert-artwork-contract.ts'
import type { UserRaycastAlertChoice } from './user-raycast-alert-choice.ts'

// TockTeam interaction/resource policies, not SDK specified deadlines or limits.
export const USER_RAYCAST_ALERT_LIMIT = 8
export const USER_RAYCAST_ALERT_ANSWER_MS = 60_000
export type UserRaycastAlertOrigin = Readonly<{ extensionId: string; command: string; digest: string; sessionId: string; revision: number; requestId: string }>
export type UserRaycastAlertPresentation = Readonly<{ result: Promise<UserRaycastAlertChoice>; closed: Promise<void>; close: () => void | Promise<void> }>
export type UserRaycastAlertDisplayRequest = UserRaycastAlertRequest & Readonly<{ origin: UserRaycastAlertOrigin; resolveArtwork?: (mode: 'light' | 'dark') => Promise<UserRaycastAlertArtwork> }>
export type UserRaycastAlertPresenter = (owner: Readonly<{ webContentsId: number }>, request: UserRaycastAlertDisplayRequest, current: () => boolean, signal: AbortSignal) => Promise<UserRaycastAlertPresentation>
export type UserRaycastAlertChoices = Readonly<{ get: (request: UserRaycastAlertRequest) => boolean | undefined; set: (request: UserRaycastAlertRequest, answer: boolean) => void }>
