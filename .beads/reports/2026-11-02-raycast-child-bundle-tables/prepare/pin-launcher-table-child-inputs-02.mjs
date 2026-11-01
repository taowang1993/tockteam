import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { constants } from 'node:fs'
import { lstat, mkdir, open, readFile, realpath } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const output = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-inputs-01.noindex'
const expectedHead = '3f86e399a1162ba5dc47edd4674ef63a8b1db9cb'
const maxPaths = 2048
const maxSourceBytes = 2 * 1024 * 1024
const maxAggregateSourceBytes = 256 * 1024 * 1024
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const git = (args, maxBuffer = 4 * 1024 * 1024) => execFileSync('/usr/bin/git', args, { cwd: repo, maxBuffer })
const head = () => git(['rev-parse', 'HEAD'], 4096).toString('utf8').trim()
const status = () => git(['status', '--porcelain', '--untracked-files=all'], 1024 * 1024).toString('utf8')
const repoGuard = () => {
  assert.equal(head(), expectedHead, 'Unexpected repository HEAD')
  assert.equal(status(), '', 'Repository is not clean')
}
const identity = value => ({
  dev: String(value.dev), ino: String(value.ino), uid: String(value.uid), mode: Number(value.mode),
  size: String(value.size), mtimeNs: String(value.mtimeNs), ctimeNs: String(value.ctimeNs),
})
const validateFile = (path, info, maximum) => {
  assert.ok(info.isFile(), `Expected a regular file: ${path}`)
  assert.equal(Number(info.mode & 0o022n), 0, `File is group/world writable: ${path}`)
  assert.equal(String(info.uid), String(process.getuid()), `File is not current-user owned: ${path}`)
  assert.ok(Number(info.size) <= maximum, `File exceeds byte cap: ${path}`)
}

async function checkedFile(path, maximum, retain = false) {
  const canonical = await realpath(path)
  assert.equal(canonical, path, `Path resolves through a symlink: ${path}`)
  const pathBefore = await lstat(path, { bigint: true })
  validateFile(path, pathBefore, maximum)
  const handle = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  const digest = createHash('sha256')
  const block = Buffer.alloc(64 * 1024)
  const retained = retain ? [] : undefined
  let bytes = 0
  try {
    const fdBefore = await handle.stat({ bigint: true })
    assert.deepEqual(identity(fdBefore), identity(pathBefore), `Opened file differs from path: ${path}`)
    for (;;) {
      const { bytesRead } = await handle.read(block, 0, block.length, null)
      if (bytesRead === 0) break
      digest.update(block.subarray(0, bytesRead))
      if (retained) {
        assert.ok(bytes + bytesRead <= 65536, `Retained file exceeds 64 KiB: ${path}`)
        retained.push(Buffer.from(block.subarray(0, bytesRead)))
      }
      bytes += bytesRead
    }
    const fdAfter = await handle.stat({ bigint: true })
    const pathAfter = await lstat(path, { bigint: true })
    assert.deepEqual(identity(fdAfter), identity(fdBefore), `Opened file changed while read: ${path}`)
    assert.deepEqual(identity(pathAfter), identity(pathBefore), `Path identity changed while read: ${path}`)
    assert.equal(await realpath(path), canonical, `Canonical path changed: ${path}`)
    assert.equal(bytes, Number(pathBefore.size), `Byte count changed: ${path}`)
  } finally {
    await handle.close()
  }
  assert.deepEqual(identity(await lstat(path, { bigint: true })), identity(pathBefore), `Path changed after close: ${path}`)
  return {
    pin: { path: canonical, bytes, sha256: digest.digest('hex'), identity: identity(pathBefore) },
    content: retained ? Buffer.concat(retained) : undefined,
  }
}

