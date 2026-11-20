import assert from 'node:assert/strict'
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { registerHooks } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const NODE = join(ROOT, '.stage/node-runtime/bin/node')
const NODE_SHA256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const OLD_STAGE_SHA256 = '968b4b62cf882a2f4dea6a2e5ab61a00467caa19a0eec6505b82831dfe1b4ab5'
const OLD_STAGE_RECEIPT = join(ROOT, '.cache/raycast-build-refresh-20261029.noindex/after.json')
const CURRENT_DIST_RECEIPT = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-root-repair.noindex-5Mb3zq/corrected-root.root-integrity-before.json'
const STAGE_REFRESH_RECEIPT = join(ROOT, '.beads/reports/2026-11-02-raycast-four-file-stage-refresh/actual/outputs.json')
const STAGE_REFRESH_SHA256 = 'e85caa1ad24d9e6c10a077992643366eb917e32bf3d6d8a00c3a2617d47d9060'
const STAGE_REFRESH_HEAD = 'a3a61ef0af86e85041bf33523da1bb3a87633c65'
const STAGE_REFRESH_TARGETS = [
  ['dist/client.js', '.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js'],
  ['dist/client.js.map', '.stage/dsh-runtime/node_modules/@tockteam/desktop/dist/client.js.map'],
  ['dist/plugins/skins/client.js', '.stage/dsh-runtime/node_modules/@tockteam/skins/dist/client.js'],
  ['dist/plugins/trusted-raycast/runtime.js', '.stage/dsh-runtime/node_modules/@tockteam/trusted-raycast/dist/runtime.js'],
]
const OLD_STAGE_ENTRIES = 292383
const OLD_DIST_ENTRIES = 223
const CURRENT_DIST_FILES = 207
const ALLOWED_DESKTOP_PACKAGES = [
  'tockbot-note-vault',
  'tockbot-note-runtime',
  '@tockteam/note-vault-tools',
  '@tockteam/tocktutor-workbench',
  'tockbot-note-desktop',
  '@tockteam/tocktutor-assistant',
  '@tockteam/tocktutor-import-export',
  'tockbot-web-clip',
  '@tockteam/tocktutor',
  '@tockteam/desktop',
  '@tockteam/trusted-raycast',
  '@tockteam/better-sidebar-runtime',
  '@tockteam/skins',
  '@tockteam/sidebar',
  '@tockteam/panel-controls',
  '@tockteam/pinned-summary',
  '@tockteam/save-as-image',
  '@tockteam/plugin-marketplace',
]
const TRANSFORM_TARGETS = [
  'dsh-client-ui-agent-preset',
  'dsh-client-ui-settings-plugins',
  'dsh-client-ui-settings-plugin-inventory',
  'dsh-client-ui-theme',
  'dsh-client-ui-chat',
  'dsh-client-ui-settings-models',
  'dsh-client-ui-model-selection',
  'dsh-api-remotes',
]
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = value => JSON.stringify(value)
const normalizedPath = path => path.split(sep).join('/')
const workPath = name => {
  assert.match(name, /^[a-z0-9-]+\.json$/u)
  const path = join(WORK, name)
  assert.equal(dirname(path), WORK)
  return path
}
function assertWorkCurrent() {
  assert.equal(fs.realpathSync(WORK), WORK, 'Private work directory was redirected')
  const current = fs.lstatSync(WORK)
  assert.ok(current.isDirectory() && !current.isSymbolicLink())
  for (const key of ['dev', 'ino', 'uid', 'gid', 'mode']) {
    assert.equal(current[key], initial.workStat[key], `Private work directory ${key} changed`)
  }
}
const save = (name, value) => {
  assertWorkCurrent()
  const path = workPath(name)
  const fd = fs.openSync(path, 'wx', 0o600)
  try {
    assertWorkCurrent()
    fs.writeFileSync(fd, `${JSON.stringify(value, null, 2)}\n`)
    fs.fsyncSync(fd)
    assertWorkCurrent()
    assert.equal(fs.fstatSync(fd).mode & 0o777, 0o600)
  } finally {
    fs.closeSync(fd)
  }
}
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', timeout: 10000, maxBuffer: 32 * 1024 * 1024 }).trim()
const inside = (root, path) => path === root || path.startsWith(`${root}${sep}`)

function readRegular(path, label) {
  const stat = fs.lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `${label} must be a regular nonlinked file`)
  return { stat, bytes: fs.readFileSync(path) }
}

