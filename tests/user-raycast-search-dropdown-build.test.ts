import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, matchesGlob, resolve } from 'node:path'
import { test } from 'node:test'
import { buildTailwindCss } from '../scripts/tailwind.mjs'

test('the shared stylesheet discovers the collection field source without private preview additions', () => {
  const root = resolve(import.meta.dirname, '..'), renderer = resolve(root, 'src/user-raycast-renderer.ts'), stylesheet = resolve(root, 'plugins/skins/src/client/tailwind.css')
  const fieldImport = readFileSync(renderer, 'utf8').match(/from '([^']*raycast-fields\.ts)'/)
  assert.ok(fieldImport)
  const field = resolve(dirname(renderer), fieldImport[1]!), sources = [...readFileSync(stylesheet, 'utf8').matchAll(/@source '([^']+)';/g)]
  assert.ok(sources.some(match => matchesGlob(field, resolve(dirname(stylesheet), match[1]!))), 'The shared source registry must cover the browser field owner')
})

test('production launcher CSS includes the shared field and search-accessory controls', async () => {
  const root = resolve(import.meta.dirname, '..'), source = readFileSync(resolve(root, 'scripts/build.mjs'), 'utf8')
  const config = source.slice(source.indexOf('const launcherTailwindCss ='), source.indexOf('const tailwindDefine ='))
  const inputs = [...config.matchAll(/pattern: '([^']+)'/g)].map(match => ({ base: root, pattern: match[1]!, negated: false }))
  assert.ok(inputs.length > 0)
  const css = await buildTailwindCss(root, inputs)
  for (const selector of ['.shadow-md', '.z-50']) assert.ok(css.includes(selector), `Production CSS must discover field control ${selector}`)
})
