import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test, { type TestContext } from 'node:test'
import { createUserRaycastSavedTextActions } from '../src/launcher-user-raycast-saved-text-actions.ts'
import type { UserRaycastSavedTextAction, UserRaycastSavedTextActionRemoval } from '../src/user-raycast-saved-text-actions-contract.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const firstId = 'legacy', secondId = 'a'.repeat(64), thirdId = 'b'.repeat(64)
const initialActions = [
  { installationId: firstId, command: 'search', title: 'Search One', extensionTitle: 'Extension One', available: false },
  { installationId: secondId, command: 'search', title: 'Search Two', extensionTitle: 'Extension Two', available: true },
  { installationId: thirdId, command: 'translate', title: 'Translate', extensionTitle: 'Extension Three', available: false },
] as const
const status = (actions: readonly UserRaycastSavedTextAction[] = initialActions, overrides: Record<string, unknown> = {}): UserRaycastStatus => ({
  digest: 'a'.repeat(64), installed: true, enabled: false, hasPrevious: false, selectedId: firstId, savedTextActions: actions, ...overrides,
} as UserRaycastStatus)
const flush = async () => { for (let i = 0; i < 4; i++) await new Promise<void>(resolve => setImmediate(resolve)) }

function fixture(t: TestContext, onRemove: (request: UserRaycastSavedTextActionRemoval) => Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body><button id="outside">Outside</button></body></html>')
  const document = dom.window.document as Document
  const removals: UserRaycastSavedTextActionRemoval[] = [], reloads: number[] = []
  const controls = createUserRaycastSavedTextActions(document, request => { removals.push(request); return onRemove(request) }, () => reloads.push(1))
  document.body.append(controls.element)
  controls.update(status(), false)
  t.after(() => { controls.dispose(); dom.window.close() })
  const rows = () => [...document.querySelectorAll<HTMLLIElement>('ul li')]
  const buttons = () => [...document.querySelectorAll<HTMLButtonElement>('ul li button')]
  const reload = () => [...document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Reload Details')!
  return { dom, document, controls, removals, reloads, rows, buttons, reload }
}

test('removal sends the exact ordered choices across installations and blocks duplicate clicks', async t => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(t, () => gate.promise)
  assert.equal(f.controls.element.getAttribute('aria-label'), 'Saved Text Actions')
  assert.equal(f.document.querySelectorAll('li').length, 3)
  assert.equal(f.document.querySelectorAll('li')[1]?.querySelector('span')?.textContent, 'Search Two')
  assert.equal(f.rows()[1]?.querySelectorAll('span')[2]?.hasAttribute('hidden'), true)
  assert.equal(f.rows()[0]?.querySelectorAll('span')[2]?.hasAttribute('hidden'), false)

  const second = f.buttons()[1]!
  second.click(); second.click()
  await flush()
  assert.deepEqual(f.removals, [{ installationId: secondId, command: 'search', previousChoices: [
    { installationId: firstId, command: 'search' },
    { installationId: secondId, command: 'search' },
    { installationId: thirdId, command: 'translate' },
  ] }])
  assert.equal(f.buttons().length, 3)
  assert.ok(f.buttons().every(button => button.disabled), 'all removal controls are blocked while one removal is pending')
  gate.resolve(); await flush()
  assert.deepEqual(f.rows().map(row => row.querySelector('span')?.textContent), ['Search One', 'Translate'])
})

test('failed removal retains the saved choice and shows only generic recovery text', async t => {
  const f = fixture(t, async () => { throw Error('/private/storage/path') })
  f.buttons()[0]!.click()
  await flush()
  assert.equal(f.rows().length, 3)
  assert.equal(f.document.querySelectorAll('[role="alert"]')[1]?.textContent, 'Reload the extension details to confirm whether the saved action was removed.')
  assert.doesNotMatch(f.document.body.textContent ?? '', /private|storage\/path/i)
  assert.equal(f.buttons().every(button => !button.disabled), true)
  f.reload().click()
  assert.deepEqual(f.reloads, [1])
})

