import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buildTailwindCss } from '../scripts/tailwind.mjs'

test('the shipped stylesheet includes the Toast helper and gates its loading motion on the user preference', async () => {
  let scanned = false
  const css = await buildTailwindCss(undefined, undefined, event => {
    if (event.kind === 'scanner') scanned = event.files.some(path => path.endsWith('/src/user-raycast-toast-renderer.ts'))
  })
  assert.ok(css.includes('.motion-safe\\:animate-spin'), 'the loading indicator must have a compiled animation utility')
  assert.equal(scanned, true, 'the actual Toast helper must participate in the production stylesheet scan')
  const index = css.indexOf('.motion-safe\\:animate-spin')
  assert.match(css.slice(Math.max(0, index - 160), index + 200), /prefers-reduced-motion:no-preference/)
  assert.ok(css.includes('.border-r-transparent'), 'the spinner has a visible open ring')
})
