import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { basename, dirname, join, posix, relative } from 'node:path'
import { performance } from 'node:perf_hooks'
import { freemem } from 'node:os'
import { pathToFileURL } from 'node:url'

const WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const REPO = '/Users/taowang/projects/tockteam'
const SOURCE = join(REPO, 'node_modules/.pnpm/electron@42.3.0_supports-color@7.2.0/node_modules/electron')
const SOURCE_BASE = dirname(SOURCE)
const FIELDS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const EXPECTED = Object.freeze({ entries: 602, files: 274, directories: 314, symlinks: 14, fileBytes: 301152514 })
const OWNER_PREFIX = 'launcher-private-electron-v2-'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(FIELDS.map(key => [key, String(stat[key])]))
const fixed = id => Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, id[key]]))
const same = (actual, expected, message) => assert.deepEqual(actual, expected, message)

function pinFile(pin, maximum = 65536) {
  assert.ok(pin && typeof pin.name === 'string' && typeof pin.path === 'string')
  assert.equal(dirname(pin.path), WORK); assert.equal(basename(pin.path), pin.name)
  assert.ok(Number.isSafeInteger(pin.bytes) && pin.bytes > 0 && pin.bytes <= maximum)
  assert.match(pin.sha256, /^[a-f0-9]{64}$/u)
  assert.equal(fs.realpathSync(pin.path), pin.path)
  const before = fs.lstatSync(pin.path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  if (pin.identity) same(full(before), pin.identity, 'Private input F7 changed: ' + pin.name)
  const expected = full(before), fd = fs.openSync(pin.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK), errors = []
  let content
  try {
    same(full(fs.fstatSync(fd, { bigint: true })), expected)
    const buffer = Buffer.alloc(pin.bytes + 1); let used = 0
    while (used < buffer.length) {
      const count = fs.readSync(fd, buffer, used, buffer.length - used, null)
      if (count === 0) break
      used += count
    }
    assert.equal(used, pin.bytes); content = buffer.subarray(0, used)
    assert.equal(hash(content), pin.sha256, 'Private input SHA-256 changed: ' + pin.name)
    same(full(fs.fstatSync(fd, { bigint: true })), expected)
    same(full(fs.lstatSync(pin.path, { bigint: true })), expected)
  } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Private input read or close failed: ' + pin.name)
  return content
}

function readNativeJson(pin, maximum = 65536) {
  return JSON.parse(pinFile(pin, maximum).toString('utf8'))
}

function identity(value, kind) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value))
  same(Object.keys(value).sort(), [...FIELDS].sort(), 'Unexpected F7 identity shape')
  const result = Object.fromEntries(FIELDS.map(key => {
    const item = value[key], signed = key === 'mtimeNs' || key === 'ctimeNs'
    assert.ok(typeof item === 'string' && item.length <= 64 && (signed ? /^-?(?:0|[1-9][0-9]*)$/u : /^(?:0|[1-9][0-9]*)$/u).test(item))
    return [key, item]
  }))
  assert.equal(result.uid, '501')
  const mode = Number(result.mode)
  assert.ok(Number.isSafeInteger(mode) && (mode & 0o022) === 0)
  assert.equal(mode & 0o170000, kind === 'directory' ? 0o040000 : kind === 'file' ? 0o100000 : 0o120000)
  return Object.freeze(result)
}

function actual(path, kind) {
  if (kind === 'symlink') assert.equal(fs.realpathSync(dirname(path)), dirname(path))
  else assert.equal(fs.realpathSync(path), path)
  const stat = fs.lstatSync(path, { bigint: true })
  assert.equal(stat.uid, 501n)
  if (kind === 'directory') assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && (Number(stat.mode) & 0o022) === 0)
  else if (kind === 'file') assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink >= 1n && (Number(stat.mode) & 0o022) === 0)
  else assert.ok(stat.isSymbolicLink() && stat.nlink >= 1n)
  return full(stat)
}

function safeRelative(value) {
  assert.ok(typeof value === 'string' && Buffer.byteLength(value) > 0 && Buffer.byteLength(value) <= 4096)
  assert.equal(Buffer.from(value).toString('utf8'), value)
  assert.ok(value === 'electron' || value.startsWith('electron/'))
  assert.ok(value.split('/').every(part => part && part !== '.' && part !== '..'))
  return value
}

