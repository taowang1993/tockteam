import { isUserRaycastWebUrl } from './user-raycast-contract.ts'
import { decodeUserRaycastSVG, isUserRaycastRasterSource } from './user-raycast-grid-content.ts'

export type UserRaycastMarkdownImageSize = Readonly<{ width?: number; height?: number }>
export type UserRaycastMarkdownImageTarget = Readonly<{ kind: 'remote' | 'data' | 'asset'; source: string; size: UserRaycastMarkdownImageSize }>

/** Size hints are pixels. A later invalid hint does not erase an earlier valid one. */
export function userRaycastMarkdownImageTarget(value: unknown): UserRaycastMarkdownImageTarget | undefined {
  if (typeof value !== 'string' || !value || /[\u0000-\u001f\u007f]/.test(value)) return undefined
  const data = value.startsWith('data:'), remote = Boolean(isUserRaycastWebUrl(value)), query = value.indexOf('?', data ? value.indexOf(',') + 1 : 0)
  const source = query < 0 ? value : value.slice(0, query), size: { width?: number; height?: number } = {}
  for (const [name, text] of new URLSearchParams(remote ? new URL(value).search : query < 0 ? '' : value.slice(query + 1).split('#', 1)[0])) {
    if (name !== 'raycast-width' && name !== 'raycast-height') continue
    const number = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(text.trim()) ? Number(text) : NaN
    if (Number.isFinite(number) && number > 0) size[name === 'raycast-width' ? 'width' : 'height'] = number
  }
  if (data) return isUserRaycastRasterSource(source) || decodeUserRaycastSVG(source) !== undefined ? { kind: 'data', source, size } : undefined
  if (remote) return { kind: 'remote', source: value, size }
  if (new TextEncoder().encode(value).byteLength > 4096 || source.startsWith('//') || source.includes('\\')) return undefined
  if (/^file:/i.test(source)) {
    try { const url = new URL(source); if (url.hostname || url.username || url.password || url.hash) return undefined } catch { return undefined }
  } else if (/^[a-z][a-z\d+.-]*:/i.test(source) || source.includes('#')) return undefined
  return { kind: 'asset', source, size }
}
