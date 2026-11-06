import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { Script } from 'node:vm'
import test from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { resolveUserRaycastImageAsset } from '../src/user-raycast-image-assets.ts'
// @ts-expect-error First-party packaged image verification scene.
const { prepareImageProofFixture, startImageProofServer } = await import('../scripts/raycast-image-proof-scene.mjs')
// Existing first-party loopback port helper; no application launch.
const { freePort } = await import('../scripts/launcher-packaged-smoke.mjs')

test('packaged image fixture admits its command and resolves its approved asset', t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-image-fixture.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const source = join(root, 'source'); mkdirSync(source, { mode: 0o700 })
  const fixture = prepareImageProofFixture(source, 'http://127.0.0.1:48888/image.png')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const candidate = install.prepare(source, 'show')
  assert.equal(candidate.extensionId, 'image-pixel-proof')
  assert.equal(candidate.command, 'show')
  new Script(readFileSync(join(source, 'show.js'), 'utf8'))
  const data = resolveUserRaycastImageAsset('owned-red.png', join(source, 'assets'))
  assert.match(data, /^data:image\/png;base64,/u)
  const bytes = Buffer.from(data.slice(data.indexOf(',') + 1), 'base64')
  assert.equal(createHash('sha256').update(bytes).digest('hex'), fixture.asset.sha256)
  assert.equal(bytes.readUInt32BE(16), 32); assert.equal(bytes.readUInt32BE(20), 32)
})

test('packaged image fixture rejects outside URLs before creating any files', t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-image-url.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  for (const url of ['https://example.com/image.png', 'http://localhost:48888/image.png', 'http://user:pass@127.0.0.1:48888/image.png', 'http://127.0.0.1:0/image.png', 'http://127.0.0.1:65536/image.png', 'http://127.0.0.1:48888/image.png?query', 'http://127.0.0.1:48888/image.png#fragment']) {
    assert.throws(() => prepareImageProofFixture(root, url))
    assert.deepEqual(readdirSync(root), [])
  }
})

test('packaged image server serves only the declared PNG and closes its own connections', async t => {
  const root = mkdtempSync(join(resolve(import.meta.dirname, '../.cache'), 'raycast-image-server.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const url = `http://127.0.0.1:${await freePort()}/image.png`
  const fixture = prepareImageProofFixture(root, url)
  const bytes = readFileSync(join(root, 'assets/owned-red.png'))
  const server = await startImageProofServer(url, bytes)
  t.after(() => server.close())
  const response = await fetch(url)
  assert.equal(response.status, 200)
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), bytes)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), fixture.asset.sha256)
  const rejected = await fetch(url.replace('/image.png', '/other.png'))
  assert.equal(rejected.status, 404); await rejected.arrayBuffer()
  assert.deepEqual(server.requests.map((request: { status: number }) => request.status), [200, 404])
  await server.close(); await server.close()
})
