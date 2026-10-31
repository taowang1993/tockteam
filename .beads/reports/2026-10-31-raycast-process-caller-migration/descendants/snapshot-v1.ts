import assert from 'node:assert/strict'
import { once } from 'node:events'
import { spawnOwnedChild, stopOwnedChild } from '../src/user-raycast-process.ts'
import { createServer, type Server, type Socket } from 'node:net'
import type { ChildProcess } from 'node:child_process'
import { test } from 'node:test'

const waitFor = async <T>(promise: Promise<T>, milliseconds: number, label: string): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`${label} timed out`)), milliseconds)
      }),
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

const listen = async (server: Server): Promise<number> => {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return address.port
}

const leafProgram = String.raw`
const net = require('node:net')
const socket = net.createConnection({ host: '127.0.0.1', port: Number(process.env.OWNED_TEST_PORT) })
if (process.env.OWNED_LEAF_IGNORES_TERM === '1') process.on('SIGTERM', () => {})
socket.once('connect', () => process.stdout.write('LEAF_READY\n'))
const finish = () => process.exit(0)
socket.once('close', finish)
socket.once('error', finish)
setTimeout(finish, 8000).unref()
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
if (process.env.OWNED_ROOT_IGNORES_TERM === '1') process.on('SIGTERM', () => {})
child.stdout.setEncoding('utf8')
child.stdout.on('data', chunk => {
  if (!ready && chunk.includes('LEAF_READY')) {
    ready = true
    process.stdout.write('ROOT_READY\\n')
  }
})
setTimeout(() => process.exit(0), 8000).unref()
`

async function runCase(rootIgnoresTerm: boolean, leafIgnoresTerm: boolean): Promise<void> {
  const server = createServer()
  const sockets: Socket[] = []
  let acceptedSocket: Socket | undefined
  let socketClosed = false
  let root: ChildProcess | undefined
  let rootClosed = false
  let rootOutput = ''
  let rootOutputOverflow = false
  let readyResolve: (() => void) | undefined
  const rootReady = new Promise<void>(resolve => { readyResolve = resolve })
  let socketCloseResolve: (() => void) | undefined
  const ownedSocketClosed = new Promise<void>(resolve => { socketCloseResolve = resolve })
  let primaryError: unknown
  const serverSocketAccepted = new Promise<Socket>(resolve => {
    server.once('connection', socket => {
      acceptedSocket = socket
      sockets.push(socket)
      socket.once('close', () => {
        socketClosed = true
        socketCloseResolve?.()
      })
      resolve(socket)
    })
  })

  try {
    const port = await listen(server)
    const env: NodeJS.ProcessEnv = {
      HOME: process.env.HOME,
      TMPDIR: process.env.TMPDIR ?? '/tmp',
      TMP: process.env.TMP,
      TEMP: process.env.TEMP,
      PATH: '/usr/bin:/bin',
      NODE_DISABLE_COMPILE_CACHE: '1',
      OWNED_TEST_PORT: String(port),
      OWNED_ROOT_IGNORES_TERM: rootIgnoresTerm ? '1' : '0',
      OWNED_LEAF_IGNORES_TERM: leafIgnoresTerm ? '1' : '0',
    }
    delete env.NODE_OPTIONS
    delete env.NODE_PATH
    delete env.NODE_COMPILE_CACHE

    root = spawnOwnedChild(process.execPath, ['-e', rootProgram], {
      cwd: '/tmp',
      detached: true,
      env,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const ownedRoot = root
    ownedRoot.once('close', () => { rootClosed = true })
    ownedRoot.stdout?.setEncoding('utf8')
    ownedRoot.stdout?.on('data', chunk => {
      const text = String(chunk)
      if (Buffer.byteLength(rootOutput) + Buffer.byteLength(text) > 4096) {
        rootOutputOverflow = true
        return
      }
      rootOutput += text
      if (rootOutput.includes('ROOT_READY')) readyResolve?.()
    })

    await waitFor(Promise.all([serverSocketAccepted, rootReady]), 5000, 'leaf/root readiness')
    assert.equal(rootOutput.split('ROOT_READY').length - 1, 1)
    assert.equal(rootOutputOverflow, false)
    assert.ok(acceptedSocket)

    await stopOwnedChild(ownedRoot, 250, true)
    if (!rootClosed) await waitFor(once(ownedRoot, 'close'), 1500, 'actual root close')
    await waitFor(ownedSocketClosed, 1500, 'owned leaf socket close')
    assert.equal(rootClosed, true)
    assert.equal(socketClosed, true)
  } catch (error) {
    primaryError = error
  } finally {
    for (const socket of sockets) socket.destroy()

    if (root) {
      let stopped = false
      for (let attempt = 0; attempt < 3 && !stopped; attempt++) {
        try {
          await waitFor(stopOwnedChild(root, 250, true), 3500, 'owned root cleanup retry')
          stopped = true
        } catch {
          // Retry only the same retained ChildProcess handle; never fall back to an ID.
        }
      }
      if (!rootClosed) {
        try { await waitFor(once(root, 'close'), 8500, 'owned root close during teardown') }
        catch (error) { primaryError ??= error }
      }
    }

    for (const socket of sockets) socket.destroy()
    if (server.listening) {
      try { await waitFor(new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())), 1000, 'private server close') }
      catch (error) { primaryError ??= error }
    }
  }

  if (primaryError) throw primaryError
}

test('group cleanup closes a retained Node root and its inherited-group TCP leaf', async t => {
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
