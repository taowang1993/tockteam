export type UserRaycastShortcut = { key: string; modifiers: number; aria: string; label: string }
export const userRaycastShortcut = (raw: unknown, windows: boolean): UserRaycastShortcut | undefined => {
  if (typeof raw !== 'string' || raw.length > 2048) return
  let value: unknown
  try { value = JSON.parse(raw) } catch { return }
  const record = (entry: unknown): entry is Record<string, unknown> => entry !== null && typeof entry === 'object' && !Array.isArray(entry)
  if (!record(value)) return
  if (Object.hasOwn(value, 'macOS') || Object.hasOwn(value, 'Windows') || Object.hasOwn(value, 'windows')) {
    if (Object.keys(value).some(key => !['macOS', 'Windows', 'windows'].includes(key))) return
    value = windows ? value.Windows ?? value.windows : value.macOS
  }
  if (!record(value) || Object.keys(value).some(key => key !== 'key' && key !== 'modifiers') || typeof value.key !== 'string'
    || !Array.isArray(value.modifiers) || value.modifiers.length < 1 || value.modifiers.length > 4) return
  let modifiers = 0
  for (const modifier of value.modifiers) {
    const flag = modifier === 'cmd' || modifier === 'windows' ? 1 : modifier === 'ctrl' ? 2 : modifier === 'opt' || modifier === 'alt' ? 4 : modifier === 'shift' ? 8 : 0
    if (!flag || modifiers & flag) return
    modifiers |= flag
  }
  const keys: Record<string, string> = { return: 'enter', enter: 'enter', delete: 'backspace', backspace: 'backspace', deleteforward: 'delete', tab: 'tab', arrowup: 'arrowup', arrowdown: 'arrowdown', arrowleft: 'arrowleft', arrowright: 'arrowright', pageup: 'pageup', pagedown: 'pagedown', home: 'home', end: 'end', space: ' ', escape: 'escape' }
  const rawKey = value.key.toLowerCase(), key = Object.hasOwn(keys, rawKey) ? keys[rawKey] : (rawKey.length === 1 && "abcdefghijklmnopqrstuvwxyz0123456789.,;=+-[]{}«»()/\\'`§^@$".includes(rawKey) ? rawKey : undefined)
  if (key === undefined) return
  const names: Record<string, string> = { enter: 'Enter', backspace: 'Backspace', delete: 'Delete', tab: 'Tab', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight', pageup: 'PageUp', pagedown: 'PageDown', home: 'Home', end: 'End', ' ': 'Space', escape: 'Escape', '+': 'Plus' }
  const name = names[key] ?? key.toUpperCase(), aria = [...(modifiers & 1 ? ['Meta'] : []), ...(modifiers & 2 ? ['Control'] : []), ...(modifiers & 4 ? ['Alt'] : []), ...(modifiers & 8 ? ['Shift'] : []), name].join('+')
  return { key, modifiers, aria, label: windows ? aria.replace('Meta', 'Win').replace('Control', 'Ctrl') : `${modifiers & 1 ? '⌘' : ''}${modifiers & 2 ? '⌃' : ''}${modifiers & 4 ? '⌥' : ''}${modifiers & 8 ? '⇧' : ''}${name}` }
}
