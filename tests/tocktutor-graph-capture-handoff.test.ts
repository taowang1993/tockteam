import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'
import { Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { fileURLToPath } from 'node:url'
const graphCapture = await import('../scripts/tocktutor-graph-capture-handoff.mjs')
const { primeGraphPlaywrightBinding } = graphCapture

function fixture(t: TestContext) {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'graph-capture-artifacts-test-')))
  t.after(() => fs.rmSync(root, { recursive: true, force: true }))
  const module = join(root, 'package.json'), modules = join(root, 'node_modules')
  fs.writeFileSync(module, JSON.stringify({ name: '@playwright/cli', version: '0.0.0-test' }))
  for (const name of ['playwright', 'playwright-core']) {
    fs.mkdirSync(join(modules, name), { recursive: true })
    fs.writeFileSync(join(modules, name, 'package.json'), JSON.stringify({ name, version: '0.0.0-test' }))
  }
  fs.writeFileSync(join(modules, 'playwright', 'index.js'), "module.exports = require('playwright-core')\n")
  fs.writeFileSync(join(modules, 'playwright-core', 'index.js'), "module.exports = { chromium: { artifactBase: require('node:os').tmpdir(), connectOverCDP() { throw new Error('Test binding has no app') } } }\n")
  return { root, plan: { playwrightModule: module } }
}

test('Graph capture setup exposes no transcript-audit entry point', () => {
  assert.equal('waitForGraphStatus' in graphCapture, false)
})

test('the capture command refuses unowned plans before loading Playwright, including an aliased invocation', t => {
  const { root, plan } = fixture(t), input = join(root, 'plan.json')
  fs.writeFileSync(input, JSON.stringify({ ...plan, privateRoot: root, owned: {} }))
  const script = fileURLToPath(new URL('../scripts/tocktutor-graph-capture-handoff.mjs', import.meta.url))
  const alias = join(root, 'capture.mjs'); fs.symlinkSync(script, alias)
  for (const entry of [script, alias]) {
    const result = spawnSync(process.execPath, [entry, '--plan', input], { encoding: 'utf8', timeout: 5000 })
    assert.equal(result.status, 1, result.stderr)
    assert.match(result.stderr, /Raw owned extended_display launch and status receipts required/)
    assert.equal(fs.existsSync(join(root, 'playwright-temp')), false)
  }
})

test('cold binding initialization confines artifact writes and restores the validation temp base', t => {
  const { root, plan } = fixture(t), original = process.env.TMPDIR
  const binding = primeGraphPlaywrightBinding(plan.playwrightModule, root)
  assert.equal(binding.chromium.artifactBase, join(root, 'playwright-temp'))
  assert.equal(fs.statSync(binding.chromium.artifactBase).mode & 0o777, 0o700)
  assert.equal(process.env.TMPDIR, original)
})

test('already-loaded bindings and reused artifact directories are refused without overwriting them', t => {
  const { root, plan } = fixture(t)
  primeGraphPlaywrightBinding(plan.playwrightModule, root)
  const next = join(root, 'next'); fs.mkdirSync(next, { mode: 0o700 })
  const original = process.env.TMPDIR
  assert.throws(() => primeGraphPlaywrightBinding(plan.playwrightModule, next), /binding must be cold/)
  assert.equal(process.env.TMPDIR, original)
  const marker = join(root, 'playwright-temp', 'owner-marker'); fs.writeFileSync(marker, 'preserve')
  assert.throws(() => primeGraphPlaywrightBinding(plan.playwrightModule, root), /EEXIST/)
  assert.equal(fs.readFileSync(marker, 'utf8'), 'preserve')
})

test('a binding load failure restores an unset temp environment and aliases are never initialized', t => {
  const { root, plan } = fixture(t), original = process.env.TMPDIR
  const alias = join(root, 'alias'); fs.symlinkSync(root, alias)
  assert.throws(() => primeGraphPlaywrightBinding(plan.playwrightModule, alias), /canonical/)
  fs.writeFileSync(join(root, 'node_modules/playwright-core/index.js'), "throw new Error('Binding load failed')\n")
  delete process.env.TMPDIR
  try {
    assert.throws(() => primeGraphPlaywrightBinding(plan.playwrightModule, root), /Binding load failed/)
    assert.equal('TMPDIR' in process.env, false)
  } finally { if (original === undefined) delete process.env.TMPDIR; else process.env.TMPDIR = original }
})

test('artifact parents must remain private even when an otherwise valid module is supplied', t => {
  const { root, plan } = fixture(t), publicDirectory = join(root, 'public')
  fs.mkdirSync(publicDirectory, { mode: 0o755 })
  fs.chmodSync(publicDirectory, 0o755)
  assert.throws(() => primeGraphPlaywrightBinding(plan.playwrightModule, publicDirectory), /owned 0700/)
  assert.equal(fs.existsSync(join(publicDirectory, 'playwright-temp')), false)
})

test('the actual pinned Playwright CDP failure path creates and cleans only admitted artifacts', {
  skip: !process.env.TOCKTEAM_GRAPH_PLAYWRIGHT_MODULE && 'Set the exact admitted Playwright package path for this real-library check',
}, async t => {
  const root = fs.realpathSync(fs.mkdtempSync(join(tmpdir(), 'graph-pw-artifacts-test-'))), originalTmp = process.env.TMPDIR
  const prefixes: string[] = [], mkdir = fs.promises.mkdtemp
  t.mock.method(fs.promises, 'mkdtemp', async (prefix: string) => { prefixes.push(prefix); return await mkdir(prefix) })
  const server = createServer((request, response) => {
    const address = server.address()
    if (request.url?.startsWith('/json/version') && address && typeof address === 'object') {
      response.setHeader('Content-Type', 'application/json')
      response.end(JSON.stringify({ webSocketDebuggerUrl: `ws://127.0.0.1:${address.port}/no-app` }))
    } else { response.writeHead(503); response.end('Owned test server has no CDP app') }
  })
  // Complete only the WebSocket transport handshake; no CDP replies or app exist.
  server.on('upgrade', (request, socket) => {
    assert.ok(socket instanceof Socket)
    const accept = createHash('sha1').update(String(request.headers['sec-websocket-key']) + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    socket.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`)
    socket.once('data', () => socket.destroy())
    socket.setTimeout(2000, () => socket.destroy())
  })
  try {
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve) })
    const address = server.address(); assert.ok(address && typeof address === 'object')
    const binding = primeGraphPlaywrightBinding(process.env.TOCKTEAM_GRAPH_PLAYWRIGHT_MODULE, root)
    await assert.rejects(binding.chromium.connectOverCDP(`http://127.0.0.1:${address.port}`, { timeout: 2000 }))
    assert.ok(prefixes.length > 0, 'The real installed CDP flow must create an artifact directory')
    assert.ok(prefixes.every(prefix => prefix.startsWith(join(root, 'playwright-temp', 'playwright-artifacts-'))), `Uncontained artifact prefix: ${prefixes.join(',')}`)
    assert.deepEqual(fs.readdirSync(join(root, 'playwright-temp')), [])
    assert.equal(process.env.TMPDIR, originalTmp)
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()))
    fs.rmSync(root, { recursive: true, force: true })
  }
})
