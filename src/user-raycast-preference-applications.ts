import { isUserRaycastApplication, snapshotUserRaycastApplicationInfo, snapshotUserRaycastApplications, type UserRaycastApplicationInfo } from './user-raycast-contract.ts'
import type { UserRaycastPreferenceDefinition, UserRaycastPreferenceValue } from './user-raycast-preferences.ts'

/** Resolve selections and manifest defaults privately; renderer and saved values stay scalar. */
export async function resolveUserRaycastPreferenceApplications(
  definitions: readonly UserRaycastPreferenceDefinition[], values: Readonly<Record<string, UserRaycastPreferenceValue>>,
  options: Readonly<{
    application: (path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<unknown>
    applications?: (isCurrent: () => boolean, signal: AbortSignal) => unknown
    isCurrent: () => boolean
    signal: AbortSignal
  }>,
): Promise<string> {
  const current = (): void => { if (options.signal.aborted || !options.isCurrent()) throw Error('Application preferences are no longer current') }
  const read = async (query: () => unknown): Promise<unknown> => {
    let result: unknown
    try { result = await query() }
    catch { current(); throw Error('Application preference could not be read') }
    current()
    return result
  }
  const entries = new Map<string, UserRaycastPreferenceValue | UserRaycastApplicationInfo>(Object.entries(values))
  const resolved = new Map<string, UserRaycastApplicationInfo>()
  let catalog: UserRaycastApplicationInfo[] | undefined
  for (const definition of definitions) {
    if (definition.kind !== 'appPicker' || !Object.hasOwn(values, definition.name)) continue
    current()
    const value = values[definition.name]
    if (typeof value !== 'string' || /[\u0000-\u001f\u007f]/u.test(value)) throw Error('Application preference needs a valid application')
    if (!value.startsWith('/')) {
      // A stored override can only be empty or an absolute path. Resolve names only when declared by the admitted manifest.
      if (value !== definition.defaultValue || !isUserRaycastApplication({ kind: 'name', value })) throw Error('Application preference needs a valid application')
      const lookup = options.applications
      catalog ??= lookup ? snapshotUserRaycastApplications(await read(() => lookup(options.isCurrent, options.signal))) : []
      if (!catalog) throw Error('Application preference returned an invalid application catalog')
      const matches = catalog.filter(app => app.bundleId === value || app.name === value || app.localizedName === value)
      if (matches.length === 1) entries.set(definition.name, matches[0]!)
      else {
        if (definition.required) throw Error('Complete this command’s required extension preferences before opening it')
        entries.delete(definition.name)
      }
      continue
    }
    if (!isUserRaycastApplication({ kind: 'path', value })) throw Error('Application preference needs a valid application')
    let application = resolved.get(value)
    if (!application) {
      const result = await read(() => options.application(value, options.isCurrent, options.signal))
      application = snapshotUserRaycastApplicationInfo(result)
      if (!application || application.path !== value) throw Error('Application preference returned invalid metadata')
      application = Object.freeze(application); resolved.set(value, application)
    }
    entries.set(definition.name, application)
  }
  current()
  const result = JSON.stringify(Object.fromEntries(entries))
  if (new TextEncoder().encode(result).length > 16384) throw Error('Resolved extension preferences exceed their bound')
  return result
}
