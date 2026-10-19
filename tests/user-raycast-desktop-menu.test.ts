import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createUserRaycastDesktopMenu, type UserRaycastMacMenuClick, type UserRaycastMenuOpen } from '../src/user-raycast-desktop-menu.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { UserRaycastCommandLaunchError } from '../src/user-raycast-launch.ts'
import { fileIconPNG } from './fixtures/user-raycast-file-icon.ts'
import { menuJPEG, menuGIF, menuWebP } from './fixtures/user-raycast-menu-rasters.ts'

const node = (type: string, props: Record<string, unknown> = {}, children: unknown[] = []) => ({ type, props, children })
const item = (title: string, props: Record<string, unknown> = {}) => node('raycast-menu-item', { title, ...props })
const tree = (children: unknown[], props: Record<string, unknown> = {}) => node('root', {}, [node('raycast-menu-bar', { title: 'Tools', ...props }, children)])
const frame = (root: unknown, revision = 0, sessionId = 'menu-session'): UserRaycastMessage => ({ type: revision ? 'patch' : 'ready', extensionId: 'menu-fixture', sessionId, revision, root })
function fixture(open?: (opening: UserRaycastMenuOpen) => Promise<void>, commitBeforeOpen = true) {
  const owner = { webContentsId: 71 }, snapshots: Array<Record<string, any>> = [], events: UserRaycastEvent[] = [], errors: string[] = []
  const trackingEvents: Array<{ sessionId: string; open: boolean }> = []
  let tracking: ((open: boolean) => void) | undefined
  let click: UserRaycastMacMenuClick | undefined, created = 0, stopped = 0, refuseClose = false, clickDuringClose = false, refuseUpdate = false, rejectSend = false
  const menu = createUserRaycastDesktopMenu({ ...(open ? { open: (opening: UserRaycastMenuOpen) => { if (commitBeforeOpen) opening.commit(); return open(opening) } } : {}), icon: () => readFileSync(new URL('../assets/icon.png', import.meta.url)),
    createNative: (callback, track) => { click = callback; tracking = track; created++; return { update: json => { if (refuseUpdate) throw Error('Native update refused'); snapshots.push(JSON.parse(json)) }, close: () => { if (clickDuringClose) { const held = snapshots.at(-1)!; click!(held.generation, 'action-0', 'left-click') }; if (refuseClose) throw Error('Native cleanup refused'); stopped++ } } },
    onTracking: (actual, sessionId, open) => { assert.deepEqual(actual, owner); trackingEvents.push({ sessionId, open }) },
    send: (actual, event) => { assert.deepEqual(actual, owner); if (rejectSend) return Promise.reject(Error('Menu send refused')); events.push(event) }, onError: error => errors.push(error.message),
  })
  return { menu, owner, snapshots, events, errors, trackingEvents, tracking: () => { assert.ok(tracking, 'Native tracking must be wired'); return tracking }, click: (...args: Parameters<UserRaycastMacMenuClick>) => { assert.ok(click); click(...args) }, created: () => created, stopped: () => stopped, refuseClose: (value: boolean) => { refuseClose = value }, clickDuringClose: () => { clickDuringClose = true }, refuseUpdate: () => { refuseUpdate = true }, rejectSend: () => { rejectSend = true } }
}

test('resolved PNG artwork reaches native buttons, rows and submenus without changing actions', () => {
  const f = fixture(), icon = { iconLight: fileIconPNG, iconDark: fileIconPNG, iconMask: 'circle', iconTintLight: '#123456', iconTintDark: '#abcdef', iconTintAdjustContrast: false }
  try {
    f.menu.accept(f.owner, frame(tree([node('raycast-menu-submenu', { title: 'More', ...icon }, [item('Run', { ...icon, actionEventId: 'action-0' })])], icon)))
    const snapshot = f.snapshots.at(-1)!
    for (const value of [snapshot, snapshot.rows[0], snapshot.rows[0].children[0]]) {
      assert.equal(value.artwork.light, fileIconPNG)
      assert.equal(value.artwork.dark, fileIconPNG)
      assert.equal(value.artwork.tintLight, '#123456ff')
      assert.equal(value.artwork.tintDark, '#abcdefff')
      assert.equal(value.artwork.mask, 'circle')
    }
    f.click(snapshot.generation, 'action-0', 'right-click')
    assert.equal(f.events.at(-1)!.kind, 'menuAction')
    f.menu.close()
    f.menu.restore({ title: 'Saved', tooltip: '', icon: '', ...icon })
    assert.equal(f.snapshots.at(-1)!.artwork.light, fileIconPNG)
  } finally { f.menu.close() }
})

