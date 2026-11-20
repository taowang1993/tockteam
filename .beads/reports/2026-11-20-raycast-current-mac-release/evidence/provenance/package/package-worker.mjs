import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const NODE = join(ROOT, '.stage/node-runtime/bin/node')
const BUILD_WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/current-release-build-corrected.noindex-8G5a8P'
const BUILD_AFTER = join(BUILD_WORK, 'after.json')
const BUILD_OWNER = join(BUILD_WORK, 'owner.json')
const BUILD_INPUTS = join(BUILD_WORK, 'input-manifest.json')
const PACKAGE_SCRIPT = join(ROOT, 'scripts/raycast-private-mac-package.mjs')
const OWNER = join(WORK, 'owner.json')
const PLAN = join(WORK, 'package-launch-plan.json')
const INPUTS = join(WORK, 'package-input-manifest.json')
const MAX_RECEIPT = 128 * 1024 * 1024
const MAX_ENTRIES = 500_000
const MAX_TREE_BYTES = 12 * 1024 * 1024 * 1024
const MAX_LOG_LINE = 64 * 1024
let admittedWorkIdentity
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const pathText = value => value.split(sep).join('/')
const inside = (root, path) => path === root || path.startsWith(`${root}${sep}`)

function sameIdentity(left, right, label) {
  assert.deepEqual([left.dev, left.ino, left.uid, left.gid, left.mode, left.size],
    [right.dev, right.ino, right.uid, right.gid, right.mode, right.size], `${label} identity changed`)
}

function readRegular(path, label, maximum = MAX_RECEIPT) {
  assert.ok(isAbsolute(path), `${label} path must be absolute`)
  const before = fs.lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink(), `${label} must be a regular nonlinked file`)
  assert.equal(fs.realpathSync(path), path, `${label} path must be canonical`)
  assert.equal(before.uid, process.getuid(), `${label} must belong to this user`)
  assert.ok(before.size <= maximum, `${label} exceeds its byte bound`)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    const opened = fs.fstatSync(fd)
    sameIdentity(before, opened, label)
    const bytes = Buffer.alloc(before.size)
    let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0, `${label} shrank during read`)
      offset += count
    }
    const extra = Buffer.alloc(1)
    assert.equal(fs.readSync(fd, extra, 0, 1, bytes.length), 0, `${label} grew during read`)
    sameIdentity(before, fs.fstatSync(fd), label)
    sameIdentity(before, fs.lstatSync(path), label)
    assert.equal(fs.realpathSync(path), path, `${label} path was redirected`)
    return { stat: before, bytes }
  } finally {
    fs.closeSync(fd)
  }
}

function stableFile(path, label, maximum = MAX_TREE_BYTES) {
  const before = fs.lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink(), `${label} must be a regular nonlinked file`)
  assert.equal(fs.realpathSync(path), path, `${label} path must be canonical`)
  assert.ok(before.size <= maximum, `${label} exceeds its byte bound`)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
  try {
    sameIdentity(before, fs.fstatSync(fd), label)
    const hash = createHash('sha256')
    const chunk = Buffer.alloc(1024 * 1024)
    let offset = 0
    while (offset < before.size) {
      const count = fs.readSync(fd, chunk, 0, Math.min(chunk.length, before.size - offset), offset)
      assert.ok(count > 0, `${label} shrank during hashing`)
      hash.update(chunk.subarray(0, count))
      offset += count
    }
    const extra = Buffer.alloc(1)
    assert.equal(fs.readSync(fd, extra, 0, 1, before.size), 0, `${label} grew during hashing`)
    sameIdentity(before, fs.fstatSync(fd), label)
    sameIdentity(before, fs.lstatSync(path), label)
    return { bytes: before.size, sha256: hash.digest('hex') }
  } finally {
    fs.closeSync(fd)
  }
}

function git(...args) {
  return execFileSync('/usr/bin/git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', ROOT, ...args], {
    encoding: 'utf8', timeout: 10_000, maxBuffer: 2 * 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0' },
  }).trimEnd()
}

function workIdentity(stat) {
  return { dev: stat.dev, ino: stat.ino, uid: stat.uid, gid: stat.gid, mode: stat.mode }
}

