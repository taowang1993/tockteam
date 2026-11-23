import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, realpathSync, lstatSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { get } from 'node:http'

const THIS_DIR = dirname(fileURLToPath(import.meta.url))
const FIXTURES = Object.freeze({
  old: Object.freeze({
    path: join(THIS_DIR, '..', '..', 'fixture-draft', 'owned-http-open-followup-fixture.mjs'),
    sha256: 'c563b0ee93b66657fb6ba32d5bba60a0d3969d07643e871bac81bbd3cf00aeb1',
  }),
  new: Object.freeze({
    path: join(THIS_DIR, 'owned-http-open-followup-fixture.mjs'),
    sha256: 'cdefacb19626d764f60c8e4ce257470195a89c73368ecfb6b74f7052a733d9c5',
  }),
})

function assertPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  if (typeof process.getuid === 'function') assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(realpathSync(path), path)
}

function request(target) {
  const url = new URL(target)
  assert.equal(url.protocol, 'http:')
  assert.equal(url.hostname, '127.0.0.1')
  return new Promise((resolve, reject) => {
    const req = get(url, { agent: false, timeout: 3_000 }, response => {
      const chunks = []
      let size = 0
      response.on('data', chunk => {
        size += chunk.length
        if (size > 2_048) req.destroy(new Error('loopback response exceeded 2 KiB'))
        else chunks.push(chunk)
      })
      response.once('error', reject)
      response.once('end', () => resolve({
        statusCode: response.statusCode,
        headers: response.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      }))
    })
    req.once('timeout', () => req.destroy(new Error('loopback request timed out')))
    req.once('error', reject)
  })
}

const mode = process.argv[2]
const scenario = process.argv[3]
const runRoot = process.argv[4]
assert.ok(Object.hasOwn(FIXTURES, mode), 'select fixture mode old or new')
assert.ok(['complete', 'cancel', 'deadline'].includes(scenario), 'select a known lifecycle scenario')
assert.match(runRoot, /^\/private\/tmp\/tockteam-owned-http-open\.noindex-[A-Za-z0-9]{6}$/u)
assertPrivateDirectory(runRoot)

const selected = FIXTURES[mode]
assert.equal(realpathSync(selected.path), selected.path)
const fixtureBytes = readFileSync(selected.path)
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'), selected.sha256, `${mode} fixture pin changed`)
const fixture = await import(pathToFileURL(selected.path).href)
const callbackParent = join(runRoot, 'profile')
mkdirSync(callbackParent, { mode: 0o700 })
assertPrivateDirectory(callbackParent)
const callbackReceiptPath = join(callbackParent, 'legacy-callback.json')

