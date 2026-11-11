import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { join } from 'node:path'

const stage = import.meta.dirname
const repo = '/Users/taowang/projects/tockteam'
const oldPath = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-root-repair.noindex-5Mb3zq/inventory-corrected-root.json'
const inventoryPath = join(stage, 'inventory-current-root-verified.json')
const deltaPath = join(stage, 'inventory-delta-verified.json')
const expectedHead = '91854d34a42d23625136d821063e7f87e06f3250'
const oldHead = 'a1ef23b7e068ae6b8375df7747e140f207a13a57'
const prohibited = ['tests/trusted-raycast-native-effects.test.ts', 'tests/user-raycast-menu-build.test.ts']
const held = ['tests/tocktutor-graph-validation-contrast.test.ts']
const supplementalPath = 'tests/raycast-owned-hud-observation.test.mjs'
const expectedAddedTs = [
  'tests/launcher-guarded-process-cleanup.test.ts',
  'tests/user-raycast-file-picker-mac.test.ts',
  'tests/user-raycast-hud-provider.test.ts',
  'tests/user-raycast-menu-comparison-observer.test.ts',
  'tests/user-raycast-owned-hud-proof.test.ts',
  'tests/user-raycast-proof-mac-resources.test.ts',
]
const expectedAddedSupport = [
  'tests/fixtures/trusted-raycast-child-retirement.ts',
  'tests/fixtures/user-raycast-source-tool-children.ts',
]
const expectedModifiedSupport = [
  'tests/fixtures/user-raycast-child-retirement.ts',
  'tests/fixtures/user-raycast-command-owner.ts',
]
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const run = (args, input, maxBuffer = 256 * 1024 * 1024) => execFileSync('git', args, {
  cwd: repo, input, maxBuffer, encoding: input === undefined ? 'utf8' : undefined,
})
function readPinnedFile(path, maxBytes = 16 * 1024 * 1024) {
  const before = fs.lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink(), `not a regular file: ${path}`)
  assert.ok(before.size <= BigInt(maxBytes), `file exceeds limit: ${path}`)
  const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    const opened = fs.fstatSync(fd, { bigint: true })
    assert.deepEqual([opened.dev, opened.ino, opened.uid, opened.mode, opened.size],
      [before.dev, before.ino, before.uid, before.mode, before.size])
    const bytes = fs.readFileSync(fd)
    const afterFd = fs.fstatSync(fd, { bigint: true })
    const afterPath = fs.lstatSync(path, { bigint: true })
    const fields = stat => ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => String(stat[key]))
    assert.deepEqual(fields(afterFd), fields(opened))
    assert.deepEqual(fields(afterPath), fields(opened))
    return { bytes, stat: afterPath }
  } finally { fs.closeSync(fd) }
}
function writeExclusive(path, bytes) {
  const fd = fs.openSync(path, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600)
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  const saved = readPinnedFile(path, Math.max(bytes.length, 65536)).bytes
  assert.deepEqual([saved.length, sha256(saved)], [bytes.length, sha256(bytes)])
}

const stageStat = fs.statSync(stage, { bigint: true })
assert.deepEqual([String(stageStat.dev), String(stageStat.ino), String(stageStat.uid), String(stageStat.mode)],
  ['16777234', '578108604', '501', '16832'])
const head = run(['rev-parse', 'HEAD']).trim()
assert.equal(head, expectedHead)
const status = run(['status', '--porcelain=v1', '--untracked-files=all'])
assert.equal(status, '')
const oldBytes = readPinnedFile(oldPath, 16 * 1024 * 1024).bytes
const oldSha = sha256(oldBytes)
assert.equal(oldSha, 'b5bb620ce38e92e0e7e384ad2720b08dd561a6066944dafee348e2cd55b456ed')
const old = JSON.parse(oldBytes.toString('utf8'))
assert.equal(old.head, oldHead)
assert.deepEqual(old.prohibited, prohibited)
assert.deepEqual(old.held, held)
const oldRows = new Map(old.tests.map(row => [row.path, row]))
assert.equal(oldRows.size, 1009)

const testsDir = join(repo, 'tests')
const currentTsPaths = fs.readdirSync(testsDir, { withFileTypes: true })
  .filter(entry => entry.name.endsWith('.test.ts'))
  .map(entry => `tests/${entry.name}`).sort()
assert.equal(currentTsPaths.length, 1015)
const supplemental = join(repo, supplementalPath)
assert.ok(fs.lstatSync(supplemental).isFile() && !fs.lstatSync(supplemental).isSymbolicLink())
const inventoryPaths = [...currentTsPaths, supplementalPath]
assert.equal(new Set(inventoryPaths).size, inventoryPaths.length)

