import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { crc32 } from 'node:zlib'
import { isUserRaycastMenuTree, userRaycastMenuButton } from '../src/user-raycast-menu.ts'
import { USER_RAYCAST_ITEM_ICON_FIELDS, userRaycastItemIconContent } from '../src/user-raycast-item-icon.ts'
import { isUserRaycastGridImageProjection } from '../src/user-raycast-grid-content.ts'
import { createUserRaycastMenuState } from '../src/user-raycast-menu-state.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'

const node = (type: string, props: Record<string, unknown> = {}, children: unknown[] = []) => ({ type, props, children })
const menu = (children: unknown[] = [], props: Record<string, unknown> = {}) => node('root', {}, [node('raycast-menu-bar', props, children)])

test('menu trees admit validated structured artwork on an item without exposing private resource fields', () => {
  const icon = { iconLight: fileIconPNG, iconDark: fileIconPNG }
  assert.equal(isUserRaycastGridImageProjection(userRaycastItemIconContent(icon)), true)
  const root = menu([node('raycast-menu-item', { title: 'Image', actionEventId: 'action-0', ...icon })])
  assert.equal(isUserRaycastMenuTree(root), true)
  const nested = menu([node('raycast-menu-submenu', { title: 'Images', ...icon }, [node('raycast-menu-item', { title: 'Nested', actionEventId: 'action-1', ...icon })])], icon)
  assert.equal(isUserRaycastMenuTree(nested), true, 'Validated artwork is available on the root button and submenu')
  assert.ok(!JSON.stringify(root).includes('/Applications/'), 'Private FileIcon paths are not part of accepted menu fields')
})

const largePNG = (payloadBytes: number): string => {
  const original = Buffer.from(fileIconPNG.slice('data:image/png;base64,'.length), 'base64')
  const payload = Buffer.from(`Comment\0${'x'.repeat(payloadBytes)}`), chunk = Buffer.alloc(payload.length + 12)
  chunk.writeUInt32BE(payload.length, 0); chunk.write('tEXt', 4); payload.copy(chunk, 8)
  chunk.writeUInt32BE(crc32(chunk.subarray(4, chunk.length - 4)), chunk.length - 4)
  const png = Buffer.concat([original.subarray(0, 33), chunk, original.subarray(33)])
  return `data:image/png;base64,${png.toString('base64')}`
}

test('menu artwork has a separate aggregate byte cap while ordinary text keeps its existing budget', () => {
  const artwork = largePNG(30_000)
  const item = (index: number) => node('raycast-menu-item', { title: `Artwork ${index}`, actionEventId: `action-${index}`, iconLight: artwork, iconDark: artwork })
  assert.equal(isUserRaycastMenuTree(menu([item(0), item(1), item(2)])), true, 'Three bounded raster pairs fit below the artwork allowance')
  assert.equal(isUserRaycastMenuTree(menu([item(0), item(1), item(2), item(3)])), false, 'Artwork aggregate cannot exceed 256 KiB')
  assert.equal(isUserRaycastMenuTree(menu(Array.from({ length: 16 }, () => node('raycast-menu-item', { title: '', tooltip: 'x'.repeat(4096) })))), true)
  assert.equal(isUserRaycastMenuTree(menu(Array.from({ length: 17 }, () => node('raycast-menu-item', { title: '', tooltip: 'x'.repeat(4096) })))), false)
})

test('menu artwork fields are closed, mutually exclusive with legacy icons, and accessor-safe', () => {
  const valid = { title: 'Image', actionEventId: 'action-0', iconLight: fileIconPNG, iconDark: fileIconPNG }
  const invalidProps = [
    { ...valid, icon: 'Circle' },
    { title: 'Image', actionEventId: 'action-0', iconFileIconLight: '/Applications/Private.app' },
    { title: 'Image', actionEventId: 'action-0', iconLight: 'file:///private/image.png', iconDark: 'file:///private/image.png' },
    { title: 'Image', actionEventId: 'action-0', iconLight: fileIconPNG, iconDark: fileIconPNG, iconStateLight: 'loading' },
    { ...valid, iconRenderingLight: 'loading' },
    { title: 'Image', actionEventId: 'action-0', iconStateLight: 'pending', iconStateDark: 'unavailable' },
    { title: 'Image', actionEventId: 'action-0', iconLight: fileIconPNG, iconDark: fileIconPNG, iconTintLight: 'red' },
  ]
  for (const props of invalidProps) assert.equal(isUserRaycastMenuTree(menu([node('raycast-menu-item', props)])), false)
  assert.ok(USER_RAYCAST_ITEM_ICON_FIELDS.includes('iconStateLight'))
  let reads = 0
  const props = { title: 'Image', actionEventId: 'action-0', iconDark: fileIconPNG }
  Object.defineProperty(props, 'iconLight', { enumerable: true, get: () => { reads++; return fileIconPNG } })
  const root = menu([node('raycast-menu-item', props)])
  assert.equal(isUserRaycastMenuTree(root), false)
  assert.throws(() => userRaycastMenuButton(menu([], props)))
  assert.equal(reads, 0, 'Neither validator nor button projection evaluates getters')
})