function assertWork(identity) {
  const stat = fs.lstatSync(WORK)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(fs.realpathSync(WORK), WORK)
  assert.deepEqual(workIdentity(stat), identity, 'Private package work directory identity changed')
  assert.equal(stat.mode & 0o777, 0o700)
}

function readOwnerAndPlan() {
  const workStat = fs.lstatSync(WORK)
  assert.ok(workStat.isDirectory() && !workStat.isSymbolicLink())
  assert.equal(workStat.uid, process.getuid())
  assert.equal(workStat.gid, process.getgid())
  assert.equal(workStat.mode & 0o777, 0o700)
  const identity = workIdentity(workStat)
  const ownerFile = readRegular(OWNER, 'package owner')
  assert.equal(ownerFile.stat.mode & 0o777, 0o600)
  const owner = JSON.parse(ownerFile.bytes.toString('utf8'))
  assert.deepEqual(Object.keys(owner).sort(), ['buildAfter', 'buildInputs', 'head', 'inputsFile', 'inputsSha256', 'ready', 'root', 'schema', 'supervisorSha256', 'workIdentity', 'workerSha256'].sort())
  assert.equal(owner.schema, 'owned-current-mac-package-owner/v1')
  assert.equal(owner.ready, true, 'Package owner must be explicitly ready')
  assert.equal(owner.root, ROOT)
  assert.deepEqual(owner.workIdentity, identity)
  assert.equal(owner.head, git('rev-parse', 'HEAD'))
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository must be clean before packaging')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.arch, 'arm64')
  assert.equal(process.version, 'v24.20.0')
  assert.equal(fs.realpathSync(process.execPath), fs.realpathSync(NODE), 'Package worker must use staged Node')
  assert.equal(process.env.HOME, '/Users/taowang', 'HOME must remain the user HOME')
  assert.equal(process.env.DSH_SOURCE, undefined)
  assert.equal(process.env.PNPM_CONFIG_OFFLINE, 'false', 'Packaging may use explicitly allowed registry metadata')
  assert.equal(process.env.PNPM_CONFIG_IGNORE_SCRIPTS, 'true')
  assert.equal(process.env.PNPM_CONFIG_IGNORE_PNPMFILE, 'true')
  assert.equal(process.env.PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS, 'false')
  assert.equal(process.env.PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN, 'false')
  assert.equal(process.env.pnpm_config_verify_deps_before_run, 'false')
  assert.equal(process.env.PNPM_CONFIG_UPDATE_NOTIFIER, 'false')
  const temporary = process.env.TMPDIR
  assert.ok(temporary && isAbsolute(temporary))
  assert.equal(process.env.TMP, temporary)
  assert.equal(process.env.TEMP, temporary)
  const temporaryStat = fs.lstatSync(temporary)
  assert.ok(temporaryStat.isDirectory() && !temporaryStat.isSymbolicLink())
  assert.equal(temporaryStat.uid, process.getuid())
  assert.equal(temporaryStat.mode & 0o777, 0o700)
  assert.equal(owner.inputsFile, INPUTS)
  assert.match(owner.inputsSha256, /^[a-f0-9]{64}$/u)
  assert.match(owner.workerSha256, /^[a-f0-9]{64}$/u)
  assert.match(owner.supervisorSha256, /^[a-f0-9]{64}$/u)
  assert.ok(owner.buildAfter && typeof owner.buildAfter === 'object')
  assert.deepEqual(Object.keys(owner.buildAfter).sort(), ['path', 'sha256'])
  assert.equal(owner.buildAfter.path, BUILD_AFTER)
  assert.match(owner.buildAfter.sha256, /^[a-f0-9]{64}$/u)
  assert.ok(owner.buildInputs && typeof owner.buildInputs === 'object')
  assert.deepEqual(Object.keys(owner.buildInputs).sort(), ['path', 'sha256'])
  assert.equal(owner.buildInputs.path, BUILD_INPUTS)
  assert.match(owner.buildInputs.sha256, /^[a-f0-9]{64}$/u)

  const planFile = readRegular(PLAN, 'package launch plan')
  assert.equal(planFile.stat.mode & 0o777, 0o600)
  const plan = JSON.parse(planFile.bytes.toString('utf8'))
  assert.deepEqual(Object.keys(plan).sort(), ['buildAfter', 'buildInputs', 'head', 'ownerSHA', 'packageInputs', 'phase', 'ready', 'root', 'schema', 'sourceGateProof', 'supervisorSHA', 'workerSHA', 'workIdentity'].sort())
  assert.equal(plan.schema, 'owned-current-mac-package-launch-plan/v1')
  assert.equal(plan.ready, true)
  assert.equal(plan.phase, 'package')
  assert.equal(plan.root, ROOT)
  assert.equal(plan.head, owner.head)
  assert.deepEqual(plan.workIdentity, identity)
  assert.equal(plan.ownerSHA, sha(ownerFile.bytes))
  assert.equal(plan.workerSHA, sha(readRegular(fileURLToPath(import.meta.url), 'package worker source').bytes))
  assert.equal(plan.supervisorSHA, owner.supervisorSha256)
  assert.deepEqual(plan.packageInputs, { path: INPUTS, sha256: owner.inputsSha256 })
  assert.deepEqual(plan.buildAfter, owner.buildAfter)
  assert.deepEqual(plan.buildInputs, owner.buildInputs)
  assert.ok(plan.sourceGateProof && typeof plan.sourceGateProof === 'object')
  assert.deepEqual(Object.keys(plan.sourceGateProof).sort(), ['path', 'sha256'])
  assert.equal(plan.sourceGateProof.path, '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/current-root-prefs-integrated.noindex-kicNJN/root-terminal-acceptance.json')
  assert.match(plan.sourceGateProof.sha256, /^[a-f0-9]{64}$/u)
  const sourceGate = readRegular(plan.sourceGateProof.path, 'source gate acceptance')
  assert.equal(sha(sourceGate.bytes), plan.sourceGateProof.sha256)
  const sourceGateProof = JSON.parse(sourceGate.bytes.toString('utf8'))
  assert.equal(sourceGateProof.head, owner.head)
  assert.equal(sourceGateProof.sourceGateAccepted, true)
  assert.equal(owner.workerSha256, plan.workerSHA)
  assert.equal(owner.supervisorSha256, sha(readRegular(join(WORK, 'package-supervisor.mjs'), 'package supervisor source').bytes))
  return { owner, ownerSha256: sha(ownerFile.bytes), plan, planSha256: sha(planFile.bytes), identity }
}

