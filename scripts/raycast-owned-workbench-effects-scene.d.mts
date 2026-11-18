import type { UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import type { UserRaycastCandidate } from '../src/user-raycast-install.ts'
import type { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'

export type OwnedWorkbenchEffectsPasteCase = Readonly<{
  id: string
  title: string
  actionTitle: string
  readyStatus: string
  successStatus: string
  api: 'Action.Paste' | 'PasteAction' | 'Clipboard.paste(text)' | 'Clipboard.paste(number)' | 'pasteText(text)'
  input: string | number
  text: string
  kind: 'current-action' | 'legacy-action' | 'direct-text' | 'number' | 'paste-text'
}>
export type OwnedWorkbenchEffectsSelectionCase = Readonly<{
  id: 'read-selected-text'
  title: string
  actionTitle: string
  readyStatus: string
  successStatus: string
  api: 'getSelectedText()'
  text: string
  kind: 'selection'
}>
export type OwnedWorkbenchEffectsCandidate = Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest' | 'mode'>
export type OwnedWorkbenchEffectsManifest = Readonly<{
  name: 'owned-workbench-effects-proof'
  title: 'Owned Workbench Effects Proof'
  author: 'Fixture Author'
  commands: readonly [Readonly<{ name: 'show'; title: 'Show Workbench Effects Proof'; mode: 'view' }>]
}>

export const LAUNCHER_OWNED_WORKBENCH_EFFECTS_FIXTURE: Readonly<{
  extensionId: 'owned-workbench-effects-proof'
  command: 'show'
  mode: 'view'
  digest: string
}>
export const OWNED_WORKBENCH_EFFECTS_STARTUP_ARGUMENT: '--tockteam-launcher-owned-workbench-effects-proof'
export const OWNED_WORKBENCH_EFFECTS_CASES: readonly OwnedWorkbenchEffectsPasteCase[]
export const OWNED_WORKBENCH_EFFECTS_SELECTION_CASE: OwnedWorkbenchEffectsSelectionCase
export const OWNED_WORKBENCH_EFFECTS_COMMAND_SOURCE: string
export const OWNED_WORKBENCH_EFFECTS_MANIFEST: OwnedWorkbenchEffectsManifest
export const OWNED_WORKBENCH_EFFECTS_FINAL_TEXT: 'TockLauncher Paste Check Complete'
export const OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT: 'Owned Selected Text 李'
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_BASENAME: 'owned-target.html'
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_INITIAL_VALUE: string
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_SELECTION: Readonly<{ start: number; end: number }>
export const OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML: string

export function isOwnedWorkbenchEffectsPasteRequest(candidate: OwnedWorkbenchEffectsCandidate, request: UserRaycastClipboardWrite): boolean
export function isOwnedWorkbenchEffectsSelection(candidate: OwnedWorkbenchEffectsCandidate, value: unknown): value is 'Owned Selected Text 李'
export function ownedWorkbenchEffectsCommandSource(): string
export function ownedWorkbenchEffectsReceiverHtml(): string
export function ownedWorkbenchEffectsFixtureFiles(): UserRaycastFiles
export function ownedWorkbenchEffectsFixtureDigest(): string