function validateInventory(dataset, header, scope) {
  assert.equal(dataset.schema, 'launcher-package-tool-candidate-tree/v1')
  assert.equal(dataset.role, 'electron'); assert.equal(dataset.head, header.head)
  assert.equal(dataset.sourceRoot.path, SOURCE); same(dataset.sourceRoot.identity, header.sourceRoot.identity)
  assert.equal(dataset.base.path, SOURCE_BASE); same(dataset.base.identity, header.base.identity)
  assert.equal(dataset.package.path, header.package.path); same(dataset.package, header.package)
  assert.equal(header.schema, 'launcher-package-tool-candidate-tree/v1')
  assert.equal(header.role, 'electron')
  assert.equal(header.scope, 'Exact package root only; not complete tool dependency graph')
  assert.deepEqual(dataset.counts, EXPECTED)
  assert.deepEqual(header.counts, EXPECTED)
  assert.equal(dataset.metadataSha256, scope.source.expected.metadataSha256)
  assert.equal(header.metadataSha256, scope.source.expected.metadataSha256)
  assert.ok(Array.isArray(dataset.records) && dataset.records.length === EXPECTED.entries)

  const entries = new Map(), children = new Map(), counts = { entries: 0, files: 0, directories: 0, symlinks: 0, fileBytes: 0 }
  let previous = ''
  for (const saved of dataset.records) {
    assert.ok(saved && typeof saved === 'object' && !Array.isArray(saved))
    assert.deepEqual(Object.keys(saved), ['row', 'identity'])
    const row = saved.row
    assert.ok(row && typeof row === 'object' && !Array.isArray(row))
    const path = safeRelative(row.path)
    assert.ok(previous === '' ? path === 'electron' : previous < path, 'Inventory order is not strict preorder')
    previous = path
    const mode = row.mode
    assert.ok(Number.isSafeInteger(mode) && mode >= 0 && mode <= 0xffffffff)
    let kind
    if (Object.hasOwn(row, 'directory')) {
      assert.deepEqual(Object.keys(row), ['path', 'directory', 'mode'])
      assert.equal(row.directory, true); assert.equal(mode & 0o170000, 0o040000); assert.equal(mode & 0o022, 0)
      kind = 'directory'; counts.directories++
    } else if (Object.hasOwn(row, 'bytes')) {
      assert.deepEqual(Object.keys(row), ['path', 'bytes', 'sha256', 'mode'])
      assert.equal(mode & 0o170000, 0o100000); assert.equal(mode & 0o022, 0)
      assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0 && row.bytes <= scope.limits.maxSingleFileBytes)
      assert.match(row.sha256, /^[a-f0-9]{64}$/u)
      kind = 'file'; counts.files++; counts.fileBytes += row.bytes
    } else {
      assert.deepEqual(Object.keys(row), ['path', 'symlink', 'mode'])
      assert.equal(mode & 0o170000, 0o120000)
      assert.ok(typeof row.symlink === 'string' && row.symlink.length > 0 && Buffer.byteLength(row.symlink) <= 4096 && !row.symlink.includes('\0'))
      assert.ok(!posix.isAbsolute(row.symlink))
      let named = false
      for (const part of row.symlink.split('/')) {
        if (part === '..') assert.ok(!named, 'Symlink has a non-leading parent segment')
        else if (part !== '.' && part !== '') named = true
      }
      const target = posix.normalize(posix.join(posix.dirname(path), row.symlink))
      assert.ok(target === 'electron' || target.startsWith('electron/'), 'Symlink escapes package root')
      kind = 'symlink'; counts.symlinks++
    }
    const id = identity(saved.identity, kind)
    assert.equal(Number(id.mode), mode)
    if (kind === 'file') assert.equal(Number(id.size), row.bytes)
    const item = Object.freeze({ row: Object.freeze({ ...row }), identity: id, kind })
    assert.ok(!entries.has(path), 'Duplicate inventory path')
    entries.set(path, item); counts.entries++
    if (kind === 'directory') children.set(path, [])
  }
  assert.deepEqual(counts, EXPECTED)
  for (const [path] of entries) {
    if (path === 'electron') continue
    const parent = posix.dirname(path)
    assert.equal(entries.get(parent)?.kind, 'directory', 'Entry has no known true-directory parent')
    children.get(parent).push(posix.basename(path))
  }
  for (const names of children.values()) names.sort()
  const manifest = entries.get('electron/package.json')
  assert.equal(manifest?.kind, 'file'); assert.equal(manifest.row.bytes, header.package.bytes)
  assert.equal(manifest.row.sha256, header.package.sha256); same(manifest.identity, header.package.identity)
  return { entries, children }
}

