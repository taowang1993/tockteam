import { snapshotUserRaycastFilePaths, snapshotUserRaycastFilePickerOptions } from './user-raycast-files.ts'
import { isUserRaycastApplication, isUserRaycastApplicationLookup, snapshotUserRaycastApplicationInfo } from './user-raycast-contract.ts'

export type FileDialogOptions = { title: string; properties: Array<'openFile' | 'openDirectory' | 'showHiddenFiles' | 'multiSelections' | 'dontAddToRecent'> }
const openDialogOwners = new WeakSet<object>()

/** Finite user-triggered selection only; no renderer-provided path, filter or executable. */
export async function requestUserRaycastFileSelection(options: unknown, deps: Readonly<{
  isCurrent: () => boolean
  signal: AbortSignal
  dialogOwner?: object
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
    const result = await Promise.race([Promise.resolve().then(async () => {
      current()
      const owner = deps.dialogOwner
      if (!owner) return deps.choose({ title, properties })
      if (openDialogOwners.has(owner)) throw new Error('File selection is unavailable while another dialog is open')
      openDialogOwners.add(owner)
      // An abort revokes the result immediately. The native sheet keeps its slot until it settles.
      try { return await deps.choose({ title, properties }) }
      finally { openDialogOwners.delete(owner) }
    }), cancelled])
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

/** Settings retain native dialog custody after logical cancellation; abort cannot dismiss an Open dialog. */
export async function requestUserRaycastPreferenceSelection(kind: 'file' | 'directory' | 'appPicker', deps: Readonly<{
  isCurrent: () => boolean; signal: AbortSignal
  choose: (options: FileDialogOptions & { filters?: Array<{ name: string; extensions: string[] }>; defaultPath?: string }) => Promise<unknown>
  application: (path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<unknown>
}>): Promise<string | null> {
  if (!['file', 'directory', 'appPicker'].includes(kind)) throw Error('Invalid preference chooser')
  const current = (): void => { if (deps.signal.aborted || !deps.isCurrent()) throw Error('Preference selection is no longer current') }
  current()
  let native: Promise<unknown> | undefined
  try {
    const paths = await requestUserRaycastFileSelection({ canChooseFiles: kind !== 'directory', canChooseDirectories: kind === 'directory', allowMultipleSelection: false }, {
      signal: deps.signal, isCurrent: deps.isCurrent,
      choose: options => {
        current()
        native = Promise.resolve().then(() => {
          current()
          return deps.choose(kind === 'appPicker' ? { ...options, title: 'Choose an Application', filters: [{ name: 'Applications', extensions: ['app'] }], defaultPath: '/Applications' } : options)
        })
        return native
      },
    })
    current()
    if (paths === null) return null
    if (paths.length !== 1) throw Error('Choose one file, folder or application')
    const path = paths[0]!
    if (/[\u0000-\u001f\u007f]/u.test(path) || !isUserRaycastApplicationLookup({ kind: 'suitable', path })) throw Error('Invalid preference selection path')
    if (kind === 'appPicker') {
      if (!isUserRaycastApplication({ kind: 'path', value: path })) throw Error('Choose a supported application')
      const application = snapshotUserRaycastApplicationInfo(await deps.application(path, deps.isCurrent, deps.signal))
      current()
      if (!application || application.path !== path) throw Error('Application selection could not be read')
    }
    return path
  } finally {
    // A raced abort only revokes the result. Do not release the Host reservation while the sheet is live.
    await native?.then(() => {}, () => {})
  }
}
