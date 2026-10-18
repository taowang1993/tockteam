import { isUserRaycastApplication, snapshotUserRaycastApplicationInfo, type UserRaycastApplicationInfo } from './user-raycast-contract.ts'
import type { UserRaycastPreferenceDefinition, UserRaycastPreferenceValue } from './user-raycast-preferences.ts'

/** Resolve stored paths privately; the renderer and saved file retain scalar values only. */
export async function resolveUserRaycastPreferenceApplications(
  definitions: readonly UserRaycastPreferenceDefinition[], values: Readonly<Record<string, UserRaycastPreferenceValue>>,
  options: Readonly<{ application: (path: string, isCurrent: () => boolean, signal: AbortSignal) => Promise<unknown>; isCurrent: () => boolean; signal: AbortSignal }>,
): Promise<string> {
  const current = (): void => { if (options.signal.aborted || !options.isCurrent()) throw Error('Application preferences are no longer current') }
  const entries = new Map<string, UserRaycastPreferenceValue | UserRaycastApplicationInfo>(Object.entries(values))
  const resolved = new Map<string, UserRaycastApplicationInfo>()
  for (const definition of definitions) {
    if (definition.kind !== 'appPicker' || !Object.hasOwn(values, definition.name)) continue
    current()
    const path = values[definition.name]
    if (typeof path !== 'string' || !isUserRaycastApplication({ kind: 'path', value: path }) || /[\u0000-\u001f\u007f]/u.test(path)) throw Error('Application preference needs a valid application')
    let application = resolved.get(path)
    if (!application) {
      let result: unknown
      try { result = await options.application(path, options.isCurrent, options.signal) }
      catch { current(); throw Error('Application preference could not be read') }
      current()
      application = snapshotUserRaycastApplicationInfo(result)
      if (!application || application.path !== path) throw Error('Application preference returned invalid metadata')
      application = Object.freeze(application); resolved.set(path, application)
    }
    entries.set(definition.name, application)
  }
  current()
  const result = JSON.stringify(Object.fromEntries(entries))
  if (new TextEncoder().encode(result).length > 16384) throw Error('Resolved extension preferences exceed their bound')
  return result
}
