export type LauncherCommandAlias = Readonly<{ installationId: string; command: string; alias: string }>
export const LAUNCHER_COMMAND_ALIAS_SETTING = 'searchEngine.commandAliases'
export const LAUNCHER_MAX_COMMAND_ALIASES = 512

function validAlias(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 64 && value.trim() === value
    && value.isWellFormed() && !/[\u0000-\u001f\u007f-\u009f]/u.test(value)
    && new TextEncoder().encode(value).byteLength <= 256
}

/** User aliases attach to stable command selectors and never carry launch authority. */
export function snapshotLauncherCommandAliases(value: unknown): readonly LauncherCommandAlias[] | undefined {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > LAUNCHER_MAX_COMMAND_ALIASES
      || Reflect.ownKeys(value).length !== value.length + 1) return
    const result: LauncherCommandAlias[] = [], seen = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
      const item: unknown = descriptor.value
      if (!item || typeof item !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(item))) return
      const keys = Reflect.ownKeys(item)
      if (keys.length !== 3 || !keys.includes('installationId') || !keys.includes('command') || !keys.includes('alias')) return
      const installation = Object.getOwnPropertyDescriptor(item, 'installationId')
      const command = Object.getOwnPropertyDescriptor(item, 'command')
      const alias = Object.getOwnPropertyDescriptor(item, 'alias')
      if (!installation?.enumerable || !command?.enumerable || !alias?.enumerable
        || !Object.hasOwn(installation, 'value') || !Object.hasOwn(command, 'value') || !Object.hasOwn(alias, 'value')) return
      if (typeof installation.value !== 'string' || !(installation.value === 'legacy' || /^[a-f0-9]{64}$/.test(installation.value))
        || typeof command.value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/.test(command.value)
        || !validAlias(alias.value)) return
      const identity = `${installation.value}:${command.value}`
      if (seen.has(identity)) return
      seen.add(identity)
      result.push(Object.freeze({ installationId: installation.value, command: command.value, alias: alias.value }))
    }
    return Object.freeze(result)
  } catch { return }
}
