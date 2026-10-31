import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const historical = '46463044b552bffca25803f39b0f391f91db3a82'
const overlayCheckpoint = 'dc1133acd778262b7b20acbce3fe7632a114991e'
const target = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const priorManifestPath = path.join(work, 'compatibility-overlays-dc1133-v2/manifest.json')
const priorManifestSha256 = 'a2b7c37bdcb7ca767741d3c34798470fe71bbaae5b026b82d38735a405c1bcb5'
const priorSourceManifestPath = path.join(work, 'compatibility-all-changes-15809826/manifest.json')
const priorSourceManifestSha256 = '3c38add0e92572ff1f8646462088857e085657d9d57c5e6f1984a4f87cfc59fa'
const outputDir = path.join(work, 'compatibility-overlays-e78fb59d')
const maxBytes = 128 * 1024 * 1024
const oldScope = ['src', 'scripts', 'tests', '.agents/references/tocklauncher.md']
const cssPath = 'plugins/skins/src/client/tailwind.css'
const styleTestPath = 'tests/launcher-control-styles.test.ts'
const scope = [...oldScope, cssPath]
const overlayPaths = [cssPath, styleTestPath]
const expectedOverlayRows = overlayPaths.map(path => ({ status: 'M', path }))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function safePath(relative) {
  assert.equal(typeof relative, 'string')
  assert(relative.length > 0 && relative.length <= 1024)
  assert(!path.isAbsolute(relative) && !relative.includes('\\'))
  assert(relative.split('/').every(part => part && part !== '.' && part !== '..'))
}

function safeScopedPath(relative) {
  safePath(relative)
  assert(relative.startsWith('src/') || relative.startsWith('scripts/') || relative.startsWith('tests/')
    || relative === '.agents/references/tocklauncher.md' || relative === cssPath, `outside explicit inventory scope: ${relative}`)
}

function readWorkPinned(file, expectedSha256) {
  const stat = lstatSync(file)
  assert.equal(stat.isSymbolicLink(), false, `work evidence is a symlink: ${file}`)
  assert.equal(stat.isFile(), true, `work evidence is not a regular file: ${file}`)
  assert(stat.size <= maxBytes, `work evidence exceeds the 128 MiB cap: ${file}`)
  const bytes = readFileSync(file)
  assert(bytes.length <= maxBytes)
  assert.equal(sha(bytes), expectedSha256, `work evidence pin mismatch: ${file}`)
  return bytes
}

function readCheckout(relative) {
  safeScopedPath(relative)
  let current = repo
  const parts = relative.split('/')
  for (let index = 0; index < parts.length; index += 1) {
    current = path.join(current, parts[index])
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, `checkout symlink: ${relative}`)
    if (index < parts.length - 1) assert.equal(stat.isDirectory(), true, `invalid checkout ancestor: ${relative}`)
  }
  const stat = lstatSync(current)
  assert.equal(stat.isFile(), true, `checkout is not a regular file: ${relative}`)
  assert(stat.size <= maxBytes)
  const fd = openSync(current, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, stat.dev)
    assert.equal(opened.ino, stat.ino)
    const bytes = readFileSync(fd)
    assert(bytes.length <= maxBytes)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev)
    assert.equal(after.ino, opened.ino)
    assert.equal(after.size, opened.size)
    return bytes
  } finally {
    closeSync(fd)
  }
}

