import { Buffer } from 'node:buffer'
import type { BrowserWindow, WebContents } from 'electron'
import { readUserRaycastWorkbenchSelectedText } from './user-raycast-workbench-selection.ts'

const byteLength = (value: string): number => Buffer.byteLength(value)

export type TrustedRaycastPriorApp = Readonly<{
  name: string; capturedAt: number
  insertText?: (text: string) => Promise<void>
  pasteClipboard?: (write: () => boolean, isCurrent: () => boolean) => void
  readSelectedText?: (isCurrent: () => boolean, signal: AbortSignal) => Promise<string>
  isCurrent?: () => boolean
}>
type PasteWorkbench = Pick<BrowserWindow, 'isDestroyed' | 'isFocused' | 'show'> & {
  webContents: Pick<WebContents, 'isDestroyed' | 'getURL' | 'insertText'> & Partial<Pick<WebContents, 'paste' | 'executeJavaScriptInIsolatedWorld'>> & {
    on(event: 'did-start-navigation', listener: (_event: unknown, url: string, inPlace: boolean, isMainFrame: boolean) => void): unknown
    on(event: 'render-process-gone', listener: () => void): unknown
  }
}

const pasteDocuments = new WeakMap<PasteWorkbench['webContents'], { current: object }>()

function pasteDocument(contents: PasteWorkbench['webContents']): { current: object } {
  const document = pasteDocuments.get(contents)
  if (document !== undefined) return document
  const lifetime = { current: {} }
  const revoke = (): void => { lifetime.current = {} }
  contents.on('did-start-navigation', (_event, _url, inPlace, isMainFrame) => {
    if (isMainFrame && !inPlace) revoke()
  })
  contents.on('render-process-gone', revoke)
  pasteDocuments.set(contents, lifetime)
  return lifetime
}

/** One opening owns its target; late asynchronous captures cannot restore an older target. */
export class TrustedRaycastOrigin {
  private epoch = 0
  private prior: TrustedRaycastPriorApp | undefined
  get current(): TrustedRaycastPriorApp | undefined { return this.prior }
  clear(): void { this.epoch++; this.prior = undefined }
  async capture(read: () => Promise<TrustedRaycastPriorApp | undefined>): Promise<void> {
    this.clear()
    const epoch = this.epoch
    const prior = await read()
    if (epoch === this.epoch) this.prior = prior
  }
}

export type TrustedRaycastNativeDeps = Readonly<{
  execFile: (file: string, args: string[], options?: { timeout?: number; maxBuffer?: number }) => Promise<Readonly<{ stdout: string }>>
  readClipboard: () => string
  writeClipboard: (text: string) => void
  readClipboardFormats: () => string[]
  readClipboardBuffer: (format: string) => Buffer
  writeClipboardBuffer: (format: string, data: Buffer) => void
  ownAppNames: readonly string[]
  fixture?: 'selection' | 'paste'
  wait?: (ms: number) => Promise<void>
}>

const MAX_SELECTED_TEXT = 16 * 1024
const MAX_PASTE_TEXT = 128 * 1024
const applescriptString = (value: string): string => value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')

