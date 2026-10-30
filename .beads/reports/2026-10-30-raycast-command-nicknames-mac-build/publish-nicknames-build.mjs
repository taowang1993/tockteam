import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { execFileSync } from 'node:child_process'
import { gunzipSync, gzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-30/read/work'
const build = join(repo, '.cache/raycast-nicknames-build.noindex-JPlwTg')
const failed = join(repo, '.cache/raycast-nicknames-build.noindex-Hac6vO')
const destination = join(repo, '.beads/reports/2026-10-30-raycast-command-nicknames-mac-build')
const head = 'd229959ee2227cfeeefdb4339a98127fc86bb307'
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), head)
assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }), '')
assert.equal(existsSync(destination), false, 'Unexpected existing publication; do not replace it')
const owner = JSON.parse(readFileSync(join(build, 'owner.json')))
const stat = lstatSync(build)
assert.deepEqual([stat.dev, stat.ino, stat.uid], [owner.dev, owner.ino, owner.uid])
assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && (stat.mode & 0o777) === 0o700)
assert.equal(owner.head, head)
for (const pin of owner.scriptPins) assert.equal(sha256(readFileSync(pin.path)), pin.sha256)
const staging = mkdtempSync(join(dirname(destination), '.nicknames-build-stage-'))
const artifacts = []
function put(name, bytes) {
  const path = join(staging, name)
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })
  artifacts.push({ path: name, bytes: bytes.length, sha256: sha256(bytes) })
}
function copy(source, name) {
  const sourceStat = lstatSync(source)
  assert.ok(sourceStat.isFile() && !sourceStat.isSymbolicLink() && sourceStat.uid === process.getuid())
  put(name, readFileSync(source))
}
for (const name of ['owner.json', 'before-launched.json', 'before-result.json', 'before.log', 'build-admission.json', 'build-launched.json', 'build-result.json', 'build.log', 'build.json', 'after-launched.json', 'after-result.json', 'after.log']) copy(join(build, name), name)
for (const name of readdirSync(failed)) copy(join(failed, name), join('initial-failed-preflight', name))
for (const name of ['nicknames-build-driver.mjs', 'nicknames-build-supervisor.mjs', 'nicknames-build-summary.json', 'nicknames-build-child-comparison.json', 'trusted-raycast-child-build.diff', 'trusted-raycast-kaomoji-child-build.diff', 'nicknames-build-static-admission.json', 'verify-nicknames-build-archive.mjs', 'publish-nicknames-build.mjs']) copy(join(work, name), name)
const baselinePath = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const baselineSha256 = 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4'
const baselineBytes = readFileSync(join(repo, baselinePath))
assert.equal(sha256(baselineBytes), baselineSha256)
const baseline = JSON.parse(gunzipSync(baselineBytes))
const snapshots = []
for (const name of ['before.json', 'after.json']) {
  const raw = readFileSync(join(build, name))
  const value = JSON.parse(raw)
  assert.deepEqual(value.stage, baseline.stage)
  const packedValue = { ...value, stage: null }
  const reconstructed = Buffer.from(JSON.stringify({ ...packedValue, stage: baseline.stage }) + '\n')
  assert.ok(raw.equals(reconstructed), 'Original raw snapshot cannot be reconstructed exactly')
  snapshots.push({ name, bytes: raw.length, sha256: sha256(raw), value: packedValue })
}
put('inventories.json.gz', gzipSync(JSON.stringify({ format: 'tockteam-build-inventories-with-shared-stage-v1', baseline: { path: baselinePath, sha256: baselineSha256 }, snapshots }) + '\n', { level: 9 }))
for (const phase of ['before', 'build', 'after']) {
  const result = JSON.parse(readFileSync(join(build, `${phase}-result.json`)))
  assert.equal(result.checkPassed, true)
  assert.equal(result.homePreserved, true)
  assert.equal(result.processCleanupPassed, true)
  assert.equal(result.cleanupPassed, true)
  assert.equal(result.terminalInspectionPassed, true)
  assert.equal(result.terminal.code, 0)
  assert.deepEqual(result.remainingOwned, [])
  assert.deepEqual(result.unownedMarkerMatches, [])
  assert.deepEqual(result.failures, [])
}
const publisher = join(repo, '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/publish-directory-exclusive-20261030.py')
copy(publisher, 'publish-directory-exclusive.py')
copy(join(work, 'nicknames-build-report.md'), 'report.md')
const proof = {
  checkpoint: 'Command nickname CPU build', head, recordedAt: new Date().toISOString(),
  fullScope: { groups: 37, clauses: 131, exclusions: 3, extraLauncherControlsIncluded: true },
  completion: false, requirementAuditComplete: false,
  previousWholeScopeLedger: { path: '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/compatibility-ledger.json', sha256: '468efe9ec735522e9fdcb83334f57484421dfd82d606a4c5c1d794840f769c70', refreshed: false },
  buildChecksPassed: true, guiLaunched: false, staged: false, packaged: false, installed: false, dependencyTreesSealed: false, reproducibilityClaim: false,
  publication: { method: 'macOS renamex_np RENAME_EXCL; same parent; source device/inode/user verified after rename', destination: relative(repo, destination) },
  artifacts
}
assert.equal(sha256(readFileSync(join(repo, proof.previousWholeScopeLedger.path))), proof.previousWholeScopeLedger.sha256)
writeFileSync(join(staging, 'proof.json'), JSON.stringify(proof, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
const node = join(repo, '.stage/node-runtime/bin/node')
execFileSync(node, [join(staging, 'verify-nicknames-build-archive.mjs'), repo], { stdio: 'inherit', cwd: repo })
execFileSync('uv', ['run', '--no-project', publisher, staging, destination], { stdio: 'inherit', cwd: work })
execFileSync(node, [join(destination, 'verify-nicknames-build-archive.mjs'), repo], { stdio: 'inherit', cwd: repo })
console.log(JSON.stringify({ destination, artifacts: artifacts.length, proofSha256: sha256(readFileSync(join(destination, 'proof.json'))) }))