test('changed ordered choices before deferred dispatch cancel, while matching choices accept refreshed names', async t => {
  const changed = fixture(t)
  changed.buttons()[0]!.click()
  changed.controls.update(status([...initialActions].reverse()), false)
  await flush()
  assert.deepEqual(changed.removals, [])

  const gate = Promise.withResolvers<void>()
  const matching = fixture(t, () => gate.promise)
  matching.buttons()[1]!.click()
  matching.controls.update(status(initialActions.map(action => ({ ...action, title: `Updated ${action.title}`, extensionTitle: `Updated ${action.extensionTitle}` })), { selectedId: thirdId, digest: 'c'.repeat(64) }), false)
  assert.equal(matching.rows()[1]?.querySelector('span')?.textContent, 'Updated Search Two')
  await flush()
  assert.equal(matching.removals.length, 1)
  assert.equal(matching.removals[0]?.installationId, secondId)
  gate.resolve(); await flush()
  assert.equal(matching.rows()[0]?.querySelector('span')?.textContent, 'Updated Search One')
})

test('metadata errors before dispatch withhold removal, but do not cancel a removal already started', async t => {
  const before = fixture(t)
  before.buttons()[0]!.click()
  before.controls.update(status([], { savedTextActions: undefined, savedTextActionError: 'Choices could not be read.' }), false)
  await flush()
  assert.deepEqual(before.removals, [])
  assert.equal(before.document.querySelector('ul')?.hidden, true)
  assert.equal(before.document.querySelector('[role="alert"]')?.textContent, 'Choices could not be read.')

  const gate = Promise.withResolvers<void>()
  const started = fixture(t, () => gate.promise)
  started.buttons()[0]!.click()
  await flush()
  assert.equal(started.removals.length, 1)
  started.controls.update(status([], { savedTextActions: undefined, savedTextActionError: 'Choices temporarily unavailable.' }), false)
  gate.resolve(); await flush()
  assert.equal(started.rows().length, 2, 'the started removal settles even while the metadata list is hidden')
  assert.equal(started.document.querySelector('ul')?.hidden, true)
})

test('newer confirmed choices are not overwritten by an older removal reply', async t => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(t, () => gate.promise)
  f.buttons()[1]!.click()
  await flush()
  const newer = [initialActions[0]!, initialActions[2]!, { installationId: 'c'.repeat(64), command: 'launch', title: 'New Action', extensionTitle: 'New Extension', available: true }]
  f.controls.update(status(newer), false)
  gate.resolve(); await flush()
  assert.deepEqual(f.rows().map(row => row.querySelector('span')?.textContent), ['Search One', 'Translate', 'New Action'])
})

test('blocked, detached and disposed controls cannot dispatch removal or reload', async t => {
  const f = fixture(t)
  f.controls.update(status(), true)
  f.buttons()[0]!.click()
  f.reload().click()
  assert.deepEqual(f.removals, [])
  assert.deepEqual(f.reloads, [])

  f.controls.update(status(), false)
  const detached = f.buttons()[0]!
  f.controls.element.remove(); detached.click()
  assert.deepEqual(f.removals, [])
  f.document.body.append(f.controls.element)
  const stale = f.buttons()[0]!
  const reload = f.reload()
  f.controls.dispose()
  stale.click(); reload.click()
  await flush()
  assert.deepEqual(f.removals, [])
  assert.deepEqual(f.reloads, [])
})

test('successful removal advances focus through remaining actions and then to the heading', async t => {
  const f = fixture(t)
  const first = f.buttons()[0]!
  first.focus(); first.click(); await flush()
  assert.equal(f.rows().length, 2)
  assert.equal(f.document.activeElement, f.buttons()[0], 'focus moves to the next remaining saved action')

  while (f.buttons().length) {
    const button = f.buttons()[0]!
    button.focus(); button.click(); await flush()
  }
  assert.equal(f.document.activeElement, f.document.querySelector('h3'), 'focus moves to the heading when no saved actions remain')
})

test('removal completion does not steal focus from an unrelated control', async t => {
  const gate = Promise.withResolvers<void>()
  const f = fixture(t, () => gate.promise)
  f.buttons()[0]!.focus(); f.buttons()[0]!.click()
  await flush()
  const outside = f.document.querySelector<HTMLButtonElement>('#outside')!
  outside.focus()
  gate.resolve(); await flush()
  assert.equal(f.document.activeElement, outside)
})
