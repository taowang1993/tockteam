import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { gunzipSync } from 'node:zlib'
import { existsSync, lstatSync, readFileSync, readlinkSync, realpathSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const work = process.env.TOCKTEAM_CONTROLS_BUILD_ROOT
const ownerPath = work && join(work, 'owner.json')
const driverPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-v2-driver.mjs'
const supervisorPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-v2-supervisor.mjs'
const custodyPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-process-custody.mjs'
const archivePath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/current-compatibility-build-baseline.json.gz'
const archiveSha256 = '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df'
const nodePath = join(repo, '.stage/node-runtime/bin/node')
const nodeSha256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const ledgerPath = join(repo, '.beads/reports/2026-10-31-raycast-compatibility-reconciliation/compatibility-ledger.json')
process.chdir(repo)
const parseJson = bytes => JSON.parse(bytes.toString('utf8'))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
const pinFile = (path, label = path) => {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected a regular file: ${label}`)
  const bytes = readFileSync(path)
  return { path: label, bytes: bytes.length, sha256: sha256(bytes), mode: stat.mode }
}
const currentHead = () => git('rev-parse', 'HEAD')
let ownerFileIdentity
const workIdentity = () => {
  assert.equal(typeof work, 'string', 'TOCKTEAM_CONTROLS_BUILD_ROOT is required')
  assert.ok(work.startsWith('/'), 'Build root must be absolute')
  assert.match(basename(work), /^raycast-controls-build\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
  assert.equal(dirname(work), join(repo, '.cache'), 'Build root must be a direct child of the repository cache')
  const canonical = realpathSync(work)
  assert.equal(canonical, work, 'Build root must be canonical and may not traverse a symlink')
  const stat = lstatSync(work)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && (stat.mode & 0o777) === 0o700, 'Build root must be a private owned directory')
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o077, 0, 'Build root must be private')
  const ownerStat = lstatSync(ownerPath)
  assert.ok(ownerStat.isFile() && !ownerStat.isSymbolicLink() && (ownerStat.mode & 0o777) === 0o600, 'owner.json must be a private regular file')
  assert.equal(ownerStat.uid, process.getuid())
  const ownerStatIdentity = { dev: ownerStat.dev, ino: ownerStat.ino, uid: ownerStat.uid }
  if (ownerFileIdentity) assert.deepEqual(ownerStatIdentity, ownerFileIdentity, 'owner.json identity changed')
  else ownerFileIdentity = ownerStatIdentity
  const owner = parseJson(readFileSync(ownerPath))
  for (const key of ['dev', 'ino', 'uid', 'head']) assert.ok(Object.hasOwn(owner, key), `owner.json is missing ${key}`)
  assert.deepEqual({ dev: stat.dev, ino: stat.ino, uid: stat.uid, head: currentHead() }, {
    dev: owner.dev, ino: owner.ino, uid: owner.uid, head: owner.head,
  }, 'Build root owner identity, user, or HEAD changed')
  return { path: canonical, dev: stat.dev, ino: stat.ino, uid: stat.uid, head: owner.head }
}
const assertWorkIdentity = expected => assert.deepEqual(workIdentity(), expected, 'Owned build root changed')
const readOwned = (name, expected) => {
  assertWorkIdentity(expected)
  const path = join(work, name)
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected a regular receipt: ${name}`)
  return parseJson(readFileSync(path))
}
const saveOwned = (name, value, expected) => {
  assertWorkIdentity(expected)
  const path = join(work, name)
  writeFileSync(path, JSON.stringify(value) + '\n', { flag: 'wx', mode: 0o600 })
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0)
  assertWorkIdentity(expected)
  return pinFile(path, name)
}

function tree(root) {
  const output = []
  const visit = path => {
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) output.push({ path, symlink: readlinkSync(path), mode: stat.mode })
    else if (stat.isFile()) output.push({ ...pinFile(path), path, mode: stat.mode })
    else {
      assert.ok(stat.isDirectory(), `Unexpected filesystem entry: ${path}`)
      output.push({ path, directory: true, mode: stat.mode })
      for (const name of readdirSync(path).sort()) visit(join(path, name))
    }
  }
  visit(root)
  return output
}

