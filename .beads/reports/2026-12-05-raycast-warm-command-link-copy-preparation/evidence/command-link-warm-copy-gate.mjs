import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { assertWarmColdResult, assertWarmOnlyApproval, coldPrerequisite, readMacScreenLocked, warmOnlyApprovalAnswer, warmStartRefusal } from './command-link-admission-after-warm-copy.mjs'

const sha = bytes => hash('sha256', bytes)
const present = path => lstatSync(path, { throwIfNoEntry: false }) !== undefined
const digest = /^[a-f0-9]{64}$/u

export function assertWarmRunDirectory(path) {
  assert.equal(dirname(path), import.meta.dirname)
  assert.match(basename(path), /^(?:paired-session|warm-copy-rehearsal)-[a-zA-Z0-9]+$/u)
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
  assert.equal(realpathSync(path), path)
  return path
}

export function readWarmRecord(path, expected, maximum = 16_384) {
  assert.equal(realpathSync(path), path)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const before = fstatSync(fd, { bigint: true })
    assert.ok(before.isFile() && before.uid === BigInt(process.getuid()) && before.nlink === 1n)
    assert.ok((before.mode & 0o7777n) === 0o600n && before.size > 0n && before.size <= BigInt(maximum))
    const bytes = readFileSync(fd)
    const after = fstatSync(fd, { bigint: true })
    const current = lstatSync(path, { bigint: true })
    for (const key of ['dev','ino','size','mode','uid','nlink','mtimeNs','ctimeNs']) {
      assert.equal(after[key], before[key])
      assert.equal(current[key], before[key])
    }
    const sha256 = sha(bytes)
    if (expected !== undefined) assert.equal(sha256, expected)
    return { value: JSON.parse(bytes), reference: { path, sha256 } }
  } finally {
    closeSync(fd)
  }
}

export function writeWarmRecord(path, value) {
  assert.equal(realpathSync(dirname(path)), dirname(path))
  const bytes = Buffer.from(JSON.stringify(value, null, 2) + '\n')
  const pending = path + '.next'
  assert.equal(present(path), false)
  writeFileSync(pending, bytes, { flag: 'wx', mode: 0o600, flush: true })
  assert.equal(present(path), false)
  renameSync(pending, path)
  return { path, sha256: sha(bytes) }
}

