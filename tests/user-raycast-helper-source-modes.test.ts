import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { UserRaycastRegistry } from '../src/user-raycast-registry.ts'

const sha = (bytes: Buffer): string => createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex')

test('public helper source preserves reviewed executable mode and rejects unsupported modes', { timeout: 10_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-mode-'))
  let revision = 'a'.repeat(40)
  let rootTree = 'b'.repeat(40)
  let extensionsTree = 'c'.repeat(40)
  let selectedTree = 'd'.repeat(40)
  const helper = Buffer.from('#!/bin/sh\nprintf helper\n')
  const blobs = new Map([
    ['package.json', Buffer.from(JSON.stringify({ name: 'helper-mode-fixture', title: 'Helper Mode Fixture', license: 'MIT', commands: [{ name: 'show', title: 'Show', mode: 'no-view' }] }))],
    ['package-lock.json', Buffer.from(JSON.stringify({ name: 'helper-mode-fixture', lockfileVersion: 3, packages: { '': { name: 'helper-mode-fixture' } } }))],
    ['src/show.ts', Buffer.from("export default () => { throw Error('fixture source stays inert') }\n")],
    ['assets/helper', helper],
  ])
  let helperMode = '100755'
  const server = createServer((request, response) => {
    const path = request.url ?? ''
    const entries = [...blobs].map(([name, bytes]) => ({ path: name, type: 'blob', mode: name === 'assets/helper' ? helperMode : '100644', size: bytes.length, sha: sha(bytes) }))
    const json = (body: unknown) => { response.setHeader('content-type', 'application/json'); response.end(JSON.stringify(body)) }
    if (path.endsWith('/git/ref/heads/main')) json({ object: { sha: revision } })
    else if (path.endsWith(`/git/commits/${revision}`)) json({ tree: { sha: rootTree } })
    else if (path.endsWith(`/git/trees/${rootTree}`)) json({ sha: rootTree, tree: [{ path: 'extensions', type: 'tree', sha: extensionsTree }] })
    else if (path.endsWith(`/git/trees/${extensionsTree}`)) json({ sha: extensionsTree, tree: [{ path: 'helper-mode-fixture', type: 'tree', sha: selectedTree }] })
    else if (path.endsWith(`/git/trees/${selectedTree}?recursive=1`)) json({ sha: selectedTree, truncated: false, tree: entries })
    else if (path.includes('/git/blobs/')) {
      const entry = entries.find(item => path.endsWith(`/${item.sha}`))
      const bytes = entry && blobs.get(entry.path)
      if (!entry || !bytes) { response.writeHead(404).end(); return }
      json({ sha: entry.sha, size: bytes.length, encoding: 'base64', content: bytes.toString('base64') })
    } else response.writeHead(404).end()
  })
  t.after(async () => {
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()))
    rmSync(root, { recursive: true, force: true })
  })
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const registry = new UserRaycastRegistry(join(root, 'registry'), { baseUrl: `http://127.0.0.1:${address.port}` })

  const executable = await registry.prepare('helper-mode-fixture', 'show')
  const executablePath = join(registry.sourceDirectory(executable.digest), 'assets/helper')
  assert.equal(readFileSync(executablePath).compare(helper), 0)
  assert.equal(lstatSync(executablePath).mode & 0o777, 0o700)
  assert.equal(lstatSync(registry.sourceDirectory(executable.digest)).mode & 0o777, 0o700)
  assert.equal(lstatSync(join(root, 'registry', 'stage')).mode & 0o777, 0o700)

  helperMode = '100644'
  revision = 'e'.repeat(40)
  rootTree = 'f'.repeat(40)
  extensionsTree = '0'.repeat(40)
  selectedTree = '1'.repeat(40)
  const ordinary = await registry.prepare('helper-mode-fixture', 'show')
  const ordinaryPath = join(registry.sourceDirectory(ordinary.digest), 'assets/helper')
  assert.notEqual(ordinary.digest, executable.digest)
  assert.equal(readFileSync(ordinaryPath).compare(helper), 0)
  assert.equal(lstatSync(ordinaryPath).mode & 0o777, 0o600)

  const lastGood = registry.inspect()
  assert.equal(lastGood?.digest, ordinary.digest)
  for (const unsupportedMode of ['120000', '100775']) {
    helperMode = unsupportedMode
    await assert.rejects(registry.prepare('helper-mode-fixture', 'show'), /unsupported file/i)
    assert.equal(registry.inspect()?.digest, ordinary.digest)
    assert.equal(readFileSync(ordinaryPath).compare(helper), 0)
    assert.equal(lstatSync(ordinaryPath).mode & 0o777, 0o600)
  }
  helperMode = '100755'
  const previousMask = process.umask(0o400)
  try {
    await assert.rejects(registry.prepare('helper-mode-fixture', 'show'), { code: 'EACCES' }, 'An unreadable new directory fails before replacing the last review')
    assert.equal(registry.inspect()?.digest, ordinary.digest, 'Restrictive defaults preserve the last readable review')
    const directory = registry.sourceDirectory(ordinary.digest)
    assert.equal(lstatSync(directory).mode & 0o777, 0o700)
    assert.equal(lstatSync(join(directory, 'assets')).mode & 0o777, 0o700)
    assert.equal(lstatSync(join(directory, 'assets/helper')).mode & 0o777, 0o600)
    assert.equal(lstatSync(join(directory, 'package.json')).mode & 0o777, 0o600)
  } finally {
    process.umask(previousMask)
    for (const path of ['stage', 'stage/source', 'stage/source/assets', 'stage/source/src']) {
      const directory = join(root, 'registry', path)
      if (existsSync(directory)) chmodSync(directory, 0o700)
    }
  }
})

