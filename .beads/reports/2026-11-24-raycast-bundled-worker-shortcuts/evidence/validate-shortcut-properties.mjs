export const EXPECTED_COMMON_SHORTCUTS = Object.freeze([
  Object.freeze({ name: 'Copy', modifiers: Object.freeze(['cmd']), key: 'c' }),
  Object.freeze({ name: 'MoveUp', modifiers: Object.freeze(['cmd', 'shift']), key: 'arrowup' }),
  Object.freeze({ name: 'MoveDown', modifiers: Object.freeze(['cmd', 'shift']), key: 'arrowdown' }),
  Object.freeze({ name: 'New', modifiers: Object.freeze(['cmd']), key: 'n' }),
  Object.freeze({ name: 'Pin', modifiers: Object.freeze(['cmd', 'shift']), key: 'p' }),
  Object.freeze({ name: 'RemoveAll', modifiers: Object.freeze(['cmd', 'shift']), key: 'backspace' }),
])

function requireValue(condition, message) {
  if (!condition) throw new Error(message)
}

function requireWritableFlags(flags, label) {
  requireValue(flags?.present === true && flags.writable === true && flags.configurable === true,
    `${label} must be an own writable, configurable data property`)
}

export function validateCommonShortcutSnapshot(snapshot) {
  const expectedNames = EXPECTED_COMMON_SHORTCUTS.map(item => item.name)
  requireValue(snapshot?.common?.prototypeIsObject === true, 'Common must be an ordinary object')
  requireValue(snapshot.common.extensible === true && snapshot.common.frozen === false, 'Common must remain extensible and unfrozen')
  requireValue(JSON.stringify(snapshot.common.ownKeys) === JSON.stringify(expectedNames), 'Common must expose exactly the six expected shortcut names in order')
  for (const expected of EXPECTED_COMMON_SHORTCUTS) {
    const entry = snapshot.entries?.find(item => item.name === expected.name)
    requireValue(entry, `Missing ${expected.name}`)
    requireWritableFlags(entry.commonProperty, `Common.${expected.name}`)
    requireValue(entry.object?.prototypeIsObject === true && entry.object.extensible === true && entry.object.frozen === false,
      `Common.${expected.name} must be an extensible ordinary object`)
    requireValue(JSON.stringify(entry.object.ownKeys) === JSON.stringify(['modifiers', 'key']),
      `Common.${expected.name} must have exactly modifiers and key properties`)
    requireWritableFlags(entry.keyProperty, `Common.${expected.name}.key`)
    requireWritableFlags(entry.modifiersProperty, `Common.${expected.name}.modifiers`)
    requireValue(entry.value?.key === expected.key, `Common.${expected.name}.key changed`)
    requireValue(JSON.stringify(entry.value?.modifiers) === JSON.stringify(expected.modifiers),
      `Common.${expected.name}.modifiers changed`)
    const array = entry.modifiersArray
    requireValue(array?.isArray === true && array.extensible === true && array.frozen === false && array.lengthWritable === true,
      `Common.${expected.name}.modifiers must be a mutable array`)
    requireValue(array.items?.length === expected.modifiers.length, `Common.${expected.name}.modifiers length changed`)
    array.items.forEach((item, index) => {
      requireValue(item.value === expected.modifiers[index] && item.writable === true && item.configurable === true,
        `Common.${expected.name}.modifiers[${index}] must retain its writable value`)
    })
  }
  requireValue(snapshot.entries?.length === expectedNames.length, 'Common must contain exactly six entries')
  return { valid: true, shortcutCount: expectedNames.length, mutableCommon: true }
}
