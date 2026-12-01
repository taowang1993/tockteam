import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastGridImageProjection, projectUserRaycastGridImage, USER_RAYCAST_GRID_IMAGE_FIELDS } from '../src/user-raycast-grid-content.ts'
import { hasUserRaycastItemIcon, projectUserRaycastItemIcon, userRaycastItemIconContent, USER_RAYCAST_ITEM_ICON_FIELDS } from '../src/user-raycast-item-icon.ts'
import { userRaycastImageResourceTarget } from '../src/user-raycast-image-resource-target.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { projectUserRaycastGridAccessory } from '../src/user-raycast-grid-accessory.ts'
import { projectUserRaycastListAccessories } from '../src/user-raycast-list-accessories.ts'
import { userRaycastSystemIconPath, USER_RAYCAST_SYSTEM_ICON_ROOT } from '../src/user-raycast-system-icon-contract.ts'

test('public Mac system artwork uses a private asynchronous image target', () => {
  const path = '/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/ExecutableBinaryIcon.icns'
  assert.deepEqual(userRaycastImageResourceTarget(path, '/not-read'), {
    target: { kind: 'system-icon', source: path, size: {} },
  })
})

test('system artwork URL spelling cannot normalize traversal or broaden its fixed root', () => {
  const path = `${USER_RAYCAST_SYSTEM_ICON_ROOT}Fixture Icon.icns`
  assert.equal(userRaycastSystemIconPath(path), path)
  assert.equal(userRaycastSystemIconPath(`file://${path.replace(' ', '%20')}`), path)
  for (const value of [`file://${USER_RAYCAST_SYSTEM_ICON_ROOT}../Resources/Fixture.icns`,
    `file://${USER_RAYCAST_SYSTEM_ICON_ROOT}%2e%2e/Resources/Fixture.icns`,
    `file://${USER_RAYCAST_SYSTEM_ICON_ROOT}Nested%2fIcon.icns`, `file://${path}?x`, `file://${path}#x`,
    `file://localhost${path}`, `${USER_RAYCAST_SYSTEM_ICON_ROOT}Nested\\Icon.icns`,
    `${USER_RAYCAST_SYSTEM_ICON_ROOT}../Resources/Fixture.icns`, `${USER_RAYCAST_SYSTEM_ICON_ROOT}%ZZ.icns`,
    `/private${path}`, `${path}\n`, null, {}]) assert.equal(userRaycastSystemIconPath(value), undefined)
})

test('public Finder artwork preserves its distinct source with tint, mask and a literal tooltip', () => {
  assert.deepEqual(projectUserRaycastGridImage({ value: { fileIcon: '/fixture/Example.app', mask: 'circle', tintColor: 'blue' }, tooltip: 'Open <App>' }), {
    contentFileIconLight: '/fixture/Example.app', contentFileIconDark: '/fixture/Example.app', contentMask: 'circle',
    contentTintLight: 'blue', contentTintDark: 'blue', contentTintAdjustContrast: true, contentTooltip: 'Open <App>',
  })
  const icon = projectUserRaycastItemIcon({ fileIcon: '/fixture/Document.md' })
  assert.deepEqual(icon, { iconFileIconLight: '/fixture/Document.md', iconFileIconDark: '/fixture/Document.md' })
  assert.equal(hasUserRaycastItemIcon(icon), true)
})

test('file icons stand in for a missing appearance and compose with ordinary primary and fallback sources', () => {
  assert.deepEqual(projectUserRaycastGridImage({ source: { dark: { fileIcon: '/fixture/Dark.app' } } }), {
    contentFileIconLight: '/fixture/Dark.app', contentFileIconDark: '/fixture/Dark.app', contentDarkExplicit: true,
  })
  assert.deepEqual(projectUserRaycastGridImage({ source: { light: { fileIcon: '/fixture/Light.app' }, dark: 'Star' }, fallback: { light: 'pixel.png', dark: { fileIcon: '/fixture/Fallback.app' } } }), {
    contentFileIconLight: '/fixture/Light.app', contentDark: 'Star', contentDarkExplicit: true, contentFallbackLight: 'pixel.png', contentFallbackFileIconDark: '/fixture/Fallback.app', contentFallbackDarkExplicit: true,
  })
})

test('Grid and List accessories retain their file-icon source before private child resolution', () => {
  const icon = { fileIcon: '/fixture/App.app' }, props = { iconFileIconLight: icon.fileIcon, iconFileIconDark: icon.fileIcon }
  assert.deepEqual(projectUserRaycastGridAccessory({ icon, tooltip: 'App' }), { kind: 'icon', ...props, tooltip: 'App' })
  assert.deepEqual(projectUserRaycastListAccessories([{ icon, text: 'App' }]), [{ kind: 'text', value: 'App', ...props }])
})

test('private file-icon inputs never enter the Host/browser image allowlist or a ready image packet', () => {
  const raw = projectUserRaycastGridImage({ fileIcon: '/private/Example.app' })
  assert.equal(isUserRaycastGridImageProjection(raw), false)
  assert.equal(isUserRaycastGridImageProjection({ contentLight: fileIconPNG, contentDark: fileIconPNG, ...raw }), false)
  assert.equal(USER_RAYCAST_GRID_IMAGE_FIELDS.includes('contentFileIconLight'), false)
  const icon = projectUserRaycastItemIcon({ fileIcon: '/private/Example.app' })
  assert.equal(USER_RAYCAST_ITEM_ICON_FIELDS.includes('iconFileIconLight'), false)
  assert.equal(isUserRaycastGridImageProjection(userRaycastItemIconContent({ iconLight: fileIconPNG, iconDark: fileIconPNG, ...icon })), false)
})

test('file-icon normalization and private resource targets reject malformed paths and caller descriptors', () => {
  let reads = 0
  const getter = Object.defineProperty({}, 'fileIcon', { enumerable: true, get: () => { reads++; return '/fixture/Example.app' } })
  const hidden = Object.defineProperty({}, 'fileIcon', { value: '/fixture/Example.app' })
  for (const source of [getter, hidden, { fileIcon: '/fixture/App.app', source: 'other.png' },
    Object.assign(Object.create({ inherited: true }), { fileIcon: '/fixture/App.app' }), { fileIcon: '/fixture/App.app', [Symbol('extra')]: true }]) {
    assert.throws(() => projectUserRaycastGridImage(source), /Invalid|unsupported/)
    assert.throws(() => userRaycastImageResourceTarget(source as { fileIcon: string }, '/not-read'), /Invalid/)
  }
  for (const path of ['relative.app', '/tmp//Icon', '/tmp/../Icon', '/tmp/Icon/', '/tmp/\ud800', '/tmp/a\0b', '/' + '字'.repeat(1366)]) {
    assert.throws(() => projectUserRaycastItemIcon({ fileIcon: path }), /Invalid|unsupported/)
    assert.throws(() => userRaycastImageResourceTarget({ fileIcon: path }, '/not-read'), /Invalid/)
  }
  assert.equal(reads, 0)
  assert.deepEqual(userRaycastImageResourceTarget({ fileIcon: '/' }, '/not-read'), { target: { kind: 'file-icon', source: '/', size: {} } })
})