/** Capture the originating app before the launcher changes foreground focus. */
export async function captureTrustedRaycastPriorApp(deps: TrustedRaycastNativeDeps, workbench?: PasteWorkbench): Promise<TrustedRaycastPriorApp | undefined> {
  // Bind the owned editor before the launcher takes focus. App-name targeting cannot
  // distinguish the launcher from TockTutor, and must remain external-app-only.
  if (workbench !== undefined && !workbench.isDestroyed() && workbench.isFocused() && !workbench.webContents.isDestroyed()) {
    const contents = workbench.webContents
    const url = contents.getURL()
    const lifetime = pasteDocument(contents)
    const document = lifetime.current
    const isCurrent = (): boolean => !workbench.isDestroyed() && !contents.isDestroyed() && lifetime.current === document && contents.getURL() === url
    const assertTarget = (): void => { if (!isCurrent()) throw new Error('The captured paste target is unavailable') }
    return Object.freeze({
      name: deps.ownAppNames[0] ?? 'TockTeam Desktop', capturedAt: Date.now(),
      isCurrent,
      insertText: async (text: string) => {
        assertTarget()
        await contents.insertText(text)
        assertTarget()
        workbench.show()
      },
      pasteClipboard: (write: () => boolean, isCurrent: () => boolean) => {
        const check = (): void => {
          assertTarget()
          if (!isCurrent()) throw Error('The captured Paste owner is no longer current')
        }
        check()
        if (typeof contents.paste !== 'function') throw Error('Paste is unavailable in the captured window')
        if (write() !== true) throw Error('Clipboard write was not accepted')
        check()
        contents.paste()
        check()
        // Returning focus clears the launcher's origin. All publication/dispatch
        // checks must precede this intentional blur; the document must still live.
        workbench.show()
        assertTarget()
      },
      readSelectedText: (isCurrent: () => boolean, signal: AbortSignal) => readUserRaycastWorkbenchSelectedText(contents, () => {
        assertTarget()
        return isCurrent()
      }, signal),
    })
  }
  try {
    const { stdout } = await deps.execFile('/usr/bin/osascript', ['-e', 'tell application "System Events" to get name of first application process whose frontmost is true'], { timeout: 4000, maxBuffer: 4096 })
    const name = stdout.trim().slice(0, 128)
    if (name.length === 0 || deps.ownAppNames.includes(name)) return
    return Object.freeze({ name, capturedAt: Date.now() })
  } catch { return }
}

export type TrustedRaycastSelectionResult = Readonly<{ text: string } | { unavailable: string }>

/** Honest selected-text adapter: never reads the clipboard as a substitute for the user's selection. */
export async function readTrustedRaycastSelectedText(priorApp: TrustedRaycastPriorApp | undefined, deps: TrustedRaycastNativeDeps): Promise<TrustedRaycastSelectionResult> {
  if (deps.fixture === 'selection') return Object.freeze({ text: 'TockTeam trusted Raycast selection fixture' })
  if (priorApp === undefined || priorApp.insertText !== undefined) return Object.freeze({ unavailable: 'No external application captured. Manual input is available.' })
  try {
    const { stdout } = await deps.execFile('/usr/bin/osascript', ['-e', `tell application "System Events" to tell process "${applescriptString(priorApp.name)}" to get value of attribute "AXSelectedText" of focused UI element`], { timeout: 6000, maxBuffer: MAX_SELECTED_TEXT + 1024 })
    const text = stdout.replace(/\n$/, '')
    if (text.length === 0) return Object.freeze({ unavailable: `No selected text found in ${priorApp.name}. Manual input is available.` })
    if (byteLength(text) > MAX_SELECTED_TEXT) return Object.freeze({ unavailable: 'Selected text exceeds its bound. Manual input is available.' })
    return Object.freeze({ text })
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    if (/assistive|accessibility|not allowed|-1719|-25211/i.test(message)) return Object.freeze({ unavailable: 'macOS Accessibility permission is required for selected text. Manual input is available.' })
    return Object.freeze({ unavailable: `Selected text could not be read from ${priorApp.name}. Manual input is available.` })
  }
}

export type TrustedRaycastPasteResult = Readonly<{ target: string; fixture: boolean; restoration: 'restored' | 'external-change-preserved' | 'unchanged' }>

type ClipboardSnapshot = Readonly<{ formats: string[]; data: Map<string, Buffer> }>
const MAX_CLIPBOARD_SNAPSHOT = 16 * 1024 * 1024

const captureClipboardSnapshot = (deps: TrustedRaycastNativeDeps): ClipboardSnapshot => {
  const formats = [...new Set(deps.readClipboardFormats())].sort()
  const data = new Map<string, Buffer>()
  let bytes = 0
  for (const format of formats) {
    const buffer = deps.readClipboardBuffer(format)
    bytes += format.length + buffer.length
    if (bytes > MAX_CLIPBOARD_SNAPSHOT) throw new Error('Clipboard exceeds its preservation bound')
    data.set(format, buffer)
  }
  return { formats, data }
}

