import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { access, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const reportRoot = dirname(fileURLToPath(import.meta.url))
const originalPath = join(reportRoot, '2026-10-20-tocktutor-trash-fixture-original.test.ts')
const currentPath = join(repoRoot, 'tests/launcher-os-trash.test.ts')
const outputPath = join(reportRoot, '2026-10-20-tocktutor-trash-fixture-repro.json')
const phase = process.argv[2]
assert.ok(phase === 'before-fix' || phase === 'after-fix')

const originalSource = await readFile(originalPath, 'utf8')
const currentSource = await readFile(currentPath, 'utf8')
const privateRoot = await mkdtemp(join(tmpdir(), 'tockteam-trash-fixture-repro-'))
const results = []
const testNamePattern = '^Linux trash deletion is bounded, home-derived, and no-follow$'

function privateSource(source) {
  const withPrivateTmp = source.replace("import { tmpdir } from 'node:os'", "const tmpdir = () => process.env.TRASH_TEST_TMPDIR")
  const withoutSkipOption = withPrivateTmp.replace(
    "test('Linux trash deletion is bounded, home-derived, and no-follow', { skip: process.platform !== 'linux' }, async () => {",
    "test('Linux trash deletion is bounded, home-derived, and no-follow', async () => {",
  )
  const withFirstUnskipped = withoutSkipOption.replace(
    "test('Linux trash deletion is bounded, home-derived, and no-follow', { skip: process.platform !== 'linux' }, async t => {",
    "test('Linux trash deletion is bounded, home-derived, and no-follow', async t => {",
  )
  assert.notEqual(withFirstUnskipped, withPrivateTmp, 'only the first Linux trash test must be unskipped in the private copy')
  const withInjectedFailure = withFirstUnskipped.replace(
    "import { emptyLauncherLinuxTrash } from '../src/launcher-os-process.ts'",
    "async function emptyLauncherLinuxTrash() { throw new Error('injected cleanup repro failure') }",
  )
  assert.notEqual(withPrivateTmp, source, 'private temp-root redirect must be applied')
  assert.notEqual(withInjectedFailure, withFirstUnskipped, 'trash operation must be replaced by injected failure')
  return withInjectedFailure
}

async function runCase(label, source) {
  const caseRoot = join(privateRoot, label)
  const fixtureRoot = join(caseRoot, 'fixtures')
  await mkdir(fixtureRoot, { recursive: true })
  const testPath = join(caseRoot, 'trash-fixture.test.mjs')
  await writeFile(testPath, privateSource(source), 'utf8')
  const command = [process.execPath, '--test', `--test-name-pattern=${testNamePattern}`, testPath]
  const result = spawnSync(command[0], command.slice(1), {
    cwd: repoRoot,
    encoding: 'utf8',
    env: { ...process.env, TRASH_TEST_TMPDIR: fixtureRoot },
  })
  assert.equal(result.error, undefined, `node test runner failed to start: ${result.error}`)
  const leftovers = await readdir(fixtureRoot)
  let childAlive = false
  if (typeof result.pid === 'number') {
    try { process.kill(result.pid, 0); childAlive = true } catch (error) {
      if (error?.code !== 'ESRCH') throw error
    }
  }
  results.push({
    label,
    command,
    exitCode: result.status,
    pid: result.pid ?? null,
    detachedProcessGroup: false,
    childProcessAliveAfterWait: childAlive,
    testsRunSummary: (result.stdout.match(/[ℹ#]\s*(?:tests|pass|fail|skipped)\s+\d+/gu) ?? []).map(line => line.trim()),
    stdout: result.stdout,
    stderr: result.stderr,
    fixtureDirectoryNamesAfterTest: leftovers,
    fixtureDirectoryCountAfterTest: leftovers.length,
  })
}

try {
  if (phase === 'before-fix') {
    await runCase('original-before-fix', originalSource)
  } else {
    const previous = JSON.parse(await readFile(outputPath, 'utf8'))
    await runCase('original-after-fix', originalSource)
    await runCase('current-after-fix', currentSource)
    const baseline = previous.phases.find(entry => entry.phase === 'before-fix')
    assert.ok(baseline, 'before-fix baseline evidence must already exist')
    const checks = {
      baselineOriginalFailedAndLeftOneFixture: baseline.results[0]?.exitCode === 1 && baseline.results[0]?.fixtureDirectoryCountAfterTest === 1,
      postFixOriginalFailedAndLeftOneFixture: results[0]?.exitCode === 1 && results[0]?.fixtureDirectoryCountAfterTest === 1,
      fixedCurrentFailedAndLeftNoFixtures: results[1]?.exitCode === 1 && results[1]?.fixtureDirectoryCountAfterTest === 0,
    }
    previous.phases.push({ phase, results, checks, baselineComparison: 'Same injected first-test failure; original snapshot leaves one private fixture and current test cleanup leaves none.' })
    await rm(privateRoot, { recursive: true, force: true })
    await access(privateRoot).then(() => { throw new Error('private repro root still exists') }, error => { if (error?.code !== 'ENOENT') throw error })
    previous.privateRootRemoved = true
    previous.privateRootPath = privateRoot
    await writeFile(outputPath, `${JSON.stringify(previous, null, 2)}\n`, 'utf8')
    process.stdout.write(JSON.stringify(previous.phases.at(-1), null, 2))
    assert.ok(checks.baselineOriginalFailedAndLeftOneFixture, 'baseline original test should fail and leak one fixture')
    assert.ok(checks.postFixOriginalFailedAndLeftOneFixture, 'post-fix original test should still fail and leak one fixture')
    assert.ok(checks.fixedCurrentFailedAndLeftNoFixtures, 'fixed current test should fail but leave no fixtures')
    process.exitCode = 0
  }
  if (phase === 'before-fix') {
    const record = {
      nodeVersion: process.version,
      platform: process.platform,
      repoRevision: 'a7212e340222bda962962c29b862d7abbddb0671',
      testPath: 'tests/launcher-os-trash.test.ts',
      originalSnapshotPath: '.beads/reports/2026-10-20-tocktutor-trash-fixture-original.test.ts',
      changedPrivateCopyOnly: ['tmpdir import redirects to TRASH_TEST_TMPDIR', 'emptyLauncherLinuxTrash import replaced by injected throw'],
      testNamePattern,
      phases: [{ phase, results }],
      privateRootPath: privateRoot,
      privateRootRemoved: false,
    }
    await writeFile(outputPath, `${JSON.stringify(record, null, 2)}\n`, 'utf8')
    process.stdout.write(JSON.stringify(results[0], null, 2))
    assert.equal(results[0]?.exitCode, 1, 'injected failure should make original test fail')
    assert.equal(results[0]?.fixtureDirectoryCountAfterTest, 1, 'original test should leave the private fixture')
  }
} finally {
  if (phase === 'before-fix') {
    // Keep fixture evidence until its exact directory names are recorded above; remove the private sandbox after writing the report.
    await rm(privateRoot, { recursive: true, force: true })
    try {
      const record = JSON.parse(await readFile(outputPath, 'utf8'))
      record.privateRootRemoved = true
      await writeFile(outputPath, `${JSON.stringify(record, null, 2)}\n`, 'utf8')
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
  } else {
    await rm(privateRoot, { recursive: true, force: true })
  }
}
