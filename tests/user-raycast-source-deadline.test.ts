import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { UserRaycastRegistry } from '../src/user-raycast-registry.ts'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'

test('one source-review deadline cancels a hanging Git fallback and retains the previous review', { timeout: 10000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-source-deadline-'))
  const children = observeSpawnedChildren(t)
  const revision = 'a'.repeat(40), rootTree = 'b'.repeat(40), extensionsTree = 'c'.repeat(40), selectedTree = 'd'.repeat(40)
  const files = new Map([
    ['package.json', Buffer.from(JSON.stringify({ name: 'deadline-fixture', title: 'Deadline Fixture', license: 'MIT', commands: [{ name: 'generate', mode: 'no-view' }] }))],
    ['package-lock.json', Buffer.from(JSON.stringify({ name: 'deadline-fixture', lockfileVersion: 3 }))],
    ['src/generate.ts', Buffer.from('export default () => "inert source"\n')],
  ])
  const blobSha = (bytes: Buffer) => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')
  let limited = false
  const server = createServer((request, response) => {
    if (limited) { response.writeHead(403, { 'x-ratelimit-remaining': '0' }).end(); return }
    const path = request.url ?? ''
    const json = (value: unknown) => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(value)) }
    if (path.endsWith('/git/ref/heads/main')) { json({ object: { sha: revision } }); return }
    if (path.endsWith(`/git/commits/${revision}`)) { json({ tree: { sha: rootTree } }); return }
    if (path.endsWith(`/git/trees/${rootTree}`)) { json({ sha: rootTree, tree: [{ path: 'extensions', type: 'tree', sha: extensionsTree }] }); return }
    if (path.endsWith(`/git/trees/${extensionsTree}`)) { json({ sha: extensionsTree, tree: [{ path: 'deadline-fixture', type: 'tree', sha: selectedTree }] }); return }
    if (path.endsWith(`/git/trees/${selectedTree}?recursive=1`)) { json({ sha: selectedTree, tree: [...files].map(([path, bytes]) => ({ path, type: 'blob', mode: '100644', size: bytes.length, sha: blobSha(bytes) })) }); return }
    const blob = [...files.values()].find(bytes => path.endsWith(`/git/blobs/${blobSha(bytes)}`))
    if (blob) { json({ sha: blobSha(blob), size: blob.length, encoding: 'base64', content: blob.toString('base64') }); return }
    response.writeHead(404).end()
  })
  const overall = new AbortController(), fallback = new AbortController()
  const marker = join(root, 'fake-git.json'), gitPath = join(root, 'fake-git')
  let pending: Promise<unknown> | undefined
  t.after(async () => {
    overall.abort(); fallback.abort()
    await pending?.catch(() => {})
    await new Promise<void>(resolve => server.close(() => resolve()))
    for (const child of children.matching(args => args[0] === gitPath)) child.assertRetired()
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed source-deadline fixture: ${root}`)
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address(); assert.ok(address && typeof address !== 'string')
  // The reader treats the marker's existence as a complete Git invocation.
  writeFileSync(gitPath, `#!${process.execPath}
const fs = require('node:fs')
const marker = ${JSON.stringify(marker)}
fs.writeFileSync(marker + '.pending', JSON.stringify({ pid: process.pid, cwd: process.cwd(), args: process.argv.slice(2) }))
fs.renameSync(marker + '.pending', marker)
setInterval(() => {}, 1000)
`, { mode: 0o700 })
  const registry = new UserRaycastRegistry(join(root, 'registry'), { baseUrl: `http://127.0.0.1:${address.port}`, gitPath })
  const previous = await registry.prepare('deadline-fixture', 'generate')
  limited = true
  const originalTimeout = AbortSignal.timeout
  let reviewDeadlines = 0
  t.mock.method(AbortSignal, 'timeout', (milliseconds: number) => {
    if (milliseconds !== 180000) return originalTimeout(milliseconds)
    return ++reviewDeadlines === 1 ? overall.signal : fallback.signal
  })
  pending = registry.prepare('deadline-fixture', 'generate')
  void pending.catch(() => {})
  for (let attempt = 0; !existsSync(marker) && attempt < 300; attempt++) await delay(10)
  assert.equal(existsSync(marker), true, 'the owned fake Git reaches its hanging operation')
  const tool = JSON.parse(readFileSync(marker, 'utf8')) as { pid: number; cwd: string; args: string[] }
  const receipt = children.capture(tool.pid)
  receipt.assertRunning()
  assert.ok(tool.args.includes('clone'))
  assert.equal(reviewDeadlines, 2)
  assert.equal(fallback.signal.aborted, false, 'the fallback-local deadline has not expired')
  overall.abort(new Error('review deadline expired'))
  await assert.rejects(pending, /canceled or timed out/)
  receipt.assertRetired()
  assert.equal(fallback.signal.aborted, false, 'only the original review deadline cancels this fallback')
  assert.equal(registry.inspect()?.digest, previous.digest)
  assert.equal(readFileSync(join(registry.sourceDirectory(previous.digest), 'src/generate.ts'), 'utf8'), 'export default () => "inert source"\n')
  assert.equal(existsSync(tool.cwd), false, 'the owned fallback workspace is removed after cancellation')
})
