import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const node = join(root, '.stage/node-runtime/bin/node')
const original = execFileSync('git', ['show', 'a7212e340222bda962962c29b862d7abbddb0671:tests/launcher-os-trash.test.ts'], { cwd: root, encoding: 'utf8' })
const current = await readFile(join(root, 'tests/launcher-os-trash.test.ts'), 'utf8')
const privateRoot = await mkdtemp(join(tmpdir(), 'tocktutor-trash-parent-'))
const results = []
let removed = false
try {
  for (const [label, source] of [['original', original], ['current', current]]) {
    const fixtureRoot = await mkdtemp(join(privateRoot, `${label}-fixtures-`))
    let copied = source.slice(0, source.indexOf("\ntest('", source.indexOf("test('") + 1))
      .replace("import { tmpdir } from 'node:os'", `const tmpdir = () => ${JSON.stringify(fixtureRoot)}`)
      .replace("import { emptyLauncherLinuxTrash } from '../src/launcher-os-process.ts'", "async function emptyLauncherLinuxTrash() { throw new Error('parent injected failure') }")
      .replace("{ skip: process.platform !== 'linux' }, ", '')
    assert.ok(copied.includes('parent injected failure') && !copied.includes("../src/launcher-os-process.ts"))
    const file = join(privateRoot, `${label}.test.mjs`)
    await writeFile(file, copied)
    const args = ['--test', '--test-timeout=2000', file]
    const run = spawnSync(node, args, { cwd: privateRoot, encoding: 'utf8', timeout: 5000, detached: true })
    assert.equal(run.error, undefined)
    try { process.kill(-run.pid, 'SIGKILL') } catch (error) { if (error.code !== 'ESRCH') throw error }
    const census = execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,command='], { encoding: 'utf8' })
      .split('\n').filter(line => Number(line.trim().split(/\s+/)[2]) === run.pid)
    const leftovers = await readdir(fixtureRoot)
    results.push({ label, command: [node, ...args], sourceSha256: createHash('sha256').update(source).digest('hex'), exitCode: run.status, rootPidAndProcessGroup: run.pid, processGroupAfterCleanup: census, fixtureCount: leftovers.length, stdout: run.stdout, stderr: run.stderr })
    assert.equal(run.status, 1)
    assert.equal(census.length, 0)
    assert.equal(leftovers.length, label === 'original' ? 1 : 0)
  }
} finally {
  await rm(privateRoot, { recursive: true, force: true })
  removed = true
}
const report = { reviewer: '/root', revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim(), nodeVersion: execFileSync(node, ['--version'], { encoding: 'utf8' }).trim(), fixtureRootRemoved: removed, results, limitation: 'Only the first test is copied and unskipped; trash implementation replaced by injected throw. Both expected failures verify cleanup, not native Linux trash behavior.' }
await writeFile(join(import.meta.dirname, '2026-10-20-tocktutor-trash-fixture-parent-reproduction.json'), `${JSON.stringify(report, null, 2)}\n`)
process.stdout.write(JSON.stringify({ results: results.map(({ label, exitCode, fixtureCount, rootPidAndProcessGroup, processGroupAfterCleanup }) => ({ label, exitCode, fixtureCount, rootPidAndProcessGroup, processGroupAfterCleanup })), fixtureRootRemoved: removed }))
