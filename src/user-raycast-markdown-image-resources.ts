import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { resolveUserRaycastImageAsset } from './user-raycast-image-assets.ts'
import { isUserRaycastWebUrl, USER_RAYCAST_PROJECTION_TEXT_BYTES } from './user-raycast-contract.ts'
import { USER_RAYCAST_IMAGE_BYTES, userRaycastRasterMime } from './user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG } from './user-raycast-svg.ts'
import type { UserRaycastMarkdownImage } from './user-raycast-detail-content.ts'
import type { UserRaycastImageTarget } from './user-raycast-image-resource-target.ts'
import { snapshotUserRaycastFileIcon } from './user-raycast-file-icon.ts'

// Capture the process adapter before importing the selected command. This is trusted
// extension-process networking, not a browser capability or an OS sandbox.
const processFetch = globalThis.fetch.bind(globalThis)
const unavailable: UserRaycastMarkdownImage = Object.freeze({ status: 'unavailable' })
class ImageWorkBudgetError extends Error {}
type Resource = { target: UserRaycastImageTarget; value: UserRaycastMarkdownImage; controller?: AbortController; queued: boolean; pendingLocal: boolean; bytes: number; workBytes: number; deadline: number; blocked?: 'retained' | 'work' }

function abortable<T>(work: Promise<T>, signal: AbortSignal, late?: (value: T) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    const aborted = (): void => { signal.removeEventListener('abort', aborted); reject(signal.reason) }
    signal.addEventListener('abort', aborted, { once: true })
    if (signal.aborted) aborted()
    work.then(value => { signal.removeEventListener('abort', aborted); if (signal.aborted) late?.(value); else resolve(value) }, error => { signal.removeEventListener('abort', aborted); reject(error) })
  })
}

