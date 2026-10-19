import assert from 'node:assert/strict'
import { deflateSync } from 'node:zlib'
import { test } from 'node:test'
import { createUserRaycastApplicationReader, type NativeApplicationRequest } from '../src/user-raycast-applications.ts'

const crc32 = (value: Uint8Array): number => {
  let crc = 0xffffffff
  for (const byte of value) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  return (crc ^ 0xffffffff) >>> 0
}
const chunk = (type: string, data: Uint8Array): Buffer => {
  const body = Buffer.concat([Buffer.from(type), Buffer.from(data)])
  const result = Buffer.alloc(12 + data.byteLength)
  result.writeUInt32BE(data.byteLength, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), 8 + data.byteLength)
  return result
}
const png = (width = 64, height = 64, idat = deflateSync(Buffer.alloc(height * (1 + width * 4)))): Buffer => {
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0); header.writeUInt32BE(height, 4); header[8] = 8; header[9] = 6
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}
const dataURI = (bytes = png()): string => `data:image/png;base64,${bytes.toString('base64')}`
const makeReader = (query: (request: NativeApplicationRequest, signal: AbortSignal) => Promise<unknown>, platform: NodeJS.Platform = 'darwin') =>
  createUserRaycastApplicationReader({ helperPath: '/fixture/application-helper', roots: () => [], platform, ownProcessId: 1234, query })

test('Desktop application reader exposes its bounded private file icon query', async () => {
  const requests: unknown[] = []
  const reader = makeReader(async request => { requests.push(request); return { source: dataURI() } })
  const controller = new AbortController()
  try {
    assert.equal(typeof reader.fileIcon, 'function', 'The public Desktop reader must expose fileIcon(path, isCurrent, signal)')
    const path = '/Users/tao/资料/A #1.png'
    assert.equal(await reader.fileIcon(path, () => true, controller.signal), dataURI())
    assert.equal(requests.length, 1)
    assert.deepEqual(requests[0], { kind: 'file-icon', path })
    assert.equal(Object.isFrozen(requests[0]), true)
  } finally { await reader.close() }
})

test('invalid file icon paths reject before the injected native boundary is called', async () => {
  let calls = 0
  const reader = makeReader(async () => { calls++; return { source: dataURI() } })
  const controller = new AbortController()
  try {
    for (const path of ['', 'relative.png', '/tmp/./icon.png', '/tmp/../icon.png', '/tmp//icon.png', '/tmp/icon.png/', '/tmp/icon\0.png', '/tmp/\ud800', `/${'字'.repeat(1366)}`]) {
      await assert.rejects(reader.fileIcon(path, () => true, controller.signal))
    }
    await assert.rejects(reader.fileIcon('/tmp/icon.png', () => false, controller.signal), /current/i)
    const aborted = new AbortController(); aborted.abort()
    await assert.rejects(reader.fileIcon('/tmp/icon.png', () => true, aborted.signal), /current/i)
    assert.equal(calls, 0)
  } finally { await reader.close() }
})

test('file icon paths preserve root and exact Unicode spelling', async () => {
  const requests: NativeApplicationRequest[] = []
  const reader = makeReader(async request => { requests.push(request); return { source: dataURI() } })
  const controller = new AbortController()
  try {
    const root = '/'
    const exact = '/tmp/目录/图像 #1.png'
    assert.equal(await reader.fileIcon(root, () => true, controller.signal), dataURI())
    assert.equal(await reader.fileIcon(exact, () => true, controller.signal), dataURI())
    assert.deepEqual(requests, [{ kind: 'file-icon', path: root }, { kind: 'file-icon', path: exact }])
  } finally { await reader.close() }
})

test('malformed PNG framing and non-data results are refused without evaluating getters', async () => {
  const valid = png()
  const corruptCRC = Buffer.from(valid); corruptCRC[29] = corruptCRC[29]! ^ 1
  const truncatedChunk = valid.subarray(0, valid.length - 1)
  const signature = valid.subarray(0, 8), ihdrLength = valid.readUInt32BE(8), ihdrEnd = 8 + 12 + ihdrLength
  const missingIDAT = Buffer.concat([signature, valid.subarray(8, ihdrEnd), chunk('IEND', Buffer.alloc(0))])
  const trailing = Buffer.concat([valid, Buffer.from([0])])
  const extraIEND = Buffer.concat([valid, chunk('IEND', Buffer.alloc(0))])
  const idat = valid.subarray(ihdrEnd, valid.length - 12), end = chunk('IEND', Buffer.alloc(0))
  const header = valid.subarray(8, ihdrEnd)
  const withChunks = (...chunks: Buffer[]): Buffer => Buffer.concat([signature, header, ...chunks, end])
  const highBit = Buffer.from(idat); highBit[4] = 0xc9
  highBit.writeUInt32BE(crc32(highBit.subarray(4, -4)), highBit.length - 4)
  const oversizedChunk = Buffer.from(idat); oversizedChunk.writeUInt32BE(0xfffffff0, 0)
  const invalidHeader = Buffer.from(valid.subarray(16, 29)); invalidHeader[8] = 3
  const compressed = idat.subarray(8, -4), split = Math.floor(compressed.length / 2)
  const malformedSources = [
    dataURI(corruptCRC), dataURI(truncatedChunk), dataURI(missingIDAT), dataURI(trailing), dataURI(extraIEND),
    dataURI(withChunks(highBit)), dataURI(withChunks(oversizedChunk)), dataURI(withChunks(header, idat)),
    dataURI(withChunks(chunk('ABCD', Buffer.alloc(0)), idat)), dataURI(withChunks(chunk('tExt', Buffer.alloc(0)), idat)),
    dataURI(withChunks(chunk('IDAT', compressed.subarray(0, split)), chunk('tEXt', Buffer.from('note\0x')), chunk('IDAT', compressed.subarray(split)))),
    dataURI(withChunks(idat, chunk('PLTE', Buffer.alloc(3)))),
    dataURI(Buffer.concat([signature, chunk('IHDR', invalidHeader), idat, end])),
    dataURI(png(63, 64)), dataURI(png(64, 63)), 'data:image/jpeg;base64,AA==', 'data:image/png;base64,AA',
    dataURI(Buffer.alloc(32769)),
  ]
  let getterReads = 0
  const accessor = Object.defineProperty({}, 'source', { enumerable: true, get() { getterReads++; return dataURI() } })
  const invalid: unknown[] = [undefined, null, 'file:///tmp/private.png', Object.assign(Object.create({ hidden: true }), { source: dataURI() }),
    { source: dataURI(), path: '/private.png' }, { source: dataURI(), [Symbol('private')]: true }, accessor,
    Object.defineProperty({}, 'source', { value: dataURI() }), ...malformedSources.map(source => ({ source }))]
  const controller = new AbortController()
  for (const result of invalid) {
    const reader = makeReader(async () => result)
    try { await assert.rejects(reader.fileIcon('/tmp/icon.png', () => true, controller.signal), /invalid artwork/i) }
    finally { await reader.close() }
  }
  assert.equal(getterReads, 0)
})

