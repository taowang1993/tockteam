import type { UserRaycastCandidate } from '../src/user-raycast-install.ts'
import type { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'

export type OwnedExternalEffectsCandidate = Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest' | 'mode'>
export type OwnedExternalEffectsSelectionCase = Readonly<{
  id: 'read-external-selected-text'
  title: 'Read External Selected Text'
  actionTitle: 'Read Selected Text'
  readyStatus: 'External Selection Ready'
  successStatus: 'External Selected Text Matched'
  api: 'getSelectedText()'
  text: 'Owned External Selected Text 李'
  kind: 'selection'
}>
export type OwnedExternalEffectsPasteCase = Readonly<{
  id: 'external-paste'
  title: 'External Clipboard Paste'
  actionTitle: 'Paste External Text'
  readyStatus: 'External Paste Ready'
  successStatus: 'External Paste Succeeded'
  api: 'Action.Paste'
  input: 'TockLauncher External Paste Check Complete 李'
  text: 'TockLauncher External Paste Check Complete 李'
  kind: 'paste'
}>

export const LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE: Readonly<{
  extensionId: 'owned-external-effects-proof'
  command: 'show'
  mode: 'view'
  digest: string
}>
export const OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT: 'Owned External Selected Text 李'
export const OWNED_EXTERNAL_EFFECTS_PASTE_TEXT: 'TockLauncher External Paste Check Complete 李'
export const OWNED_EXTERNAL_EFFECTS_SELECTION_CASE: OwnedExternalEffectsSelectionCase
export const OWNED_EXTERNAL_EFFECTS_PASTE_CASE: OwnedExternalEffectsPasteCase

export function ownedExternalEffectsFixtureFiles(): UserRaycastFiles
export function ownedExternalEffectsFixtureDigest(): string
export function ownedExternalEffectsCommandSource(): string
export function isOwnedExternalEffectsPasteRequest(candidate: unknown, request: unknown): boolean
export function isOwnedExternalEffectsSelection(candidate: unknown, value: unknown): value is 'Owned External Selected Text 李'
