// SDK 2.0.3 names; independently encoded values from the official Keyboard documentation.
// User-selected commands use these records; historical bundled gestures stay separate.
type Modifier = 'cmd' | 'ctrl' | 'opt' | 'alt' | 'shift'
type Shortcut = Readonly<{ modifiers: readonly Modifier[]; key: string }>
type PlatformShortcut = Readonly<{ macOS: Shortcut; Windows: Shortcut }>

const shortcut = (macModifiers: Modifier[], macKey: string, windowsModifiers: Modifier[], windowsKey: string): PlatformShortcut => Object.freeze({
  macOS: Object.freeze({ modifiers: Object.freeze(macModifiers), key: macKey }),
  Windows: Object.freeze({ modifiers: Object.freeze(windowsModifiers), key: windowsKey }),
})

export const userRaycastCommonShortcuts = Object.freeze({
  Copy: shortcut(['cmd', 'shift'], 'c', ['ctrl', 'shift'], 'c'),
  CopyDeeplink: shortcut(['cmd', 'shift'], 'c', ['ctrl', 'shift'], 'c'),
  CopyName: shortcut(['cmd', 'opt'], 'c', ['ctrl', 'alt'], 'c'),
  CopyPath: shortcut(['cmd', 'ctrl'], 'c', ['alt', 'shift'], 'c'),
  Save: shortcut(['cmd'], 's', ['ctrl'], 's'),
  Duplicate: shortcut(['cmd'], 'd', ['ctrl', 'shift'], 's'),
  Edit: shortcut(['cmd'], 'e', ['ctrl'], 'e'),
  MoveDown: shortcut(['cmd', 'opt'], 'arrowDown', ['ctrl', 'alt'], 'arrowDown'),
  MoveUp: shortcut(['cmd', 'opt'], 'arrowUp', ['ctrl', 'alt'], 'arrowUp'),
  New: shortcut(['cmd'], 'n', ['ctrl'], 'n'),
  Open: shortcut(['cmd'], 'o', ['ctrl'], 'o'),
  OpenWith: shortcut(['cmd', 'shift'], 'o', ['ctrl', 'shift'], 'o'),
  Pin: shortcut(['cmd'], '.', ['ctrl'], '.'),
  Refresh: shortcut(['cmd'], 'r', ['ctrl'], 'r'),
  Remove: shortcut(['ctrl'], 'x', ['ctrl'], 'd'),
  RemoveAll: shortcut(['ctrl', 'shift'], 'x', ['ctrl', 'alt'], 'd'),
  ToggleQuickLook: shortcut(['cmd'], 'y', ['ctrl'], 'y'),
})