function readOwner() {
  const workStat = fs.lstatSync(WORK)
  assert.ok(workStat.isDirectory() && !workStat.isSymbolicLink())
  assert.equal(workStat.uid, process.getuid())
  const { stat, bytes } = readRegular(join(WORK, 'owner.json'), 'owner.json')
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o600)
  const owner = JSON.parse(bytes.toString('utf8'))
  assert.equal(owner.schema, 'owned-current-release-build-owner/v1')
  assert.equal(owner.ready, true, 'Owner must affirm that source/test gates are ready')
  assert.equal(owner.root, ROOT)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(workStat[key], owner[key], `work ${key} ownership changed`)
  assert.equal(workStat.mode & 0o777, 0o700, 'private work directory mode changed')
  assert.equal(owner.head, git('rev-parse', 'HEAD'))
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=all', '--ignore-submodules=none'), '', 'Repository is not clean')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.version, 'v24.20.0')
  assert.equal(fs.realpathSync(process.execPath), fs.realpathSync(NODE), 'Worker must run under the pinned staged Node')
  assert.equal(process.env.HOME, '/Users/taowang', 'HOME must remain the user HOME')
  assert.equal(process.env.DSH_SOURCE, undefined)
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
  assert.ok(owner.inputsFile && isAbsolute(owner.inputsFile))
  assert.match(owner.inputsSha256, /^[a-f0-9]{64}$/u)
  assert.match(owner.workerSha256, /^[a-f0-9]{64}$/u)
  assert.equal(owner.workerSha256, sha(fs.readFileSync(fileURLToPath(import.meta.url))), 'Worker source differs from reviewed owner pin')
  assert.ok(owner.externalReceipts && owner.externalReceipts.oldStage && owner.externalReceipts.currentDist)
  assert.equal(owner.externalReceipts.oldStage.path, OLD_STAGE_RECEIPT)
  assert.equal(owner.externalReceipts.oldStage.sha256, OLD_STAGE_SHA256)
  assert.equal(owner.externalReceipts.currentDist.path, CURRENT_DIST_RECEIPT)
  assert.equal(owner.externalReceipts.stageRefresh?.path, STAGE_REFRESH_RECEIPT)
  assert.equal(owner.externalReceipts.stageRefresh.sha256, STAGE_REFRESH_SHA256)
  assert.ok(Array.isArray(owner.submodules))
  const expectedPrefixes = ALLOWED_DESKTOP_PACKAGES
    .map(name => normalizedPath(join('.stage', 'dsh-runtime', 'node_modules', ...name.split('/'))))
    .sort()
  assert.deepEqual(owner.stageAllowedPrefixes, expectedPrefixes, 'Stage package-prefix allowlist must equal the reviewed first-party desktop roots')
  assert.ok(Array.isArray(owner.stageAllowedPaths) && owner.stageAllowedPaths.length > 0, 'Exact stage output allowlist is required')
  assert.deepEqual(owner.stageAllowedPaths, [...new Set(owner.stageAllowedPaths)].sort(), 'Exact stage paths must be unique and sorted')
  assert.ok(owner.stageAllowedPaths.includes('.stage/dsh-runtime/package.json'))
  for (const path of owner.stageAllowedPaths) assert.ok(isAllowedTransformPath(path), `Unexpected exact stage path: ${path}`)
  const expectedTransforms = new Set(TRANSFORM_TARGETS)
  for (const target of expectedTransforms) {
    assert.ok(owner.stageAllowedPaths.some(path => path.includes(`/@deepseek-ai/${target}/lib/`)), `Missing exact transform target: ${target}`)
  }
  return { owner, ownerSha256: sha(bytes), workStat }
}

function isAllowedTransformPath(path) {
  if (path === '.stage/dsh-runtime/package.json') return true
  if (!path.startsWith('.stage/dsh-runtime/node_modules/')) return false
  const relativePath = path.slice('.stage/dsh-runtime/node_modules/'.length)
  const modulePath = relativePath.replace(/^\.pnpm\/[^/]+\/node_modules\//u, '')
  const match = modulePath.match(/^@deepseek-ai\/(dsh-client-ui-[a-z-]+|dsh-api-remotes)\/lib\/(client|index)\.js$/u)
  if (!match) return false
  const [, packageName, basename] = match
  if (packageName === 'dsh-api-remotes') return basename === 'index' && path.endsWith('/lib/index.js')
  return basename === 'client' && TRANSFORM_TARGETS.includes(packageName)
}

function resolveInputPath(path) {
  assert.equal(typeof path, 'string')
  assert.ok(path.length > 0)
  if (isAbsolute(path)) {
    assert.equal(resolve(path), path, `Input path is not canonical: ${path}`)
    return path
  }
  assert.equal(normalizedPath(path), path, `Input path must use canonical separators: ${path}`)
  const absolute = resolve(ROOT, path)
  assert.ok(inside(ROOT, absolute), `Repository input escaped root: ${path}`)
  return absolute
}

function verifySubmodules(owner, entries) {
  const gitlinks = entries.filter(entry => entry.kind === 'gitlink').map(entry => entry.path).sort()
  const submodules = owner.submodules.map(item => item.path).sort()
  assert.deepEqual(gitlinks, submodules, 'Manifest gitlinks and owner submodule identities differ')
  const indexed = execFileSync('git', ['ls-files', '--stage', '-z'], { cwd: ROOT, encoding: 'utf8', timeout: 10000, maxBuffer: 32 * 1024 * 1024 })
    .split('\0').filter(Boolean).flatMap(record => {
      const [metadata, path] = record.split('\t')
      if (!path) return []
      const [mode, object] = metadata.split(' ')
      return mode === '160000' ? [{ path, object }] : []
    }).sort((left, right) => left.path.localeCompare(right.path))
  assert.deepEqual(indexed, owner.submodules.map(item => ({ path: item.path, object: item.gitlink })).sort((left, right) => left.path.localeCompare(right.path)),
    'Owner submodule identities differ from the clean Git index')
  const seen = new Set()
  for (const module of owner.submodules) {
    assert.ok(module && typeof module.path === 'string' && typeof module.head === 'string')
    assert.equal(module.clean, true)
    assert.ok(!seen.has(module.path))
    seen.add(module.path)
    const path = resolveInputPath(module.path)
    const stat = fs.lstatSync(path)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `Submodule is not a directory: ${module.path}`)
    assert.equal(git('-C', path, 'rev-parse', 'HEAD'), module.head, `Submodule HEAD changed: ${module.path}`)
    assert.equal(module.head, module.gitlink, `Submodule checkout differs from gitlink: ${module.path}`)
    assert.equal(git('-C', path, 'status', '--porcelain=v1', '--untracked-files=all'), '', `Submodule is dirty: ${module.path}`)
  }
}