function verifyManifest(initial) {
  const file = readRegular(initial.owner.inputsFile, 'package input manifest')
  assert.equal(file.stat.mode & 0o777, 0o600)
  assert.equal(sha(file.bytes), initial.owner.inputsSha256)
  const manifest = JSON.parse(file.bytes.toString('utf8'))
  assert.equal(manifest.schema, 'owned-current-mac-package-inputs/v1')
  assert.equal(manifest.head, initial.owner.head)
  assert.ok(Array.isArray(manifest.entries) && manifest.entries.length > 0)
  const paths = manifest.entries.map(entry => entry.path)
  assert.deepEqual(paths, [...new Set(paths)].sort(), 'Package input paths must be unique and sorted')
  const seen = new Set(paths)
  const entryByPath = new Map(manifest.entries.map(entry => [entry.path, entry]))
  const tracked = git('ls-files', '-z').split('\0').filter(Boolean)
  for (const path of tracked) assert.ok(seen.has(resolve(ROOT, path)), `Tracked source input is not pinned: ${path}`)
  for (const entry of manifest.entries) {
    assert.ok(entry && typeof entry.path === 'string' && isAbsolute(entry.path))
    assert.equal(resolve(entry.path), entry.path)
    const actual = fs.lstatSync(entry.path)
    assert.equal(actual.mode, entry.mode, `Package input mode changed: ${entry.path}`)
    if (entry.kind === 'file') {
      const pin = stableFile(entry.path, `Package input ${entry.path}`)
      assert.equal(pin.bytes, entry.bytes, `Package input byte count changed: ${entry.path}`)
      assert.equal(pin.sha256, entry.sha256, `Package input digest changed: ${entry.path}`)
    } else if (entry.kind === 'symlink') {
      assert.ok(actual.isSymbolicLink())
      assert.equal(fs.readlinkSync(entry.path), entry.target, `Package input symlink changed: ${entry.path}`)
      const target = fs.realpathSync(entry.path)
      assert.equal(resolve(target), target, `Package input symlink target is not canonical: ${entry.path}`)
      assert.ok(seen.has(target), `Package input symlink target is not individually pinned: ${entry.path}`)
    } else if (entry.kind === 'directory') {
      assert.ok(actual.isDirectory() && !actual.isSymbolicLink())
      assert.ok(Array.isArray(entry.children))
      const children = fs.readdirSync(entry.path).sort()
      assert.deepEqual(children, entry.children, `Package input directory entries changed: ${entry.path}`)
    } else if (entry.kind === 'gitlink') {
      assert.ok(actual.isDirectory() && !actual.isSymbolicLink())
      assert.equal(git('-C', entry.path, 'rev-parse', 'HEAD'), entry.head)
      assert.equal(git('-C', entry.path, 'status', '--porcelain=v1', '--untracked-files=all'), '')
    } else {
      assert.fail(`Unknown package input kind ${String(entry.kind)}`)
    }
  }
  const buildManifestEntry = entryByPath.get(BUILD_INPUTS)
  assert.equal(buildManifestEntry?.kind, 'file', 'Package input manifest must pin the current build input manifest')
  assert.equal(buildManifestEntry.sha256, initial.owner.buildInputs.sha256, 'Pinned build input manifest differs from the build owner')
  assert.equal(buildManifestEntry.bytes, readRegular(BUILD_INPUTS, 'current build input manifest').bytes.length)
  const build = readBuildInputs(initial)
  for (const entry of build.manifest.entries) {
    const path = resolve(ROOT, entry.path)
    const expected = { ...entry, path }
    if (entry.kind === 'gitlink') {
      const module = build.submodules.find(row => resolve(ROOT, row.path) === path)
      assert.ok(module, `Build gitlink identity is missing: ${path}`)
      expected.head = module.head
    }
    assert.deepEqual(entryByPath.get(path), expected, `Sealed build input was omitted or rebaselined: ${path}`)
  }
  return { manifest, sha256: sha(file.bytes), entryCount: manifest.entries.length }
}

