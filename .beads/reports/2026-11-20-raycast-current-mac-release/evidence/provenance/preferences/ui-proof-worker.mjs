import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fingerprintMacBundle } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'

const ROOT = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const NODE = join(ROOT, '.stage/node-runtime/bin/node')
const PROOF = join(ROOT, 'scripts/raycast-packaged-desktop-proof.mjs')
const BUILD_WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/current-release-build-corrected.noindex-8G5a8P'
const BUILD_INPUTS = join(BUILD_WORK, 'input-manifest.json')
const BUILD_OWNER = join(BUILD_WORK, 'owner.json')
const BUILD_AFTER = join(BUILD_WORK, 'after.json')
const ACCEPTED_HEAD = '6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5'
const BUILD_INPUTS_SHA256 = '5c881881aadf6709bfe8d3ef3b8bccd6cfe1a6ceca0cabd7e07eb6f6f32cb258'
const BUILD_AFTER_SHA256 = 'f0db62471a619cb48684c814dc635ae4f42e09549a3a8eef748e4a238b5a984f'
const PACKAGE_WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/current-package-preparation.noindex-cgWWyB'
const PACKAGE_INPUTS = join(PACKAGE_WORK, 'package-input-manifest.json')
const PACKAGE_INPUTS_SHA256 = '05042b2284b6a89deb47d3e4c73e4da56906a03aa3cff78fde375cf22a71557e'
const PACKAGE_RESULT = "/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-JC4oM4/result.json"
const PACKAGE_RESULT_SHA256 = '3795aacfdec9f1fe79c769d2a9371232e354e4217201729a758fe57e079949dc'
const PACKAGE_APP = "/Users/taowang/projects/tockteam/.cache/raycast-private-mac-package.noindex-JC4oM4/TockTeam Desktop.app"
const PACKAGE_BUNDLE = { schemaVersion: 1, sha256: '23d99ac98073e9792e2a37fdc94624bc33c63ca190787c8fd6b4c6d2a7a0af96', files: 233158, directories: 41012, symlinks: 18845, bytes: 3102447300 }
const PLAYWRIGHT = '/Users/taowang/Library/pnpm/store/v11/links/@/playwright/1.65.0-alpha-2026-10-30/d72ee6213a63470f46c4b5cf1e0abb5d4273cb09518e01a1947899b872644db3/node_modules/playwright/package.json'
const PLAYWRIGHT_CORE = '/Users/taowang/Library/pnpm/store/v11/links/@/playwright-core/1.65.0-alpha-2026-10-30/b247dbe3d0ec2f7b8bca774ffbbf3ebe0d504be8e4f4bd9639d3fc51c3b24263/node_modules/playwright-core/package.json'
const NODE_BYTES = 121911744
const NODE_SHA256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const MAX_RECEIPT = 128 * 1024 * 1024
const MAX_FILE = 4 * 1024 * 1024 * 1024
const MAX_ENTRIES = 500_000
const MAX_TREE_BYTES = 16 * 1024 * 1024 * 1024
const MAX_OUTPUT = 8 * 1024 * 1024
const identityKeys = ['dev', 'ino', 'uid', 'gid', 'mode']
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const inside = (root, path) => path === root || path.startsWith(`${root}${sep}`)
const workIdentity = stat => ({ dev: stat.dev, ino: stat.ino, uid: stat.uid, gid: stat.gid, mode: stat.mode })
const phaseNames = new Set(['command-preferences', 'common-default'])

