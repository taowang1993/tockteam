import { Alert } from '@tockteam/ui/alert'
import { Button } from '@tockteam/ui/button'
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { RemoteResult } from '@deepseek-ai/dsh-typert-protocol'
import type {
  DesktopCallerOperation,
  TockTutorDesktopCallerBridge,
  TockTutorDesktopDispatchEvent,
} from '@tockteam/desktop/client'
import type {
  TockTutorNativeActionsDispatchEvent,
  TockTutorNativeActionsDispatchResult,
  TockTutorNativeActionsOwnerProps,
  TockTutorVaultActionsOwnerProps,
  VaultReference,
} from '@tockteam/tocktutor-workbench/client'
import type { NativeActionResult } from './types.ts'

export type DesktopDispatchDelivery = TockTutorDesktopDispatchEvent
export type DesktopCallerBridge = TockTutorDesktopCallerBridge

export interface DesktopActionRemote {
  tocktutorDesktop: {
    activateVault(authorization: string, signal?: AbortSignal): Promise<RemoteResult<NativeActionResult>>
    activateVaultTarget(
      authorization: string,
      target: { id: string },
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    closeAllPopOuts(
      authorization: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    openInDefaultApp(
      authorization: string,
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    copyAbsolutePath(
      authorization: string,
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    closePopOut(
      authorization: string,
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    exportNote(
      authorization: string,
      format: 'html' | 'pdf',
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    openPopOut(
      authorization: string,
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    printNote(
      authorization: string,
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    requestMicrophone(
      authorization: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    moveVault(
      authorization: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    removeVault(
      authorization: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    renameVault(
      authorization: string,
      name: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    revealEntry(
      authorization: string,
      path: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
    revealVault(
      authorization: string,
      expectedVault: VaultReference,
      signal?: AbortSignal,
    ): Promise<RemoteResult<NativeActionResult>>
  }
}

export interface DesktopDispatchLoopOptions {
  active?: () => boolean
  bridge: DesktopCallerBridge
  owner: () => TockTutorNativeActionsOwnerProps | undefined
  remote: DesktopActionRemote
  signal?: AbortSignal
  unavailableRetryLimit?: number
}

function responseWasLost(result: RemoteResult<NativeActionResult>): boolean {
  return !result.ok && result.error.code === 'gateway/internal'
}

function valueOf(result: RemoteResult<NativeActionResult>): NativeActionResult {
  if (result.ok) return result.value
  throw new Error(result.error.message)
}

async function completeDispatch(
  bridge: DesktopCallerBridge,
  request: Parameters<DesktopCallerBridge['completeDispatch']>[0],
): Promise<void> {
  try {
    await bridge.completeDispatch(request)
  } catch {
    try {
      await bridge.completeDispatch(request)
    } catch (error) {
      try {
        await bridge.cancelDispatch()
      } catch (cancelError) {
        throw new AggregateError([error, cancelError], 'Desktop dispatch rollback failed.')
      }
      throw error
    }
  }
}

async function nativeCall(
  bridge: DesktopCallerBridge,
  operation: DesktopCallerOperation,
  signal: AbortSignal | undefined,
  call: (authorization: string, signal?: AbortSignal) => Promise<RemoteResult<NativeActionResult>>,
  expectedVault?: VaultReference,
): Promise<NativeActionResult> {
  const { authorization } = await bridge.authorize(operation, expectedVault)
  let result = await call(authorization, signal)
  if (responseWasLost(result)) result = await call(authorization, signal)
  return valueOf(result)
}

function dispatchStatus(result: NativeActionResult): TockTutorNativeActionsDispatchResult {
  if (result.status === 'stale') return 'stale'
  return result.status === 'activated' || result.status === 'focused' || result.status === 'opened'
    ? 'handled'
    : 'failed'
}

async function saveCurrent(owner: Pick<TockTutorNativeActionsOwnerProps, 'saveCurrent'>): Promise<boolean> {
  return owner.saveCurrent === undefined ? true : await owner.saveCurrent()
}

function workbenchEvent(event: DesktopDispatchDelivery): TockTutorNativeActionsDispatchEvent {
  return event.kind === 'quick-action'
    ? { action: event.action, kind: 'quick-action', operationId: event.operationId }
    : { kind: 'protocol', operationId: event.operationId, request: event.request }
}

async function waitForVault(
  currentOwner: () => TockTutorNativeActionsOwnerProps | undefined,
  target: { id: string },
  signal?: AbortSignal,
): Promise<TockTutorNativeActionsOwnerProps | undefined> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const owner = currentOwner()
    if (owner?.vault?.id === target.id) return owner
    if (signal?.aborted === true) return undefined
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  return undefined
}

async function waitForActivePath(
  currentOwner: () => TockTutorNativeActionsOwnerProps | undefined,
  vaultId: string,
  expectedPath: string | undefined,
  previousPath: string | null,
  signal?: AbortSignal,
): Promise<TockTutorNativeActionsOwnerProps | undefined> {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const owner = currentOwner()
    if (owner?.vault?.id === vaultId && owner.activePath !== null
      && (expectedPath === undefined ? owner.activePath !== previousPath : owner.activePath === expectedPath)) return owner
    if (signal?.aborted === true) return undefined
    await new Promise(resolve => setTimeout(resolve, 25))
  }
  return undefined
}

async function handleDesktopDispatch(
  event: DesktopDispatchDelivery,
  initialOwner: TockTutorNativeActionsOwnerProps,
  currentOwner: () => TockTutorNativeActionsOwnerProps | undefined,
  bridge: DesktopCallerBridge,
  remote: DesktopActionRemote,
  signal?: AbortSignal,
): Promise<TockTutorNativeActionsDispatchResult> {
  let owner = initialOwner
  if (event.kind !== 'protocol') return owner.handleDispatch(workbenchEvent(event))
  let request = event.request
  const target = request.vaultId === undefined ? undefined : { id: request.vaultId }
  if (request.vaultGeneration !== undefined && target === undefined) return 'failed'
  if (target !== undefined) {
    if (!/^vault:[0-9a-f]{64}$/u.test(target.id)) return 'failed'
    if (owner.vault?.id !== target.id) {
      if (!await saveCurrent(owner)) return 'failed'
      const activated = dispatchStatus(await nativeCall(bridge, 'activate-vault', signal, (authorization, ownerSignal) => (
        remote.tocktutorDesktop.activateVaultTarget(authorization, target, ownerSignal)
      )))
      if (activated !== 'handled') return activated === 'stale' ? 'stale' : 'failed'
      const activatedOwner = await waitForVault(currentOwner, target, signal)
      if (activatedOwner === undefined) return signal?.aborted === true ? 'stale' : 'failed'
      owner = activatedOwner
    }
    if (owner.vault === null) return 'stale'
    request = { ...request, vaultGeneration: owner.vault.generation }
  }
  if (request.action === 'choose-vault') {
    if (!await saveCurrent(owner)) return 'failed'
    return dispatchStatus(await nativeCall(bridge, 'activate-vault', signal, (authorization, ownerSignal) => (
      remote.tocktutorDesktop.activateVault(authorization, ownerSignal)
    )))
  }
  if (request.paneType === 'window') {
    if (owner.vault === null || !await saveCurrent(owner)) return 'failed'
    if (request.action === 'open') {
      if (request.file === undefined) return 'failed'
      return dispatchStatus(await nativeCall(bridge, 'popout-open', signal, (authorization, ownerSignal) => (
        remote.tocktutorDesktop.openPopOut(authorization, request.file!, owner.vault!, ownerSignal)
      ), owner.vault))
    }
    const { paneType: _paneType, silent: _silent, ...windowRequest } = request
    const previousPath = owner.activePath
    const created = await owner.handleDispatch({ kind: 'protocol', operationId: event.operationId, request: windowRequest })
    if (created !== 'handled') return created
    const updatedOwner = await waitForActivePath(currentOwner, owner.vault.id, request.file, previousPath, signal)
    if (updatedOwner === undefined || updatedOwner.vault === null || updatedOwner.activePath === null) return signal?.aborted === true ? 'stale' : 'failed'
    owner = updatedOwner
    const activePath = updatedOwner.activePath
    const activeVault = updatedOwner.vault
    return dispatchStatus(await nativeCall(bridge, 'popout-open', signal, (authorization, ownerSignal) => (
      remote.tocktutorDesktop.openPopOut(authorization, activePath, activeVault, ownerSignal)
    ), activeVault))
  }
  return owner.handleDispatch({ kind: 'protocol', operationId: event.operationId, request })
}

export interface AudioMediaDevices {
  getUserMedia(constraints: { audio: true; video: false }): Promise<{
    getTracks(): Array<{ stop(): void }>
  }>
}

/** Complete permission only while the initiating note and vault remain current. */
export async function requestMicrophoneAccess(
  authorization: string,
  path: string,
  vault: VaultReference,
  current: () => Pick<TockTutorNativeActionsOwnerProps, 'activePath' | 'vault'>,
  request: (authorization: string, vault: VaultReference) => Promise<RemoteResult<NativeActionResult>>,
  mediaDevices: AudioMediaDevices,
): Promise<RemoteResult<NativeActionResult>> {
  const result = await request(authorization, vault)
  if (!result.ok || result.value.status !== 'granted') return result
  const stream = await mediaDevices.getUserMedia({ audio: true, video: false })
  try {
    const owner = current()
    if (owner.activePath !== path || owner.vault?.id !== vault.id
      || owner.vault.generation !== vault.generation) {
      return { ok: true, value: { status: 'stale' } }
    }
    return result
  } finally {
    for (const track of stream.getTracks()) track.stop()
  }
}

export interface AudioMediaRecorder {
  readonly mimeType: string
  readonly state: string
  addEventListener(type: 'dataavailable' | 'error' | 'stop', listener: (event?: { data: Blob }) => void): void
  start(timeslice?: number): void
  stop(): void
}

export interface AudioRecording {
  cancel(): void
  readonly completed: Promise<
    | { dataBase64: string; fileName: string; status: 'recorded' }
    | { status: 'failed' | 'stale' | 'too-large' }
  >
  stop(): AudioRecording['completed']
}

const MAX_AUDIO_BYTES = 25 * 1024 * 1024

function sameRecordingOwner(
  path: string,
  vault: VaultReference,
  current: Pick<TockTutorNativeActionsOwnerProps, 'activePath' | 'vault'>,
): boolean {
  return current.activePath === path && current.vault?.id === vault.id
    && current.vault.generation === vault.generation
}

function recordingExtension(mimeType: string): string | null {
  switch (mimeType.toLowerCase().split(';', 1)[0]) {
    case 'audio/mp4': return '.m4a'
    case 'audio/ogg': return '.ogg'
    case 'audio/wav': return '.wav'
    case 'audio/webm': return '.weba'
    default: return null
  }
}

function base64(bytes: Uint8Array): string {
  let binary = ''
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768))
  }
  return btoa(binary)
}

/** Record only after Desktop grants the exact live note, then re-check it before returning bytes. */
export async function startAudioRecording(
  authorization: string,
  path: string,
  vault: VaultReference,
  current: () => Pick<TockTutorNativeActionsOwnerProps, 'activePath' | 'vault'>,
  request: (authorization: string, vault: VaultReference) => Promise<RemoteResult<NativeActionResult>>,
  mediaDevices: AudioMediaDevices,
  createRecorder: (stream: Awaited<ReturnType<AudioMediaDevices['getUserMedia']>>) => AudioMediaRecorder,
  now: () => Date = () => new Date(),
  readBlob: (blob: Blob) => Promise<ArrayBuffer> = blob => blob.arrayBuffer(),
  signal?: AbortSignal,
): Promise<
  | { result: RemoteResult<NativeActionResult>; status: 'not-started' }
  | { recording: AudioRecording; status: 'recording' }
> {
  if (signal?.aborted) return { result: { ok: true, value: { status: 'stale' } }, status: 'not-started' }
  const result = await request(authorization, vault)
  if (!result.ok || result.value.status !== 'granted') return { result, status: 'not-started' }
  if (signal?.aborted) return { result: { ok: true, value: { status: 'stale' } }, status: 'not-started' }
  const stream = await mediaDevices.getUserMedia({ audio: true, video: false })
  const tracks = stream.getTracks()
  const cleanup = (): void => { for (const track of tracks) track.stop() }
  if (signal?.aborted || !sameRecordingOwner(path, vault, current())) {
    cleanup()
    return { result: { ok: true, value: { status: 'stale' } }, status: 'not-started' }
  }

  let recorder: AudioMediaRecorder
  try {
    recorder = createRecorder(stream)
  } catch (error) {
    cleanup()
    throw error
  }
  const extension = recordingExtension(recorder.mimeType)
  if (extension === null) {
    cleanup()
    return { result: { ok: true, value: { status: 'unavailable' } }, status: 'not-started' }
  }
  const chunks: Blob[] = []
  let bytes = 0
  let cancelled = false
  let settled = false
  let resolve!: (result: Awaited<ReturnType<AudioRecording['stop']>>) => void
  const completed = new Promise<Awaited<ReturnType<AudioRecording['stop']>>>(finish => { resolve = finish })
  const finish = (value: Awaited<ReturnType<AudioRecording['stop']>>): void => {
    if (settled) return
    settled = true
    chunks.length = 0
    cleanup()
    try { if (recorder.state === 'recording') recorder.stop() } catch { /* tracks are already stopped */ }
    resolve(value)
  }
  recorder.addEventListener('dataavailable', event => {
    if (event === undefined || event.data.size === 0 || settled || cancelled) return
    bytes += event.data.size
    if (bytes > MAX_AUDIO_BYTES) finish({ status: 'too-large' })
    else chunks.push(event.data)
  })
  recorder.addEventListener('error', () => { finish({ status: 'failed' }) })
  recorder.addEventListener('stop', () => {
    if (settled) return
    if (cancelled) {
      finish({ status: 'stale' })
      return
    }
    if (!sameRecordingOwner(path, vault, current())) {
      finish({ status: 'stale' })
      return
    }
    void readBlob(new Blob(chunks, { type: recorder.mimeType }))
      .then(buffer => {
        if (cancelled || signal?.aborted || !sameRecordingOwner(path, vault, current())) {
          finish({ status: 'stale' })
          return
        }
        const timestamp = now().toISOString().slice(0, 19).replace('T', ' ').replaceAll(':', '-')
        finish({ dataBase64: base64(new Uint8Array(buffer)), fileName: `Recording ${timestamp}${extension}`, status: 'recorded' })
      })
      .catch(() => { finish({ status: 'failed' }) })
  })
  try {
    recorder.start(1000)
  } catch (error) {
    cleanup()
    throw error
  }
  return {
    status: 'recording',
    recording: {
      completed,
      cancel() {
        cancelled = true
        if (recorder.state === 'recording') recorder.stop()
        else finish({ status: 'stale' })
      },
      async stop() {
        if (recorder.state === 'recording') recorder.stop()
        return completed
      },
    },
  }
}

/** Consume the trusted-main dispatch facade until Desktop closes the consumer. */
export async function runDesktopDispatchLoop(options: DesktopDispatchLoopOptions): Promise<void> {
  const active = options.active ?? (() => true)
  let unavailablePolls = 0
  while (active() && !options.signal?.aborted) {
    const event = await options.bridge.nextDispatch()
    if (event === 'stopped') return
    if (event === null) {
      const retryLimit = options.unavailableRetryLimit ?? 0
      if (!active() || options.signal?.aborted || unavailablePolls >= retryLimit) return
      unavailablePolls += 1
      await new Promise(resolve => setTimeout(resolve, Math.min(25 * (2 ** (unavailablePolls - 1)), 250)))
      continue
    }
    unavailablePolls = 0
    if (!active()) {
      await completeDispatch(options.bridge, {
        deliveryId: event.deliveryId,
        operationId: event.operationId,
        status: 'stale',
      })
      return
    }
    let status: TockTutorNativeActionsDispatchResult = 'stale'
    const owner = options.owner()
    if (owner !== undefined) {
      try {
        status = await handleDesktopDispatch(
          event,
          owner,
          options.owner,
          options.bridge,
          options.remote,
          options.signal,
        )
      } catch {
        status = 'failed'
      }
    }
    if (!active()) status = 'stale'
    await completeDispatch(options.bridge, {
      deliveryId: event.deliveryId,
      operationId: event.operationId,
      status,
    })
  }
}

export function replaceActionController(
  current?: AbortController,
  reset: () => void = () => {},
): AbortController {
  current?.abort()
  reset()
  return new AbortController()
}

export type TockTutorNativeActionsProps = TockTutorNativeActionsOwnerProps & {
  bridge: DesktopCallerBridge
  remote: DesktopActionRemote
}

export type TockTutorVaultActionsProps = TockTutorVaultActionsOwnerProps & {
  bridge: DesktopCallerBridge
  remote: DesktopActionRemote
}

function resultMessage(result: NativeActionResult): string {
  switch (result.status) {
    case 'activated': return 'Vault selected.'
    case 'closed': return 'Pop-out closed.'
    case 'copied': return 'Path copied.'
    case 'exported': return 'Note exported.'
    case 'focused': return 'Pop-out focused.'
    case 'granted': return 'Microphone ready.'
    case 'moved': return 'Vault moved.'
    case 'opened': return 'Pop-out opened.'
    case 'printed': return 'Print request opened.'
    case 'renamed': return 'Vault renamed.'
    case 'revealed': return 'Entry revealed.'
    case 'cancelled': return 'Action cancelled.'
    case 'denied': return 'Action denied.'
    case 'stale': return 'The note or vault changed. Try again.'
    case 'unavailable': return 'This native action is unavailable.'
  }
}

export async function openFolderAsVault(
  owner: Pick<TockTutorNativeActionsOwnerProps, 'saveCurrent'>,
  bridge: DesktopCallerBridge,
  remote: DesktopActionRemote,
  signal?: AbortSignal,
): Promise<NativeActionResult | undefined> {
  signal?.throwIfAborted()
  if (!await saveCurrent(owner)) return undefined
  signal?.throwIfAborted()
  return await nativeCall(bridge, 'activate-vault', signal, (authorization, ownerSignal) => {
    ownerSignal?.throwIfAborted()
    return remote.tocktutorDesktop.activateVault(authorization, ownerSignal)
  })
}

export async function revealVault(
  owner: TockTutorVaultActionsOwnerProps,
  bridge: DesktopCallerBridge,
  remote: DesktopActionRemote,
  signal?: AbortSignal,
): Promise<NativeActionResult | undefined> {
  if (owner.vault === null) return undefined
  return await nativeCall(bridge, 'reveal-vault', signal, (authorization, ownerSignal) => (
    remote.tocktutorDesktop.revealVault(authorization, owner.vault!, ownerSignal)
  ), owner.vault)
}

export async function renameVault(
  owner: TockTutorVaultActionsOwnerProps,
  name: string,
  bridge: DesktopCallerBridge,
  remote: DesktopActionRemote,
  signal?: AbortSignal,
): Promise<NativeActionResult | undefined> {
  if (owner.vault === null || !await saveCurrent(owner)) return undefined
  return await nativeCall(bridge, 'rename-vault', signal, (authorization, ownerSignal) => (
    remote.tocktutorDesktop.renameVault(authorization, name, owner.vault!, ownerSignal)
  ), owner.vault)
}

export async function moveVault(
  owner: TockTutorVaultActionsOwnerProps,
  bridge: DesktopCallerBridge,
  remote: DesktopActionRemote,
  signal?: AbortSignal,
): Promise<NativeActionResult | undefined> {
  if (owner.vault === null || !await saveCurrent(owner)) return undefined
  return await nativeCall(bridge, 'move-vault', signal, (authorization, ownerSignal) => (
    remote.tocktutorDesktop.moveVault(authorization, owner.vault!, ownerSignal)
  ), owner.vault)
}

export async function removeVault(
  owner: TockTutorVaultActionsOwnerProps,
  bridge: DesktopCallerBridge,
  remote: DesktopActionRemote,
  signal?: AbortSignal,
): Promise<NativeActionResult | undefined> {
  if (owner.vault === null || !await saveCurrent(owner)) return undefined
  const result = await nativeCall(bridge, 'remove-vault', signal, (authorization, ownerSignal) => (
    remote.tocktutorDesktop.removeVault(authorization, owner.vault!, ownerSignal)
  ), owner.vault)
  if (result.status === 'closed') owner.close()
  return result
}

/** Desktop-only vault picker and management contribution for the vault dialog. */
export function TockTutorVaultActions(props: TockTutorVaultActionsProps): ReactNode {
  const operation = useRef<AbortController>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => () => { operation.current?.abort() }, [])

  const runMenu = async (
    pending: string,
    failure: string,
    action: (signal: AbortSignal) => Promise<NativeActionResult | undefined>,
  ): Promise<void> => {
    const controller = replaceActionController(operation.current)
    operation.current = controller
    setBusy(true)
    setMessage(pending)
    let closeMenu = false
    try {
      const result = await action(controller.signal)
      if (!controller.signal.aborted) {
        if (result === undefined) setMessage(failure)
        else {
          setMessage(resultMessage(result))
          closeMenu = ['cancelled', 'closed', 'moved', 'revealed'].includes(result.status)
        }
      }
    } catch {
      if (!controller.signal.aborted) setMessage(failure)
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false)
        if (closeMenu) props.closeMenu()
      }
    }
  }

  const open = async (): Promise<void> => {
    const controller = replaceActionController(operation.current)
    operation.current = controller
    setBusy(true)
    setMessage('Opening folder picker…')
    try {
      const result = await openFolderAsVault(props, props.bridge, props.remote, controller.signal)
      if (!controller.signal.aborted && result !== undefined) {
        setMessage(resultMessage(result))
        if (result.status === 'activated') props.close()
      }
    } catch {
      if (!controller.signal.aborted) setMessage('The folder picker could not be opened.')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  if (props.placement === 'menu') {
    const disabled = busy || props.vault === null
    return (
      <>
        {props.renderMenuItem({
          disabled,
          icon: 'rename',
          label: 'Rename Vault...',
          select() {
            props.beginRename(async (name, signal) => {
              try {
                return (await renameVault(props, name, props.bridge, props.remote, signal))?.status === 'renamed'
              } catch {
                return false
              }
            })
            props.closeMenu()
          },
        })}
        {props.renderMenuItem({
          disabled,
          icon: 'move',
          label: 'Move Vault...',
          select() {
            void runMenu('Moving vault…', 'The vault could not be moved.', signal => (
              moveVault(props, props.bridge, props.remote, signal)
            ))
          },
        })}
        {props.renderMenuItem({
          disabled,
          icon: 'reveal',
          label: 'Reveal Vault in Finder',
          select() {
            void runMenu('Revealing vault…', 'The vault could not be revealed.', signal => (
              revealVault(props, props.bridge, props.remote, signal)
            ))
          },
          separatorBefore: true,
        })}
        {props.renderMenuItem({
          destructive: true,
          disabled,
          icon: 'remove',
          label: 'Remove from List',
          select() {
            void runMenu('Removing vault…', 'The vault could not be removed.', signal => (
              removeVault(props, props.bridge, props.remote, signal)
            ))
          },
          separatorBefore: true,
        })}
        {message !== '' && props.renderMenuItem({ disabled: true, label: message, live: true, select() {} })}
      </>
    )
  }
  return (
    <div className="flex items-center gap-4 p-4" data-vault-action-row>
      <div className="min-w-0 flex-1">
        <h3 className="m-0 font-medium">Open Folder as Vault</h3>
        <p className="mt-1 text-xs text-[var(--tt-muted)]">Choose an existing folder of Markdown files.</p>
      </div>
      <Button aria-label="Open Folder as Vault" disabled={busy} onClick={() => { void open() }} variant="outline">
        {busy ? 'Opening…' : 'Open'}
      </Button>
      <span aria-live="polite" className="sr-only">{message}</span>
    </div>
  )
}

/** Accessible contribution for Workbench's root-scoped Native Actions seat. */
export async function runTargetNoteAction(
  owner: TockTutorNativeActionsOwnerProps,
  action: 'open-default' | 'copy-absolute' | 'open-window' | 'reveal',
  target: { path: string; vault: VaultReference },
  bridge: DesktopCallerBridge,
  remote: DesktopActionRemote,
  lifetime: AbortSignal,
): Promise<NativeActionResult | undefined> {
  if (!owner.withNoteTarget || lifetime.aborted || owner.vault?.id !== target.vault.id || owner.vault.generation !== target.vault.generation) return undefined
  const operation = { 'open-default': 'open-default-app', 'copy-absolute': 'copy-absolute-path', 'open-window': 'popout-open', reveal: 'reveal-entry' } as const
  const method = { 'open-default': 'openInDefaultApp', 'copy-absolute': 'copyAbsolutePath', 'open-window': 'openPopOut', reveal: 'revealEntry' } as const
  let result: NativeActionResult | undefined
  await owner.withNoteTarget(target, action === 'open-default' || action === 'open-window', async targetSignal => {
    const signal = AbortSignal.any([lifetime, targetSignal])
    signal.throwIfAborted()
    result = await nativeCall(bridge, operation[action], signal, (authorization) => {
      signal.throwIfAborted()
      return remote.tocktutorDesktop[method[action]](authorization, target.path, target.vault, signal)
    }, target.vault)
  })
  return result
}

export function TockTutorNativeActions(props: TockTutorNativeActionsProps): ReactNode {
  const owner = useRef<TockTutorNativeActionsOwnerProps>(props)
  const lifetime = useRef<AbortController>()
  const activeRecording = useRef<AudioRecording>()
  const noteLifetime = useRef<AbortController>()
  const pendingNote = useRef<AbortSignal>()
  const folderPickerPending = useRef(false)
  const recordingStarting = useRef(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [recording, setRecording] = useState(false)
  const [message, setMessage] = useState('Ready.')
  const hasNote = props.activePath !== null && props.vault !== null

  useEffect(() => {
    owner.current = props
  }, [props])

  useEffect(() => {
    let active = true
    const controller = replaceActionController(lifetime.current, () => { setBusy(null) })
    lifetime.current = controller
    void runDesktopDispatchLoop({
      active: () => active,
      bridge: props.bridge,
      owner: () => owner.current,
      remote: props.remote,
      signal: controller.signal,
      unavailableRetryLimit: 20,
    }).catch(() => { if (active) setMessage('Desktop dispatch is unavailable.') })
    return () => {
      active = false
      activeRecording.current?.cancel()
      activeRecording.current = undefined
      controller.abort()
      if (lifetime.current === controller) lifetime.current = undefined
      void props.bridge.cancelDispatch().catch(() => {})
    }
  }, [props.bridge, props.remote])

  useEffect(() => {
    const controller = new AbortController()
    noteLifetime.current = controller
    if (pendingNote.current) {
      pendingNote.current = undefined
      setBusy(null)
      setMessage('Ready.')
    }
    return () => { controller.abort() }
  }, [props.activePath, props.vault?.id, props.vault?.generation, props.noteSource, props.noteOwnerKey, props.bridge, props.remote])

  const run = useCallback(async (
    label: string,
    operation: DesktopCallerOperation,
    call: (authorization: string, signal: AbortSignal) => Promise<RemoteResult<NativeActionResult>>,
    expectedVault?: VaultReference,
    noteSignal?: AbortSignal,
  ): Promise<NativeActionResult | undefined> => {
    const signal = noteSignal ?? lifetime.current?.signal
    if (signal === undefined || signal.aborted) return undefined
    setBusy(label)
    setMessage(`${label}…`)
    try {
      const { authorization } = await props.bridge.authorize(operation, expectedVault)
      if (signal.aborted) return undefined
      let response = await call(authorization, signal)
      if (responseWasLost(response) && !signal.aborted) response = await call(authorization, signal)
      const result = valueOf(response)
      if (!signal.aborted) setMessage(operation === 'open-default-app' && result.status === 'opened'
        ? 'Opened in the default app.' : resultMessage(result))
      return result
    } catch {
      if (!signal.aborted) setMessage('The native action failed safely.')
      return undefined
    } finally {
      if (!signal.aborted) setBusy(null)
    }
  }, [props.bridge])

  const withNote = useCallback((
    label: string,
    operation: DesktopCallerOperation,
    call: (
      authorization: string,
      path: string,
      vault: VaultReference,
      signal: AbortSignal,
    ) => Promise<RemoteResult<NativeActionResult>>,
    saveFirst = false,
  ) => async (): Promise<void> => {
    const signal = noteLifetime.current?.signal
    if (signal === undefined || signal.aborted || lifetime.current?.signal.aborted !== false) return
    const current = owner.current
    const { activePath, vault } = current
    if (activePath === null || vault === null) return
    pendingNote.current = signal
    try {
      if (saveFirst) {
        setBusy('Saving Note')
        try {
          if (!await (current.saveNote?.() ?? saveCurrent(current))) {
            if (!signal.aborted) setMessage('The note could not be saved.')
            return
          }
        } catch {
          if (!signal.aborted) setMessage('The note could not be saved.')
          return
        } finally {
          if (!signal.aborted) setBusy(null)
        }
      }
      if (signal.aborted || !sameRecordingOwner(activePath, vault, owner.current)) return
      await run(label, operation, (authorization, signal) => (
        sameRecordingOwner(activePath, vault, owner.current)
          ? call(authorization, activePath, vault, signal)
          : Promise.resolve({ ok: true, value: { status: 'stale' } })
      ), vault, signal)
    } finally {
      if (pendingNote.current === signal) pendingNote.current = undefined
    }
  }, [run])

  const noteActions = useMemo(() => ({
    'open-default': withNote('Opening in Default App', 'open-default-app', (authorization, path, vault, signal) => (
      props.remote.tocktutorDesktop.openInDefaultApp(authorization, path, vault, signal)
    ), true),
    reveal: withNote('Revealing Entry', 'reveal-entry', (authorization, path, vault, signal) => (
      props.remote.tocktutorDesktop.revealEntry(authorization, path, vault, signal)
    )),
    'copy-absolute': withNote('Copying Absolute Path', 'copy-absolute-path', (authorization, path, vault, signal) => (
      props.remote.tocktutorDesktop.copyAbsolutePath(authorization, path, vault, signal)
    )),
    'open-window': withNote('Opening Pop-Out', 'popout-open', (authorization, path, vault, signal) => (
      props.remote.tocktutorDesktop.openPopOut(authorization, path, vault, signal)
    ), true),
    'export-pdf': withNote('Exporting PDF', 'export-pdf', (authorization, path, vault, signal) => (
      props.remote.tocktutorDesktop.exportNote(authorization, 'pdf', path, vault, signal)
    ), true),
  }), [props.remote, withNote])
  const openFolder = useCallback(async (): Promise<void> => {
    const signal = lifetime.current?.signal
    if (!signal || signal.aborted || folderPickerPending.current || busy !== null || recording || recordingStarting.current) return
    folderPickerPending.current = true
    setBusy('Opening Folder Picker')
    setMessage('Opening folder picker…')
    try {
      const result = await openFolderAsVault(owner.current, props.bridge, props.remote, signal)
      if (!signal.aborted) setMessage(result ? resultMessage(result) : 'The current work could not be saved.')
    } catch {
      if (!signal.aborted) setMessage('The folder picker could not be opened.')
    } finally {
      folderPickerPending.current = false
      if (!signal.aborted) setBusy(null)
    }
  }, [props.bridge, props.remote, busy, recording])
  const vaultId = props.vault?.id
  const vaultGeneration = props.vault?.generation
  useEffect(() => {
    props.publishNoteActions?.({
      activePath: props.activePath,
      disabled: busy !== null || props.vault === null,
      message,
      vaultPicker: { disabled: busy !== null || recording, open: () => { void openFolder() } },
      run: action => { void noteActions[action]() },
      ...(props.withNoteTarget ? { runTarget: (action: 'open-default' | 'copy-absolute' | 'open-window' | 'reveal', target: { path: string; vault: VaultReference }) => {
        const signal = lifetime.current?.signal
        if (!signal || signal.aborted || busy !== null) return
        setBusy('Note Action')
        void runTargetNoteAction(owner.current, action, target, props.bridge, props.remote, signal)
          .then(result => { if (!signal.aborted) setMessage(result ? action === 'open-default' && result.status === 'opened' ? 'Opened in the default app.' : resultMessage(result) : 'The note action was cancelled.') })
          .catch(() => { if (!signal.aborted) setMessage('The note action failed safely.') })
          .finally(() => { if (!signal.aborted) setBusy(null) })
      } } : {}),
      vault: vaultId === undefined || vaultGeneration === undefined ? null : { id: vaultId, generation: vaultGeneration },
    })
    return () => { props.publishNoteActions?.(null) }
  }, [props.publishNoteActions, props.activePath, vaultId, vaultGeneration, busy, hasNote, message, noteActions, openFolder, recording, !!props.withNoteTarget, props.bridge, props.remote])

  const startRecording = async (): Promise<void> => {
    const signal = lifetime.current?.signal
    if (signal === undefined || signal.aborted || props.activePath === null || props.vault === null || props.storeAudio === undefined
      || recordingStarting.current || activeRecording.current) return
    recordingStarting.current = true
    setBusy('Starting Recording')
    setMessage('Starting Recording…')
    try {
      const path = props.activePath
      const vault = props.vault
      const { authorization } = await props.bridge.authorize('microphone', vault)
      const started = await startAudioRecording(
        authorization,
        path,
        vault,
        () => owner.current,
        async (token, expectedVault) => {
          let response = await props.remote.tocktutorDesktop.requestMicrophone(token, expectedVault, signal)
          if (responseWasLost(response) && !signal.aborted) response = await props.remote.tocktutorDesktop.requestMicrophone(token, expectedVault, signal)
          return response
        },
        navigator.mediaDevices,
        stream => new MediaRecorder(stream as MediaStream, { mimeType: 'audio/webm' }) as unknown as AudioMediaRecorder,
        undefined,
        undefined,
        signal,
      )
      if (started.status !== 'recording') {
        if (!signal.aborted) setMessage(started.result.ok ? resultMessage(started.result.value) : 'Audio recording is unavailable.')
        return
      }
      if (signal.aborted) { started.recording.cancel(); return }
      activeRecording.current = started.recording
      setRecording(true)
      setMessage('Recording Audio…')
      void finishRecording(started.recording, signal)
    } catch {
      if (!signal.aborted) setMessage('Audio recording could not start.')
    } finally {
      recordingStarting.current = false
      if (!signal.aborted) setBusy(null)
    }
  }

  const finishRecording = async (currentRecording: AudioRecording, signal: AbortSignal): Promise<void> => {
    const result = await currentRecording.completed
    if (signal.aborted || activeRecording.current !== currentRecording) return
    activeRecording.current = undefined
    setRecording(false)
    setBusy('Stopping Recording')
    try {
      if (result.status === 'recorded') {
        const stored = await owner.current.storeAudio?.(result.fileName, result.dataBase64)
        if (!signal.aborted) setMessage(stored === true ? 'Audio recording added to the note.' : 'The audio recording could not be added safely.')
      } else {
        setMessage(result.status === 'stale'
          ? 'The note or vault changed. The recording was discarded.'
          : result.status === 'too-large' ? 'The audio recording exceeded 25 MiB.' : 'Audio recording failed safely.')
      }
    } catch {
      if (!signal.aborted) setMessage('The audio recording could not be added safely.')
    } finally {
      if (!signal.aborted) setBusy(null)
    }
  }

  const stopRecording = async (): Promise<void> => {
    if (lifetime.current?.signal.aborted !== false || activeRecording.current === undefined) return
    setBusy('Stopping Recording')
    setMessage('Stopping Recording…')
    await activeRecording.current.stop()
  }

  const button = (label: string, action: () => Promise<void>, enabled = true): ReactNode => (
    <Button unstyled
      className="min-h-9 cursor-pointer rounded-md border border-transparent bg-transparent px-2.5 py-[7px] text-left text-inherit enabled:hover:bg-[var(--tt-selected,color-mix(in_srgb,var(--tt-accent,#2457d6)_12%,transparent))] focus-visible:border-[var(--tt-accent,#2457d6)] focus-visible:bg-[var(--tt-selected,color-mix(in_srgb,var(--tt-accent,#2457d6)_12%,transparent))] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
      disabled={!enabled || busy !== null}
      key={label}
      onClick={() => { void action() }}
      type="button"
    >
      {busy === label ? `${label}…` : label}
    </Button>
  )

  return (
    <div aria-label="Desktop Note Actions" className="tocktutor-desktop-actions grid gap-2 px-[18px] pt-3.5 pb-[18px]" role="group">
      <div className="tocktutor-desktop-actions-grid grid grid-cols-2 gap-2">
        {button('Reveal Entry', noteActions.reveal, hasNote)}
        {button('Open Pop-Out', noteActions['open-window'], hasNote)}
        {button('Close Pop-Out', withNote('Closing Pop-Out', 'popout-close', (authorization, path, vault, signal) => (
          props.remote.tocktutorDesktop.closePopOut(authorization, path, vault, signal)
        )), hasNote)}
        {button('Close All Pop-Outs', async () => {
          if (props.vault === null) return
          await run('Closing Pop-Outs', 'popout-close-all', (authorization, signal) => (
            props.remote.tocktutorDesktop.closeAllPopOuts(authorization, props.vault!, signal)
          ), props.vault)
        }, props.vault !== null)}
        {button('Request Microphone', withNote('Requesting Microphone', 'microphone', (
          authorization,
          path,
          vault,
          signal,
        ) => requestMicrophoneAccess(
          authorization,
          path,
          vault,
          () => owner.current,
          (token, expectedVault) => props.remote.tocktutorDesktop.requestMicrophone(
            token,
            expectedVault,
            signal,
          ),
          navigator.mediaDevices,
        )), hasNote)}
        {recording
          ? button('Stop Recording', stopRecording)
          : button('Start Recording', startRecording, hasNote && props.storeAudio !== undefined && typeof MediaRecorder !== 'undefined')}
        {button('Print Note', withNote('Printing Note', 'print', (authorization, path, vault, signal) => (
          props.remote.tocktutorDesktop.printNote(authorization, path, vault, signal)
        ), true), hasNote)}
        {button('Export HTML', withNote('Exporting HTML', 'export-html', (authorization, path, vault, signal) => (
          props.remote.tocktutorDesktop.exportNote(authorization, 'html', path, vault, signal)
        ), true), hasNote)}
        {button('Export PDF', noteActions['export-pdf'], hasNote)}
      </div>
      <Alert unstyled aria-live="polite" className="mt-1 mb-0 text-[var(--tt-muted,#667085)]" role="status">{message}</Alert>
    </div>
  )
}
