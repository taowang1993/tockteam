import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  chmodSync, existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { test } from 'node:test'

const repo = '/Users/taowang/projects/tockteam'
const stage = dirname(dirname(fileURLToPath(import.meta.url)))
const processOwnership = await import(pathToFileURL(join(repo, 'scripts/trusted-raycast-process.mjs')).href)
const { hasOwnedChildRetired, spawnOwnedChild, stopOwnedChild } = processOwnership

function rootIdentity(path) {
  const stat = lstatSync(path)
  return Object.freeze({ dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode & 0o7777 })
}

function assertPrivateRoot(path, identity) {
  const stat = lstatSync(path)
  assert.equal(stat.isDirectory(), true, 'private test root must remain a directory')
  assert.equal(stat.isSymbolicLink(), false, 'private test root must not be a symlink')
  assert.equal(stat.dev, identity.dev, 'private test root device changed')
  assert.equal(stat.ino, identity.ino, 'private test root inode changed')
  assert.equal(stat.uid, identity.uid, 'private test root owner changed')
  assert.equal(identity.uid, process.getuid(), 'private test root must belong to current user')
  assert.equal(stat.mode & 0o7777, 0o700, 'private test root mode changed')
}

async function collectOwned(child, timeoutMs, outputLimit) {
  let timer
  let total = 0
  let stdout = ''
  let stderr = ''
  const completed = new Promise((resolve, reject) => {
    const collect = (which) => chunk => {
      total += chunk.byteLength
      if (total > outputLimit) {
        reject(new Error('offline fixture output exceeded its bound'))
        return
      }
      if (which === 'stdout') stdout += chunk.toString('utf8')
      else stderr += chunk.toString('utf8')
    }
    child.stdout?.on('data', collect('stdout'))
    child.stderr?.on('data', collect('stderr'))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout, stderr }))
  })
  void completed.catch(() => {})
  try {
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error('offline fixture process timed out')), timeoutMs)
    })
    return await Promise.race([completed, timeout])
  } finally {
    clearTimeout(timer)
    await stopOwnedChild(child, 250, true)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'offline fixture process group must be retired')
  }
}

test('native URL delivery fixture remains fully injected and fake-only', {
  skip: process.platform !== 'darwin',
  timeout: 90_000,
}, async t => {
  const pins = JSON.parse(readFileSync(join(stage, 'source-pins.json'), 'utf8'))
  const digest = bytes => createHash('sha256').update(bytes).digest('hex')
  for (const [file, expected] of Object.entries(pins.sourcePins)) assert.equal(digest(readFileSync(join(stage, file))), expected, file)
  for (const row of pins.repo.relevantSources) assert.equal(digest(readFileSync(join(repo, row.path))), row.sha256, row.path)
  for (const row of pins.sdk.headers) assert.equal(digest(readFileSync(join(pins.sdk.base, row.path))), row.sha256, row.path)
  assert.equal(realpathSync(pins.sdk.base), pins.sdk.base)
  const root = mkdtempSync(join(tmpdir(), 'tockteam-system-url-fixture.noindex-'))
  chmodSync(root, 0o700)
  const canonicalRoot = realpathSync(root)
  assert.equal(canonicalRoot, root, 'private test root must have a canonical path')
  const identity = rootIdentity(root)
  assert.equal(identity.uid, process.getuid())
  assert.equal(identity.mode, 0o700)

  const binary = join(root, 'system-url-fixture')
  const helperObject = join(root, 'system-url-helper.o')
  const modules = join(root, 'modules')
  const children = []
  let cleanupErrors = []
  try {
    const sdk = pins.sdk.base
    const clangxx = '/Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/clang++'
    const fixture = join(stage, 'tests/fixtures/raycast-system-url-delivery-native.mm')
    const compiler = spawnOwnedChild(clangxx, [
      '-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-fobjc-arc', '-fblocks', '-O2', '-Wall', '-Wextra',
      '-I', join(repo, 'src'), '-I', join(stage, 'scripts'),
      '-framework', 'Foundation', '-framework', 'CoreServices',
      fixture, '-o', binary,
    ], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    children.push(compiler)
    const compile = await collectOwned(compiler, 60_000, 1024 * 1024)
    assert.equal(compile.code, 0, 'offline fixture compilation must succeed: ' + compile.stderr)
    const image = readFileSync(binary)
    assert.equal(image.readUInt32BE(0), 0xcafebabe, 'offline fixture must be a universal Mach-O')
    assert.equal(image.readUInt32BE(4), 2)
    assert.deepEqual([image.readUInt32BE(8), image.readUInt32BE(28)].sort(), [0x1000007, 0x100000c])

    const helperCompiler = spawnOwnedChild(clangxx, [
      '-arch', 'arm64', '-arch', 'x86_64', '-mmacosx-version-min=12.0', '-isysroot', sdk,
      '-fobjc-arc', '-fblocks', '-O2', '-Wall', '-Wextra',
      '-I', join(repo, 'src'), '-I', join(stage, 'scripts'),
      '-c', join(stage, 'scripts/raycast-system-url-delivery-helper.mm'), '-o', helperObject,
    ], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: modules },
    })
    children.push(helperCompiler)
    const helperCompile = await collectOwned(helperCompiler, 60_000, 1024 * 1024)
    assert.equal(helperCompile.code, 0, 'native helper compile-only check must succeed: ' + helperCompile.stderr)
    const helperStat = lstatSync(helperObject)
    assert.equal(helperStat.isFile(), true, 'helper object must be a regular file')
    assert.ok(helperStat.size > 0, 'helper object must not be empty')

    const runner = spawnOwnedChild(binary, [], {
      shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    })
    children.push(runner)
    const result = await collectOwned(runner, 10_000, 64 * 1024)
    assert.equal(result.code, 0, 'fake-only native callback assertions must pass: ' + result.stdout + result.stderr)
    assert.equal(result.stderr, '')
    const report = JSON.parse(result.stdout)
    assert.equal(report.passed, true)
    assert.ok(Number.isInteger(report.cases) && report.cases >= 15)
    assert.equal(report.nativeEffects, 0)
    assert.ok(Number.isInteger(report.fakeSendCallbacks))
    t.diagnostic(`fake-only native fixture cases=${report.cases}; send callbacks=${report.fakeSendCallbacks}; nativeEffects=0`)
  } finally {
    for (const child of children) {
      try {
        if (!hasOwnedChildRetired(child, { group: true })) await stopOwnedChild(child, 250, true)
        assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'fixture process group retirement must be proven')
      } catch (error) { cleanupErrors.push(error) }
    }
    if (cleanupErrors.length === 0) {
      try {
        assertPrivateRoot(root, identity)
        rmSync(root, { recursive: true, force: false })
        assert.equal(existsSync(root), false, 'private test root must be removed')
      } catch (error) { cleanupErrors.push(error) }
    }
    if (existsSync(root)) t.diagnostic(`private test root retained because cleanup proof failed: ${root}`)
    if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'offline fixture process or root cleanup failed')
  }
})
