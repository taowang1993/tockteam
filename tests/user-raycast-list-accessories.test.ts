import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  isUserRaycastListAccessoryProjection,
  projectUserRaycastListAccessories,
  USER_RAYCAST_LIST_ACCESSORY_LIMIT,
} from '../src/user-raycast-list-accessories.ts'

const svg = `data:image/svg+xml;base64,${Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><circle cx=".5" cy=".5" r=".5"/></svg>').toString('base64')}`

test('public accessories normalize text, dates, tags, tooltips and empty input into frozen primitive projections', () => {
  assert.deepEqual(projectUserRaycastListAccessories(null), [])
  assert.deepEqual(projectUserRaycastListAccessories(undefined), [])
  const values = projectUserRaycastListAccessories([
    { text: 'Ready', tooltip: 'Status' },
    { date: new Date('2025-01-02T03:04:05.006Z') },
    { tag: 'Pinned' },
    { tag: new Date('2025-06-07T08:09:10.011Z'), tooltip: 'Tagged at' },
  ])
  assert.equal(Object.isFrozen(values), true)
  assert.deepEqual(values, [
    { kind: 'text', value: 'Ready', tooltip: 'Status' },
    { kind: 'date', value: '2025-01-02T03:04:05.006Z' },
    { kind: 'tag', value: 'Pinned' },
    { kind: 'tag-date', value: '2025-06-07T08:09:10.011Z', tooltip: 'Tagged at' },
  ])
  assert.ok(values.every(Object.isFrozen))
})

test('label color wrappers project a complete dynamic color triple and snapshot the caller data', () => {
  const color = { light: 'raycast-red', dark: 'raycast-blue', adjustContrast: false }
  const label = { value: 'Attention', color }
  const result = projectUserRaycastListAccessories([{ text: label }])
  color.light = 'changed'
  label.value = 'changed'
  assert.deepEqual(result, [{
    kind: 'text', value: 'Attention', colorLight: 'raycast-red', colorDark: 'raycast-blue', colorAdjustContrast: false,
  }])
  assert.equal(Object.isFrozen(result[0]), true)
  assert.throws(() => projectUserRaycastListAccessories([{ text: { value: 'Bad Color', color: 'not a color;' } }]), /invalid/iu)
})

test('date and tag Date values are snapshotted with Date intrinsics, without invoking caller hooks', () => {
  const date = new Date('2024-02-03T04:05:06.007Z')
  Object.defineProperties(date, {
    toJSON: { value: () => { throw new Error('toJSON must not run') } },
    toISOString: { value: () => { throw new Error('toISOString must not run') } },
  })
  assert.deepEqual(projectUserRaycastListAccessories([{ date }, { tag: date }]), [
    { kind: 'date', value: '2024-02-03T04:05:06.007Z' },
    { kind: 'tag-date', value: '2024-02-03T04:05:06.007Z' },
  ])
  assert.deepEqual(projectUserRaycastListAccessories([{ tag: { value: date, color: 'raycast-purple' } }]), [
    { kind: 'tag-date', value: '2024-02-03T04:05:06.007Z', colorLight: 'raycast-purple', colorDark: 'raycast-purple', colorAdjustContrast: true },
  ])
  assert.throws(() => projectUserRaycastListAccessories([{ date: new Date(Number.NaN) }]), /invalid/iu)
})

test('icon-only and nullable-label accessories retain only a valid approved icon projection', () => {
  const projected = projectUserRaycastListAccessories([
    { icon: { source: { light: 'badge.png', dark: 'badge-dark.png' }, mask: 'circle' }, tooltip: 'Badge' },
    { text: null, icon: 'checkmark.svg' },
    { tag: { value: null }, icon: { source: 'label.png', tintColor: { light: 'raycast-green', dark: 'raycast-orange' } } },
    { text: null },
  ])
  assert.deepEqual(projected, [
    { kind: 'icon', iconLight: 'badge.png', iconDark: 'badge-dark.png', iconMask: 'circle', tooltip: 'Badge' },
    { kind: 'icon', iconLight: 'checkmark.svg', iconDark: 'checkmark.svg' },
    { kind: 'icon', iconLight: 'label.png', iconDark: 'label.png', iconTintLight: 'raycast-green', iconTintDark: 'raycast-orange', iconTintAdjustContrast: true },
  ])
})

