import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
// @ts-expect-error Private scene helper is JavaScript.
import { readImageProofFrames } from '../scripts/raycast-image-proof-scene.mjs'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')

test('Action icon capture rejects an unrelated top overlay', () => {
  const dom = new JSDOM('<section role="dialog"><div role="listbox"><button role="option"><span data-slot="action-icon" aria-hidden="true"><span data-grid-image-light><img src="data:image/png;base64,iVBORw0KGgo="></span></span></button></div></section><div id="overlay"></div>')
  const document = dom.window.document
  const dialog = document.querySelector('[role="dialog"]')!
  const results = document.querySelector('[role="listbox"]')!
  const icon = document.querySelector('[data-grid-image-light]')!
  const image = icon.querySelector('img')!
  const overlay = document.querySelector('#overlay')!
  const bounds = (x: number, y: number, width: number, height: number): DOMRect => ({
    x, y, width, height, top: y, right: x + width, bottom: y + height, left: x, toJSON: () => ({}),
  } as DOMRect)
  Object.defineProperty(dialog, 'getBoundingClientRect', { value: () => bounds(0, 0, 400, 360) })
  Object.defineProperty(results, 'getBoundingClientRect', { value: () => bounds(0, 0, 400, 300) })
  Object.defineProperty(icon, 'getBoundingClientRect', { value: () => bounds(12, 16, 16, 16) })
  let hits: Element[] = [overlay, image]
  Object.defineProperty(document, 'elementsFromPoint', { value: () => hits })

  const specification = { name: 'Overlay Fixture', selector: '[data-grid-image-light]', mustBeVisible: true, source: 'data:image/png;base64,iVBORw0KGgo=' }
  assert.throws(() => readImageProofFrames([specification], document), /occluded in the screenshot viewport/u)
  hits = [image, overlay]
  assert.equal(readImageProofFrames([specification], document)[0].name, 'Overlay Fixture')
  hits = [icon, overlay]
  assert.equal(readImageProofFrames([specification], document)[0].name, 'Overlay Fixture')
  dom.window.close()
})