async function verifyPin(pin) {
  const again = (await checkedFile(pin.path, pin.bytes)).pin
  assert.equal(again.bytes, pin.bytes)
  assert.equal(again.sha256, pin.sha256, `Hash changed: ${pin.path}`)
  assert.deepEqual(again.identity, pin.identity, `Identity changed: ${pin.path}`)
}

async function writeJsonExclusive(name, value) {
  const bytes = Buffer.from(JSON.stringify(value, null, 2) + '\n')
  assert.ok(bytes.length <= 65536, `JSON exceeds 65,536-byte limit: ${name}`)
  const path = join(output, name)
  const directory = await lstat(output, { bigint: true })
  assert.ok(directory.isDirectory() && !directory.isSymbolicLink())
  assert.equal(await realpath(output), output)
  assert.equal(String(directory.uid), String(process.getuid()))
  assert.equal(Number(directory.mode & 0o777n), 0o700)
  const handle = await open(path, 'wx', 0o600)
  try {
    await handle.writeFile(bytes)
    await handle.sync()
  } finally {
    await handle.close()
  }
  const fileInfo = await lstat(path, { bigint: true })
  assert.ok(fileInfo.isFile() && !fileInfo.isSymbolicLink())
  assert.equal(String(fileInfo.uid), String(process.getuid()))
  assert.equal(Number(fileInfo.mode & 0o777n), 0o600)
  const readback = await readFile(path)
  assert.equal(readback.length, bytes.length)
  assert.equal(sha256(readback), sha256(bytes))
  JSON.parse(readback.toString('utf8'))
  return { file: name, bytes: bytes.length, sha256: sha256(bytes) }
}

