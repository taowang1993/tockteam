import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createUserRaycastDesktopMenu, type UserRaycastMacMenuClick } from '../src/user-raycast-desktop-menu.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const node = (type: string, props: Record<string, unknown> = {}, children: unknown[] = []) => ({ type, props, children })
const item = (title: string, props: Record<string, unknown> = {}) => node('raycast-menu-item', { title, ...props })
const tree = (children: unknown[], props: Record<string, unknown> = {}) => node('root', {}, [node('raycast-menu-bar', { title: 'Tools', ...props }, children)])
const frame = (root: unknown, revision = 0, sessionId = 'menu-session'): UserRaycastMessage => ({ type: revision ? 'patch' : 'ready', extensionId: 'menu-fixture', sessionId, revision, root })
function fixture() {
  const owner = { webContentsId: 71 }, snapshots: Array<Record<string, any>> = [], events: UserRaycastEvent[] = [], errors: string[] = []
  let click: UserRaycastMacMenuClick | undefined, created = 0, stopped = 0, refuseClose = false, clickDuringClose = false, refuseUpdate = false, rejectSend = false
  const menu = createUserRaycastDesktopMenu({ icon: () => readFileSync(new URL('../assets/icon.png', import.meta.url)),
    createNative: callback => { click = callback; created++; return { update: json => { if (refuseUpdate) throw Error('Native update refused'); snapshots.push(JSON.parse(json)) }, close: () => { if (clickDuringClose) { const held = snapshots.at(-1)!; click!(held.generation, 'action-0', 'left-click') }; if (refuseClose) throw Error('Native cleanup refused'); stopped++ } } },
    send: (actual, event) => { assert.deepEqual(actual, owner); if (rejectSend) return Promise.reject(Error('Menu send refused')); events.push(event) }, onError: error => errors.push(error.message),
  })
  return { menu, owner, snapshots, events, errors, click: (...args: Parameters<UserRaycastMacMenuClick>) => { assert.ok(click); click(...args) }, created: () => created, stopped: () => stopped, refuseClose: (value: boolean) => { refuseClose = value }, clickDuringClose: () => { clickDuringClose = true }, refuseUpdate: () => { refuseUpdate = true }, rejectSend: () => { rejectSend = true } }
}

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
  assert.equal(f.snapshots.at(-1)!.busy, true)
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
  f.click(current.generation, 'action-0', 'right-click'); f.click(current.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 1)
  f.menu.accept(f.owner, { type: 'outcome', extensionId: 'foreign-extension', sessionId: 'menu-session', revision: 1, eventId: 'action-0', succeeded: true }); assert.equal(f.snapshots.at(-1)!.busy, true)
  f.menu.accept(f.owner, frame(root, 2)); assert.equal(f.snapshots.at(-1)!.busy, true)
  f.menu.accept(f.owner, { type: 'outcome', extensionId: 'menu-fixture', sessionId: 'menu-session', revision: 1, eventId: 'action-0', succeeded: true }); assert.equal(f.snapshots.at(-1)!.busy, false)
  f.menu.close('foreign-session'); assert.equal(f.stopped(), 0)
  f.menu.close('menu-session'); f.click(f.snapshots.at(-1)!.generation, 'action-0', 'left-click'); assert.equal(f.events.length, 1)
  f.menu.accept(f.owner, frame(root, 0, 'next-session')); assert.equal(f.created(), 2); f.menu.close()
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
    assert.doesNotThrow(() => f.click(held.generation, 'action-0', 'left-click'))
    await Promise.resolve(); await Promise.resolve()
    assert.deepEqual(f.events, []); assert.equal(f.errors.length, 1); assert.equal(f.stopped(), 1)
    f.click(held.generation, 'action-0', 'right-click'); assert.deepEqual(f.events, [])
    f.menu.close()
  }
})
