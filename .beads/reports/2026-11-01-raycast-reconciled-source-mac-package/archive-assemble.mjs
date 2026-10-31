import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  closeSync, copyFileSync, fstatSync, lstatSync, mkdirSync, openSync,
  readFileSync, readdirSync, writeFileSync,
} from 'node:fs'
import path from 'node:path'

const destinationRelative = '.beads/reports/2026-11-01-raycast-reconciled-source-mac-package'
const expectedRepo = '/Users/taowang/projects/tockteam'
const maxFileBytes = 128 * 1024 * 1024
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function regularBytes(file, label) {
  const before = lstatSync(file)
  assert.equal(before.isSymbolicLink(), false, `${label} must not be a symlink`)
  assert.equal(before.isFile(), true, `${label} must be a regular file`)
  assert(before.size <= maxFileBytes, `${label} exceeds 128 MiB`)
  const fd = openSync(file, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, before.dev); assert.equal(opened.ino, before.ino)
    const bytes = readFileSync(fd)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev); assert.equal(after.ino, opened.ino)
    assert.equal(after.size, opened.size)
    return bytes
  } finally { closeSync(fd) }
}

function safeRelative(value, label) {
  assert.equal(typeof value, 'string', `${label} must be a string`)
  assert(value.length > 0 && !path.isAbsolute(value), `${label} must be relative`)
  assert(!value.includes('\\') && !value.includes('\0'), `${label} contains a forbidden separator`)
  const parts = value.split('/')
  assert(parts.every(part => part && part !== '.' && part !== '..'), `${label} contains an unsafe path segment`)
  assert.equal(path.posix.normalize(value), value, `${label} must be normalized POSIX syntax`)
  return parts
}

function checkRepoRelative(repo, relative, label) {
  const parts = safeRelative(relative, label)
  let current = repo
  for (let index = 0; index < parts.length; index += 1) {
    current = path.join(current, parts[index])
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, `${label} path contains a symlink`)
    if (index < parts.length - 1) assert.equal(stat.isDirectory(), true, `${label} parent is not a directory`)
    else assert.equal(stat.isFile(), true, `${label} must be a regular file`)
  }
  return current
}

function checkAbsoluteFile(file, label) {
  assert(path.isAbsolute(file), `${label} sourcePath must be absolute`)
  const stat = lstatSync(file)
  assert.equal(stat.isSymbolicLink(), false, `${label} sourcePath must not be a symlink`)
  assert.equal(stat.isFile(), true, `${label} sourcePath must be a regular file`)
  return file
}

function validatePin(row, label) {
  assert(row && typeof row === 'object' && !Array.isArray(row), `${label} must be an object`)
  assert(Number.isSafeInteger(row.bytes) && row.bytes >= 0 && row.bytes <= maxFileBytes, `${label} has invalid bytes`)
  assert.match(row.sha256, /^[0-9a-f]{64}$/u, `${label} has invalid SHA-256`)
}

function readAndCheck(file, row, label) {
  validatePin(row, label)
  const bytes = regularBytes(file, label)
  assert.equal(bytes.length, row.bytes, `${label} byte count mismatch`)
  assert.equal(sha(bytes), row.sha256, `${label} SHA-256 mismatch`)
  return bytes
}

function assertNoSymlinkDirectoryTree(directory, stopAt) {
  const relative = path.relative(stopAt, directory)
  assert(!relative.startsWith('..') && !path.isAbsolute(relative), 'directory escapes report parent')
  let current = stopAt
  const rootStat = lstatSync(current)
  assert.equal(rootStat.isSymbolicLink(), false, 'report parent must not be a symlink')
  assert.equal(rootStat.isDirectory(), true, 'report parent must be a directory')
  for (const part of relative.split(path.sep).filter(Boolean)) {
    current = path.join(current, part)
    const stat = lstatSync(current)
    assert.equal(stat.isSymbolicLink(), false, 'report path contains a symlink')
    assert.equal(stat.isDirectory(), true, 'report path parent must be a directory')
  }
}

function enumerateFiles(root, prefix = '') {
  const result = []
  for (const name of readdirSync(path.join(root, prefix))) {
    const relative = prefix ? `${prefix}/${name}` : name
    const absolute = path.join(root, relative)
    const stat = lstatSync(absolute)
    assert.equal(stat.isSymbolicLink(), false, `output contains symlink: ${relative}`)
    if (stat.isDirectory()) result.push(...enumerateFiles(root, relative))
    else {
      assert.equal(stat.isFile(), true, `output contains non-regular entry: ${relative}`)
      result.push(relative)
    }
  }
  return result
}

const configPath = process.argv[2]
assert(configPath && path.isAbsolute(configPath), 'Pass the absolute Root-authored assembly config path')
const configRaw = regularBytes(configPath, 'assembly config')
const config = JSON.parse(configRaw.toString('utf8'))
assert.equal(config.version, 1)
assert(path.isAbsolute(config.repo))
assert.equal(path.resolve(config.repo), expectedRepo, 'repo root is fixed by task')
assert.equal(path.resolve(config.reportBase), path.join(path.resolve(config.repo), destinationRelative), 'destination is fixed by task')
assert.match(config.sourceHead, /^[0-9a-f]{40}$/u)
assert.match(config.executionHead, /^[0-9a-f]{40}$/u)
assert.match(config.sourceBuildHead, /^[0-9a-f]{40}$/u)
assert(Array.isArray(config.artifacts) && Array.isArray(config.sources) && Array.isArray(config.references))
assert(config.counts && typeof config.counts === 'object' && !Array.isArray(config.counts))
assert(config.flags && typeof config.flags === 'object' && !Array.isArray(config.flags))

