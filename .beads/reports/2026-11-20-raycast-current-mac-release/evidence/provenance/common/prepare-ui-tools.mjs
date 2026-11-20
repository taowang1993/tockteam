import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { dirname, join } from 'node:path'

const work = import.meta.dirname
const workStat = fs.lstatSync(work)
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode'].map(key => [key, stat[key]]))
const assertWork = () => {
  assert.equal(fs.realpathSync(work), work)
  assert.deepEqual(identity(fs.lstatSync(work)), identity(workStat))
  assert.equal(workStat.uid, process.getuid()); assert.equal(workStat.mode & 0o777, 0o700)
}
assertWork()
const worker = fs.readFileSync(join(work, 'ui-proof-worker.mjs'), 'utf8')
const manifestPath = key => worker.split('\n').find(line => line.startsWith(`const ${key} = `)).split("'")[1]
const manifests = [manifestPath('PLAYWRIGHT'), manifestPath('PLAYWRIGHT_CORE')]
const roots = manifests.map(dirname)
for (const root of roots) assert.equal(fs.realpathSync(root), root)
const coreAlias = join(dirname(roots[0]), 'playwright-core')
assert.equal(fs.realpathSync(coreAlias), roots[1])
const entries = new Map(), visited = new Set()
let totalBytes = 0
const inside = path => roots.some(root => path === root || path.startsWith(root + '/'))
const id = stat => ['dev', 'ino', 'uid', 'gid', 'mode', 'size', 'mtimeNs', 'ctimeNs', 'nlink'].map(key => String(stat[key]))
function visit(path) {
  assert.ok(entries.size < 10000)
  assert.ok(path.length < 4096)
  assert.ok(path === coreAlias || inside(path))
  const before = fs.lstatSync(path, { bigint: true })
  const row = { path, mode: Number(before.mode) }
  if (before.isSymbolicLink()) {
    row.kind = 'symlink'; row.target = fs.readlinkSync(path)
    entries.set(path, row)
    const target = fs.realpathSync(path)
    assert.ok(inside(target), 'UI dependency link escaped the exact package roots')
    visit(target)
    return
  }
  assert.equal(fs.realpathSync(path), path)
  if (visited.has(path)) return
  visited.add(path)
  if (before.isDirectory()) {
    row.kind = 'directory'; row.children = fs.readdirSync(path).sort()
    entries.set(path, row)
    for (const name of row.children) visit(join(path, name))
  } else {
    assert.ok(before.isFile() && before.size <= 64n * 1024n * 1024n)
    const fd = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW)
    try {
      assert.deepEqual(id(fs.fstatSync(fd, { bigint: true })), id(before))
      const hash = createHash('sha256'), buffer = Buffer.alloc(Math.max(1, Math.min(1024 * 1024, Number(before.size))))
      let offset = 0
      while (offset < Number(before.size)) {
        const count = fs.readSync(fd, buffer, 0, Math.min(buffer.length, Number(before.size) - offset), offset)
        assert.ok(count > 0); hash.update(buffer.subarray(0, count)); offset += count
      }
      assert.equal(fs.readSync(fd, buffer, 0, 1, offset), 0)
      assert.deepEqual(id(fs.fstatSync(fd, { bigint: true })), id(before))
      assert.deepEqual(id(fs.lstatSync(path, { bigint: true })), id(before))
      row.kind = 'file'; row.bytes = offset; row.sha256 = hash.digest('hex')
      totalBytes += offset; assert.ok(totalBytes < 512 * 1024 * 1024)
      entries.set(path, row)
    } finally { fs.closeSync(fd) }
  }
}
for (const root of roots) visit(root)
visit(coreAlias)
for (const path of manifests) assert.ok(entries.has(path))
const value = { schema: 'owned-current-ui-tools/v1', head: '6f6d359f45be8876dc6f5ba6a8cb0dff32e1f8b5', roots, coreAlias,
  entries: [...entries.values()].sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0) }
const bytes = Buffer.from(JSON.stringify(value) + '\n')
assert.ok(bytes.length < 32 * 1024 * 1024)
assertWork()
const fd = fs.openSync(join(work, 'ui-tools.json'), 'wx', 0o600)
try { assertWork(); fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); assertWork() } finally { fs.closeSync(fd) }
console.log(JSON.stringify({ entries: entries.size, sourceBytes: totalBytes, manifestBytes: bytes.length,
  sha256: createHash('sha256').update(bytes).digest('hex'), packageCodeExecuted: false }))
