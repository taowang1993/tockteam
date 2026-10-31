import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')

export function compare(actual, expected, label) {
  const previous = new Map(expected.map(entry => [entry.path, entry]))
  const current = new Map(actual.map(entry => [entry.path, entry]))
  assert.equal(current.size, actual.length, label + ': duplicate actual path')
  assert.equal(previous.size, expected.length, label + ': duplicate expected path')
  const differences = []
  for (const path of new Set([...previous.keys(), ...current.keys()])) {
    if (!current.has(path)) differences.push({ path, change: 'missing' })
    else if (!previous.has(path)) differences.push({ path, change: 'extra' })
    else if (!Object.keys(current.get(path)).every(key => Object.hasOwn(previous.get(path), key))
      || Object.keys(current.get(path)).length !== Object.keys(previous.get(path)).length
      || Object.entries(current.get(path)).some(([key, value]) => previous.get(path)[key] !== value)) differences.push({ path, change: 'changed' })
  }
  assert.equal(differences.length, 0, label + ': ' + JSON.stringify(differences.slice(0, 20)))
  return { label, entries: actual.length, files: actual.filter(entry => entry.sha256).length,
    bytes: actual.reduce((sum, entry) => sum + (entry.bytes ?? 0), 0), treeSha256: sha(JSON.stringify(actual)) }
}
export function matcher(patterns) {
  assert.ok(Array.isArray(patterns) && patterns.length > 0)
  const selectors = patterns.map(pattern => {
    assert.equal(typeof pattern, 'string')
    assert.ok(pattern.length > 0 && !pattern.startsWith('/') && !pattern.includes('\\') && !pattern.includes('\0'))
    const suffix = pattern.endsWith('/**/*') ? '/**/*' : pattern.endsWith('/**') ? '/**' : ''
    const value = suffix ? pattern.slice(0, -suffix.length) : pattern
    assert.equal(posix.normalize(value), value)
    assert.ok(!value.startsWith('../') && value !== '..' && !/[?*\[\]{}!]/u.test(value), 'Unsupported selector: ' + pattern)
    return { value, recursive: suffix !== '' }
  })
  return path => selectors.some(selector => selector.recursive ? path.startsWith(selector.value + '/') : path === selector.value)
}
export function project(entries, patterns, mandatory = []) {
  const selected = matcher([...patterns, ...mandatory])
  const files = entries.filter(entry => !entry.directory && selected(entry.path))
  for (const path of mandatory) assert.ok(files.some(entry => entry.path === path), 'Missing mandatory build path: ' + path)
  const paths = new Set(files.map(entry => entry.path))
  for (const entry of files) for (let parent = posix.dirname(entry.path); parent !== '.'; parent = posix.dirname(parent)) paths.add(parent)
  return entries.filter(entry => paths.has(entry.path))
}
export function selfTest() {
  const entries = [{ path: 'dist', directory: true, mode: 16877 },
    { path: 'dist/main.js', bytes: 1, sha256: 'a', mode: 33188 },
    { path: 'dist/main.js.map', bytes: 2, sha256: 'b', mode: 33188 },
    { path: 'dist/sub', directory: true, mode: 16877 },
    { path: 'dist/sub/a.js', bytes: 3, sha256: 'c', mode: 33188 }]
  const expected = project(entries, ['dist/sub/**'], ['dist/main.js'])
  assert.deepEqual(expected.map(entry => entry.path), ['dist', 'dist/main.js', 'dist/sub', 'dist/sub/a.js'])
  compare(expected, expected, 'valid projection')
  assert.throws(() => compare(entries, expected, 'unselected extra'))
  assert.throws(() => compare(expected.filter(entry => entry.path !== 'dist/main.js'), expected, 'missing main'))
  for (const patch of [{ sha256: 'wrong' }, { bytes: 2 }, { mode: 33261 }]) {
    assert.throws(() => compare(expected.map(entry => entry.path === 'dist/main.js' ? { ...entry, ...patch } : entry), expected, 'changed required file'))
  }
  assert.throws(() => project(entries, ['dist/*/x.js']))
  assert.throws(() => project(entries, ['../escape']))
  assert.throws(() => project(entries, ['dist/sub/**'], ['dist/absent.js']))
  assert.equal(matcher(['dsh-runtime/**/*'])('dsh-runtime/lib/bin.js'), true)
  assert.deepEqual(project(entries, ['dist/main.js.map'], ['dist/main.js']).map(entry => entry.path), ['dist', 'dist/main.js', 'dist/main.js.map'])
  return { checks: 11, filesystemMutated: false }
}
