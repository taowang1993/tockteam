import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import test from 'node:test'

const root = resolve('.agents/uiux/tocktutor')
const sha256 = (bytes: Buffer): string => createHash('sha256').update(bytes).digest('hex')

test('publishes only the verified empty New Note capture with its current proof', () => {
  const html = readFileSync(resolve(root, 'tocktutor.html'), 'utf8')
  const proof = JSON.parse(readFileSync(resolve(root, 'content-alignment.json'), 'utf8'))
  const refresh = proof.newNoteRefresh
  assert.ok(refresh, 'New Note has its own verified refresh record')
  assert.deepEqual(refresh.publicationAllowlist, ['tocktutor-new-note.png'])
  const verified = JSON.parse(readFileSync(resolve(refresh.captureProof), 'utf8'))
  const capture = proof.captures['tocktutor-new-note.png']
  assert.deepEqual(capture, verified.capture)
  const png = readFileSync(resolve(root, 'screenshots/tocktutor-new-note.png'))
  assert.equal(sha256(png), capture.sha256)
  assert.equal(png.length, capture.bytes)
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [3024, 1898])
  assert.deepEqual(capture.geometry, { width: 1512, height: 949, deviceScaleFactor: 2 })
  assert.equal(capture.route, '/tocktutor/Untitled.md')
  assert.equal(capture.mode, 'live-preview')
  assert.equal(capture.noteBytes, 0)
  assert.equal(capture.contentSha256, sha256(Buffer.alloc(0)))
  assert.equal(capture.contentSha256, proof.captures['obsidian-new-note.png'].contentSha256)
  assert.equal(capture.visibleState.rootColorScheme, 'dark')
  assert.equal(capture.visibleState.rootSkin, null)
  assert.equal(capture.visibleState.bodySkin, null)
  for (const name of ['createdThroughDialog', 'editorFocused', 'editorVisible', 'assertionPassed']) assert.equal(capture.visibleState[name], true, name)
  for (const name of ['propertiesVisible', 'noPropertiesMessage', 'addPropertyVisible']) assert.equal(capture.visibleState[name], false, name)
  assert.deepEqual(capture.runtimeErrors, [])
  assert.deepEqual(capture.failedRequests, [])
  assert.equal(verified.cleanup.verified, true)
  assert.deepEqual(verified.cleanup.remaining, [])
  assert.equal(verified.cleanup.portClosed, true)
  assert.equal(sha256(readFileSync(resolve(refresh.previousScreenshot))), refresh.previousCaptures['tocktutor-new-note.png'].sha256)
  const section = /<section class="surface" id="new-note">([\s\S]*?)<\/section>/u.exec(html)![1]!
  assert.match(section, /New Note Retake/u)
  assert.match(section, /no Properties row/u)
  assert.match(section, /screenshots\/tocktutor-new-note\.png/u)
})
