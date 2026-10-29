import test from 'node:test'
import assert from 'node:assert/strict'
import {
  userRaycastInvalidPreferences,
  userRaycastPreferenceDefinitions,
  userRaycastPreferencePatch,
  userRaycastPreferenceValues,
} from '../src/user-raycast-preferences.ts'

const manifest = (preferences: unknown[] = [], commandPreferences: unknown[] = []) => ({
  preferences,
  commands: [{ name: 'run', preferences: commandPreferences }],
})

test('preference schema exposes supported kinds, labels, options, and safe fallbacks', () => {
  const definitions = userRaycastPreferenceDefinitions(manifest([
    { name: 'text', type: 'textfield', title: '', label: '', description: '', placeholder: '' },
    { name: 'password', type: 'password' },
    { name: 'check', type: 'checkbox' },
    { name: 'select', type: 'dropdown', data: [{ value: 'one' }, { title: 'Two', value: 'two' }] },
    { name: 'app', type: 'appPicker' },
    { name: 'file', type: 'file' },
    { name: 'directory', type: 'directory' },
    { name: 'unknown', type: 'unsupported' },
    { name: 'missing' },
  ]), 'run')

  assert.deepEqual(definitions.map(({ name, kind }) => [name, kind]), [
    ['text', 'textfield'], ['password', 'password'], ['check', 'checkbox'], ['select', 'dropdown'],
    ['app', 'appPicker'], ['file', 'file'], ['directory', 'directory'],
    ['unknown', 'textfield'], ['missing', 'textfield'],
  ])
  assert.deepEqual(definitions[0], {
    name: 'text', kind: 'textfield', required: false, title: '', label: '', description: '', placeholder: '', options: [],
  })
  assert.deepEqual(definitions[3]?.options, [{ title: 'one', value: 'one' }, { title: 'Two', value: 'two' }])
})

test('command preferences replace extension preferences with the same literal name', () => {
  const definitions = userRaycastPreferenceDefinitions(manifest(
    [{ name: 'shared', type: 'textfield', title: 'Extension' }, { name: 'extension-only' }],
    [{ name: 'shared', type: 'checkbox', title: 'Command', required: true }, { name: 'command-only' }],
  ), 'run')

  assert.deepEqual(definitions.map(({ name }) => name), ['shared', 'extension-only', 'command-only'])
  assert.deepEqual(definitions[0], { name: 'shared', kind: 'checkbox', required: true, title: 'Command', options: [] })
})

test('defaults resolve only macOS values and preserve scalar false, zero, and empty values', () => {
  const definitions = userRaycastPreferenceDefinitions(manifest([
    { name: 'platform', default: { linux: 'linux', macOS: { windows: 'windows', macOS: 'mac' } } },
    { name: 'other-platform', default: { linux: 'linux' } },
    { name: 'false', default: false },
    { name: 'zero', default: 0 },
    { name: 'empty', default: '' },
  ]), 'run')
  assert.deepEqual(definitions.map(({ defaultValue }) => defaultValue), ['mac', undefined, false, 0, ''])
  assert.deepEqual(userRaycastPreferenceValues(definitions), {
    platform: 'mac', 'other-platform': '', false: false, zero: 0, empty: '',
  })
})

test('resolved values preserve explicit falsy edits and leave an unselected app unset', () => {
  const definitions = userRaycastPreferenceDefinitions(manifest([
    { name: 'check', type: 'checkbox', default: true },
    { name: 'count', default: 8 },
    { name: 'text', default: 'initial' },
    { name: 'app', type: 'appPicker' },
  ]), 'run')
  const resolved = userRaycastPreferenceValues(definitions, { check: false, count: 0, text: '' })
  assert.deepEqual(resolved, { check: false, count: 0, text: '' })
  assert.equal(Object.hasOwn(resolved, 'app'), false)
  assert.equal(Object.isFrozen(resolved), true)
})

test('saved values that no longer fit a changed definition are reported and fall back', () => {
  const before = userRaycastPreferenceDefinitions(manifest([
    { name: 'mode', type: 'dropdown', data: [{ value: 'old' }], default: 'old' },
    { name: 'flag', type: 'checkbox', default: true },
  ]), 'run')
  const saved = { mode: 'old', flag: false }
  assert.deepEqual(userRaycastInvalidPreferences(before, saved), [])
  assert.deepEqual(userRaycastPreferenceValues(before, saved), { mode: 'old', flag: false })

  const after = userRaycastPreferenceDefinitions(manifest([
    { name: 'mode', type: 'dropdown', data: [{ value: 'new' }], default: 'new' },
    { name: 'flag', type: 'textfield', default: 'ready' },
  ]), 'run')
  assert.deepEqual(userRaycastInvalidPreferences(after, saved), ['mode', 'flag'])
  assert.deepEqual(userRaycastPreferenceValues(after, saved), { mode: 'new', flag: 'ready' })
})

test('patch null removes a saved edit and resolves back to the definition default', () => {
  const definitions = userRaycastPreferenceDefinitions(manifest([{ name: 'text', default: 'default' }]), 'run')
  const patch = userRaycastPreferencePatch(definitions, { text: null })
  assert.deepEqual(patch, { text: null })
  assert.equal(Object.isFrozen(patch), true)
  // Applying null means removing the override; the pure resolver receives the remaining saved values.
  assert.deepEqual(userRaycastPreferenceValues(definitions, {}), { text: 'default' })
})

