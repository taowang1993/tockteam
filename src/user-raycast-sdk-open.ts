import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isUserRaycastApplication, isUserRaycastFilePath, isUserRaycastWebUrl, type UserRaycastApplication } from './user-raycast-contract.ts'
import { isUserRaycastInternalLink, parseUserRaycastInternalLink } from './user-raycast-internal-link.ts'

type OpenEffect = { kind: 'openWeb'; url: string } | { kind: 'openFile'; path: string } | { kind: 'openApplication'; target: string; application: UserRaycastApplication }
function applicationSelection(application: unknown): UserRaycastApplication {
  let value: unknown = application
  if (typeof application !== 'string') {
    if (!application || typeof application !== 'object' || Array.isArray(application)) throw new Error('Invalid explicit application')
    const app = application as { name?: unknown; path?: unknown }
    if (typeof app.name !== 'string' || !isUserRaycastApplication({ kind: 'name', value: app.name }) || typeof app.path !== 'string' || !app.path.startsWith('/')) throw new Error('Invalid explicit application')
    value = app.path
  }
  if (typeof value !== 'string' || value.length > 4096 || !value.isWellFormed() || value.includes('\0') || Buffer.byteLength(value) > 4096) throw new Error('Invalid explicit application')
  const selection: UserRaycastApplication = value.startsWith('/') ? { kind: 'path', value: resolve(value) }
    : { kind: !/\.app$/i.test(value) && /^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(value) ? 'bundleId' : 'name', value }
  if (!isUserRaycastApplication(selection)) throw new Error('Invalid explicit application')
  return Object.freeze(selection)
}

/** Internal aliases never reach the operating system's URL handler or an explicit application. */
export async function openUserRaycastSdkTarget(target: string, application: unknown, native: (request: OpenEffect) => Promise<void>, internal: (url: string) => Promise<void>): Promise<void> {
  if (typeof target !== 'string' || !target || target.length > 4096 || !target.isWellFormed() || target.includes('\0') || Buffer.byteLength(target) > 4096) throw new Error('Only bounded HTTP(S) browser or local filesystem targets are supported')
  if (isUserRaycastInternalLink(target)) {
    if (application !== undefined) throw Error('Internal command links cannot choose an application')
    parseUserRaycastInternalLink(target)
    return internal(target)
  }
  const selected = application === undefined ? undefined : applicationSelection(application)
  if (isUserRaycastWebUrl(target)) return native(selected ? { kind: 'openApplication', target: new URL(target).href, application: selected } : { kind: 'openWeb', url: new URL(target).href })
  if (/^\s*[a-z][a-z\d+.-]*:/i.test(target) && !/^file:/i.test(target)) throw new Error('Only bounded HTTP(S) browser or local filesystem targets are supported')
  let value: string = target
  if (/^file:/i.test(target)) {
    try { value = fileURLToPath(target) } catch { throw new Error('Invalid local file URL') }
  }
  const path = resolve(value)
  if (!isUserRaycastFilePath(path)) throw new Error('File opening requires a bounded absolute filesystem path')
  await native(selected ? { kind: 'openApplication', target: path, application: selected } : { kind: 'openFile', path })
}