test('rate-limited Git fallback preserves executable helper mode and rejects symlink helpers', { timeout: 60_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-git-'))
  let server: ReturnType<typeof createServer> | undefined
  t.after(async () => {
    if (server?.listening) await new Promise<void>(resolve => server!.close(() => resolve()))
    rmSync(root, { recursive: true, force: true })
  })
  const repo = join(root, 'repo')
  const selected = join(repo, 'extensions', 'helper-mode-fixture')
  mkdirSync(join(selected, 'src'), { recursive: true })
  mkdirSync(join(selected, 'assets'), { recursive: true })
  const env = { PATH: '/opt/homebrew/bin:/usr/bin:/bin', HOME: root, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: '/dev/null', GIT_TERMINAL_PROMPT: '0' }
  const git = (...args: string[]): string => execFileSync('/opt/homebrew/bin/git', ['-C', repo, '-c', 'user.name=TockTeam Test', '-c', 'user.email=test@example.invalid', ...args], { env, encoding: 'utf8', timeout: 15_000 }).trim()
  execFileSync('/opt/homebrew/bin/git', ['init', '-b', 'main', repo], { env, timeout: 15_000 })
  const helper = Buffer.from('#!/bin/sh\nprintf helper\n')
  writeFileSync(join(selected, 'package.json'), JSON.stringify({ name: 'helper-mode-fixture', title: 'Helper Mode Fixture', license: 'MIT', commands: [{ name: 'show', mode: 'no-view' }] }))
  writeFileSync(join(selected, 'package-lock.json'), JSON.stringify({ name: 'helper-mode-fixture', lockfileVersion: 3, packages: { '': { name: 'helper-mode-fixture' } } }))
  writeFileSync(join(selected, 'src/show.ts'), "export default () => { throw Error('fallback source stays inert') }\n")
  writeFileSync(join(selected, 'assets/helper'), helper, { mode: 0o700 })
  git('add', 'extensions/helper-mode-fixture')
  git('update-index', '--chmod=+x', 'extensions/helper-mode-fixture/assets/helper')
  git('commit', '-m', 'first helper source')

  server = createServer((_request, response) => response.writeHead(403, { 'x-ratelimit-remaining': '0' }).end())
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject)
    server.listen(0, '127.0.0.1', resolve)
  })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const registry = new UserRaycastRegistry(join(root, 'registry'), { baseUrl: `http://127.0.0.1:${address.port}`, repositoryUrl: pathToFileURL(repo).href, gitPath: '/opt/homebrew/bin/git' })

  const executable = await registry.prepare('helper-mode-fixture', 'show')
  const executablePath = join(registry.sourceDirectory(executable.digest), 'assets/helper')
  assert.equal(readFileSync(executablePath).compare(helper), 0)
  assert.equal(lstatSync(executablePath).mode & 0o777, 0o700)
  assert.equal(git('ls-tree', 'HEAD', 'extensions/helper-mode-fixture/assets/helper').split(' ')[0], '100755')

  git('update-index', '--chmod=-x', 'extensions/helper-mode-fixture/assets/helper')
  git('commit', '-m', 'remove helper execute bit')
  const ordinary = await registry.prepare('helper-mode-fixture', 'show')
  const ordinaryPath = join(registry.sourceDirectory(ordinary.digest), 'assets/helper')
  assert.notEqual(ordinary.digest, executable.digest)
  assert.equal(readFileSync(ordinaryPath).compare(helper), 0)
  assert.equal(lstatSync(ordinaryPath).mode & 0o777, 0o600)
  assert.equal(git('ls-tree', 'HEAD', 'extensions/helper-mode-fixture/assets/helper').split(' ')[0], '100644')

  rmSync(join(selected, 'assets/helper'))
  symlinkSync('../src/show.ts', join(selected, 'assets/helper'))
  git('add', 'extensions/helper-mode-fixture')
  git('commit', '-m', 'replace helper with symlink')
  await assert.rejects(registry.prepare('helper-mode-fixture', 'show'), /unsupported|link|mode/i)
  assert.equal(registry.inspect()?.digest, ordinary.digest)
  assert.equal(readFileSync(ordinaryPath).compare(helper), 0)
  assert.equal(lstatSync(ordinaryPath).mode & 0o777, 0o600)
})
