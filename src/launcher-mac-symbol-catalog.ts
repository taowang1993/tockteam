import { execFile } from 'node:child_process'
import { lstat, realpath } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { createLauncherSymbolCatalog, type LauncherSymbolCatalog } from './launcher-symbol-catalog.ts'

const execFileAsync = promisify(execFile)
const SYSTEM_BUNDLE = '/System/Library/CoreServices/CoreGlyphs.bundle'
const MEMBERS = ['symbol_order.plist', 'symbol_categories.plist', 'symbol_search.plist', 'symbol_restrictions.strings'] as const
const canceled = () => Error('Symbol catalog loading was canceled.')

/** Optional public OS metadata; no extension, renderer or user-supplied path enters this reader. */
async function readMacMetadata(signal?: AbortSignal): Promise<unknown> {
  if (process.platform !== 'darwin') return
  const root = await realpath(SYSTEM_BUNDLE)
  if (!root.startsWith('/System/Library/') || !root.endsWith('/CoreGlyphs.bundle')) return
  const results = await Promise.allSettled(MEMBERS.map(async member => {
    if (signal?.aborted) throw canceled()
    const path = join(root, 'Contents', 'Resources', member)
    if (await realpath(path) !== path) throw Error('System symbol metadata is unavailable')
    const file = await lstat(path)
    if (!file.isFile() || file.isSymbolicLink() || file.size < 1 || file.size > 1024 * 1024) throw Error('System symbol metadata is unavailable')
    const { stdout } = await execFileAsync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '--', path], {
      cwd: '/', encoding: 'utf8', maxBuffer: 2 * 1024 * 1024, signal, timeout: 1_000,
    })
    return JSON.parse(stdout) as unknown
  }))
  // Settle every bounded parser child before fallback or cancellation can return.
  if (signal?.aborted) throw canceled()
  if (results.some(result => result.status === 'rejected')) return
  const values = results.map(result => (result as PromiseFulfilledResult<unknown>).value)
  return { order: values[0], categories: values[1], search: values[2], restrictions: values[3] }
}

/** The injectable reader is a Host-only test seam, never a serialized IPC operation. */
export async function loadLauncherSymbolCatalog(signal?: AbortSignal, readMetadata: (signal?: AbortSignal) => Promise<unknown> = readMacMetadata): Promise<LauncherSymbolCatalog> {
  if (signal?.aborted) throw canceled()
  let metadata: unknown
  try { metadata = await readMetadata(signal) }
  catch { if (signal?.aborted) throw canceled() }
  if (signal?.aborted) throw canceled()
  return createLauncherSymbolCatalog(metadata)
}
