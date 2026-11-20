import assert from 'node:assert/strict'
import fs, { constants } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { delimiter, dirname, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const WORKER = join(WORK, 'build-worker.mjs')
const NODE = join(ROOT, '.stage/node-runtime/bin/node')
const NODE_SHA256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const TAILWIND_HELPER = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-submenu-package-v2.noindex-pY0D5S/tailwind-custody.mjs'
const TAILWIND_HELPER_SHA256 = 'd47c9a6a10fea81fd2132480462388e2ba54837debcf8d42f0d980924b6e9dc3'
const STAGE_SNAPSHOT = join(WORK, 'current-stage-custody.json')
const STAGE_BASELINE = join(ROOT, '.cache/raycast-build-refresh-20261029.noindex/after.json')
const STAGE_BASELINE_SHA256 = '968b4b62cf882a2f4dea6a2e5ab61a00467caa19a0eec6505b82831dfe1b4ab5'
const DIST_BASELINE = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-root-repair.noindex-5Mb3zq/corrected-root.root-integrity-before.json'
const DIST_BASELINE_SHA256 = '521d15861728f21e16686a39488aa77db830cad2c11f8c9c7a0c79f0acafb4d0'
const STAGE_REFRESH = join(ROOT, '.beads/reports/2026-11-02-raycast-four-file-stage-refresh/actual/outputs.json')
const STAGE_REFRESH_SHA256 = 'e85caa1ad24d9e6c10a077992643366eb917e32bf3d6d8a00c3a2617d47d9060'
const STAGE_REFRESH_REVIEW = join(ROOT, '.beads/reports/2026-11-02-raycast-four-file-stage-refresh/final-review.json')
const STAGE_REFRESH_REVIEW_SHA256 = '3c3257b3664c506fabfd5bd0ffaf32dbdba30984a17f0ee13625e8debb6f4355'
const STAGE_REFRESH_ADMISSION = join(ROOT, '.beads/reports/2026-11-02-raycast-four-file-stage-refresh/root-admission.json')
const STAGE_REFRESH_ADMISSION_SHA256 = '16abb6a3bd9e0c1674270c0146ecee5625783065545a7d1c9821b9cf70bd752b'
const EXPECTED_STAGE_REFRESH_HEAD = 'a3a61ef0af86e85041bf33523da1bb3a87633c65'
const DSH_SOURCE_SPEC = join(ROOT, 'dsh-source.json')
const EXCLUDED_BUILD_EXTERNALS = new Set(['electron', 'electron-builder', 'pnpm', 'tsdown'])
const SKIP_PACKAGE_TREE = new Set(['.git', '.cache', 'node_modules'])
const MAX_PACKAGES = 2048 // 1,126 root store slots + 764 TockTutor slots + the reviewed workspace packages.
const MAX_BASE_ENTRIES = 200_000
const MAX_SDK_ENTRIES = 200_000
const MAX_ENTRIES = MAX_BASE_ENTRIES + MAX_SDK_ENTRIES + 20_000
const MAX_SECONDS = 300
const CHUNK_SIZE = 1024 * 1024
const MAX_JSON_BYTES = 2 * 1024 * 1024
const MAX_STAGE_SNAPSHOT_BYTES = 128 * 1024 * 1024
const MAX_MANIFEST_BYTES = 512 * 1024 * 1024
const MAX_DSH_CACHE_ENTRIES = 1_000
const MAX_CLANG_RESOURCE_ENTRIES = 20_000
const SHA256_RE = /^[a-f0-9]{64}$/u
const ROOT_REL = path => path === ROOT ? '.' : relative(ROOT, path).split(sep).join('/')
const INSIDE = (base, path) => path === base || path.startsWith(`${base}${sep}`)
const SHA = bytes => createHash('sha256').update(bytes).digest('hex')

let initialWorkStat
let startedAt
let bytesPinned = 0
let fileCount = 0
let directoryCount = 0
const entries = new Map()
const filePins = new Map()
const packageRoots = new Map()
const aliases = new Map()
const missingOptional = []
const excludedEdges = []
const submodules = []

function assertBudget() {
  assert.ok(Date.now() - startedAt <= MAX_SECONDS * 1000, 'Input collection exceeded its five-minute bound')
  assert.ok(entries.size <= MAX_ENTRIES, `Input collection exceeded ${MAX_ENTRIES} entries`)
  assert.ok(packageRoots.size <= MAX_PACKAGES, `Dependency closure exceeded ${MAX_PACKAGES} packages`)
}

function assertWorkIdentity() {
  assert.equal(fs.realpathSync(WORK), WORK, 'Private work directory was redirected')
  const current = fs.lstatSync(WORK)
  assert.ok(current.isDirectory() && !current.isSymbolicLink())
  for (const key of ['dev', 'ino', 'uid', 'gid', 'mode']) {
    assert.equal(current[key], initialWorkStat[key], `Private work directory ${key} changed`)
  }
  assert.equal(current.uid, process.getuid(), 'Private work directory belongs to another user')
  assert.equal(current.mode & 0o777, 0o700, 'Private work directory must remain mode 700')
}

function manifestPath(path) {
  const canonical = resolve(path)
  if (INSIDE(ROOT, canonical)) return ROOT_REL(canonical)
  assert.equal(canonical, path, `External input path is not canonical: ${path}`)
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
  assert.ok(pathBefore.isFile() && !pathBefore.isSymbolicLink(), `Expected regular input file: ${label}`)
  assert.ok(Number.isSafeInteger(pathBefore.size) && pathBefore.size >= 0, `Invalid input size: ${label}`)
  const noFollow = constants.O_NOFOLLOW ?? 0
  const fd = fs.openSync(path, constants.O_RDONLY | noFollow)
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
      assert.ok(count > 0, `Input shortened while pinning: ${label}`)
      const chunk = buffer.subarray(0, count)
      sha256.update(chunk)
      sha512.update(chunk)
      offset += count
    }
    const eof = Buffer.allocUnsafe(1)
    assert.equal(fs.readSync(fd, eof, 0, 1, offset), 0, `Input grew while pinning: ${label}`)
    sameIdentity(fdBefore, fs.fstatSync(fd), label)
    sameIdentity(fdBefore, fs.lstatSync(path), label)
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
    return { path: manifestPath(canonical), mode: fdBefore.mode, bytes, sha256: SHA(bytes) }
  } finally {
    fs.closeSync(fd)
  }
}

