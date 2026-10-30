import { decodeUserRaycastBuildStorageFrame, encodeUserRaycastBuildStorageFrame, snapshotUserRaycastBuildStorageRequest, USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES } from './user-raycast-build-storage-protocol.ts'
import { measureUserRaycastBuildStorage } from './user-raycast-build-storage-walk.ts'

const lifetime = new AbortController(), chunks: Buffer[] = []
let bytes = 0, expected: number | undefined, started = false, finished = false
const fail = () => {
  lifetime.abort(); clearTimeout(startup); clearTimeout(deadline)
  if (!finished) { finished = true; process.exitCode = 1; process.stdin.destroy() }
}
// A live input pipe is the parent-lifetime lease. A complete frame must not end it.
const startup = setTimeout(fail, 2_000)
let deadline: ReturnType<typeof setTimeout> | undefined
process.stdin.on('error', fail)
process.stdin.on('end', fail)
process.stdin.on('close', () => { if (!finished) fail() })
process.stdout.on('error', fail)
process.stdin.on('data', (chunk: Buffer) => {
  if (finished) return
  try {
    if (started) throw Error('Unexpected build storage input')
    bytes += chunk.length
    if (bytes > USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES) throw Error('Oversized build storage input')
    chunks.push(chunk)
    const frame = Buffer.concat(chunks)
    if (frame.length >= 4) {
      expected ??= frame.readUInt32BE() + 4
      if (expected > USER_RAYCAST_BUILD_STORAGE_FRAME_BYTES || frame.length > expected) throw Error('Invalid build storage input frame')
    }
    if (expected === undefined || frame.length < expected) return
    const request = snapshotUserRaycastBuildStorageRequest(decodeUserRaycastBuildStorageFrame(frame))
    started = true; chunks.length = 0; clearTimeout(startup)
    deadline = setTimeout(fail, request.limits.milliseconds + 250)
    void measureUserRaycastBuildStorage(request, { signal: lifetime.signal }).then(result => {
      if (finished || lifetime.signal.aborted) return
      const response = encodeUserRaycastBuildStorageFrame(result)
      finished = true; clearTimeout(deadline)
      process.stdout.end(response, () => { process.stdin.destroy() })
    }, fail)
  } catch { fail() }
})