function sourceInputs() {
  const ledgerRelative = relative(repo, ledgerPath)
  const ledgerPin = pinFile(ledgerPath, ledgerRelative)
  const ledgerBytes = readFileSync(ledgerPath)
  assert.equal(sha256(ledgerBytes), ledgerPin.sha256, 'Compatibility ledger SHA-256 changed while pinning parsed bytes')
  const ledger = parseJson(ledgerBytes)
  assert.ok(Array.isArray(ledger.sourcePins), 'Latest versioned compatibility ledger has no sourcePins')
  const tracked = execFileSync('git', ['ls-files', '-z', '--', 'src', 'plugins', 'scripts', 'tests', 'web', 'assets', 'bin', 'package.json', 'pnpm-lock.yaml', 'dsh-source.json', 'cordis.patch.yml', 'tsconfig.json', 'THIRD_PARTY_NOTICES.md', 'LICENSE'], { cwd: repo, encoding: 'utf8' })
    .split('\0').filter(Boolean)
  const sourcePinPaths = ledger.sourcePins.map(pin => {
    assert.ok(typeof pin.path === 'string' && pin.path.length > 0 && !pin.path.startsWith('/'), 'Source pin path must be repository-relative')
    assert.ok(typeof pin.sha256 === 'string' && /^[0-9a-f]{64}$/u.test(pin.sha256), 'Source pin SHA-256 must be lowercase 64-hex')
    const absolute = resolve(repo, pin.path)
    assert.ok(absolute.startsWith(repo + '/'), 'Source pin path must stay inside the repository')
    return pin.path
  })
  const paths = new Set([
    ...sourcePinPaths, ...tracked, ledgerRelative,
    'plugins/tocktutor/build-manifest.json', 'tests/desktop-package-notices.test.ts', 'tests/stage-dsh.test.ts',
    'src/launcher-command-aliases.ts', 'src/launcher-user-raycast-command-aliases.ts',
    'src/user-raycast-command-alias-contract.ts', 'tests/launcher-command-aliases.test.ts',
    'tests/launcher-user-raycast-command-alias-renderer.test.ts', 'tests/user-raycast-command-alias-contract.test.ts',
    'node_modules/typescript/bin/tsc', 'node_modules/typescript/lib/tsc.js', 'node_modules/typescript/lib/_tsc.js',
    'node_modules/typescript/lib/typescript.js', 'node_modules/typescript/package.json',
    '.stage/node-runtime/bin/node',
  ])
  const input = [...paths].sort().map(path => {
    const stat = lstatSync(join(repo, path))
    if (stat.isSymbolicLink()) return { path, symlink: readlinkSync(join(repo, path)), mode: stat.mode }
    if (stat.isDirectory()) return { path, kind: 'Directory', scope: 'Submodule identity is supplied by Git/build manifests', mode: stat.mode }
    return pinFile(join(repo, path), path)
  })
  input.push(pinFile(driverPath, `external:${driverPath}`), pinFile(supervisorPath, `external:${supervisorPath}`), pinFile(custodyPath, `external:${custodyPath}`))
  const measuredLedger = input.find(entry => entry.path === ledgerRelative)
  assert.ok(measuredLedger && typeof measuredLedger.sha256 === 'string', 'Compatibility ledger must resolve to a regular file')
  assert.equal(measuredLedger.sha256, ledgerPin.sha256, 'Compatibility ledger SHA-256 changed during input measurement')
  for (const pin of ledger.sourcePins) {
    const measured = input.find(entry => entry.path === pin.path)
    assert.ok(measured && typeof measured.sha256 === 'string', `Source pin must resolve to a regular file: ${pin.path}`)
    assert.equal(measured.sha256, pin.sha256, `Source pin SHA-256 mismatch: ${pin.path}`)
  }
  return input.sort((left, right) => left.path.localeCompare(right.path))
}

function checks(owner) {
  assert.equal(currentHead(), owner.head)
  assert.equal(git('status', '--porcelain', '--untracked-files=all'), '', 'Repository must be clean')
  assert.equal(git('diff', '--cached', '--name-only'), '', 'Git index must be clean')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.version, 'v24.20.0')
  assert.equal(realpathSync(process.execPath), realpathSync(nodePath), 'Driver must run on the pinned staged Node')
  assert.ok(!process.env.DSH_SOURCE, 'DSH_SOURCE overrides are not admitted')
  assert.deepEqual(pinFile(nodePath, '.stage/node-runtime/bin/node'), {
    path: '.stage/node-runtime/bin/node', bytes: 121911744,
    sha256: nodeSha256, mode: lstatSync(nodePath).mode,
  })
  const source = parseJson(readFileSync(join(repo, 'dsh-source.json')))
  assert.equal(source.source, 'npm'); assert.equal(source.version, '0.1.2-rc.1'); assert.equal(source.packageManager, 'pnpm@11.20.0')
  assert.equal(readFileSync(join(repo, '.stage/dsh-runtime/.tockteam-dsh-source'), 'utf8'), `npm:${source.version}:${source.integrity}\n`)
  assert.equal(parseJson(readFileSync(join(repo, '.stage/dsh-runtime/package.json'))).version, source.version)
  assert.ok(existsSync(join(repo, '.stage/dsh-runtime/lib/bin.js')))
  assert.equal(parseJson(readFileSync(join(repo, 'node_modules/typescript/package.json'))).version, '6.0.3')
  for (const path of ['dist', '.stage']) {
    const stat = lstatSync(join(repo, path))
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
    assert.equal(stat.uid, process.getuid())
  }
}

