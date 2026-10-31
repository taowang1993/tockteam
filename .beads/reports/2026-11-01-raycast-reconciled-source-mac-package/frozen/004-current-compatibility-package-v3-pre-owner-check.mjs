import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, readlinkSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const target = join(work, 'current-compatibility-package-v3-pre-owner-check.json')
assert.equal(lstatSync(target, { throwIfNoEntry: false }), undefined)
assert.equal(process.cwd(), repo)
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE']) assert.equal(process.env[key], undefined, 'Start proof tools with a cleared Node environment')
const stagedNode = join(repo, '.stage/node-runtime/bin/node')
assert.equal(realpathSync(process.execPath), realpathSync(stagedNode))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const pinFile = (path, label = path) => {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected a regular file: ${label}`)
  const bytes = readFileSync(path)
  return { path: label, bytes: bytes.length, sha256: sha256(bytes), mode: stat.mode }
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
const driverPath = join(work, 'current-compatibility-package-v3-driver.mjs')
const driver = readFileSync(driverPath, 'utf8')
assert.equal(sha256(Buffer.from(driver)), '6cf2fd09e4767996f5c75d67e8f62dd1087d1302ec314e4212fc2f7d0b031044')
assert.ok(driver.includes('const pinFile = ' + pinFile.toString()))
assert.ok(driver.includes(tree.toString()))
const archivePath = join(work, 'current-compatibility-package-baseline.json.gz'), archive = readFileSync(archivePath)
assert.equal(sha256(archive), '3863324968c0adf7105e59742b19c5a4e96e9499f52050e7d9406239a514acb7')
const raw = gunzipSync(archive, { maxOutputLength: 104857600 })
assert.equal(raw.length, 82924187)
assert.equal(sha256(raw), '31ff7d3dc38a4b2bd98d58fae2ce882e77bcbd1afcbe5ce618698dae6c8d6035')
const baseline = JSON.parse(raw)
assert.equal(baseline.head, '58487e51e68ecf62b6018b7b33633049b0b52874')
assert.equal(baseline.dist.length, 225); assert.equal(baseline.stage.length, 292383)
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
const head = git('rev-parse', 'HEAD')
assert.equal(git('status', '--porcelain', '--untracked-files=all'), '', 'Publish and freeze the CPU evidence first')
const ledgerPath = join(repo, '.beads/reports/2026-11-01-raycast-reconciled-source-mac-build/compatibility-ledger.json')
const ledgerPin = pinFile(ledgerPath)
assert.equal(ledgerPin.sha256, '71b70cc0bcfebc71fb6b33a070dc00a96b62e00f6d68a96bca8522530e6f0482')
const ledger = JSON.parse(readFileSync(ledgerPath))
assert.equal(ledger.sourcePins.length, 1057)
for (const row of ledger.sourcePins) {
  assert.ok(typeof row.path === 'string' && !row.path.startsWith('/') && !row.path.split('/').includes('..'))
  assert.equal(pinFile(join(repo, row.path)).sha256, row.sha256, 'Current declared source pin changed: ' + row.path)
}
for (const path of ['dist', '.stage', 'node_modules/electron/dist']) {
  const stat = lstatSync(path); assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid())
}
const nodeBefore = pinFile(stagedNode, '.stage/node-runtime/bin/node')
assert.equal(nodeBefore.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
assert.deepEqual(nodeBefore, baseline.node)
const require = createRequire(join(repo, 'package.json'))
const builderEntry = createRequire(require.resolve('electron-builder')).resolve('app-builder-lib')
const utilEntry = createRequire(builderEntry).resolve('builder-util')
const policies = [
  [join(dirname(builderEntry), 'platformPackager.js'), '70cfafee4176a4931ee839159f2b6f9c3a15a20e32c520a7c43cbe17e57697bd'],
  [join(dirname(builderEntry), 'fileMatcher.js'), 'fb3f2039238d502a84eb1a465c77e14115d79c64d0069a30dc6cd65409e28c10'],
  [join(dirname(utilEntry), 'fs.js'), '69c433388691bb4dde009f5d50f9650aeaa600ce4d8340c971ac3de98d6afa51'],
  [join(dirname(builderEntry), 'electron/ElectronFramework.js'), '4c3c4657a77736c3c81f074d70ead251d2e99d4fab1f81ad23c3d96bb1daefa0'],
]
for (const [path, expected] of policies) assert.equal(pinFile(path).sha256, expected)
const proofPaths = [...new Set([
  driverPath, join(work, 'current-compatibility-package-v3-supervisor.mjs'),
  join(work, 'current-compatibility-build-process-custody.mjs'), join(work, 'current-compatibility-package-projection.mjs'),
  import.meta.filename, join(work, 'current-compatibility-package-prelaunch-review.md'),
  join(work, 'current-compatibility-package-driver-preparation.json'), join(work, 'current-compatibility-package-v2-preparation.json'),
  join(work, 'current-compatibility-package-mechanical-preparation.json'), join(work, 'current-compatibility-package-path-inventory.md'),
  join(work, 'current-compatibility-package-parsing.test.mjs'), join(work, 'current-compatibility-package-parsing-red.tap'),
  join(work, 'current-compatibility-package-projection-root-check.json'),
  join(work, 'current-compatibility-package-environment.test.mjs'), join(work, 'current-compatibility-package-environment-red.tap'),
  join(work, 'current-compatibility-package-environment-green.tap'), join(work, 'current-compatibility-package-v3-preparation.json'), archivePath,
  ledgerPath, ...policies.map(row => row[0]), require.resolve('electron-builder'), builderEntry, utilEntry,
  realpathSync(join(repo, 'node_modules/pnpm/package.json')), realpathSync(join(repo, 'node_modules/pnpm/bin/pnpm.cjs')),
  require.resolve('electron/package.json'),
])]
const proofPins = proofPaths.map(path => pinFile(path))
const dist = tree('dist'), stage = tree('.stage'), electron = tree('node_modules/electron/dist')
assert.deepEqual(dist, baseline.dist, 'Generated dist changed since the exact current CPU build; investigate ownership')
assert.deepEqual(stage, baseline.stage, 'Staged runtime changed since the exact current CPU build; investigate ownership')
assert.deepEqual(pinFile(stagedNode, '.stage/node-runtime/bin/node'), nodeBefore)
for (const pinned of proofPins) assert.deepEqual(pinFile(pinned.path), pinned)
assert.equal(git('rev-parse', 'HEAD'), head); assert.equal(git('status', '--porcelain', '--untracked-files=all'), '')
const receipt = { purpose: 'Read-only current CPU baseline and package-tool comparison before creating a fresh owner',
  head, sourceBuildHead: baseline.head, baselineRawSha256: sha256(raw), distEntries: dist.length, stageEntries: stage.length,
  node: nodeBefore, currentLedger: ledgerPin, declaredSourcePinsChecked: ledger.sourcePins.length, proofPins,
  electron: { entries: electron.length, treeSha256: sha256(JSON.stringify(electron)) },
  distBaselineMatched: true, completeStageBaselineMatched: true, inventoryFunctionsByteIdenticalToReviewedDriver: true,
  ownerCreated: false, processCensus: false, productBuild: false, packageExecuted: false, appLaunched: false }
writeFileSync(target, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
assert.deepEqual(JSON.parse(readFileSync(target)), receipt)
console.log(JSON.stringify(receipt))
