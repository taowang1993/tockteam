import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { spawnOwnedChild, watchTrackedChild, hasOwnedChildRetired } from "/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs"

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const pngHeader = Buffer.from('89504e470d0a1a0a', 'hex')
const leaf = 'owned-appkit-menu.png'
const stopped = reason => ({ armed: false, finish: async () => ({ status: reason, pixelsCaptured: false }) })

export function makePopupCaptureRequest({ owner, opening, placement, validUntil }, now = Date.now()) {
  assert.equal(placement.ready, true)
  assert.equal(placement.target.label, 'OpenDisplay — iPad')
  assert.equal(placement.target.id, placement.nativeDisplayId)
  assert.ok(Number.isSafeInteger(owner.pid) && owner.pid > 1 && owner.pid !== process.pid)
  assert.ok(Number.isFinite(validUntil) && validUntil > now && validUntil <= now + 900_000)
  const primary = opening.primaryBounds
  const [x, y, width, height] = placement.placement.buttonFrame
  const { bounds } = placement.target
  return {
    schema: 'tocklauncher-owned-popup-capture/v1', parentPid: process.pid,
    ownerPid: owner.pid, executable: owner.executable, displayId: placement.nativeDisplayId,
    displayFrame: [bounds.x, bounds.y, bounds.width, bounds.height],
    anchorFrame: [primary.x + x, primary.y + primary.height - y - height, width, height],
    validUntilMilliseconds: validUntil,
  }
}

export function startOwnedPopupCapture({ captureApproval, placement, opening, owner, output, binary, signal }) {
  if (captureApproval?.captureOwnedPopup !== true
      || captureApproval.reply !== 'Run the iPad Menu and Popup Check') return stopped('no-popup-capture-approval')
  const now = Date.now()
  const validUntil = Date.parse(captureApproval.expiresAt)
  if (validUntil <= now) return stopped('popup-capture-approval-expired')
  signal.throwIfAborted()
  const request = makePopupCaptureRequest({ owner, opening, placement, validUntil }, now)
  assert.equal(realpathSync(output), output)
  const folder = lstatSync(output)
  assert.ok(folder.isDirectory() && folder.uid === process.getuid() && (folder.mode & 0o777) === 0o700)
  assert.equal(request.executable, join(dirname(output), 'Applications/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop'))
  assert.equal(realpathSync(binary.path), binary.path)
  const executable = lstatSync(binary.path)
  assert.ok(executable.isFile() && executable.uid === process.getuid() && !executable.isSymbolicLink())
  assert.equal(sha256(readFileSync(binary.path)), binary.sha256)
  const requestFile = join(output, 'owned-popup-request.json')
  writeFileSync(requestFile, JSON.stringify(request) + '\n', { mode: 0o600, flag: 'wx', flush: true })
  const child = spawnOwnedChild(binary.path, ['--capture', requestFile], {
    cwd: output, detached: true, stdio: ['ignore', 'pipe', 'ignore'],
    env: { PATH: '/usr/bin:/bin', TMPDIR: output, LANG: 'C' },
  })
  let stdout = '', oversized = false, exit
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', part => {
    if (stdout.length + part.length > 4096) oversized = true
    else stdout += part
  })
  const closed = new Promise(resolve => child.once('close', (code, signal) => {
    exit = { code, signal }
    resolve()
  }))
  const retire = watchTrackedChild(child)
  return {
    armed: true,
    async finish() {
      if (!exit && !signal.aborted) await Promise.race([closed, delay(650, undefined, { ref: false })])
      await retire(800)
      assert.ok(hasOwnedChildRetired(child,{group:true}),'Owned popup helper did not retire')
      if (oversized) return { status: 'invalid-popup-capture-receipt', pixelsCaptured: false, helperRetired: true }
      let receipt
      try { receipt = JSON.parse(stdout.trim()) }
      catch { return { status: 'popup-capture-interrupted', pixelsCaptured: false, helperRetired: true } }
      if (receipt.status !== 'captured-owned-popup') return { status: receipt.status, pixelsCaptured: false, helperRetired: true }
      assert.deepEqual(exit, { code: 0, signal: null })
      assert.equal(receipt.ownerPid, request.ownerPid)
      assert.equal(receipt.displayId, request.displayId)
      assert.ok(Number.isSafeInteger(receipt.windowId) && receipt.windowId > 0)
      assert.ok(receipt.capturedAtMilliseconds >= now && receipt.capturedAtMilliseconds < validUntil)
      const path = join(output, leaf)
      const png = lstatSync(path)
      assert.ok(png.isFile() && png.uid === process.getuid() && png.nlink === 1
        && (png.mode & 0o777) === 0o600 && png.size > 24 && png.size <= 4_194_304)
      const contents = readFileSync(path)
      assert.ok(contents.subarray(0,8).equals(pngHeader))
      assert.deepEqual([contents.readUInt32BE(16), contents.readUInt32BE(20)], receipt.pixels)
      return { ...receipt, pixelsCaptured: true, helperRetired: true, published: false, visualReviewComplete: false,
        screenshot: { file: leaf, sha256: sha256(contents), bytes: contents.length } }
    },
  }
}