test('JPEG, GIF and WebP menu icons reach the native boundary with PNG fallback and owned actions', () => {
  for (const source of [menuJPEG, menuGIF, menuWebP]) {
    const f = fixture()
    try {
      const icon = { iconLight: source, iconDark: source, iconFallbackLight: fileIconPNG, iconFallbackDark: fileIconPNG }
      f.menu.accept(f.owner, frame(tree([item('Run', { ...icon, actionEventId: 'action-0' })], icon)))
      const value = f.snapshots.at(-1)!
      assert.match(value.artwork.light, /^data:image\/(?:jpeg|gif|webp);base64,/)
      assert.equal(value.rows[0].artwork.light, value.artwork.light)
      assert.equal(value.artwork.fallbackLight, fileIconPNG)
      assert.equal(value.artwork.orientationLight, 1)
      f.click(value.generation, 'action-0', 'left-click')
      assert.equal(f.events.at(-1)!.kind, 'menuAction')
      f.menu.close(); f.menu.restore({ title: 'Saved', tooltip: '', icon: '', ...icon })
      assert.equal(f.snapshots.at(-1)!.artwork.light, value.artwork.light)
    } finally { f.menu.close() }
  }
})

test('JPEG orientation survives native appearance, fallback and cold-button projection without retaining EXIF', () => {
  const jpeg = (orientation: number): string => {
    const data = Buffer.alloc(32); data.write('Exif\0\0MM'); data.writeUInt16BE(42, 8); data.writeUInt32BE(8, 10)
    data.writeUInt16BE(1, 14); data.writeUInt16BE(0x112, 16); data.writeUInt16BE(3, 18); data.writeUInt32BE(1, 20); data.writeUInt16BE(orientation, 24)
    const segment = Buffer.alloc(data.length + 4); segment.writeUInt16BE(0xffe1); segment.writeUInt16BE(data.length + 2, 2); data.copy(segment, 4)
    const original = Buffer.from(menuJPEG.split(',')[1]!, 'base64')
    return 'data:image/jpeg;base64,' + Buffer.concat([original.subarray(0, 2), segment, original.subarray(2)]).toString('base64')
  }
  for (let orientation = 1; orientation <= 8; orientation++) {
    const f = fixture(), icon = { iconLight: jpeg(orientation), iconDark: jpeg(9 - orientation), iconFallbackLight: fileIconPNG, iconFallbackDark: jpeg(orientation) }
    try {
      f.menu.accept(f.owner, frame(tree([item('Oriented', icon)], icon)))
      const value = f.snapshots.at(-1)!.artwork
      assert.deepEqual([value.orientationLight, value.orientationDark, value.fallbackOrientationLight, value.fallbackOrientationDark], [orientation, 9 - orientation, 1, orientation])
      assert.equal(Buffer.from(value.light.split(',')[1], 'base64').includes(Buffer.from('Exif')), false)
      f.menu.close(); f.menu.restore({ title: 'Saved', tooltip: '', icon: '', ...icon })
      assert.deepEqual(f.snapshots.at(-1)!.artwork, value)
    } finally { f.menu.close() }
  }
})