function verifyInputManifest(owner) {
  const { stat, bytes } = readRegular(owner.inputsFile, 'input manifest')
  assert.equal(stat.mode & 0o777, 0o600, 'Input manifest must be private')
  assert.equal(sha(bytes), owner.inputsSha256, 'Input manifest does not match the owner-bound SHA-256')
  const manifest = JSON.parse(bytes.toString('utf8'))
  assert.equal(manifest.schema, 'owned-current-release-build-inputs/v1')
  assert.equal(manifest.head, owner.head)
  assert.ok(Array.isArray(manifest.entries) && manifest.entries.length > 0)
  const paths = manifest.entries.map(entry => entry.path)
  assert.deepEqual(paths, [...new Set(paths)].sort(), 'Manifest paths must be unique and sorted')
  for (const entry of manifest.entries) {
    assert.ok(['file', 'symlink', 'directory', 'gitlink'].includes(entry.kind), `Unknown manifest entry kind: ${entry.kind}`)
    const path = resolveInputPath(entry.path)
    const actual = fs.lstatSync(path)
    assert.equal(actual.mode, entry.mode, `Input mode changed: ${entry.path}`)
    if (entry.kind === 'file') {
      assert.ok(actual.isFile() && !actual.isSymbolicLink(), `Expected regular input file: ${entry.path}`)
      const content = fs.readFileSync(path)
      assert.equal(content.length, entry.bytes, `Input byte count changed: ${entry.path}`)
      assert.equal(sha(content), entry.sha256, `Input SHA-256 changed: ${entry.path}`)
    } else if (entry.kind === 'symlink') {
      assert.ok(actual.isSymbolicLink(), `Expected symlink input: ${entry.path}`)
      assert.equal(fs.readlinkSync(path), entry.target, `Input symlink target changed: ${entry.path}`)
    } else if (entry.kind === 'directory') {
      assert.ok(actual.isDirectory() && !actual.isSymbolicLink(), `Expected input directory: ${entry.path}`)
      assert.ok(Array.isArray(entry.children))
      const children = fs.readdirSync(path).sort()
      assert.deepEqual(children, entry.children, `Input directory entries changed: ${entry.path}`)
      assert.deepEqual(entry.children, [...new Set(entry.children)].sort(), `Manifest children are not unique/sorted: ${entry.path}`)
    } else {
      assert.ok(actual.isDirectory() && !actual.isSymbolicLink(), `Expected gitlink directory: ${entry.path}`)
    }
  }
  const tracked = git('ls-files', '-z').split('\0').filter(Boolean).sort()
  const manifestPathSet = new Set(paths)
  for (const path of tracked) assert.ok(manifestPathSet.has(path), `Tracked repository input missing from manifest: ${path}`)
  for (const entry of manifest.entries) {
    if (entry.path === '.stage' || entry.path.startsWith('.stage/node-runtime/')) continue
    assert.ok(!entry.path.startsWith('.stage/'), `Mutable staged DSH output cannot be a protected input: ${entry.path}`)
  }
  assert.ok(manifest.entries.some(entry => resolveInputPath(entry.path) === NODE && entry.kind === 'file'), 'Pinned staged Node must be in the protected input manifest')
  verifySubmodules(owner, manifest.entries)
  return { manifest, sha256: sha(bytes), entryCount: manifest.entries.length }
}