function pinMeasuredFile(measured) {
  const key = measured.path
  const existing = filePins.get(key)
  if (existing) {
    assert.equal(existing.mode, measured.mode, `Cached input mode changed while reading ${key}`)
    assert.equal(existing.bytes, measured.bytes.length, `Cached input size changed while reading ${key}`)
    assert.equal(existing.sha256, measured.sha256, `Cached input bytes changed while reading ${key}`)
    return existing
  }
  const entry = addEntry({
    path: key,
    kind: 'file',
    mode: measured.mode,
    bytes: measured.bytes.length,
    sha256: measured.sha256,
  })
  filePins.set(key, entry)
  bytesPinned += measured.bytes.length
  fileCount += 1
  return entry
}

function addEntry(entry) {
  assertBudget()
  assert.ok(entry.path && typeof entry.path === 'string')
  const current = entries.get(entry.path)
  if (current) {
    assert.deepEqual(current, entry, `Conflicting input pins for ${entry.path}`)
    return current
  }
  entries.set(entry.path, entry)
  return entry
}

function pinFile(path) {
  const canonical = resolve(path)
  const key = manifestPath(canonical)
  const cached = filePins.get(key)
  if (cached) return { path: key, bytes: cached.bytes, sha256: cached.sha256 }
  const pin = hashRegularFile(canonical)
  const entry = addEntry({ path: pin.path, kind: 'file', mode: pin.mode, bytes: pin.bytes, sha256: pin.sha256 })
  filePins.set(key, entry)
  return { path: entry.path, bytes: entry.bytes, sha256: entry.sha256 }
}

function pinDirectory(path) {
  const canonical = resolve(path)
  const label = manifestPath(canonical)
  const stat = fs.lstatSync(canonical)
  if (stat.isSymbolicLink()) return pinOne(canonical)
  assert.ok(stat.isDirectory(), `Expected input directory: ${label}`)
  const children = fs.readdirSync(canonical).sort()
  directoryCount += 1
  return addEntry({ path: label, kind: 'directory', mode: stat.mode, children })
}

function pinOne(path) {
  const canonical = resolve(path)
  const label = manifestPath(canonical)
  const stat = fs.lstatSync(canonical)
  if (stat.isSymbolicLink()) {
    const target = fs.readlinkSync(canonical)
    return addEntry({ path: label, kind: 'symlink', mode: stat.mode, target })
  }
  if (stat.isDirectory()) return pinDirectory(canonical)
  assert.ok(stat.isFile(), `Unsupported input type: ${label}`)
  return addEntry({ path: label, kind: 'file', mode: stat.mode, ...pinFile(canonical) })
}

function pinParents(path) {
  const canonical = resolve(path)
  if (!INSIDE(ROOT, canonical)) return
  let cursor = dirname(canonical)
  while (cursor !== ROOT && INSIDE(ROOT, cursor)) {
    if (ROOT_REL(cursor) !== '.stage/node-runtime') pinDirectory(cursor)
    cursor = dirname(cursor)
  }
}

function walkPackageTree(root) {
  const canonicalRoot = fs.realpathSync(root)
  assert.ok(INSIDE(ROOT, canonicalRoot), `Package tree escaped repository: ${canonicalRoot}`)
  assert.ok(canonicalRoot !== ROOT, 'The repository root cannot be recursively inventoried as a package')
  pinParents(canonicalRoot)
  const seen = new Set()
  const visit = path => {
    assertBudget()
    const stat = fs.lstatSync(path)
    if (stat.isSymbolicLink()) {
      const target = fs.realpathSync(path)
      assert.ok(INSIDE(ROOT, target), `Package tree link escaped repository: ${path}`)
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
    assert.ok(INSIDE(ROOT, canonical), `Package tree escaped repository: ${path}`)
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
    assert.ok(stat.isFile(), `Unsupported package-tree entry: ${manifestPath(path)}`)
    pinFile(path)
  }
  visit(canonicalRoot)
}

function gitBytes(...args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'buffer', maxBuffer: 32 * 1024 * 1024 })
}

function gitText(...args) {
  return gitBytes(...args).toString('utf8').trim()
}

