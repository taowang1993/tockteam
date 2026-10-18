import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve('.agents/uiux/tocktutor')
const directory = 'latest-captures/2026-10-06'
const expected = [
  { name: 'command-palette.png', hash: '90650bc0fdc23429e67f836047f7d36ca86cc4d22b591ea1938d77bc639e3002', route: '/tocktutor/One.md', mode: 'Command Palette' },
  { name: 'empty-tab.png', hash: '82afbffae966c9fb45e34110397310aa24cbe419c99276e243e84ad18fe9aee9', route: '/tocktutor', mode: 'Empty New Tab' },
]
const section = (html: string, id: string): string => {
  const match = new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/section>`, 'u').exec(html)
  assert.ok(match, `${id} is present`)
  return match[1]!
}

test('replaces the existing palette preview without confusing New Tab with New Note', () => {
  const html = readFileSync(resolve(root, 'tocktutor.html'), 'utf8')
  assert.doesNotMatch(html, /Latest Screenshots|latest-screenshots/u)
  const palette = section(html, 'command-palette')
  assert.match(palette, /Surface 05/u)
  assert.ok(palette.includes(`href="${directory}/command-palette.png"`))
  assert.ok(palette.includes(`src="${directory}/command-palette.png"`))
  assert.doesNotMatch(palette, /screenshots\/tocktutor-command-palette\.png/u)
  assert.match(palette, /screenshots\/obsidian-command-palette\.png/u)
  assert.match(palette, /One\.md/u)
  assert.match(palette, /different note/u)
  const newNote = section(html, 'new-note')
  assert.match(newNote, /Surface 06/u)
  assert.match(newNote, /New Note Result/u)
  assert.match(newNote, /screenshots\/tocktutor-new-note\.png/u)
  assert.doesNotMatch(newNote, /empty-tab\.png|obsidian-empty-tab\.png/u)
  const proof = JSON.parse(readFileSync(resolve(root, 'content-alignment.json'), 'utf8'))
  const sources = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => match[1])
  assert.equal(new Set(sources).size, 67)
  assert.equal(proof.gallery.uniqueImageSources, 67)
  assert.ok(html.includes(proof.gallery.captureCountLabel))
  assert.equal(proof.gallery.totalCaptureAssetCount, 69)
  assert.deepEqual(proof.gallery.retainedNonInlineSources, ['screenshots/tocktutor-command-palette.png', 'screenshots/tocktutor-web-viewer-reader.png'])
  assert.equal(proof.gallery.allowlist.length, 62, 'All earlier physical assets remain intact')
  assert.equal(proof.tocktutorGalleryRefresh.publicationAllowlist.length, 33, 'Historical publication evidence is not rewritten')
})

test('adds a separate empty New Tab surface with real TockTutor and Obsidian previews', () => {
  const html = readFileSync(resolve(root, 'tocktutor.html'), 'utf8')
  const tab = section(html, 'new-tab')
  assert.match(html, /href="#new-tab"/u)
  assert.match(tab, /Surface 29/u)
  assert.match(tab, /<h2>New Tab<\/h2>/u)
  assert.match(tab, /not a newly created note/u)
  const sources = [...tab.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => match[1])
  assert.deepEqual(sources, [`${directory}/empty-tab.png`, `${directory}/obsidian-empty-tab.png`])
  const links = [...tab.matchAll(/<a class="screenshot-link" href="([^"]+)"/gu)].map(match => match[1])
  assert.deepEqual(links, sources)
  const proof = JSON.parse(readFileSync(resolve(root, directory, 'proof.json'), 'utf8'))
  const comparison = proof.newTabComparison
  assert.equal(comparison.sameFixture, true)
  assert.equal(comparison.noFileCreated, true)
  assert.equal(comparison.obsidian.activeFile, null)
  assert.equal(comparison.obsidian.viewType, 'empty')
  assert.equal(comparison.obsidian.bodyTheme, 'theme-dark')
  assert.deepEqual(comparison.obsidian.customCss, [])
  assert.deepEqual(comparison.obsidian.communityPlugins, [])
  assert.deepEqual(comparison.obsidian.geometry, [1512, 949, 2])
  assert.deepEqual(comparison.obsidian.errorsAtCapture, [])
  const png = readFileSync(resolve(root, directory, 'obsidian-empty-tab.png'))
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [3024, 1898])
  assert.equal(createHash('sha256').update(png).digest('hex'), comparison.obsidian.sha256)
  assert.equal(comparison.cleanup.stopped, true)
  assert.deepEqual(comparison.cleanup.remaining, [])
})

test('preserves the two original TockTutor masters and their partial capture limitations', () => {
  const proof = JSON.parse(readFileSync(resolve(root, directory, 'proof.json'), 'utf8'))
  assert.deepEqual(proof.publicationAllowlist, ['command-palette.png', 'empty-tab.png', 'obsidian-empty-tab.png'])
  assert.deepEqual(readdirSync(resolve(root, directory)).sort(), ['command-palette.png', 'empty-tab.png', 'obsidian-empty-tab.png', 'proof.json'])
  assert.equal(proof.status, 'partial')
  assert.equal(proof.humanVisualAcceptance, false)
  assert.equal(proof.stop.stopped, true)
  assert.deepEqual(proof.stop.remaining, [])
  assert.equal(proof.independentClosure.all32RecordedPidsAndRootGroupESRCH, true)
  assert.deepEqual(proof.independentClosure.remaining, [])
  assert.equal(proof.finalizationOverrunMs, 9819)
  assert.equal(proof.captures.length, 2)
  for (const [index, capture] of proof.captures.entries()) {
    const current = expected[index]!
    const bytes = readFileSync(resolve(root, directory, capture.path))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), current.hash)
    assert.equal(capture.sha256, current.hash)
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [3024, 1898])
    assert.deepEqual(capture.geometry, [1512, 949, 2])
    assert.equal(capture.route, current.route)
    assert.equal(capture.mode, current.mode)
    assert.equal(capture.colorScheme, 'dark')
    assert.equal(capture.docSkin, null)
    assert.equal(capture.bodySkin, null)
    assert.deepEqual(capture.errorsAtCapture, [])
  }
})