const phase = process.argv[2]
assert.ok(['before', 'build', 'after'].includes(phase), 'Expected before, build, or after phase')
const ownerIdentity = workIdentity()
const owner = parseJson(readFileSync(ownerPath))
assert.deepEqual(ownerIdentity, { path: work, dev: owner.dev, ino: owner.ino, uid: owner.uid, head: owner.head })

const archiveBytes = readFileSync(archivePath)
assert.equal(sha256(archiveBytes), archiveSha256, 'Pinned build baseline archive changed')
const baseline = parseJson(gunzipSync(archiveBytes))
assert.equal(baseline.head, 'f71f447db6f397723c7f97917be4acb942a5b53f')
assert.equal(baseline.node.sha256, nodeSha256)

checks(owner)
const currentInputs = sourceInputs()
const currentDist = tree('dist')
const currentStage = tree('.stage')
const currentNode = pinFile(nodePath, '.stage/node-runtime/bin/node')
const sourceSet = { inputs: currentInputs, dist: currentDist, stage: currentStage, node: currentNode }

if (phase === 'before') {
  assert.deepEqual(currentDist, baseline.dist, 'Current dist must exactly match the pinned prior build')
  assert.deepEqual(currentStage, baseline.stage, 'The complete .stage tree must exactly match the pinned prior build')
  for (const name of ['before.json', 'build-admission.json', 'build.json', 'after.json']) assert.equal(existsSync(join(work, name)), false, `Fresh build receipt already exists: ${name}`)
  const receipt = { phase, createdAt: new Date().toISOString(), head: owner.head, archive: { path: relative(repo, archivePath), sha256: archiveSha256 }, ...sourceSet }
  saveOwned('before.json', receipt, ownerIdentity)
  console.log(JSON.stringify({ phase, inputCount: currentInputs.length, distEntries: currentDist.length, stageEntries: currentStage.length, baselineMatched: true }))
} else if (phase === 'build') {
  const before = readOwned('before.json', ownerIdentity)
  assert.deepEqual(currentInputs, before.inputs, 'Source inputs changed after before phase')
  assert.deepEqual(currentStage, before.stage, '.stage changed after before phase')
  assert.deepEqual(currentDist, before.dist, 'dist changed before build phase')
  saveOwned('build-admission.json', { head: owner.head, admittedAt: new Date().toISOString(), before: pinFile(join(work, 'before.json'), 'before.json') }, ownerIdentity)
  await import(pathToFileURL(join(repo, 'scripts/build.mjs')).href)
  assertWorkIdentity(ownerIdentity)
  checks(owner)
  assert.deepEqual(sourceInputs(), before.inputs, 'Build changed pinned source inputs')
  assert.deepEqual(tree('.stage'), before.stage, 'Build changed the staged runtime')
  const outputs = tree('dist')
  const receipt = { phase, completedAt: new Date().toISOString(), head: owner.head, inputs: before.inputs, dist: outputs, stageUnchanged: true, node: currentNode }
  saveOwned('build.json', receipt, ownerIdentity)
  console.log(JSON.stringify({ phase, inputCount: before.inputs.length, distEntries: outputs.length, sourceInputsUnchanged: true, stageUnchanged: true }))
} else {
  const before = readOwned('before.json', ownerIdentity)
  const built = readOwned('build.json', ownerIdentity)
  assert.deepEqual(currentInputs, before.inputs, 'Source inputs changed after before phase')
  assert.deepEqual(currentDist, built.dist, 'Current dist differs from the completed build')
  assert.deepEqual(currentStage, before.stage, 'The complete staged runtime changed during the build phase')
  assert.deepEqual(currentNode, before.node, 'Pinned Node changed during build')
  const oldStage = new Map(before.stage.map(entry => [entry.path, entry]))
  const newStage = new Map(currentStage.map(entry => [entry.path, entry]))
  const changedStage = currentStage.filter(entry => JSON.stringify(entry) !== JSON.stringify(oldStage.get(entry.path)))
  const removedStage = before.stage.filter(entry => !newStage.has(entry.path))
  const receipt = { phase, completedAt: new Date().toISOString(), head: owner.head, inputs: before.inputs, dist: built.dist, stage: currentStage, changedStage, removedStage, node: currentNode }
  saveOwned('after.json', receipt, ownerIdentity)
  console.log(JSON.stringify({ phase, inputCount: before.inputs.length, distEntries: currentDist.length, changedStage: changedStage.length, removedStage: removedStage.length, nodeUnchanged: true }))
}