function addGitInputs(expectedHead) {
  assert.equal(gitText('rev-parse', 'HEAD'), expectedHead, 'Repository HEAD differs from the reviewed source gate')
  assert.equal(gitText('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository or submodule status is not clean')
  const tracked = gitBytes('ls-files', '-z').toString('utf8').split('\0').filter(Boolean).sort()
  const indexRows = gitBytes('ls-files', '--stage', '-z').toString('utf8').split('\0').filter(Boolean)
  const modeByPath = new Map()
  for (const row of indexRows) {
    const tab = row.indexOf('\t')
    assert.ok(tab > 0, 'Malformed Git index record')
    const mode = row.slice(0, tab).split(' ')[0]
    modeByPath.set(row.slice(tab + 1), mode)
  }
  for (const path of tracked) {
    assertBudget()
    const absolute = join(ROOT, path)
    const indexMode = modeByPath.get(path)
    assert.ok(indexMode, `Tracked path is missing from the Git index: ${path}`)
    if (indexMode === '160000') {
      const stat = fs.lstatSync(absolute)
      assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `Gitlink is not a checked-out directory: ${path}`)
      const head = gitText('-C', absolute, 'rev-parse', 'HEAD')
      const status = gitText('-C', absolute, 'status', '--porcelain=v1', '--untracked-files=all')
      assert.equal(status, '', `Submodule is dirty: ${path}`)
      const gitlink = gitText('ls-tree', 'HEAD', '--', path).split(/\s+/u)[2]
      assert.equal(head, gitlink, `Submodule HEAD differs from its Gitlink: ${path}`)
      addEntry({ path, kind: 'gitlink', mode: stat.mode })
      submodules.push({ path, head, gitlink, clean: true })
    } else {
      const stat = fs.lstatSync(absolute)
      pinOne(absolute)
      if (stat.isSymbolicLink()) {
        const target = fs.realpathSync(absolute)
        assert.ok(INSIDE(ROOT, target), `Tracked symlink escapes the protected repository inputs: ${path} -> ${target}`)
        const targetStat = fs.lstatSync(target)
        assert.ok(targetStat.isFile(), `Tracked source symlink must resolve to a regular file: ${path}`)
        pinFile(target)
      }
    }
    let parent = dirname(absolute)
    while (parent !== ROOT && INSIDE(ROOT, parent)) {
      pinDirectory(parent)
      parent = dirname(parent)
    }
  }
  for (const path of tracked) assert.ok(entries.has(path), `Tracked repository input missing from manifest: ${path}`)
  return tracked
}

