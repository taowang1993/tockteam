import { randomBytes } from 'node:crypto'
import type {
  DesktopPopOutCloseAllRequest,
  DesktopPopOutCloseResult,
  DesktopPopOutOpenRequest,
  DesktopPopOutOpenResult,
  DesktopPopOutWindowRequest,
  NativeOperationIdentity,
} from './host-contract.ts'

const MAX_PATH_LENGTH = 260

export interface DesktopPopOutNativeOperations {
  close(windowId: string): void
  focus(windowId: string): boolean
  isOpen(windowId: string): boolean
  open(relativePath: string, routeToken: string, onClosed: () => void): Promise<string>
}

export interface DesktopPopOutOwnerOptions {
  isAvailable(): boolean
  isCurrent(identity: NativeOperationIdentity): boolean
  native: DesktopPopOutNativeOperations
  randomId?: () => string
}

function safeRelativePath(value: unknown): value is string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_PATH_LENGTH
    || value.startsWith('/') || /^[A-Za-z]:/u.test(value) || value.includes('\\')
    || /[\u0000-\u001f\u007f]/u.test(value)) return false
  return value.split('/').every(segment => segment.length > 0 && segment !== '.' && segment !== '..')
}

function validIdentity(value: unknown): value is NativeOperationIdentity {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const record = value as Record<string, unknown>
  return ['operationId', 'requestId', 'sessionId', 'windowId'].every(key => typeof record[key] === 'string' && String(record[key]).length > 0)
    && Number.isSafeInteger(record.vaultGeneration)
    && (record.vaultId === null || typeof record.vaultId === 'string')
}

function sameOwner(left: NativeOperationIdentity, right: NativeOperationIdentity): boolean {
  return left.vaultId === right.vaultId && left.vaultGeneration === right.vaultGeneration
    && left.sessionId === right.sessionId && left.windowId === right.windowId
}

function sameOperation(left: NativeOperationIdentity, right: NativeOperationIdentity): boolean {
  return sameOwner(left, right) && left.operationId === right.operationId && left.requestId === right.requestId
}

interface WindowRecord {
  identity: NativeOperationIdentity
  relativePath: string
  windowId: string
}

export class DesktopPopOutOwner {
  private readonly options: DesktopPopOutOwnerOptions & { randomId: () => string }
  private readonly byPath = new Map<string, WindowRecord>()
  private readonly byWindow = new Map<string, WindowRecord>()
  private readonly openings = new Map<string, Promise<void>>()
  private lifetime = new AbortController()
  private disposed = false

  constructor(options: DesktopPopOutOwnerOptions) {
    this.options = {
      ...options,
      randomId: options.randomId ?? (() => randomBytes(24).toString('base64url')),
    }
  }

  async open(request: DesktopPopOutOpenRequest, signal: AbortSignal): Promise<DesktopPopOutOpenResult> {
    const operationId = validIdentity(request?.identity) ? request.identity.operationId : ''
    if (signal.aborted) return { operationId, status: 'cancelled' }
    if (this.disposed || !this.options.isAvailable()) return { operationId, status: 'unavailable' }
    if (typeof request !== 'object' || request === null || Object.keys(request).some(key => key !== 'identity' && key !== 'relativePath')
      || !validIdentity(request.identity) || !safeRelativePath(request.relativePath)) return { operationId, status: 'denied' }
    if (!this.options.isCurrent(request.identity)) return { operationId, status: 'stale' }
    const combined = AbortSignal.any([signal, this.lifetime.signal])
    if (combined.aborted) return { operationId, status: 'cancelled' }
    const opening = this.openings.get(request.relativePath)
    if (opening !== undefined) {
      const cancelled = Promise.withResolvers<void>()
      const onAbort = (): void => { cancelled.resolve() }
      combined.addEventListener('abort', onAbort, { once: true })
      try {
        await Promise.race([opening, cancelled.promise])
      } finally {
        combined.removeEventListener('abort', onAbort)
      }
      return await this.open(request, combined)
    }
    const completion = Promise.withResolvers<void>()
    this.openings.set(request.relativePath, completion.promise)
    try {
      return await this.openOnce(request, combined)
    } finally {
      this.openings.delete(request.relativePath)
      completion.resolve()
    }
  }

