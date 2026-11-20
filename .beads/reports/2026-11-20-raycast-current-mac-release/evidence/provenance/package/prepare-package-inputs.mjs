import assert from 'node:assert/strict'
import fs, { constants } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const NODE = join(ROOT, '.stage/node-runtime/bin/node')
const NODE_SHA256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const PACKAGE_WORKER = join(WORK, 'package-worker.mjs')
const BUILD_WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/current-release-build-corrected.noindex-8G5a8P'
const BUILD_INPUTS = join(BUILD_WORK, 'input-manifest.json')
const BUILD_OWNER = join(BUILD_WORK, 'owner.json')
const BUILD_AFTER = join(BUILD_WORK, 'after.json')
const BUILD_INPUTS_SHA256 = '5c881881aadf6709bfe8d3ef3b8bccd6cfe1a6ceca0cabd7e07eb6f6f32cb258'
const BUILD_OWNER_SHA256 = '6b5e208b3aaa11649b1448b9ac630df04840b5b3e90a8e5fffdb8f3439ee5a3f'
const BUILD_AFTER_SHA256 = 'f0db62471a619cb48684c814dc635ae4f42e09549a3a8eef748e4a238b5a984f'
const BUILD_HEAD = '6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5'
const MAX_PACKAGES = 2048
const MAX_BASE_ENTRIES = 200_000
const MAX_PACKAGE_ENTRIES = 200_000
const MAX_PENDING = 100_000
const MAX_ENTRIES = MAX_BASE_ENTRIES + MAX_PACKAGE_ENTRIES + 20_000
const MAX_SECONDS = 300
const CHUNK_SIZE = 1024 * 1024
const MAX_JSON_BYTES = 2 * 1024 * 1024
const MAX_AFTER_BYTES = 128 * 1024 * 1024
const MAX_MANIFEST_BYTES = 512 * 1024 * 1024
const SHA256_RE = /^[a-f0-9]{64}$/u
const INSIDE = (base, path) => path === base || path.startsWith(`${base}${sep}`)
const SHA = bytes => createHash('sha256').update(bytes).digest('hex')

let initialWorkStat
let startedAt
let bytesPinned = 0
let fileCount = 0
let directoryCount = 0
let baseEntryCount
const entries = new Map()
const filePins = new Map()
const packageRoots = new Map()
const aliases = new Map()
const missingOptionalOrPeer = []
const submodules = []
const pending = []

function assertBudget() {
  assert.ok(Date.now() - startedAt <= MAX_SECONDS * 1000, 'Package input collection exceeded its five-minute bound')
  assert.ok(entries.size <= MAX_ENTRIES, `Package input collection exceeded ${MAX_ENTRIES} entries`)
  if (baseEntryCount !== undefined) assert.ok(entries.size <= baseEntryCount + MAX_PACKAGE_ENTRIES,
    `Additional package inputs exceeded ${MAX_PACKAGE_ENTRIES} entries`)
  assert.ok(pending.length <= MAX_PENDING, 'Pending package dependencies exceeded their bound')
  assert.ok(packageRoots.size <= MAX_PACKAGES, `Package dependency closure exceeded ${MAX_PACKAGES} packages`)
}

function assertWorkIdentity() {
  assert.equal(fs.realpathSync(WORK), WORK, 'Private package-preparation directory was redirected')
  const current = fs.lstatSync(WORK)
  assert.ok(current.isDirectory() && !current.isSymbolicLink())
  for (const key of ['dev', 'ino', 'uid', 'gid', 'mode']) {
    assert.equal(current[key], initialWorkStat[key], `Private package-preparation directory ${key} changed`)
  }
  assert.equal(current.uid, process.getuid(), 'Private package-preparation directory belongs to another user')
  assert.equal(current.mode & 0o777, 0o700, 'Private package-preparation directory must remain mode 700')
}

function manifestPath(path) {
  assert.ok(typeof path === 'string' && path.length > 0)
  assert.ok(isAbsolute(path), `Package input path must be absolute: ${path}`)
  const canonical = resolve(path)
  assert.equal(canonical, path, `Package input path is not canonical: ${path}`)
  return canonical
}

function sameIdentity(left, right, label) {
  for (const key of ['dev', 'ino', 'mode', 'size', 'uid', 'gid']) {
    assert.equal(left[key], right[key], `${label} ${key} changed while pinning`)
  }
}