let observer
try {
  const deadlineMs = scenario === 'deadline' ? 1_000 : 10_000
  observer = await fixture.startOwnedHttpOpenFollowupObserver({ deadlineMs })
  const generated = fixture.ownedHttpOpenFixtureFiles({
    origin: observer.origin,
    nonce: observer.nonce,
    callbackReceiptPath,
  })
  assert.deepEqual(generated.targets, observer.targets)
  assert.deepEqual([...generated.files.keys()].sort(), ['package.json', 'show.js'])
  const manifest = JSON.parse(generated.files.get('package.json').toString('utf8'))
  assert.deepEqual(manifest.commands, [{ name: 'show', title: 'Owned HTTP Open Proof', mode: 'view' }])
  const extensionSource = generated.files.get('show.js').toString('utf8')
  assert.match(extensionSource, /target:targets\.detail/u)
  assert.match(extensionSource, /OpenAction/u)
  assert.match(extensionSource, /onOpen:legacyCallback/u)
  assert.match(extensionSource, /original!==targets\.legacy/u)

  const initiallyActive = observer.snapshot()
  if (mode === 'old') {
    for (const key of ['serverState', 'ledgerClosed', 'ledgerClosedAt', 'serverClosedAt']) {
      assert.equal(Object.hasOwn(initiallyActive, key), false, `old snapshot unexpectedly has ${key}`)
    }
  } else {
    assert.equal(initiallyActive.serverState, 'active')
    assert.equal(initiallyActive.closed, false)
    assert.equal(initiallyActive.ledgerClosed, false)
  }

  if (scenario === 'complete') {
    const detail = await request(generated.targets.detail)
    assert.equal(detail.statusCode, 200)
    assert.equal(detail.headers['x-content-type-options'], 'nosniff')
    assert.match(detail.body, /Owned Loopback Receipt/u)
    assert.deepEqual(observer.snapshot().accepted.map(({ route }) => route), ['detail-link'])

    const legacy = await request(generated.targets.legacy)
    assert.equal(legacy.statusCode, 200)
    assert.equal(legacy.headers['x-content-type-options'], 'nosniff')
    assert.match(legacy.body, /Owned Loopback Receipt/u)
    assert.deepEqual(observer.snapshot().accepted.map(({ route }) => route), ['detail-link', 'legacy-open'])

    assert.deepEqual(await observer.completion, { complete: true, reason: 'all-routes-received' })
    const beforeClose = observer.snapshot()
    if (mode === 'old') {
      for (const key of ['serverState', 'ledgerClosed', 'ledgerClosedAt', 'serverClosedAt']) {
        assert.equal(Object.hasOwn(beforeClose, key), false, `old snapshot unexpectedly has ${key}`)
      }
    } else {
      assert.equal(beforeClose.serverState, 'active')
      assert.equal(beforeClose.closed, false)
      assert.equal(beforeClose.ledgerClosed, false)
    }

    const firstClose = observer.close('completion-test')
    if (mode === 'old') {
      await firstClose
      assert.fail('the frozen observer unexpectedly closed without the known ReferenceError')
    }
    const secondClose = observer.close('ignored-second-close')
    const duringClose = observer.snapshot()
    assert.ok(['closing', 'closed'].includes(duringClose.serverState))
    if (duringClose.serverState === 'closing') {
      assert.equal(duringClose.closed, false)
      assert.equal(duringClose.ledgerClosed, true)
    }
    const [first, second] = await Promise.all([firstClose, secondClose])
    assert.equal(first.serverState, 'closed')
    assert.equal(first.closed, true)
    assert.equal(first.ledgerClosed, true)
    assert.equal(first.closeReason, 'all-routes-received')
    assert.match(first.serverClosedAt, /^\d{4}-\d\d-\d\dT/u)
    assert.equal(second.serverClosedAt, first.serverClosedAt)
    assert.equal(second.closeReason, first.closeReason)
  } else if (scenario === 'cancel') {
    const firstClose = observer.close('cancelled-before-routes')
    const secondClose = observer.close('ignored-second-close')
    const duringClose = observer.snapshot()
    assert.ok(['closing', 'closed'].includes(duringClose.serverState))
    if (duringClose.serverState === 'closing') {
      assert.equal(duringClose.closed, false)
      assert.equal(duringClose.ledgerClosed, true)
    }
    const [first, second] = await Promise.all([firstClose, secondClose])
    assert.deepEqual(await observer.completion, { complete: false, reason: 'cancelled-before-routes' })
    assert.equal(first.serverState, 'closed')
    assert.equal(first.closed, true)
    assert.equal(first.ledgerClosed, true)
    assert.equal(first.closeReason, 'cancelled-before-routes')
    assert.equal(first.accepted.length, 0)
    assert.equal(second.serverClosedAt, first.serverClosedAt)
    await assert.rejects(request(generated.targets.detail), error => error?.code === 'ECONNREFUSED')
  } else {
    const outcome = await observer.completion
    assert.deepEqual(outcome, { complete: false, reason: 'deadline' })
    const closed = await observer.close('ignored-after-deadline')
    assert.equal(closed.serverState, 'closed')
    assert.equal(closed.closed, true)
    assert.equal(closed.ledgerClosed, true)
    assert.equal(closed.timedOut, true)
    assert.equal(closed.closeReason, 'deadline')
    assert.equal(closed.accepted.length, 0)
    assert.match(closed.serverClosedAt, /^\d{4}-\d\d-\d\dT/u)
  }

  const final = observer.snapshot()
  assert.equal(final.serverState, 'closed')
  assert.equal(final.closed, true)
  assert.equal(final.ledgerClosed, true)
  process.stdout.write(`${JSON.stringify({ mode, scenario, snapshot: final })}\n`)
} finally {
  if (observer && observer.snapshot().serverState !== 'closed') await observer.close('test-cleanup')
}