function readBuildInputs(initial) {
  const file = readRegular(initial.owner.buildInputs.path, 'current build input manifest')
  assert.equal(file.stat.mode & 0o777, 0o600)
  assert.equal(sha(file.bytes), initial.owner.buildInputs.sha256)
  const manifest = JSON.parse(file.bytes.toString('utf8'))
  assert.equal(manifest.schema, 'owned-current-release-build-inputs/v1')
  assert.equal(manifest.head, initial.owner.head)
  const buildOwnerFile = readRegular(BUILD_OWNER, 'current build owner')
  assert.equal(buildOwnerFile.stat.mode & 0o777, 0o600)
  const buildOwner = JSON.parse(buildOwnerFile.bytes.toString('utf8'))
  assert.equal(buildOwner.schema, 'owned-current-release-build-owner/v1')
  assert.equal(buildOwner.ready, true)
  assert.equal(buildOwner.root, ROOT)
  assert.equal(buildOwner.head, initial.owner.head)
  assert.equal(buildOwner.inputsFile, BUILD_INPUTS)
  assert.equal(buildOwner.inputsSha256, sha(file.bytes))
  assert.ok(Array.isArray(buildOwner.submodules))
  return { bytes: file.bytes.length, sha256: sha(file.bytes), ownerSha256: sha(buildOwnerFile.bytes), manifest, submodules: buildOwner.submodules }
}

