import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/product-process-caller-evidence-stage-v1'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const draftBytes = readFileSync(join(stage, 'checks-draft.json'))
assert.equal(hash(draftBytes), '0120d9081c87776a675a154813fb096caf443653d84d22eb0efb78e556c19cc6')
const draft = JSON.parse(draftBytes)
const sourceHead = '8e5b935ed0e1869bcdc3956d267d733a9679422b'
assert.equal(draft.sourceHead, sourceHead)
assert.equal(draft.artifacts.length, 90)
assert.equal(draft.currentTouchedFiles.files.length, 66)

function readRegular(root, path) {
  assert.equal(typeof path, 'string')
  assert.ok(path.length > 0 && !path.startsWith('/') && !path.includes('\\') && !path.includes('\0'))
  const parts = path.split('/')
  assert.ok(parts.every(part => part && part !== '.' && part !== '..'))
  let current = root
  for (const [index, part] of parts.entries()) {
    current = join(current, part)
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, current)
    if (index === parts.length - 1) assert.equal(stat.isFile(), true, current)
    else assert.equal(stat.isDirectory(), true, current)
  }
  return readFileSync(current)
}

const artifactPaths = new Set()
for (const row of draft.artifacts) {
  assert.equal(artifactPaths.has(row.path), false)
  artifactPaths.add(row.path)
  const bytes = readRegular(stage, row.path)
  assert.equal(bytes.length, row.bytes, row.path)
  assert.equal(hash(bytes), row.sha256, row.path)
  const original = resolve(row.originalPath)
  const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work/'
  assert.ok(original.startsWith(work))
  assert.deepEqual(bytes, readRegular(work.slice(0, -1), original.slice(work.length)), row.path)
}
for (const row of draft.currentTouchedFiles.files) {
  const bytes = execFileSync('git', ['show', `${sourceHead}:${row.path}`], { cwd: repo, maxBuffer: 16 * 1024 * 1024 })
  assert.equal(bytes.length, row.bytes, row.path)
  assert.equal(hash(bytes), row.sha256, row.path)
  assert.deepEqual(bytes, readRegular(repo, row.path), row.path)
}
const all = []
function walk(path = '') {
  for (const entry of readdirSync(join(stage, path), { withFileTypes: true })) {
    const child = path ? `${path}/${entry.name}` : entry.name
    assert.equal(entry.isSymbolicLink(), false, child)
    if (entry.isDirectory()) walk(child)
    else { assert.equal(entry.isFile(), true); all.push(child) }
  }
}
walk()
assert.deepEqual(all.sort(), [...artifactPaths, 'checks-draft.json'].sort())
console.log(JSON.stringify({ passed: true, exactArtifacts: 90, currentGitAndWorkingTreePins: 66, symlinks: 0, unexpectedEntries: 0, draftSha256: hash(draftBytes) }, null, 2))