function snapshotTree(relativeRoot) {
  const rootPath = resolve(ROOT, relativeRoot)
  const result = []
  const visit = (path, relativePath) => {
    const stat = fs.lstatSync(path)
    const itemPath = normalizedPath(relativePath)
    if (stat.isSymbolicLink()) {
      result.push({ path: itemPath, kind: 'symlink', mode: stat.mode, target: fs.readlinkSync(path) })
    } else if (stat.isDirectory()) {
      const children = fs.readdirSync(path).sort()
      result.push({ path: itemPath, kind: 'directory', mode: stat.mode, children })
      for (const name of children) visit(join(path, name), join(relativePath, name))
    } else {
      assert.ok(stat.isFile(), `Unsupported tree entry: ${itemPath}`)
      const bytes = fs.readFileSync(path)
      result.push({ path: itemPath, kind: 'file', mode: stat.mode, bytes: bytes.length, sha256: sha(bytes) })
    }
  }
  visit(rootPath, relativeRoot)
  return result
}

function normalizeLegacyTree(entries, refresh) {
  assert.ok(Array.isArray(entries))
  const result = entries.map(entry => {
    if (entry.directory === true) return { path: entry.path, kind: 'directory', mode: entry.mode }
    if (Object.hasOwn(entry, 'symlink')) return { path: entry.path, kind: 'symlink', mode: entry.mode, target: entry.symlink }
    assert.ok(Number.isInteger(entry.bytes) && /^[a-f0-9]{64}$/u.test(entry.sha256 ?? ''))
    return { path: entry.path, kind: 'file', mode: entry.mode, bytes: entry.bytes, sha256: entry.sha256 }
  }).sort((a, b) => a.path.localeCompare(b.path))
  if (refresh === undefined) return result
  assert.equal(refresh.schema, 'launcher-owned-stage-refresh-outputs/v1')
  assert.equal(refresh.head, STAGE_REFRESH_HEAD)
  for (const phase of [refresh.stageBefore, refresh.stageAfter]) {
    assert.equal(phase.entries, OLD_STAGE_ENTRIES)
    assert.equal(phase.postReadVerified, true)
  }
  assert.deepEqual(refresh.files.map(row => [row.source, row.target]), STAGE_REFRESH_TARGETS)
  const previous = new Map(result.map(row => [row.path, row]))
  const replacements = new Map()
  for (const row of refresh.files) {
    const original = previous.get(row.target), published = row.published
    assert.equal(original?.kind, 'file')
    assert.deepEqual([original.bytes, original.sha256, original.mode],
      [row.previous.bytes, row.previous.sha256, Number(row.previous.identity.mode)])
    assert.equal(original.mode, 0o100644)
    assert.equal(published.path, join(ROOT, row.target))
    assert.equal(Number(published.identity.mode), original.mode)
    assert.equal(Number(published.identity.uid), process.getuid())
    assert.ok(Number.isSafeInteger(published.bytes) && published.bytes > 0)
    assert.match(published.sha256, /^[a-f0-9]{64}$/u)
    assert.deepEqual([published.bytes, published.sha256], [row.temporary.bytes, row.temporary.sha256])
    replacements.set(row.target, { path: row.target, kind: 'file', mode: original.mode, bytes: published.bytes, sha256: published.sha256 })
  }
  return result.map(row => replacements.get(row.path) ?? row)
}

function compactTree(entries) {
  return entries.map(({ path, kind, mode, bytes, sha256, target }) => ({
    path, kind, mode,
    ...(bytes === undefined ? {} : { bytes }),
    ...(sha256 === undefined ? {} : { sha256 }),
    ...(target === undefined ? {} : { target }),
  })).sort((a, b) => a.path.localeCompare(b.path))
}

function readBoundReceipt(reference, label) {
  assert.ok(reference && isAbsolute(reference.path) && /^[a-f0-9]{64}$/u.test(reference.sha256))
  const { stat, bytes } = readRegular(reference.path, label)
  assert.ok(stat.size > 0)
  assert.equal(sha(bytes), reference.sha256, `${label} differs from its owner-bound digest`)
  return JSON.parse(bytes.toString('utf8'))
}

