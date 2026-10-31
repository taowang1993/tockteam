import { isDeepStrictEqual } from 'node:util'
import { setImmediate as yieldToLoop } from 'node:timers/promises'
import { createUserRaycastBuildWorkspaceStore } from './user-raycast-build-workspaces.ts'
import { removeUserRaycastBuildWorkspace } from './user-raycast-build-removal.ts'
import { classifyUserRaycastBuildRecovery, createUserRaycastBuildPresenceProbe } from './user-raycast-build-recovery.ts'
import { decodeUserRaycastBuildRecoveryFrame, encodeUserRaycastBuildRecoveryFrame, snapshotUserRaycastBuildRecoveryRequest,
  snapshotUserRaycastBuildRemovalRequest, USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES, type UserRaycastBuildRecoveryRequest, type UserRaycastBuildRemovalRequest } from './user-raycast-build-recovery-protocol.ts'

// This fixed first-party child admits one correlated request and creates no descendants.
const lifetime = new AbortController(), chunks: Buffer[] = []
let size = 0, expected: number | undefined, started = false, finished = false
let deadline: ReturnType<typeof setTimeout> | undefined
const fail = () => {
  lifetime.abort(); clearTimeout(startup); clearTimeout(deadline)
  finished = true; process.exitCode = 1; process.stdin.destroy()
}
const startup = setTimeout(fail, 2_000)
const current = () => { if (finished || lifetime.signal.aborted) throw Error('Build recovery admission canceled') }
process.stdin.on('error', fail); process.stdout.on('error', fail)
process.stdin.on('end', () => { if (!finished) fail() })
process.stdin.on('close', () => { if (!finished) fail() })
const admit = async (request: UserRaycastBuildRecoveryRequest | UserRaycastBuildRemovalRequest) => {
  await yieldToLoop(); current()
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: request.registryRoot, temporaryRoot: request.temporaryRoot, ownerPid: process.pid })
  const admission = store.inspectRecoveryActor(request.pin.id, request.pin.nonce), actor = admission.actor
  if (admission.claimantPid !== process.ppid || actor.phase !== 'running' || actor.id !== request.actorId || actor.pid !== process.pid
    || !isDeepStrictEqual(admission.pin, request.pin)) throw Error('Build recovery admission changed')
  admission.assertCurrent()
  let assertReady = admission.assertCurrent
  let removalState: 'removed' | 'preserved' = 'removed'
  if (request.version === 2) {
    const probe = createUserRaycastBuildPresenceProbe()
    const assertEligible = async () => {
      const inspected = store.inspectRecovery(request.pin.id)
      const readiness = await classifyUserRaycastBuildRecovery({ ownerPid: inspected.info.ownerPid, activity: inspected.activity, probe, signal: lifetime.signal })
      current(); inspected.assertCurrent(); admission.assertCurrent()
      if (readiness !== 'ready') throw Error('Build removal process state is busy or unknown')
    }
    const completion = await removeUserRaycastBuildWorkspace({ store, original: admission, limits: request.limits, milliseconds: request.milliseconds, signal: lifetime.signal, assertReady: assertEligible })
    assertReady = completion.assertCurrent; removalState = completion.state
  } else { await yieldToLoop(); current(); admission.assertCurrent() }
  const base = { nonce: request.nonce, id: request.pin.id, actorId: actor.id, pid: process.pid }
  const response = request.version === 1 ? { ...base, version: 1, state: 'admitted' }
    : removalState === 'preserved' ? { ...base, version: 2, state: 'preserved', reason: 'limited' } : { ...base, version: 2, state: 'removed' }
  const frame = encodeUserRaycastBuildRecoveryFrame(response)
  current(); assertReady(); current(); finished = true; clearTimeout(startup); clearTimeout(deadline)
  process.stdout.end(frame, () => process.stdin.destroy())
}
process.stdin.on('data', (chunk: Buffer) => {
  if (finished) return
  try {
    if (started) throw Error('Unexpected build recovery input')
    size += chunk.length
    if (size > USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES) throw Error('Oversized build recovery input')
    chunks.push(chunk)
    const frame = Buffer.concat(chunks)
    if (frame.length >= 4) {
      expected ??= frame.readUInt32BE() + 4
      if (expected > USER_RAYCAST_BUILD_RECOVERY_FRAME_BYTES || frame.length > expected) throw Error('Invalid build recovery frame')
    }
    if (expected === undefined || frame.length < expected) return
    const decoded = decodeUserRaycastBuildRecoveryFrame(frame)
    const request = Object.getOwnPropertyDescriptor(decoded ?? {}, 'version')?.value === 2
      ? snapshotUserRaycastBuildRemovalRequest(decoded) : snapshotUserRaycastBuildRecoveryRequest(decoded)
    started = true; chunks.length = 0; clearTimeout(startup)
    deadline = setTimeout(fail, request.milliseconds)
    void admit(request).catch(fail)
  } catch { fail() }
})