export function createWarmCopyGate(path, expected) {
  assert.match(expected, digest)
  const runRoot = assertWarmRunDirectory(dirname(path))
  assert.equal(path, join(runRoot, 'warm-copy-control.json'))
  const control = readWarmRecord(path, expected).value
  assert.equal(control.schema, 'tockteam-command-link-warm-copy-control/v1')
  assert.match(control.product, /^[a-f0-9]{40}$/u)
  assert.ok(control.package.path.startsWith('/private/var/tmp/'))
  assert.match(control.package.sha256, digest)
  const rehearsal = control.mode === 'rehearsal'
  assert.equal(rehearsal, basename(runRoot).startsWith('warm-copy-rehearsal-'))
  assert.ok(rehearsal || control.mode === 'live')
  const approvalPath = join(runRoot, 'foreground-warm-approval.json')
  const releasePath = join(runRoot, 'warm-launch-approval.json')
  const cancelPath = join(runRoot, 'warm-copy-cancel.json')
  const readyPath = join(runRoot, 'ready-for-warm-approval.json')
  const verifyCold = () => {
    const binding = coldPrerequisite(control.coldPrepared, control.product)
    assert.equal(dirname(dirname(binding.prepared.path)), join(import.meta.dirname, 'cold-current/runs'))
    assert.equal(control.coldResult.path, binding.resultPath)
    const saved = readWarmRecord(binding.resultPath, control.coldResult.sha256, 8 * 1024 * 1024).value
    assertWarmColdResult(binding, saved)
    assert.equal(present(dirname(dirname(dirname(saved.target.path)))), false, 'The closed-app installation still exists')
    return join(dirname(binding.resultPath), 'warm-launch.started.json')
  }
  const marker = rehearsal ? undefined : verifyCold()
  if (rehearsal) assert.deepEqual([control.coldPrepared, control.coldResult], [null, null])
  if (marker) assert.equal(present(marker), false, 'The running-app launch was already admitted')
  assert.ok(!present(approvalPath) && !present(releasePath), 'Warm approval must follow signed-copy readiness')
  let readiness, humanApproval, release, admitted = false
  const cancelled = () => {
    if (!present(cancelPath)) return false
    assert.deepEqual(readWarmRecord(cancelPath).value, {
      schema: 'tockteam-command-link-warm-copy-cancel/v1', controlSha256: expected,
    })
    return true
  }
  const recheck = ({ locked = readMacScreenLocked(), now = Date.now() } = {}) => {
    assert.ok(!rehearsal && readiness && humanApproval, 'The running-app check needs current approval')
    assert.equal(cancelled(), false, 'The running-app check was cancelled')
    assert.deepEqual(readWarmRecord(readyPath, readiness.reference.sha256).value, readiness.value)
    assert.deepEqual(readWarmRecord(approvalPath, humanApproval.reference.sha256).value, humanApproval.value)
    assert.deepEqual(readWarmRecord(releasePath, release.reference.sha256).value, release.value)
    const ready = readiness.value
    const reply = humanApproval.value
    assertWarmOnlyApproval(reply, readiness.reference.sha256, control.coldResult, ready.readyAt, now, ready)
    assert.equal(warmStartRefusal({ ...reply, readyAt: ready.readyAt }, locked, now), null, 'The Mac locked before the running-app check')
    assert.equal(verifyCold(), marker)
  }
  return {
    control,
    async waitForApproval(installation, signal) {
      assert.equal(readiness, undefined)
      assert.ok(!present(approvalPath) && !present(releasePath), 'Warm approval must follow signed-copy readiness')
      assert.deepEqual(installation.package, control.package)
      assert.match(installation.asarSha256, digest)
      assert.match(installation.bundleSha256, digest)
      assert.equal(installation.app, join(installation.root, 'Applications/TockTeam Desktop.app'))
      assert.equal(realpathSync(installation.app), installation.app)
      const now = Date.now()
      const value = {
        schema: 'tockteam-command-link-warm-copy-ready/v1', product: control.product, mode: control.mode,
        control: { path, sha256: expected }, coldPrepared: control.coldPrepared, coldResult: control.coldResult,
        installation, approvalPath, answer: warmOnlyApprovalAnswer, readyAt: now, signedCopyValidatedAt: now,
        signedCopyValidated: true, appLaunched: false, linkSent: false,
      }
      readiness = { value, reference: writeWarmRecord(readyPath, value) }
      if (rehearsal) return { outcome: 'rehearsed', ready: readiness.reference }
      try {
        const until = performance.now() + 250_000
        while (performance.now() < until) {
          signal.throwIfAborted()
          assert.equal(cancelled(), false, 'The running-app check was cancelled')
          if (present(releasePath)) {
            release = readWarmRecord(releasePath)
            humanApproval = readWarmRecord(approvalPath)
            assert.deepEqual(release.value, {
              schema: 'tockteam-command-link-warm-launch-release/v1', ready: readiness.reference,
              approval: humanApproval.reference,
            })
            recheck()
            return { outcome: 'approved', ready: readiness.reference, approval: humanApproval.reference }
          }
          await delay(200, undefined, { signal })
        }
        throw Error('The running-app approval timed out')
      } catch (error) {
        signal.throwIfAborted()
        return { outcome: 'refused', ready: readiness.reference, reason: String(error.message).slice(0, 512) }
      }
    },
    admitLaunch() {
      assert.equal(admitted, false)
      recheck()
      const ready = readiness.value.installation
      const asar = join(ready.app, 'Contents/Resources/app.asar')
      assert.equal(sha(readFileSync(asar)), ready.asarSha256, 'The installed signed archive changed after readiness')
      recheck()
      writeFileSync(marker, JSON.stringify({
        schema: 'tockteam-warm-command-link-launch/v2', config: control.config,
        coldResult: control.coldResult, ready: readiness.reference, approval: humanApproval.reference,
        started: Date.now(),
      }) + '\n', { flag: 'wx', mode: 0o600, flush: true })
      admitted = true
    },
    assertDeliveryAllowed() {
      assert.equal(admitted, true)
      recheck()
    },
  }
}
