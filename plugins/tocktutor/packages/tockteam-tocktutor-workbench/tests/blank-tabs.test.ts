import assert from 'node:assert/strict'
import test from 'node:test'
import * as tabs from '../src/session.ts'

test('blank tabs have separate identities, persist, and fill only the selected blank', () => {
  const original = tabs.openNoteTab(tabs.createWorkbenchSession('route'), 'group-1', 'One.md')
  const first = tabs.openBlankTab(original, 'group-1')
  const second = tabs.openBlankTab(first, 'group-1')
  const group = second.groups[0]!
  assert.deepEqual(group.tabs.map(tab => tab.path), ['One.md', null, null])
  assert.equal(new Set(group.tabs.map(tab => tab.id)).size, 3)
  assert.equal(group.tabs.at(-1)!.dirty, false)
  assert.deepEqual(tabs.hydrateWorkbenchSession(JSON.parse(JSON.stringify(second))), second)
  const filled = tabs.openNoteTab(second, 'group-1', 'Two.md', { replaceActive: true })
  assert.deepEqual(filled.groups[0]!.tabs.map(tab => tab.path), ['One.md', null, 'Two.md'])
  assert.equal(filled.groups[0]!.activeTabId, group.activeTabId)
  assert.deepEqual(original.groups[0]!.tabs.map(tab => tab.path), ['One.md'])
})

test('blank-tab activation, reordering and closing target identity, not a null path', () => {
  let session = tabs.openBlankTab(tabs.openBlankTab(tabs.createWorkbenchSession('route'), 'group-1'), 'group-1')
  const [first, second] = session.groups[0]!.tabs
  session = tabs.setActiveNoteTab(session, 'group-1', null, first!.id)
  assert.equal(session.groups[0]!.activeTabId, first!.id)
  session = tabs.moveNoteTab(session, 'group-1', '', 1, first!.id)
  assert.deepEqual(session.groups[0]!.tabs.map(tab => tab.id), [second!.id, first!.id])
  const ignored = tabs.closeNoteTab(session, 'group-1', '', 'missing')
  assert.equal(ignored.closed, null)
  const closed = tabs.closeNoteTab(session, 'group-1', '', first!.id)
  assert.equal(closed.closed!.id, first!.id)
  assert.equal(closed.session.groups[0]!.activeTabId, second!.id)
  assert.equal(tabs.openLinkedPane(session, 'group-1', 'backlinks').session.groups.length, 1)
})

