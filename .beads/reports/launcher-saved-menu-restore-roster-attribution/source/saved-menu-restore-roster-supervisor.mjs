import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, readlinkSync, readdirSync, realpathSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { StringDecoder } from 'node:string_decoder'
import { pathToFileURL } from 'node:url'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'

const digest = data => createHash('sha256').update(data).digest('hex')
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const missing = path => assert.throws(() => lstatSync(path), { code: 'ENOENT' })
const importFile = path => import(pathToFileURL(path).href)

function check(pin, retain = false) {
  const actual = checkedFile(pin.path, pin.bytes, retain)
  assert.equal(actual.bytes, pin.bytes, pin.path)
  assert.equal(actual.sha256, pin.sha256, pin.path)
  assert.deepEqual(actual.identity, pin.identity, pin.path)
  return actual.content
}

function childIdentity(child, command) {
  assert.ok(Number.isSafeInteger(child.pid) && child.pid > 1 && child.pid !== process.pid)
  let raw
  try {
    raw = execFileSync('/bin/ps', ['-ww', '-p', String(child.pid), '-o', 'pid=,ppid=,uid=,lstart=,command='], {
      encoding: 'utf8', timeout: 5000, maxBuffer: 16384, env: { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' },
    })
  } catch (error) { if (error.status === 1) return null; throw error }
  const match = /^(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+([^\n]+)$/u.exec(raw.trim())
  assert.ok(match, 'Cannot parse fresh attribution child identity')
  const actor = { pid: Number(match[1]), ppid: Number(match[2]), uid: Number(match[3]), startedAt: match[4], command: match[5] }
  assert.equal(actor.pid, child.pid)
  assert.equal(actor.ppid, process.pid)
  assert.equal(actor.uid, process.getuid())
  assert.equal(actor.command, command)
  return { ...actor, rawSha256: digest(raw) }
}

function saveStream(name, content, saveNew) {
  const parts = []
  for (let offset = 0; offset < content.length; offset += 60000) {
    const part = content.subarray(offset, offset + 60000)
    parts.push(saveNew(`saved-menu-restore-roster-${name}-01-part-${parts.length + 1}.ndjson`, part))
  }
  return { bytes: content.length, sha256: digest(content), parts }
}

export async function superviseRestoreRoster({ scopePin, reviewPin, git, saveNew }) {
  const scope = JSON.parse(check(scopePin, true)), review = JSON.parse(check(reviewPin, true))
  assert.equal(scope.schema, 'saved-menu-restore-roster-scope/v1')
  assert.equal(review.decision, 'GO')
  assert.deepEqual(review.scope, scopePin)
  assert.equal(review.head, scope.head)
  assert.equal(process.execPath, scope.node.path)
  assert.deepEqual(process.execArgv, ['--input-type=module'])
  assert.equal(process.cwd(), scope.cwd)
  assert.deepEqual({ ...process.env }, scope.env)
  assert.deepEqual(scope.args, [scope.driver.path])
  const installed = JSON.parse(check(scope.closure.installed, true))
  const archived = JSON.parse(check(scope.closure.original, true))
  const roots = parent => readdirSync(parent.path).filter(name => new RegExp(scope.fixture.pattern, 'u').test(name)).sort()
  const rootParents = [scope.cacheDirectory, scope.workDirectory]
  const rootState = () => rootParents.map(roots)
  function verifyInputs() {
    for (const pin of [scopePin, reviewPin, scope.node, scope.driver, scope.supervisor, ...scope.inputs,
      scope.closure.original, scope.closure.installed, scope.closure.edges, scope.closure.ast, ...installed.pins]) check(pin)
    for (const alias of installed.aliases) {
      const stat = lstatSync(alias.path, { bigint: true })
      assert.ok(stat.isSymbolicLink())
      assert.deepEqual(identity(stat), alias.identity)
      assert.equal(readlinkSync(alias.path), alias.link)
      assert.equal(realpathSync(alias.path), alias.targetRoot)
      for (const path of alias.missingEarlier) missing(path)
    }
    for (const folder of archived.packageDirectories) {
      const stat = lstatSync(folder.path, { bigint: true })
      assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
      assert.equal(realpathSync(folder.path), folder.path)
      assert.deepEqual(identity(stat), folder.identity)
    }
    for (const path of scope.closure.missingPackages) missing(path)
    for (const parent of rootParents) assert.deepEqual(directoryPin(parent.path), parent)
    assert.equal(git(['rev-parse', 'HEAD']).toString().trim(), scope.head)
    assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).length, 0)
  }

  verifyInputs()
  assert.deepEqual(rootState(), scope.fixture.preexisting)
  const [{ createSnapshotResourceBoundary }, { readSnapshotSystemResources }, { assessRestoreRosterSamples }] = await Promise.all(
    ['saved-menu-snapshot-resources.mjs', 'saved-menu-snapshot-system-sampler.mjs', 'saved-menu-restore-roster-assess.mjs']
      .map(name => importFile(join(scope.cwd, name))),
  )
  const resource = createSnapshotResourceBoundary({ readResources: () => {
    const sample = readSnapshotSystemResources(scope.cacheDirectory.path)
    assert.deepEqual(sample.failures, [])
    return sample.values
  } })
  resource.check('before-spawn')

  const errors = [], signals = []
  const output = { stdout: [], stderr: [] }, lengths = { stdout: 0, stderr: 0 }
  const started = performance.now(), decoder = new StringDecoder('utf8')
  let actor, exit, close, released = false, pending = '', resourceProgress = 0
  let stopping = false, setupTimer, hardStopTimer, overallTimer
  const command = `${scope.node.path} ${scope.driver.path}`
  const child = spawn(scope.node.path, scope.args, { cwd: scope.cwd, env: scope.env,
    stdio: ['pipe', 'pipe', 'pipe'], shell: false, detached: false })
  function stop(signal) {
    if (exit || close || !actor) return
    try {
      const observed = childIdentity(child, command)
      if (!observed) return
      assert.deepEqual(observed, actor)
      signals.push({ signal, sent: child.kill(signal), elapsedMs: performance.now() - started })
    } catch (error) { errors.push(`Signal ${signal}: ${String(error).slice(0, 1000)}`) }
  }
  function fail(reason) {
    if (errors.length < 16) errors.push(String(reason).slice(0, 1000))
    if (stopping) return
    stopping = true
    if (!released) child.stdin.destroy()
    stop('SIGTERM')
    hardStopTimer = setTimeout(() => stop('SIGKILL'), scope.timeout.graceMs)
  }
  const terminate = () => fail('Supervisor received SIGTERM')
  const interrupt = () => fail('Supervisor received SIGINT')
  function progress(line) {
    const record = JSON.parse(line)
    const { event } = record
    if (event === 'sample-start') clearTimeout(setupTimer)
    if (event === 'resource' && record.sample.stage === 'setup-work') {
      if (++resourceProgress % 8 === 0) console.log(JSON.stringify({ event: 'setup-progress', resourceChecks: resourceProgress }))
      return
    }
    if (['seed-progress', 'created', 'sealed', 'sample-start', 'removed', 'failure'].includes(event)) console.log(line)
    if (event === 'sample') console.log(JSON.stringify({ event, round: record.round, comparator: record.comparator,
      buttons: record.restoredButtons, wallMs: record.wallMs, maxEventLoopGapMs: record.maxEventLoopGapMs }))
  }
  function append(stream, chunk) {
    const cap = scope.output[stream + 'MaxBytes']
    const available = cap - lengths[stream]
    if (available > 0) output[stream].push(chunk.subarray(0, available))
    lengths[stream] += chunk.length
    if (lengths[stream] > cap) { fail(`${stream} exceeded its admitted byte cap`); return }
    if (stream !== 'stdout') return
    try {
      pending += decoder.write(chunk)
      for (let newline = pending.indexOf('\n'); newline !== -1; newline = pending.indexOf('\n')) {
        progress(pending.slice(0, newline))
        pending = pending.slice(newline + 1)
      }
    } catch (error) { fail(error) }
  }

  process.on('SIGTERM', terminate)
  process.on('SIGINT', interrupt)
  setupTimer = setTimeout(() => fail('Supervisor setup deadline exceeded'), scope.timeout.setupMs)
  overallTimer = setTimeout(() => fail('Supervisor overall deadline exceeded'), scope.timeout.overallMs)
  child.stdout.on('data', chunk => append('stdout', chunk))
  child.stderr.on('data', chunk => append('stderr', chunk))
  for (const stream of [child.stdin, child.stdout, child.stderr]) stream.on('error', fail)
  child.once('error', fail)
  child.once('exit', (code, signal) => { exit = { code, signal } })
  child.once('spawn', () => {
    try {
      actor = childIdentity(child, command)
      assert.ok(actor, 'Missing fresh child before release')
      if (stopping) return
      child.stdin.end(scope.release)
      released = true
      console.log(JSON.stringify({ event: 'released', pid: actor.pid }))
    } catch (error) { fail(error) }
  })
  await new Promise(resolve => child.once('close', (code, signal) => { close = { code, signal }; resolve() }))
  clearTimeout(setupTimer)
  clearTimeout(overallTimer)
  clearTimeout(hardStopTimer)
  process.off('SIGTERM', terminate)
  process.off('SIGINT', interrupt)

  const stdout = Buffer.concat(output.stdout), stderr = Buffer.concat(output.stderr)
  const logs = { stdout: saveStream('stdout', stdout, saveNew), stderr: saveStream('stderr', stderr, saveNew) }
  let accepted = false, summary = null, fixtures = null, validationError = null
  try {
    verifyInputs()
    resource.check('after-close')
    assert.deepEqual(exit, { code: 0, signal: null })
    assert.deepEqual(close, exit)
    assert.ok(actor && released)
    assert.deepEqual(errors, [])
    assert.deepEqual(signals, [])
    assert.equal(stderr.length, 0)
    assert.equal(stdout.length, lengths.stdout)
    assert.equal(pending + decoder.end(), '')
    const records = stdout.toString('utf8').trimEnd().split('\n').map(line => JSON.parse(line))
    const byEvent = event => records.filter(row => row.event === event)
    assert.deepEqual(byEvent('failure'), [])
    const created = byEvent('created'), removed = byEvent('removed')
    assert.deepEqual(created.map(row => row.role), ['roster', 'probe-1', 'probe-2', 'probe-3'])
    assert.deepEqual(removed.map(row => row.path), created.map(row => row.path))
    assert.equal(new Set(created.map(row => row.path)).size, 4)
    for (const [index, row] of created.entries()) {
      assert.equal(dirname(row.path), index === 0 ? scope.cacheDirectory.path : scope.workDirectory.path)
      assert.match(basename(row.path), new RegExp(scope.fixture.pattern, 'u'))
      assert.equal(row.identity.path, row.path)
      assert.equal(removed[index].verifiedIdentity, true)
      assert.equal(removed[index].verifiedContents, true)
      assert.equal(removed[index].removed, true)
      missing(row.path)
    }
    assert.deepEqual(rootState(), scope.fixture.preexisting)
    const sealed = byEvent('sealed')
    assert.equal(sealed.length, 1)
    assert.equal(sealed[0].path, created[0].path)
    assert.equal(sealed[0].receiptSha256, removed[0].inventorySha256)
    for (const key of ['files', 'directories', 'bytes', 'symlinks']) assert.equal(sealed[0].totals[key], removed[0][key])
    const completion = byEvent('complete'), samples = byEvent('sample')
    assert.equal(completion.length, 1)
    assert.equal(completion[0], records.at(-1))
    assert.equal(completion[0].samples, 6)
    assert.equal(completion[0].resourceCount, byEvent('resource').length)
    assert.ok(byEvent('resource').every(row => row.sample.passed))
    assert.ok(completion[0].deadline.passed)
    assert.deepEqual(completion[0].result, assessRestoreRosterSamples(samples))
    summary = completion[0]
    fixtures = { created, removed, sealed: sealed[0] }
    accepted = true
  } catch (error) { validationError = String(error).slice(0, 3000) }
  const result = { schema: 'saved-menu-restore-roster-supervisor-result/v1', scope: scopePin, review: reviewPin,
    accepted, validationError, actor, released, exit, close, signals, errors, durationMs: performance.now() - started,
    logs, fixtures, summary, parentResources: resource.snapshots(), remainingFixtureNames: rootState(), wholeGoalComplete: false }
  const receipt = saveNew('saved-menu-restore-roster-supervisor-result-01.json', JSON.stringify(result, null, 2) + '\n')
  console.log(JSON.stringify({ event: 'supervisor-terminal', receipt, accepted, exit, close, validationError,
    remainingFixtureNames: result.remainingFixtureNames, medians: summary?.result.medians }))
  assert.equal(accepted, true)
  return receipt
}
