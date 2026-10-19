import assert from 'node:assert/strict'
import { test } from 'node:test'
import { canonicalUserRaycastSVG, prepareUserRaycastSVG, type UserRaycastSVGElement } from '../src/user-raycast-svg.ts'

const data = (source: string): string => `data:image/svg+xml;base64,${Buffer.from(source).toString('base64')}`

test('passive SVG preparation preserves a frozen document and canonical bytes from the same admission', () => {
  const source = data('<svg width="24" height="24"><defs><path id="shape" d="M0 0L1 1"/></defs><use href="#shape"/><text>Hi &amp; 界</text></svg>')
  const document = prepareUserRaycastSVG(source)
  assert.equal(document.source, canonicalUserRaycastSVG(source))
  assert.deepEqual(document.root, {
    tag: 'svg', attrs: { width: '24', height: '24', xmlns: 'http://www.w3.org/2000/svg' }, children: [
      { tag: 'defs', attrs: {}, children: [{ tag: 'path', attrs: { id: 'shape', d: 'M0 0L1 1' }, children: [] }] },
      { tag: 'use', attrs: { href: '#shape' }, children: [] },
      { tag: 'text', attrs: {}, children: ['Hi & 界'] },
    ],
  })
  const frozen = (node: UserRaycastSVGElement): void => {
    assert.ok(Object.isFrozen(node) && Object.isFrozen(node.attrs) && Object.isFrozen(node.children))
    node.children.forEach(child => { if (typeof child !== 'string') frozen(child) })
  }
  assert.ok(Object.isFrozen(document)); frozen(document.root)
})
