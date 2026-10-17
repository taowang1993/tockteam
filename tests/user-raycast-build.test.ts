import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
const { buildUserRaycast } = await import(new URL('../scripts/user-raycast-build.mjs', import.meta.url).href)

test('the private first-party SVG runtime bundles its XML dependencies and retains their exact or labeled supplemental notices', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-notices.noindex-'))
  try {
    await buildUserRaycast(root)
    const folder = join(root, 'third-party-notices')
    const inventory = JSON.parse(readFileSync(join(folder, 'inventory.json'), 'utf8'))
    assert.deepEqual(inventory.map((entry: { name: string }) => entry.name).sort(), ['@nodable/entities', 'fast-xml-builder', 'fast-xml-parser', 'path-expression-matcher', 'strnum'].sort())
    for (const entry of inventory) {
      const notice = readFileSync(join(folder, entry.file), 'utf8')
      assert.match(notice, /Permission is hereby granted/)
      if (entry.supplemental) { assert.equal(entry.name, '@nodable/entities'); assert.match(notice, /Supplemental.*Not an Upstream License File/); assert.match(notice, /Amit Gupta/) }
      else assert.equal(notice, readFileSync(entry.source, 'utf8'))
    }
    assert.equal(readdirSync(folder).length, 6)
    const child = readFileSync(join(root, 'child.mjs'), 'utf8')
    for (const name of inventory.map((entry: { name: string }) => entry.name)) assert.doesNotMatch(child, new RegExp(`(?:from |import\\(|require\\()["']${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`))
  } finally { rmSync(root, { recursive: true, force: true }) }
})