function loadBaselines(owner) {
  const oldStage = readBoundReceipt(owner.externalReceipts.oldStage, 'accepted old full-stage receipt')
  const currentDist = readBoundReceipt(owner.externalReceipts.currentDist, 'latest accepted dist inventory')
  const stageRefresh = readBoundReceipt(owner.externalReceipts.stageRefresh, 'accepted four-file stage refresh')
  assert.equal(owner.externalReceipts.oldStage.sha256, OLD_STAGE_SHA256)
  assert.equal(oldStage.head, 'c98ba9c991ae154f7ae9a2d6cd7e63b9fea4f097')
  assert.equal(oldStage.stage.length, OLD_STAGE_ENTRIES)
  assert.equal(oldStage.dist.length, OLD_DIST_ENTRIES)
  assert.deepEqual(Object.keys(currentDist).sort(), ['cacheNames', 'outputs', 'staged', 'tracked'])
  assert.equal(currentDist.outputs.length, CURRENT_DIST_FILES)
  const oldDirs = oldStage.dist.filter(entry => entry.directory === true)
  assert.equal(oldDirs.length, 18, 'Expected the accepted old 18-directory dist topology')
  return { oldStage, currentDist, oldDirs, acceptedStage: normalizeLegacyTree(oldStage.stage, stageRefresh) }
}

function assertInitialOutputs(dist, oldStage, currentDist) {
  const actual = compactTree(dist)
  const files = currentDist.outputs.map(entry => {
    assert.equal(entry.type, 'file')
    return { path: entry.path, kind: 'file', mode: entry.mode, sha256: entry.sha256 }
  })
  const directories = oldStage.dist.filter(entry => entry.directory === true)
    .map(entry => ({ path: entry.path, kind: 'directory', mode: entry.mode }))
  const expected = [...files, ...directories].sort((a, b) => a.path.localeCompare(b.path))
  assert.equal(files.length, CURRENT_DIST_FILES)
  assert.deepEqual(actual.map(({ path, kind, mode, sha256 }) => ({ path, kind, mode, ...(sha256 === undefined ? {} : { sha256 }) })), expected,
    'Current dist differs from the 207-file latest receipt plus the accepted 18-directory topology')
}

function nodePin() {
  const { stat, bytes } = readRegular(NODE, 'staged Node')
  const result = { path: normalizedPath(relative(ROOT, NODE)), mode: stat.mode, bytes: bytes.length, sha256: sha(bytes) }
  assert.equal(result.sha256, NODE_SHA256)
  return result
}

function requireReceipt(name, owner) {
  const value = JSON.parse(readRegular(workPath(name), name).bytes.toString('utf8'))
  assert.equal(value.schema, 'owned-current-release-build-phase/v1')
  assert.equal(value.phase, name.slice(0, -'.json'.length), 'Prior receipt belongs to a different phase')
  assert.equal(value.head, owner.head)
  assert.equal(value.inputsSha256, owner.inputsSha256)
  assert.equal(value.workerSha256, owner.workerSha256, 'Prior receipt belongs to a different worker')
  assert.equal(value.ownerSha256, initial.ownerSha256, 'Prior receipt belongs to a different owner')
  return value
}

function assertInputAndOwnerStable(initial) {
  const current = readOwner()
  assert.equal(current.ownerSha256, initial.ownerSha256, 'Owner receipt changed during phase')
  assert.equal(verifyInputManifest(current.owner).sha256, initial.owner.inputsSha256)
}

function exactBuildTree(name, owner) {
  const receipt = requireReceipt(name, owner)
  assert.ok(Array.isArray(receipt.dist))
  return receipt.dist
}

function requiredBuildOutputs(dist) {
  const byPath = new Map(dist.map(entry => [entry.path, entry]))
  for (const path of [
    'dist/user-raycast/applications-helper',
    'dist/user-raycast/menu-native.node',
    'dist/user-raycast/clipboard-native.node',
    'dist/user-raycast/file-dialog-native.node',
  ]) assert.equal(byPath.get(path)?.kind, 'file', `Required first-party build output missing: ${path}`)
}

function diffTrees(before, after) {
  const previous = new Map(before.map(entry => [entry.path, json(entry)]))
  const current = new Map(after.map(entry => [entry.path, json(entry)]))
  return {
    changed: after.filter(entry => previous.get(entry.path) !== json(entry)),
    removed: before.filter(entry => !current.has(entry.path)),
  }
}

function stagePathAllowed(path, owner) {
  if (owner.stageAllowedPaths.includes(path)) return true
  return owner.stageAllowedPrefixes.some(prefix => path === prefix || path.startsWith(`${prefix}/`))
}

function ancestorBoundaryAllowed(path, owner) {
  return owner.stageAllowedPrefixes.some(prefix => prefix.startsWith(`${path}/`))
    || owner.stageAllowedPaths.some(exact => exact.startsWith(`${path}/`))
}

function assertAllowedStageDiff(before, after, owner) {
  const { changed, removed } = diffTrees(before, after)
  const beforeByPath = new Map(before.map(entry => [entry.path, entry]))
  for (const entry of changed) {
    if (stagePathAllowed(entry.path, owner)) continue
    const old = beforeByPath.get(entry.path)
    const next = entry
    if (old?.kind === 'directory' && next.kind === 'directory' && old.mode === next.mode) {
      const oldChildren = new Set(old.children)
      const newChildren = new Set(next.children)
      const changedChildren = [...new Set([...oldChildren, ...newChildren])]
        .filter(name => oldChildren.has(name) !== newChildren.has(name))
        .map(name => `${entry.path}/${name}`)
      if (changedChildren.length > 0 && changedChildren.every(path => stagePathAllowed(path, owner) || ancestorBoundaryAllowed(path, owner))) continue
    }
    assert.fail(`Stage changed outside reviewed output allowlist: ${entry.path}`)
  }
  for (const entry of removed) assert.ok(stagePathAllowed(entry.path, owner), `Stage removal outside reviewed output allowlist: ${entry.path}`)
  return { changed, removed }
}

