import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const record = name => JSON.parse(readFileSync(new URL(name, import.meta.url)))
const { revision, shared, bundle, preparation, reads } = record('record.json')
const roots = process.argv.slice(2)
const sha = data => hash('sha256', data)
const digest = /^[0-9a-f]{64}$/
assert.ok(roots.length === 0 || roots.length === 2, 'Provide both private run directories in order, or neither')
assert.equal(revision, '8f08822b0e39f788e4592f4941e964574a4e5c54')
assert.equal(Object.keys(shared.inputs).length, 4)
for (const [path, expected] of Object.entries(shared.inputs)) {
  assert.match(path, /^src\/user-raycast-[a-z-]+\.(m|h|ts)$/)
  const bytes = execFileSync('git', ['show', revision + ':' + path], { cwd: import.meta.dirname })
  assert.equal(sha(bytes), expected)
}
const { post } = record('../2026-12-19-raycast-finder-budget/record.json')
assert.equal(shared.inputs['src/user-raycast-finder-selection.h'], post.header)
assert.equal(shared.inputs['src/user-raycast-applications.m'], post.timing.original)
for (const value of [bundle, shared.archive, shared.helper, shared.fixtureCode, shared.actionDriver]) {
  assert.match(value, digest)
}

assert.deepEqual(preparation.map(p => p.started), [false, true])
for (const { cleanup } of [...preparation, ...reads]) {
  assert.equal(cleanup.installationAndProfile, 2)
  assert.ok(cleanup.buildRemoved && cleanup.verifiedIdle)
  assert.match(cleanup.teardown, digest)
  assert.match(cleanup.removal, digest)
}

assert.deepEqual(reads.map(r => r.files), [4, 24])
assert.deepEqual(reads.map(r => r.finderRows), [null, 24])
assert.notEqual(reads[0].appPid, reads[1].appPid)
assert.notEqual(reads[0].captures.result, reads[1].captures.result)
for (const [index, row] of reads.entries()) {
  const { files, elapsedMs, actionMs, events, launcher, secondOpening, captures, tests } = row
  assert.equal(row.result, 'matched')
  assert.ok(Number.isSafeInteger(elapsedMs) && elapsedMs > 0 && actionMs >= elapsedMs)
  assert.deepEqual(events.map(e => e.role), ['extension', 'helper'])
  assert.ok(events[0].offsetMs < 0 && events[1].offsetMs >= 0 && events[1].offsetMs <= actionMs)
  assert.equal(new Set([row.appPid, ...events.map(e => e.pid)]).size, 3)
  assert.equal(launcher.route, 'dist/launcher.html')
  assert.deepEqual(launcher.state, {
    geometry: [1512, 949, 2], visible: true, focused: true, colorScheme: 'dark',
    skin: null, bodySkin: null, node: 'undefined', ready: true,
  })
  assert.deepEqual(launcher.pixels, [3024, 1898])
  assert.deepEqual(launcher.errors, [])
  for (const key of ['finder', 'search', 'action', 'reading', 'result']) assert.match(captures[key], digest)
  assert.equal(row.runnerExit, 1)
  assert.deepEqual(secondOpening, {
    files: reads[1 - index].files, finderRows: index === 0 ? null : 4,
    captureSize: [750, 475], actionInvoked: false,
  })
  const evidence = {
    'fixture.mjs': shared.fixtureCode, 'driver.mjs': shared.actionDriver, 'arm.json': row.driver,
    'live/check.log': row.log, 'live/placement-finder.json': row.placement,
    'live/helper-finder.jsonl': row.processLog, ['live/sdk-' + files + '.json']: row.sdkRecord,
    'live/cleanup.json': row.cleanup.teardown, 'build/removed.json': row.cleanup.removal,
  }
  for (const [name, count] of [['build/focused', 37], ['offline2/sdk', 5], ['delayed/slow', 5]]) {
    assert.equal(tests[name].passed, count)
    evidence[name + '.log'] = tests[name].log
  }
  for (const [key, expected] of Object.entries(captures)) {
    const name = key === 'finder' ? 'samples' : key
    evidence['live/' + name + '-' + files + '.png'] = expected
  }
  for (const [path, expected] of Object.entries(evidence)) {
    assert.match(expected, digest)
    if (roots.length) assert.equal(sha(readFileSync(join(roots[index], path))), expected, path)
  }
  if (roots.length) {
    const saved = JSON.parse(readFileSync(join(roots[index], 'live/sdk-' + files + '.json')))
    assert.equal(saved.result, row.result)
    assert.equal(saved.n, files)
    assert.equal(saved.sdkElapsedMs, elapsedMs)
    assert.equal(saved.reportedAt - saved.invokedAt, actionMs)
    assert.equal(saved.host, row.appPid)
    assert.deepEqual(saved.events.map(e => ({ role: e.role, pid: e.pid, offsetMs: e.ms - saved.invokedAt })), events)
    for (const key of ['search', 'action', 'reading', 'result']) assert.equal(saved.shots[key], captures[key])
  }
  console.log(files + ' files matched in ' + elapsedMs + ' ms. Second action skipped after capture size changed.')
}
console.log(roots.length ? 'Verified saved records and private evidence.' : 'Verified saved records only.')