async function main() {
  repoGuard()
  await assert.rejects(lstat(output), { code: 'ENOENT' }, 'Output directory must be absent')
  await mkdir(output, { mode: 0o700 })
  const outputStat = await lstat(output, { bigint: true })
  assert.ok(outputStat.isDirectory() && !outputStat.isSymbolicLink())
  assert.equal(await realpath(output), output)
  assert.equal(String(outputStat.uid), String(process.getuid()))
  assert.equal(Number(outputStat.mode & 0o777n), 0o700)
  assert.equal(Number(outputStat.mode & 0o022n), 0)
  repoGuard()

  const listed = git(['ls-files', '-z', '--', 'src', 'scripts', 'plugins/shared', 'plugins/skins/src', 'assets', 'package.json', 'pnpm-lock.yaml', 'dsh-source.json', 'tsconfig.json'])
  const paths = listed.toString('utf8').split('\0').filter(Boolean)
  assert.ok(paths.length > 0 && paths.length <= maxPaths, 'Tracked path bound exceeded')
  assert.equal(new Set(paths).size, paths.length)
  const sources = []
  let sourceBytes = 0
  for (const relativePath of paths) {
    const path = resolve(repo, relativePath)
    assert.ok(path.startsWith(repo + '/'), `Source path escaped repository: ${relativePath}`)
    const current = (await checkedFile(path, maxSourceBytes)).pin
    const gitBytes = git(['show', `HEAD:${relativePath}`], maxSourceBytes + 1)
    assert.ok(gitBytes.length <= maxSourceBytes, `Git blob exceeds source limit: ${relativePath}`)
    assert.equal(current.bytes, gitBytes.length, `Working/Git byte mismatch: ${relativePath}`)
    assert.equal(current.sha256, sha256(gitBytes), `Working/Git hash mismatch: ${relativePath}`)
    sourceBytes += current.bytes
    assert.ok(sourceBytes <= maxAggregateSourceBytes, 'Aggregate source byte bound exceeded')
    sources.push({ relativePath, ...current, gitBlobBytes: gitBytes.length, gitBlobSha256: sha256(gitBytes) })
  }

  const artifactSpecs = [
    ['plugins/trusted-raycast/vendor/google-translate.tar', 9031680, '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac'],
    ['plugins/trusted-raycast/vendor/kaomoji-search.tar', 5118976, '9b611940dc90e7ece19c370068d2eb087ea8d125613a034a70fbbb35390bc31f'],
    ['plugins/trusted-raycast/vendor/can-i-use.tar', 5954048, '0e23b06703ad85e91f9c6793c5de689204e9fe3bdb0fed3106a1324406bf3858'],
  ]
  const artifacts = []
  for (const [relativePath, bytes, expectedHash] of artifactSpecs) {
    const pin = (await checkedFile(join(repo, relativePath), 16 * 1024 * 1024)).pin
    assert.equal(pin.bytes, bytes)
    assert.equal(pin.sha256, expectedHash)
    artifacts.push(pin)
  }

  const stagedNode = (await checkedFile(join(repo, '.stage/node-runtime/bin/node'), 128 * 1024 * 1024)).pin
  assert.equal(stagedNode.bytes, 121911744)
  assert.equal(stagedNode.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')

  const rootRequire = createRequire(join(repo, 'package.json'))
  const packageJsonPath = await realpath(rootRequire.resolve('esbuild/package.json'))
  const esbuildRequire = createRequire(packageJsonPath)
  const packagePin = await checkedFile(packageJsonPath, 65536, true)
  const packageMetadata = JSON.parse(packagePin.content.toString('utf8'))
  assert.equal(packageMetadata.version, '0.25.12')
  const mainPath = await realpath(esbuildRequire.resolve('esbuild'))
  const mainModule = (await checkedFile(mainPath, 1024 * 1024)).pin
  const binaryPath = await realpath(esbuildRequire.resolve('@esbuild/darwin-arm64/bin/esbuild'))
  const platformBinary = (await checkedFile(binaryPath, 32 * 1024 * 1024)).pin

  const parts = []
  for (let start = 0; start < sources.length; start += 32) {
    const name = `source-pins-${String(parts.length + 1).padStart(3, '0')}.json`
    parts.push(await writeJsonExclusive(name, { head: expectedHead, firstIndex: start, rows: sources.slice(start, start + 32) }))
  }
  const pins = [...sources.map(({ path, bytes, sha256, identity }) => ({ path, bytes, sha256, identity })), ...artifacts, stagedNode, packagePin.pin, mainModule, platformBinary]
  for (const pin of pins) await verifyPin(pin)
  repoGuard()

  const index = {
    head: expectedHead,
    source: { count: sources.length, bytes: sourceBytes, parts },
    artifacts,
    stagedNode,
    esbuild: { version: packageMetadata.version, packageJson: packagePin.pin, mainModule, platformBinary },
    verificationLimits: {
      trackedPathsAtMost: maxPaths, perSourceBytesAtMost: maxSourceBytes,
      aggregateSourceBytesAtMost: maxAggregateSourceBytes, hashBlockBytes: 65536,
      gitBlobComparedAtHead: true, fullSha256Hex: true,
      pathFdIdentityBeforeAfterAndAfterClose: true,
      artifactsAtMost: 16 * 1024 * 1024, stagedNodeAtMost: 128 * 1024 * 1024,
      packageJsonAtMost: 65536, esbuildMainAtMost: 1024 * 1024, esbuildBinaryAtMost: 32 * 1024 * 1024,
    },
    effects: {
      sourceContentsRetained: false, artifactBytesExecutedOrExtracted: false,
      stagedNodeExecuted: false, esbuildImportedOrExecuted: false,
      testsOrBuildsRun: false, completeDynamicRuntimeClosureClaimed: false,
      packageOriginAuthenticated: false,
    },
  }
  const indexPin = await writeJsonExclusive('index.json', index)
  repoGuard()
  for (const pin of pins) await verifyPin(pin)
  repoGuard()
  console.log(JSON.stringify({ directory: output, head: expectedHead, sourceCount: sources.length, sourceBytes, partCount: parts.length, parts, index: indexPin }))
}

main().catch(error => {
  console.error(error?.stack ?? String(error))
  process.exitCode = 1
})