function readBuildAfter(initial) {
  const file = readRegular(initial.owner.buildAfter.path, 'current build after receipt')
  assert.equal(file.stat.mode & 0o777, 0o600)
  assert.equal(sha(file.bytes), initial.owner.buildAfter.sha256)
  const after = JSON.parse(file.bytes.toString('utf8'))
  assert.equal(after.schema, 'owned-current-release-build-phase/v1')
  assert.equal(after.phase, 'after')
  assert.equal(after.head, initial.owner.head)
  assert.equal(after.distMatchesBuild2, true)
  assert.equal(after.stageDiffAllowed, true)
  assert.equal(after.inputsFile, BUILD_INPUTS)
  assert.equal(after.inputsSha256, initial.owner.buildInputs.sha256)
  const buildOwnerFile = readRegular(BUILD_OWNER, 'current build owner')
  assert.equal(after.ownerSha256, sha(buildOwnerFile.bytes), 'Current build after receipt names a different owner')
  assert.ok(Array.isArray(after.dist) && Array.isArray(after.stage))
  assert.ok(after.node && after.node.path === '.stage/node-runtime/bin/node')
  return { after, bytes: file.bytes.length, sha256: sha(file.bytes) }
}

function snapshotTree(relativeRoot) {
  const rootPath = resolve(ROOT, relativeRoot)
  assert.equal(fs.realpathSync(rootPath), rootPath)
  const result = []
  let totalBytes = 0
  const visit = (path, relPath) => {
    assert.ok(result.length < MAX_ENTRIES, `${relativeRoot} exceeds the entry bound`)
    const stat = fs.lstatSync(path)
    const itemPath = pathText(relPath)
    if (stat.isSymbolicLink()) {
      result.push({ path: itemPath, kind: 'symlink', mode: stat.mode, target: fs.readlinkSync(path) })
    } else if (stat.isDirectory()) {
      const children = fs.readdirSync(path).sort()
      result.push({ path: itemPath, kind: 'directory', mode: stat.mode, children })
      for (const name of children) visit(join(path, name), join(relPath, name))
    } else {
      assert.ok(stat.isFile(), `Unsupported package-protected tree entry: ${itemPath}`)
      const pin = stableFile(path, `${relativeRoot}/${itemPath}`)
      totalBytes += pin.bytes
      assert.ok(totalBytes <= MAX_TREE_BYTES, `${relativeRoot} exceeds the cumulative byte bound`)
      result.push({ path: itemPath, kind: 'file', mode: stat.mode, bytes: pin.bytes, sha256: pin.sha256 })
    }
  }
  visit(rootPath, relativeRoot)
  return result
}

function nodePin() {
  const pin = stableFile(NODE, 'staged Node runtime', 256 * 1024 * 1024)
  const stat = fs.lstatSync(NODE)
  assert.equal(stat.mode & 0o777, 0o755)
  return { path: '.stage/node-runtime/bin/node', mode: stat.mode, ...pin }
}

function verifyBuildOutputs(initial, after) {
  assert.deepEqual(snapshotTree('dist'), after.dist, 'dist changed from the completed full build')
  assert.deepEqual(snapshotTree('.stage'), after.stage, 'Full stage changed from the completed full build')
  assert.deepEqual(nodePin(), after.node, 'Staged Node changed from the completed full build')
  assert.equal(git('rev-parse', 'HEAD'), initial.owner.head)
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository source changed during package preparation')
}

function assertStable(initial, inputPin, buildPin) {
  const current = readOwnerAndPlan()
  assert.equal(current.ownerSha256, initial.ownerSha256, 'Package owner changed during packaging')
  assert.equal(current.planSha256, initial.planSha256, 'Package launch plan changed during packaging')
  const currentInput = verifyManifest(current)
  assert.ok(currentInput.manifest.entries.some(entry => entry.path === PACKAGE_SCRIPT && entry.kind === 'file'), 'Package input manifest must pin the first-party package script')
  if (inputPin) assert.equal(currentInput.sha256, inputPin.sha256, 'Package input pins changed during packaging')
  const buildInputs = readBuildInputs(current)
  if (buildPin) assert.equal(buildInputs.sha256, buildPin.inputsSha256)
  const after = readBuildAfter(current)
  if (buildPin) assert.equal(after.sha256, buildPin.afterSha256)
  verifyBuildOutputs(current, after.after)
  return {
    inputPin: { sha256: currentInput.sha256, entryCount: currentInput.entryCount },
    buildPin: { inputsSha256: buildInputs.sha256, inputsBytes: buildInputs.bytes, afterSha256: after.sha256, afterBytes: after.bytes },
  }
}