function hashRegularFile(path) {
  const label = manifestPath(path)
  const pathBefore = fs.lstatSync(path)
  assert.ok(pathBefore.isFile() && !pathBefore.isSymbolicLink(), `Expected regular package input file: ${label}`)
  assert.ok(Number.isSafeInteger(pathBefore.size) && pathBefore.size >= 0, `Invalid package input size: ${label}`)
  const fd = fs.openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const fdBefore = fs.fstatSync(fd)
    assert.ok(fdBefore.isFile())
    sameIdentity(pathBefore, fdBefore, label)
    const sha256 = createHash('sha256')
    const sha512 = createHash('sha512')
    const buffer = Buffer.allocUnsafe(CHUNK_SIZE)
    let offset = 0
    while (offset < fdBefore.size) {
      assertBudget()
      const requested = Math.min(buffer.length, fdBefore.size - offset)
      const count = fs.readSync(fd, buffer, 0, requested, offset)
      assert.ok(count > 0, `Package input shortened while pinning: ${label}`)
      const chunk = buffer.subarray(0, count)
      sha256.update(chunk)
      sha512.update(chunk)
      offset += count
    }
    const eof = Buffer.allocUnsafe(1)
    assert.equal(fs.readSync(fd, eof, 0, 1, offset), 0, `Package input grew while pinning: ${label}`)
    sameIdentity(fdBefore, fs.fstatSync(fd), label)
    sameIdentity(fdBefore, fs.lstatSync(path), label)
    assert.equal(fs.realpathSync(path), path, `Package input path was redirected: ${label}`)
    bytesPinned += offset
    fileCount += 1
    return { path: label, mode: fdBefore.mode, bytes: offset, sha256: sha256.digest('hex'), sha512: sha512.digest('base64') }
  } finally {
    fs.closeSync(fd)
  }
}

function readRegularBounded(path, maximumBytes, label = manifestPath(path)) {
  const canonical = resolve(path)
  const pathBefore = fs.lstatSync(canonical)
  assert.ok(pathBefore.isFile() && !pathBefore.isSymbolicLink(), `${label} must be a regular nonlinked file`)
  assert.ok(Number.isSafeInteger(pathBefore.size) && pathBefore.size >= 0 && pathBefore.size <= maximumBytes,
    `${label} exceeds its ${maximumBytes}-byte read bound`)
  const fd = fs.openSync(canonical, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
  try {
    const fdBefore = fs.fstatSync(fd)
    assert.ok(fdBefore.isFile())
    sameIdentity(pathBefore, fdBefore, label)
    const bytes = Buffer.alloc(fdBefore.size)
    let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(fd, bytes, offset, Math.min(CHUNK_SIZE, bytes.length - offset), offset)
      assert.ok(count > 0, `${label} shortened while reading`)
      offset += count
    }
    const eof = Buffer.allocUnsafe(1)
    assert.equal(fs.readSync(fd, eof, 0, 1, offset), 0, `${label} grew while reading`)
    sameIdentity(fdBefore, fs.fstatSync(fd), label)
    sameIdentity(fdBefore, fs.lstatSync(canonical), label)
    assert.equal(fs.realpathSync(canonical), canonical, `${label} path was redirected`)
    return { path: manifestPath(canonical), mode: fdBefore.mode, bytes, sha256: SHA(bytes) }
  } finally {
    fs.closeSync(fd)
  }
}

function addEntry(entry) {
  assertBudget()
  assert.ok(entry.path && typeof entry.path === 'string')
  assert.equal(manifestPath(entry.path), entry.path, 'Manifest paths must be absolute and canonical')
  const current = entries.get(entry.path)
  if (current) {
    assert.deepEqual(current, entry, `Conflicting package input pins for ${entry.path}`)
    return current
  }
  entries.set(entry.path, entry)
  assertBudget()
  return entry
}

function pinMeasuredFile(measured) {
  const key = measured.path
  const existing = filePins.get(key)
  if (existing) {
    assert.equal(existing.mode, measured.mode, `Cached package input mode changed while reading ${key}`)
    assert.equal(existing.bytes, measured.bytes.length, `Cached package input size changed while reading ${key}`)
    assert.equal(existing.sha256, measured.sha256, `Cached package input bytes changed while reading ${key}`)
    return existing
  }
  const entry = addEntry({ path: key, kind: 'file', mode: measured.mode, bytes: measured.bytes.length, sha256: measured.sha256 })
  filePins.set(key, entry)
  bytesPinned += measured.bytes.length
  fileCount += 1
  return entry
}