test('projection enforces dense bounded arrays, exact records, safe descriptors, and UTF-8 limits', () => {
  assert.equal(USER_RAYCAST_LIST_ACCESSORY_LIMIT, 64)
  assert.throws(() => projectUserRaycastListAccessories(64), /invalid/iu)
  assert.equal(projectUserRaycastListAccessories(Array.from({ length: 64 }, () => ({ text: 'x' }))).length, 64)
  assert.throws(() => projectUserRaycastListAccessories(Array.from({ length: 65 }, () => ({ text: 'x' }))), /invalid|limit/iu)
  const sparse = Array(1); assert.throws(() => projectUserRaycastListAccessories(sparse), /invalid/iu)
  const extraArray = Object.assign([{ text: 'x' }], { extra: true }); assert.throws(() => projectUserRaycastListAccessories(extraArray), /invalid/iu)
  assert.throws(() => projectUserRaycastListAccessories([{ text: 'x'.repeat(16385) }]), /invalid|limit/iu)
  assert.throws(() => projectUserRaycastListAccessories([{ text: '😀'.repeat(4097) }]), /invalid|limit/iu)
  assert.throws(() => projectUserRaycastListAccessories([{ text: 'x', tooltip: 't'.repeat(513) }]), /invalid|limit/iu)
  assert.throws(() => projectUserRaycastListAccessories([{ text: 'x', extra: true }]), /invalid/iu)
  assert.throws(() => projectUserRaycastListAccessories([{ text: 'x', tag: 'y' }]), /invalid/iu)
  assert.throws(() => projectUserRaycastListAccessories([{ text: { value: 'x', extra: true } }]), /invalid/iu)
  let reads = 0
  const accessor = Object.defineProperty({}, 'text', { enumerable: true, get() { reads++; return 'x' } })
  assert.throws(() => projectUserRaycastListAccessories([accessor]), /invalid/iu)
  assert.equal(reads, 0)
  assert.throws(() => projectUserRaycastListAccessories([Object.assign(Object.create({ inherited: true }), { text: 'x' })]), /invalid/iu)
})

test('projection rejects unsafe labels, colors, icons and wrappers without coercing their values', () => {
  for (const value of [
    { text: 1 }, { date: '2025-01-01' }, { date: new Date(Number.NaN) }, { tag: {} },
    { text: { value: 1 } }, { text: { value: 'ok', color: { light: 'red', dark: 'blue', adjustContrast: 'yes' } } },
    { icon: { source: 'safe.png', unknown: true } }, { icon: { source: 'safe.png', mask: 'ellipse' } },
    { icon: 'safe.png', tooltip: 'x'.repeat(513) },
  ]) assert.throws(() => projectUserRaycastListAccessories([value]), /invalid/iu)
  assert.deepEqual(projectUserRaycastListAccessories([{ text: { value: null } }, { text: null, icon: null }]), [])
})

test('resolved accessory validator accepts complete closed records and rejects forged or partial fields', () => {
  const good = { kind: 'text', value: 'Good', tooltip: 'info', colorLight: 'raycast-green', colorDark: 'raycast-red', colorAdjustContrast: true }
  assert.equal(isUserRaycastListAccessoryProjection(good), true)
  assert.equal(isUserRaycastListAccessoryProjection({ kind: 'date', value: '2025-01-02T03:04:05.006Z' }), true)
  assert.equal(isUserRaycastListAccessoryProjection({ kind: 'tag-date', value: '2025-01-02T03:04:05.006Z' }), true)
  assert.equal(isUserRaycastListAccessoryProjection({ kind: 'icon', iconLight: svg, iconDark: svg }), true)
  assert.equal(isUserRaycastListAccessoryProjection({ kind: 'icon', iconLight: svg, iconDark: svg, iconRenderingLight: 'template' }), true)
  for (const invalid of [
    { ...good, extra: true }, { ...good, colorDark: undefined }, { kind: 'date', value: '2025-01-02' },
    { kind: 'tag-date', value: 'not a date' }, { kind: 'icon', iconLight: svg },
    { kind: 'icon', iconLight: svg, iconDark: svg, colorLight: 'red' },
    { kind: 'icon', iconLight: 'file.png', iconDark: 'file.png' },
    { kind: 'text', value: 'x', iconRenderingLight: 'template' },
    { kind: 'text', value: 'x', colorLight: 'red', colorDark: 'blue' },
  ]) assert.equal(isUserRaycastListAccessoryProjection(invalid), false, JSON.stringify(invalid))
})
