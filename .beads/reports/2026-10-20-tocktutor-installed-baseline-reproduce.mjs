import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

process.chdir(resolve(import.meta.dirname, '../..'))
const workflowPath = '.github/workflows/tocklauncher-installed.yml'
const helperPath = 'scripts/check-installed-baseline-run.mjs'
const testPath = 'tests/installed-baseline-run.test.mjs'
const baseRevision = '7654da64'
const before = execFileSync('git', ['show', `${baseRevision}:${workflowPath}`], { encoding: 'utf8' })
const after = readFileSync(workflowPath, 'utf8')
const helper = readFileSync(helperPath), test = readFileSync(testPath)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const root = mkdtempSync(join(tmpdir(), 'tocktutor-installed-baseline-reproduction-'))
const results = []
try {
  for (const [path, bytes] of [[helperPath, helper], [testPath, test]]) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), bytes)
  }
  mkdirSync(dirname(join(root, workflowPath)), { recursive: true })
  for (const [name, workflow] of [['before', before], ['after', after]]) {
    writeFileSync(join(root, workflowPath), workflow)
    const result = spawnSync(process.execPath, ['--test', join(root, testPath)], {
      cwd: root, encoding: 'utf8', timeout: 15000, detached: true,
    })
    let remaining = ''
    try {
      remaining = execFileSync('/bin/ps', ['-g', String(result.pid), '-o', 'pid=,ppid=,pgid=,lstart=,command='], { encoding: 'utf8' }).trim()
    } catch (error) { if (error.status !== 1) throw error }
    assert.equal(remaining, '')
    results.push({ name, pid: result.pid, exitCode: result.status, stdout: result.stdout, stderr: result.stderr, workflowSha256: sha(workflow), cleanup: { remaining } })
  }
  assert.equal(results[0].exitCode, 1)
  assert.match(results[0].stdout, /pull request run should fail validation/)
  assert.equal(results[1].exitCode, 0)
  assert.match(results[1].stdout, /pass 3/)
} finally { rmSync(root, { recursive: true, force: true }) }
const report = {
  createdAt: new Date().toISOString(), reviewer: '/root', baseRevision,
  command: '.stage/node-runtime/bin/node .beads/reports/2026-10-20-tocktutor-installed-baseline-reproduce.mjs',
  helper: { path: helperPath, sha256: sha(helper) }, test: { path: testPath, sha256: sha(test) }, results,
  method: 'Run identical current fake-gh tests/helper against copied pinned original and current workflow shell. The helper exists for both snapshots, so behavioral RED cannot arise from a missing import.',
  cleanup: { temporaryCopiesAndMarkerArtifactsRemoved: true, processGroupsGone: true },
  limitations: ['No live GitHub operation, downloaded package, dpkg/sudo, installer, app, browser or native helper. Maintainer selection remains necessary; branch trust is unchanged.'],
}
writeFileSync('.beads/reports/2026-10-20-tocktutor-installed-baseline-parent-reproduction.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(results.map(({ name, pid, exitCode }) => ({ name, pid, exitCode }))))