function quickStagePreflight(owner, before, build2) {
  assert.deepEqual(process.argv.slice(2), ['stage', '--quick'], 'Stage invocation must be exactly --quick')
  assert.deepEqual(compactTree(snapshotTree('dist')), compactTree(build2.dist), 'dist must equal build2 before quick stage')
  assert.deepEqual(snapshotTree('.stage'), before.stage, 'Full stage drifted before quick refresh')
  assert.deepEqual(nodePin(), before.node, 'Staged Node changed before quick refresh')
  const dsh = JSON.parse(fs.readFileSync(join(ROOT, 'dsh-source.json'), 'utf8'))
  assert.equal(dsh.source, 'npm')
  assert.equal(dsh.version, '0.1.2-rc.1')
  assert.equal(dsh.packageManager, 'pnpm@11.20.0')
  assert.equal(fs.readFileSync(join(ROOT, '.stage/dsh-runtime/.tockteam-dsh-source'), 'utf8'), `npm:${dsh.version}:${dsh.integrity}\n`)
  assert.ok(fs.lstatSync(join(ROOT, '.stage/dsh-runtime/lib/bin.js')).isFile())
  assert.ok(fs.lstatSync(NODE).isFile())
  assert.ok(owner.stageAllowedPaths.length > 0 && owner.stageAllowedPrefixes.length === ALLOWED_DESKTOP_PACKAGES.length)
  return { dshVersion: dsh.version, sourceMarker: `npm:${dsh.version}:${dsh.integrity}` }
}

function guardedQuickStageSource(source, assembly) {
  const resolver = 'const dshInput = resolveDshSource()'
  const fullStage = 'rmSync(stage, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })'
  assert.equal(source.split(resolver).length, 2, 'The exact stage resolver binding changed')
  assert.equal(source.split(fullStage).length, 2, 'The exact full-stage boundary changed')
  assert.ok(source.indexOf(resolver) < source.indexOf(fullStage))
  const binding = `const dshInput = ${JSON.stringify({ kind: 'npm', path: assembly })}`
  const refusal = `throw new Error('The guarded quick-stage branch did not accept its prerequisites')\n${fullStage}`
  const transformed = source.replace(resolver, () => binding).replace(fullStage, () => refusal)
  assert.equal(transformed.replace(binding, () => resolver).replace(refusal, () => fullStage), source,
    'Only the resolver binding and full-stage refusal may differ')
  return transformed
}

function guardedQuickStageHook(target, expectedSha256, assembly, onLoad) {
  const targetUrl = pathToFileURL(target).href
  return {
    load(url, context, nextLoad) {
      const loaded = nextLoad(url, context)
      if (url !== targetUrl) return loaded
      const current = readRegular(target, 'guarded stage source')
      assert.equal(fs.realpathSync(target), target, 'Stage source was redirected')
      assert.equal(sha(current.bytes), expectedSha256, 'Stage source differs from its input pin')
      assert.equal(loaded.format, 'module', 'Guarded stage source must remain an ES module')
      const source = typeof loaded.source === 'string' ? loaded.source : Buffer.from(loaded.source).toString('utf8')
      assert.equal(sha(Buffer.from(source)), expectedSha256, 'Loaded stage source differs from its input pin')
      const transformed = guardedQuickStageSource(source, assembly)
      onLoad({ path: target, originalSha256: expectedSha256, transformedSha256: sha(Buffer.from(transformed)),
        edits: ['fixed-existing-npm-assembly-binding', 'refuse-full-stage-fallback'] })
      return { ...loaded, source: transformed }
    },
  }
}

