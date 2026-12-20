import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { createUserRaycastDesktopMenu, type UserRaycastMacMenuClick, type UserRaycastMenuOpen } from '../src/user-raycast-desktop-menu.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage, UserRaycastOwner } from '../src/user-raycast-manager.ts'

type Snapshot = Record<string, any>
type Native = { click: UserRaycastMacMenuClick; tracking: (open: boolean) => void; snapshots: Snapshot[]; closes: number }
const node = (type: string, props: Record<string, unknown> = {}, children: unknown[] = []) => ({ type, props, children })
const item = (title: string, eventId?: string, props: Record<string, unknown> = {}) => node('raycast-menu-item', { title, ...props, ...(eventId === undefined ? {} : { actionEventId: eventId }) })
const menu = (children: unknown[], title = 'Menu') => node('root', {}, [node('raycast-menu-bar', { title, tooltip: 'Menu Help', icon: 'Circle' }, children)])
const section = (title: string, ...children: unknown[]) => node('raycast-menu-section', { title }, children)
const shortcut = (key: string, modifiers = ['cmd']) => JSON.stringify({ key, modifiers })

function fixture() {
  const owner: UserRaycastOwner = { webContentsId: 41 }, natives: Native[] = [], sends: Array<{ owner: UserRaycastOwner; event: UserRaycastEvent }> = [], errors: Error[] = [], openings: UserRaycastMenuOpen[] = []
  const controller = createUserRaycastDesktopMenu({
    icon: () => readFileSync(new URL('../assets/icon.png', import.meta.url)),
    createNative: (click, tracking) => {
      const native: Native = { click, tracking, snapshots: [], closes: 0 }; natives.push(native)
      return { update: json => native.snapshots.push(JSON.parse(json)), close: () => { native.closes++ } }
    },
    send: (actual, event) => { sends.push({ owner: actual, event }) }, onError: error => errors.push(error),
  })
  const accept = (actual: UserRaycastOwner, sessionId: string, revision: number, root: unknown): void => {
    const message: UserRaycastMessage = { type: revision ? 'patch' : 'ready', extensionId: 'fixture', sessionId, revision, root }
    controller.accept(actual, message)
  }
  const suspend = (sessionId: string, gate: Promise<void>): void => controller.suspend(sessionId, opening => { openings.push(opening); return gate })
  return { controller, owner, natives, sends, errors, openings, accept, suspend }
}

test('fresh settled rows replace prepared appearance immediately while the menu stays open', () => {
  const f = fixture(), gate = Promise.withResolvers<void>()
  f.accept(f.owner, 'session-old', 0, menu([item('Run', 'action-0', { subtitle: 'Before', tooltip: 'Before Help' })]))
  f.suspend('session-old', gate.promise)
  const native = f.natives[0]!, prepared = native.snapshots.at(-1)!
  native.tracking(true); f.openings[0]!.commit()
  f.accept({ webContentsId: 59 }, 'session-new', 0, menu([item('Run', 'action-1', { subtitle: 'After', tooltip: 'After Help' }), item('Added', 'action-2')], 'New Button'))
  const fresh = native.snapshots.at(-1)!
  assert.notEqual(fresh.generation, prepared.generation)
  assert.deepEqual(fresh.rows.map((row: Snapshot) => [row.title, row.subtitle, row.tooltip, row.eventId]), [['Run', 'After', 'After Help', 'action-1'], ['Added', '', '', 'action-2']])
  native.click(fresh.generation, 'action-1', 'right-click')
  assert.deepEqual(f.sends.map(value => value.event), [{ sessionId: 'session-new', revision: 0, eventId: 'action-1', kind: 'menuAction', clickType: 'right-click' }])
  assert.deepEqual(f.errors, [])
  gate.resolve(); f.controller.close()
})

