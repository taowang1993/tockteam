export const LAUNCHER_FOCUS_PROOF_CHANNEL = 'tockteam-launcher-focus-proof' as const
const MAX_FOCUS_EVENTS = 64
const MAX_WINDOWS = 32

type FocusKind = 'app-activate' | 'app-window-focus' | 'checkpoint-focused' | 'window-focus'
type WindowState = Readonly<{ focused: boolean; id: number }>
export type LauncherHiddenWindowState = Readonly<{
  id: number
  visible: boolean
  fullScreen: boolean
  maximized: boolean
  bounds: Readonly<{ x: number; y: number; width: number; height: number }>
}>
export type LauncherHiddenProofState = Readonly<{ violationCount: number; windows: readonly LauncherHiddenWindowState[] }>
interface MessageBase { readonly channel: typeof LAUNCHER_FOCUS_PROOF_CHANNEL; readonly focusInconclusiveCount: number; readonly faulted: boolean; readonly nonce: string; readonly sequence: number }
export type LauncherFocusProofMessage = Readonly<MessageBase & (
  | { type: 'READY'; hidden?: true }
  | { kind: FocusKind; type: 'FOCUS_INCONCLUSIVE'; windowId?: number }
  | { focusedWindowCount: number; requestSequence: number; type: 'CHECKPOINT_ACK'; windows: readonly WindowState[]; hiddenState?: LauncherHiddenProofState }
  | { requestSequence: number; type: 'SHUTDOWN_ACK' | 'SHUTDOWN_REJECTED' }
)>

type ParentCommand = Readonly<{ channel: typeof LAUNCHER_FOCUS_PROOF_CHANNEL; command: 'CHECKPOINT' | 'SHUTDOWN'; nonce: string; sequence: number }>
export interface LauncherFocusProofWindow {
  readonly id: number
  isFocused(): boolean
  isVisible?(): boolean
  isFullScreen?(): boolean
  isMaximized?(): boolean
  getBounds?(): Readonly<{ x: number; y: number; width: number; height: number }>
  on(event: 'focus' | 'show' | 'maximize' | 'enter-full-screen', listener: () => void): unknown
}
export interface LauncherFocusProofApp {
  on(event: 'activate', listener: () => void): unknown
  on(event: 'browser-window-focus', listener: (event: unknown, window: LauncherFocusProofWindow) => void): unknown
  on(event: 'browser-window-created', listener: (event: unknown, window: LauncherFocusProofWindow) => void): unknown
}
export interface LauncherFocusProofChannel {
  readonly connected: boolean
  on(event: 'disconnect', listener: () => void): unknown
  on(event: 'message', listener: (message: unknown) => void): unknown
  send(message: LauncherFocusProofMessage, callback: (error: Error | null) => void): boolean
}

export interface LauncherFocusProofController { readonly enabled: boolean; readonly focusInconclusiveCount: number; readonly faulted: boolean }

const validNonce = (value: string): boolean => /^[0-9a-f]{64}$/u.test(value)
const record = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const exactKeys = (value: Record<string, unknown>, keys: readonly string[]): boolean => Object.keys(value).sort().join(',') === [...keys].sort().join(',')
const signed32 = (value: unknown): value is number => Number.isInteger(value) && Number(value) >= -(2 ** 31) && Number(value) < 2 ** 31

function isHiddenWindowState(value: unknown): value is LauncherHiddenWindowState {
  if (!record(value) || !exactKeys(value, ['id', 'visible', 'fullScreen', 'maximized', 'bounds'])
    || !Number.isSafeInteger(value.id) || Number(value.id) <= 0
    || typeof value.visible !== 'boolean' || typeof value.fullScreen !== 'boolean' || typeof value.maximized !== 'boolean'
    || !record(value.bounds) || !exactKeys(value.bounds, ['x', 'y', 'width', 'height'])) return false
  const bounds = value.bounds
  return signed32(bounds.x) && signed32(bounds.y) && signed32(bounds.width) && bounds.width > 0 && signed32(bounds.height) && bounds.height > 0
}

