import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastGridAccessoryProjection, projectUserRaycastGridAccessory } from '../src/user-raycast-grid-accessory.ts'

const pixel = `data:image/png;base64,${Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64').toString('base64')}`

test('Grid accessories snapshot only an optional tooltip and approved icon projection', () => {
  assert.equal(projectUserRaycastGridAccessory(null), undefined)
  assert.equal(projectUserRaycastGridAccessory(undefined), undefined)
  assert.equal(projectUserRaycastGridAccessory({}), undefined)
  assert.equal(projectUserRaycastGridAccessory({ tooltip: 'Only a tooltip' }), undefined)
  assert.equal(projectUserRaycastGridAccessory({ icon: null }), undefined)
  assert.equal(projectUserRaycastGridAccessory({ icon: undefined, tooltip: 'Nullable icon' }), undefined)
  assert.deepEqual(projectUserRaycastGridAccessory({ icon: 'Star', tooltip: null }), { kind: 'icon', iconLight: 'Star', iconDark: 'Star' })

  const source = { source: { light: 'light.png', dark: 'dark.png' }, mask: 'circle' }
  const accessory = { icon: source, tooltip: '<b>Literal tooltip</b>' }
  const result = projectUserRaycastGridAccessory(accessory)
  source.source.light = 'changed.png'
  accessory.tooltip = 'changed'
  assert.deepEqual(result, {
    kind: 'icon', iconLight: 'light.png', iconDark: 'dark.png', iconMask: 'circle', tooltip: '<b>Literal tooltip</b>',
  })
  assert.equal(Object.isFrozen(result), true)
  assert.ok(Object.values(result!).every(value => typeof value === 'string' || typeof value === 'boolean'))
})

test('Grid accessory wrapper accepts only plain own enumerable data fields', () => {
  let reads = 0
  const accessor = Object.defineProperty({}, 'icon', { enumerable: true, get() { reads++; return 'Star' } })
  const symbol = Symbol('hidden')
  const invalid: unknown[] = [
    accessor,
    Object.defineProperty({ icon: 'Star' }, 'tooltip', { enumerable: true, get() { reads++; return 'Hidden getter' } }),
    Object.defineProperty({ icon: 'Star' }, 'tooltip', { value: 'Not enumerable' }),
    Object.assign({ icon: 'Star' }, { [symbol]: true }),
    Object.assign(Object.create({ inherited: true }), { icon: 'Star' }),
    new (class GridAccessory { icon = 'Star' })(),
    { icon: 'Star', text: 'not supported' },
    { icon: 'Star', date: new Date('2026-10-18T12:00:00.000Z') },
    { icon: 'Star', tag: 'not supported' },
    { icon: 'Star', value: 'not supported' },
    { icon: 'Star', color: 'raycast-red' },
    { icon: 'Star', onAction() {} },
    { icon: 'Star', callback() {} },
  ]
  for (const value of invalid) assert.throws(() => projectUserRaycastGridAccessory(value), /invalid/iu)
  assert.equal(reads, 0, 'Outer accessory accessors are rejected without invoking their getter')

  const nullPrototype = Object.assign(Object.create(null), { icon: 'Star', tooltip: 'Accepted null prototype' })
  assert.equal(projectUserRaycastGridAccessory(nullPrototype)?.tooltip, 'Accepted null prototype')
})

test('Grid accessory tooltip is bounded well-formed text without NUL', () => {
  const maxAscii = 'x'.repeat(512)
  assert.equal(projectUserRaycastGridAccessory({ icon: 'Star', tooltip: maxAscii })?.tooltip, maxAscii)
  const maxMultibyte = '😀'.repeat(128)
  assert.equal(projectUserRaycastGridAccessory({ icon: 'Star', tooltip: maxMultibyte })?.tooltip, maxMultibyte)
  for (const tooltip of ['x'.repeat(513), '😀'.repeat(129), 'before\0after', '\ud800']) {
    assert.throws(() => projectUserRaycastGridAccessory({ icon: 'Star', tooltip }), /invalid/iu)
  }
  assert.throws(() => projectUserRaycastGridAccessory({ icon: 'Star', tooltip: 7 }), /invalid/iu)
})

test('resolved Grid accessory validator accepts closed icon packets and rejects other accessory kinds', () => {
  assert.equal(isUserRaycastGridAccessoryProjection({ kind: 'icon', iconLight: pixel, iconDark: pixel }), true)
  assert.equal(isUserRaycastGridAccessoryProjection({ kind: 'icon', iconLight: pixel, iconDark: pixel, tooltip: 'info' }), true)
  assert.equal(isUserRaycastGridAccessoryProjection({ kind: 'icon', iconLight: pixel, iconDark: pixel, iconMask: 'circle', iconTintLight: 'raycast-red', iconTintDark: 'raycast-blue', iconTintAdjustContrast: true }), true)
  assert.equal(isUserRaycastGridAccessoryProjection({ kind: 'icon', iconLight: pixel, iconDark: pixel, iconRenderingLight: 'template' }), true)
  for (const invalid of [
    { kind: 'text', value: 'x' }, { kind: 'date', value: '2026-10-18T12:00:00.000Z' },
    { kind: 'icon', value: 'x', iconLight: pixel, iconDark: pixel },
    { kind: 'icon', iconLight: pixel, iconDark: pixel, colorLight: 'red' },
    { kind: 'icon', iconLight: pixel, iconDark: pixel, date: '2026-10-18' },
    { kind: 'icon', iconLight: pixel, iconDark: pixel, unknown: true },
    { kind: 'icon', iconLight: pixel },
    { kind: 'icon', iconLight: pixel, iconDark: pixel, iconRenderingLight: 'untrusted' },
    { kind: 'icon', iconLight: 'https://example.invalid/x.png', iconDark: 'https://example.invalid/x.png' },
  ]) assert.equal(isUserRaycastGridAccessoryProjection(invalid), false, JSON.stringify(invalid))
})
