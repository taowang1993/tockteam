import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve('.agents/uiux/tocktutor')
const html = readFileSync(resolve(root, 'tocktutor.html'), 'utf8')
const directory = '../../../.beads/reports/2026-10-16-tocktutor-graph-queries-and-color-groups'
const names = ['graph-path-query.png', 'graph-color-groups.png', 'linked-graph-color-groups.png', 'graph-query-error.png']
const sources = names.map(name => `${directory}/${name}`)
const graph = /<section class="surface" id="graph">([\s\S]*?)<\/section>/u.exec(html)?.[1] ?? ''

test('shows the four verified Graph captures without replacing the earlier comparisons', () => {
  assert.ok(html.includes('href="#graph-queries-and-color-groups"'), 'The new captures can be reached from the page index')
  assert.match(graph, /id="graph-queries-and-color-groups"/u)
  const additions = [...graph.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => match[1]!).filter(source => source.startsWith(directory))
  assert.deepEqual(additions, sources)
  for (const source of sources) {
    assert.ok(graph.includes(`href="${source}"`), 'Full-resolution link matches the image')
    assert.ok(graph.includes(`loading="lazy" src="${source}" width="3024" height="1898"`), 'Defer decoding and reserve exact image geometry')
  }
  for (const source of ['latest-captures/2026-10-07-remaining-comparisons/tocktutor-graph-global.png', 'latest-captures/2026-10-07-remaining-comparisons/tocktutor-graph.png', 'screenshots/obsidian-graph-global.png', 'screenshots/obsidian-graph-local.png']) {
    assert.ok(graph.includes(`src="${source}"`), 'Earlier comparison remains available')
  }
  assert.match(graph, /Hub\.md/u)
  assert.match(graph, /not matched Obsidian comparisons/u)
  assert.match(graph, /User visual review is pending/u)
  assert.ok(graph.includes(`${directory}/proof.json`))
})

test('links the original published dark captures with their matching byte and cleanup evidence', () => {
  const proof = JSON.parse(readFileSync(resolve(root, directory, 'proof.json'), 'utf8'))
  assert.equal(proof.checksPassed, true)
  assert.equal(proof.publication, true)
  assert.equal(proof.cleanupPending, false)
  assert.equal(proof.cleanup.stopped, true)
  assert.deepEqual(proof.cleanup.remaining, [])
  assert.deepEqual(proof.errors, [])
  assert.deepEqual(proof.failedRequests, [])
  assert.deepEqual(proof.captures.map((capture: { file: string }) => capture.file), names)
  for (const capture of proof.captures) {
    const png = readFileSync(resolve(root, directory, capture.file))
    assert.equal(createHash('sha256').update(png).digest('hex'), capture.sha256)
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [3024, 1898])
    assert.deepEqual(capture.state.geometry, [1512, 949, 2])
    assert.equal(capture.state.colorScheme, 'dark')
    assert.equal(capture.state.rootSkin, null)
    assert.equal(capture.state.bodySkin, null)
  }
})

test('counts the four additions separately from unchanged historical publication metadata', () => {
  const proof = JSON.parse(readFileSync(resolve(root, 'content-alignment.json'), 'utf8'))
  const images = [...html.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gu)].map(match => match[1]!)
  assert.equal(images.length, 67)
  assert.equal(new Set(images).size, 67)
  assert.equal(proof.gallery.uniqueImageSources, 67)
  assert.equal(proof.gallery.totalCaptureAssetCount, 69)
  assert.ok(html.includes(proof.gallery.captureCountLabel))
  assert.deepEqual(proof.gallery.graphQueriesSupplement, { anchor: 'graph-queries-and-color-groups', proof: `${directory}/proof.json`, images: sources })
  assert.equal(proof.gallery.allowlist.length, 62)
  assert.equal(proof.tocktutorGalleryRefresh.publicationAllowlist.length, 33)
})