test('pinned SDK icon values reach native menus while saved legacy names retain their symbols', () => {
  const canonical = fixture()
  try {
    canonical.menu.restore({ title: 'Saved SDK Icon', tooltip: '', icon: 'circle-16' })
    assert.equal(canonical.snapshots.at(-1)!.symbol, 'circle')
    canonical.menu.accept(canonical.owner, frame(tree([
      item('Document Alias', { icon: 'blank-document-16' }),
      item('Clipboard Alias', { icon: 'copy-clipboard-16' }),
      item('Legacy Clipboard', { icon: 'Clipboard' }),
      item('Legacy X Mark', { icon: 'XMark' }),
      item('SDK X Mark', { icon: 'xmark-16' }),
    ], { icon: 'cog-16' })))
    const snapshot = canonical.snapshots.at(-1)!
    assert.equal(snapshot.symbol, 'gearshape')
    assert.deepEqual(snapshot.rows.map((row: { symbol: string }) => row.symbol), ['doc', 'doc.on.clipboard', 'clipboard', 'xmark', 'xmark'])
    assert.deepEqual(canonical.errors, [])
  } finally { canonical.menu.close() }
})

test('a saved button is restored without running code and its first native opening coalesces a fresh launch', async () => {
  const gate = Promise.withResolvers<void>(); let starts = 0
  const f = fixture(() => { starts++; return gate.promise })
  f.menu.restore({ title: 'Saved Status', tooltip: 'Saved Help', icon: 'Circle' })
  const saved = f.snapshots.at(-1)!
  assert.equal(saved.title, 'Saved Status'); assert.equal(saved.tooltip, 'Saved Help'); assert.equal(saved.symbol, 'circle')
  assert.equal(saved.loading, false); assert.equal(starts, 0); assert.deepEqual(f.events, [])
  assert.equal(saved.placeholder, true, 'Only a restored Host placeholder allows the first in-place native row replacement')
  assert.equal(saved.rows.length, 1); assert.equal(saved.rows[0].eventId, '')
  const track = f.tracking(); track(true); track(false); track(true)
  assert.equal(starts, 1); assert.deepEqual(f.trackingEvents, [])
  f.click(saved.generation, 'action-0', 'left-click'); assert.deepEqual(f.events, [])
  f.menu.accept(f.owner, frame(tree([item('Fresh Action', { actionEventId: 'action-7' })])))
  assert.equal(f.created(), 1, 'The live session takes over its original saved button')
  assert.deepEqual(f.trackingEvents, [{ sessionId: 'menu-session', open: true }])
  const fresh = f.snapshots.at(-1)!; assert.equal(fresh.placeholder, false); f.click(fresh.generation, 'action-7', 'right-click')
  assert.deepEqual(f.events, [{ sessionId: 'menu-session', revision: 0, eventId: 'action-7', kind: 'menuAction', clickType: 'right-click' }])
  gate.resolve(); await Promise.resolve(); f.menu.close(); track(true)
  assert.equal(starts, 1); assert.deepEqual(f.trackingEvents.at(-1), { sessionId: 'menu-session', open: false })
})

test('ordinary disabled and busy projections never acquire cold placeholder provenance', () => {
  const f = fixture()
  f.menu.accept(f.owner, frame(tree([item('Unavailable')]))); assert.equal(f.snapshots.at(-1)!.placeholder, false)
  f.menu.accept(f.owner, frame(tree([item('Run', { actionEventId: 'action-0' })]), 1))
  const live = f.snapshots.at(-1)!
  for (let index = 0; index < 32; index++) f.click(live.generation, 'action-0', 'left-click')
  assert.equal(f.snapshots.at(-1)!.busy, true); assert.equal(f.snapshots.at(-1)!.placeholder, false)
  f.menu.close()
})

test('failed cold openings can be retried but a retired native callback cannot launch code', async () => {
  let starts = 0
  const f = fixture(() => { starts++; return Promise.reject(Error('Saved activation changed')) })
  f.menu.restore({ title: 'Saved', tooltip: '', icon: '' }); const track = f.tracking()
  track(true); await Promise.resolve(); await Promise.resolve()
  assert.equal(f.stopped(), 0); assert.equal(f.errors.length, 1)
  track(false); track(true); await Promise.resolve(); await Promise.resolve()
  assert.equal(starts, 2); assert.equal(f.errors.length, 2)
  f.menu.close(); track(false); track(true); assert.equal(starts, 2)
})