const repoStat = lstatSync(config.repo)
assert.equal(repoStat.isSymbolicLink(), false, 'repo root must not be a symlink')
assert.equal(repoStat.isDirectory(), true, 'repo root must be a directory')
const reportParent = path.dirname(config.reportBase)
assertNoSymlinkDirectoryTree(reportParent, config.repo)
assert.throws(() => lstatSync(config.reportBase), error => error?.code === 'ENOENT', 'report destination already exists')

const artifactPaths = new Set()
const sourcePathPins = new Map()
const artifactInputs = []
for (const [index, row] of config.artifacts.entries()) {
  const parts = safeRelative(row.path, `artifact[${index}].path`)
  assert(row.path !== 'checks.json', 'checks.json is generated by this assembler')
  assert(!artifactPaths.has(row.path), `duplicate artifact destination ${row.path}`)
  artifactPaths.add(row.path)
  validatePin(row, `artifact[${index}]`)
  const source = checkAbsoluteFile(row.sourcePath, `artifact[${index}]`)
  const bytes = readAndCheck(source, row, `artifact source ${row.path}`)
  sourcePathPins.set(source, { bytes: row.bytes, sha256: row.sha256, label: `artifact source ${row.path}` })
  artifactInputs.push({ row, source, bytes, parts })
}
assert(artifactInputs.length > 0, 'at least one artifact is required')

function validateRepoRows(rows, label) {
  const seen = new Set()
  const checked = []
  for (const [index, row] of rows.entries()) {
    const relative = row.path
    safeRelative(relative, `${label}[${index}].path`)
    assert(!seen.has(relative), `${label} contains duplicate path ${relative}`)
    seen.add(relative)
    const absolute = checkRepoRelative(config.repo, relative, `${label} ${relative}`)
    const bytes = readAndCheck(absolute, row, `${label} ${relative}`)
    sourcePathPins.set(absolute, { bytes: row.bytes, sha256: row.sha256, label: `${label} ${relative}` })
    checked.push({ ...row, path: relative, absolute, contents: bytes })
  }
  return checked
}
const sources = validateRepoRows(config.sources, 'source pin')
const references = validateRepoRows(config.references, 'reference pin')
assert.equal(sources.length, 1057, 'expected the complete 1057-row source pin set')

for (const relative of artifactPaths) {
  const parts = relative.split('/')
  for (let end = 1; end < parts.length; end += 1) {
    const parent = parts.slice(0, end).join('/')
    assert(!artifactPaths.has(parent), `artifact file/directory collision: ${parent}`)
    assert.notEqual(parent, 'checks.json', 'artifact collides with checks.json')
  }
  assert(!relative.startsWith('checks.json/'), 'artifact collides with checks.json')
}

// Complete every input check before creating the report directory.
assert.throws(() => lstatSync(config.reportBase), error => error?.code === 'ENOENT', 'report destination appeared during preflight')
assertNoSymlinkDirectoryTree(reportParent, config.repo)

mkdirSync(config.reportBase, { mode: 0o700 })
for (const item of artifactInputs) {
  const target = path.join(config.reportBase, ...item.parts)
  const parent = path.dirname(target)
  const relativeParent = path.relative(config.reportBase, parent)
  assert(!relativeParent.startsWith('..') && !path.isAbsolute(relativeParent), 'artifact target escapes report root')
  if (relativeParent) mkdirSync(parent, { recursive: true, mode: 0o700 })
  copyFileSync(item.source, target, 1 /* COPYFILE_EXCL */)
  const copied = regularBytes(target, `copied artifact ${item.row.path}`)
  assert.equal(copied.length, item.row.bytes)
  assert.equal(sha(copied), item.row.sha256)
}

const checks = {
  schemaVersion: 1,
  report: destinationRelative,
  sourceHead: config.sourceHead,
  executionHead: config.executionHead,
  sourceBuildHead: config.sourceBuildHead,
  artifacts: artifactInputs.map(({ row }) => ({ path: row.path, bytes: row.bytes, sha256: row.sha256, originalPath: row.sourcePath })),
  sources: sources.map(({ path: relative, bytes, sha256: digest }) => ({ path: relative, bytes, sha256: digest })),
  references: references.map(({ path: relative, bytes, sha256: digest }) => ({ path: relative, bytes, sha256: digest })),
  counts: config.counts,
  flags: config.flags,
  checksSidecar: false,
}
const checksBytes = Buffer.from(`${JSON.stringify(checks, null, 2)}\n`)
const checksFd = openSync(path.join(config.reportBase, 'checks.json'), 'wx', 0o600)
try { writeFileSync(checksFd, checksBytes) } finally { closeSync(checksFd) }

const expectedOutputPaths = [...artifactPaths, 'checks.json'].sort()
const actualOutputPaths = enumerateFiles(config.reportBase).sort()
assert.deepEqual(actualOutputPaths, expectedOutputPaths, 'report output file set differs from manifest')
for (const item of artifactInputs) {
  const copied = regularBytes(path.join(config.reportBase, item.row.path), `final artifact ${item.row.path}`)
  assert.equal(copied.length, item.row.bytes); assert.equal(sha(copied), item.row.sha256)
}
assert.deepEqual(JSON.parse(regularBytes(path.join(config.reportBase, 'checks.json'), 'checks.json').toString('utf8')), checks)
for (const [file, pin] of sourcePathPins) readAndCheck(file, pin, `${pin.label} final reread`)
assertNoSymlinkDirectoryTree(config.reportBase, config.repo)
process.stdout.write(`${JSON.stringify({ reportBase: config.reportBase, artifacts: artifactInputs.length, sources: sources.length, references: references.length, outputFiles: actualOutputPaths.length, checksBytes: checksBytes.length, checksSha256: sha(checksBytes) })}\n`)
