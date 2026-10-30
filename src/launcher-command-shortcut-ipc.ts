import type { LauncherActionOwner } from './launcher-actions.ts'
import { LAUNCHER_COMMAND_SHORTCUT_IPC, snapshotLauncherCommandShortcutRequest, snapshotLauncherCommandShortcutViewEvent, type LauncherCommandShortcutOpenFrame, type LauncherCommandShortcutRequest } from './launcher-command-shortcut-contract.ts'
import { registerLauncherOwnedIpcHandlers, type LauncherIpcGuard, type LauncherIpcMain } from './launcher-window-ipc.ts'

/** Only the Host can create an intent; a launcher may refresh or dismiss its own frame. */
export function registerLauncherCommandShortcutIpc(args: Readonly<{
  guard: LauncherIpcGuard
  ipcMain: LauncherIpcMain
  refresh: (owner: LauncherActionOwner, request: LauncherCommandShortcutRequest) => Promise<LauncherCommandShortcutOpenFrame>
  dismiss: (owner: LauncherActionOwner, request: LauncherCommandShortcutRequest) => void
}>): () => void {
  let closed = false
  const owner = (event: unknown) => {
    if (closed) throw Error('Command shortcut is unavailable')
    return args.guard.assert(event, 'launcher')
  }
  const request = (value: unknown, extra: readonly unknown[]) => {
    const parsed = snapshotLauncherCommandShortcutRequest(value)
    if (extra.length || !parsed) throw Error('Invalid command shortcut request')
    return parsed
  }
  const dispose = registerLauncherOwnedIpcHandlers(args.ipcMain, [
    [LAUNCHER_COMMAND_SHORTCUT_IPC.refresh, async (event: unknown, value: unknown, ...extra: unknown[]) => {
      const captured = owner(event), input = request(value, extra)
      let response: LauncherCommandShortcutOpenFrame
      try { response = await args.refresh(captured, input) } catch { throw Error('Command shortcut could not be refreshed') }
      const current = owner(event)
      if (current.webContentsId !== captured.webContentsId || current.role !== captured.role) throw Error('Command shortcut owner changed')
      const frame = snapshotLauncherCommandShortcutViewEvent(response)
      if (!frame || frame.type !== 'open' || frame.activation !== 'review' || frame.intentId !== input.intentId
        || frame.resultSetId === input.resultSetId) throw Error('Invalid command shortcut confirmation')
      return frame
    }],
    [LAUNCHER_COMMAND_SHORTCUT_IPC.dismiss, (event: unknown, value: unknown, ...extra: unknown[]) => {
      const captured = owner(event), input = request(value, extra)
      try { args.dismiss(captured, input) } catch { throw Error('Command shortcut could not be dismissed') }
      return Object.freeze({ ok: true as const })
    }],
  ])
  return () => { if (!closed) { closed = true; dispose() } }
}