test('a loading render keeps settled rows and queues their semantic clicks for the next settled callbacks', () => {
  const f = fixture()
  f.accept(f.owner, 'session-live', 0, menu([item('Run', 'action-0', { subtitle: 'Settled' })]))
  const native = f.natives[0]!, original = native.snapshots.at(-1)!
  native.tracking(true)
  const loading = menu([]); (loading.children[0] as Snapshot).props.isLoading = true
  f.accept(f.owner, 'session-live', 1, loading)
  const held = native.snapshots.at(-1)!
  assert.equal(held.rows[0]?.title, 'Run')
  assert.equal(held.rows[0]?.subtitle, 'Settled')
  assert.notEqual(held.generation, original.generation)
  native.click(original.generation, 'action-0', 'left-click')
  native.click(held.generation, held.rows[0].eventId, 'right-click')
  assert.equal(f.sends.length, 0, 'Loading never executes the old or incomplete callback')
  f.accept(f.owner, 'session-live', 2, menu([item('Run', 'action-2', { subtitle: 'Finished' }), item('New Row', 'action-3')]))
  assert.deepEqual(native.snapshots.at(-1)!.rows.map((row: Snapshot) => row.title), ['Run', 'New Row'])
  assert.deepEqual(f.sends.map(value => value.event), [{ sessionId: 'session-live', revision: 2, eventId: 'action-2', kind: 'menuAction', clickType: 'right-click' }])
  assert.deepEqual(f.errors, [])
  f.controller.close()
})

test('retained loading rows can invoke a matching callback already declared by the current render', () => {
  const f = fixture()
  f.accept(f.owner, 'session-live', 0, menu([item('Stop Loading', 'action-0', { subtitle: 'Settled' })]))
  const native = f.natives[0]!
  const loading = menu([item('Stop Loading', 'action-1', { subtitle: 'Working' })]); (loading.children[0] as Snapshot).props.isLoading = true
  f.accept(f.owner, 'session-live', 1, loading)
  const held = native.snapshots.at(-1)!
  assert.equal(held.rows[0].subtitle, 'Settled')
  native.click(held.generation, held.rows[0].eventId, 'left-click')
  assert.deepEqual(f.sends.map(value => value.event), [{ sessionId: 'session-live', revision: 1, eventId: 'action-1', kind: 'menuAction', clickType: 'left-click' }])
  f.controller.close()
})

test('an icon-only selection waits for its own name to return while loading', () => {
  const f = fixture()
  const row = (tooltip: string, id: string) => item('', id, { icon: 'Circle', tooltip, shortcut: shortcut('o') })
  f.accept(f.owner, 'session-live', 0, menu([row('Open Project', 'action-0')]))
  const loading = menu([row('Close Project', 'action-1')])
  ;(loading.children[0] as Snapshot).props.isLoading = true
  f.accept(f.owner, 'session-live', 1, loading)
  const native = f.natives[0]!, held = native.snapshots.at(-1)!
  native.click(held.generation, held.rows[0].eventId, 'left-click')
  assert.deepEqual(f.sends, [])
  f.accept(f.owner, 'session-live', 2, menu([row('Open Project', 'action-2')]))
  assert.deepEqual(f.sends.map(value => value.event), [{ sessionId: 'session-live', revision: 2, eventId: 'action-2', kind: 'menuAction', clickType: 'left-click' }])
  assert.deepEqual(f.errors, [])
  f.controller.close()
})

