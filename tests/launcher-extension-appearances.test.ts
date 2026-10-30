import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  LAUNCHER_EXTENSION_APPEARANCES_SETTING,
  LAUNCHER_EXTENSION_TINTS,
  MAX_LAUNCHER_EXTENSION_APPEARANCES,
  snapshotLauncherExtensionAppearance,
  snapshotLauncherExtensionAppearances,
} from '../src/launcher-extension-appearances.ts'

const colors = [
  ['slate', 'Slate', '#475569'], ['gray', 'Gray', '#4b5563'], ['zinc', 'Zinc', '#52525b'], ['brown', 'Brown', '#92400e'],
  ['red', 'Red', '#dc2626'], ['orange', 'Orange', '#c2410c'], ['amber', 'Amber', '#b45309'], ['yellow', 'Yellow', '#a16207'],
  ['lime', 'Lime', '#4d7c0f'], ['green', 'Green', '#15803d'], ['mint', 'Mint', '#047857'], ['teal', 'Teal', '#0f766e'],
  ['cyan', 'Cyan', '#0e7490'], ['blue', 'Blue', '#2563eb'], ['indigo', 'Indigo', '#4f46e5'], ['violet', 'Violet', '#7c3aed'],
  ['purple', 'Purple', '#9333ea'], ['pink', 'Pink', '#be185d'],
]
const id = 'a'.repeat(64)

test('appearance catalog exposes the pinned palette and snapshots a strict inert choice', () => {
  assert.equal(LAUNCHER_EXTENSION_APPEARANCES_SETTING, 'searchEngine.extensionAppearances')
  assert.equal(MAX_LAUNCHER_EXTENSION_APPEARANCES, 128)
  assert.deepEqual(LAUNCHER_EXTENSION_TINTS, colors.map(([id, label, color]) => ({ id, label, color })))
  assert.ok(Object.isFrozen(LAUNCHER_EXTENSION_TINTS) && LAUNCHER_EXTENSION_TINTS.every(Object.isFrozen))
  const input = { symbol: 'folder.fill', tint: 'blue' }
  const result = snapshotLauncherExtensionAppearance(input)
  assert.deepEqual(result, input)
  assert.ok(Object.isFrozen(result))
  input.symbol = 'trash'
  assert.equal(result?.symbol, 'folder.fill')
})

test('saved appearance list is detached, frozen, dense, bounded, and unique by installation', () => {
  const rows = [{ installationId: 'legacy', symbol: 'star.fill', tint: 'amber' }, { installationId: id, symbol: 'folder', tint: 'slate' }]
  const result = snapshotLauncherExtensionAppearances(rows)
  assert.deepEqual(result, rows)
  assert.ok(Object.isFrozen(result) && result?.every(Object.isFrozen))
  rows[0]!.symbol = 'heart'
  assert.equal(result?.[0]?.symbol, 'star.fill')
  assert.deepEqual(snapshotLauncherExtensionAppearances([]), [])
  assert.equal(snapshotLauncherExtensionAppearances(Array.from({ length: 128 }, (_, i) => ({ installationId: i.toString(16).padStart(64, '0'), symbol: 'star', tint: 'red' })))?.length, 128)
  assert.equal(snapshotLauncherExtensionAppearances(Array.from({ length: 129 }, (_, i) => ({ installationId: i.toString(16).padStart(64, '0'), symbol: 'star', tint: 'red' }))), undefined)
  assert.equal(snapshotLauncherExtensionAppearances([rows[1]!, rows[1]!]), undefined)
})

test('appearance snapshots reject invalid selectors, symbols, tints, descriptors, arrays and hostile traps', () => {
  for (const value of [null, [], { symbol: 'Folder', tint: 'blue' }, { symbol: '.folder', tint: 'blue' }, { symbol: 'x'.repeat(129), tint: 'blue' }, { symbol: 'folder', tint: '#2563eb' }, { symbol: 'folder', tint: 'unknown' }, { symbol: 'folder', tint: 'blue', extra: 1 }]) {
    assert.equal(snapshotLauncherExtensionAppearance(value), undefined)
  }
  for (const value of [
    [{ installationId: 'A'.repeat(64), symbol: 'star', tint: 'red' }],
    [{ installationId: '../legacy', symbol: 'star', tint: 'red' }],
    [{ installationId: id, symbol: 'star', tint: 'red', extra: true }],
    [{ installationId: id, symbol: 'star', tint: 'unknown' }],
  ]) assert.equal(snapshotLauncherExtensionAppearances(value), undefined)
  const sparse = new Array(1)
  assert.equal(snapshotLauncherExtensionAppearances(sparse), undefined)
  let reads = 0
  const getter = Object.defineProperty({ symbol: 'star', tint: 'blue' }, 'symbol', { enumerable: true, get() { reads++; return 'star' } })
  assert.equal(snapshotLauncherExtensionAppearance(getter), undefined)
  assert.equal(reads, 0)
  assert.deepEqual(snapshotLauncherExtensionAppearance(Object.assign(Object.create(null), { symbol: 'star', tint: 'blue' })), { symbol: 'star', tint: 'blue' })
  const nonenumerable = { symbol: 'star', tint: 'blue' }
  Object.defineProperty(nonenumerable, 'extra', { value: true, enumerable: false })
  assert.equal(snapshotLauncherExtensionAppearance(nonenumerable), undefined)
  const recordWithSymbol = { symbol: 'star', tint: 'blue', [Symbol('x')]: 1 }
  assert.equal(snapshotLauncherExtensionAppearance(recordWithSymbol), undefined)
  const extraArrayKey = [{ installationId: id, symbol: 'star', tint: 'blue' }]
  Object.defineProperty(extraArrayKey, 'extra', { value: true, enumerable: false })
  assert.equal(snapshotLauncherExtensionAppearances(extraArrayKey), undefined)
  assert.equal(snapshotLauncherExtensionAppearances(new Proxy([], { ownKeys() { throw Error('private') } })), undefined)
  assert.equal(snapshotLauncherExtensionAppearance(new Proxy({}, { getPrototypeOf() { throw Error('private') } })), undefined)
})
