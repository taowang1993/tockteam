import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const repository = resolve(import.meta.dirname, '../..')
process.chdir(repository)
const sourcePath = 'scripts/models-settings-default.mjs'
const testPath = 'tests/models-settings-default.test.ts'
const originalRevision = 'a7212e340222bda962962c29b862d7abbddb0671'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const currentSource = readFileSync(sourcePath)
const currentTest = readFileSync(testPath)
const originalSource = execFileSync('git', ['show', `${originalRevision}:${sourcePath}`])
const temporary = mkdtempSync(join(tmpdir(), 'tocktutor-model-reveal-parent.noindex-'))
const report = {
  createdAt: new Date().toISOString(), reviewer: '/root',
  command: '.stage/node-runtime/bin/node .beads/reports/2026-10-20-tocktutor-model-reveal-reproduce.mjs',
  node: { version: process.version, executable: process.execPath },
  sourceRevision: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
  originalRevision, originalSourceSha256: hash(originalSource), currentSourceSha256: hash(currentSource), testSha256: hash(currentTest),
  cases: [],
  limitations: ['Identical current regression tests run against original/current adapters in disposable copied trees. Dependencies are read through existing links; no package installation or staging occurs.', 'Actual adapted pinned ProviderEditor uses React/JSDOM with fake key descriptions/reveals. No native credentials, browser, Electron, real Profile or product build.'],
}
try {
  for (const [name, source, expectedCode] of [['original', originalSource, 1], ['current', currentSource, 0]]) {
    const root = join(temporary, name)
    mkdirSync(join(root, 'scripts'), { recursive: true })
    mkdirSync(join(root, 'tests'))
    copyFileSync('package.json', join(root, 'package.json'))
    copyFileSync('scripts/stage-dsh.mjs', join(root, 'scripts/stage-dsh.mjs'))
    writeFileSync(join(root, sourcePath), source)
    writeFileSync(join(root, testPath), currentTest)
    for (const path of ['node_modules', 'plugins', 'nix']) symlinkSync(join(repository, path), join(root, path), 'dir')
    const child = spawn(process.execPath, ['--test', '--test-concurrency=1', testPath], { cwd: root, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', bytes => { output += bytes })
    child.stderr.on('data', bytes => { output += bytes })
    const result = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', (code, signal) => resolve({ code, signal })) })
    let remaining = ''
    try { remaining = execFileSync('ps', ['-g', String(child.pid), '-o', 'pid=,ppid=,pgid=,stat=,comm='], { encoding: 'utf8' }).trim() }
    catch (error) { if (error.status !== 1) throw error }
    report.cases.push({ name, rootPid: child.pid, pgid: child.pid, result, cleanup: { verified: remaining === '', remaining }, output })
    assert.equal(remaining, '', `${name} process group remains`)
    assert.equal(result.code, expectedCode, `${name} regression exit`)
    assert.match(output, /tests 9/u)
    if (name === 'original') assert.match(output, /new reference is not blocked by the old reveal/u)
    else assert.match(output, /pass 9/u)
  }
  assert.equal(hash(readFileSync(sourcePath)), report.currentSourceSha256)
  assert.equal(hash(readFileSync(testPath)), report.testSha256)
  report.inputHashesUnchanged = true
  report.passed = true
} finally {
  rmSync(temporary, { recursive: true, force: true })
  report.temporaryRemoved = true
  writeFileSync('.beads/reports/2026-10-20-tocktutor-model-reveal-parent-reproduction.json', JSON.stringify(report, null, 2) + '\n')
}
console.log(JSON.stringify({ passed: report.passed, node: report.node.version, cases: report.cases.map(({ name, rootPid, result, cleanup }) => ({ name, rootPid, result, cleanup })), temporaryRemoved: report.temporaryRemoved }))
