import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastFileNames, isUserRaycastFilePath, snapshotUserRaycastFilePaths, snapshotUserRaycastFilePickerOptions } from '../src/user-raycast-files.ts'

test('file values are bounded immutable own-data snapshots without reading filesystem contents', () => {
  const paths = ['/private/fixture-only/Étude 李.md', '/private/fixture-only/back\\slash.txt']
  const snapshot = snapshotUserRaycastFilePaths(paths)!
  assert.deepEqual(snapshot, paths); assert.equal(Object.isFrozen(snapshot), true); paths[0] = '/private/changed.md'; assert.notEqual(snapshot[0], paths[0])
  assert.deepEqual(snapshotUserRaycastFilePaths([]), [])
  let reads = 0
  const accessor = Object.defineProperty([], 0, { enumerable: true, get() { reads++; return '/Never' } })
  for (const value of [null, {}, ['/a', '/a'], [1], ['relative'], ['/a\0b'], ['/\ud800'], Array(1), accessor, Object.assign(['/a'], { extra: true }), Object.assign(['/a'], { toJSON() { throw Error('Must not serialize custom data') } }), Array.from({ length: 65 }, (_, index) => `/file-${index}`), ['/' + '字'.repeat(1366)], Array.from({ length: 5 }, (_, index) => '/' + index + 'a'.repeat(4090))]) assert.equal(snapshotUserRaycastFilePaths(value), undefined)
  assert.equal(reads, 0); assert.equal(isUserRaycastFilePath('/'), true)
})

test('FilePicker flags retain SDK defaults and every explicit boolean combination without coercion', () => {
  assert.deepEqual(snapshotUserRaycastFilePickerOptions({}), { canChooseFiles: true, canChooseDirectories: false, showHiddenFiles: false, allowMultipleSelection: true })
  for (let flags = 0; flags < 16; flags++) {
    const options = { canChooseFiles: !!(flags & 1), canChooseDirectories: !!(flags & 2), showHiddenFiles: !!(flags & 4), allowMultipleSelection: !!(flags & 8) }
    assert.deepEqual(snapshotUserRaycastFilePickerOptions(options), options); assert.equal(Object.isFrozen(snapshotUserRaycastFilePickerOptions(options)), true)
  }
  let reads = 0
  for (const value of [null, [], { path: '/Never' }, { canChooseFiles: 'true' }, Object.create({ canChooseFiles: true }), Object.defineProperty({}, 'canChooseFiles', { enumerable: true, get() { reads++; return true } }), { [Symbol()]: true }]) assert.equal(snapshotUserRaycastFilePickerOptions(value), undefined)
  assert.equal(reads, 0)
})

test('display labels are bounded inert macOS names rather than automatically projected file paths', () => {
  for (const names of [[], ['Étude 李.md', 'back\\slash.txt', '<img src=x>', 'Root Folder']]) assert.equal(isUserRaycastFileNames(JSON.stringify(names)), true)
  for (const value of [[], '{}', 'null', '[1]', '["/private/file"]', '[""]', JSON.stringify(['a\0b']), JSON.stringify(['\ud800']), JSON.stringify(Array.from({ length: 65 }, () => 'x')), JSON.stringify(['x'.repeat(16384)])]) assert.equal(isUserRaycastFileNames(value), false)
})