function guardedQuickStageInputs(owner) {
  const manifest = JSON.parse(readRegular(owner.inputsFile, 'input manifest').bytes.toString('utf8'))
  const cacheRoot = '.cache/dsh-source/npm-0.1.2-rc.1'
  const cache = snapshotTree(cacheRoot)
  const expected = manifest.entries.filter(row => row.path === cacheRoot || row.path.startsWith(`${cacheRoot}/`))
  assert.ok(expected.length > 0, 'The entire existing DSH cache must be a protected input')
  const sorted = rows => [...rows].sort((a, b) => a.path.localeCompare(b.path))
  assert.deepEqual(sorted(cache), sorted(expected), 'DSH cache differs from the protected input tree')
  for (const row of cache) {
    const path = join(ROOT, row.path)
    assert.ok(row.kind === 'file' || row.kind === 'directory', 'Existing DSH cache may not contain links')
    assert.equal(fs.realpathSync(path), path, 'Existing DSH cache path was redirected')
    assert.equal(fs.lstatSync(path).uid, process.getuid(), 'Existing DSH cache belongs to another user')
  }
  const pointer = readRegular(join(ROOT, cacheRoot, 'assembly-path'), 'existing DSH assembly pointer').bytes.toString('utf8')
  assert.equal(pointer, 'assembly-31935-1793331190157\n', 'The reviewed existing DSH assembly pointer changed')
  const assembly = join(ROOT, cacheRoot, pointer.trim())
  assert.ok(fs.lstatSync(assembly).isDirectory())
  const metadata = JSON.parse(readRegular(join(assembly, 'package.json'), 'existing DSH assembly manifest').bytes.toString('utf8'))
  assert.equal(metadata.name, '@deepseek-ai/dsh')
  assert.equal(metadata.version, '0.1.2-rc.1')
  assert.ok(readRegular(join(assembly, 'lib/bin.js'), 'existing DSH assembly entry').bytes.length > 0)
  const spec = JSON.parse(readRegular(join(ROOT, 'dsh-source.json'), 'DSH source specification').bytes.toString('utf8'))
  const archive = readRegular(join(ROOT, cacheRoot, '0.1.2-rc.1.tgz'), 'pinned DSH archive').bytes
  assert.equal(`sha512-${createHash('sha512').update(archive).digest('base64')}`, spec.integrity)
  const stageSource = manifest.entries.find(row => row.path === 'scripts/stage-dsh.mjs' && row.kind === 'file')
  assert.ok(stageSource, 'The original stage script must be a protected input')
  return { assembly, cacheEntries: cache.length, cacheSha256: sha(Buffer.from(json(cache))),
    stageSource: { path: join(ROOT, stageSource.path), sha256: stageSource.sha256 } }
}

async function importQuickStageOnly(owner, before, build2, initial) {
  const originalExit = process.exit
  const returned = Symbol('owned quick stage exit')
  let quickExitObserved = false
  let quick
  let hook
  const loads = []
  process.exit = code => {
    if (code === 0) throw returned
    throw new Error(`stage-dsh attempted unexpected process.exit(${String(code)})`)
  }
  try {
    assertInputAndOwnerStable(initial)
    quick = quickStagePreflight(owner, before, build2)
    const guarded = guardedQuickStageInputs(owner)
    hook = registerHooks(guardedQuickStageHook(guarded.stageSource.path, guarded.stageSource.sha256, guarded.assembly, value => loads.push(value)))
    quick = { ...quick, guarded, ordinaryStageCommandExecuted: false, cacheResolverExecuted: false }
    try {
      await import(pathToFileURL(join(ROOT, 'scripts/stage-dsh.mjs')).href)
    } catch (error) {
      if (error === returned) quickExitObserved = true
      else throw error
    }
  } finally {
    hook?.deregister()
    process.exit = originalExit
  }
  assert.equal(quickExitObserved, true, 'Quick stage did not take its explicit early-exit branch')
  assert.equal(loads.length, 1, 'Exactly one hash-bound stage module must be guarded')
  return { ...quick, inMemoryStageTransform: loads[0], hookDeregistered: true }
}

function phaseReceipt(phase, owner, inputs) {
  return {
    schema: 'owned-current-release-build-phase/v1',
    phase,
    head: owner.head,
    inputsFile: owner.inputsFile,
    inputsSha256: owner.inputsSha256,
    inputEntryCount: inputs.entryCount,
    workerSha256: owner.workerSha256,
    ownerSha256: initial.ownerSha256,
    finishedAt: new Date().toISOString(),
  }
}

