import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join, resolve } from 'node:path'
import test from 'node:test'

const { bootGraphProof, prepareGraphProof } = await import(new URL('../scripts/tocktutor-graph-proof.mjs', import.meta.url).href)
const { collectMainDisplayProcesses, superviseMainDisplayCapture } = await import(new URL('../scripts/tocktutor-main-display-proof.mjs', import.meta.url).href)
const { captureRun, selectSurfaces } = await import(new URL('../scripts/capture-tocktutor.mjs', import.meta.url).href)
const root = resolve(import.meta.dirname, '..')

test('main-display cleanup adopts descendants and retains detached births without claiming a path-matching reader', () => {
  const privateRoot = '/private/tmp/tocktutor-main-display.noindex-test'
  const row = (pid: number, parent: number, command: string, birth = 'birth-a') => ({ pid, parent, group: pid, command, birth })
  const app = row(100, 50, 'Electron entry.mjs')
  const runtime = row(101, 100, `${privateRoot}/node child.mjs`)
  const foreign = row(200, 1, `tail -f ${privateRoot}/result.json`)
  const observed = new Map([[`${app.pid}:${app.birth}`, app]])
  assert.deepEqual(collectMainDisplayProcesses([app, runtime, foreign], observed, app.pid, privateRoot).map((x: any) => x.pid), [100, 101])
  assert.equal(observed.has(`${foreign.pid}:${foreign.birth}`), false)
  const detached = { ...runtime, parent: 1 }
  assert.deepEqual(collectMainDisplayProcesses([detached, foreign], observed, app.pid, privateRoot).map((x: any) => x.pid), [101])
  assert.deepEqual(collectMainDisplayProcesses([{ ...runtime, birth: 'reused-birth', parent: 1 }], observed, app.pid, privateRoot), [])
})

for (const problem of ['SecurityAgent appeared', 'Process inspection failed']) test(`capture stops before further checks when ${problem}`, async () => {
  let stops = 0, inspections = 0, continued = false, signalSeen: AbortSignal | undefined
  const capture = async (signal: AbortSignal) => {
    signalSeen = signal
    await new Promise<void>(resolve => { signal.addEventListener('abort', () => resolve(), { once: true }); setTimeout(resolve, 30) })
    if (!signal.aborted) continued = true
    return 'capture-finished'
  }
  await assert.rejects(superviseMainDisplayCapture({ capture, intervalMs: 1, inspect: () => { if (++inspections > 1) throw new Error(problem) }, stop: async () => { stops++ } }), new RegExp(problem))
  assert.equal(continued, false)
  assert.equal(signalSeen?.aborted, true)
  assert.equal(stops, 1)
})

test('capture abort disconnects a pending driver and cannot accept screenshots', async t => {
  const privateRoot = realpathSync(mkdtempSync('/tmp/tocktutor-main-display-abort.noindex-'))
  t.after(() => rmSync(privateRoot, { recursive: true, force: true }))
  const fixtureRoot = join(privateRoot, 'vault')
  mkdirSync(fixtureRoot)
  const bytes = Buffer.from('fixture'), sha256 = createHash('sha256').update(bytes).digest('hex')
  writeFileSync(join(fixtureRoot, 'Note.md'), bytes)
  const clients = ['@tockteam/tocktutor-workbench', '@tockteam/skins'].map((packageId, i) => {
    const path = join(privateRoot, `client-${i}.js`)
    writeFileSync(path, bytes)
    return { packageId, path, sha256, framePrefix: `define(${JSON.stringify(packageId)},()=>{`, frameSuffix: '});' }
  })
  const now = Date.now(), controller = new AbortController()
  let disconnected = 0
  const browser = { contexts: () => [], close: async () => { disconnected++ } }
  const timer = setTimeout(() => controller.abort(new Error('inert inspection failure')), 10)
  try {
    const result = await captureRun({
      privateRoot, fixtureRoot, files: { 'Note.md': sha256 }, clients, approvedSurfaces: ['reading'],
      owned: { id: 'inert-driver-fixture', rootPid: process.pid, cdpEndpoint: 'http://127.0.0.1:43210/', entry: join(privateRoot, 'entry.mjs'), displayId: 1 },
      launchedAt: new Date(now - 100).toISOString(), workDeadline: new Date(now + 30000).toISOString(), cleanupDeadline: new Date(now + 60000).toISOString(),
    }, selectSurfaces('reading'), { connectOverCDP: async () => browser }, { signal: controller.signal })
    assert.equal(result.proof.captureChecksPassed, false)
    assert.deepEqual(result.proof.captures, [])
    assert.ok(result.proof.errors.some((e: any) => e.type === 'abort'))
    assert.ok(disconnected > 0)
  } finally { clearTimeout(timer) }
})

test('main-display proof refuses to start without direct human authorization', () => {
  const result = spawnSync(process.execPath, ['scripts/tocktutor-main-display-proof.mjs'], { cwd: root, encoding: 'utf8', timeout: 5000 })
  assert.equal(result.status, 1)
  assert.match(result.stderr, /Requires direct human main-display authorization/u)
  assert.equal(result.stdout, '')
})

test('an alternate Desktop bootstrap rejects a missing authorization before reading app inputs', () => {
  for (const authorization of [undefined, 'extended-display', 'untrusted-report']) {
    assert.throws(() => bootGraphProof('/does-not-exist.json', { electron: {}, authorization }), /explicit human main-display authorization/u)
  }
})

test('Desktop preparation keeps its temporary-resource default and restricts the stage exception to this checkout', t => {
  const privateRoot = realpathSync(mkdtempSync('/tmp/tocktutor-main-display-admission.noindex-'))
  t.after(() => rmSync(privateRoot, { recursive: true, force: true }))
  assert.throws(() => prepareGraphProof({ privateRoot, resources: join(root, '.stage') }), /copied temporary runtime/u)
  assert.deepEqual(readdirSync(privateRoot), [])
  assert.throws(() => prepareGraphProof({ privateRoot, resources: root, allowCurrentStage: true }), /copied temporary runtime/u)
  assert.deepEqual(readdirSync(privateRoot), [])
})