test('native tracking stays bound to its native handle across renders and rejects a retired native handle', () => {
  const f = fixture(), root = tree([item('Run', { actionEventId: 'action-0' })])
  f.menu.accept(f.owner, frame(root)); const track = f.tracking()
  track(true); track(true)
  f.menu.accept(f.owner, frame(root, 1)); track(false)
  assert.deepEqual(f.trackingEvents, [{ sessionId: 'menu-session', open: true }, { sessionId: 'menu-session', open: false }])
  track(true)
  f.menu.accept(f.owner, frame(node('root'), 2))
  assert.deepEqual(f.trackingEvents.at(-1), { sessionId: 'menu-session', open: false }, 'Null revokes tracking before the native item closes')
  f.menu.accept(f.owner, frame(root, 3))
  track(true); assert.equal(f.trackingEvents.length, 4, 'An old native handle cannot borrow a replacement session')
  f.tracking()(true); assert.equal(f.trackingEvents.length, 5)
  f.menu.close(); assert.deepEqual(f.trackingEvents.at(-1), { sessionId: 'menu-session', open: false })
  f.tracking()(true); assert.equal(f.trackingEvents.length, 6)
})

test('an explicitly rendered menu carries native Option alternates and current typed clicks without lending native authority', () => {
  const f = fixture(); assert.equal(f.created(), 0, 'Discovery and construction create no menu')
  const root = tree([node('raycast-menu-section', { title: 'Commands' }, [item('Run', { actionEventId: 'action-0', shortcut: JSON.stringify({ modifiers: ['cmd'], key: 'r' }) }), item('Alternate', { isAlternate: true, actionEventId: 'action-1', subtitle: 'Extra', tooltip: 'Alternate Help', shortcut: JSON.stringify({ macOS: { modifiers: ['cmd', 'opt'], key: 'r' } }) })]), node('raycast-menu-submenu', { title: 'Empty' }), item('Static')], { tooltip: 'Menu Help', isLoading: true })
  f.menu.accept(f.owner, frame(root)); const snapshot = f.snapshots.at(-1)!
  assert.ok(snapshot, 'The rendered menu must reach AppKit'); assert.equal(f.created(), 1)
  assert.equal(snapshot.title, 'Tools'); assert.equal(snapshot.tooltip, 'Menu Help'); assert.equal(snapshot.loading, true)
  assert.equal(snapshot.rows[0].kind, 'heading'); const primary = snapshot.rows[1], alternate = snapshot.rows[2]
  assert.equal(primary.alternate, false); assert.equal(alternate.alternate, true); assert.equal(alternate.eventId, 'action-1')
  assert.equal(alternate.subtitle, 'Extra'); assert.equal(alternate.tooltip, 'Alternate Help'); assert.equal(alternate.key, 'r'); assert.equal(alternate.modifiers, 5)
  assert.equal(snapshot.rows[3].kind, 'submenu'); assert.deepEqual(snapshot.rows[3].children, []); assert.equal(snapshot.rows[4].eventId, '')
  f.click(snapshot.generation, 'action-1', 'right-click')
  assert.deepEqual(f.events, [{ sessionId: 'menu-session', revision: 0, eventId: 'action-1', kind: 'menuAction', clickType: 'right-click' }])
  assert.equal(f.snapshots.at(-1)!.busy, false, 'One running action leaves room for later accepted clicks')
  f.menu.accept(f.owner, { type: 'outcome', extensionId: 'menu-fixture', sessionId: 'menu-session', revision: 0, eventId: 'action-1', succeeded: false, message: 'Rejected' })
  assert.equal(f.snapshots.at(-1)!.busy, false)
  f.click(f.snapshots.at(-1)!.generation, 'action-0', 'left-click'); assert.equal(f.events.at(-1)!.kind, 'menuAction'); assert.equal((f.events.at(-1) as { clickType: string }).clickType, 'left-click')
  f.menu.close(); assert.equal(f.stopped(), 1); assert.deepEqual(f.errors, [])
})