function readJson(path, label) {
  const measured = readRegularBounded(path, MAX_JSON_BYTES, label)
  const pin = pinMeasuredFile(measured)
  try { return { value: JSON.parse(measured.bytes.toString('utf8')), pin: { path: pin.path, bytes: pin.bytes, sha256: pin.sha256 } } }
  catch (error) { throw new Error(`${label} is invalid JSON`, { cause: error }) }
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

function resolveDependencies({ importerRoot, metadata, includeDev = false }) {
  const required = { ...(metadata.dependencies ?? {}) }
  if (includeDev) Object.assign(required, metadata.devDependencies ?? {})
  const optional = metadata.optionalDependencies ?? {}
  const peers = metadata.peerDependencies ?? {}
  for (const name of Object.keys(required).sort()) enqueue(importerRoot, name, 'required')
  for (const name of Object.keys(optional).sort()) enqueue(importerRoot, name, 'optional')
  for (const name of Object.keys(peers).sort()) enqueue(importerRoot, name, 'peer')
}

const pending = []
function enqueue(importerRoot, name, kind) {
  if (EXCLUDED_BUILD_EXTERNALS.has(name)) {
    excludedEdges.push({ importer: manifestPath(importerRoot), name, kind, reason: 'reviewed build external' })
    return
  }
  pending.push({ importerRoot, name, kind })
}

function closeDependencyGraph(seedManifests) {
  for (const seed of seedManifests) resolveDependencies(seed)
  while (pending.length) {
    assertBudget()
    const request = pending.shift()
    const resolved = resolvePackage(request.importerRoot, request.name)
    if (!resolved) {
      if (request.kind === 'required') throw new Error(`Required dependency is not installed: ${request.name} from ${request.importerRoot}`)
      missingOptional.push({ importer: manifestPath(request.importerRoot), name: request.name, kind: request.kind })
      continue
    }
    pinParents(resolved.candidate)
    pinOne(resolved.candidate)
    const alias = {
      importer: manifestPath(request.importerRoot),
      name: request.name,
      kind: request.kind,
      path: manifestPath(resolved.candidate),
      realPath: manifestPath(resolved.realRoot),
      version: String(resolved.metadata.version ?? 'unknown'),
    }
    const aliasKey = `${alias.importer}\0${alias.name}\0${alias.path}`
    aliases.set(aliasKey, alias)
    const packageKey = `${resolved.metadata.name}@${resolved.metadata.version ?? 'unknown'}\0${manifestPath(resolved.realRoot)}`
    if (packageRoots.has(packageKey)) continue
    packageRoots.set(packageKey, {
      name: resolved.metadata.name,
      version: String(resolved.metadata.version ?? 'unknown'),
      root: manifestPath(resolved.realRoot),
      manifest: manifestPath(join(resolved.realRoot, 'package.json')),
    })
    assert.ok(packageRoots.size <= MAX_PACKAGES, `Dependency closure exceeded ${MAX_PACKAGES} packages`)
    if (resolved.realRoot !== ROOT) walkPackageTree(resolved.realRoot)
    resolveDependencies({ importerRoot: resolved.realRoot, metadata: resolved.metadata })
  }
}

function parseWorkerLists(workerSource) {
  const parse = name => {
    const match = workerSource.match(new RegExp(`const ${name} = (\\[[\\s\\S]*?\\])`, 'u'))
    assert.ok(match, `Worker is missing ${name}`)
    assert.match(match[1], /^\[\s*(?:'[@a-z0-9/_-]+'\s*,\s*)*\]$/u, `Worker ${name} must remain a literal package-name list`)
    return [...match[1].matchAll(/'([^']+)'/gu)].map(item => item[1])
  }
  const packages = parse('ALLOWED_DESKTOP_PACKAGES')
  const transforms = parse('TRANSFORM_TARGETS')
  assert.equal(packages.length, 18, 'Reviewed Desktop workspace package inventory changed')
  assert.equal(transforms.length, 8, 'Reviewed transform inventory changed')
  assert.equal(new Set(packages).size, packages.length)
  assert.equal(new Set(transforms).size, transforms.length)
  return { packages, transforms }
}

function sourcePackagePaths() {
  return new Map([
    ['tockbot-note-vault', 'plugins/tocktutor/packages/tockbot-note-vault'],
    ['tockbot-note-runtime', 'plugins/tocktutor/packages/tockbot-note-runtime'],
    ['@tockteam/note-vault-tools', 'plugins/tocktutor/packages/tockteam-note-vault-tools'],
    ['@tockteam/tocktutor-workbench', 'plugins/tocktutor/packages/tockteam-tocktutor-workbench'],
    ['tockbot-note-desktop', 'plugins/tocktutor/packages/tockbot-note-desktop'],
    ['@tockteam/tocktutor-assistant', 'plugins/tocktutor/packages/tockteam-tocktutor-assistant'],
    ['@tockteam/tocktutor-import-export', 'plugins/tocktutor/packages/tockteam-tocktutor-import-export'],
    ['tockbot-web-clip', 'plugins/tocktutor/packages/tockbot-web-clip'],
    ['@tockteam/tocktutor', 'plugins/tocktutor/packages/tockteam-tocktutor'],
    ['@tockteam/desktop', '.'],
    ['@tockteam/trusted-raycast', 'plugins/trusted-raycast'],
    ['@tockteam/better-sidebar-runtime', 'plugins/better-sidebar-runtime'],
    ['@tockteam/skins', 'plugins/skins'],
    ['@tockteam/sidebar', 'plugins/sidebar'],
    ['@tockteam/panel-controls', 'plugins/panel-controls'],
    ['@tockteam/pinned-summary', 'plugins/pinned-summary'],
    ['@tockteam/save-as-image', 'plugins/save-as-image'],
    ['@tockteam/plugin-marketplace', 'plugins/plugin-marketplace'],
  ])
}

function pinDesktopSources(packages) {
  const paths = sourcePackagePaths()
  const seeds = []
  for (const name of packages) {
    const relativeRoot = paths.get(name)
    assert.ok(relativeRoot, `No reviewed source path for Desktop package ${name}`)
    const root = resolve(ROOT, relativeRoot)
    const { value: metadata } = readJson(join(root, 'package.json'), `${name} source manifest`)
    assert.equal(metadata.name, name, `Desktop source package identity changed: ${name}`)
    if (root !== ROOT) walkPackageTree(root)
    seeds.push({ importerRoot: root, metadata, includeDev: true })
  }
  return seeds
}

function walkContainedTree(root, { boundary, label, maximumEntries, externalFileBoundary }) {
  const canonicalBoundary = fs.realpathSync(boundary)
  const canonicalRoot = fs.realpathSync(root)
  assert.ok(INSIDE(canonicalBoundary, canonicalRoot), `${label} root escaped its bounded tree`)
  const visited = new Set()
  const counted = new Set()
  const counts = { files: 0, directories: 0, symlinks: 0 }
  const note = (path, kind) => {
    const key = manifestPath(path)
    if (counted.has(key)) return
    counted.add(key)
    counts[kind] += 1
    assert.ok(counted.size <= maximumEntries, `${label} exceeded its ${maximumEntries}-entry bound`)
  }
  const visit = path => {
    assertBudget()
    const stat = fs.lstatSync(path)
    if (stat.isSymbolicLink()) {
      const target = fs.realpathSync(path)
      const targetInsideTree = INSIDE(canonicalBoundary, target)
      const targetInsideExternal = externalFileBoundary !== undefined && INSIDE(externalFileBoundary, target)
      assert.ok(targetInsideTree || targetInsideExternal, `${label} symlink target escaped approved roots: ${path} -> ${target}`)
      const targetStat = fs.lstatSync(target)
      pinOne(path)
      note(path, 'symlinks')
      if (targetStat.isDirectory()) {
        assert.ok(targetInsideTree, `${label} directory symlink escaped the selected tree: ${path} -> ${target}`)
        visit(target)
      } else {
        assert.ok(targetStat.isFile(), `${label} symlink target is unsupported: ${target}`)
        note(target, 'files')
        pinFile(target)
      }
      return
    }
    const canonical = fs.realpathSync(path)
    assert.ok(INSIDE(canonicalBoundary, canonical), `${label} path escaped its bounded tree: ${path}`)
    if (visited.has(canonical)) return
    visited.add(canonical)
    if (stat.isDirectory()) {
      note(path, 'directories')
      pinDirectory(path)
      for (const name of fs.readdirSync(path).sort()) visit(join(path, name))
      return
    }
    assert.ok(stat.isFile(), `${label} contains an unsupported entry: ${path}`)
    note(path, 'files')
    pinFile(path)
  }
  visit(canonicalRoot)
  return { root: manifestPath(canonicalRoot), entries: counted.size, ...counts }
}

function resolvePathExecutable(name, developerRoot) {
  assert.equal(typeof process.env.PATH, 'string', 'PATH must be present to resolve the native build tools')
  const directories = process.env.PATH.split(delimiter).filter(Boolean)
  assert.ok(directories.length > 0 && directories.length <= 256, 'PATH entry count is outside the reviewed bound')
  const developerRootReal = fs.realpathSync(developerRoot)
  const systemBinReal = fs.realpathSync('/usr/bin')
  for (const directory of directories) {
    const candidate = resolve(directory, name)
    try { fs.accessSync(candidate, constants.X_OK) } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'EACCES') continue
      throw error
    }
    const realPath = fs.realpathSync(candidate)
    assert.ok(INSIDE(developerRootReal, realPath) || INSIDE(systemBinReal, realPath),
      `${name} resolved outside Apple developer tools and /usr/bin: ${realPath}`)
    pinOne(candidate)
    pinOne(realPath)
    return { path: candidate, realPath, pathEntriesInspected: directories.indexOf(directory) + 1 }
  }
  throw new Error(`Could not resolve reviewed Apple ${name} executable through PATH`)
}