function pinFile(path) {
  const canonical = manifestPath(resolve(path))
  const cached = filePins.get(canonical)
  if (cached) return { path: canonical, bytes: cached.bytes, sha256: cached.sha256 }
  const pin = hashRegularFile(canonical)
  const entry = addEntry({ path: pin.path, kind: 'file', mode: pin.mode, bytes: pin.bytes, sha256: pin.sha256 })
  filePins.set(canonical, entry)
  return { path: entry.path, bytes: entry.bytes, sha256: entry.sha256 }
}

function pinDirectory(path) {
  const canonical = manifestPath(resolve(path))
  const stat = fs.lstatSync(canonical)
  if (stat.isSymbolicLink()) return pinOne(canonical)
  assert.ok(stat.isDirectory(), `Expected package input directory: ${canonical}`)
  const children = fs.readdirSync(canonical).sort()
  const existed = entries.has(canonical)
  const entry = addEntry({ path: canonical, kind: 'directory', mode: stat.mode, children })
  if (!existed) directoryCount += 1
  return entry
}

function pinOne(path) {
  const canonical = manifestPath(resolve(path))
  const stat = fs.lstatSync(canonical)
  if (stat.isSymbolicLink()) {
    const target = fs.readlinkSync(canonical)
    return addEntry({ path: canonical, kind: 'symlink', mode: stat.mode, target })
  }
  if (stat.isDirectory()) return pinDirectory(canonical)
  assert.ok(stat.isFile(), `Unsupported package input type: ${canonical}`)
  return addEntry({ path: canonical, kind: 'file', mode: stat.mode, ...pinFile(canonical) })
}

function pinParents(path) {
  const canonical = resolve(path)
  if (!INSIDE(ROOT, canonical)) return
  let cursor = dirname(canonical)
  while (cursor !== ROOT && INSIDE(ROOT, cursor)) {
    const relativePath = relative(ROOT, cursor).split(sep).join('/')
    if (relativePath !== '.stage/node-runtime') pinDirectory(cursor)
    cursor = dirname(cursor)
  }
}

const SKIP_PACKAGE_TREE = new Set(['.git', '.cache', 'node_modules'])

function walkPackageTree(root) {
  const canonicalRoot = fs.realpathSync(root)
  assert.ok(INSIDE(ROOT, canonicalRoot), `Package dependency tree escaped repository: ${canonicalRoot}`)
  assert.ok(canonicalRoot !== ROOT, 'Repository root cannot be recursively inventoried as a dependency package')
  pinParents(canonicalRoot)
  const seen = new Set()
  const visit = path => {
    assertBudget()
    const stat = fs.lstatSync(path)
    if (stat.isSymbolicLink()) {
      const target = fs.realpathSync(path)
      assert.ok(INSIDE(ROOT, target), `Package dependency link escaped repository: ${path} -> ${target}`)
      const targetStat = fs.lstatSync(target)
      pinOne(path)
      if (targetStat.isFile()) pinFile(target)
      if (targetStat.isDirectory()) {
        if (SKIP_PACKAGE_TREE.has(target.split(sep).at(-1))) pinDirectory(target)
        else visit(target)
      }
      return
    }
    const canonical = fs.realpathSync(path)
    assert.ok(INSIDE(ROOT, canonical), `Package dependency path escaped repository: ${path}`)
    if (seen.has(canonical)) return
    seen.add(canonical)
    if (stat.isDirectory()) {
      pinDirectory(path)
      for (const name of fs.readdirSync(path).sort()) {
        const child = join(path, name)
        if (SKIP_PACKAGE_TREE.has(name)) {
          pinDirectory(child)
          continue
        }
        visit(child)
      }
      return
    }
    assert.ok(stat.isFile(), `Unsupported package dependency entry: ${manifestPath(path)}`)
    pinFile(path)
  }
  visit(canonicalRoot)
}

function gitBytes(...args) {
  return execFileSync('/usr/bin/git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', ROOT, ...args], {
    encoding: 'buffer', timeout: 10_000, maxBuffer: 32 * 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0' },
  })
}

function gitText(...args) {
  return gitBytes(...args).toString('utf8').trim()
}

