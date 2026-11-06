import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createNativeArtworkFixtures } from './raycast-native-artwork-fixtures.mjs'
import { verifyPackagedNativeOwner } from './raycast-native-owner-proof-scene.mjs'
import { assessNativeQuitEvents } from './raycast-native-quit-events.mjs'

const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const fixed = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
const digest = bytes => createHash('sha256').update(bytes).digest('hex')

function readEventFile(path) {
  assert.equal(realpathSync(path), path)
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && before.nlink === 1n && (Number(before.mode) & 0o777) === 0o600 && before.size > 0n && before.size <= 65536n, 'Invalid private native quit evidence')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW), bytes = Buffer.alloc(Number(before.size))
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), identity(before))
    let offset = 0
    while (offset < bytes.length) { const count = readSync(fd, bytes, offset, bytes.length - offset, offset); assert.ok(count > 0); offset += count }
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), identity(before))
  } finally { closeSync(fd) }
  assert.deepEqual(identity(lstatSync(path, { bigint: true })), identity(before))
  return { bytes, pin: { path, bytes: bytes.length, sha256: digest(bytes), identity: identity(before) } }
}

/** Observe the normal quit of the actual retained Main; never wait for drawing jobs inside app quit listeners. */
export async function runNativeQuitProof(page, { evaluateMain, waitForExit, expectedPid, nativePath, nativeSha256, moduleProof, output, phase }) {
  assert.ok(Number.isSafeInteger(expectedPid) && expectedPid > 0)
  assert.equal(typeof waitForExit, 'function')
  assert.match(output, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/unpublished$/u)
  const folder = lstatSync(output, { bigint: true })
  assert.equal(realpathSync(output), output)
  assert.ok(folder.isDirectory() && !folder.isSymbolicLink() && folder.uid === BigInt(process.getuid()) && (Number(folder.mode) & 0o777) === 0o700)
  const guard = () => { assert.equal(realpathSync(output), output); assert.deepEqual(fixed(lstatSync(output, { bigint: true })), fixed(folder)) }
  const fixture = createNativeArtworkFixtures()[0], inputPath = join(output, 'native-quit-input.png')
  guard()
  const fd = openSync(inputPath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try { writeFileSync(fd, fixture.png); fsyncSync(fd) } finally { closeSync(fd) }
  const input = readEventFile(inputPath)
  assert.ok(input.bytes.equals(fixture.png)); guard()
  const nonce = randomBytes(32).toString('hex'), path = join(output, 'native-pending-quit-' + nonce + '.jsonl')
  assert.throws(() => lstatSync(path), { code: 'ENOENT' })
  const ownerUrl = page.url()
  assert.equal(ownerUrl, pathToFileURL(resolve(dirname(nativePath), '../../../app.asar/dist/launcher.html')).href)
  const packet = { pngBase64: fixture.png.toString('base64'), sha256: digest(fixture.png), quit: { directory: output, nonce, delayMs: 5000, ownerUrl } }
  phase('native-quit-arming-real-owner')
  const armed = await evaluateMain(verifyPackagedNativeOwner, [moduleProof, packet], 'native-quit-main-armed')
  assert.equal(armed.succeeded, true); assert.equal(armed.pid, expectedPid); assert.equal(armed.sha256, nativeSha256)
  assert.deepEqual(armed.moduleProof, moduleProof)
  assert.equal(armed.nativePendingQuitArmed, true); assert.equal(armed.nativeQueuedJobsAtArm, 0)
  assert.equal(armed.synchronousModuleLoading, true); assert.equal(armed.nonce, nonce); assert.equal(armed.delayMs, 5000)
  assert.ok(Number.isSafeInteger(armed.ownerWindowId) && armed.ownerWindowId > 0)
  assert.equal(armed.eventFile.path, path); assert.deepEqual(armed.eventFile.directoryIdentity, fixed(folder))
  assert.equal(armed.ownerPredicateBoundToRealAppEvents, true)
  for (const key of ['productionUiOwnerLifecycleVerified', 'nativeWorkCancelled', 'exactEnvironmentDestroyedWhileJobsPending', 'fullNativeArtworkMatrix']) assert.equal(armed[key], false)
  guard()
  const initial = readEventFile(path)
  assert.deepEqual(initial.pin.identity, armed.eventFile.initialIdentity, 'Armed event file changed before its first parent read')
  phase('native-quit-awaiting-normal-main-exit')
  const exit = await waitForExit()
  guard()
  const final = readEventFile(path)
  assert.deepEqual(fixed(final.pin.identity), fixed(initial.pin.identity), 'Native quit evidence was replaced')
  assert.ok(final.bytes.subarray(0, initial.bytes.length).equals(initial.bytes), 'Armed evidence was rewritten')
  const assessment = assessNativeQuitEvents(final.bytes, { nonce, pid: expectedPid, windowId: armed.ownerWindowId, helperSha256: moduleProof.sha256, nativeSha256 }, exit)
  phase('native-quit-normal-exit-verified')
  return { ...assessment, ...armed, inputPng: { file: 'native-quit-input.png', bytes: input.pin.bytes, sha256: input.pin.sha256 }, armedEventFile: initial.pin, eventLog: final.pin, normalExit: exit, normalAppExitVerified: true, normalQuitWithPendingNativeRequestsVerified: true, drawingMatrixReplayed: false, cancellationVerified: false, pendingEnvironmentTeardownVerified: false }
}