function selectToolchain() {
  assert.ok(entries.size <= MAX_BASE_ENTRIES, `Non-SDK protected inputs exceeded ${MAX_BASE_ENTRIES} entries before SDK collection`)
  const candidates = [
    {
      compiler: '/Library/Developer/CommandLineTools/usr/bin/clang',
      sdk: '/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk',
      developerRoot: '/Library/Developer/CommandLineTools',
      kind: 'CommandLineTools',
    },
    {
      compiler: '/Applications/Xcode.app/Contents/Developer/Toolchains/XcodeDefault.xctoolchain/usr/bin/clang',
      sdk: '/Applications/Xcode.app/Contents/Developer/Platforms/MacOSX.platform/Developer/SDKs/MacOSX.sdk',
      developerRoot: '/Applications/Xcode.app/Contents/Developer',
      kind: 'Xcode',
    },
  ]
  for (const candidate of candidates) {
    try {
      fs.accessSync(candidate.compiler, fs.constants.X_OK)
      if (!fs.existsSync(candidate.sdk)) continue
      const directory = dirname(candidate.compiler)
      const compilerPlusPlus = `${candidate.compiler}++`
      const linker = join(directory, 'ld')
      fs.accessSync(compilerPlusPlus, fs.constants.X_OK)
      fs.accessSync(linker, fs.constants.X_OK)
      const sdkReal = fs.realpathSync(candidate.sdk)
      const developerRootReal = fs.realpathSync(candidate.developerRoot)
      assert.ok(INSIDE(developerRootReal, sdkReal), 'Selected SDK escaped its known Apple developer root')
      const settings = ['SDKSettings.json', 'SDKSettings.plist'].map(name => join(sdkReal, name))
      for (const path of settings) assert.ok(fs.existsSync(path), `Selected SDK is missing ${path}`)
      const toolPaths = [candidate.compiler, compilerPlusPlus, linker]
      for (const path of toolPaths) {
        pinOne(path)
        pinOne(fs.realpathSync(path))
      }
      pinOne(candidate.sdk)
      pinDirectory(candidate.sdk)
      for (const path of settings) pinOne(path)
      const sdkTree = walkContainedTree(sdkReal, {
        boundary: sdkReal,
        externalFileBoundary: developerRootReal,
        label: 'Selected Apple SDK',
        maximumEntries: MAX_SDK_ENTRIES,
      })
      const resourceRoot = join(dirname(dirname(candidate.compiler)), 'lib/clang')
      pinOne(resourceRoot)
      const canonicalResourceRoot = fs.realpathSync(resourceRoot)
      assert.ok(INSIDE(developerRootReal, canonicalResourceRoot), 'Clang resource directory escaped its Apple developer root')
      const resourceTree = walkContainedTree(canonicalResourceRoot, {
        boundary: canonicalResourceRoot,
        externalFileBoundary: developerRootReal,
        label: 'Clang compiler resource directory',
        maximumEntries: MAX_CLANG_RESOURCE_ENTRIES,
      })
      const pathLinker = resolvePathExecutable('ld', developerRootReal)
      const lipo = resolvePathExecutable('lipo', developerRootReal)
      return {
        kind: candidate.kind,
        developerRoot: candidate.developerRoot,
        developerRootRealPath: developerRootReal,
        compiler: candidate.compiler,
        compilerRealPath: fs.realpathSync(candidate.compiler),
        compilerPlusPlus,
        compilerPlusPlusRealPath: fs.realpathSync(compilerPlusPlus),
        linker,
        linkerRealPath: fs.realpathSync(linker),
        pathLinker,
        lipo,
        clangResourceDirectory: canonicalResourceRoot,
        clangResourceTree: resourceTree,
        sdk: candidate.sdk,
        sdkRealPath: sdkReal,
        sdkTree,
        settings: settings.map(path => ({ path, realPath: fs.realpathSync(path) })),
      }
    } catch (error) {
      if (error?.code === 'ENOENT' || error?.code === 'EACCES') continue
      throw error
    }
  }
  throw new Error('No reviewed installed Apple toolchain has the required clang, clang++, ld, lipo, resource files, and SDK settings')
}

function pinStagedNode() {
  const node = fs.realpathSync(NODE)
  assert.equal(node, NODE, 'Staged Node path must be canonical and nonlinked')
  const pin = pinFile(NODE)
  assert.equal(pin.sha256, NODE_SHA256, 'Staged Node does not match the reviewed v24.20.0 binary')
  const headers = join(ROOT, '.stage/node-runtime/include/node')
  assert.ok(fs.lstatSync(headers).isDirectory(), 'Staged Node headers are missing')
  walkPackageTree(headers)
  const bin = join(ROOT, '.stage/node-runtime/bin')
  pinDirectory(bin)
  return { path: NODE, sha256: pin.sha256, includeHeaders: manifestPath(headers) }
}