async function download(source: string, signal: AbortSignal, fetch: typeof globalThis.fetch, meter: { spent: number; limit: number }): Promise<string> {
  const withoutFragment = (value: string): string => { const url = new URL(value); url.hash = ''; return url.href }
  let url = source
  for (let redirects = 0; ; redirects++) {
    signal.throwIfAborted()
    if (!isUserRaycastWebUrl(url)) throw Error('Invalid Markdown image URL')
    const response = await abortable(fetch(url, { signal, redirect: 'manual', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' }), signal,
      value => { void value.body?.cancel().catch(() => {}) })
    const cancel = (): void => { void response.body?.cancel().catch(() => {}) }
    if (response.redirected || response.url && withoutFragment(response.url) !== withoutFragment(url)) { cancel(); throw Error('Unexpected Markdown image redirect') }
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      cancel()
      const location = response.headers.get('location')
      if (redirects >= 5 || !location) throw Error('Markdown image redirect limit exceeded')
      url = new URL(location, url).href
      continue
    }
    const length = response.headers.get('content-length')
    if (length !== null && /^\d+$/.test(length) && Number(length) > meter.limit && Number(length) <= USER_RAYCAST_IMAGE_BYTES) { cancel(); throw new ImageWorkBudgetError('Markdown image work budget exceeded') }
    if (!response.ok || length !== null && (!/^\d+$/.test(length) || Number(length) > meter.limit) || !response.body) { cancel(); throw Error('Markdown image is unavailable') }
    const reader = response.body.getReader(), chunks: Uint8Array[] = []
    let bytes = 0, complete = false
    try {
      for (;;) {
        const next = await abortable(reader.read(), signal)
        if (next.done) { complete = true; break }
        bytes += next.value.byteLength
        meter.spent = Math.min(bytes, meter.limit)
        if (bytes > meter.limit) throw meter.limit < USER_RAYCAST_IMAGE_BYTES ? new ImageWorkBudgetError('Markdown image work budget exceeded') : Error('Markdown image exceeds its byte limit')
        chunks.push(next.value)
      }
      signal.throwIfAborted()
      const data = Buffer.concat(chunks, bytes), mime = userRaycastRasterMime(data)
      return mime ? `data:${mime};base64,${data.toString('base64')}` : canonicalUserRaycastSVG(`data:image/svg+xml;base64,${data.toString('base64')}`)
    } finally {
      if (!complete) void reader.cancel().catch(() => {})
      try { reader.releaseLock() } catch { /* An aborted read can still be settling. */ }
    }
  }
}

/** One bounded collection for the currently projected command tree. */
export function createUserRaycastMarkdownImageResources(assets: string, changed: () => void, options: { fetch?: typeof globalThis.fetch; fileIcon?: (path: string, signal: AbortSignal) => Promise<unknown>; timeoutMs?: number } = {}) {
  const resources = new Map<string, Resource>()
  let closed = false, running = 0, retainedBytes = 0
  let active = new Set<string>()
  const workBudget = { remaining: USER_RAYCAST_PROJECTION_TEXT_BYTES }
  const key = (target: UserRaycastImageTarget): string => `${target.kind}:${target.source}`
  const asynchronous = (target: UserRaycastImageTarget): boolean => target.kind === 'remote' || target.kind === 'file-icon'
  const store = (resource: Resource, source: string): void => {
    const bytes = Buffer.byteLength(source)
    if (retainedBytes + bytes > USER_RAYCAST_PROJECTION_TEXT_BYTES) { resource.value = unavailable; resource.blocked = 'retained'; return }
    delete resource.blocked
    resource.value = Object.freeze({ status: 'ready', source }); resource.bytes = bytes; retainedBytes += bytes
  }
  const resolveLocal = (resource: Resource): void => {
    resource.pendingLocal = false
    const before = workBudget.remaining
    try {
      const target = resource.target
      if (target.kind === 'data') {
        const bytes = Buffer.byteLength(target.source)
        if (bytes > workBudget.remaining) { resource.blocked = 'work'; return }
        workBudget.remaining -= bytes
      }
      const source = target.kind === 'data' || /^file:/i.test(target.source) ? target.source
        : pathToFileURL(resolve(assets, decodeURIComponent(target.source.replace(/^assets\//, '')))).href
      store(resource, resolveUserRaycastImageAsset(source, assets, workBudget))
    } catch (error) { resource.value = unavailable; if (error instanceof Error && error.message === 'Markdown image read budget exceeded') resource.blocked = 'work' }
    finally { resource.workBytes += before - workBudget.remaining }
  }
  const remove = (id: string, resource: Resource): void => { resources.delete(id); retainedBytes -= resource.bytes; resource.controller?.abort(Error('Markdown image owner retired')) }
  const prepare = (targets: readonly UserRaycastImageTarget[]): void => {
    const next = new Set(targets.map(key)), changed = next.size !== active.size || [...next].some(id => !active.has(id))
    const previousBytes = retainedBytes
    for (const [id, resource] of resources) if (!next.has(id)) remove(id, resource)
    if (changed) workBudget.remaining = USER_RAYCAST_PROJECTION_TEXT_BYTES - [...resources.values()].reduce((sum, resource) => sum + resource.workBytes, 0)
    if (changed) for (const resource of resources.values()) {
      if (!resource.blocked || resource.blocked === 'retained' && retainedBytes >= previousBytes) continue
      delete resource.blocked
      if (asynchronous(resource.target)) { resource.queued = true; resource.value = { status: 'loading' }; resource.deadline = Date.now() + (options.timeoutMs ?? 15000) }
      else resource.pendingLocal = true
    }
    active = next
    // Only the admitted document spends filesystem/decode work, after old data is retired.
    for (const resource of resources.values()) if (resource.pendingLocal) resolveLocal(resource)
  }
  const pump = (): void => {
    if (closed) return
    let skipped = false
    for (const [id, resource] of resources) {
      if (running >= 4) break
      if (!resource.queued) continue
      const timeout = resource.deadline - Date.now()
      if (workBudget.remaining < USER_RAYCAST_IMAGE_BYTES && running > 0 && timeout > 0) break
      if (workBudget.remaining <= 0 || timeout <= 0) { resource.queued = false; resource.value = unavailable; if (workBudget.remaining <= 0) resource.blocked = 'work'; skipped = true; continue }
      resource.queued = false; running++
      const meter = { limit: Math.min(USER_RAYCAST_IMAGE_BYTES, workBudget.remaining), spent: 0 }
      workBudget.remaining -= meter.limit; resource.workBytes += meter.limit
      const controller = resource.controller = new AbortController()
      const timer = setTimeout(() => controller.abort(Error('Markdown image loading timed out')), timeout)
      const load = async (): Promise<string> => {
        if (resource.target.kind !== 'file-icon') return download(resource.target.source, controller.signal, options.fetch ?? processFetch, meter)
        if (!options.fileIcon) throw Error('File icon reader is unavailable')
        const value = await abortable(Promise.resolve().then(() => {
          controller.signal.throwIfAborted()
          return options.fileIcon!(resource.target.source, controller.signal)
        }), controller.signal)
        controller.signal.throwIfAborted()
        const source = snapshotUserRaycastFileIcon({ source: value })
        if (source === undefined) throw Error('File icon returned invalid artwork')
        const bytes = Buffer.byteLength(source); meter.spent = Math.min(bytes, meter.limit)
        if (bytes > meter.limit) throw new ImageWorkBudgetError('Image work budget exceeded')
        return source
      }
      void load().then(source => {
        if (!closed && !controller.signal.aborted && resources.get(id) === resource) store(resource, source)
      }, error => { if (!closed && resources.get(id) === resource) { resource.value = unavailable; if (error instanceof ImageWorkBudgetError) resource.blocked = 'work' } }).finally(() => {
        clearTimeout(timer); running--; delete resource.controller
        if (resources.get(id) === resource) { const unused = meter.limit - meter.spent; workBudget.remaining += unused; resource.workBytes -= unused }
        if (!closed && resources.get(id) === resource) changed()
        pump()
      })
    }
    if (skipped) changed()
  }
  return {
    read(target: UserRaycastImageTarget): UserRaycastMarkdownImage {
      if (closed) return unavailable
      const id = key(target)
      let resource = resources.get(id)
      if (!resource) {
        resource = { target, value: asynchronous(target) ? { status: 'loading' } : unavailable, queued: asynchronous(target), pendingLocal: !asynchronous(target), bytes: 0, workBytes: 0, deadline: Date.now() + (options.timeoutMs ?? 15000) }
        resources.set(id, resource)
      }
      return resource.value
    },
    prepare,
    commit(targets: readonly UserRaycastImageTarget[]): void { prepare(targets); pump() },
    clear(): void { for (const [id, resource] of resources) remove(id, resource); active.clear() },
    close(): void { closed = true; for (const [id, resource] of resources) remove(id, resource) },
  }
}
