import assert from 'node:assert/strict'
import test from 'node:test'
import { makePopupCaptureRequest, startOwnedPopupCapture } from './owned-popup-runtime.mjs'

test('popup authorization is separate from consent for keyboard and VoiceOver', async () => {
  const ordinary = startOwnedPopupCapture({ captureApproval: { captureOwnedPopup: false, reply: 'Run the iPad Menu Check' } })
  assert.equal(ordinary.armed, false)
  assert.equal((await ordinary.finish()).status, 'no-popup-capture-approval')
  const mismatch = startOwnedPopupCapture({ captureApproval: { captureOwnedPopup: true, reply: 'Run the iPad Menu Check' } })
  assert.equal(mismatch.armed, false)
  assert.equal((await mismatch.finish()).pixelsCaptured, false)
  const expired = startOwnedPopupCapture({ captureApproval: { captureOwnedPopup: true, reply: 'Run the iPad Menu and Popup Check', expiresAt: '2000-01-01T00:00:00Z' } })
  assert.equal(expired.armed, false)
  assert.equal((await expired.finish()).status,'popup-capture-approval-expired')
})

test('popup capture asks only for the exact owned process and converted iPad anchor', () => {
  const opening = { primaryBounds: { x: 0, y: 0, width: 1512, height: 982 } }
  const placement = { ready: true, nativeDisplayId: 11,
    target: { id: 11, label:'OpenDisplay — iPad', bounds: { x: 1512, y: 148, width: 1194, height: 834 } },
    placement: { buttonFrame: [2520, 807, 65, 22] } }
  const args = { owner: { pid: process.pid + 1, executable: '/test/private/TockTeam Desktop' }, opening, placement, validUntil: 2000 }
  const req = makePopupCaptureRequest(args, 1000)
  assert.equal(req.ownerPid, args.owner.pid)
  assert.deepEqual(req.displayFrame, [1512,148,1194,834])
  assert.deepEqual(req.anchorFrame, [2520,153,65,22])
  assert.throws(() => makePopupCaptureRequest({ ...args, placement: { ...placement, nativeDisplayId: 12 } }, 1000))
  assert.throws(() => makePopupCaptureRequest(args, 2000))
})