function pinDshQuickInputs() {
  const { value: spec, pin: specPin } = readJson(DSH_SOURCE_SPEC, 'dsh-source.json')
  assert.equal(spec.source, 'npm', 'This quick-stage recipe expects the accepted pinned npm DSH source')
  assert.equal(spec.package, '@deepseek-ai/dsh')
  assert.equal(spec.version, '0.1.2-rc.1')
  assert.equal(spec.packageManager, 'pnpm@11.20.0')
  const scriptPath = join(ROOT, 'scripts/dsh-source.mjs')
  const sourceScriptRead = readRegularBounded(scriptPath, MAX_JSON_BYTES, 'scripts/dsh-source.mjs')
  const sourceScriptPin = pinMeasuredFile(sourceScriptRead)
  const scriptSource = sourceScriptRead.bytes.toString('utf8')
  assert.match(scriptSource, /function resolveNpmAssembly\(\)/u)
  assert.match(scriptSource, /acquireNpmAssembly\(parent, archive\)/u)
  assert.match(scriptSource, /download\(DSH_SOURCE_SPEC\.tarball, archive\)/u)
  const cacheParent = join(ROOT, '.cache/dsh-source', `npm-${spec.version}`)
  const archive = join(cacheParent, `${spec.version}.tgz`)
  const parentStat = fs.lstatSync(cacheParent)
  assert.ok(parentStat.isDirectory() && !parentStat.isSymbolicLink(), 'Pinned DSH cache parent must be a real directory')
  assert.equal(fs.realpathSync(cacheParent), cacheParent, 'Pinned DSH cache parent must be canonical')
  const archivePin = hashRegularFile(archive)
  const actualSRI = `sha512-${archivePin.sha512}`
  assert.equal(actualSRI, spec.integrity, 'Cached DSH release archive differs from dsh-source.json')
  addEntry({ path: archivePin.path, kind: 'file', mode: archivePin.mode, bytes: archivePin.bytes, sha256: archivePin.sha256 })
  filePins.set(archivePin.path, entries.get(archivePin.path))
  const pointer = join(cacheParent, 'assembly-path')
  const pointerRead = readRegularBounded(pointer, 128, 'pinned DSH assembly-path')
  pinMeasuredFile(pointerRead)
  const currentAssembly = pointerRead.bytes.toString('utf8').trim()
  assert.equal(currentAssembly, 'assembly-31935-1793331190157', 'Pinned DSH assembly pointer differs from the accepted cache identity')
  const assemblyRoot = join(cacheParent, currentAssembly)
  const assemblyStat = fs.lstatSync(assemblyRoot)
  assert.ok(assemblyStat.isDirectory() && !assemblyStat.isSymbolicLink(), 'Pinned DSH assembly must be a real directory')
  assert.equal(fs.realpathSync(assemblyRoot), assemblyRoot, 'Pinned DSH assembly path must be canonical')
  const { value: assemblyManifest, pin: assemblyManifestPin } = readJson(join(assemblyRoot, 'package.json'), 'pinned DSH assembly package.json')
  assert.equal(assemblyManifest.name, '@deepseek-ai/dsh')
  assert.equal(assemblyManifest.version, spec.version)
  const binPath = join(assemblyRoot, 'lib/bin.js')
  const binStat = fs.lstatSync(binPath)
  assert.ok(binStat.isFile() && !binStat.isSymbolicLink(), 'Pinned DSH lib/bin.js must be a regular file')
  const binPin = pinFile(binPath)
  const cacheTree = walkContainedTree(cacheParent, {
    boundary: cacheParent,
    label: 'Pinned DSH source cache',
    maximumEntries: MAX_DSH_CACHE_ENTRIES,
  })
  const pointerAfter = readRegularBounded(pointer, 128, 'pinned DSH assembly-path after cache inventory')
  assert.equal(pointerAfter.sha256, pointerRead.sha256, 'Pinned DSH assembly pointer changed during inventory')
  const manifestAfter = readJson(join(assemblyRoot, 'package.json'), 'pinned DSH assembly manifest after inventory')
  assert.equal(manifestAfter.pin.sha256, assemblyManifestPin.sha256, 'Pinned DSH package manifest changed during inventory')
  return {
    spec: { source: spec.source, package: spec.package, version: spec.version, integrity: spec.integrity, packageManager: spec.packageManager, pnpmIntegrity: spec.pnpmIntegrity },
    specPin,
    sourceScript: { path: sourceScriptPin.path, bytes: sourceScriptPin.bytes, sha256: sourceScriptPin.sha256 },
    archive: { path: archivePin.path, bytes: archivePin.bytes, sha256: archivePin.sha256, integrityVerified: true },
    cacheParent,
    cacheTree,
    existingAssemblyPointer: { path: pointer, value: currentAssembly, sha256: pointerRead.sha256 },
    assembly: { path: assemblyRoot, name: assemblyManifest.name, version: assemblyManifest.version, packageJson: assemblyManifestPin, libBin: binPin },
    resolverGuard: 'Root-owned worker must bind only the exact reviewed resolver call to this protected cache tree and throw on a quick-stage miss before full-stage removal. The ordinary stage-dsh.mjs invocation is not authorized by this recipe.',
    quickUsesPnpmArchive: false,
  }
}