function checkRuntime(scope) {
  assert.equal(process.argv.length, 1)
  assert.equal(process.arch, 'arm64')
  assert.equal(fs.realpathSync(process.execPath), process.execPath)
  assert.equal(process.execPath, scope.runtime.node.path)
  assert.equal(process.version, scope.runtime.version)
  assert.equal(process.versions.modules, scope.runtime.modules)
  assert.equal(process.versions.v8, scope.runtime.v8)
  assert.deepEqual(process.execArgv, ['--input-type=module'])
  assert.equal(process.env.HOME, scope.runtime.environment.HOME)
  for (const [key, value] of Object.entries(scope.runtime.environment)) assert.equal(process.env[key], value)
  same({...process.env}, scope.runtime.environment, 'Process environment differs from its closed contract')
  assert.ok(freemem() >= scope.limits.minimumMemoryFreeBytes, 'Insufficient free memory for private Electron copy')
  same(full(fs.lstatSync(scope.runtime.node.path, { bigint: true })), scope.runtime.node.identity, 'Staged Node identity changed')
  const space = fs.statfsSync(WORK, { bigint: true })
  assert.ok(space.bavail * space.bsize >= BigInt(scope.limits.minimumFreeBytes), 'Insufficient free space for private Electron copy')
}

function readOriginalFile(path, bytes, id, sha) {
  same(actual(path, 'file'), id, 'Original file identity changed before data read')
  assert.ok(bytes <= 65536)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK), errors = []
  let content
  try {
    same(full(fs.fstatSync(fd, { bigint: true })), id)
    const buffer = Buffer.alloc(bytes + 1); let used = 0
    while (used < buffer.length) { const n = fs.readSync(fd, buffer, used, buffer.length - used, null); if (!n) break; used += n }
    assert.equal(used, bytes); content = buffer.subarray(0, used); assert.equal(hash(content), sha)
    same(full(fs.fstatSync(fd, { bigint: true })), id)
  } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Original package manifest read or close failed')
  same(actual(path, 'file'), id)
  return content
}

function readLiteral(path, expectedIdentity) {
  same(actual(path, 'symlink'), expectedIdentity, 'Original symlink identity changed')
  const raw = fs.readlinkSync(path, { encoding: 'buffer' })
  const value = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw)
  same(actual(path, 'symlink'), expectedIdentity, 'Original symlink changed while reading')
  return value
}

function saveControl(name, value, started, scope, workIdentity) {
  same(fixed(checkWorkDir()), fixed(workIdentity), 'Private work parent changed before control write')
  const path = join(WORK, name), bytes = Buffer.from(JSON.stringify(value) + '\n')
  assert.ok(bytes.length <= 65536)
  const fd = fs.openSync(path, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK, 0o600)
  const errors = []; let id
  try {
    const before = fs.fstatSync(fd, { bigint: true }); assert.ok(before.isFile() && before.uid === 501n && before.nlink === 1n && before.size === 0n)
    if (Number(before.mode) !== 0o100600) fs.fchmodSync(fd, 0o600)
    let offset = 0
    while (offset < bytes.length) { const n = fs.writeSync(fd, bytes, offset, bytes.length - offset); assert.ok(n > 0); offset += n }
    fs.fsyncSync(fd); id = full(fs.fstatSync(fd, { bigint: true }))
  } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Control write or close failed; preserve partial output')
  same(fixed(checkWorkDir()), fixed(workIdentity), 'Private work parent changed after control write')
  same(full(fs.lstatSync(path, { bigint: true })), id)
  return Object.freeze({ name, path, bytes: bytes.length, sha256: hash(bytes), identity: id, elapsedMs: performance.now() - started })
}

function checkWorkDir() {
  assert.equal(fs.realpathSync(WORK), WORK)
  const stat = fs.lstatSync(WORK, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === 501n && (Number(stat.mode) & 0o022) === 0)
  return full(stat)
}

function syncDirectory(path, expected) {
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW), errors = []
  try { same(full(fs.fstatSync(fd, { bigint: true })), expected); fs.fsyncSync(fd) } catch (error) { errors.push(error) }
  try { fs.closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Directory sync or close failed')
  same(full(fs.lstatSync(path, { bigint: true })), expected)
}

function symlinkDestination(path, literal, expectedMode, destinationRoot) {
  const parent = dirname(path)
  assert.equal(fs.realpathSync(parent), parent)
  assert.throws(() => fs.lstatSync(path), { code: 'ENOENT' })
  fs.symlinkSync(literal, path)
  let stat = fs.lstatSync(path, { bigint: true })
  assert.ok(stat.isSymbolicLink() && stat.uid === 501n && stat.nlink === 1n)
  if (Number(stat.mode) !== expectedMode) {
    assert.equal(typeof fs.lchmodSync, 'function', 'Symlink mode preservation is unavailable')
    fs.lchmodSync(path, expectedMode & 0o777)
    stat = fs.lstatSync(path, { bigint: true })
  }
  assert.equal(Number(stat.mode), expectedMode)
  assert.equal(fs.readlinkSync(path, { encoding: 'utf8' }), literal)
  const rel = relative(destinationRoot, path)
  assert.ok(rel !== '..' && !rel.startsWith('../'))
  return full(stat)
}