test('suspension preserves row appearance under a fresh generation and remaps a committed prepared click', async () => {
  const f = fixture(), gate = Promise.withResolvers<void>(), live = menu([section('Places', item('Open 李', 'action-0', { subtitle: 'Saved subtitle', tooltip: 'Saved tip', shortcut: shortcut('o') }))])
  f.accept(f.owner, 'session-old', 2, live)
  const native = f.natives[0]!, before = native.snapshots.at(-1)!, oldRow = before.rows[1]
  f.suspend('session-old', gate.promise)
  const prepared = native.snapshots.at(-1)!, preparedRow = prepared.rows[1]
  assert.notEqual(prepared.generation, before.generation)
  assert.equal(preparedRow.title, oldRow.title); assert.equal(preparedRow.subtitle, oldRow.subtitle)
  assert.equal(preparedRow.tooltip, oldRow.tooltip); assert.equal(preparedRow.key, oldRow.key); assert.equal(preparedRow.modifiers, oldRow.modifiers)
  assert.match(preparedRow.eventId, /^action-\d+$/)
  // The private native vocabulary may reuse a string; the fresh Host generation
  // and semantic lookup replace the retired child's authority.
  native.click(before.generation, 'action-0', 'left-click')
  assert.deepEqual(f.sends, [], 'The released generation cannot dispatch its retired callback')

  native.tracking(true)
  const opening = f.openings[0]!
  native.click(prepared.generation, preparedRow.eventId, 'right-click')
  native.tracking(false)
  assert.equal(opening.signal.aborted, false, 'A queued prepared action keeps the opening alive during dismissal')
  native.tracking(true); assert.equal(f.openings.length, 1)
  opening.commit()
  native.tracking(false)
  assert.equal(opening.signal.aborted, false, 'Ordinary native dismissal does not cancel committed startup')
  assert.deepEqual(f.sends, [])
  const freshOwner: UserRaycastOwner = { webContentsId: 42 }
  f.accept(freshOwner, 'session-fresh', 11, menu([section('Places', item('Open 李', 'action-1', { subtitle: 'New subtitle', tooltip: 'New tip', shortcut: shortcut('o') }))], 'Changed Button'))
  assert.deepEqual(f.sends, [{ owner: freshOwner, event: { sessionId: 'session-fresh', revision: 11, eventId: 'action-1', kind: 'menuAction', clickType: 'right-click' } }])
  gate.resolve(); await gate.promise
  f.controller.close()
})

test('changed or ambiguous fresh semantics reject prepared actions and offer a disabled reopen row', () => {
  const cases: Array<{ name: string; cached: unknown; fresh: unknown; targetTitle?: string }> = [
    { name: 'label', cached: menu([section('Places', item('Open', 'action-0', { shortcut: shortcut('o') }))]), fresh: menu([section('Places', item('Launch', 'action-1', { shortcut: shortcut('o') }))]) },
    { name: 'icon-only label', cached: menu([item('', 'action-0', { icon: 'Circle', tooltip: 'Open Project' })]), fresh: menu([item('', 'action-1', { icon: 'Circle', tooltip: 'Close Project' })]) },
    { name: 'path', cached: menu([section('Places', item('Open', 'action-0', { shortcut: shortcut('o') }))]), fresh: menu([section('Favorites', item('Open', 'action-1', { shortcut: shortcut('o') }))]) },
    { name: 'shortcut', cached: menu([section('Places', item('Open', 'action-0', { shortcut: shortcut('o') }))]), fresh: menu([section('Places', item('Open', 'action-1', { shortcut: shortcut('p') }))]) },
    { name: 'alternate primary', targetTitle: 'Alternate', cached: menu([section('Places', item('Run', 'action-0', { shortcut: shortcut('r') }), item('Alternate', 'action-1', { isAlternate: true }))]), fresh: menu([section('Places', item('Launch', 'action-2', { shortcut: shortcut('r') }), item('Alternate', 'action-3', { isAlternate: true }))]) },
    { name: 'ambiguous', cached: menu([section('Places', item('Open', 'action-0', { shortcut: shortcut('o') }))]), fresh: menu([section('Places', item('Open', 'action-1', { shortcut: shortcut('o') }), item('Open', undefined, { shortcut: shortcut('o') }))]) },
  ]
  for (const scenario of cases) {
    const f = fixture(), gate = Promise.withResolvers<void>()
    f.accept(f.owner, 'session-old', 0, scenario.cached); f.suspend('session-old', gate.promise)
    const native = f.natives[0]!, prepared = native.snapshots.at(-1)!
    const row = prepared.rows.find((entry: Snapshot) => entry.eventId !== '' && (!scenario.targetTitle || entry.title === scenario.targetTitle))!
    native.tracking(true); native.click(prepared.generation, row.eventId, 'left-click'); f.openings[0]!.commit()
    f.accept({ webContentsId: 99 }, 'session-new', 3, scenario.fresh)
    assert.deepEqual(f.sends, [], scenario.name)
    const refusal = native.snapshots.at(-1)!.rows.find((entry: Snapshot) => entry.title === 'Reopen the Menu')
    assert.ok(refusal, `${scenario.name}: failed matches leave a visible retry affordance`)
    assert.equal(refusal.eventId, '', `${scenario.name}: retry affordance has no action callback`)
    assert.ok(f.errors.some(error => /reopen/i.test(error.message)), scenario.name)
    gate.resolve(); f.controller.close()
  }
})