test('complete PNG chunks admit split image data, ancillary metadata and the exact byte allowance', async () => {
  const valid = png(), compressed = valid.subarray(41, valid.length - 16), split = Math.floor(compressed.length / 2)
  const divided = Buffer.concat([valid.subarray(0, 33), chunk('IDAT', compressed.subarray(0, split)), chunk('IDAT', compressed.subarray(split)), valid.subarray(-12)])
  const padded = (size: number): Buffer => {
    const text = Buffer.alloc(size - valid.length - 12, 120); text.write('note\0')
    return Buffer.concat([valid.subarray(0, -12), chunk('tEXt', text), valid.subarray(-12)])
  }
  const responses = [divided, padded(32768), padded(32769)]
  const reader = makeReader(async () => Object.assign(Object.create(null), { source: dataURI(responses.shift()!) }))
  try {
    const signal = new AbortController().signal
    assert.equal(await reader.fileIcon('/tmp/icon.png', () => true, signal), dataURI(divided))
    assert.equal(await reader.fileIcon('/tmp/icon.png', () => true, signal), dataURI(padded(32768)))
    await assert.rejects(reader.fileIcon('/tmp/icon.png', () => true, signal), /invalid artwork/)
  } finally { await reader.close() }
})

test('owner loss or abort before queued native dispatch prevents the query', async () => {
  for (const retirement of ['stale', 'abort'] as const) {
    let current = true, calls = 0
    const controller = new AbortController(), reader = makeReader(async () => { calls++; return { source: dataURI() } })
    try {
      const pending = reader.fileIcon('/tmp/icon.png', () => current, controller.signal)
      if (retirement === 'stale') current = false
      else controller.abort()
      await assert.rejects(pending, /current/)
      assert.equal(calls, 0)
    } finally { await reader.close() }
  }
})

test('the file icon reader converts provider failures to bounded generic diagnostics', async () => {
  const reader = makeReader(async () => { throw new Error('private path and provider detail') })
  try {
    await assert.rejects(reader.fileIcon('/tmp/icon.png', () => true, new AbortController().signal), error => {
      assert.equal((error as Error).message, 'File icon could not be read')
      assert.ok(!(error as Error).message.includes('/tmp/icon.png'))
      return true
    })
  } finally { await reader.close() }
})

test('stale and aborted results cannot publish after the native read resolves', async () => {
  for (const retirement of ['stale', 'abort'] as const) {
    let release!: (value: unknown) => void
    let started!: () => void
    const entered = new Promise<void>(resolve => { started = resolve })
    const reader = makeReader(async () => { started(); return new Promise(resolve => { release = resolve }) })
    const controller = new AbortController()
    let current = true
    const pending = reader.fileIcon('/tmp/in-flight.png', () => current, controller.signal)
    try {
      await entered
      if (retirement === 'stale') current = false
      else controller.abort()
      release({ source: dataURI() })
      await assert.rejects(pending, /current/i)
    } finally {
      if (release) release({ source: dataURI() })
      await reader.close()
    }
  }
})

test('close aborts its lifetime, waits for an in-flight file icon query, and rejects future reads', async () => {
  let release!: (value: unknown) => void
  let querySignal!: AbortSignal
  let started!: () => void
  const entered = new Promise<void>(resolve => { started = resolve })
  const reader = makeReader(async (_request, signal) => { querySignal = signal; started(); return new Promise(resolve => { release = resolve }) })
  const pending = reader.fileIcon('/tmp/in-flight.png', () => true, new AbortController().signal)
  await entered
  let closeFinished = false
  const closing = reader.close().then(() => { closeFinished = true })
  try {
    assert.equal(querySignal.aborted, true)
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(closeFinished, false, 'close retains its active read until provider work settles')
  } finally {
    release({ source: dataURI() })
  }
  await assert.rejects(pending, /closed|current/i)
  await closing
  assert.equal(closeFinished, true)
  await assert.rejects(reader.fileIcon('/tmp/after-close.png', () => true, new AbortController().signal), /closed/i)
})

test('unsupported platforms reject before file icon queries', async () => {
  let calls = 0
  const reader = makeReader(async () => { calls++; return { source: dataURI() } }, 'linux')
  try {
    await assert.rejects(reader.fileIcon('/tmp/icon.png', () => true, new AbortController().signal), /unsupported/i)
    assert.equal(calls, 0)
  } finally { await reader.close() }
})