function exactKeys(value, keys, label) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object`)
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), `${label} has an unexpected shape`)
}
function readRegular(path, label, { maximum = MAX_RECEIPT, mode, owned = false } = {}) {
  assert.ok(isAbsolute(path) && resolve(path) === path, `${label} path must be canonical and absolute`)
  const before = fs.lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1, `${label} must be a single-link regular file`)
  assert.equal(fs.realpathSync(path), path, `${label} path was redirected`)
  if (owned) assert.equal(before.uid, process.getuid(), `${label} owner changed`)
  if (mode !== undefined) assert.equal(before.mode & 0o7777, mode, `${label} mode changed`)
  assert.ok(before.size >= 0 && before.size <= maximum, `${label} exceeds its byte bound`)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    const same = stat => assert.deepEqual([stat.dev, stat.ino, stat.uid, stat.gid, stat.mode, stat.size, stat.nlink],
      [before.dev, before.ino, before.uid, before.gid, before.mode, before.size, before.nlink], `${label} changed while reading`)
    same(fs.fstatSync(fd))
    const bytes = Buffer.alloc(before.size)
    let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0, `${label} shrank during read`)
      offset += count
    }
    assert.equal(fs.readSync(fd, Buffer.alloc(1), 0, 1, offset), 0, `${label} grew during read`)
    same(fs.fstatSync(fd)); same(fs.lstatSync(path))
    assert.equal(fs.realpathSync(path), path, `${label} path changed while reading`)
    return { bytes, stat: before }
  } finally { fs.closeSync(fd) }
}
function stableFile(path, label, maximum = MAX_FILE) {
  const before = fs.lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink(), `${label} must be regular`)
  assert.equal(fs.realpathSync(path), path, `${label} must be canonical`)
  assert.ok(before.size >= 0 && before.size <= maximum, `${label} exceeds its byte bound`)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    const same = stat => assert.deepEqual([stat.dev, stat.ino, stat.uid, stat.gid, stat.mode, stat.size, stat.nlink],
      [before.dev, before.ino, before.uid, before.gid, before.mode, before.size, before.nlink], `${label} changed while hashing`)
    same(fs.fstatSync(fd))
    const hash = createHash('sha256'), buffer = Buffer.alloc(Math.max(1, Math.min(1024 * 1024, before.size)))
    let offset = 0
    while (offset < before.size) {
      const count = fs.readSync(fd, buffer, 0, Math.min(buffer.length, before.size - offset), offset)
      assert.ok(count > 0, `${label} shrank while hashing`)
      hash.update(buffer.subarray(0, count)); offset += count
    }
    assert.equal(fs.readSync(fd, buffer, 0, 1, offset), 0, `${label} grew while hashing`)
    same(fs.fstatSync(fd)); same(fs.lstatSync(path))
    return { bytes: before.size, sha256: hash.digest('hex') }
  } finally { fs.closeSync(fd) }
}
function git(...args) {
  return execFileSync('/usr/bin/git', ['--no-optional-locks', '-c', 'core.fsmonitor=false', '-C', ROOT, ...args], {
    encoding: 'utf8', timeout: 10000, maxBuffer: 2 * 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0' },
  }).trimEnd()
}
function assertWork(identity) {
  const stat = fs.lstatSync(WORK)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Private work directory changed type')
  assert.equal(fs.realpathSync(WORK), WORK)
  assert.deepEqual(workIdentity(stat), workIdentity(identity), 'Private work directory identity changed')
  assert.equal(stat.mode & 0o777, 0o700, 'Private work directory mode changed')
}
function savePrivate(name, value, identity) {
  assert.match(name, /^[a-z][a-z0-9-]*\.json$/u)
  assertWork(identity)
  const path = join(WORK, name), bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
  assert.equal(dirname(path), WORK)
  const fd = fs.openSync(path, 'wx', 0o600)
  try {
    assertWork(identity); fs.writeFileSync(fd, bytes); fs.fsyncSync(fd)
    assert.equal(fs.fstatSync(fd).size, bytes.length)
    assert.equal(fs.fstatSync(fd).mode & 0o777, 0o600)
  } finally { fs.closeSync(fd) }
  assertWork(identity)
  return { path, bytes: bytes.length, sha256: sha(bytes) }
}
function snapshotTree(relativeRoot) {
  const rootPath = resolve(ROOT, relativeRoot)
  assert.equal(fs.realpathSync(rootPath), rootPath)
  const result = []; let totalBytes = 0
  const visit = (path, relPath) => {
    assert.ok(result.length < MAX_ENTRIES, `${relativeRoot} exceeds its entry bound`)
    const stat = fs.lstatSync(path), pathText = relPath.split(sep).join('/')
    if (stat.isSymbolicLink()) result.push({ path: pathText, kind: 'symlink', mode: stat.mode, target: fs.readlinkSync(path) })
    else if (stat.isDirectory()) {
      const children = fs.readdirSync(path).sort()
      result.push({ path: pathText, kind: 'directory', mode: stat.mode, children })
      for (const name of children) visit(join(path, name), join(relPath, name))
    } else {
      assert.ok(stat.isFile(), `Unsupported protected ${relativeRoot} entry: ${pathText}`)
      const pin = stableFile(path, `${relativeRoot}/${pathText}`)
      totalBytes += pin.bytes
      assert.ok(totalBytes <= MAX_TREE_BYTES, `${relativeRoot} exceeds its cumulative byte bound`)
      result.push({ path: pathText, kind: 'file', mode: stat.mode, ...pin })
    }
  }
  visit(rootPath, relativeRoot)
  return result
}
function readBoundedJson(path, label, hash, maximum = MAX_RECEIPT) {
  const file = readRegular(path, label, { maximum })
  if (hash) assert.equal(sha(file.bytes), hash, `${label} SHA-256 changed`)
  return { ...file, value: JSON.parse(file.bytes.toString('utf8')) }
}
function readOwnerAndPlan(phase, workStat) {
  assertWork(workStat)
  const ownerFile = readBoundedJson(join(WORK, 'owner.json'), 'UI proof owner', undefined, 1024 * 1024)
  const owner = ownerFile.value
  exactKeys(owner, ['schema', 'ready', 'root', 'head', 'workIdentity', 'workerSha256', 'supervisorSha256', 'packageInputs', 'buildInputs', 'buildAfter', 'packageProof', 'playwrightBindings', 'uiTools'], 'UI proof owner')
  assert.equal(owner.schema, 'owned-current-packaged-ui-owner/v1')
  assert.equal(owner.ready, true, 'UI proof owner is not ready')
  assert.equal(owner.root, ROOT); assert.equal(owner.head, ACCEPTED_HEAD)
  exactKeys(owner.workIdentity, identityKeys, 'UI proof work identity')
  assert.deepEqual(owner.workIdentity, workIdentity(workStat), 'UI proof owner names another private directory')
  for (const key of ['workerSha256', 'supervisorSha256']) assert.match(owner[key], /^[a-f0-9]{64}$/u)
  const planPath = join(WORK, `${phase}.plan.json`)
  const planFile = readBoundedJson(planPath, `${phase} plan`, undefined, 1024 * 1024)
  const plan = planFile.value
  exactKeys(plan, ['schema', 'ready', 'root', 'head', 'workIdentity', 'phase', 'ownerSha256', 'workerSha256', 'supervisorSha256'], `${phase} plan`)
  assert.equal(plan.schema, 'owned-current-packaged-ui-plan/v1')
  assert.equal(plan.ready, true, `${phase} plan is not ready`)
  assert.equal(plan.root, ROOT); assert.equal(plan.head, owner.head); assert.equal(plan.phase, phase)
  assert.deepEqual(plan.workIdentity, owner.workIdentity)
  assert.equal(plan.ownerSha256, sha(ownerFile.bytes))
  assert.equal(plan.workerSha256, owner.workerSha256); assert.equal(plan.supervisorSha256, owner.supervisorSha256)
  const worker = readRegular(join(WORK, 'ui-proof-worker.mjs'), 'UI proof worker')
  const supervisor = readRegular(join(WORK, 'ui-proof-supervisor.mjs'), 'UI proof supervisor')
  assert.equal(sha(worker.bytes), owner.workerSha256, 'UI proof worker changed after sealing')
  assert.equal(sha(supervisor.bytes), owner.supervisorSha256, 'UI proof supervisor changed after sealing')
  return { owner, ownerSha256: sha(ownerFile.bytes), plan, planSha256: sha(planFile.bytes) }
}
function readReference(reference, label, fixedPath) {
  exactKeys(reference, ['path', 'sha256'], `${label} pin`)
  assert.equal(reference.path, fixedPath, `${label} path changed`)
  assert.match(reference.sha256, /^[a-f0-9]{64}$/u)
  return readBoundedJson(reference.path, label, reference.sha256)
}
function readBuildInputs(owner) {
  exactKeys(owner.buildInputs, ['path', 'sha256'], 'Full build inputs pin')
  assert.equal(owner.buildInputs.path, BUILD_INPUTS)
  assert.equal(owner.buildInputs.sha256, BUILD_INPUTS_SHA256)
  const file = readBoundedJson(owner.buildInputs.path, 'current full build inputs', owner.buildInputs.sha256, 128 * 1024 * 1024)
  assert.equal(file.stat.mode & 0o777, 0o600)
  assert.equal(file.value.schema, 'owned-current-release-build-inputs/v1')
  assert.equal(sha(file.bytes), BUILD_INPUTS_SHA256)
  assert.equal(file.value.head, owner.head)
  const buildOwnerFile = readBoundedJson(BUILD_OWNER, 'current full build owner', undefined, 1024 * 1024)
  assert.equal(buildOwnerFile.stat.mode & 0o777, 0o600)
  const buildOwner = buildOwnerFile.value
  assert.equal(buildOwner.schema, 'owned-current-release-build-owner/v1')
  assert.equal(buildOwner.ready, true); assert.equal(buildOwner.root, ROOT); assert.equal(buildOwner.head, owner.head)
  assert.equal(buildOwner.inputsFile, BUILD_INPUTS); assert.equal(buildOwner.inputsSha256, sha(file.bytes))
  assert.ok(Array.isArray(buildOwner.submodules))
  return { file, manifest: file.value, buildOwner, buildOwnerSha256: sha(buildOwnerFile.bytes) }
}
function verifyBuildAfter(owner, build) {
  assert.equal(owner.buildAfter.sha256, BUILD_AFTER_SHA256, 'Full build after receipt pin changed')
  const afterPin = readReference(owner.buildAfter, 'current full build after receipt', BUILD_AFTER)
  const after = afterPin.value
  assert.equal(after.schema, 'owned-current-release-build-phase/v1'); assert.equal(after.phase, 'after')
  assert.equal(after.head, owner.head); assert.equal(after.distMatchesBuild2, true); assert.equal(after.stageDiffAllowed, true)
  assert.equal(after.inputsFile, BUILD_INPUTS); assert.equal(after.inputsSha256, owner.buildInputs.sha256)
  assert.equal(after.ownerSha256, build.buildOwnerSha256)
  assert.ok(Array.isArray(after.dist) && Array.isArray(after.stage))
  assert.deepEqual(snapshotTree('dist'), after.dist, 'dist differs from the accepted full build')
  assert.deepEqual(snapshotTree('.stage'), after.stage, 'Full stage differs from the accepted full build')
  assert.deepEqual(stableFile(NODE, 'staged Node runtime', 256 * 1024 * 1024), { bytes: after.node.bytes, sha256: after.node.sha256 }, 'Staged Node differs from the accepted full build')
  assert.equal(fs.lstatSync(NODE).mode, after.node.mode, 'Staged Node mode differs from the accepted full build')
  assert.equal(after.node.path, '.stage/node-runtime/bin/node')
  return { after, sha256: sha(afterPin.bytes) }
}
function verifyPackageManifest(owner, build) {
  assert.equal(owner.packageInputs.path, PACKAGE_INPUTS)
  assert.equal(owner.packageInputs.sha256, PACKAGE_INPUTS_SHA256, 'Package input manifest pin changed')
  const file = readBoundedJson(owner.packageInputs.path, 'current package input manifest', owner.packageInputs.sha256, 256 * 1024 * 1024)
  assert.equal(file.stat.mode & 0o777, 0o600)
  const manifest = file.value
  assert.equal(manifest.schema, 'owned-current-mac-package-inputs/v1')
  assert.equal(manifest.head, owner.head)
  assert.ok(Array.isArray(manifest.entries) && manifest.entries.length === 147036, 'Unexpected sealed package input count')
  const paths = manifest.entries.map(row => row.path)
  assert.deepEqual(paths, [...new Set(paths)].sort(), 'Package input paths must be unique and sorted')
  const seen = new Set(paths), entryByPath = new Map(manifest.entries.map(row => [row.path, row]))
  for (const path of git('ls-files', '-z').split('\0').filter(Boolean)) assert.ok(seen.has(resolve(ROOT, path)), `Tracked input is missing: ${path}`)
  for (const entry of manifest.entries) {
    assert.ok(entry && isAbsolute(entry.path) && resolve(entry.path) === entry.path)
    const actual = fs.lstatSync(entry.path)
    assert.equal(actual.mode, entry.mode, `Protected mode changed: ${entry.path}`)
    if (entry.kind === 'file') {
      const pin = stableFile(entry.path, `Protected file ${entry.path}`)
      assert.equal(pin.bytes, entry.bytes, `Protected size changed: ${entry.path}`)
      assert.equal(pin.sha256, entry.sha256, `Protected content changed: ${entry.path}`)
    } else if (entry.kind === 'symlink') {
      assert.ok(actual.isSymbolicLink()); assert.equal(fs.readlinkSync(entry.path), entry.target)
      const target = fs.realpathSync(entry.path)
      assert.equal(resolve(target), target); assert.ok(seen.has(target), `Unpinned symlink target: ${entry.path}`)
    } else if (entry.kind === 'directory') {
      assert.ok(actual.isDirectory() && !actual.isSymbolicLink())
      assert.deepEqual(fs.readdirSync(entry.path).sort(), entry.children, `Protected directory children changed: ${entry.path}`)
    } else if (entry.kind === 'gitlink') {
      assert.ok(actual.isDirectory() && !actual.isSymbolicLink())
      assert.equal(git('-C', entry.path, 'rev-parse', 'HEAD'), entry.head)
      assert.equal(git('-C', entry.path, 'status', '--porcelain=v1', '--untracked-files=all'), '')
    } else assert.fail(`Unknown package input kind ${String(entry.kind)}`)
  }
  const pinnedBuildManifest = entryByPath.get(BUILD_INPUTS)
  assert.ok(pinnedBuildManifest, 'Package input manifest omitted the full build manifest')
  assert.equal(pinnedBuildManifest.kind, 'file'); assert.equal(pinnedBuildManifest.path, BUILD_INPUTS)
  assert.equal(pinnedBuildManifest.bytes, build.file.bytes.length); assert.equal(pinnedBuildManifest.sha256, owner.buildInputs.sha256)
  for (const entry of build.manifest.entries) {
    const path = resolve(ROOT, entry.path), expected = { ...entry, path }
    if (entry.kind === 'gitlink') {
      const module = build.buildOwner.submodules.find(row => resolve(ROOT, row.path) === path)
      assert.ok(module, `Build gitlink is unbound: ${path}`)
      expected.head = module.head
    }
    assert.deepEqual(entryByPath.get(path), expected, `Accepted full-build input was omitted or rebased: ${path}`)
  }
  return { manifest, sha256: sha(file.bytes), entries: manifest.entries.length }
}
function verifyUITools(owner) {
  const tools = readReference(owner.uiTools, 'UI tool inputs', join(WORK, 'ui-tools.json')).value
  assert.equal(tools.schema, 'owned-current-ui-tools/v1')
  assert.equal(tools.head, owner.head)
  assert.deepEqual(tools.roots, [dirname(PLAYWRIGHT), dirname(PLAYWRIGHT_CORE)])
  const alias = join(dirname(dirname(PLAYWRIGHT)), 'playwright-core')
  assert.equal(tools.coreAlias, alias)
  assert.ok(Array.isArray(tools.entries) && tools.entries.length > 0 && tools.entries.length < 10000)
  const paths = tools.entries.map(row => row.path)
  assert.deepEqual(paths, [...new Set(paths)].sort())
  const seen = new Set(paths)
  for (const entry of tools.entries) {
    assert.ok(entry.path === alias || tools.roots.some(root => inside(root, entry.path)), 'UI tool input escaped its exact package roots')
    const stat = fs.lstatSync(entry.path)
    assert.equal(stat.mode, entry.mode)
    if (entry.kind === 'file') assert.deepEqual(stableFile(entry.path, 'UI tool source'), { bytes: entry.bytes, sha256: entry.sha256 })
    else if (entry.kind === 'directory') {
      assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
      assert.deepEqual(fs.readdirSync(entry.path).sort(), entry.children)
    } else if (entry.kind === 'symlink') {
      assert.ok(stat.isSymbolicLink()); assert.equal(fs.readlinkSync(entry.path), entry.target)
      assert.ok(seen.has(fs.realpathSync(entry.path)), 'UI tool link target was not sealed')
    } else assert.fail('Unsupported UI tool input')
  }
  assert.equal(fs.realpathSync(alias), dirname(PLAYWRIGHT_CORE))
  return { sha256: owner.uiTools.sha256, entries: tools.entries.length }
}
function verifyPlaywright(owner) {
  assert.ok(Array.isArray(owner.playwrightBindings) && owner.playwrightBindings.length === 2)
  const expected = [
    { name: 'playwright', path: PLAYWRIGHT, version: '1.65.0-alpha-2026-10-30', sha256: 'fe3c6792e66cbf7277d6da6d744afe78db8cfa12138129b6eaa3a83cc1d2da37' },
    { name: 'playwright-core', path: PLAYWRIGHT_CORE, version: '1.65.0-alpha-2026-10-30', sha256: '29b0cb546167aafa439b2a62e4af8caad9f61fce428d34a43b144ce07d69070f' },
  ]
  assert.deepEqual(owner.playwrightBindings, expected, 'Installed Playwright binding differs from the reviewed package')
  for (const row of expected) {
    const file = readRegular(row.path, `${row.name} package manifest`, { maximum: 2 * 1024 * 1024 })
    assert.equal(sha(file.bytes), row.sha256)
    const manifest = JSON.parse(file.bytes.toString('utf8'))
    assert.equal(manifest.name, row.name); assert.equal(manifest.version, row.version)
  }
  return expected.map(row => ({ name: row.name, path: row.path, sha256: row.sha256 }))
}
function verifyPackageProof(owner) {
  exactKeys(owner.packageProof, ['path', 'sha256'], 'Package proof pin')
  assert.equal(owner.packageProof.path, PACKAGE_RESULT); assert.equal(owner.packageProof.sha256, PACKAGE_RESULT_SHA256)
  const file = readBoundedJson(owner.packageProof.path, 'sealed package result', owner.packageProof.sha256, 4 * 1024 * 1024)
  assert.equal(file.value.built, true); assert.equal(file.value.launched, false); assert.equal(file.value.installed, false)
  assert.equal(file.value.homePreserved, true); assert.equal(file.value.adHoc, true); assert.equal(file.value.notarized, false)
  assert.equal(file.value.signatureVerified, true); assert.equal(file.value.copyOnly, true)
  assert.equal(file.value.buildPerformed, false); assert.equal(file.value.newSigningPerformed, false); assert.equal(file.value.sourceUnchanged, true)
  assert.ok(isAbsolute(file.value.work) && resolve(file.value.work) === file.value.work)
  assert.equal(file.value.work, dirname(PACKAGE_RESULT)); assert.equal(file.value.privateApp, PACKAGE_APP)
  assert.ok(isAbsolute(file.value.privateApp) && inside(file.value.work, file.value.privateApp))
  assert.deepEqual(file.value.bundle, PACKAGE_BUNDLE, 'Package result bundle seal differs from the accepted package')
  assert.equal(fs.realpathSync(file.value.privateApp), file.value.privateApp)
  const stat = fs.lstatSync(file.value.privateApp)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.deepEqual(fingerprintMacBundle(file.value.privateApp), file.value.bundle, 'Original package no longer matches its producer seal')
  return { path: owner.packageProof.path, sha256: owner.packageProof.sha256, privateApp: file.value.privateApp, bundle: file.value.bundle }
}
function verifyProtected(owner) {
  assert.equal(git('rev-parse', 'HEAD'), owner.head, 'Source HEAD changed')
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Source tree is not clean')
  const build = readBuildInputs(owner)
  const after = verifyBuildAfter(owner, build)
  const inputs = verifyPackageManifest(owner, build)
  const uiTools = verifyUITools(owner)
  const playwright = verifyPlaywright(owner)
  const packageProof = verifyPackageProof(owner)
  assert.equal(fs.realpathSync(NODE), NODE)
  const nodeFile = stableFile(NODE, 'staged Node runtime', 256 * 1024 * 1024)
  assert.equal(nodeFile.bytes, NODE_BYTES); assert.equal(nodeFile.sha256, NODE_SHA256)
  return { buildInputsSha256: build.file && sha(build.file.bytes), buildAfterSha256: after.sha256, packageInputsSha256: inputs.sha256,
    packageInputCount: inputs.entries, packageProofSha256: packageProof.sha256, packageBundleSha256: packageProof.bundle.sha256,
    playwright, uiTools, protectedDistEntries: after.after.dist.length, protectedStageEntries: after.after.stage.length }
}
async function runProof(phase, owner) {
  const args = [
    '--main-display-authorized',
    `--package-proof=${owner.packageProof.path}`,
    `--package-proof-sha256=${owner.packageProof.sha256}`,
    `--playwright-module=${PLAYWRIGHT}`,
    '--disposable-installed',
  ]
  if (phase === 'command-preferences') args.push('--single-install', '--command-preferences-only')
  assert.equal(args.includes('--single-install'), phase === 'command-preferences')
  const child = spawn(NODE, [PROOF, ...args], { cwd: ROOT, env: process.env, detached: false, shell: false, stdio: ['ignore', 'pipe', 'pipe'] })
  let stdoutBytes = 0, stderrBytes = 0, carry = '', terminal, stdoutTail = '', stderrTail = '', streamFailure
  const recordTerminal = chunk => {
    carry += chunk.toString('utf8')
    if (carry.length > 256 * 1024 && !carry.includes('\n')) { carry = carry.slice(-64 * 1024); return }
    let index
    while ((index = carry.indexOf('\n')) >= 0) {
      const line = carry.slice(0, index); carry = carry.slice(index + 1)
      if (line.length > 256 * 1024 || !line.startsWith('{')) continue
      try { const value = JSON.parse(line); if (value.phase === 'terminal') terminal = value } catch {}
    }
  }
  child.stdout.on('data', chunk => { stdoutBytes += chunk.length; stdoutTail = (stdoutTail + chunk.toString('utf8')).slice(-16 * 1024); if (stdoutBytes > MAX_OUTPUT) { streamFailure ??= Error('Packaged proof stdout exceeded its bound'); child.kill('SIGTERM'); return } recordTerminal(chunk); process.stdout.write(chunk) })
  child.stderr.on('data', chunk => { stderrBytes += chunk.length; stderrTail = (stderrTail + chunk.toString('utf8')).slice(-16 * 1024); if (stderrBytes > MAX_OUTPUT) { streamFailure ??= Error('Packaged proof stderr exceeded its bound'); child.kill('SIGTERM'); return } process.stderr.write(chunk) })
  const result = await new Promise((resolveClose, rejectClose) => {
    child.once('error', rejectClose)
    child.once('close', (code, signal) => resolveClose({ code, signal }))
  })
  if (streamFailure) throw streamFailure
  assert.deepEqual(result, { code: 0, signal: null }, 'Packaged UI proof did not complete successfully')
  assert.ok(terminal && terminal.checksPassed === true && terminal.cleanupPassed === true, 'Packaged proof terminal receipt did not pass')
  assert.ok(isAbsolute(terminal.result) && resolve(terminal.result) === terminal.result)
  const resultDir = dirname(terminal.result), transition = dirname(resultDir)
  assert.equal(resultDir, join(transition, 'transition.noindex'))
  assert.match(transition, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(terminal.result, join(resultDir, 'result.json'))
  const reportFile = readBoundedJson(terminal.result, 'packaged UI proof result', undefined, 128 * 1024 * 1024)
  const report = reportFile.value
  assert.equal(report.checksPassed, true); assert.equal(report.cleanupPassed, true)
  assert.equal(report.sourceAsarUnchanged, true); assert.equal(report.sourceNativeUnchanged, true); assert.equal(report.sourceBundleMatches, true)
  assert.deepEqual(report.changedProtectedFiles, [])
  assert.ok(Array.isArray(report.sessions))
  if (phase === 'common-default') {
    assert.equal(report.sessions.length, 2, 'Common default flow must include the reopen session')
    const transactions = report.privateInstallation?.transactions ?? []
    assert.ok(transactions.some(row => row.phase === 'reinstall'), 'Common flow omitted its reinstall transaction')
    assert.ok(transactions.some(row => row.phase === 'forced-final-validation-rollback'), 'Common flow omitted its rollback transaction')
  }
  return { phase, args, close: result, terminal, report: { path: terminal.result, bytes: reportFile.bytes.length, sha256: sha(reportFile.bytes), checksPassed: report.checksPassed, cleanupPassed: report.cleanupPassed },
    output: { stdoutBytes, stderrBytes, stdoutTail, stderrTail } }
}
async function main() {
  const phase = process.argv[2]
  assert.deepEqual(process.argv.slice(2), [phase], 'Worker accepts exactly one phase argument')
  assert.ok(phaseNames.has(phase), 'Usage: ui-proof-worker.mjs command-preferences|common-default')
  assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64'); assert.equal(process.version, 'v24.20.0')
  assert.equal(fs.realpathSync(process.execPath), fs.realpathSync(NODE))
  assert.equal(process.env.HOME, '/Users/taowang', 'Preserve the existing HOME')
  assert.equal(process.env.DSH_SOURCE, undefined)
  const workStat = fs.lstatSync(WORK), identity = workIdentity(workStat)
  assertWork(identity)
  const startedAt = new Date().toISOString()
  let initial, before, proof, after, failure
  try {
    initial = readOwnerAndPlan(phase, workStat)
    before = verifyProtected(initial.owner)
    proof = await runProof(phase, initial.owner)
  } catch (error) { failure = { name: error?.name ?? 'Error', message: String(error?.message ?? error).slice(0, 3000) } }
  try {
    if (initial) after = verifyProtected(initial.owner)
  } catch (error) { failure ??= { name: error?.name ?? 'Error', message: `Postflight: ${String(error?.message ?? error).slice(0, 2500)}` } }
  assertWork(identity)
  const terminal = {
    schema: 'owned-current-packaged-ui-worker-result/v1', phase, startedAt, endedAt: new Date().toISOString(),
    ownerSha256: initial?.ownerSha256 ?? null, planSha256: initial?.planSha256 ?? null,
    before, proof: proof && { ...proof, output: { stdoutBytes: proof.output.stdoutBytes, stderrBytes: proof.output.stderrBytes } }, after,
    checksPassed: !failure && Boolean(proof), failure,
  }
  terminal.receipt = savePrivate(`${phase}-worker.json`, terminal, identity)
  console.log(JSON.stringify({ phase: `${phase}-worker-terminal`, receipt: terminal.receipt, checksPassed: terminal.checksPassed, failure }))
  if (failure || !proof) throw Error(`Packaged ${phase} proof failed; immutable worker receipt retained`)
}
main().catch(error => { console.error(error); process.exitCode = 1 })
