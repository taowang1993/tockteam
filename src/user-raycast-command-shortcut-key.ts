import { normalizeLauncherCommandAccelerator } from './launcher-command-shortcuts.ts'

export type UserRaycastCommandShortcutKeyEvent = Readonly<Pick<KeyboardEvent,
  'key' | 'code' | 'metaKey' | 'ctrlKey' | 'altKey' | 'shiftKey' | 'repeat' | 'isComposing'>>

const PHYSICAL_KEYS: Readonly<Record<string, string>> = Object.freeze({
  Space: 'Space',
  Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backquote: '`',
  NumpadDecimal: 'NumDec', NumpadAdd: 'NumAdd', NumpadSubtract: 'NumSub', NumpadMultiply: 'NumMult', NumpadDivide: 'NumDiv',
  NumpadEnter: 'Return',
})

function physicalKey(code: string): string | undefined {
  if (/^Key[A-Z]$/u.test(code)) return code.slice(3)
  if (/^Digit[0-9]$/u.test(code)) return code.slice(5)
  if (/^Numpad[0-9]$/u.test(code)) return `Num${code.slice(6)}`
  if (/^F(?:[1-9]|1[0-9]|2[0-4])$/u.test(code)) return code
  return Object.hasOwn(PHYSICAL_KEYS, code) ? PHYSICAL_KEYS[code] : undefined
}

/** Convert one inert key event into an accelerator; callers own event listeners and UI behavior. */
export function userRaycastCommandShortcutKey(event: UserRaycastCommandShortcutKeyEvent): string | undefined {
  try {
    const { key, code, metaKey, ctrlKey, altKey, shiftKey, repeat, isComposing } = event
    if (repeat || isComposing || typeof key !== 'string' || typeof code !== 'string'
      || key === 'Unidentified' || typeof metaKey !== 'boolean' || typeof ctrlKey !== 'boolean' || typeof altKey !== 'boolean' || typeof shiftKey !== 'boolean') return
    const physical = physicalKey(code)
    const optionPunctuation = altKey && key.length === 1 && /[^a-zA-Z0-9]/u.test(key)
    const fallbackCharacter = key === 'Dead' || key === 'Unidentified' || !/^[\x20-\x7e]+$/u.test(key)
    const numpadKey = code.startsWith('Numpad')
    if (numpadKey && !physical) return
    let base = (optionPunctuation || fallbackCharacter || numpadKey) ? physical ?? key : key
    if (base === ' ') base = 'Space'
    if (base === '+') base = 'Plus'
    const modifiers = [metaKey ? 'Command' : '', ctrlKey ? 'Control' : '', altKey ? 'Alt' : '', shiftKey ? 'Shift' : ''].filter(Boolean)
    const accelerator = [...modifiers, base].join('+')
    return normalizeLauncherCommandAccelerator(accelerator)
  } catch { return }
}
