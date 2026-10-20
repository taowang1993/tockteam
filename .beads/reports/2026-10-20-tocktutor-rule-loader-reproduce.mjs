import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

process.chdir(resolve(import.meta.dirname, '../..'))
const baseRevision = '7654da64'
const sourcePath = '.codex/hooks/rules.mjs', testPath = '.codex/hooks/rules.test.mjs'
const before = execFileSync('git', ['show', `${baseRevision}:${sourcePath}`], { encoding: 'utf8' })
const after = readFileSync(sourcePath, 'utf8'), test = readFileSync(testPath, 'utf8')
const hash = text => createHash('sha256').update(text).digest('hex')
const root = mkdtempSync(join(tmpdir(), 'tocktutor-rule-loader-reproduction-'))
const results = []
try {
  for (const [name, source] of [['before', before], ['after', after]]) {
    writeFileSync(join(root, 'rules.mjs'), source)
    writeFileSync(join(root, 'rules.test.mjs'), test)
    const result = spawnSync(process.execPath, ['--test', join(root, 'rules.test.mjs')], {
      encoding: 'utf8', timeout: 10000, detached: true,
    })
    let remaining = ''
    try {
      remaining = execFileSync('/bin/ps', ['-g', String(result.pid), '-o', 'pid=,ppid=,pgid=,lstart=,command='], { encoding: 'utf8' }).trim()
    } catch (error) { if (error.status !== 1) throw error }
    assert.equal(remaining, '')
    results.push({ name, pid: result.pid, exitCode: result.status, stdout: result.stdout, stderr: result.stderr, sourceSha256: hash(source), cleanup: { groupRemaining: remaining } })
  }
  assert.equal(results[0].exitCode, 1)
  assert.match(results[0].stdout, /fail 2/)
  assert.equal(results[1].exitCode, 0)
  assert.match(results[1].stdout, /pass 6/)
} finally { rmSync(root, { recursive: true, force: true }) }
const report = {
  createdAt: new Date().toISOString(), reviewer: '/root', baseRevision, sourcePath, testPath,
  command: '.stage/node-runtime/bin/node .beads/reports/2026-10-20-tocktutor-rule-loader-reproduce.mjs',
  testSha256: hash(test), results,
  cleanup: { temporaryCopiesRemoved: true, noLiveHookStateWritten: true },
  limitations: ['Verifies the repository hook public process and classifier; does not prove a particular Codex host installed or enabled the hook configuration.'],
}
writeFileSync('.beads/reports/2026-10-20-tocktutor-rule-loader-parent-reproduction.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(results.map(({ name, pid, exitCode, cleanup }) => ({ name, pid, exitCode, cleanup }))))