function exactStageAllowlist(packages, transforms) {
  const snapshotRead = readRegularBounded(STAGE_SNAPSHOT, MAX_STAGE_SNAPSHOT_BYTES, 'saved current-stage-custody.json')
  const snapshotBytes = snapshotRead.bytes
  const snapshotSha256 = snapshotRead.sha256
  const snapshot = JSON.parse(snapshotBytes.toString('utf8'))
  assert.ok(Array.isArray(snapshot), 'Saved stage custody snapshot is malformed')
  const prefixes = packages.map(name => join('.stage', 'dsh-runtime', 'node_modules', ...name.split('/')).split(sep).join('/')).sort()
  const paths = new Set(['.stage/dsh-runtime/package.json'])
  const transformPatterns = new Map(transforms.map(name => [name, new Set()]))
  const targetRegex = /^\.stage\/dsh-runtime\/node_modules\/(?:\.pnpm\/[^/]+\/node_modules\/)?@deepseek-ai\/([^/]+)\/lib\/(?:client|index)\.js$/u
  for (const row of snapshot) {
    if (row.kind !== 'file') continue
    const match = row.path.match(targetRegex)
    if (!match || !transformPatterns.has(match[1])) continue
    const expectedFile = match[1] === 'dsh-api-remotes' ? '/lib/index.js' : '/lib/client.js'
    if (!row.path.endsWith(expectedFile)) continue
    transformPatterns.get(match[1]).add(row.path)
    paths.add(row.path)
  }
  for (const [target, matches] of transformPatterns) {
    assert.ok(matches.size > 0, `Saved stage custody snapshot does not contain the reviewed transform target ${target}`)
    for (const path of matches) {
      if (target === 'dsh-api-remotes') assert.match(path, /\/lib\/index\.js$/u)
      else assert.match(path, /\/lib\/client\.js$/u)
    }
  }
  return {
    stageAllowedPrefixes: prefixes,
    stageAllowedPaths: [...paths].sort(),
    stageSnapshot: { path: STAGE_SNAPSHOT, sha256: snapshotSha256, entries: snapshot.length, source: 'saved preflight snapshot; no live stage walk was performed by this collector' },
  }
}

function addReceiptEvidence(path, expectedSha256, label) {
  const pin = pinFile(path)
  assert.equal(pin.sha256, expectedSha256, `${label} differs from the accepted receipt pin`)
  return pin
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
    assert.equal(typeof encoded, 'string', 'Unsupported receipt value')
    yield encoded
  }
}

function saveWx0600(filename, value) {
  assertWorkIdentity()
  const path = join(WORK, filename)
  assert.equal(dirname(path), WORK)
  const fd = fs.openSync(path, 'wx', 0o600)
  try {
    assertWorkIdentity()
    let written = 0, pending = ''
    const writeChunk = text => {
      const length = Buffer.byteLength(text)
      assert.ok(written + length <= MAX_MANIFEST_BYTES, `${filename} exceeds its serialization bound`)
      written += length
      pending += text
      if (pending.length >= 65536) { fs.writeFileSync(fd, pending); pending = '' }
    }
    for (const chunk of jsonChunks(value)) writeChunk(chunk)
    writeChunk('\n')
    if (pending) fs.writeFileSync(fd, pending)
    fs.fsyncSync(fd)
    assert.equal(fs.fstatSync(fd).mode & 0o777, 0o600)
    assertWorkIdentity()
  } finally {
    fs.closeSync(fd)
  }
  return path
}

function cliOptions() {
  const args = process.argv.slice(2)
  const result = new Map()
  while (args.length) {
    const key = args.shift()
    assert.ok(key === '--head' || key === '--worker-sha256', `Unexpected argument: ${key}`)
    assert.ok(!result.has(key), `Duplicate argument: ${key}`)
    const value = args.shift()
    assert.ok(value, `Missing value for ${key}`)
    result.set(key, value)
  }
  assert.match(result.get('--head') ?? '', /^[a-f0-9]{40}$/u, 'A reviewed full source HEAD is required')
  assert.match(result.get('--worker-sha256') ?? '', SHA256_RE, 'Root must supply the reviewed worker SHA-256')
  return { head: result.get('--head'), workerSha256: result.get('--worker-sha256') }
}

