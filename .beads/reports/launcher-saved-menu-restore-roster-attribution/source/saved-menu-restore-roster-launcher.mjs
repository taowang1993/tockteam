import assert from 'node:assert/strict'
import { lstatSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { checkedFile } from './saved-menu-snapshot-custody-prepare.mjs'

function check(pin, retain = false) {
  const file = checkedFile(pin.path, pin.bytes, retain)
  assert.equal(file.bytes, pin.bytes)
  assert.equal(file.sha256, pin.sha256)
  assert.deepEqual(file.identity, pin.identity)
  return file.content
}

export async function launchRestoreRoster({ scopePin, reviewPin, git, saveNew }) {
  const scope = JSON.parse(check(scopePin, true))
  const review = JSON.parse(check(reviewPin, true))
  assert.equal(review.decision, 'GO')
  assert.deepEqual(review.scope, scopePin)
  assert.equal(review.head, scope.head)
  assert.equal(scope.launcher.path, fileURLToPath(import.meta.url))
  assert.equal(process.cwd(), scope.cwd)
  assert.equal(git(['rev-parse', 'HEAD']).toString().trim(), scope.head)
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).length, 0)
  assert.equal(dirname(reviewPin.path), scope.cwd)
  assert.equal(reviewPin.path, join(scope.cwd, scope.output.reviewRecord))
  for (const pin of [scope.node, scope.launcher, scope.supervisor]) check(pin)

  const { launchRecord, terminalRecord, stdoutParts, stderrParts } = scope.output
  const outputs = [launchRecord, terminalRecord, ...stdoutParts, ...stderrParts]
  assert.equal(new Set(outputs).size, outputs.length)
  for (const leaf of outputs) {
    assert.match(leaf, /^saved-menu-restore-roster-[a-z0-9-]+\.(?:ndjson|json)$/u)
    assert.throws(() => lstatSync(join(scope.cwd, leaf)), { code: 'ENOENT' })
  }
  const groups = new Map([[launchRecord, 'launch'], [terminalRecord, 'terminal'],
    ...stdoutParts.map(leaf => [leaf, 'stdout']), ...stderrParts.map(leaf => [leaf, 'stderr'])])
  const limits = { launch: scope.output.recordMaxBytes, terminal: scope.output.recordMaxBytes,
    stdout: scope.output.stdoutMaxBytes, stderr: scope.output.stderrMaxBytes }
  assert.ok(reviewPin.bytes <= scope.output.recordMaxBytes)
  let aggregate = reviewPin.bytes
  const used = { launch: 0, terminal: 0, stdout: 0, stderr: 0 }, written = new Set()
  function saveEvidence(leaf, content) {
    const kind = groups.get(leaf), size = Buffer.byteLength(content)
    assert.ok(kind && !written.has(leaf), 'Output is outside its admitted evidence set')
    if (kind === 'stdout' || kind === 'stderr') assert.ok(size <= scope.output.partMaxBytes)
    assert.ok(used[kind] + size <= limits[kind])
    assert.ok(aggregate + size <= scope.output.aggregateMaxBytes)
    const result = saveNew(leaf, content)
    written.add(leaf); used[kind] += size; aggregate += size
    return result
  }
  const claim = saveEvidence(launchRecord, JSON.stringify({
    schema: 'saved-menu-restore-roster-launch/v1', scope: scopePin, review: reviewPin,
    launcher: scope.launcher, supervisor: scope.supervisor, head: scope.head, supervisorPid: process.pid,
    argv: scope.args, exactChildRelease: scope.release, startedAt: new Date().toISOString(), wholeGoalComplete: false,
  }, null, 2) + '\n')
  console.log(JSON.stringify({ event: 'launch-claimed', claim }))
  const { superviseRestoreRoster } = await import(pathToFileURL(scope.supervisor.path).href)
  return superviseRestoreRoster({ scopePin, reviewPin, git, saveNew: saveEvidence })
}
