import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')

test('Note Actions publishes only the verified Trash color refresh and preserves its reference', () => {
  const proof = JSON.parse(readFileSync(join(root, '.beads/reports/2026-10-07-tocktutor-note-actions-trash/proof.json'), 'utf8'))
  assert.deepEqual(proof.publicationAllowlist, ['tocktutor-note-actions-menu.png'])
  const bytes = readFileSync(join(root, proof.capture.publishedPath))
  assert.equal(hash(bytes), proof.capture.sha256)
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [3024, 1898])
  assert.deepEqual(proof.capture.state.geometry, [1512, 949, 2])
  assert.equal(proof.capture.state.colorScheme, 'dark')
  assert.equal(proof.capture.state.rootSkin, null)
  assert.equal(proof.capture.state.bodySkin, null)
  assert.equal(proof.capturedColor.color, 'rgb(251, 70, 76)')
  assert.equal(proof.capturedColor.iconColor, proof.capturedColor.color)
  assert.equal(proof.capturedColor.highlighted, false)
  assert.equal(proof.appearances.length, 8)
  for (const appearance of proof.appearances) for (const state of [appearance.normal, appearance.hover, appearance.keyboard]) {
    assert.deepEqual(state.text, state.icon)
    assert.ok(state.textContrast >= 4.5 && state.iconContrast >= 3)
  }
  assert.deepEqual(proof.runtimeErrors, [])
  assert.deepEqual(proof.failedRequests, [])
  assert.ok(proof.cleanup.stopped)
  assert.deepEqual(proof.cleanup.remaining, [])
  assert.equal(proof.scope.humanVisualAcceptance, false)
  assert.equal(proof.scope.fullFlowAcceptance, false)
  assert.equal(hash(readFileSync(join(root, proof.reference.path))), proof.reference.sha256)
  const html = readFileSync(join(root, '.agents/uiux/tocktutor/tocktutor.html'), 'utf8')
  const section = html.match(/<section class="surface" id="note-actions">([\s\S]*?)<\/section>/u)?.[1] ?? ''
  assert.ok(section.includes('latest-captures/2026-10-07-note-actions-trash/tocktutor-note-actions-menu.png'))
  assert.ok(section.includes('screenshots/obsidian-note-actions.png'))
})