const trackedRaw = run(['ls-files', '--stage', '-z', '--', 'tests/'])
const trackedRows = trackedRaw.split('\0').filter(Boolean).map(row => {
  const tab = row.indexOf('\t')
  assert.ok(tab > 0)
  const [mode, oid, stageNum] = row.slice(0, tab).split(' ')
  return { path: row.slice(tab + 1), mode, oid, stage: stageNum }
})
const trackedRelevant = trackedRows.filter(row => /^(?:tests\/[^/]+\.test\.ts|tests\/raycast-owned-hud-observation\.test\.mjs)$/u.test(row.path))
const trackedRelevantPaths = trackedRelevant.map(row => row.path).sort()
assert.deepEqual(trackedRelevantPaths, inventoryPaths.slice().sort(), 'working top-level test inventory must equal tracked Git paths')
assert.ok(trackedRelevant.every(row => row.stage === '0' && row.mode === '100644'))
const byPath = new Map(trackedRelevant.map(row => [row.path, row]))

const blobInput = Buffer.from(trackedRelevant.map(row => row.oid + '\n').join(''))
const blobOutput = run(['cat-file', '--batch'], blobInput)
assert.ok(Buffer.isBuffer(blobOutput) && blobOutput.length <= 256 * 1024 * 1024)
const gitBlobs = new Map()
let offset = 0
for (const row of trackedRelevant) {
  const lineEnd = blobOutput.indexOf(0x0a, offset)
  assert.ok(lineEnd >= 0, `missing cat-file header: ${row.path}`)
  const header = blobOutput.subarray(offset, lineEnd).toString('utf8').split(' ')
  assert.deepEqual(header.slice(0, 2), [row.oid, 'blob'])
  const length = Number(header[2])
  assert.ok(Number.isSafeInteger(length) && length >= 0 && length <= 16 * 1024 * 1024)
  const start = lineEnd + 1, end = start + length
  assert.ok(end < blobOutput.length && blobOutput[end] === 0x0a, `truncated cat-file body: ${row.path}`)
  gitBlobs.set(row.path, blobOutput.subarray(start, end))
  offset = end + 1
}
assert.equal(offset, blobOutput.length, 'unexpected trailing cat-file output')

const fsRows = inventoryPaths.map(path => {
  const absolute = join(repo, path)
  const { bytes, stat } = readPinnedFile(absolute)
  const gitBytes = gitBlobs.get(path)
  assert.ok(gitBytes, `missing Git blob: ${path}`)
  assert.deepEqual([bytes.length, sha256(bytes)], [gitBytes.length, sha256(gitBytes)], `working bytes differ from Git: ${path}`)
  const mode = Number(stat.mode & 0o777n)
  assert.ok([0o600, 0o644].includes(mode), `unexpected file mode: ${path}`)
  const oldRow = oldRows.get(path)
  const changed = !oldRow || oldRow.sha256 !== sha256(bytes) || oldRow.bytes !== bytes.length
  let category = changed ? 'current-refreshed' : oldRow.category
  if (prohibited.includes(path)) category = 'prohibited'
  if (held.includes(path)) category = 'display-gated'
  return { path, bytes: bytes.length, sha256: sha256(bytes), gitBlob: byPath.get(path).oid,
    mode, category, changedSinceOldInventory: changed,
    ...(oldRow ? { priorMode: oldRow.mode, workingModeChangedSinceOldInventory: oldRow.mode !== mode } : {}),
    ...(path === supplementalPath ? { selection: 'supplemental-mjs' } : {}) }
})
const byCurrentPath = new Map(fsRows.map(row => [row.path, row]))
for (const path of prohibited) assert.ok(byCurrentPath.has(path), `missing prohibited path: ${path}`)
for (const path of held) assert.ok(byCurrentPath.has(path), `missing held path: ${path}`)
for (const path of [...prohibited, ...held]) {
  const oldRow = oldRows.get(path), current = byCurrentPath.get(path)
  assert.ok(oldRow && current)
  assert.equal(oldRow.sha256, current.sha256, `protected selector changed: ${path}`)
  assert.equal(current.category, oldRows.get(path).category)
}
const addedTs = currentTsPaths.filter(path => !oldRows.has(path)).sort()
const removedTs = [...oldRows.keys()].filter(path => path.endsWith('.test.ts') && !currentTsPaths.includes(path)).sort()
const modifiedTs = currentTsPaths.filter(path => {
  const previous = oldRows.get(path), current = byCurrentPath.get(path)
  return previous && (previous.sha256 !== current.sha256 || previous.bytes !== current.bytes)
}).sort()
assert.deepEqual(addedTs, expectedAddedTs)
assert.equal(removedTs.length, 0)
assert.equal(addedTs.length, 6)
assert.equal(fsRows.length, 1016)
const treeChanges = run(['diff', '--name-status', `${oldHead}..${head}`, '--', 'tests/']).trim().split('\n')
  .filter(Boolean).map(line => {
    const [statusCode, path] = line.split('\t')
    return { status: statusCode, path }
  })
