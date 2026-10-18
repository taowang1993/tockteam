import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastMenuTree } from '../src/user-raycast-menu.ts'
const node = (type: string, props: Record<string, unknown> = {}, children: unknown[] = []) => ({ type, props, children })
const item = (props: Record<string, unknown> = {}) => node('raycast-menu-item', { title: 'Item', ...props })
const menu = (children: unknown[] = [], props: Record<string, unknown> = {}) => node('root', {}, [node('raycast-menu-bar', props, children)])

test('menu presentation keeps exact bounded text, row, nesting and metadata byte budgets', () => {
  assert.equal(isUserRaycastMenuTree(menu([item({ title: 'é'.repeat(256) })])), true)
  assert.equal(isUserRaycastMenuTree(menu([item({ title: 'é'.repeat(257) })])), false)
  assert.equal(isUserRaycastMenuTree(menu(Array.from({ length: 256 }, () => item()))), true)
  assert.equal(isUserRaycastMenuTree(menu(Array.from({ length: 257 }, () => item()))), false)
  let nested = item(); for (let i = 0; i < 8; i++) nested = node('raycast-menu-submenu', { title: 'More' }, [nested])
  assert.equal(isUserRaycastMenuTree(menu([nested])), true)
  assert.equal(isUserRaycastMenuTree(menu([node('raycast-menu-submenu', { title: 'Too Deep' }, [nested])])), false)
  assert.equal(isUserRaycastMenuTree(menu(Array.from({ length: 16 }, () => item({ title: '', tooltip: 'x'.repeat(4096) })))), true)
  assert.equal(isUserRaycastMenuTree(menu(Array.from({ length: 17 }, () => item({ title: '', tooltip: 'x'.repeat(4096) })))), false)
  assert.equal(isUserRaycastMenuTree(node('root')), true, 'A null render removes presentation, not installation')
})

test('menu presentation refuses accessors, sparse children, duplicate handles and executable/native-authority properties', () => {
  const sparse = new Array(1)
  assert.equal(isUserRaycastMenuTree(menu(sparse)), false)
  assert.equal(isUserRaycastMenuTree(menu([item({ actionEventId: 'action-0' }), item({ actionEventId: 'action-0' })])), false)
  for (const props of [{ role: 'quit' }, { onAction: () => {} }, { enabled: true }, { shortcut: 'not json' }, { shortcut: '"execute"' }, { title: 'Bad\0Title' }]) assert.equal(isUserRaycastMenuTree(menu([item(props)])), false)
  let reads = 0; const props = { title: 'Item' }; Object.defineProperty(props, 'icon', { enumerable: true, get: () => { reads++; return '/private/not-authority' } })
  assert.equal(isUserRaycastMenuTree(menu([node('raycast-menu-item', props)])), false); assert.equal(reads, 0)
  assert.equal(isUserRaycastMenuTree(node('root', {}, [node('raycast-menu-bar'), node('raycast-menu-bar')])), false)
})