async function runPhase(phase, initial, inputs) {
  const { owner } = initial
  const bases = loadBaselines(owner)
  const base = phaseReceipt(phase, owner, inputs)
  if (phase === 'before') {
    const node = nodePin()
    const dist = snapshotTree('dist')
    const stage = snapshotTree('.stage')
    assertInitialOutputs(dist, bases.oldStage, bases.currentDist)
    assert.deepEqual(compactTree(stage), bases.acceptedStage, 'Full current stage differs from accepted base plus the four recorded replacements')
    assertInputAndOwnerStable(initial)
    const after = { ...base, oldStageReceiptSha256: owner.externalReceipts.oldStage.sha256,
      currentDistReceiptSha256: owner.externalReceipts.currentDist.sha256,
      stageRefreshReceiptSha256: owner.externalReceipts.stageRefresh.sha256, node, dist, stage }
    save('before.json', after)
    return { phase, inputEntries: inputs.entryCount, distEntries: dist.length, stageEntries: stage.length }
  }

  const before = requireReceipt('before.json', owner)
  assertInputAndOwnerStable(initial)
  if (phase === 'build1' || phase === 'build2') {
    assert.deepEqual(snapshotTree('.stage'), before.stage, 'Build phase must preserve the complete stage tree')
    assert.deepEqual(nodePin(), before.node, 'Build phase Node input changed before compilation')
    if (phase === 'build1') assert.deepEqual(snapshotTree('dist'), before.dist, 'dist drifted after the bound before snapshot')
    if (phase === 'build2') assert.deepEqual(compactTree(snapshotTree('dist')), compactTree(exactBuildTree('build1.json', owner)))
    assertInputAndOwnerStable(initial)
    await import(pathToFileURL(join(ROOT, 'scripts/build.mjs')).href)
    assertInputAndOwnerStable(initial)
    const stage = snapshotTree('.stage')
    assert.deepEqual(stage, before.stage, 'Build phase changed the complete staged runtime')
    assert.deepEqual(nodePin(), before.node, 'Build phase changed staged Node')
    const dist = snapshotTree('dist')
    requiredBuildOutputs(dist)
    if (phase === 'build2') assert.deepEqual(dist, exactBuildTree('build1.json', owner), 'Repeated build output is not byte-identical')
    save(`${phase}.json`, { ...base, dist, stageUnchanged: true, reproduced: phase === 'build2', requiredOutputs: true })
    return { phase, distFiles: dist.filter(entry => entry.kind === 'file').length, stageUnchanged: true, reproduced: phase === 'build2' }
  }

  if (phase === 'stage') {
    const build2 = requireReceipt('build2.json', owner)
    assertInputAndOwnerStable(initial)
    const quick = await importQuickStageOnly(owner, before, build2, initial)
    assertInputAndOwnerStable(initial)
    const afterStage = snapshotTree('.stage')
    const delta = assertAllowedStageDiff(before.stage, afterStage, owner)
    assert.deepEqual(nodePin(), before.node, 'Quick stage changed staged Node')
    assert.deepEqual(compactTree(snapshotTree('dist')), compactTree(build2.dist), 'Quick stage changed dist')
    save('stage.json', { ...base, quickBranchPassed: true, quick, changedStage: delta.changed, removedStage: delta.removed,
      nodeUnchanged: true, distUnchanged: true })
    return { phase, changedStage: delta.changed.length, removedStage: delta.removed.length, quickBranchPassed: true }
  }

  if (phase === 'after') {
    const build2 = requireReceipt('build2.json', owner)
    const staged = requireReceipt('stage.json', owner)
    assert.equal(staged.quickBranchPassed, true)
    assertInputAndOwnerStable(initial)
    const dist = snapshotTree('dist')
    assert.deepEqual(dist, build2.dist, 'Final dist differs from deterministic build2')
    const stage = snapshotTree('.stage')
    const delta = assertAllowedStageDiff(before.stage, stage, owner)
    assert.deepEqual(delta.changed, staged.changedStage, 'Stage changed again after the quick-stage phase')
    assert.deepEqual(delta.removed, staged.removedStage, 'Stage removals changed after the quick-stage phase')
    assert.deepEqual(nodePin(), before.node, 'Final staged Node changed')
    assertInputAndOwnerStable(initial)
    save('after.json', { ...base, dist, stage, changedStage: delta.changed, removedStage: delta.removed, node: before.node,
      distMatchesBuild2: true, stageDiffAllowed: true })
    return { phase, distFiles: dist.filter(entry => entry.kind === 'file').length, stageEntries: stage.length,
      changedStage: delta.changed.length, removedStage: delta.removed.length, nodeUnchanged: true }
  }
  throw new Error(`Unknown phase: ${phase}`)
}

const phase = process.argv[2]
assert.ok(['before', 'build1', 'build2', 'stage', 'after'].includes(phase), 'Unknown build phase')
assert.equal(process.cwd(), ROOT, 'Worker must start with repository cwd')
const initial = readOwner()
let terminal
try {
  const inputs = verifyInputManifest(initial.owner)
  terminal = await runPhase(phase, initial, inputs)
  assertInputAndOwnerStable(initial)
  console.log(JSON.stringify({ schema: 'owned-current-release-build-terminal/v1', ...terminal, work: WORK }))
} catch (error) {
  const message = (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 4096)
  try {
    save(`worker-failure-${phase}.json`, { schema: 'owned-current-release-build-failure/v1', phase, head: initial.owner.head,
      inputsSha256: initial.owner.inputsSha256, workerSha256: initial.owner.workerSha256, message, at: new Date().toISOString() })
  } catch { /* A pre-existing receipt or lost workdir identity must not be overwritten. */ }
  process.stderr.write(`${JSON.stringify({ schema: 'owned-current-release-build-failure/v1', phase, message })}\n`)
  process.exitCode = 1
}
