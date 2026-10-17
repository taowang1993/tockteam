import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { buildTailwindCss } from '../scripts/tailwind.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))

test('style observations are detached from the scanner and cannot change the stylesheet', async () => {
  const sources = [{ base: root, negated: false, pattern: 'src/splash.html' }]
  const baseline = await buildTailwindCss(root, sources)
  let observed = false
  const css = await buildTailwindCss(root, sources, event => {
    if (event.kind !== 'scanner') return
    observed = true
    assert.deepEqual(event.sources, sources)
    const source = event.sources[0]
    assert.ok(source)
    source.pattern = 'must-not-affect-the-scanner'
    event.sources.length = 0
    event.files.length = 0
  })
  assert.equal(observed, true)
  assert.equal(css, baseline)
  assert.equal(sources[0]?.pattern, 'src/splash.html')
})

test('a refused style observation stops the build instead of returning unrecorded CSS', async () => {
  await assert.rejects(buildTailwindCss(root, [], () => {
    throw new Error('Style input refused by observer')
  }), /Style input refused by observer/u)
})