test('menu button snapshots settle artwork states and return frozen closed projections', () => {
  const settled = userRaycastMenuButton(menu([], { title: 'Status', tooltip: 'Helpful', icon: '', iconLight: fileIconPNG, iconDark: fileIconPNG }))
  assert.ok(settled)
  assert.equal(settled.title, 'Status'); assert.equal(settled.tooltip, 'Helpful')
  assert.equal(settled.iconLight, fileIconPNG); assert.equal(settled.iconDark, fileIconPNG)
  assert.equal(Object.isFrozen(settled), true)
  assert.deepEqual(Object.keys(settled).sort(), ['icon', 'iconDark', 'iconLight', 'title', 'tooltip'].sort())

  const unavailable = userRaycastMenuButton(menu([], { title: 'Status', tooltip: '', icon: '', iconStateLight: 'unavailable', iconStateDark: 'unavailable' }))
  assert.ok(unavailable)
  assert.equal(unavailable.iconStateLight, 'unavailable'); assert.equal(unavailable.iconStateDark, 'unavailable')
  assert.equal('iconLight' in unavailable, false)
  assert.equal(userRaycastMenuButton(menu([], { title: 'Status', tooltip: '', icon: '', iconStateLight: 'loading', iconStateDark: 'loading' })), undefined)
})

test('saved menu codec roundtrips structured icons, keeps legacy version-one records, and rejects private inputs without replacing bytes', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-image-contract-')), stateDirectory = join(root, 'state')
  mkdirSync(stateDirectory, { mode: 0o700 })
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false) })
  const open = () => createUserRaycastMenuState(join(stateDirectory, 'menu.json'), 'image-fixture')
  if (process.platform === 'win32') {
    assert.throws(open, /Saved menu state is unavailable/)
    assert.equal(existsSync(join(stateDirectory, 'menu.json')), false)
    return
  }
  const store = open()
  const digest = 'a'.repeat(64), legacyDigest = 'b'.repeat(64)
  const structured = { command: 'menu', digest, launch: { launchType: 'userInitiated' as const, arguments: {} }, button: {
    title: 'Structured', tooltip: 'Tip', icon: '', iconLight: fileIconPNG, iconDark: fileIconPNG,
  } }
  const legacy = { command: 'legacy', digest: legacyDigest, launch: { launchType: 'userInitiated' as const, arguments: {} }, button: { title: 'Legacy', tooltip: '', icon: 'Circle' } }
  store.update(records => [...records, structured, legacy])
  const saved = store.read()
  assert.deepEqual(saved[0]!.button, structured.button)
  assert.deepEqual(saved[1]!.button, legacy.button, 'The existing version-one button shape remains readable')
  const previousBytes = readFileSync(join(stateDirectory, 'menu.json'))

  const invalid = { ...structured, command: 'invalid', button: { title: 'Private', tooltip: '', icon: '', iconFileIconLight: '/private/path' } }
  assert.throws(() => store.update(records => [...records, invalid]), /updated/i)
  assert.deepEqual(readFileSync(join(stateDirectory, 'menu.json')), previousBytes)

  let reads = 0
  const accessorButton = { title: 'Getter', tooltip: '', icon: '', iconDark: fileIconPNG }
  Object.defineProperty(accessorButton, 'iconLight', { enumerable: true, get: () => { reads++; return fileIconPNG } })
  assert.throws(() => store.update(records => [...records, { ...structured, command: 'getter', button: accessorButton }]), /updated/i)
  assert.equal(reads, 0)
  assert.deepEqual(readFileSync(join(stateDirectory, 'menu.json')), previousBytes)
})