test('old generations, forged handles, foreign owners and unrelated outcomes never revive or borrow a menu', () => {
  const f = fixture(), root = tree([item('Run', { actionEventId: 'action-0' })])
  f.menu.accept(f.owner, frame(root)); const old = f.snapshots.at(-1)!
  f.menu.accept(f.owner, frame(root, 1)); const current = f.snapshots.at(-1)!
  for (const [generation, id, kind] of [[old.generation, 'action-0', 'left-click'], [current.generation, 'action-99', 'left-click'], [current.generation, 'action-0', 'middle-click']]) f.click(generation, id, kind)
  assert.deepEqual(f.events, [])
  assert.throws(() => f.menu.accept({ webContentsId: 99 }, frame(root, 2)), /still active/)
  assert.throws(() => f.menu.accept(f.owner, frame(root, 2, 'foreign-session')), /still active/)
  f.click(current.generation, 'action-0', 'right-click'); assert.equal(f.events.length, 1)
  f.menu.accept(f.owner, { type: 'outcome', extensionId: 'foreign-extension', sessionId: 'menu-session', revision: 1, eventId: 'action-0', succeeded: true })
  f.menu.accept(f.owner, frame(root, 2))
  f.menu.accept(f.owner, { type: 'outcome', extensionId: 'menu-fixture', sessionId: 'menu-session', revision: 1, eventId: 'action-0', succeeded: true }); assert.equal(f.snapshots.at(-1)!.busy, false)
  f.menu.close('foreign-session'); assert.equal(f.stopped(), 0)
  f.menu.close('menu-session'); f.click(f.snapshots.at(-1)!.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 1)
  f.menu.accept(f.owner, frame(root, 0, 'next-session')); assert.equal(f.created(), 2); f.menu.close()
})

test('the native queue accepts 32 clicks and only a matching first outcome releases capacity across renders', () => {
  const f = fixture(), root = tree([item('Run', { actionEventId: 'action-0' })])
  f.menu.accept(f.owner, frame(root)); const held = f.snapshots.at(-1)!
  for (let i = 0; i < 33; i++) f.click(held.generation, 'action-0', i % 2 ? 'right-click' : 'left-click')
  assert.equal(f.events.length, 32); assert.equal(f.snapshots.at(-1)!.busy, true)
  f.menu.accept(f.owner, frame(root, 1)); const latest = f.snapshots.at(-1)!
  const outcome: UserRaycastMessage = { type: 'outcome', extensionId: 'menu-fixture', sessionId: 'menu-session', revision: 0, eventId: 'action-0', succeeded: true }
  for (const wrong of [{ ...outcome, extensionId: 'foreign' }, { ...outcome, sessionId: 'foreign' }, { ...outcome, revision: 1 }, { ...outcome, eventId: 'action-1' }]) f.menu.accept(f.owner, wrong)
  f.menu.accept({ webContentsId: 99 }, outcome)
  assert.equal(f.snapshots.at(-1)!.busy, true)
  f.click(latest.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 32)
  f.menu.accept(f.owner, outcome); assert.equal(f.snapshots.at(-1)!.busy, false)
  f.click(held.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 32, 'Freed capacity does not revive an old native snapshot')
  f.click(latest.generation, 'action-0', 'right-click'); assert.equal(f.events.length, 33)
  assert.deepEqual(f.events.at(-1), { sessionId: 'menu-session', revision: 1, eventId: 'action-0', kind: 'menuAction', clickType: 'right-click' })
  f.menu.close(); f.click(latest.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 33)
})

