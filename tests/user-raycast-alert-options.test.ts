import assert from 'node:assert/strict'
import { test } from 'node:test'
import { AlertActionStyle, snapshotUserRaycastAlertOptions } from '../src/user-raycast-alert-contract.ts'

const invalid = (value: unknown): void => { assert.throws(() => snapshotUserRaycastAlertOptions(value), /Invalid alert/u) }

test('alert option snapshots apply TockTeam defaults and keep callbacks out of the display request', () => {
  let called = 0
  const primary = () => { called++ }, dismiss = () => { called++ }
  const result = snapshotUserRaycastAlertOptions({ title: 'Delete Item?', primaryAction: { title: 'Delete', style: AlertActionStyle.Destructive, onAction: primary }, dismissAction: { title: 'Keep', onAction: dismiss } })

  assert.deepEqual(result.request, {
    title: 'Delete Item?', message: '',
    primaryAction: { title: 'Delete', style: 'destructive' },
    dismissAction: { title: 'Keep', style: 'cancel' },
    rememberUserChoice: false,
  })
  assert.equal(result.primary, primary)
  assert.equal(result.dismiss, dismiss)
  assert.equal(Object.hasOwn(result.request, 'onAction'), false)
  assert.equal(JSON.stringify(result.request).includes('onAction'), false)
  assert.equal(called, 0, 'snapshotting retains callbacks without invoking them')

  const defaults = snapshotUserRaycastAlertOptions(Object.assign(Object.create(null), { title: 'Continue?', message: undefined, icon: undefined, primaryAction: undefined, dismissAction: undefined, rememberUserChoice: undefined }))
  assert.deepEqual(defaults.request, {
    title: 'Continue?', message: '', primaryAction: { title: 'OK', style: 'default' },
    dismissAction: { title: 'Cancel', style: 'cancel' }, rememberUserChoice: false,
  })
})

test('alert options and nested records require exact own enumerable data properties', () => {
  invalid(null)
  invalid([])
  invalid(Object.create({ title: 'Inherited title' }))
  invalid({ title: 'Allowed', extra: true })

  const symbol = Symbol('extra')
  invalid({ title: 'Allowed', [symbol]: 'hidden request data' })

  const nonenumerable = { title: 'Allowed' }
  Object.defineProperty(nonenumerable, 'message', { value: 'Hidden', enumerable: false })
  invalid(nonenumerable)

  let invoked = false
  const accessor = Object.create(null) as Record<string, unknown>
  Object.defineProperty(accessor, 'title', { enumerable: true, get() { invoked = true; return 'Must not run' } })
  invalid(accessor)
  assert.equal(invoked, false)

  const nestedAccessor = Object.create(null) as Record<string, unknown>
  Object.defineProperty(nestedAccessor, 'title', { enumerable: true, get() { invoked = true; return 'Must not run' } })
  invalid({ title: 'Parent', primaryAction: nestedAccessor })
  assert.equal(invoked, false)

  invalid({ title: 'Parent', icon: { source: 'icon.png', extra: 1 } })
  invalid({ title: 'Parent', primaryAction: { title: 'OK', [symbol]: 1 } })
  invalid({ title: 'Parent', dismissAction: { title: 'Cancel', hidden: undefined } })
})

test('alert text uses bounded well-formed UTF-16 strings and does not coerce values', () => {
  const accepted = snapshotUserRaycastAlertOptions({ title: '😀'.repeat(256), message: 'm'.repeat(4096), primaryAction: { title: 'a'.repeat(128) } })
  assert.equal(accepted.request.title.length, 512)
  assert.equal(accepted.request.message.length, 4096)
  assert.equal(accepted.request.primaryAction.title.length, 128)

  for (const title of ['x'.repeat(513), '😀'.repeat(257), 'bad\0title', '\ud800', new String('boxed')]) invalid({ title })
  for (const message of [null, 'm'.repeat(4097), 'bad\0message', '\udfff', 42]) invalid({ title: 'Title', message })
  for (const title of [null, 'a'.repeat(129), 'bad\0action', '\ud800', {}]) invalid({ title: 'Title', primaryAction: { title } })
  for (const rememberUserChoice of [null, 0, 'true']) invalid({ title: 'Title', rememberUserChoice })
  for (const key of ['icon', 'primaryAction', 'dismissAction', 'message']) invalid({ title: 'Title', [key]: null })
})

test('alert action styles are exact enum values and callbacks must be functions', () => {
  assert.deepEqual(AlertActionStyle, { Default: 'default', Cancel: 'cancel', Destructive: 'destructive' })
  for (const style of [null, 'Default', 'danger', 1]) invalid({ title: 'Title', primaryAction: { title: 'Proceed', style } })
  for (const onAction of [null, true, 'callback', {}]) invalid({ title: 'Title', dismissAction: { title: 'No', onAction } })

  for (const style of Object.values(AlertActionStyle)) {
    const result = snapshotUserRaycastAlertOptions({ title: 'Title', primaryAction: { title: 'Proceed', style } })
    assert.equal(result.request.primaryAction.style, style)
  }
})

