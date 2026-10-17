import { snapshotUserRaycastFilePaths, snapshotUserRaycastFilePickerOptions } from './user-raycast-files.ts'

type FileDialogOptions = { title: string; properties: Array<'openFile' | 'openDirectory' | 'showHiddenFiles' | 'multiSelections' | 'dontAddToRecent'> }

/** Finite user-triggered selection only; no renderer-provided path, filter or executable. */
export async function requestUserRaycastFileSelection(options: unknown, deps: Readonly<{
  isCurrent: () => boolean
  signal: AbortSignal
  choose: (options: FileDialogOptions) => Promise<unknown>
}>): Promise<readonly string[] | null> {
  const flags = snapshotUserRaycastFilePickerOptions(options)
  if (!flags) throw new Error('Invalid file picker options')
  const current = (): void => { if (deps.signal.aborted || !deps.isCurrent()) throw new Error('File selection is unavailable for this owner') }
  current()
  if (!flags.canChooseFiles && !flags.canChooseDirectories) return null
  const properties: FileDialogOptions['properties'] = []
  if (flags.canChooseFiles) properties.push('openFile')
  if (flags.canChooseDirectories) properties.push('openDirectory')
  if (flags.showHiddenFiles) properties.push('showHiddenFiles')
  if (flags.allowMultipleSelection) properties.push('multiSelections')
  properties.push('dontAddToRecent')
  const title = flags.canChooseFiles ? flags.canChooseDirectories ? 'Choose Files or Folders' : 'Choose Files' : 'Choose Folders'
  let abort!: () => void
  const cancelled = new Promise<never>((_resolve, reject) => { abort = () => reject(new Error('File selection was cancelled')); deps.signal.addEventListener('abort', abort, { once: true }) })
  try {
    const result = await Promise.race([Promise.resolve().then(() => { current(); return deps.choose({ title, properties }) }), cancelled])
    current()
    if (!result || typeof result !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(result))) throw new Error('Invalid file selection result')
    const canceled = Object.getOwnPropertyDescriptor(result, 'canceled'), files = Object.getOwnPropertyDescriptor(result, 'filePaths')
    if (!canceled?.enumerable || !Object.hasOwn(canceled, 'value') || typeof canceled.value !== 'boolean' || !files?.enumerable || !Object.hasOwn(files, 'value')) throw new Error('Invalid file selection result')
    if (canceled.value) return null
    const paths = snapshotUserRaycastFilePaths(files.value)
    if (!paths || !flags.allowMultipleSelection && paths.length > 1) throw new Error('Invalid or oversized file selection')
    return paths
  } finally { deps.signal.removeEventListener('abort', abort) }
}
