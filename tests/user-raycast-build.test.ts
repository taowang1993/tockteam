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
    assert.deepEqual(inventory.map((entry: { name: string; version: string }) => `${entry.name}@${entry.version}`).sort(), ['@nodable/entities@2.1.1', 'color@4.2.3', 'color-convert@2.0.1', 'color-name@1.1.4', 'color-string@1.9.1', 'fast-xml-builder@1.2.0', 'fast-xml-parser@5.7.0', 'is-arrayish@0.3.4', 'lucide@0.473.0', 'path-expression-matcher@1.5.0', 'simple-swizzle@0.2.4', 'strnum@2.2.3'].sort())
    for (const entry of inventory) {
      const notice = readFileSync(join(folder, entry.file), 'utf8')
      if (entry.name === 'lucide') {
        assert.match(notice, /^ISC License\n/)
        assert.match(notice, /Permission to use, copy, modify, and\/or distribute this software/)
        assert.equal(notice, readFileSync(entry.source, 'utf8'))
      } else assert.match(notice, /Permission is hereby granted/)
      if (entry.supplemental) { assert.equal(entry.name, '@nodable/entities'); assert.match(notice, /Supplemental.*Not an Upstream License File/); assert.match(notice, /Amit Gupta/) }
      else if (entry.name !== 'lucide') assert.equal(notice, readFileSync(entry.source, 'utf8'))
    }
    assert.equal(readFileSync(join(folder, 'raycast-builtin-image-provenance.json'), 'utf8'), readFileSync(new URL('../assets/raycast/builtin-image-provenance.json', import.meta.url), 'utf8'))
    assert.equal(readdirSync(folder).length, 14)
    const child = readFileSync(join(root, 'child.mjs'), 'utf8')
    for (const name of inventory.map((entry: { name: string }) => entry.name)) assert.doesNotMatch(child, new RegExp(`(?:from |import\\(|require\\()["']${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`))
  } finally { rmSync(root, { recursive: true, force: true }) }
})
