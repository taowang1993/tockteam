import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
function fixture(t: TestContext) {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document
  const view = createUserRaycastView(document, { onUserRaycastView: () => () => {},
    userRaycastState: async () => ({ digest: '', enabled: false, installed: false, hasPrevious: false }),
  } as unknown as LauncherPreloadBridge, () => {})
  t.after(() => { view.dispose(); dom.window.close() })
  document.body.append(view.element)
  const preview = document.querySelector<HTMLImageElement>('[aria-label="Extension Icon"] img')!
  assert.ok(preview)
  return { document, preview, media: createUserRaycastMediaQueries(document) }
}

test('only the original unused settings image is absent from global content image queries', t => {
  const { document, preview, media } = fixture(t)
  assert.equal(document.querySelector('img'), preview)
  assert.equal(media.querySelector('img,script,iframe,svg,style'), null)
  const content = document.createElement('img'); document.body.append(content)
  assert.equal(media.querySelector('img'), content)
  assert.deepEqual(media.querySelectorAll('img'), [content])
  const script = document.createElement('script'); document.body.append(script)
  assert.equal(media.querySelector('script'), script)
})

test('a lookalike or replacement preview cannot escape the image injection guard', t => {
  const { preview, media } = fixture(t)
  const lookalike = preview.cloneNode(true) as HTMLImageElement
  preview.parentElement!.append(lookalike)
  assert.equal(media.querySelector('img'), lookalike)
  preview.replaceWith(preview.cloneNode(true))
  assert.equal(media.querySelectorAll('img').length, 2)
})

test('an active, moved or modified original preview is no longer excluded from media guards', t => {
  const { document, preview, media } = fixture(t)
  for (const [name, value] of [['src', 'data:image/png;base64,AA=='], ['srcset', 'data:image/png;base64,AA=='], ['onerror', 'unexpected()']]) {
    preview.setAttribute(name!, value!)
    assert.equal(media.querySelector('img'), preview)
    preview.removeAttribute(name!)
  }
  preview.hidden = false; assert.equal(media.querySelector('img'), preview); preview.hidden = true
  preview.onload = () => {}; assert.equal(media.querySelector('img'), preview); preview.onload = null
  preview.onerror = () => {}; assert.equal(media.querySelector('img'), preview); preview.onerror = null
  document.body.append(preview); assert.equal(media.querySelector('img'), preview)
})
