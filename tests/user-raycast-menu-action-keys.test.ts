import assert from 'node:assert/strict'
import { test } from 'node:test'
import { userRaycastMenuActionKeys } from '../src/user-raycast-menu-action-keys.ts'

const node = (type: string, props: Record<string, unknown> = {}, children: unknown[] = []) => ({ type, props, children })
const item = (title: string, eventId?: string, props: Record<string, unknown> = {}) => node('raycast-menu-item', {
  title, ...props, ...(eventId === undefined ? {} : { actionEventId: eventId }),
})
const menu = (children: unknown[], props: Record<string, unknown> = {}) => node('root', {}, [node('raycast-menu-bar', { title: 'Menu', ...props }, children)])
const keyFor = (root: unknown, id = 'action-0') => {
  const key = userRaycastMenuActionKeys(root).get(id)
  assert.match(key ?? '', /^[a-f0-9]{64}$/)
  return key
}

test('keys are semantic, callback-independent, normalized, and exclude presentation-only text', () => {
  const make = (eventId: string, options: { section?: string; title?: string; shortcut?: string; button?: string; subtitle?: string } = {}) => menu([
    node('raycast-menu-section', { title: options.section ?? 'Tools 李' }, [item(options.title ?? 'Open 文', eventId, {
      shortcut: options.shortcut ?? JSON.stringify({ modifiers: ['cmd'], key: 'O' }), subtitle: options.subtitle ?? 'Caption A', tooltip: 'Help A', icon: 'Circle',
    })]),
  ], { title: options.button ?? 'Button A', tooltip: 'Button Help', icon: 'Moon', isLoading: false })
  const original = keyFor(make('action-0'))
  assert.match(original ?? '', /^[a-f0-9]{64}$/)
  assert.equal(keyFor(make('action-91', { button: 'Other Button', subtitle: 'Other Caption', shortcut: JSON.stringify({ modifiers: ['windows'], key: 'o' }) }), 'action-91'), original)
  assert.notEqual(keyFor(make('action-1', { section: 'Other Section' }), 'action-1'), original)
  assert.notEqual(keyFor(make('action-1', { title: 'Other Action' }), 'action-1'), original)
  assert.notEqual(keyFor(make('action-1', { shortcut: JSON.stringify({ modifiers: ['cmd', 'shift'], key: 'o' }) }), 'action-1'), original)
})

test('prepared matches respect the fallback name of an untitled action, parent or alternate primary', () => {
  const unnamed = (tooltip: string, subtitle = '') => item(' ', 'action-0', { icon: 'Circle', tooltip, subtitle })
  const original = keyFor(menu([unnamed('Open')]))
  assert.equal(original, keyFor(menu([unnamed('  Open  ')])))
  assert.notEqual(original, keyFor(menu([unnamed('Close')])))
  assert.notEqual(original, keyFor(menu([unnamed('')])))
  assert.notEqual(keyFor(menu([unnamed('', 'Open')])), keyFor(menu([unnamed('', 'Close')])))
  assert.equal(keyFor(menu([unnamed('Help A', 'Open')])), keyFor(menu([unnamed('Help B', 'Open')])))

  const nested = (tooltip: string) => menu([node('raycast-menu-submenu', { title: '', tooltip }, [item('Run', 'action-0')])])
  assert.notEqual(keyFor(nested('Projects')), keyFor(nested('Tasks')))
  const paired = (tooltip: string) => menu([unnamed(tooltip), item('Alternate', 'action-1', { isAlternate: true })])
  assert.notEqual(keyFor(paired('Open'), 'action-1'), keyFor(paired('Close'), 'action-1'))
  assert.equal(userRaycastMenuActionKeys(menu([unnamed('Open'), item(' ', undefined, { tooltip: 'Close' })])).size, 0)
})

test('complete section and submenu paths distinguish otherwise identical actions', () => {
  const nested = (section: string, submenu: string, container = 'raycast-menu-submenu') => menu([
    node('raycast-menu-section', { title: section }, [node(container, { title: submenu }, [item('Open', 'action-0')])]),
  ])
  const original = keyFor(nested('Projects', 'Recent'))
  assert.match(original ?? '', /^[a-f0-9]{64}$/)
  assert.notEqual(keyFor(nested('Personal', 'Recent')), original)
  assert.notEqual(keyFor(nested('Projects', 'Pinned')), original)
  assert.notEqual(keyFor(nested('Projects', 'Recent', 'raycast-menu-section')), original)
  assert.deepEqual(userRaycastMenuActionKeys(menu([])), new Map())
  assert.deepEqual(userRaycastMenuActionKeys(node('root')), new Map())
})

test('duplicate semantic rows and ambiguous or orphan alternates receive no keys', () => {
  const duplicate = menu([item('Open', 'action-0'), item('Open')])
  assert.equal(userRaycastMenuActionKeys(duplicate).has('action-0'), false, 'A static duplicate also makes the action ambiguous')
  const twoActions = menu([item('Open', 'action-0'), item('Open', 'action-1')])
  assert.deepEqual([...userRaycastMenuActionKeys(twoActions).keys()], [])
  const orphan = menu([item('Alternate', 'action-2', { isAlternate: true })])
  assert.deepEqual([...userRaycastMenuActionKeys(orphan).keys()], [])
  const ambiguousPrimary = menu([item('Run', 'action-0'), item('Run'), item('Run Alternate', 'action-1', { isAlternate: true })])
  assert.equal(userRaycastMenuActionKeys(ambiguousPrimary).has('action-1'), false)
})

test('alternate keys include their unambiguous primary and separators or containers break pairing', () => {
  const paired = (primaryTitle: string, shortcut = JSON.stringify({ modifiers: ['cmd'], key: 'r' })) => menu([
    item(primaryTitle, 'action-0', { shortcut }), item('Alternate', 'action-1', { isAlternate: true }),
  ])
  const original = keyFor(paired('Run'), 'action-1')
  assert.match(original ?? '', /^[a-f0-9]{64}$/)
  assert.notEqual(keyFor(paired('Launch'), 'action-1'), original)
  assert.notEqual(keyFor(paired('Run', JSON.stringify({ modifiers: ['cmd', 'shift'], key: 'r' })), 'action-1'), original)
  for (const boundary of [
    node('raycast-menu-separator'),
    node('raycast-menu-section', { title: 'Group' }, [item('Spacer')]),
    node('raycast-menu-submenu', { title: 'More' }, [item('Spacer')]),
  ]) {
    const root = menu([item('Run'), boundary, item('Alternate', 'action-2', { isAlternate: true })])
    assert.equal(userRaycastMenuActionKeys(root).has('action-2'), false)
  }
})

test('malformed trees and shortcuts outside the admitted macOS vocabulary throw', () => {
  assert.throws(() => userRaycastMenuActionKeys(node('root', {}, [node('raycast-menu-bar', {}, [node('unknown', {}, [])])])), /menu|projection|tree/i)
  assert.throws(() => userRaycastMenuActionKeys(menu([item('Bad Shortcut', 'action-0', { shortcut: JSON.stringify({ modifiers: ['ctrl'], key: 'F13' }) })])), /shortcut/i)
})
