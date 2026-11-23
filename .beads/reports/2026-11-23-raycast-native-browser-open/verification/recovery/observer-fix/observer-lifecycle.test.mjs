import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawnSync } from 'node:child_process'
import { constants, chmodSync, closeSync, lstatSync, mkdtempSync, openSync, realpathSync, readdirSync, rmSync, writeSync, fsyncSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const THIS_DIR = dirname(fileURLToPath(import.meta.url))
const CASE_SCRIPT = join(THIS_DIR, 'observer-lifecycle.case.mjs')
const selectedFixture = process.env.TOCKTEAM_OBSERVER_FIXTURE ?? 'new'
assert.ok(['old', 'new'].includes(selectedFixture), 'TOCKTEAM_OBSERVER_FIXTURE must be old or new')

function runScenario(scenario) {
  const runRoot = mkdtempSync('/private/tmp/tockteam-owned-http-open.noindex-')
  chmodSync(runRoot, 0o700)
  assert.match(runRoot, /^\/private\/tmp\/tockteam-owned-http-open\.noindex-[A-Za-z0-9]{6}$/u)
  const rootBefore = lstatSync(runRoot)
  assert.ok(rootBefore.isDirectory() && !rootBefore.isSymbolicLink())
  if (typeof process.getuid === 'function') assert.equal(rootBefore.uid, process.getuid())
  assert.equal(rootBefore.mode & 0o777, 0o700)
  assert.equal(realpathSync(runRoot), runRoot)

  let result
  try {
    result = spawnSync(process.execPath, [CASE_SCRIPT, selectedFixture, scenario, runRoot], {
      encoding: 'utf8',
      timeout: 15_000,
      env: process.env,
    })
  } finally {
    const rootAfter = lstatSync(runRoot)
    assert.ok(rootAfter.isDirectory() && !rootAfter.isSymbolicLink())
    for (const key of ['dev', 'ino', 'uid']) assert.equal(rootAfter[key], rootBefore[key])
    assert.equal(rootAfter.mode & 0o777, 0o700)
    assert.equal(realpathSync(runRoot), runRoot)
    const profile = join(runRoot, 'profile')
    try {
      const profileStat = lstatSync(profile)
      assert.ok(profileStat.isDirectory() && !profileStat.isSymbolicLink())
      if (typeof process.getuid === 'function') assert.equal(profileStat.uid, process.getuid())
      assert.equal(profileStat.mode & 0o777, 0o700)
      assert.equal(realpathSync(profile), profile)
      assert.deepEqual(readdirSync(profile), [], 'the lifecycle test must not create callback receipts')
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error
    }
    rmSync(runRoot, { recursive: true })
  }
  return result
}

function assertSuccessfulCase(result, scenario) {
  assert.ifError(result.error)
  assert.equal(result.status, 0, `scenario=${scenario}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`)
  const lines = result.stdout.trim().split('\n')
  assert.equal(lines.length, 1)
  const report = JSON.parse(lines[0])
  assert.equal(report.mode, 'new')
  assert.equal(report.scenario, scenario)
  assert.equal(report.snapshot.serverState, 'closed')
  assert.equal(report.snapshot.closed, true)
  assert.equal(report.snapshot.ledgerClosed, true)
}

function persistOldControlDiagnostic(result) {
  const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`
  const match = output.match(/ReferenceError: closedAt is not defined/u)
  const record = {
    schema: 'owned-http-open-observer-red-control/v1',
    fixture: 'frozen-original',
    childExitStatus: result.status,
    childSignal: result.signal,
    childSpawnError: result.error?.code ?? null,
    referenceErrorMatched: match !== null,
    matchedDiagnostic: match?.[0] ?? null,
  }
  const bytes = Buffer.from(`${JSON.stringify(record)}\n`)
  assert.ok(bytes.length <= 512)
  const parent = lstatSync(THIS_DIR)
  assert.ok(parent.isDirectory() && !parent.isSymbolicLink())
  if (typeof process.getuid === 'function') assert.equal(parent.uid, process.getuid())
  assert.equal(parent.mode & 0o777, 0o700)
  assert.equal(realpathSync(THIS_DIR), THIS_DIR)
  const suffix = randomBytes(6).toString('hex')
  const path = join(THIS_DIR, `old-control-${process.pid}-${suffix}.json`)
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try {
    let offset = 0
    while (offset < bytes.length) offset += writeSync(fd, bytes, offset, bytes.length - offset)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  return { path, record }
}

if (selectedFixture === 'old') {
  test('frozen observer is a red control for the close timestamp regression', () => {
    const result = runScenario('complete')
    const diagnostic = persistOldControlDiagnostic(result)
    assert.ifError(result.error)
    assert.notEqual(result.status, 0)
    assert.equal(diagnostic.record.referenceErrorMatched, true)
    assert.equal(diagnostic.record.matchedDiagnostic, 'ReferenceError: closedAt is not defined')
  })
} else {
  test('ordered Detail then legacy requests complete and report actual server closure', () => {
    assertSuccessfulCase(runScenario('complete'), 'complete')
  })

  test('early cancellation closes once and rejects later connections', () => {
    assertSuccessfulCase(runScenario('cancel'), 'cancel')
  })

  test('deadline outcome closes the listener and remains idempotent', () => {
    assertSuccessfulCase(runScenario('deadline'), 'deadline')
  })
}
