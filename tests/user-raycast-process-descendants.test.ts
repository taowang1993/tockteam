import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import type { ChildProcess } from 'node:child_process'
import { tmpdir } from 'node:os'
import { createServer, type Server, type Socket } from 'node:net'
import { spawnOwnedChild, stopOwnedChild } from '../src/user-raycast-process.ts'
import { test } from 'node:test'

const waitFor = async <T>(promise: Promise<T>, milliseconds: number, label: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out`)), Math.max(0, milliseconds))
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

const leafProgram = String.raw`
const net = require('node:net')
const socket = net.createConnection({ host: '127.0.0.1', port: Number(process.env.OWNED_TEST_PORT) })
if (process.env.OWNED_LEAF_IGNORES_TERM === '1') process.on('SIGTERM', () => {})
socket.once('connect', () => socket.write(process.env.OWNED_LEAF_TOKEN + '\n'))
let acknowledgement = ''
let ready = false
const finish = () => process.exit(0)
socket.on('data', data => {
  if (ready) return
  acknowledgement += data.toString('utf8')
  if (Buffer.byteLength(acknowledgement) > 128) return finish()
  const newline = acknowledgement.indexOf('\n')
  if (newline < 0) return
  if (acknowledgement.slice(0, newline) !== 'AUTH_OK' || newline !== acknowledgement.length - 1) return finish()
  ready = true
  process.stdout.write('LEAF_READY\n')
})
socket.once('close', finish)
socket.once('error', finish)
setTimeout(finish, 8000)
`

const rootProgram = `
const { spawn } = require('node:child_process')
const leaf = ${JSON.stringify(leafProgram)}
const child = spawn(process.execPath, ['-e', leaf], {
  detached: false,
  stdio: ['ignore', 'pipe', 'ignore'],
  env: process.env,
})
let ready = false
let childOutput = ''
if (process.env.OWNED_ROOT_IGNORES_TERM === '1') process.on('SIGTERM', () => {})
child.once('error', () => process.exit(2))
child.stdout.setEncoding('utf8')
child.stdout.on('data', chunk => {
  childOutput += chunk
  if (Buffer.byteLength(childOutput) > 128) process.exit(2)
  const lines = childOutput.split('\\n')
  childOutput = lines.pop()
  for (const line of lines) {
    if (line === 'LEAF_READY' && !ready) {
      ready = true
      process.stdout.write('ROOT_READY\\n')
    } else process.exit(2)
  }
})
setTimeout(() => process.exit(0), 8000)
`

const listen = async (server: Server): Promise<number> => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return address.port
}

async function runCase(rootIgnoresTerm: boolean, leafIgnoresTerm: boolean): Promise<void> {
  const server = createServer()
  const acceptedSockets: Socket[] = []
  const leafToken = randomUUID()
  let ownedSocket: Socket | undefined
  let socketClosed = false
  let resolveOwnedSocketClose: (() => void) | undefined
  const ownedSocketClose = new Promise<void>(resolve => { resolveOwnedSocketClose = resolve })
  let resolveOwnedSocket: ((socket: Socket) => void) | undefined
  let rejectOwnedSocket: ((error: Error) => void) | undefined
  const ownedSocketReady = new Promise<Socket>((resolve, reject) => {
    resolveOwnedSocket = resolve
    rejectOwnedSocket = reject
  })
  void ownedSocketReady.catch(() => {})
  let root: ChildProcess | undefined
  let rootClose: Promise<[number | null, NodeJS.Signals | null]> | undefined
  let resolveRootClose: ((result: [number | null, NodeJS.Signals | null]) => void) | undefined
  const actualRootClose = new Promise<[number | null, NodeJS.Signals | null]>(resolve => { resolveRootClose = resolve })
  let rootClosed = false
  let rootCloseSignal: NodeJS.Signals | null = null
  let rootOutput = ''
  let rootOutputOverflow = false
  let rootReadyObserved = false
  let resolveRootReady: (() => void) | undefined
  let rejectRootReady: ((error: Error) => void) | undefined
  const rootReady = new Promise<void>((resolve, reject) => {
    resolveRootReady = resolve
    rejectRootReady = reject
  })
  void rootReady.catch(() => {})
  let stopConfirmed = false
  let spawnedAt: number | undefined
  let primaryError: unknown
  const serverError = new Promise<never>((_, reject) => server.once('error', reject))
  void serverError.catch(() => {})

  server.on('connection', socket => {
    socket.on('error', error => {
      if (socket === ownedSocket) rejectOwnedSocket?.(error)
    })
    if (acceptedSockets.length >= 2) {
      socket.destroy()
      return
    }
    acceptedSockets.push(socket)
    socket.once('close', () => {
      if (socket === ownedSocket) {
        socketClosed = true
        resolveOwnedSocketClose?.()
      }
    })
    let handshake = ''
    let authenticated = false
    socket.on('data', chunk => {
      if (authenticated) return
      handshake += chunk.toString('utf8')
      if (Buffer.byteLength(handshake) > 128) {
        socket.destroy()
        return
      }
      const newline = handshake.indexOf('\n')
      if (newline < 0) return
      if (handshake.slice(0, newline) !== leafToken || newline !== handshake.length - 1) {
        socket.destroy()
        return
      }
      if (ownedSocket) {
        rejectOwnedSocket?.(new Error('More than one leaf connection authenticated'))
        socket.destroy()
        return
      }
      authenticated = true
      ownedSocket = socket
      resolveOwnedSocket?.(socket)
      socket.write('AUTH_OK\n')
    })
  })

  try {
    const port = await listen(server)
    const env: NodeJS.ProcessEnv = {
      HOME: process.env.HOME,
      TMPDIR: process.env.TMPDIR,
      TMP: process.env.TMP,
      TEMP: process.env.TEMP,
      PATH: '/usr/bin:/bin',
      NODE_DISABLE_COMPILE_CACHE: '1',
      OWNED_TEST_PORT: String(port),
      OWNED_LEAF_TOKEN: leafToken,
      OWNED_ROOT_IGNORES_TERM: rootIgnoresTerm ? '1' : '0',
      OWNED_LEAF_IGNORES_TERM: leafIgnoresTerm ? '1' : '0',
    }
    delete env.NODE_OPTIONS
    delete env.NODE_PATH
    delete env.NODE_COMPILE_CACHE

    spawnedAt = Date.now()
    root = spawnOwnedChild(process.execPath, ['-e', rootProgram], {
      cwd: tmpdir(),
      detached: true,
      env,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const ownedRoot = root
    rootClose = actualRootClose
    ownedRoot.once('close', (_code, signal) => {
      rootClosed = true
      rootCloseSignal = signal
      resolveRootClose?.([_code, signal])
      if (!rootReadyObserved) rejectRootReady?.(new Error('Root closed before readiness'))
    })
    ownedRoot.once('error', error => rejectRootReady?.(error))
    ownedRoot.stdout?.setEncoding('utf8')
    ownedRoot.stdout?.on('data', chunk => {
      const text = String(chunk)
      if (Buffer.byteLength(rootOutput) + Buffer.byteLength(text) > 128) {
        rootOutputOverflow = true
        return
      }
      rootOutput += text
      if (rootOutput.includes('ROOT_READY\n')) {
        rootReadyObserved = true
        resolveRootReady?.()
      }
    })

    await waitFor(Promise.race([Promise.all([ownedSocketReady, rootReady]), serverError]), 5000, 'authenticated leaf/root readiness')
    assert.equal(rootOutputOverflow, false)
    assert.equal(rootOutput, 'ROOT_READY\n')
    assert.ok(ownedSocket)
    assert.equal(ownedSocket.destroyed, false)
    assert.equal(socketClosed, false)
    assert.ok(spawnedAt !== undefined && Date.now() - spawnedAt < 7000, 'the root must be stopped before its self-exit deadline')

    await stopOwnedChild(ownedRoot, 250, true)
    stopConfirmed = true
    assert.ok(spawnedAt !== undefined && Date.now() - spawnedAt < 7000, 'owned retirement must complete before either child self-exit deadline')
    const [, signal] = await waitFor(actualRootClose, 1000, 'actual root close')
    rootCloseSignal = signal
    assert.equal(rootClosed, true)
    assert.equal(rootCloseSignal, rootIgnoresTerm ? 'SIGKILL' : 'SIGTERM')
    await waitFor(ownedSocketClose, 1000, 'authenticated leaf socket close')
    assert.equal(socketClosed, true)
  } catch (error) {
    primaryError = error
  } finally {
    for (const socket of acceptedSockets) socket.destroy()

    let cleanupError: unknown
    if (root && !stopConfirmed) {
      for (let attempt = 0; attempt < 2 && !stopConfirmed; attempt++) {
        try {
          await stopOwnedChild(root, 250, true)
          stopConfirmed = true
        } catch (error) {
          cleanupError = error
        }
      }
      if (stopConfirmed) cleanupError = undefined
      if (!stopConfirmed) cleanupError ??= new Error('Owned root retirement remained unconfirmed after two same-handle attempts')
    }

    if (rootClose && !rootClosed) {
      const selfExitDeadline = (spawnedAt ?? Date.now()) + 8000
      try { await waitFor(rootClose, Math.max(0, selfExitDeadline - Date.now()), 'actual root close during teardown') }
      catch (error) { cleanupError ??= error }
    }

    for (const socket of acceptedSockets) socket.destroy()
    if (server.listening) {
      try {
        await waitFor(new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())), 1000, 'private server close')
      } catch (error) { cleanupError ??= error }
    }

    if (cleanupError) primaryError = primaryError ? new AggregateError([primaryError, cleanupError], 'Descendant fixture and owned cleanup failed') : cleanupError
  }

  if (primaryError) throw primaryError
}

test('group cleanup closes a retained Node root and its authenticated inherited-group TCP leaf', async t => {
  const cases = [
    { rootIgnoresTerm: false, leafIgnoresTerm: false },
    { rootIgnoresTerm: false, leafIgnoresTerm: true },
    { rootIgnoresTerm: true, leafIgnoresTerm: false },
    { rootIgnoresTerm: true, leafIgnoresTerm: true },
  ]
  for (const scenario of cases) {
    await t.test(`root ignores TERM=${scenario.rootIgnoresTerm}; leaf ignores TERM=${scenario.leafIgnoresTerm}`, { timeout: 20_000 }, async () => {
      await runCase(scenario.rootIgnoresTerm, scenario.leafIgnoresTerm)
    })
  }
})