const clipboardMatchesSnapshot = (deps: TrustedRaycastNativeDeps, snapshot: ClipboardSnapshot): boolean => {
  const formats = [...new Set(deps.readClipboardFormats())].sort()
  return formats.length === snapshot.formats.length
    && formats.every((format, index) => format === snapshot.formats[index]
      && deps.readClipboardBuffer(format).equals(snapshot.data.get(format)!))
}

const restoreClipboardSnapshot = (deps: TrustedRaycastNativeDeps, snapshot: ClipboardSnapshot): void => {
  deps.writeClipboard('')
  for (const [format, data] of snapshot.data) deps.writeClipboardBuffer(format, data)
  if (!clipboardMatchesSnapshot(deps, snapshot)) throw new Error('Clipboard restoration failed')
}

/** Preserve newer clipboard data even when its plain text is identical to our paste. */
const stillOwnsPasteWrite = (deps: TrustedRaycastNativeDeps, text: string, owned: ClipboardSnapshot): boolean => {
  try {
    return deps.readClipboard() === text && clipboardMatchesSnapshot(deps, owned)
  } catch { return false }
}

/** Main-owned paste policy: restore the captured target app, paste, and always preserve the prior clipboard. */
export async function pasteTrustedRaycastText(text: string, priorApp: TrustedRaycastPriorApp | undefined, deps: TrustedRaycastNativeDeps): Promise<TrustedRaycastPasteResult> {
  if (byteLength(text) > MAX_PASTE_TEXT) throw new Error('Paste text exceeds its bound')
  if (priorApp === undefined) throw new Error('No prior application captured. Paste requires a captured target application.')
  if (priorApp.insertText !== undefined) {
    await priorApp.insertText(text)
    return Object.freeze({ target: priorApp.name, fixture: false, restoration: 'unchanged' })
  }
  // Capture every clipboard format in memory before any mutation; deny the paste instead of clobbering.
  const snapshot = captureClipboardSnapshot(deps)
  // Electron writeBuffer replaces, rather than appends to, the pasteboard on macOS.
  // Deny before mutation until an atomic multi-format restoration adapter exists.
  if (snapshot.formats.length > 1) throw new Error('Paste cannot preserve a clipboard with multiple formats. Use Copy instead.')
  const wait = deps.wait ?? (ms => new Promise(resolve => setTimeout(resolve, ms)))
  deps.writeClipboard(text)
  if (deps.readClipboard() !== text) throw new Error('Clipboard was not accepted')
  const owned = captureClipboardSnapshot(deps)
  const restore = async (): Promise<'restored' | 'external-change-preserved'> => {
    if (!stillOwnsPasteWrite(deps, text, owned)) return 'external-change-preserved'
    restoreClipboardSnapshot(deps, snapshot)
    return 'restored'
  }
  try {
    if (deps.fixture === 'paste') return Object.freeze({ target: priorApp.name, fixture: true, restoration: await restore() })
    await deps.execFile('/usr/bin/osascript', ['-e', `tell application "System Events"\ntell process "${applescriptString(priorApp.name)}" to set frontmost to true\ndelay 0.15\nkeystroke "v" using command down\nend tell`], { timeout: 6000, maxBuffer: 4096 })
    await wait(250)
    return Object.freeze({ target: priorApp.name, fixture: false, restoration: await restore() })
  } catch (error) {
    try { await restore() } catch { throw new Error('Paste failed and the prior clipboard could not be restored') }
    const message = error instanceof Error ? error.message : 'Paste failed'
    if (/assistive|accessibility|not allowed|-1719|-25211/i.test(message)) throw new Error('Paste denied: macOS Accessibility permission is required')
    throw new Error(`Paste denied: ${message.slice(0, 256)}`)
  }
}