test('ImageLike variants, nullable members, tint adjustment, and nested records are snapshotted immutably', () => {
  const options = {
    title: 'Image',
    icon: {
      source: { light: 'light.png', dark: 'dark.png' },
      fallback: { light: 'fallback-light.png', dark: 'fallback-dark.png' },
      mask: 'circle',
      tintColor: { light: '#123456', dark: '#abcdef', adjustContrast: true },
    },
  }
  const result = snapshotUserRaycastAlertOptions(options)
  assert.deepEqual(result.request.icon, {
    source: { light: 'light.png', dark: 'dark.png' },
    fallback: { light: 'fallback-light.png', dark: 'fallback-dark.png' },
    mask: 'circle',
    tintColor: { light: '#123456', dark: '#abcdef', adjustContrast: true },
  })
  assert.ok(Object.isFrozen(result.request))
  assert.ok(Object.isFrozen(result.request.icon))
  assert.ok(Object.isFrozen(result.request.icon && typeof result.request.icon === 'object' && 'source' in result.request.icon ? result.request.icon.source : null))
  assert.ok(Object.isFrozen(result.request.icon && typeof result.request.icon === 'object' && 'fallback' in result.request.icon ? result.request.icon.fallback : null))
  assert.ok(Object.isFrozen(result.request.icon && typeof result.request.icon === 'object' && 'tintColor' in result.request.icon ? result.request.icon.tintColor : null))

  options.icon.source.light = 'changed.png'
  options.icon.fallback.dark = 'changed-fallback.png'
  options.icon.tintColor.adjustContrast = false
  assert.deepEqual(result.request.icon, {
    source: { light: 'light.png', dark: 'dark.png' },
    fallback: { light: 'fallback-light.png', dark: 'fallback-dark.png' },
    mask: 'circle',
    tintColor: { light: '#123456', dark: '#abcdef', adjustContrast: true },
  })

  assert.deepEqual(snapshotUserRaycastAlertOptions({ title: 'String', icon: 'https://example.test/icon.png' }).request.icon, 'https://example.test/icon.png')
  assert.deepEqual(snapshotUserRaycastAlertOptions({ title: 'File', icon: { fileIcon: '/tmp/file.txt' } }).request.icon, { fileIcon: '/tmp/file.txt' })
  assert.deepEqual(snapshotUserRaycastAlertOptions({ title: 'Simple source', icon: { source: 'emoji' } }).request.icon, { source: 'emoji' })
  assert.deepEqual(snapshotUserRaycastAlertOptions({ title: 'No tint', icon: { source: 'icon.png', fallback: null, mask: null, tintColor: null } }).request.icon,
    { source: 'icon.png', fallback: null, mask: null, tintColor: null })
  assert.deepEqual(snapshotUserRaycastAlertOptions({ title: 'Nullable contrast', icon: { source: 'icon.png', tintColor: { light: 'red', dark: 'blue', adjustContrast: null } } }).request.icon,
    { source: 'icon.png', tintColor: { light: 'red', dark: 'blue', adjustContrast: null } })
  assert.deepEqual(snapshotUserRaycastAlertOptions({ title: 'Second mask', icon: { source: 'icon.png', mask: 'roundedRectangle' } }).request.icon,
    { source: 'icon.png', mask: 'roundedRectangle' })

  invalid({ title: 'Bad image', icon: { fileIcon: '/tmp/a', source: 'also.png' } })
  invalid({ title: 'Bad image', icon: { source: { light: 'only-light.png' } } })
  invalid({ title: 'Bad image', icon: { source: 'icon.png', mask: 'square' } })
  invalid({ title: 'Bad image', icon: { source: 'icon.png', tintColor: { light: 'red', dark: 'blue', adjustContrast: 'yes' } } })
  invalid({ title: 'Bad image', icon: { fileIcon: '' } })
})

test('alert request enforces the 512 KiB aggregate encoded size after ImageLike expansion', () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg"><text>${'漢'.repeat(20_000)}</text></svg>`
  const large = `data:image/svg+xml,${encodeURIComponent(svg)}`
  const underLimit = snapshotUserRaycastAlertOptions({ title: 'Large', icon: { source: { light: large, dark: large } } })
  assert.ok(Buffer.byteLength(JSON.stringify(underLimit.request)) < 512 * 1024)
  assert.throws(() => snapshotUserRaycastAlertOptions({ title: 'Large', icon: {
    source: { light: large, dark: large }, fallback: { light: large, dark: large },
  } }), /Invalid alert size/u)
})
