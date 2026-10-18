import assert from 'node:assert/strict'
import { test } from 'node:test'
import { snapshotLauncherCommandFallbacks } from '../src/launcher-command-fallbacks.ts'
import { isLauncherRendererSettingValue } from '../src/launcher-settings-contract.ts'

const choice = { installationId: 'legacy', command: 'translate' }

test('the existing settings boundary admits only finite fallback choices', () => {
  assert.equal(isLauncherRendererSettingValue('searchEngine.commandFallbacks', [choice]), true)
  assert.equal(isLauncherRendererSettingValue('searchEngine.commandFallbacks', [{ ...choice, fallbackText: 'Never Save Me' }]), false)
  assert.equal(isLauncherRendererSettingValue('searchEngine.commandFallbacks', 'translate'), false)
})

test('fallback choices snapshot only bounded ordered installation and command identities', () => {
  const values = [choice, { installationId: 'a'.repeat(64), command: 'Show-Items_2' }]
  const result = snapshotLauncherCommandFallbacks(values)
  assert.deepEqual(result, values)
  assert.notEqual(result, values); assert.notEqual(result![0], values[0])
  assert.equal(Object.isFrozen(result), true); assert.equal(Object.isFrozen(result![0]), true)
  values[0]!.command = 'later'; assert.equal(result![0]!.command, 'translate')
  assert.deepEqual(snapshotLauncherCommandFallbacks([]), [])
  assert.equal(snapshotLauncherCommandFallbacks(Array.from({ length: 32 }, (_, i) => ({ ...choice, command: 'run' + i })))?.length, 32)
  assert.deepEqual(snapshotLauncherCommandFallbacks([Object.assign(Object.create(null), choice)]), [choice])
})

test('fallback choices reject duplicate, oversized, foreign and non-data settings without getter reads', () => {
  let reads = 0
  const getter = { installationId: 'legacy', get command() { reads++; return 'translate' } }
  const hidden = Object.defineProperty({ ...choice }, 'secret', { value: 'Hidden' })
  const symbol = { ...choice, [Symbol('foreign')]: true }
  const sparse = new Array(1)
  const arrayProperty = Object.assign([choice], { extra: true })
  for (const value of [undefined, null, {}, 'translate', [getter], [hidden], [symbol], sparse, arrayProperty,
    [Object.create(choice)], [{ ...choice, query: 'Never Save Search Text' }], [{ ...choice, digest: 'a'.repeat(64) }],
    [{ ...choice, installationId: '/private/user' }], [{ ...choice, installationId: 'A'.repeat(64) }],
    [{ ...choice, command: '../run' }], [{ ...choice, command: 'x'.repeat(65) }], [choice, { ...choice }],
    Array.from({ length: 33 }, (_, i) => ({ ...choice, command: 'run' + i })),
  ]) assert.equal(snapshotLauncherCommandFallbacks(value), undefined)
  assert.equal(reads, 0)
})