const supportAdded = treeChanges.filter(row => row.status === 'A' && row.path.startsWith('tests/fixtures/')).map(row => row.path).sort()
const supportModified = treeChanges.filter(row => row.status === 'M' && row.path.startsWith('tests/fixtures/')).map(row => row.path).sort()
assert.deepEqual(supportAdded, expectedAddedSupport)
assert.deepEqual(supportModified, expectedModifiedSupport)
const totalModified = treeChanges.filter(row => row.status === 'M').length
const totalRemoved = treeChanges.filter(row => row.status === 'D').length
assert.equal(totalRemoved, 0)
assert.deepEqual(treeChanges.filter(row => row.status === 'A').map(row => row.path).sort(),
  [...addedTs, supplementalPath, ...supportAdded].sort())
assert.deepEqual(treeChanges.filter(row => row.status === 'M').map(row => row.path).sort(),
  [...modifiedTs, ...supportModified].sort())
const allowedTsPaths = currentTsPaths.filter(path => !prohibited.includes(path) && !held.includes(path)).sort()
const currentSelectionPaths = [...allowedTsPaths, supplementalPath].sort()
assert.deepEqual([currentTsPaths.length, allowedTsPaths.length, currentSelectionPaths.length], [1015, 1012, 1013])
const categoryCounts = Object.fromEntries([...new Set(fsRows.map(row => row.category))].sort()
  .map(category => [category, fsRows.filter(row => row.category === category).length]))
const inventory = {
  schema: 'launcher-current-source-inventory/v1',
  head,
  expectedStatus: status,
  sourceInventory: { path: oldPath, head: old.head, sha256: oldSha },
  counts: { tsCount: 1015, allowedTs: 1012, supplementalCount: 1, allowedCount: 1013,
    prohibitedCount: 2, heldCount: 1, categoryCounts },
  prohibited,
  held,
  supplemental: [supplementalPath],
  tests: fsRows,
  currentSelectionPaths,
  selectionExecuted: false,
}
const delta = {
  schema: 'launcher-current-source-inventory-delta/v1',
  fromHead: oldHead,
  fromInventory: { path: oldPath, sha256: oldSha, rows: oldRows.size },
  toHead: head,
  counts: { oldTsCount: oldRows.size, currentTsCount: currentTsPaths.length,
    addedTs: addedTs.length, modified: totalModified, modifiedInventoryTs: modifiedTs.length,
    modifiedSupportingFiles: supportModified.length, removedTs: removedTs.length, removed: totalRemoved,
    supplementalAdded: 1, oldRowsWithoutCurrentTopLevelTest: [...oldRows.keys()].filter(path =>
      path.endsWith('.test.ts') && !currentTsPaths.includes(path)).length },
  addedTs,
  modifiedTs,
  modifiedFiles: [...modifiedTs, ...supportModified].sort(),
  addedSupportingFiles: supportAdded,
  modifiedSupportingFiles: supportModified,
  removedTs,
  supplementalAdded: [supplementalPath],
  prohibited,
  held,
  currentSelectionPaths,
  selectionExecuted: false,
}
const inventoryBytes = Buffer.from(JSON.stringify(inventory, null, 2) + '\n')
const deltaBytes = Buffer.from(JSON.stringify(delta, null, 2) + '\n')
for (const path of [inventoryPath, deltaPath]) assert.throws(() => fs.lstatSync(path), { code: 'ENOENT' })
writeExclusive(inventoryPath, inventoryBytes)
writeExclusive(deltaPath, deltaBytes)
console.log(JSON.stringify({ inventory: inventoryPath, inventorySha256: sha256(inventoryBytes),
  delta: deltaPath, deltaSha256: sha256(deltaBytes), currentHead: head, counts: inventory.counts,
  deltaCounts: delta.counts, currentSelectionPaths: currentSelectionPaths.length, selectionExecuted: false }))
