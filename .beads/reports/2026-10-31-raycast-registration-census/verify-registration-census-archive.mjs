import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const root = join(repo, '.beads/reports/2026-10-31-raycast-registration-census')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function read(base, path) {
  assert.ok(path && !path.startsWith('/') && !path.includes('\\') && path.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = base
  for (const part of path.split('/')) { current = join(current, part); assert.equal(lstatSync(current).isSymbolicLink(), false) }
  assert.ok(lstatSync(current).isFile()); return readFileSync(current)
}
const checks = JSON.parse(read(root, 'checks.json'))
assert.equal(checks.sourceHead, '0588a131298e166cbbac51f36b8e08c6439d7517')
const paths = new Set()
for (const row of checks.artifacts) {
  assert.equal(paths.has(row.path), false); paths.add(row.path)
  const bytes = read(root, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
assert.deepEqual(readdirSync(root).sort(), [...paths, 'checks.json'].sort())
for (const row of checks.sources) {
  const bytes = read(repo, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
assert.deepEqual(read(repo, '.beads/reports/2026-10-31-raycast-registration-census.md'), read(root, 'report.md'))
const before = JSON.parse(read(root, 'before.json')), after = JSON.parse(read(root, 'after.json'))
assert.equal(before.length, 13); assert.deepEqual(after, before)
for (const row of checks.sources) assert.equal(before.find(item => item.path === row.path)?.sha256, row.sha256)
const old = read(root, 'red-helper.mjs').toString('utf8')
assert.equal(sha(Buffer.from(old)), '1b1bf3722d49a7d6d8c938061ecf9e6dbee7cee0a8abcf0fba0bdafd84631981')
const marker = '  children.set(child, state)\n'
assert.equal(old.split(marker).length - 1, 1)
assert.equal(read(repo, 'scripts/trusted-raycast-process.mjs').toString('utf8'), old.replace(marker, marker + '  mutation++\n'))
const red = read(root, 'red.tap').toString('utf8'), green = read(root, 'green.tap').toString('utf8'), final = read(root, 'final.tap').toString('utf8')
for (const line of ['# tests 1', '# pass 0', '# fail 1']) assert.ok(red.split('\n').includes(line))
assert.ok(red.includes("signal: 'SIGTERM'")); assert.ok(red.includes('pid: 42001'))
for (const line of ['# tests 1', '# pass 1', '# fail 0']) assert.ok(green.split('\n').includes(line))
assert.deepEqual([...final.matchAll(/# tests (\d+)/g)].map(match => Number(match[1])), [17, 6, 2])
assert.deepEqual([...final.matchAll(/# pass (\d+)/g)].map(match => Number(match[1])), [17, 6, 2])
for (const name of ['fail', 'cancelled', 'skipped']) assert.deepEqual([...final.matchAll(new RegExp(`# ${name} (\\d+)`, 'g'))].map(match => Number(match[1])), [0, 0, 0])
assert.equal(read(root, 'typecheck.log').length, 0)
const execution = JSON.parse(read(root, 'execution.json'))
assert.equal(execution.red.toolReturn.exit_code, 1); assert.equal(execution.green.toolReturn.exit_code, 0)
assert.equal(execution.final.result.value.exit_code, 0); assert.equal(execution.typecheck.terminal.exit_code, 0)
assert.equal(execution.whitespace.result.value.exit_code, 0)
assert.deepEqual(checks.requirementEnvelope, { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, fullGoalComplete: false })
console.log(JSON.stringify({ passed: true, artifacts: paths.size, sourcePins: checks.sources.length, frozenRows: 13, outerTests: 2, innerVmTests: 23, readsSavedFilesOnly: true }))