async function main() {
  startedAt = Date.now()
  initialWorkStat = fs.lstatSync(WORK)
  assert.ok(initialWorkStat.isDirectory() && !initialWorkStat.isSymbolicLink())
  assertWorkIdentity()
  const options = cliOptions()
  assert.equal(process.platform, 'darwin', 'Input preparation is pinned to this macOS release host')
  assert.equal(process.version, 'v24.20.0', 'Input preparation must run under Node v24.20.0')
  assert.equal(fs.realpathSync(process.execPath), fs.realpathSync(NODE), 'Input preparation must use the staged Node binary')
  assert.equal(process.env.HOME, '/Users/taowang', 'HOME must remain the normal user home')
  assert.equal(process.env.DSH_SOURCE, undefined, 'A DSH source override is not accepted')

  const workerRead = readRegularBounded(WORKER, MAX_JSON_BYTES, 'reviewed build-worker.mjs')
  const workerBytes = workerRead.bytes
  const workerSha256 = workerRead.sha256
  assert.equal(workerSha256, options.workerSha256, 'Worker source differs from Root-reviewed CLI SHA-256')
  const workerPin = pinMeasuredFile(workerRead)
  const workerSource = workerBytes.toString('utf8')
  const { packages: desktopPackages, transforms } = parseWorkerLists(workerSource)
  const tracked = addGitInputs(options.head)
  const node = pinStagedNode()

  const rootManifest = readJson(join(ROOT, 'package.json'), 'root package.json').value
  const skinsManifest = readJson(join(ROOT, 'plugins/skins/package.json'), 'skins package.json').value
  const seeds = [
    { importerRoot: ROOT, metadata: rootManifest, includeDev: true },
    { importerRoot: join(ROOT, 'plugins/skins'), metadata: skinsManifest, includeDev: true },
    ...pinDesktopSources(desktopPackages),
  ]
  closeDependencyGraph(seeds)

  const helperPin = pinFile(TAILWIND_HELPER)
  assert.equal(helperPin.sha256, TAILWIND_HELPER_SHA256, 'Tailwind custody helper differs from its accepted pure-FS pin')
  const { collectTailwindInputs } = await import(pathToFileURL(TAILWIND_HELPER).href)
  const oldSourceCache = new Map()
  const oldSource = path => {
    if (!oldSourceCache.has(path)) oldSourceCache.set(path, gitBytes('show', `${options.head}:${path}`))
    return oldSourceCache.get(path)
  }
  const tailwind = collectTailwindInputs(ROOT, pinFile, oldSource)
  for (const pkg of tailwind.packages) walkPackageTree(pkg.root)
  for (const pin of [
    ...tailwind.cssManifests,
    ...tailwind.css,
    ...tailwind.fonts,
    tailwind.fontManifest,
    tailwind.crepeManifest,
    ...tailwind.scan.map(item => item.current),
  ]) pinFile(pin.path)

  const dshQuickInputs = pinDshQuickInputs()
  const toolchain = selectToolchain()
  const stage = exactStageAllowlist(desktopPackages, transforms)
  const receipts = {
    acceptedOldStage: { path: STAGE_BASELINE, sha256: STAGE_BASELINE_SHA256 },
    acceptedDist: { path: DIST_BASELINE, sha256: DIST_BASELINE_SHA256 },
    acceptedNov2StageOverrides: addReceiptEvidence(STAGE_REFRESH, STAGE_REFRESH_SHA256, 'Nov 2 accepted stage override receipt'),
    acceptedNov2Review: addReceiptEvidence(STAGE_REFRESH_REVIEW, STAGE_REFRESH_REVIEW_SHA256, 'Nov 2 final review'),
    acceptedNov2RootAdmission: addReceiptEvidence(STAGE_REFRESH_ADMISSION, STAGE_REFRESH_ADMISSION_SHA256, 'Nov 2 root admission'),
    acceptedNov2SourceHead: EXPECTED_STAGE_REFRESH_HEAD,
  }
  const manifest = {
    schema: 'owned-current-release-build-inputs/v1',
    head: options.head,
    entries: [...entries.values()].sort((left, right) => left.path < right.path ? -1 : left.path > right.path ? 1 : 0),
  }
  const manifestPathOut = saveWx0600('input-manifest.json', manifest)
  const manifestRead = readRegularBounded(manifestPathOut, MAX_MANIFEST_BYTES, 'generated input manifest')
  const summary = {
    schema: 'owned-current-release-build-input-preparation/v1',
    root: ROOT,
    work: { path: WORK, dev: initialWorkStat.dev, ino: initialWorkStat.ino, uid: initialWorkStat.uid, gid: initialWorkStat.gid, mode: initialWorkStat.mode },
    head: options.head,
    worker: { path: WORKER, sha256: workerSha256, rootSuppliedReviewedSha256: true },
    inputManifest: { path: manifestPathOut, sha256: manifestRead.sha256, bytes: manifestRead.bytes.length, mode: 0o100600, entries: manifest.entries.length },
    tracked: { count: tracked.length, submodules },
    stagedNode: node,
    dependencyClosure: {
      packageCount: packageRoots.size,
      packages: [...packageRoots.values()].sort((a, b) => a.root < b.root ? -1 : a.root > b.root ? 1 : 0),
      aliases: [...aliases.values()].sort((a, b) => `${a.importer}\0${a.name}\0${a.path}`.localeCompare(`${b.importer}\0${b.name}\0${b.path}`)),
      missingOptionalOrPeer: missingOptional.sort((a, b) => `${a.importer}\0${a.name}\0${a.kind}`.localeCompare(`${b.importer}\0${b.name}\0${b.kind}`)),
      excludedBuildExternalEdges: excludedEdges.sort((a, b) => `${a.importer}\0${a.name}`.localeCompare(`${b.importer}\0${b.name}`)),
      maxPackages: MAX_PACKAGES,
      maxNonSdkEntries: MAX_BASE_ENTRIES,
      maxSdkEntries: MAX_SDK_ENTRIES,
      maxEntries: MAX_ENTRIES,
      maxSeconds: MAX_SECONDS,
    },
    tailwind: {
      helper: { path: TAILWIND_HELPER, sha256: TAILWIND_HELPER_SHA256 },
      packageNames: tailwind.packages.map(item => `${item.name}@${item.version}`).sort(),
      cssInputs: tailwind.css.map(item => item.path),
      fontInputs: tailwind.fonts.map(item => item.path),
      launcherScanPaths: tailwind.scan.map(item => item.path),
    },
    nativeToolchain: toolchain,
    dshQuickInputs,
    stage,
    receipts,
    totals: { files: fileCount, directories: directoryCount, bytes: bytesPinned, elapsedMilliseconds: Date.now() - startedAt },
    ownerGenerated: false,
    ready: false,
  }
  saveWx0600('input-preparation-summary.json', summary)
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : undefined
if (invokedPath === fileURLToPath(import.meta.url)) await main()