test('a null render revokes new clicks while keeping accepted work owned until its outcomes settle', () => {
  const f = fixture(), root = tree([item('Run', { actionEventId: 'action-0' })])
  f.menu.accept(f.owner, frame(root)); const held = f.snapshots.at(-1)!
  for (let i = 0; i < 32; i++) f.click(held.generation, 'action-0', 'left-click')
  f.menu.accept(f.owner, frame(node('root'), 1)); f.click(held.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 32)
  f.menu.accept(f.owner, frame(root, 2)); assert.equal(f.snapshots.at(-1)!.busy, true)
  for (let i = 0; i < 32; i++) f.menu.accept(f.owner, { type: 'outcome', extensionId: 'menu-fixture', sessionId: 'menu-session', revision: 0, eventId: 'action-0', succeeded: true })
  assert.equal(f.snapshots.at(-1)!.busy, false)
  const restored = f.snapshots.at(-1)!
  f.click(restored.generation, 'action-0', 'right-click'); assert.equal(f.events.length, 33); f.menu.close()
})

test('failed native cleanup retains custody, revokes callbacks and blocks new projection until explicit retry succeeds', () => {
  const f = fixture(), root = tree([item('Run', { actionEventId: 'action-0' })])
  f.menu.accept(f.owner, frame(root)); const held = f.snapshots.at(-1)!
  f.refuseClose(true); assert.throws(() => f.menu.close(), /cleanup refused/)
  f.click(held.generation, 'action-0', 'left-click'); assert.deepEqual(f.events, [])
  assert.throws(() => f.menu.accept(f.owner, frame(root, 1)), /cleanup.*pending/i)
  assert.equal(f.snapshots.length, 1)
  f.refuseClose(false); f.menu.close(); assert.equal(f.stopped(), 1)
  f.menu.accept(f.owner, frame(root, 0, 'next-session')); assert.equal(f.created(), 2); f.menu.close()
})

test('a null render revokes actions before AppKit closure without retiring the installation or creating a replacement', () => {
  const f = fixture(); f.menu.accept(f.owner, frame(tree([item('Run', { actionEventId: 'action-0' })]))); f.clickDuringClose()
  f.menu.accept(f.owner, frame(node('root'), 1)); assert.equal(f.stopped(), 1); assert.deepEqual(f.events, [])
  f.menu.accept(f.owner, frame(tree([item('Restored', { actionEventId: 'action-1' })]), 2)); assert.equal(f.created(), 2); f.menu.close()
})

test('unsupported icons/shortcuts and unrelated projections cannot touch a native menu or silently replace good content', () => {
  const f = fixture(), good = tree([item('Run', { actionEventId: 'action-0' })])
  for (const root of [tree([item('Bad', { icon: '/private/not-a-native-icon' })]), tree([item('Bad', { shortcut: '"quit"' })]), node('root', {}, [node('raycast-list')])]) assert.throws(() => f.menu.accept(f.owner, frame(root)), /unsupported|projection/)
  assert.equal(f.created(), 0)
  f.menu.accept(f.owner, frame(good)); const held = f.snapshots.at(-1)!
  assert.throws(() => f.menu.accept(f.owner, frame(tree([item('Bad', { icon: 'NotSupported' })]), 1)), /unsupported/)
  assert.equal(f.snapshots.length, 1); f.click(held.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 1); f.menu.close()
})

test('native callbacks contain failed presentation and asynchronous send errors without leaking exceptions into AppKit', async () => {
  for (const failure of ['presentation', 'send']) {
    const f = fixture(); f.menu.accept(f.owner, frame(tree([item('Run', { actionEventId: 'action-0' })]))); const held = f.snapshots.at(-1)!
    if (failure === 'presentation') f.refuseUpdate(); else f.rejectSend()
    assert.doesNotThrow(() => { for (let index = 0; index < (failure === 'presentation' ? 32 : 1); index++) f.click(held.generation, 'action-0', 'left-click') })
    await Promise.resolve(); await Promise.resolve()
    assert.equal(f.events.length, failure === 'presentation' ? 31 : 0); assert.equal(f.errors.length, 1); assert.equal(f.stopped(), 1)
    const accepted = f.events.length
    f.click(held.generation, 'action-0', 'right-click'); assert.equal(f.events.length, accepted)
    f.menu.close()
  }
})

