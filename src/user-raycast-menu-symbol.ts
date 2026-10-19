import { UserRaycastIcon } from './user-raycast-image-constants.ts'

// Saved names and their public SDK literals retain the same native symbols.
const symbols: Readonly<Record<string, string>> = Object.freeze({ Circle: 'circle', Star: 'star', Checkmark: 'checkmark', XMark: 'xmark', Plus: 'plus', Minus: 'minus', Ellipsis: 'ellipsis',
  ArrowUp: 'arrow.up', ArrowDown: 'arrow.down', ArrowLeft: 'arrow.left', ArrowRight: 'arrow.right', CopyClipboard: 'doc.on.clipboard', Clipboard: 'clipboard',
  Eye: 'eye', EyeDropper: 'eyedropper', Gear: 'gearshape', Clock: 'clock', Bolt: 'bolt', Warning: 'exclamationmark.triangle', Document: 'doc', Folder: 'folder',
  Link: 'link', Trash: 'trash', Heart: 'heart', Sun: 'sun.max', Moon: 'moon', House: 'house', MagnifyingGlass: 'magnifyingglass', ArrowClockwise: 'arrow.clockwise' })
const sdkSymbols: Readonly<Record<string, string>> = Object.freeze({
  ...Object.fromEntries(Object.entries(symbols).flatMap(([key, image]) => {
    const value = Object.getOwnPropertyDescriptor(UserRaycastIcon, key)?.value as string | undefined
    return value ? [[value, image]] : []
  })),
  [UserRaycastIcon.CopyClipboard]: 'doc.on.clipboard', [UserRaycastIcon.Xmark]: 'xmark',
})
export function userRaycastMenuSymbol(value: unknown): string | undefined {
  if (typeof value !== 'string' || value === '') return
  return Object.hasOwn(symbols, value) ? symbols[value] : Object.hasOwn(sdkSymbols, value) ? sdkSymbols[value] : undefined
}