function readJson(path, label, maximumBytes = MAX_JSON_BYTES) {
  const measured = readRegularBounded(path, maximumBytes, label)
  const pin = pinMeasuredFile(measured)
  try { return { value: JSON.parse(measured.bytes.toString('utf8')), pin: { path: pin.path, bytes: pin.bytes, sha256: pin.sha256 } } }
  catch (error) { throw new Error(`${label} is invalid JSON`, { cause: error }) }
}

function normalizeBasePath(path) {
  assert.ok(typeof path === 'string' && path.length > 0)
  if (isAbsolute(path)) {
    assert.equal(resolve(path), path, `Base manifest path is not canonical: ${path}`)
    return path
  }
  assert.ok(!path.startsWith('../') && path !== '..', `Relative base path escaped repository: ${path}`)
  const absolute = resolve(ROOT, path)
  assert.ok(INSIDE(ROOT, absolute), `Relative base path escaped repository: ${path}`)
  return absolute
}

function pinBaseManifest(base, owner) {
  assert.equal(base.schema, 'owned-current-release-build-inputs/v1')
  assert.equal(base.head, BUILD_HEAD)
  assert.ok(Array.isArray(base.entries))
  assert.equal(base.entries.length, 139_045, 'B2 base input row count changed')
  const headByPath = new Map(owner.submodules.map(row => [resolve(ROOT, row.path), row.head]))
  const paths = new Set()
  for (const original of base.entries) {
    const path = normalizeBasePath(original.path)
    assert.ok(!paths.has(path), `Duplicate B2 base input path: ${path}`)
    paths.add(path)
    let row = { ...original, path }
    if (row.kind === 'gitlink') {
      const head = headByPath.get(path)
      assert.match(head ?? '', /^[a-f0-9]{40}$/u, `B2 owner lacks the Gitlink HEAD for ${path}`)
      row = { ...row, head }
      submodules.push({ path, head })
    }
    addEntry(row)
    if (row.kind === 'file') {
      filePins.set(path, row)
      bytesPinned += row.bytes
      fileCount += 1
    } else if (row.kind === 'directory') directoryCount += 1
  }
  assert.equal(submodules.length, owner.submodules.length, 'B2 base Gitlinks and owner submodule rows differ')
  for (const row of owner.submodules) {
    assert.equal(row.clean, true)
    assert.equal(row.head, row.gitlink)
    const path = resolve(ROOT, row.path)
    assert.ok(paths.has(path), `B2 base input is missing Gitlink ${path}`)
  }
  baseEntryCount = base.entries.length

  const tracked = gitBytes('ls-files', '-z').toString('utf8').split('\0').filter(Boolean)
  for (const path of tracked) assert.ok(paths.has(resolve(ROOT, path)), `B2 base input is missing tracked path ${path}`)
  assert.equal(gitText('rev-parse', 'HEAD'), BUILD_HEAD, 'Current HEAD differs from the completed B2 build')
  assert.equal(gitText('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository or submodules are not clean')
  for (const row of owner.submodules) {
    const path = resolve(ROOT, row.path)
    assert.equal(gitText('-C', path, 'rev-parse', 'HEAD'), row.head, `Submodule HEAD changed: ${row.path}`)
    assert.equal(gitText('-C', path, 'status', '--porcelain=v1', '--untracked-files=all'), '', `Submodule is dirty: ${row.path}`)
    const gitlink = gitText('ls-tree', 'HEAD', '--', row.path).split(/\s+/u)[2]
    assert.equal(gitlink, row.gitlink, `Submodule Gitlink changed: ${row.path}`)
  }
  return { count: base.entries.length, trackedCount: tracked.length }
}

function pinReceipt(path, expectedSha256, label, maximumBytes = MAX_JSON_BYTES) {
  const measured = readRegularBounded(path, maximumBytes, label)
  assert.equal(measured.sha256, expectedSha256, `${label} differs from the accepted B2 pin`)
  pinMeasuredFile(measured)
  return measured
}

function packageNameParts(name) {
  assert.match(name, /^(?:@[a-z0-9._-]+\/)?[a-z0-9._-]+$/iu, `Invalid dependency name: ${name}`)
  return name.split('/')
}

function resolvePackage(importerRoot, name) {
  const parts = packageNameParts(name)
  let cursor = fs.realpathSync(importerRoot)
  while (INSIDE(ROOT, cursor)) {
    const candidate = join(cursor, 'node_modules', ...parts)
    if (fs.existsSync(candidate)) {
      const stat = fs.lstatSync(candidate)
      if (!stat.isDirectory() && !stat.isSymbolicLink()) throw new Error(`Resolved package is not a directory: ${candidate}`)
      const realRoot = fs.realpathSync(candidate)
      assert.ok(INSIDE(ROOT, realRoot), `Installed package escaped repository: ${name} -> ${realRoot}`)
      const packageJsonPath = join(realRoot, 'package.json')
      assert.ok(fs.existsSync(packageJsonPath), `Installed package has no package.json: ${name}`)
      const { value: metadata } = readJson(packageJsonPath, `${name} package.json`)
      assert.equal(metadata.name, name, `Resolved package name mismatch for ${name}`)
      return { importerRoot, name, candidate, realRoot, metadata }
    }
    if (cursor === ROOT) break
    const parent = dirname(cursor)
    if (parent === cursor || !INSIDE(ROOT, parent)) break
    cursor = parent
  }
  return undefined
}

function resolveDependencies({ importerRoot, metadata }) {
  const required = metadata.dependencies ?? {}
  const optional = metadata.optionalDependencies ?? {}
  const peers = metadata.peerDependencies ?? {}
  const enqueue = (name, kind) => {
    assert.ok(pending.length < MAX_PENDING, 'Pending package dependencies exceeded their bound')
    pending.push({ importerRoot, name, kind })
  }
  for (const name of Object.keys(required).sort()) enqueue(name, 'required')
  for (const name of Object.keys(optional).sort()) enqueue(name, 'optional')
  for (const name of Object.keys(peers).sort()) enqueue(name, 'peer')
}

function recordPackage(resolved, importerRoot, kind) {
  pinParents(resolved.candidate)
  pinOne(resolved.candidate)
  const rootPath = manifestPath(resolved.realRoot)
  const alias = {
    importer: manifestPath(importerRoot), name: resolved.name, kind,
    path: manifestPath(resolved.candidate), realPath: rootPath,
    version: String(resolved.metadata.version ?? 'unknown'),
  }
  aliases.set(`${alias.importer}\0${alias.name}\0${alias.path}`, alias)
  const key = `${resolved.metadata.name}@${resolved.metadata.version ?? 'unknown'}\0${rootPath}`
  const firstVisit = !packageRoots.has(key)
  if (firstVisit) {
    packageRoots.set(key, {
      name: resolved.metadata.name,
      version: String(resolved.metadata.version ?? 'unknown'),
      root: rootPath,
      manifest: manifestPath(join(resolved.realRoot, 'package.json')),
    })
    assert.ok(packageRoots.size <= MAX_PACKAGES, `Package dependency closure exceeded ${MAX_PACKAGES} packages`)
    walkPackageTree(resolved.realRoot)
  }
  return { importerRoot: resolved.realRoot, metadata: resolved.metadata, firstVisit }
}

function closeDependencyGraph(seedRows) {
  for (const seed of seedRows) resolveDependencies(seed)
  while (pending.length) {
    assertBudget()
    const request = pending.shift()
    const resolved = resolvePackage(request.importerRoot, request.name)
    if (!resolved) {
      if (request.kind === 'required') throw new Error(`Required package dependency is not installed: ${request.name} from ${request.importerRoot}`)
      missingOptionalOrPeer.push({ importer: manifestPath(request.importerRoot), name: request.name, kind: request.kind })
      continue
    }
    const recorded = recordPackage(resolved, request.importerRoot, request.kind)
    if (recorded.firstVisit) resolveDependencies(recorded)
  }
}

function pinUsedSymlinkTargets() {
  const roots = [
    ...[...packageRoots.values()].map(row => row.root),
    ...[...aliases.values()].map(row => row.path),
  ]
  const isPackagePath = path => roots.some(root => INSIDE(root, path))
  const links = [...entries.values()].filter(row => row.kind === 'symlink' && isPackagePath(row.path))
  for (const row of links) {
    if (row.kind !== 'symlink') continue
    const target = fs.realpathSync(row.path)
    assert.ok(INSIDE(ROOT, target), `Package dependency link escaped repository: ${row.path} -> ${target}`)
    if (!entries.has(target)) pinOne(target)
  }
  for (const row of links) assert.ok(entries.has(fs.realpathSync(row.path)), `Package symlink target is not pinned: ${row.path}`)
}

function saveWx0600(filename, value) {
  assertWorkIdentity()
  assert.match(filename, /^[a-z0-9][a-z0-9.-]*\.json$/u)
  const path = join(WORK, filename)
  assert.equal(dirname(path), WORK)
  const fd = fs.openSync(path, 'wx', 0o600)
  try {
    assertWorkIdentity()
    let written = 0
    let pendingText = ''
    const writeChunk = text => {
      const length = Buffer.byteLength(text)
      assert.ok(written + length <= MAX_MANIFEST_BYTES, `${filename} exceeds its serialization bound`)
      written += length
      pendingText += text
      if (pendingText.length >= 65_536) {
        fs.writeFileSync(fd, pendingText)
        pendingText = ''
      }
    }
    for (const chunk of jsonChunks(value)) writeChunk(chunk)
    writeChunk('\n')
    if (pendingText) fs.writeFileSync(fd, pendingText)
    fs.fsyncSync(fd)
    assert.equal(fs.fstatSync(fd).mode & 0o777, 0o600)
    assertWorkIdentity()
  } finally {
    fs.closeSync(fd)
  }
  return path
}

function* jsonChunks(value) {
  if (typeof value === 'string') {
    yield '"'
    let chunk = ''
    for (const character of value) {
      chunk += JSON.stringify(character).slice(1, -1)
      if (chunk.length >= 8192) { yield chunk; chunk = '' }
    }
    if (chunk) yield chunk
    yield '"'
  } else if (Array.isArray(value)) {
    yield '['
    for (let index = 0; index < value.length; index += 1) {
      if (index) yield ','
      yield* jsonChunks(value[index] === undefined ? null : value[index])
    }
    yield ']'
  } else if (value !== null && typeof value === 'object') {
    yield '{'
    let first = true
    for (const [key, child] of Object.entries(value)) {
      if (child === undefined) continue
      if (!first) yield ','
      first = false
      yield* jsonChunks(key)
      yield ':'
      yield* jsonChunks(child)
    }
    yield '}'
  } else {
    const encoded = JSON.stringify(value)
    assert.equal(typeof encoded, 'string', 'Unsupported manifest value')
    yield encoded
  }
}

function cliOptions() {
  const args = process.argv.slice(2)
  const result = new Map()
  while (args.length) {
    const key = args.shift()
    assert.ok(key === '--head' || key === '--package-worker-sha256', `Unexpected argument: ${key}`)
    assert.ok(!result.has(key), `Duplicate argument: ${key}`)
    const value = args.shift()
    assert.ok(value, `Missing value for ${key}`)
    result.set(key, value)
  }
  assert.match(result.get('--head') ?? '', /^[a-f0-9]{40}$/u, 'Root must supply the reviewed source HEAD')
  assert.match(result.get('--package-worker-sha256') ?? '', SHA256_RE, 'Root must supply the reviewed package-worker SHA-256')
  return { head: result.get('--head'), packageWorkerSha256: result.get('--package-worker-sha256') }
}

function verifyCurrentGit(head, owner) {
  assert.equal(head, BUILD_HEAD, 'Package preparation is tied to the completed B2 source HEAD')
  assert.equal(owner.head, head)
  assert.equal(gitText('rev-parse', 'HEAD'), head, 'Repository HEAD differs from the completed B2 build')
  assert.equal(gitText('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository or submodules are not clean')
  for (const row of owner.submodules) {
    const path = resolve(ROOT, row.path)
    assert.equal(gitText('-C', path, 'rev-parse', 'HEAD'), row.head, `Submodule HEAD changed: ${row.path}`)
    assert.equal(gitText('-C', path, 'status', '--porcelain=v1', '--untracked-files=all'), '', `Submodule is dirty: ${row.path}`)
    const gitlink = gitText('ls-tree', 'HEAD', '--', row.path).split(/\s+/u)[2]
    assert.equal(gitlink, row.gitlink, `Submodule Gitlink changed: ${row.path}`)
  }
}

function pinPackageSeed(name) {
  const resolved = resolvePackage(ROOT, name)
  assert.ok(resolved, `Required package tool is not installed: ${name}`)
  return recordPackage(resolved, ROOT, 'package-tool-seed')
}

function main() {
  startedAt = Date.now()
  initialWorkStat = fs.lstatSync(WORK)
  assert.ok(initialWorkStat.isDirectory() && !initialWorkStat.isSymbolicLink())
  assertWorkIdentity()
  const options = cliOptions()
  assert.equal(process.platform, 'darwin', 'Package input collection is pinned to this macOS host')
  assert.equal(process.version, 'v24.20.0', 'Package input collection must use staged Node v24.20.0')
  assert.equal(fs.realpathSync(process.execPath), fs.realpathSync(NODE), 'Package input collection must use the staged Node binary')
  assert.equal(process.env.HOME, '/Users/taowang', 'HOME must remain the normal user home')
  assert.equal(process.env.DSH_SOURCE, undefined, 'A DSH source override is not accepted')
  for (const name of ['owner.json', 'package-launch-plan.json', 'package-input-manifest.json', 'package-input-preparation-summary.json']) {
    assert.equal(fs.existsSync(join(WORK, name)), false, `Refusing to replace an existing package preparation artifact: ${name}`)
  }

  const buildOwnerRead = readRegularBounded(BUILD_OWNER, MAX_JSON_BYTES, 'B2 current-release owner')
  assert.equal(buildOwnerRead.sha256, BUILD_OWNER_SHA256, 'B2 owner differs from the accepted current-release pin')
  const buildOwner = JSON.parse(buildOwnerRead.bytes.toString('utf8'))
  pinMeasuredFile(buildOwnerRead)
  assert.equal(buildOwner.schema, 'owned-current-release-build-owner/v1')
  assert.equal(buildOwner.ready, true)
  assert.equal(buildOwner.root, ROOT)
  assert.equal(buildOwner.head, options.head)
  assert.equal(buildOwner.inputsFile, BUILD_INPUTS)
  assert.equal(buildOwner.inputsSha256, BUILD_INPUTS_SHA256)
  assert.ok(Array.isArray(buildOwner.submodules))

  const baseRead = readRegularBounded(BUILD_INPUTS, MAX_MANIFEST_BYTES, 'B2 full build input manifest')
  assert.equal(baseRead.sha256, BUILD_INPUTS_SHA256, 'B2 full build manifest differs from the accepted pin')
  pinMeasuredFile(baseRead)
  const base = JSON.parse(baseRead.bytes.toString('utf8'))
  const baseInfo = pinBaseManifest(base, buildOwner)
  const stagedNode = entries.get(NODE)
  assert.equal(stagedNode?.kind, 'file', 'B2 base manifest is missing staged Node')
  assert.equal(stagedNode.sha256, NODE_SHA256, 'Staged Node differs from the accepted B2 runtime pin')

  const afterRead = readRegularBounded(BUILD_AFTER, MAX_AFTER_BYTES, 'B2 full build after receipt')
  assert.equal(afterRead.sha256, BUILD_AFTER_SHA256, 'B2 after receipt differs from the accepted pin')
  pinMeasuredFile(afterRead)
  const after = JSON.parse(afterRead.bytes.toString('utf8'))
  assert.equal(after.schema, 'owned-current-release-build-phase/v1')
  assert.equal(after.phase, 'after')
  assert.equal(after.head, options.head)
  assert.equal(after.inputsFile, BUILD_INPUTS)
  assert.equal(after.inputsSha256, BUILD_INPUTS_SHA256)
  assert.equal(after.ownerSha256, BUILD_OWNER_SHA256)
  assert.equal(after.distMatchesBuild2, true)
  assert.equal(after.stageDiffAllowed, true)

  const workerRead = readRegularBounded(PACKAGE_WORKER, MAX_JSON_BYTES, 'Root-reviewed package-worker.mjs')
  assert.equal(workerRead.sha256, options.packageWorkerSha256, 'Package worker differs from Root-reviewed CLI SHA-256')
  pinMeasuredFile(workerRead)

  const requiredBasePaths = [
    'package.json', 'pnpm-lock.yaml', 'dsh-source.json', 'scripts/after-pack.cjs',
    'scripts/launcher-packaged-smoke.mjs', 'scripts/raycast-private-bundle.mjs', 'scripts/raycast-private-mac-package.mjs',
  ]
  for (const path of requiredBasePaths) {
    assert.ok(entries.has(resolve(ROOT, path)), `B2 base manifest is missing package source input ${path}`)
  }

  verifyCurrentGit(options.head, buildOwner)
  const packageSeeds = ['electron-builder', 'electron', 'pnpm'].map(pinPackageSeed)
  const electronSeed = packageSeeds.find(seed => seed.metadata.name === 'electron')
  assert.ok(electronSeed, 'Electron tool tree was not resolved')
  const electronManifest = electronSeed.metadata
  const electronRoot = packageRoots.get([...packageRoots.keys()].find(key => key.startsWith(`electron@${electronManifest.version ?? 'unknown'}\0`)))
  assert.ok(electronRoot, 'Electron package root was not recorded')
  const electronDist = join(electronRoot.root, 'dist')
  assert.ok(fs.statSync(electronDist).isDirectory(), 'Configured local Electron dist tree is missing')
  pinDirectory(electronDist)
  closeDependencyGraph(packageSeeds)
  // Six already sealed workspace aliases point at the repository package itself.
  // Pin its membership only; the build manifest and output receipt seal its content.
  pinDirectory(ROOT)
  pinUsedSymlinkTargets()

  const manifest = {
    schema: 'owned-current-mac-package-inputs/v1',
    head: options.head,
    entries: [...entries.values()].sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0),
  }
  const manifestPathOut = saveWx0600('package-input-manifest.json', manifest)
  const manifestRead = readRegularBounded(manifestPathOut, MAX_MANIFEST_BYTES, 'generated package input manifest')
  const summary = {
    schema: 'owned-current-mac-package-input-preparation/v1',
    root: ROOT,
    work: { path: WORK, dev: initialWorkStat.dev, ino: initialWorkStat.ino, uid: initialWorkStat.uid, gid: initialWorkStat.gid, mode: initialWorkStat.mode },
    head: options.head,
    packageWorker: { path: PACKAGE_WORKER, sha256: workerRead.sha256, rootSuppliedReviewedSha256: true },
    packageInputManifest: { path: manifestPathOut, sha256: manifestRead.sha256, bytes: manifestRead.bytes.length, mode: 0o100600, entries: manifest.entries.length },
    baseBuild: {
      path: BUILD_WORK,
      inputManifest: { path: BUILD_INPUTS, sha256: baseRead.sha256, bytes: baseRead.bytes.length, baseEntries: baseInfo.count },
      owner: { path: BUILD_OWNER, sha256: buildOwnerRead.sha256 },
      after: { path: BUILD_AFTER, sha256: afterRead.sha256, bytes: afterRead.bytes.length },
      baseRowsPreservedExceptAbsolutePathsAndGitlinkHeads: true,
    },
    stagedNode: { path: NODE, sha256: stagedNode.sha256, includedInB2Base: true },
    packageDependencyClosure: {
      seedPackages: ['electron-builder', 'electron', 'pnpm'],
      packageCount: packageRoots.size,
      packages: [...packageRoots.values()].sort((a, b) => a.root < b.root ? -1 : a.root > b.root ? 1 : 0),
      aliases: [...aliases.values()].sort((a, b) => `${a.importer}\0${a.name}\0${a.path}`.localeCompare(`${b.importer}\0${b.name}\0${b.path}`)),
      missingOptionalOrPeer: missingOptionalOrPeer.sort((a, b) => `${a.importer}\0${a.name}\0${a.kind}`.localeCompare(`${b.importer}\0${b.name}\0${b.kind}`)),
      electronDist: { path: electronDist, includedInPackageTree: true },
      maxPackages: MAX_PACKAGES,
      maxBaseEntries: MAX_BASE_ENTRIES,
      maxPackageEntries: MAX_PACKAGE_ENTRIES,
      maxPendingDependencies: MAX_PENDING,
      maxEntries: MAX_ENTRIES,
      maxSeconds: MAX_SECONDS,
    },
    sourceFilesAlreadyCoveredByBase: requiredBasePaths.map(path => resolve(ROOT, path)),
    totals: { files: fileCount, directories: directoryCount, bytes: bytesPinned, elapsedMilliseconds: Date.now() - startedAt },
    ownerGenerated: false,
    launchPlanGenerated: false,
    ready: false,
  }
  saveWx0600('package-input-preparation-summary.json', summary)
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : undefined
if (invokedPath === fileURLToPath(import.meta.url)) main()