function gitBlob(revision, relative) {
  safeScopedPath(relative)
  return execFileSync('git', ['show', `${revision}:${relative}`], {
    cwd: repo,
    encoding: 'buffer',
    maxBuffer: maxBytes,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
}

function diffNames(from, to, paths) {
  const bytes = execFileSync('git', ['diff', '--name-status', '-z', '--no-renames', from, to, '--', ...paths], {
    cwd: repo,
    encoding: 'buffer',
    maxBuffer: maxBytes,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  const fields = bytes.toString('utf8').split('\0')
  if (fields.at(-1) === '') fields.pop()
  assert.equal(fields.length % 2, 0)
  const rows = []
  for (let index = 0; index < fields.length; index += 2) {
    const status = fields[index]
    const relative = fields[index + 1]
    assert(['A', 'M', 'D'].includes(status))
    safeScopedPath(relative)
    rows.push({ status, path: relative })
  }
  return rows
}

function sortRows(rows) {
  return [...rows].sort((left, right) => left.path.localeCompare(right.path))
}

function writeExclusive(file, bytes) {
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  const fd = openSync(file, 'wx', 0o600)
  try { writeFileSync(fd, bytes) } finally { closeSync(fd) }
}

const checkoutHead = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
assert.equal(checkoutHead, target, 'checkout HEAD differs from requested target')
assert.equal(lstatSync(outputDir, { throwIfNoEntry: false }), undefined, `output already exists: ${outputDir}`)

const priorBytes = readWorkPinned(priorManifestPath, priorManifestSha256)
const prior = JSON.parse(priorBytes.toString('utf8'))
assert.equal(prior.currentHead, overlayCheckpoint)
assert.deepEqual(prior.scopePaths, oldScope)
assert.equal(prior.combinedInventory.length, 386)
assert.deepEqual(prior.combinedCounts, { totalChangedPaths: 386, added: 247, modified: 139, deleted: 0 })
assert.deepEqual(prior.previousInventory, {
  path: 'work/compatibility-all-changes-15809826/manifest.json',
  sha256: priorSourceManifestSha256,
  paths: 385,
})
const priorSourceBytes = readWorkPinned(priorSourceManifestPath, priorSourceManifestSha256)
const priorSource = JSON.parse(priorSourceBytes.toString('utf8'))
assert.equal(priorSource.counts.totalChangedPaths, 385)

const previousScopeRows = diffNames(historical, overlayCheckpoint, oldScope)
assert.equal(previousScopeRows.length, 386)
assert.deepEqual(sortRows(previousScopeRows), sortRows(prior.combinedInventory), 'prior 386-path scoped inventory differs from Git')
const cumulativeRows = diffNames(historical, target, scope)
const cumulativeCounts = {
  totalChangedPaths: cumulativeRows.length,
  added: cumulativeRows.filter(row => row.status === 'A').length,
  modified: cumulativeRows.filter(row => row.status === 'M').length,
  deleted: cumulativeRows.filter(row => row.status === 'D').length,
}
assert.deepEqual(cumulativeCounts, { totalChangedPaths: 387, added: 247, modified: 140, deleted: 0 }, 'scoped baseline-to-target counts differ from expected')
const expectedCumulativeByPath = new Map(prior.combinedInventory.map(row => [row.path, row]))
for (const row of cumulativeRows) {
  const previous = expectedCumulativeByPath.get(row.path)
  if (previous) assert.equal(row.status, previous.status, `prior scoped status changed: ${row.path}`)
  else expectedCumulativeByPath.set(row.path, row)
}
assert.equal(expectedCumulativeByPath.size, 387)
assert.deepEqual(sortRows(cumulativeRows), sortRows([...expectedCumulativeByPath.values()]), 'extended scoped inventory differs from exact Git diff')
assert.equal(expectedCumulativeByPath.get(cssPath)?.status, 'M', 'CSS path must extend the prior inventory as a modification')
assert.equal(expectedCumulativeByPath.get(styleTestPath)?.status, 'A', 'style test remains an addition against the historical baseline')
const semanticScopeRows = cumulativeRows.filter(row => row.path.startsWith('src/') || row.path.startsWith('scripts/') || row.path === cssPath)
assert.equal(semanticScopeRows.length, 100, 'source/script/CSS semantic inventory count mismatch')

const actualOverlayRows = diffNames(overlayCheckpoint, target, overlayPaths)
assert.deepEqual(actualOverlayRows, expectedOverlayRows, 'Dc1133-to-e78 overlay must contain exactly the two specified paths')
const overlays = []
for (const { status, path: relative } of actualOverlayRows) {
  assert.equal(status, 'M')
  const oldBlob = gitBlob(overlayCheckpoint, relative)
  const currentBlob = gitBlob(target, relative)
  const checkoutBytes = readCheckout(relative)
  assert.deepEqual(checkoutBytes, currentBlob, `checkout differs from pinned target Git blob: ${relative}`)
  const delta = execFileSync('git', ['diff', '--no-ext-diff', '--no-textconv', overlayCheckpoint, target, '--', relative], {
    cwd: repo,
    encoding: 'buffer',
    maxBuffer: maxBytes,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  overlays.push({
    status,
    path: relative,
    oldBytes: oldBlob.length,
    oldSha256: sha(oldBlob),
    currentBytes: currentBlob.length,
    currentSha256: sha(currentBlob),
    checkoutBytes: checkoutBytes.length,
    checkoutSha256: sha(checkoutBytes),
    checkoutMatchesTarget: true,
    diffBytes: delta.length,
    diffSha256: sha(delta),
    oldBlob,
    currentBlob,
    diff: delta,
  })
}

const initialCheckoutReread = overlays.map(overlay => ({ path: overlay.path, bytes: overlay.checkoutBytes, sha256: overlay.checkoutSha256 }))
const finalCheckoutReread = []
for (const overlay of overlays) {
  const bytes = readCheckout(overlay.path)
  assert.deepEqual(bytes, overlay.currentBlob, `checkout changed while collecting overlay: ${overlay.path}`)
  finalCheckoutReread.push({ path: overlay.path, bytes: bytes.length, sha256: sha(bytes) })
}
assert.deepEqual(finalCheckoutReread, initialCheckoutReread, 'overlay checkout reread changed during collection')
assert.equal(sha(readWorkPinned(priorManifestPath, priorManifestSha256)), priorManifestSha256)
assert.equal(sha(readWorkPinned(priorSourceManifestPath, priorSourceManifestSha256)), priorSourceManifestSha256)
assert.equal(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(), checkoutHead)

const overlayPins = overlays.map(overlay => {
  const { oldBlob, currentBlob, diff, ...pins } = overlay
  return pins
})
const manifest = {
  version: 1,
  purpose: 'exact Dc1133-to-e78 saved source overlay and explicitly scoped cumulative inventory; no full-repository or semantic acceptance claim',
  checkpoint: historical,
  overlayCheckpoint,
  currentHead: target,
  checkoutHead,
  scopePaths: scope,
  scopeDescription: 'src/, scripts/, tests/, .agents/references/tocklauncher.md, plus the exact plugins/skins/src/client/tailwind.css path only',
  priorInventory: {
    path: 'work/compatibility-overlays-dc1133-v2/manifest.json',
    sha256: priorManifestSha256,
    paths: prior.combinedInventory.length,
    counts: prior.combinedCounts,
  },
  priorSourceInventory: {
    path: 'work/compatibility-all-changes-15809826/manifest.json',
    sha256: priorSourceManifestSha256,
    paths: priorSource.counts.totalChangedPaths,
  },
  overlayCounts: { paths: overlays.length, added: 0, modified: 2, deleted: 0 },
  combinedCounts: cumulativeCounts,
  semanticSourceScriptCssCounts: {
    paths: semanticScopeRows.length,
    added: semanticScopeRows.filter(row => row.status === 'A').length,
    modified: semanticScopeRows.filter(row => row.status === 'M').length,
    deleted: semanticScopeRows.filter(row => row.status === 'D').length,
  },
  overlayPins,
  combinedInventory: sortRows(cumulativeRows),
  checkoutReread: { initial: initialCheckoutReread, final: finalCheckoutReread, stable: true },
  verification: {
    prior386MatchesBaselineToDcGit: true,
    combined387MatchesBaselineToE78ScopedGit: true,
    overlayPathsExactlySpecified: true,
    overlayGitBlobsAndDiffsPinned: overlays.length,
    overlayCurrentCheckoutReread: overlays.length,
    fullRepositoryInventory: false,
    semanticAcceptance: false,
    coverage: false,
    executionReadiness: false,
  },
}

mkdirSync(outputDir, { recursive: false, mode: 0o700 })
for (const overlay of overlays) {
  writeExclusive(path.join(outputDir, 'old', overlay.path), overlay.oldBlob)
  writeExclusive(path.join(outputDir, 'current', overlay.path), overlay.currentBlob)
  writeExclusive(path.join(outputDir, 'diff', `${overlay.path}.diff`), overlay.diff)
}
const manifestPath = path.join(outputDir, 'manifest.json')
const manifestBytes = Buffer.from(`${JSON.stringify(manifest, null, 2)}\n`)
writeExclusive(manifestPath, manifestBytes)
for (const overlay of overlays) {
  assert.deepEqual(readFileSync(path.join(outputDir, 'old', overlay.path)), overlay.oldBlob)
  assert.deepEqual(readFileSync(path.join(outputDir, 'current', overlay.path)), overlay.currentBlob)
  assert.deepEqual(readFileSync(path.join(outputDir, 'diff', `${overlay.path}.diff`)), overlay.diff)
}
assert.deepEqual(readFileSync(manifestPath), manifestBytes)
const generatorBytes = readFileSync(new URL(import.meta.url))
const summary = {
  outputDir,
  manifestPath,
  generatorSha256: sha(generatorBytes),
  manifestSha256: sha(manifestBytes),
  checkoutHead,
  baseline: historical,
  overlayCheckpoint,
  target,
  overlayCounts: manifest.overlayCounts,
  combinedCounts: cumulativeCounts,
  semanticSourceScriptCssCounts: manifest.semanticSourceScriptCssCounts,
  overlays: overlayPins,
  checkoutRereadStable: true,
  fullRepositoryInventory: false,
}
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