test('closing native tracking before launch commit aborts that opening and permits a fresh ticket', () => {
  const openings: UserRaycastMenuOpen[] = []
  const f = fixture(opening => { openings.push(opening); return new Promise<void>(() => {}) }, false)
  f.menu.restore({ title: 'Saved', tooltip: '', icon: '' }); const track = f.tracking()
  track(true); assert.equal(openings.length, 1); assert.equal(openings[0]!.signal.aborted, false)
  track(false); assert.equal(openings[0]!.signal.aborted, true)
  track(true); assert.equal(openings.length, 2); assert.equal(openings[1]!.signal.aborted, false)
  openings[1]!.commit(); f.menu.close(); assert.equal(openings[1]!.signal.aborted, true)
  track(true); assert.equal(openings.length, 2)
})

test('closing and reopening after launch commit coalesces startup and handle close aborts the ticket', () => {
  const openings: UserRaycastMenuOpen[] = []
  const f = fixture(opening => { openings.push(opening); return new Promise<void>(() => {}) })
  f.menu.restore({ title: 'Saved', tooltip: '', icon: '' }); const track = f.tracking()
  track(true); assert.equal(openings.length, 1); assert.equal(openings[0]!.signal.aborted, false)
  track(false); assert.equal(openings[0]!.signal.aborted, false)
  track(true); assert.equal(openings.length, 1, 'Committed startup remains coalesced across tracking changes')
  f.menu.close(); assert.equal(openings[0]!.signal.aborted, true)
})

test('an old rejected launch ticket cannot clear or report over a newer opening', async () => {
  const openings: UserRaycastMenuOpen[] = [], gates: Array<ReturnType<typeof Promise.withResolvers<void>>> = []
  const f = fixture(opening => { openings.push(opening); const gate = Promise.withResolvers<void>(); gates.push(gate); return gate.promise }, false)
  f.menu.restore({ title: 'Saved', tooltip: '', icon: '' }); const track = f.tracking()
  track(true); track(false); track(true)
  assert.equal(openings.length, 2); assert.equal(openings[0]!.signal.aborted, true); assert.equal(openings[1]!.signal.aborted, false)
  gates[0]!.reject(Error('retired opening failed')); await Promise.resolve(); await Promise.resolve()
  assert.deepEqual(f.errors, [])
  track(false); assert.equal(openings[1]!.signal.aborted, true)
  track(true); assert.equal(openings.length, 3, 'The stale rejection did not clear the current opening ticket')
  f.menu.close(); assert.equal(openings[2]!.signal.aborted, true)
})

test('normal Host cancellation stays quiet for synchronous and asynchronous openings while real failures remain retryable', async () => {
  for (const asynchronous of [false, true]) for (const code of ['cancelled', 'busy'] as const) {
    let calls = 0
    const f = fixture(() => { calls++; const error = new UserRaycastCommandLaunchError(code); if (asynchronous) return Promise.reject(error); throw error })
    f.menu.restore({ title: 'Saved', tooltip: '', icon: '' }); const track = f.tracking()
    track(true); await Promise.resolve(); await Promise.resolve()
    assert.equal(f.errors.length, code === 'cancelled' ? 0 : 1)
    track(false); track(true); await Promise.resolve(); await Promise.resolve()
    assert.equal(calls, 2); assert.equal(f.errors.length, code === 'cancelled' ? 0 : 2)
    f.menu.close()
  }
})

test('a prepared-click presentation failure is contained and revokes its native handle', () => {
  const f = fixture()
  f.menu.accept(f.owner, frame(tree([item('Run', { actionEventId: 'action-0' })])))
  f.menu.suspend('menu-session', () => new Promise<void>(() => {}))
  const prepared = f.snapshots.at(-1)!
  f.tracking()(true); f.refuseUpdate()
  assert.doesNotThrow(() => { for (let index = 0; index < 32; index++) f.click(prepared.generation, prepared.rows[0].eventId, 'left-click') })
  assert.equal(f.stopped(), 1); assert.equal(f.errors.length, 1); assert.deepEqual(f.events, [])
})