  private async openOnce(request: DesktopPopOutOpenRequest, combined: AbortSignal): Promise<DesktopPopOutOpenResult> {
    const operationId = request.identity.operationId
    const existing = this.byPath.get(request.relativePath)
    if (existing !== undefined && !sameOwner(existing.identity, request.identity)) {
      if (!this.closeWindow(existing.windowId)) return { operationId, status: 'unavailable' }
    } else if (existing !== undefined && this.options.native.isOpen(existing.windowId)) {
      if (!this.options.native.focus(existing.windowId)) return { operationId, status: 'unavailable' }
      return { operationId, status: 'focused', windowId: existing.windowId }
    }
    if (existing !== undefined) this.remove(existing.windowId)
    try {
      const token = this.options.randomId()
      let windowId = ''
      windowId = await this.options.native.open(request.relativePath, token, () => {
        if (windowId !== '') this.remove(windowId)
      })
      if (!this.options.native.isOpen(windowId)) return { operationId, status: 'unavailable' }
      const record = { identity: request.identity, relativePath: request.relativePath, windowId }
      this.byPath.set(request.relativePath, record)
      this.byWindow.set(windowId, record)
      if (combined.aborted) {
        this.closeWindow(windowId)
        return { operationId, status: 'cancelled' }
      }
      if (!this.options.isAvailable() || !this.options.isCurrent(request.identity)) {
        this.closeWindow(windowId)
        return { operationId, status: 'stale' }
      }
      return { operationId, status: 'opened', windowId }
    } catch {
      return combined.aborted ? { operationId, status: 'cancelled' } : { operationId, status: 'unavailable' }
    }
  }

  async close(request: DesktopPopOutWindowRequest, signal: AbortSignal): Promise<DesktopPopOutCloseResult> {
    return this.closeRequest(request, signal, false)
  }

  async closeAll(request: DesktopPopOutCloseAllRequest, signal: AbortSignal): Promise<DesktopPopOutCloseResult> {
    return this.closeRequest(request, signal, true)
  }

  rollbackOpen(request: DesktopPopOutWindowRequest): DesktopPopOutCloseResult {
    const operationId = validIdentity(request?.identity) ? request.identity.operationId : ''
    if (typeof request !== 'object' || request === null
      || Object.keys(request).some(key => key !== 'identity' && key !== 'windowId')
      || !validIdentity(request.identity) || typeof request.windowId !== 'string' || request.windowId.length === 0) {
      return { operationId, status: 'denied' }
    }
    const record = this.byWindow.get(request.windowId)
    if (record === undefined || !sameOperation(record.identity, request.identity)) return { operationId, status: 'denied' }
    return { operationId, status: this.closeWindow(request.windowId) ? 'closed' : 'unavailable' }
  }

  disposeProvider(): { status: 'closed' | 'unavailable' } {
    let complete = true
    for (const windowId of [...this.byWindow.keys()]) {
      if (!this.closeWindow(windowId)) complete = false
    }
    return { status: complete ? 'closed' : 'unavailable' }
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    this.lifetime.abort()
    this.disposeProvider()
  }

  reopen(): void {
    this.disposed = false
    this.lifetime = new AbortController()
  }

  private async closeRequest(
    request: DesktopPopOutWindowRequest | DesktopPopOutCloseAllRequest,
    signal: AbortSignal,
    all: boolean,
  ): Promise<DesktopPopOutCloseResult> {
    const operationId = validIdentity(request?.identity) ? request.identity.operationId : ''
    if (signal.aborted) return { operationId, status: 'cancelled' }
    if (this.disposed || !this.options.isAvailable()) return { operationId, status: 'unavailable' }
    if (!validIdentity(request?.identity) || !this.options.isCurrent(request.identity)) return { operationId, status: 'stale' }
    const ids = all
      ? [...this.byWindow.values()].filter(record => sameOwner(record.identity, request.identity)).map(record => record.windowId)
      : ['windowId' in request ? request.windowId : '']
    const record = this.byWindow.get(ids[0] as string)
    if (!all && (ids[0] === '' || record === undefined || !sameOwner(record.identity, request.identity))) return { operationId, status: 'denied' }
    let complete = true
    for (const windowId of ids) if (!this.closeWindow(windowId)) complete = false
    return { operationId, status: complete ? 'closed' : 'unavailable' }
  }

  private closeWindow(windowId: string): boolean {
    this.options.native.close(windowId)
    if (this.options.native.isOpen(windowId)) return false
    this.remove(windowId)
    return true
  }

  private remove(windowId: string): void {
    const record = this.byWindow.get(windowId)
    if (record === undefined) return
    this.byWindow.delete(windowId)
    if (this.byPath.get(record.relativePath)?.windowId === windowId) this.byPath.delete(record.relativePath)
  }
}