function savePrivate(name, value, identity) {
  assert.match(name, /^[a-z0-9][a-z0-9.-]*\.json$/u)
  assertWork(identity)
  const path = join(WORK, name)
  assert.equal(dirname(path), WORK)
  const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
  const fd = fs.openSync(path, 'wx', 0o600)
  try {
    assertWork(identity)
    fs.writeFileSync(fd, bytes)
    fs.fsyncSync(fd)
    assert.equal(fs.fstatSync(fd).mode & 0o777, 0o600)
    assert.equal(fs.fstatSync(fd).size, bytes.length)
  } finally {
    fs.closeSync(fd)
  }
  assertWork(identity)
  assert.equal(sha(readRegular(path, name).bytes), sha(bytes))
  return { path, bytes: bytes.length, sha256: sha(bytes) }
}

function parsePackageReady(line) {
  if (Buffer.byteLength(line) > MAX_LOG_LINE) throw new Error('Package worker received an oversized output line')
  let row
  try { row = JSON.parse(line) } catch { return null }
  if (!row || row.phase !== 'package-ready') return null
  assert.equal(typeof row.work, 'string')
  assert.equal(typeof row.result, 'string')
  return row
}

async function runPackager() {
  const env = {
    ...process.env,
    HOME: '/Users/taowang',
    PATH: `${dirname(NODE)}:/usr/bin:/bin`,
    LANG: 'C',
    LC_ALL: 'C',
    PNPM_CONFIG_OFFLINE: 'false',
    PNPM_CONFIG_IGNORE_SCRIPTS: 'true',
    PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS: 'false',
    PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false',
    pnpm_config_verify_deps_before_run: 'false',
    PNPM_CONFIG_IGNORE_PNPMFILE: 'true',
    PNPM_CONFIG_UPDATE_NOTIFIER: 'false',
    DSH_DESKTOP_SIGN_IDENTITY: '-',
    CSC_IDENTITY_AUTO_DISCOVERY: 'false',
    COPYFILE_DISABLE: '1',
    NODE_DISABLE_COMPILE_CACHE: '1',
    GIT_OPTIONAL_LOCKS: '0',
    GIT_CONFIG_COUNT: '1',
    GIT_CONFIG_KEY_0: 'core.fsmonitor',
    GIT_CONFIG_VALUE_0: 'false',
  }
  delete env.DSH_SOURCE
  const child = spawn(NODE, [PACKAGE_SCRIPT], { cwd: ROOT, env, shell: false, detached: false, stdio: ['ignore', 'pipe', 'pipe'] })
  let stdoutLine = ''
  let ready = []
  let stdoutBytes = 0
  let stderrBytes = 0
  let overflow = false
  const onStdout = chunk => {
    stdoutBytes += chunk.length
    if (stdoutBytes > 8 * 1024 * 1024) overflow = true
    process.stdout.write(chunk)
    stdoutLine += chunk.toString('utf8')
    if (stdoutLine.length > MAX_LOG_LINE && !stdoutLine.includes('\n')) overflow = true
    const lines = stdoutLine.split('\n')
    stdoutLine = lines.pop() ?? ''
    for (const line of lines) {
      const row = parsePackageReady(line)
      if (row) ready.push(row)
    }
  }
  const onStderr = chunk => {
    stderrBytes += chunk.length
    if (stderrBytes > 1024 * 1024) overflow = true
    process.stderr.write(chunk)
  }
  child.stdout.on('data', onStdout)
  child.stderr.on('data', onStderr)
  const terminal = await new Promise((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  if (stdoutLine) {
    const row = parsePackageReady(stdoutLine)
    if (row) ready.push(row)
  }
  assert.equal(overflow, false, 'Packager output exceeded its bounded forwarding limit')
  assert.deepEqual(terminal, { code: 0, signal: null }, 'Private package script did not exit normally')
  assert.equal(ready.length, 1, 'Expected exactly one package-ready result')
  const resultPath = ready[0].result
  assert.match(resultPath, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-private-mac-package\.noindex-[A-Za-z0-9]+\/result\.json$/u)
  const work = dirname(resultPath)
  assert.equal(ready[0].work, work)
  const workStat = fs.lstatSync(work)
  assert.ok(workStat.isDirectory() && !workStat.isSymbolicLink())
  assert.equal(fs.realpathSync(work), work)
  assert.equal(workStat.uid, process.getuid())
  assert.equal(workStat.mode & 0o777, 0o700)
  const resultFile = readRegular(resultPath, 'private package result')
  assert.equal(resultFile.stat.mode & 0o777, 0o600)
  const result = JSON.parse(resultFile.bytes.toString('utf8'))
  assert.equal(result.built, true)
  assert.equal(result.launched, false)
  assert.equal(result.installed, false)
  assert.equal(result.homePreserved, true)
  assert.equal(result.adHoc, true)
  assert.equal(result.notarized, false)
  assert.equal(result.work, work)
  assert.ok(typeof result.privateApp === 'string' && inside(work, result.privateApp))
  assert.ok(typeof result.executable === 'string' && inside(work, result.executable))
  assert.ok(result.bundle && typeof result.bundle === 'object')
  return {
    ready: ready[0], result: { path: resultPath, bytes: resultFile.bytes.length, sha256: sha(resultFile.bytes) },
    packageWork: work, executable: result.executable, privateApp: result.privateApp,
    bundle: result.bundle, inspection: result.inspection, stdoutBytes, stderrBytes,
    launched: false, installed: false,
  }
}

async function main() {
  const phase = process.argv[2]
  assert.deepEqual(process.argv.slice(2), ['package'], 'Usage: package-worker.mjs package')
  const initial = readOwnerAndPlan()
  admittedWorkIdentity = initial.identity
  assert.equal(initial.plan.phase, 'package')
  assert.equal(initial.plan.sourceGateProof.path, '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/current-root-prefs-integrated.noindex-kicNJN/root-terminal-acceptance.json')
  assert.equal(fs.realpathSync(PACKAGE_SCRIPT), PACKAGE_SCRIPT)
  const packagerPin = stableFile(PACKAGE_SCRIPT, 'first-party package script')
  const before = assertStable(initial)

  const startedAt = new Date().toISOString()
  const packaged = await runPackager()
  const after = assertStable(initial, before.inputPin, before.buildPin)
  assert.deepEqual(stableFile(PACKAGE_SCRIPT, 'first-party package script'), packagerPin, 'Package script changed during its run')
  const receipt = {
    schema: 'owned-current-mac-package-worker-terminal/v1',
    phase,
    head: initial.owner.head,
    startedAt,
    endedAt: new Date().toISOString(),
    ownerSha256: initial.ownerSha256,
    planSha256: initial.planSha256,
    packageInputs: { path: INPUTS, sha256: after.inputPin.sha256, entries: after.inputPin.entryCount },
    buildInputs: { path: BUILD_INPUTS, sha256: after.buildPin.inputsSha256, bytes: after.buildPin.inputsBytes },
    buildAfter: { path: BUILD_AFTER, sha256: after.buildPin.afterSha256, bytes: after.buildPin.afterBytes },
    protectedOutputs: { distMatchesBuildAfter: true, fullStageMatchesBuildAfter: true, stagedNodeMatchesBuildAfter: true },
    packager: { path: PACKAGE_SCRIPT, bytes: packagerPin.bytes, sha256: packagerPin.sha256 },
    environment: { homePreserved: true, registryMetadataNetworkAllowed: true, offline: false, installHooksDisabled: true, adHocSigning: true },
    package: packaged,
  }
  const saved = savePrivate('package-terminal.json', receipt, initial.identity)
  process.stdout.write(`${JSON.stringify({ schema: receipt.schema, phase, result: saved.path, packageResult: packaged.result.path })}\n`)
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    const message = (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 4096)
    try {
      if (admittedWorkIdentity) savePrivate('worker-failure-package.json', {
        schema: 'owned-current-mac-package-worker-failure/v1', phase: 'package', message, at: new Date().toISOString(),
      }, admittedWorkIdentity)
    } catch { /* Preserve existing evidence; never replace a private artifact. */ }
    process.stderr.write(`${JSON.stringify({ schema: 'owned-current-mac-package-worker-failure/v1', phase: 'package', message })}\n`)
    process.exitCode = 1
  })
}