test('prepared clicks are bounded, remapped FIFO, and exact fresh outcomes release capacity', () => {
  const f = fixture(), gate = Promise.withResolvers<void>(), root = menu([section('Tools', item('Run', 'action-0', { shortcut: shortcut('r') }))])
  f.accept(f.owner, 'session-old', 0, root); f.suspend('session-old', gate.promise)
  const native = f.natives[0]!, prepared = native.snapshots.at(-1)!, row = prepared.rows[1]
  native.tracking(true)
  for (let index = 0; index < 33; index++) native.click(prepared.generation, row.eventId, index % 2 ? 'right-click' : 'left-click')
  f.openings[0]!.commit()
  const owner: UserRaycastOwner = { webContentsId: 55 }
  f.accept(owner, 'session-new', 7, menu([section('Tools', item('Run', 'action-1', { shortcut: shortcut('r') }))]))
  assert.equal(f.sends.length, 32)
  assert.deepEqual(f.sends.map(entry => entry.event.kind === 'menuAction' ? entry.event.clickType : entry.event.kind), Array.from({ length: 32 }, (_, index) => index % 2 ? 'right-click' : 'left-click'))
  native.click(prepared.generation, row.eventId, 'left-click'); assert.equal(f.sends.length, 32)
  const mismatch: UserRaycastMessage = { type: 'outcome', extensionId: 'fixture', sessionId: 'wrong', revision: 7, eventId: 'action-1' }
  for (let index = 0; index < 32; index++) f.controller.accept(owner, { ...mismatch, sessionId: 'session-new', revision: 7, eventId: 'action-2' })
  native.click(prepared.generation, row.eventId, 'left-click'); assert.equal(f.sends.length, 32)
  for (let index = 0; index < 32; index++) f.controller.accept(owner, { ...mismatch, sessionId: 'session-new', revision: 7, eventId: 'action-1' })
  native.click(prepared.generation, row.eventId, 'left-click'); assert.equal(f.sends.length, 33)
  gate.resolve(); f.controller.close()
})

test('a null fresh render revokes prepared clicks and retires the native handle', () => {
  const f = fixture(), gate = Promise.withResolvers<void>(), root = menu([section('Tools', item('Run', 'action-0', { shortcut: shortcut('r') }))])
  f.accept(f.owner, 'session-old', 0, root); f.suspend('session-old', gate.promise)
  const native = f.natives[0]!, prepared = native.snapshots.at(-1)!, row = prepared.rows[1]
  native.tracking(true); native.click(prepared.generation, row.eventId, 'left-click'); f.openings[0]!.commit()
  f.accept({ webContentsId: 88 }, 'session-new', 4, node('root'))
  assert.equal(native.closes, 1); assert.equal(f.openings[0]!.signal.aborted, true); assert.deepEqual(f.sends, [])
  native.click(prepared.generation, row.eventId, 'right-click'); native.tracking(true); assert.deepEqual(f.sends, [])
  gate.resolve()
})

test('a changed-while-open hint survives closure until a later opening can actually show it', () => {
  const f = fixture(), gate = Promise.withResolvers<void>()
  f.accept(f.owner, 'session-old', 0, menu([item('Run', 'action-0')]))
  f.suspend('session-old', gate.promise)
  const native = f.natives[0]!, prepared = native.snapshots.at(-1)!
  native.tracking(true); native.click(prepared.generation, prepared.rows[0].eventId, 'left-click'); f.openings[0]!.commit()
  f.accept({ webContentsId: 59 }, 'session-new', 0, menu([item('Changed', 'action-1')]))
  assert.equal(native.snapshots.at(-1)!.rows[0].title, 'Reopen the Menu')
  native.tracking(false)
  assert.equal(native.snapshots.at(-1)!.rows[0].title, 'Reopen the Menu', 'An update deferred by AppKit during tracking must survive the closing notification')
  native.tracking(true); assert.equal(native.snapshots.at(-1)!.rows[0].title, 'Reopen the Menu')
  native.tracking(false); assert.equal(native.snapshots.at(-1)!.rows[0].title, 'Changed')
  assert.deepEqual(f.sends, []); gate.resolve(); f.controller.close()
})