export function isLauncherHiddenProofState(value: unknown): value is LauncherHiddenProofState {
  if (!record(value) || !exactKeys(value, ['violationCount', 'windows']) || !Number.isSafeInteger(value.violationCount)
    || Number(value.violationCount) < 0 || Number(value.violationCount) > MAX_FOCUS_EVENTS
    || !Array.isArray(value.windows) || value.windows.length > MAX_WINDOWS) return false
  const ids = new Set<number>()
  for (const window of value.windows) {
    if (!isHiddenWindowState(window) || ids.has(window.id)) return false
    ids.add(window.id)
  }
  return true
}

const parentCommand = (value: unknown): value is ParentCommand => {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const entry = value as Record<string, unknown>
  return Object.keys(entry).sort().join(',') === 'channel,command,nonce,sequence'
    && entry.channel === LAUNCHER_FOCUS_PROOF_CHANNEL
    && (entry.command === 'CHECKPOINT' || entry.command === 'SHUTDOWN')
    && typeof entry.nonce === 'string'
    && Number.isSafeInteger(entry.sequence) && Number(entry.sequence) > 0
}

export function installLauncherFocusProof(options: Readonly<{
  app: LauncherFocusProofApp
  channel: LauncherFocusProofChannel | undefined
  enabled: boolean
  hidden?: boolean
  emergencyExit(exitCode: 1): void
  getAllWindows(): readonly LauncherFocusProofWindow[]
  nonce: string | undefined
  scheduleExit(callback: () => void): void
  shutdown(exitCode: 0 | 1): void
}>): LauncherFocusProofController {
  const hiddenRequest = options.hidden
  if (hiddenRequest !== undefined && typeof hiddenRequest !== 'boolean') throw new Error('Hidden verification mode must be a boolean')
  const hidden = hiddenRequest === true
  if (hidden && options.enabled !== true) throw new Error('Hidden verification requires its proof observer')
  if (!options.enabled) return Object.freeze({ enabled: false, focusInconclusiveCount: 0, faulted: false })
  if (!options.channel?.connected || typeof options.nonce !== 'string' || !validNonce(options.nonce)) throw new Error('Inactive visual proof requires authenticated parent IPC')
  const channel = options.channel
  const nonce = options.nonce
  let outboundSequence = 0
  let expectedRequestSequence = 1
  let focusInconclusiveCount = 0
  let protocolFault = false
  let hiddenViolationCount = 0
  let attachedHiddenWindowCount = 0
  let pendingSends = 0
  let shutdownRequested = false
  let exitScheduled = false
  let exited = false
  const attachedWindows = new WeakSet<object>()
  const isFaulted = (): boolean => protocolFault || focusInconclusiveCount > 0
  const response = <T extends Omit<LauncherFocusProofMessage, keyof MessageBase>>(message: T): void => {
    const envelope = Object.freeze({ ...message, channel: LAUNCHER_FOCUS_PROOF_CHANNEL, focusInconclusiveCount, faulted: isFaulted(), nonce, sequence: ++outboundSequence }) as LauncherFocusProofMessage
    pendingSends += 1
    try {
      channel.send(envelope, error => {
        pendingSends -= 1
        if (error) { protocolFault = true; if (exited) options.shutdown(1) }
        requestExit()
      })
    } catch { pendingSends -= 1; protocolFault = true; if (exited) options.shutdown(1); requestExit() }
  }
  const performShutdown = (): void => {
    if (exited || !shutdownRequested || pendingSends > 0) return
    exited = true
    options.shutdown(isFaulted() ? 1 : 0)
  }
  function requestExit(): void {
    if (!shutdownRequested || pendingSends > 0 || exitScheduled || exited) return
    exitScheduled = true
    options.scheduleExit(() => { exitScheduled = false; if (pendingSends > 0) requestExit(); else performShutdown() })
  }
  const latchFocusInconclusive = (kind: FocusKind, window?: LauncherFocusProofWindow): void => {
    if (focusInconclusiveCount >= MAX_FOCUS_EVENTS) { protocolFault = true; if (exited) options.shutdown(1); requestExit(); return }
    focusInconclusiveCount += 1
    if (exited) options.shutdown(1)
    const windowId = Number.isSafeInteger(window?.id) && window!.id > 0 ? window!.id : undefined
    response({ kind, type: 'FOCUS_INCONCLUSIVE', ...(windowId === undefined ? {} : { windowId }) })
  }
  const latchHiddenViolation = (): void => {
    hiddenViolationCount = Math.min(MAX_FOCUS_EVENTS, hiddenViolationCount + 1)
    protocolFault = true
    if (exited) options.shutdown(1)
    requestExit()
  }
  const hiddenSnapshot = (windows: readonly LauncherFocusProofWindow[]): LauncherHiddenProofState => {
    if (windows.length > MAX_WINDOWS) latchHiddenViolation()
    const states: LauncherHiddenWindowState[] = [], ids = new Set<number>()
    for (const window of windows.slice(0, MAX_WINDOWS)) {
      try {
        const state = { id: window.id, visible: window.isVisible?.(), fullScreen: window.isFullScreen?.(), maximized: window.isMaximized?.(), bounds: window.getBounds?.() }
        if (!isHiddenWindowState(state) || ids.has(state.id)) { latchHiddenViolation(); continue }
        ids.add(state.id)
        if (state.visible || state.fullScreen || state.maximized) latchHiddenViolation()
        states.push(Object.freeze({ ...state, bounds: Object.freeze({ ...state.bounds }) }))
      } catch { latchHiddenViolation() }
    }
    return Object.freeze({ violationCount: hiddenViolationCount, windows: Object.freeze(states) })
  }
  const proofWindows = (): readonly LauncherFocusProofWindow[] => {
    try { return options.getAllWindows() }
    catch (error) { if (!hidden) throw error; latchHiddenViolation(); return [] }
  }
  const attachWindow = (window: LauncherFocusProofWindow): void => {
    if (attachedWindows.has(window)) return
    if (hidden && attachedHiddenWindowCount >= MAX_WINDOWS) { latchHiddenViolation(); return }
    attachedWindows.add(window)
    window.on('focus', () => latchFocusInconclusive('window-focus', window))
    if (!hidden) return
    attachedHiddenWindowCount += 1
    for (const event of ['show', 'maximize', 'enter-full-screen'] as const) window.on(event, latchHiddenViolation)
    hiddenSnapshot([window])
  }

  // These gate-app-only listeners are installed synchronously before READY and
  // before main can construct a BrowserWindow. Unrelated app transitions are
  // invisible and allowed; any gate-app focus is inconclusive and fails closed.
  options.app.on('activate', () => latchFocusInconclusive('app-activate'))
  options.app.on('browser-window-focus', (_event, window) => latchFocusInconclusive('app-window-focus', window))
  options.app.on('browser-window-created', (_event, window) => attachWindow(window))
  for (const window of proofWindows()) attachWindow(window)
  channel.on('disconnect', () => {
    protocolFault = true
    shutdownRequested = true
    if (!exited) { exited = true; options.shutdown(1) }
    options.emergencyExit(1)
  })
  channel.on('message', message => {
    if (shutdownRequested) { protocolFault = true; requestExit(); return }
    if (!parentCommand(message) || message.nonce !== nonce || message.sequence !== expectedRequestSequence) { protocolFault = true; return }
    expectedRequestSequence += 1
    if (message.command === 'CHECKPOINT') {
      const windows = proofWindows()
      if (windows.length > MAX_WINDOWS) protocolFault = true
      const states = windows.slice(0, MAX_WINDOWS).map(window => {
        let focused = false
        try { focused = window.isFocused() } catch { protocolFault = true }
        if (focused) latchFocusInconclusive('checkpoint-focused', window)
        return Object.freeze({ focused, id: Number.isSafeInteger(window.id) && window.id > 0 ? window.id : 0 })
      })
      const hiddenState = hidden ? hiddenSnapshot(windows) : undefined
      response({ focusedWindowCount: states.filter(state => state.focused).length, requestSequence: message.sequence, type: 'CHECKPOINT_ACK', windows: Object.freeze(states), ...(hiddenState === undefined ? {} : { hiddenState }) })
      return
    }
    if (hidden) hiddenSnapshot(proofWindows())
    shutdownRequested = true
    response({ requestSequence: message.sequence, type: isFaulted() ? 'SHUTDOWN_REJECTED' : 'SHUTDOWN_ACK' })
    requestExit()
  })
  response({ type: 'READY', ...(hidden ? { hidden: true as const } : {}) })
  return Object.freeze({ enabled: true, get focusInconclusiveCount() { return focusInconclusiveCount }, get faulted() { return isFaulted() } })
}