test('special preference names remain ordinary own fields in schemas, values, and patches', () => {
  const definitions = userRaycastPreferenceDefinitions(manifest([
    { name: '__proto__', default: 'safe' },
    { name: 'constructor', default: 'plain' },
  ]), 'run')
  const values = userRaycastPreferenceValues(definitions)
  const patch = userRaycastPreferencePatch(definitions, Object.fromEntries([['__proto__', 'edited'], ['constructor', 'updated']]))
  assert.equal(Object.getPrototypeOf(values), Object.prototype)
  assert.equal(Object.hasOwn(values, '__proto__'), true)
  assert.equal(values['__proto__'], 'safe')
  assert.equal(values.constructor, 'plain')
  assert.equal(Object.hasOwn(patch, '__proto__'), true)
  assert.equal(patch['__proto__'], 'edited')
  assert.equal(patch.constructor, 'updated')
})

test('schema and patch limits reject oversized or unsafe inputs without running getters', () => {
  const makePreferences = (count: number) => Array.from({ length: count }, (_, index) => ({ name: `p${index}` }))
  const atSchemaLimit = userRaycastPreferenceDefinitions(manifest(makePreferences(128)), 'run')
  assert.equal(atSchemaLimit.length, 128)
  assert.throws(() => userRaycastPreferenceDefinitions(manifest(makePreferences(129)), 'run'), /invalid|bound/i)
  assert.throws(() => userRaycastPreferenceDefinitions(manifest([{ name: 'n'.repeat(129) }]), 'run'), /invalid|bound/i)
  assert.throws(() => userRaycastPreferenceDefinitions(manifest([{ name: 'long', title: 'é'.repeat(2049) }]), 'run'), /invalid|bound/i)
  assert.throws(() => userRaycastPreferenceDefinitions(manifest([{ name: 'malformed', title: '\ud800' }]), 'run'), /invalid|bound/i)
  assert.equal(userRaycastPreferenceDefinitions(manifest([{ name: 'n'.repeat(128), title: 'é'.repeat(2048) }]), 'run')[0]?.name.length, 128)
  assert.throws(() => userRaycastPreferenceDefinitions(manifest(makePreferences(17).map((item) => ({ ...item, description: 'x'.repeat(4096) }))), 'run'), /invalid|bound/i)

  const one = userRaycastPreferenceDefinitions(manifest([{ name: 'value' }]), 'run')
  assert.throws(() => userRaycastPreferencePatch(one, { [Symbol('hidden') as unknown as string]: 'x' }), /invalid|bound/i)
  let getterCalls = 0
  const getterPatch = Object.defineProperty({}, 'value', { enumerable: true, get() { getterCalls++; return 'unsafe' } })
  assert.throws(() => userRaycastPreferencePatch(one, getterPatch), /invalid|bound/i)
  assert.equal(getterCalls, 0)
  assert.throws(() => userRaycastPreferencePatch(one, Object.assign(Object.create({ inherited: 'x' }), { value: 'safe' })), /invalid|bound/i)
  assert.throws(() => userRaycastPreferencePatch(one, Object.fromEntries(Array.from({ length: 129 }, (_, index) => [`p${index}`, 'x']))), /invalid|bound/i)
  const atPatchLimit = userRaycastPreferencePatch(atSchemaLimit, Object.fromEntries(atSchemaLimit.map(({ name }) => [name, 'x'])))
  assert.equal(Object.keys(atPatchLimit).length, 128)

  const many = userRaycastPreferenceDefinitions(manifest(Array.from({ length: 4 }, (_, index) => ({ name: `p${index}` }))), 'run')
  const huge = 'x'.repeat(4096)
  assert.throws(() => userRaycastPreferencePatch(many, Object.fromEntries(many.map(({ name }) => [name, huge]))), /invalid|bound/i)
  assert.throws(() => userRaycastPreferenceValues(many, Object.fromEntries(many.map(({ name }) => [name, huge]))), /invalid|bound/i)
})

test('large language dropdowns admit 250 options while retaining per-dropdown and aggregate bounds', () => {
  const options = Array.from({ length: 250 }, (_, index) => ({ title: `Language ${index}`, value: `language-${index}` }))
  const definitions = userRaycastPreferenceDefinitions(manifest([
    { name: 'language', type: 'dropdown', data: options },
  ]), 'run')

  assert.equal(definitions[0]?.options.length, 250)
  assert.deepEqual(userRaycastPreferenceValues(definitions, { language: 'language-249' }), { language: 'language-249' })
  assert.deepEqual(userRaycastInvalidPreferences(definitions, { language: 'language-249' }), [])
  assert.throws(() => userRaycastPreferenceDefinitions(manifest([
    { name: 'language', type: 'dropdown', data: Array.from({ length: 257 }, (_, index) => ({ title: `Language ${index}`, value: `language-${index}` })) },
  ]), 'run'), /invalid|bound/i)
  assert.throws(() => userRaycastPreferenceDefinitions(manifest(
    Array.from({ length: 17 }, (_, index) => ({ name: `metadata-${index}`, description: 'x'.repeat(4096) })),
  ), 'run'), /invalid|bound/i)
})

test('schema metadata and nested options are frozen before callers receive them', () => {
  const definitions = userRaycastPreferenceDefinitions(manifest([
    { name: 'pick', type: 'dropdown', data: [{ title: 'Choice', value: 'choice' }] },
  ]), 'run')
  assert.equal(Object.isFrozen(definitions), true)
  assert.equal(Object.isFrozen(definitions[0]), true)
  assert.equal(Object.isFrozen(definitions[0]?.options), true)
  assert.equal(Object.isFrozen(definitions[0]?.options[0]), true)
  assert.equal(Object.isFrozen(userRaycastInvalidPreferences(definitions, {})), true)
})
