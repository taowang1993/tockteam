import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { UserRaycastFieldNode as Node } from '../src/launcher-user-raycast-fields.ts'
import { action, actionPanelFixture, detail, flush, panel } from './fixtures/user-raycast-action-panel.ts'

const submenu = (...children: Node[]): Node => ({ type: 'raycast-action-submenu', props: {
  title: 'More Tools', submenuEventId: 'submenu-0', filtering: true, keepSectionOrder: false,
  searchable: false, hasOnOpen: false, throttle: false, isLoading: false, autoFocus: false, shortcut: 'null',
}, children })

test('nested submenu actions stay out of Detail, Form, List, and Grid primary actions', async t => {
  const commands = () => [submenu(action('nested', 'Nested Action')), action('primary', 'Primary Action')]
  const surfaces: Array<[string, () => Node]> = [
    ['Detail', () => detail(...commands())],
    ['Form', () => ({ type: 'raycast-form', props: { formId: 'form' }, children: [panel(...commands())] })],
    ...(['list', 'grid'] as const).map(type => [type, () => ({ type: `raycast-${type}`, props: { selectedItemId: 'current' }, children: [
      { type: `raycast-${type}-item`, props: { id: 'current', title: 'Current Item' }, children: [panel(...commands())] },
    ] })] as [string, () => Node]),
  ]
  for (const [name, content] of surfaces) await t.test(name, async subtest => {
    const f = await actionPanelFixture(subtest, content())
    assert.equal(f.view.element.querySelector('[data-user-raycast-action="nested"]'), null, 'A child action has no footer or primary-action control before its submenu opens')
    const primary = f.view.element.querySelector<HTMLButtonElement>('[data-user-raycast-action="primary"]')!
    assert.ok(primary)
    primary.click(); await flush()
    assert.deepEqual(f.events.map(event => event.eventId), ['primary'])
  })
})
