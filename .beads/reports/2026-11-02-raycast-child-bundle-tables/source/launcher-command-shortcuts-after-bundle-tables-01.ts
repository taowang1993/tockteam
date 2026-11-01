export type LauncherCommandShortcut = Readonly<{
  installationId: string
  command: string
  accelerator: string
}>

export const LAUNCHER_COMMAND_SHORTCUT_SETTING = 'searchEngine.commandShortcuts'
export const LAUNCHER_MAX_COMMAND_SHORTCUTS = 512

const MODIFIERS = /* @__PURE__ */ new Map<string, 'Command' | 'Control' | 'Alt' | 'Shift'>([
  ['cmd', 'Command'], ['command', 'Command'], ['meta', 'Command'], ['super', 'Command'],
  ['cmdorctrl', 'Command'], ['commandorcontrol', 'Command'],
  ['ctrl', 'Control'], ['control', 'Control'],
  ['opt', 'Alt'], ['option', 'Alt'], ['alt', 'Alt'], ['shift', 'Shift'],
])
const MODIFIER_ORDER = ['Command', 'Control', 'Alt', 'Shift'] as const
const SHIFTED_KEYS: Readonly<Record<string, string>> = /* @__PURE__ */ Object.freeze({
  '!': '1', '@': '2', '#': '3', '$': '4', '%': '5', '^': '6', '&': '7', '*': '8', '(': '9', ')': '0',
  '_': '-', '+': '=', '{': '[', '}': ']', '|': '\\', ':': ';', '"': "'", '<': ',', '>': '.', '?': '/', '~': '`',
})
const BASE_KEYS = /* @__PURE__ */ new Set("-=[]\\;',./`=")
const SPECIAL_KEYS = /* @__PURE__ */ new Map<string, string>([
  ['space', 'Space'], ['tab', 'Tab'], ['backspace', 'Backspace'], ['delete', 'Delete'], ['insert', 'Insert'],
  ['return', 'Return'], ['enter', 'Return'], ['up', 'Up'], ['arrowup', 'Up'], ['down', 'Down'], ['arrowdown', 'Down'],
  ['left', 'Left'], ['arrowleft', 'Left'], ['right', 'Right'], ['arrowright', 'Right'], ['home', 'Home'], ['end', 'End'],
  ['pageup', 'PageUp'], ['pagedown', 'PageDown'], ['escape', 'Escape'], ['esc', 'Escape'],
  ['numdec', 'NumDec'], ['numadd', 'NumAdd'], ['numsub', 'NumSub'], ['nummult', 'NumMult'], ['numdiv', 'NumDiv'],
  .../* @__PURE__ */ Array.from({ length: 10 }, (_, index) => [`num${index}`, `Num${index}`] as const),
])

/** Normalize an Electron accelerator without granting keyboard hooks or platform authority. */
export function normalizeLauncherCommandAccelerator(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length === 0 || value.length > 64 || !/^[\x20-\x7e]+$/u.test(value)
    || value.trim() !== value || /[\x00-\x1f\x7f]/u.test(value)) return
  const parts = value.split('+').map(part => part.trim())
  if (parts.some(part => part.length === 0)) return
  const modifiers = new Set<'Command' | 'Control' | 'Alt' | 'Shift'>()
  let key: string | undefined
  let shifted = false
  for (const part of parts) {
    const modifier = MODIFIERS.get(part.toLowerCase())
    if (modifier !== undefined) {
      if (key !== undefined || modifiers.has(modifier)) return
      modifiers.add(modifier)
      continue
    }
    if (key !== undefined) return
    const lower = part.toLowerCase()
    if (lower === 'plus') {
      key = '='
      shifted = true
    } else if (Object.hasOwn(SHIFTED_KEYS, part)) {
      key = SHIFTED_KEYS[part]
      shifted = true
    } else if (/^[a-z]$/iu.test(part)) key = part.toUpperCase()
    else if (/^[0-9]$/u.test(part)) key = part
    else if (/^f(?:[1-9]|1[0-9]|2[0-4])$/iu.test(part)) key = part.toUpperCase()
    else if (BASE_KEYS.has(part)) key = part
    else key = SPECIAL_KEYS.get(lower)
    if (key === undefined) return
  }
  if (key === undefined) return
  if (shifted) modifiers.add('Shift')
  const functionKey = /^F(?:[1-9]|1[0-9]|2[0-4])$/u.test(key)
  if (!functionKey && !modifiers.has('Command') && !modifiers.has('Control') && !modifiers.has('Alt')) return
  const ordered = MODIFIER_ORDER.filter(modifier => modifiers.has(modifier))
  if (ordered.length === 1 && ordered[0] === 'Alt' && key === 'Space') return
  return [...ordered, key].join('+')
}

const plainRecord = (value: unknown): value is object => {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  try { const prototype = Object.getPrototypeOf(value); return prototype === Object.prototype || prototype === null } catch { return false }
}

function exactRow(value: unknown): LauncherCommandShortcut | undefined {
  try {
    if (!plainRecord(value)) return
    const keys = Reflect.ownKeys(value)
    if (keys.length !== 3 || keys.some(key => typeof key !== 'string')
      || !['installationId', 'command', 'accelerator'].every(key => keys.includes(key))) return
    const read = (key: string): unknown => {
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      return descriptor?.enumerable && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
    }
    const installationId = read('installationId'), command = read('command'), accelerator = read('accelerator')
    if (typeof installationId !== 'string' || !(installationId === 'legacy' || /^[a-f0-9]{64}$/u.test(installationId))
      || typeof command !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u.test(command)
      || typeof accelerator !== 'string' || normalizeLauncherCommandAccelerator(accelerator) !== accelerator) return
    return Object.freeze({ installationId, command, accelerator })
  } catch { return }
}

/** Copy, validate, de-duplicate, and freeze an inert persisted shortcut roster. */
export function snapshotLauncherCommandShortcuts(value: unknown): readonly LauncherCommandShortcut[] | undefined {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > LAUNCHER_MAX_COMMAND_SHORTCUTS
      || Reflect.ownKeys(value).length !== value.length + 1) return
    const rows: LauncherCommandShortcut[] = [], selectors = new Set<string>(), accelerators = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
      const row = exactRow(descriptor.value)
      if (!row) return
      const selector = JSON.stringify([row.installationId, row.command])
      if (selectors.has(selector) || accelerators.has(row.accelerator)) return
      selectors.add(selector); accelerators.add(row.accelerator); rows.push(row)
    }
    return Object.freeze(rows)
  } catch { return }
}
