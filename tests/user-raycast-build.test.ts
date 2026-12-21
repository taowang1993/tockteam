import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { after, test } from 'node:test'
import { stop } from 'esbuild'
const { buildUserRaycast } = await import(new URL('../scripts/user-raycast-build.mjs', import.meta.url).href)
after(() => stop())

test('the private first-party runtime bundles XML, CommonMark and table dependencies and retains exact or labeled supplemental notices', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-user-raycast-notices.noindex-'))
  try {
    const noticeSources = await buildUserRaycast(root)
    const child = readFileSync(join(root, 'child.mjs'), 'utf8')
    assert.equal(/(?:from |import\(|require\()["']mdast-util-from-markdown["']/.test(child), false, 'The private child must carry its CommonMark parser without resolving extension packages')
    const folder = join(root, 'third-party-notices')
    const inventory = JSON.parse(readFileSync(join(folder, 'inventory.json'), 'utf8'))
    assert.deepEqual(inventory.map((entry: { name: string; version: string }) => `${entry.name}@${entry.version}`).sort(), [
      '@nodable/entities@2.1.1', 'color@4.2.3', 'color-convert@2.0.1', 'color-name@1.1.4', 'color-string@1.9.1', 'fast-xml-builder@1.2.0', 'fast-xml-parser@5.7.0', 'is-arrayish@0.3.4', 'lucide@0.473.0', 'path-expression-matcher@1.5.0', 'simple-swizzle@0.2.4', 'strnum@2.2.3',
      'character-entities@2.0.2', 'decode-named-character-reference@1.3.0', 'mdast-util-from-markdown@2.0.3', 'mdast-util-to-string@4.0.0', 'micromark@4.0.2', 'micromark-core-commonmark@2.0.3',
      'micromark-factory-destination@2.0.1', 'micromark-factory-label@2.0.1', 'micromark-factory-space@2.0.1', 'micromark-factory-title@2.0.1', 'micromark-factory-whitespace@2.0.1',
      'micromark-util-character@2.1.1', 'micromark-util-chunked@2.0.1', 'micromark-util-classify-character@2.0.1', 'micromark-util-combine-extensions@2.0.1', 'micromark-util-decode-numeric-character-reference@2.0.2', 'micromark-util-decode-string@2.0.1', 'micromark-util-encode@2.0.1', 'micromark-util-html-tag-name@2.0.1', 'micromark-util-normalize-identifier@2.0.1', 'micromark-util-resolve-all@2.0.1', 'micromark-util-sanitize-uri@2.0.1', 'micromark-util-subtokenize@2.1.0', 'unist-util-stringify-position@4.0.0',
      'devlop@1.1.0', 'longest-streak@3.1.0', 'markdown-table@3.0.4', 'mdast-util-gfm-table@2.0.0', 'mdast-util-phrasing@4.1.0', 'mdast-util-to-markdown@2.1.2', 'micromark-extension-gfm-table@2.1.1', 'unist-util-is@6.0.1', 'unist-util-visit-parents@6.0.2', 'unist-util-visit@5.1.0', 'zwitch@2.0.4',
    ].sort())
    for (const entry of inventory) {
      const bytes = readFileSync(join(folder, entry.file))
      const notice = bytes.toString('utf8')
      if (entry.supplemental) {
        assert.equal(entry.name, '@nodable/entities')
        assert.match(notice, /Supplemental.*Not an Upstream License File/)
        assert.match(notice, /Amit Gupta/)
        assert.equal(entry.source, undefined)
        assert.equal(noticeSources.has(entry.file), false)
      } else {
        const source = noticeSources.get(entry.file)
        assert.ok(source)
        assert.equal(entry.source, basename(source), 'Packaged notices must omit local build paths')
        assert.deepEqual(bytes, readFileSync(source))
      }
      if (entry.name === 'lucide') {
        assert.match(notice, /^ISC License\n/)
        assert.match(notice, /Permission to use, copy, modify, and\/or distribute this software/)
      } else assert.match(notice, /Permission is hereby granted/)
    }
    assert.equal(readFileSync(join(folder, 'raycast-builtin-image-provenance.json'), 'utf8'), readFileSync(new URL('../assets/raycast/builtin-image-provenance.json', import.meta.url), 'utf8'))
    assert.equal(readdirSync(folder).length, 49)
    for (const name of inventory.map((entry: { name: string }) => entry.name)) assert.doesNotMatch(child, new RegExp(`(?:from |import\\(|require\\()["']${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["']`))
  } finally { rmSync(root, { recursive: true, force: true }); t.diagnostic(`Removed private runtime notice root: ${root}`) }
})
