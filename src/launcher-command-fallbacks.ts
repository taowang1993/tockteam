export type LauncherCommandFallback = Readonly<{ installationId: string; command: string }>
export const LAUNCHER_COMMAND_FALLBACK_SETTING = 'searchEngine.commandFallbacks'
export const LAUNCHER_MAX_COMMAND_FALLBACKS = 32

/** User choices are stable selectors, never execution approval, query text or launch inputs. */
export function snapshotLauncherCommandFallbacks(value: unknown): readonly LauncherCommandFallback[] | undefined {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > LAUNCHER_MAX_COMMAND_FALLBACKS
      || Reflect.ownKeys(value).length !== value.length + 1) return
    const result: LauncherCommandFallback[] = [], seen = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
      const item: unknown = descriptor.value
      if (!item || typeof item !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(item))) return
      const keys = Reflect.ownKeys(item)
      if (keys.length !== 2 || !keys.includes('installationId') || !keys.includes('command')) return
      const installation = Object.getOwnPropertyDescriptor(item, 'installationId'), command = Object.getOwnPropertyDescriptor(item, 'command')
      if (!installation?.enumerable || !command?.enumerable || !Object.hasOwn(installation, 'value') || !Object.hasOwn(command, 'value')) return
      if (typeof installation.value !== 'string' || !(installation.value === 'legacy' || /^[a-f0-9]{64}$/.test(installation.value))
        || typeof command.value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(command.value)) return
      const identity = `${installation.value}:${command.value}`
      if (seen.has(identity)) return
      seen.add(identity)
      result.push(Object.freeze({ installationId: installation.value, command: command.value }))
    }
    return Object.freeze(result)
  } catch { return }
}