function checkPathAncestors(paths, expected, deadline) {
  for (const path of paths) {
    deadline()
    same(actual(path, 'directory'), expected.get(path), 'Source ancestor changed: ' + path)
  }
}

export async function runPrivateElectronCopy(cfg) {
  assert.ok(cfg && cfg.scopePin && cfg.scopeValue && cfg.codePin && cfg.reviewPin)
  const started = performance.now(), wallStart = Date.now(), workIdentity = checkWorkDir()
  const guardWork = () => same(fixed(checkWorkDir()), fixed(workIdentity), 'Private work parent changed')
  let phase = 'bootstrap', ownerRoot = null, startedReceipt = null, ops = { entries: 0, files: 0, directories: 0, symlinks: 0, copiedBytes: 0, verifiedBytes: 0 }
  let sourceAncestors = [], sourceAncestorIds = new Map(), entries, children, destinationIds = new Map(), sourceIds = new Map()
  let copyFile, readPinnedFileSpan
  const deadline = () => { assert.ok(performance.now() - started <= 600000, 'Private Electron copy deadline exceeded') }
  try {
    assert.equal(cfg.scopePin.name, 'launcher-package-private-electron-copy-scope-04.json')
    assert.equal(cfg.codePin.name, 'launcher-package-private-electron-copy-04.mjs')
    assert.equal(cfg.reviewPin.name, 'launcher-package-private-electron-copy-review-04.json')
    assert.equal(cfg.scopePin.path, join(WORK, cfg.scopePin.name))
    assert.equal(cfg.codePin.path, join(WORK, cfg.codePin.name))
    assert.equal(cfg.reviewPin.path, join(WORK, cfg.reviewPin.name))
    const scope = readNativeJson(cfg.scopePin)
    same(scope, cfg.scopeValue, 'Caller scope differs from its pinned bytes')
    const codeBytes = pinFile(cfg.codePin)
    assert.equal(hash(codeBytes), cfg.codePin.sha256)
    const review = readNativeJson(cfg.reviewPin)
    assert.equal(review.schema, 'private-electron-copy-review/v1')
    same(review.scopePin, cfg.scopePin); same(review.codePin, cfg.codePin)
    assert.equal(review.materialFindings, 0); assert.equal(review.electronCopyGo, true)
    assert.equal(review.actualPackageOwnerGo, false)
    assert.equal(scope.schema, 'private-electron-copy-scope/v2')
    assert.equal(scope.expectedHead, '6e458cc691a3545270f4bbfaf01b8ea53b2374b3')
    assert.equal(scope.copyGo, false)
    same(review.perspectives, ['code simplification', 'security and hardening', 'performance optimization'])
    assert.equal(review.packageExecutionAdmitted, false)
    assert.equal(review.wholeGoalComplete, false)
    assert.equal(scope.reviewContract.schema, review.schema)
    assert.equal(scope.reviewContract.materialFindings, 0)
    assert.equal(scope.reviewContract.electronCopyGo, true)
    assert.equal(scope.reviewContract.actualPackageOwnerGo, false)
    same(review.scopePin, cfg.scopePin); same(review.codePin, cfg.codePin)
    checkRuntime(scope)
    // Pin both reusable helpers before any original package-tree inspection.
    for (const helperPin of scope.codePins) pinFile(helperPin)
    const [{ copyPinnedRuntimeFile }, spanReader] = await Promise.all([
      import(pathToFileURL(scope.codePins[0].path).href), import(pathToFileURL(scope.codePins[1].path).href),
    ])
    copyFile = copyPinnedRuntimeFile
    readPinnedFileSpan = spanReader.readPinnedFileSpan
    for (const name of [scope.destination.startedName, scope.destination.resultName, scope.destination.failureName])
      assert.throws(() => fs.lstatSync(join(WORK, name)), { code: 'ENOENT' }, 'Control already exists: ' + name)

    phase = 'reading-private-input-pins'
    const headerWrapper = readNativeJson(scope.source.sourceHeader)
    assert.equal(headerWrapper.schema, 'private-electron-source-header/v1')
    const header = headerWrapper.header
    assert.equal(headerWrapper.headerDerivedFromBoundWholeSourceSha, true)
    same(headerWrapper.source, scope.source.inventoryPin)
    const dataset = readNativeJson(scope.source.inventoryPin, scope.limits.maxRecordsBytes)
    const layout = readNativeJson(header.sourceLayout)
    const selectedLayout = layout.layouts.find(item => item.tool === 'electron')
    assert.ok(selectedLayout); assert.equal(selectedLayout.folder, header.sourceRoot.path)
    same(selectedLayout.identity, header.sourceRoot.identity)
    const { entries: plannedEntries, children: plannedChildren } = validateInventory(dataset, header, scope)
    entries = plannedEntries; children = plannedChildren
    const runtimeScope = readNativeJson(scope.source.runtimeScope, scope.limits.maxRecordsBytes)
    const repoIdentity = runtimeScope.knownSourceDirectories.find(item => item.path === '.')?.identity
    assert.ok(repoIdentity); same(identity(repoIdentity, 'directory'), scope.source.historicalRepoIdentity)
    const sourceRoot = header.sourceRoot.path
    assert.equal(sourceRoot, SOURCE); assert.equal(header.base.path, SOURCE_BASE)
    const allNewData = { sourceHeader: scope.source.sourceHeader, inventory: scope.source.inventoryPin,
      sourceLayout: header.sourceLayout, runtimeScope: scope.source.runtimeScope }
    assert.ok(Buffer.byteLength(JSON.stringify(allNewData)) < 65536)

    phase = 'preflight-source-tree'
    const repoId = identity(repoIdentity, 'directory')
    const repoActual = actual(REPO, 'directory'); same(repoActual, repoId, 'Repository root F7 changed')
    for (let path = dirname(SOURCE_BASE); path !== REPO; path = dirname(path)) assert.ok(path.startsWith(REPO + '/'))
    for (let path = SOURCE_BASE; path !== REPO; path = dirname(path)) sourceAncestors.push(path)
    sourceAncestors = sourceAncestors.reverse()
    sourceAncestors.unshift(REPO)
    for (const path of sourceAncestors) {
      const id = actual(path, 'directory')
      if (path === SOURCE_BASE) same(id, header.base.identity, 'Source base F7 differs from pinned header')
      sourceAncestorIds.set(path, id)
    }
    const sourceDirPath = path => join(SOURCE_BASE, path)
    for (const [path, item] of entries) {
      deadline()
      const originalPath = sourceDirPath(path)
      same(actual(originalPath, item.kind), item.identity, 'Original entry F7 differs: ' + path)
      sourceIds.set(path, item.identity)
      if (item.kind === 'directory') {
        const before = actual(originalPath, 'directory')
        const names = fs.readdirSync(originalPath, { encoding: 'utf8' }).sort()
        same(actual(originalPath, 'directory'), before, 'Source directory changed during EOF enumeration: ' + path)
        assert.deepEqual(names, children.get(path), 'Source directory names differ: ' + path)
      } else if (item.kind === 'symlink') {
        const literal = fs.readlinkSync(originalPath, { encoding: 'utf8' })
        assert.equal(literal, item.row.symlink, 'Original link literal differs: ' + path)
      }
    }
    const outerGuard = () => { deadline(); checkPathAncestors(sourceAncestors, sourceAncestorIds, deadline) }
    outerGuard()
    same(actual(SOURCE, 'directory'), header.sourceRoot.identity)
    const pkg = entries.get('electron/package.json')
    const manifestBytes = readOriginalFile(header.package.path, pkg.row.bytes, pkg.identity, pkg.row.sha256)
    const manifest = JSON.parse(manifestBytes.toString('utf8'))
    assert.equal(manifest.name, scope.source.expected.packageName)
    assert.equal(manifest.version, scope.source.expected.packageVersion)
    outerGuard()
    same(actual(SOURCE, 'directory'), header.sourceRoot.identity)
    startedReceipt = saveControl(scope.destination.startedName, { schema: 'private-electron-copy-started/v2',
      scopePin: cfg.scopePin, codePin: cfg.codePin, reviewPin: cfg.reviewPin, sourceRoot, counts: EXPECTED,
      startedAt: new Date().toISOString(), privateElectronCopyStarted: true, packageExecutionAdmitted: false,
      actualPackageOwnerGo: false, wholeGoalComplete: false }, started, scope, workIdentity)

    phase = 'create-private-electron-owner'
    const free = fs.statfsSync(WORK, { bigint: true })
    assert.ok(free.bavail * free.bsize >= BigInt(scope.limits.minimumFreeBytes))
    guardWork()
    ownerRoot = fs.mkdtempSync(scope.destination.ownerTemplate)
    guardWork()
    assert.equal(dirname(ownerRoot), WORK); assert.ok(basename(ownerRoot).startsWith(OWNER_PREFIX))
    const ownerStat = fs.lstatSync(ownerRoot, { bigint: true })
    assert.ok(ownerStat.isDirectory() && !ownerStat.isSymbolicLink() && ownerStat.uid === 501n)
    assert.equal(Number(ownerStat.mode), 0o40700)
    const ownerInitial = full(ownerStat)
    destinationIds.set('.', ownerInitial)
    const destRoot = join(ownerRoot, 'electron')
    const packageNames = new Map([...entries.keys()].map(path => [path, path]))
    const sourceGuard = path => {
      outerGuard()
      const item = entries.get(path)
      if (item) same(actual(sourceDirPath(path), item.kind), sourceIds.get(path), 'Original row changed: ' + path)
      let parent = posix.dirname(path)
      while (parent !== '.' && entries.has(parent)) {
        same(actual(sourceDirPath(parent), 'directory'), sourceIds.get(parent), 'Original parent changed: ' + parent)
        parent = posix.dirname(parent)
      }
    }
    const destGuard = (parent, allowParentMutation = false) => {
      deadline()
      guardWork()
      const currentOwner = actual(ownerRoot, 'directory')
      if (allowParentMutation && parent === '.') same(fixed(currentOwner), fixed(destinationIds.get('.')), 'Private owner root changed')
      else same(currentOwner, destinationIds.get('.'), 'Private owner root changed')
      const components = parent === '.' ? [] : parent.split('/')
      let prefix = '.'
      for (let i = 0; i < components.length; i++) {
        prefix = prefix === '.' ? components[i] : prefix + '/' + components[i]
        const expected = destinationIds.get(prefix)
        assert.ok(expected, 'Missing tracked destination ancestor: ' + prefix)
        const path = prefix === '.' ? ownerRoot : join(ownerRoot, prefix)
        const observed = actual(path, 'directory')
        if (allowParentMutation && i === components.length - 1) same(fixed(observed), fixed(expected))
        else same(observed, expected, 'Private destination ancestor changed: ' + prefix)
      }
    }
    const updateParent = (parent, id) => { destinationIds.set(parent, id) }
    const copiedFiles = new Map(), copiedLinks = new Map()
    let totalHashBytes = 0
    for (const [path, item] of entries) {
      deadline(); sourceGuard(path)
      const parent = posix.dirname(path), destination = join(ownerRoot, path)
      if (item.kind === 'directory') {
        destGuard(parent, parent === '.')
        const parentPath = parent === '.' ? ownerRoot : join(ownerRoot, parent)
        const parentIdentity = destinationIds.get(parent)
        same(actual(parentPath, 'directory'), parentIdentity, 'Destination parent changed before mkdir')
        assert.throws(() => fs.lstatSync(destination), { code: 'ENOENT' })
        fs.mkdirSync(destination, { mode: Number(item.identity.mode) & 0o777 })
        const afterParent = actual(parentPath, 'directory')
        same(fixed(afterParent), fixed(parentIdentity), 'Created child changed destination parent identity')
        updateParent(parent, afterParent)
        const newId = actual(destination, 'directory')
        assert.equal(Number(newId.mode), Number(item.identity.mode))
        destinationIds.set(path, newId); ops.directories++; ops.entries++
        continue
      }
      destGuard(parent, true)
      const parentPath = parent === '.' ? ownerRoot : join(ownerRoot, parent)
      const parentIdentity = destinationIds.get(parent)
      const sourcePath = sourceDirPath(path)
      if (item.kind === 'file') {
        const copied = copyFile({ source: { path: sourcePath, bytes: item.row.bytes, sha256: item.row.sha256, identity: item.identity },
          destination: { path: destination, mode: Number(item.identity.mode), parentIdentity },
          guardSource: () => sourceGuard(path), guardDestination: () => destGuard(parent, true) })
        assert.equal(copied.receipt.status, 'copied'); same(copied.source.identity, item.identity)
        assert.equal(copied.source.sha256, item.row.sha256); assert.equal(copied.copied.bytes, item.row.bytes)
        updateParent(parent, copied.parentIdentity)
        const destId = copied.copied.identity
        assert.equal(Number(destId.mode), Number(item.identity.mode)); assert.equal(Number(destId.size), item.row.bytes)
        assert.equal(BigInt(destId.uid), 501n); same(actual(destination, 'file'), destId)
        assert.equal(fs.lstatSync(destination, { bigint: true }).nlink, 1n)
        copiedFiles.set(path, { identity: destId, row: item.row }); destinationIds.set(path, destId)
        totalHashBytes += item.row.bytes; assert.ok(totalHashBytes <= scope.limits.maxPayloadHashBytes)
        const sourcePin = { path: destination, bytes: item.row.bytes, identity: destId }
        const verifiedHash = createHash('sha256')
        if (item.row.bytes <= scope.limits.maxSpanBytes) {
          const read = readPinnedFileSpan({ sourcePin, range: { start: 0, endExclusive: item.row.bytes, bytes: item.row.bytes, mode: 'streamed-hash', chunkBytes: scope.limits.chunkBytes },
            byteBudget: scope.limits.maxSpanBytes, expectedSpanSha256: item.row.sha256,
            guardSource: () => { destGuard(parent); return true } })
          assert.equal(read.sha256, item.row.sha256); ops.verifiedBytes += read.bytes
        } else {
          for (let start = 0; start < item.row.bytes; start += scope.limits.chunkBytes) {
            deadline()
            const bytes = Math.min(scope.limits.chunkBytes, item.row.bytes - start)
            const read = readPinnedFileSpan({ sourcePin, range: { start, endExclusive: start + bytes, bytes, mode: 'retained', chunkBytes: scope.limits.chunkBytes },
              byteBudget: scope.limits.chunkBytes, guardSource: () => { destGuard(parent); return true } })
            verifiedHash.update(read.content); ops.verifiedBytes += read.bytes
          }
          assert.equal(verifiedHash.digest('hex'), item.row.sha256)
        }
        ops.files++; ops.copiedBytes += item.row.bytes; ops.entries++
      } else {
        const identityBefore = actual(sourcePath, 'symlink'); same(identityBefore, item.identity)
        const literal = fs.readlinkSync(sourcePath, { encoding: 'utf8' }); assert.equal(literal, item.row.symlink)
        fs.symlinkSync(literal, destination)
        let linkId = full(fs.lstatSync(destination, { bigint: true }))
        assert.ok(fs.lstatSync(destination, { bigint: true }).isSymbolicLink() && fs.lstatSync(destination, { bigint: true }).nlink === 1n)
        if (Number(linkId.mode) !== Number(item.identity.mode)) {
          assert.equal(typeof fs.lchmodSync, 'function', 'Cannot preserve saved symlink mode')
          fs.lchmodSync(destination, Number(item.identity.mode) & 0o777)
          linkId = full(fs.lstatSync(destination, { bigint: true }))
        }
        assert.equal(Number(linkId.mode), Number(item.identity.mode))
        assert.equal(fs.readlinkSync(destination, { encoding: 'utf8' }), item.row.symlink)
        const parentAfter = actual(parentPath, 'directory'); same(fixed(parentAfter), fixed(parentIdentity))
        updateParent(parent, parentAfter); copiedLinks.set(path, { identity: linkId, literal })
        destinationIds.set(path, linkId); ops.symlinks++; ops.entries++
      }
    }

    phase = 'verify-complete-destination-namespace'
    assert.deepEqual(ops, { entries: EXPECTED.entries, files: EXPECTED.files, directories: EXPECTED.directories,
      symlinks: EXPECTED.symlinks, copiedBytes: EXPECTED.fileBytes, verifiedBytes: EXPECTED.fileBytes })
    const rootRel = 'electron'
    for (const [path, item] of entries) {
      deadline()
      const destPath = join(ownerRoot, path)
      same(actual(destPath, item.kind), destinationIds.get(path), 'Destination entry F7 changed: ' + path)
      if (item.kind === 'directory') {
        const names = fs.readdirSync(destPath, { encoding: 'utf8' }).sort()
        assert.deepEqual(names, children.get(path), 'Destination directory names differ: ' + path)
      }
    }
    for (const [path, link] of copiedLinks) {
      const absolute = join(ownerRoot, path), resolvedPath = fs.realpathSync(absolute)
      const rel = relative(destRoot, resolvedPath)
      assert.ok(rel !== '..' && !rel.startsWith('../'), 'Private link escapes Electron copy')
      const terminal = relative(ownerRoot, resolvedPath).split('/').join('/')
      const known = entries.get(terminal), targetId = destinationIds.get(terminal)
      assert.ok(known && (known.kind === 'file' || known.kind === 'directory') && targetId)
      same(actual(resolvedPath, known.kind), targetId, 'Symlink terminal is not the known copied entry')
      same(copiedLinks.get(path).identity, link.identity)
    }
    for (const path of [...entries.keys()].filter(path => entries.get(path).kind === 'directory').reverse())
      syncDirectory(join(ownerRoot, path), destinationIds.get(path))

    phase = 'write-private-owner-marker'
    destGuard('.')
    assert.deepEqual(fs.readdirSync(ownerRoot).sort(), ['electron'])
    const markerPath = join(ownerRoot, scope.destination.ownerMarkerName)
    assert.throws(() => fs.lstatSync(markerPath), { code: 'ENOENT' })
    const marker = { schema: 'private-electron-copy-owner/v2', scopePin: cfg.scopePin, codePin: cfg.codePin,
      reviewPin: cfg.reviewPin, source: scope.source.inventoryPin, sourceRoot: header.sourceRoot, electronDist: join(destRoot, 'dist'),
      counts: EXPECTED, payloadSha256Rows: true, privateElectronCopyComplete: true,
      packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false }
    const markerBytes = Buffer.from(JSON.stringify(marker) + '\n')
    assert.ok(markerBytes.length <= 65536)
    guardWork()
    const markerFd = fs.openSync(markerPath, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600)
    const markerErrors = []; let markerIdentity
    try {
      const st = fs.fstatSync(markerFd, { bigint: true }); assert.ok(st.isFile() && st.uid === 501n && st.nlink === 1n && st.size === 0n)
      fs.writeFileSync(markerFd, markerBytes); fs.fsyncSync(markerFd)
      markerIdentity = full(fs.fstatSync(markerFd, { bigint: true })); assert.equal(Number(markerIdentity.mode), 0o100600)
    } catch (error) { markerErrors.push(error) }
    try { fs.closeSync(markerFd) } catch (error) { markerErrors.push(error) }
    if (markerErrors.length) throw new AggregateError(markerErrors, 'Owner marker write or close failed')
    same(full(fs.lstatSync(markerPath, { bigint: true })), markerIdentity)
    guardWork()
    const finalOwnerIdentity = actual(ownerRoot, 'directory')
    same(fixed(finalOwnerIdentity), fixed(destinationIds.get('.')))
    destinationIds.set('.', finalOwnerIdentity)
    destGuard('.')
    assert.deepEqual(fs.readdirSync(ownerRoot).sort(), ['electron', scope.destination.ownerMarkerName].sort())
    syncDirectory(ownerRoot, finalOwnerIdentity)
    const result = { schema: 'private-electron-copy-result/v2', task: scope.task, scopePin: cfg.scopePin,
      codePin: cfg.codePin, reviewPin: cfg.reviewPin, started: startedReceipt, ownerRoot,
      ownerMarker: { path: markerPath, bytes: markerBytes.length, sha256: hash(markerBytes), identity: markerIdentity },
      ownerIdentity: finalOwnerIdentity,
      electronRoot: destRoot, electronRootIdentity: destinationIds.get('electron'), electronDist: join(destRoot, 'dist'), electronDistIdentity: destinationIds.get('electron/dist'), source: scope.source.inventoryPin,
      sourceRoot: header.sourceRoot, sourceBase: header.base, sourceHeader: scope.source.sourceHeader,
      sourceInventory: scope.source.inventoryPin, counts: EXPECTED, copiedBytes: ops.copiedBytes,
      destinationBytesIndependentlyHashed: ops.verifiedBytes, exactSourceAndDestinationNamespacesVerified: true,
      allPackageDirectoriesSyncedAndClosed: true, privateElectronCopyComplete: true,
      historicalOuterPhysicalChainAttested: false, originalPayloadProvenanceAttested: false,
      observationLimit: 'Full identities and expected source hashes plus independent destination hashes check ordinary drift; intermediate source ancestors are fresh stable baselines, not historical provenance.',
      packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false }
    phase = 'write-success-control'
    const resultReceipt = saveControl(scope.destination.resultName, result, started, scope, workIdentity)
    return Object.freeze({ ...result, resultReceipt })
  } catch (cause) {
    const failure = { schema: 'private-electron-copy-failure/v2', phase, scopePin: cfg.scopePin,
      codePin: cfg.codePin, reviewPin: cfg.reviewPin, started: startedReceipt, ownerRoot,
      counts: ops, error: { name: String(cause?.name ?? 'Error').slice(0, 80),
        message: String(cause?.message ?? cause).slice(0, 1024), code: String(cause?.code ?? '').slice(0, 80) },
      partialOutputsPreserved: true, retryOrCleanup: false, packageExecutionAdmitted: false,
      actualPackageOwnerGo: false, wholeGoalComplete: false }
    try { failure.failureReceipt = saveControl(cfg.scopeValue.destination.failureName, failure, started, cfg.scopeValue, workIdentity) }
    catch (writeError) { failure.failureControlError = String(writeError?.message ?? writeError).slice(0, 512) }
    throw Object.assign(new Error('Private Electron copy stopped; preserve partial output without retry or cleanup', { cause }), { receipt: Object.freeze(failure) })
  }
}
