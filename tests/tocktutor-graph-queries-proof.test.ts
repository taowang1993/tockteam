import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
const { graphQueryScreenshots, prepareGraphQueryProof, runGraphQueryProof, publishGraphQueryProof, graphAppearanceContrastFailures, establishGlobalQueryCase, validateGraphOwnedStatus, buildSharedGraphQueryProof, validateGraphQueryCapture } = await import(new URL('../scripts/tocktutor-graph-queries-proof.mjs', import.meta.url).href)

test('query proof requires the exact new allowlist before copying inputs', () => {
  assert.deepEqual(graphQueryScreenshots, ['graph-path-query.png', 'graph-color-groups.png', 'linked-graph-color-groups.png', 'graph-query-error.png'])
  assert.throws(() => prepareGraphQueryProof({ screenshots: ['tocktutor-graph.png'] }), /screenshot allowlist/u)
})
test('appearance verification records low and unmeasured contrast without rounding it into a pass', () => {
  assert.equal(typeof graphAppearanceContrastFailures, 'function')
  const passing = { name: 'Dark', textContrast: 4.5, inputContrast: 15 }
  const low = { name: 'Light', textContrast: 4.497629938189608, inputContrast: 15 }
  const unmeasured = { name: 'Unmeasured', textContrast: Number.NaN, inputContrast: 15 }
  const invalid = { name: 'Invalid', textContrast: 15, inputContrast: Number.POSITIVE_INFINITY }
  assert.deepEqual(graphAppearanceContrastFailures([passing, low, unmeasured, invalid]), [low, unmeasured, invalid])
})
test('each Global query case explicitly loads the map and restores its settings independently of inherited state', async () => {
  assert.equal(typeof establishGlobalQueryCase, 'function')
  for (const initial of [{ mode: 'global', orphans: true, query: '' }, { mode: 'local', orphans: false, query: 'path:' }]) {
    const state = { ...initial, loaded: false, settingsOpen: false }
    const graph = {
      getByRole(role: string, options: { name: string }) {
        const name = options.name
        return {
          async getAttribute(attribute: string) {
            if (role === 'checkbox') assert.equal(state.settingsOpen, true, 'Settings must be reopened after the scope click')
            return attribute === 'aria-pressed' ? String(state.mode === 'global') : String(state.orphans)
          },
          async click() {
            if (name === 'Global') { state.mode = 'global'; state.loaded = true; state.settingsOpen = false }
            else if (name === 'Orphans') { assert.equal(state.settingsOpen, true); state.orphans = !state.orphans }
          },
          async fill(query: string) { assert.equal(state.settingsOpen, true); state.query = query },
          async waitFor() { assert.equal(state.mode, 'global'); assert.equal(state.loaded, true, 'A pressed scope button does not mean a graph has loaded') },
        }
      },
      locator() { return { async getAttribute() { return state.settingsOpen ? '' : null }, locator() { return { async click() { state.settingsOpen = true } } } } },
      async evaluate() { return { ...state } },
    }
    await establishGlobalQueryCase(graph)
    assert.deepEqual(state, { mode: 'global', orphans: true, query: '', loaded: true, settingsOpen: true })
  }
})
test('query proof refuses an unowned app before connection', async () => {
  await assert.rejects(runGraphQueryProof({}), /owned extended_display receipt/u)
})
test('query publication refuses failed checks, wrong ownership and unfinished cleanup', () => {
  const plan = { owned: { id: 'owned', rootPid: 123 } }
  assert.throws(() => publishGraphQueryProof(plan, { checksPassed: false }, {}, '/tmp/unpublished'), /checks and verified owned cleanup/u)
  assert.throws(() => publishGraphQueryProof(plan, { checksPassed: true }, { stopped: true, id: 'other', rootPid: 123, remaining: [] }, '/tmp/unpublished'), /checks and verified owned cleanup/u)
  assert.throws(() => publishGraphQueryProof(plan, { checksPassed: true }, { stopped: true, id: 'owned', rootPid: 123, remaining: [456] }, '/tmp/unpublished'), /remaining/u)
})

test('query proof rejects stale or mismatched owned status before touching inputs', async t => {
  assert.equal(typeof validateGraphOwnedStatus, 'function')
  const now = Date.parse('2030-01-02T03:04:05.000Z'), id = '00000000-0000-4000-8000-000000000001', rootPid = 41001
  const display = { id: 2, bounds: { x: 1512, y: 0, width: 1512, height: 949 }, workArea: { x: 1512, y: 0, width: 1512, height: 949 }, scaleFactor: 2, label: 'Synthetic Extended Display', rotation: 0 }
  const rootBirth = 'Wed Jan  2 03:03:00 2030', runnerRevision = 'a'.repeat(64), cdp = 'http://127.0.0.1:9222'
  const plan = {
    privateRoot: '/synthetic-graph-private', launchedAt: new Date(now - 60000).toISOString(), workDeadline: new Date(now + 60000).toISOString(),
    owned: {
      id, rootPid, entry: '/synthetic-graph-private/main.cjs', displayId: display.id, cdpEndpoint: cdp, expectedRunnerRevision: runnerRevision,
      launch: { id, rootPid, cdp, display: structuredClone(display), expires: new Date(now + 120000).toISOString() },
      status: { id, pid: rootPid, port: 9222, ready: true, display: structuredClone(display), events: [], extra: 'preserve raw status',
        processSnapshot: { version: 1, observedAt: new Date(now).toISOString(), runnerRevision, rootPid, rootBirth, processes: [
          { pid: rootPid, parent: 7000, group: rootPid, birth: rootBirth },
          { pid: rootPid + 1, parent: rootPid, group: rootPid, birth: 'Wed Jan  2 03:03:01 2030' },
        ] },
      },
    },
  }
  const processRow = (input: typeof plan, index: number) => {
    const row = input.owned.status.processSnapshot.processes[index]
    assert.ok(row, `Missing fixture process row ${index}`)
    return row
  }
  const original = structuredClone(plan)
  assert.equal(validateGraphOwnedStatus(plan, now), plan.owned.status)
  assert.equal(validateGraphOwnedStatus(plan, now + 5000), plan.owned.status)
  assert.deepEqual(plan, original)
  const detached = structuredClone(plan)
  processRow(detached, 1).group = rootPid + 1
  assert.equal(validateGraphOwnedStatus(detached, now), detached.owned.status)

  const invalid: Array<[string, (input: typeof plan) => void, number?]> = [
    ['missing owner', p => { Reflect.deleteProperty(p, 'owned') }],
    ['missing launch', p => { Reflect.deleteProperty(p.owned, 'launch') }],
    ['missing status', p => { Reflect.deleteProperty(p.owned, 'status') }],
    ['invalid owner ID', p => { p.owned.id = '' }],
    ['invalid owner PID', p => { p.owned.rootPid = 0 }],
    ['foreign launch ID', p => { p.owned.launch.id = '00000000-0000-4000-8000-000000000002' }],
    ['foreign launch PID', p => { p.owned.launch.rootPid++ }],
    ['foreign status ID', p => { p.owned.status.id = '00000000-0000-4000-8000-000000000002' }],
    ['foreign status PID', p => { p.owned.status.pid++ }],
    ['unready status', p => { p.owned.status.ready = false }],
    ['error status', p => { Object.assign(p.owned.status, { error: 'synthetic failure' }) }],
    ['invalid port', p => { p.owned.status.port = 0 }],
    ['different port', p => { p.owned.status.port++ }],
    ['different owned endpoint', p => { p.owned.cdpEndpoint = 'http://127.0.0.1:9223' }],
    ['non-loopback endpoint', p => { p.owned.launch.cdp = p.owned.cdpEndpoint = 'http://example.invalid:9222' }],
    ['endpoint credentials', p => { p.owned.launch.cdp = p.owned.cdpEndpoint = 'http://user:secret@127.0.0.1:9222' }],
    ['endpoint suffix', p => { p.owned.launch.cdp = p.owned.cdpEndpoint = cdp + '/?unexpected=true' }],
    ['status PID alias only', p => { Reflect.deleteProperty(p.owned.status, 'pid'); Object.assign(p.owned.status, { rootPid }) }],
    ['launch endpoint alias only', p => { Reflect.deleteProperty(p.owned.launch, 'cdp'); Object.assign(p.owned.launch, { cdpEndpoint: cdp }) }],
    ['missing display', p => { Reflect.deleteProperty(p.owned.status, 'display') }],
    ['different display', p => { p.owned.status.display.bounds.x++ }],
    ['different display ID', p => { p.owned.displayId++ }],
    ['invalid display bounds', p => { p.owned.launch.display.bounds.width = 0; p.owned.status.display.bounds.width = 0 }],
    ['invalid work area', p => { p.owned.launch.display.workArea.height = 0; p.owned.status.display.workArea.height = 0 }],
    ['invalid display scale', p => { p.owned.launch.display.scaleFactor = 0; p.owned.status.display.scaleFactor = 0 }],
    ['missing reviewed revision', p => { Reflect.deleteProperty(p.owned, 'expectedRunnerRevision') }],
    ['invalid reviewed revision', p => { p.owned.expectedRunnerRevision = 'not-a-sha256' }],
    ['missing snapshot', p => { Reflect.deleteProperty(p.owned.status, 'processSnapshot') }],
    ['wrong snapshot version', p => { p.owned.status.processSnapshot.version = 2 }],
    ['different snapshot root', p => { p.owned.status.processSnapshot.rootPid++ }],
    ['different runner revision', p => { p.owned.status.processSnapshot.runnerRevision = 'b'.repeat(64) }],
    ['invalid root birth', p => { p.owned.status.processSnapshot.rootBirth = '' }],
    ['different root birth', p => { p.owned.status.processSnapshot.rootBirth = 'synthetic reused PID' }],
    ['empty process list', p => { p.owned.status.processSnapshot.processes = [] }],
    ['missing root row', p => { p.owned.status.processSnapshot.processes.shift() }],
    ['duplicate root row', p => { p.owned.status.processSnapshot.processes.push(structuredClone(processRow(p, 0))) }],
    ['duplicate child PID', p => { p.owned.status.processSnapshot.processes.push(structuredClone(processRow(p, 1))) }],
    ['different root group', p => { processRow(p, 0).group++ }],
    ['invalid process PID', p => { processRow(p, 1).pid = 0 }],
    ['invalid process parent', p => { processRow(p, 1).parent = -1 }],
    ['invalid process group', p => { processRow(p, 1).group = 0 }],
    ['invalid process birth', p => { processRow(p, 1).birth = ' ' }],
    ['process birth control character', p => { processRow(p, 1).birth += '\n' }],
    ['invalid observation', p => { p.owned.status.processSnapshot.observedAt = 'not-a-date' }],
    ['future observation', p => { p.owned.status.processSnapshot.observedAt = new Date(now + 1).toISOString() }],
    ['pre-launch observation', p => { p.launchedAt = new Date(now + 1).toISOString() }],
    ['invalid launch time', p => { p.launchedAt = 'not-a-date' }],
    ['invalid work deadline', p => { p.workDeadline = 'not-a-date' }],
    ['expired work deadline', p => { p.workDeadline = new Date(now).toISOString() }],
    ['stale observation', () => {}, now + 5001],
    ['non-finite clock', () => {}, Number.NaN],
  ]
  for (const [name, alter, clock = now] of invalid) {
    const rejected = structuredClone(plan); alter(rejected)
    assert.throws(() => validateGraphOwnedStatus(rejected, clock), { name: 'AssertionError' }, name)
  }

  const fileAccess: string[] = []
  for (const method of ['existsSync', 'mkdirSync', 'readFileSync', 'realpathSync', 'renameSync', 'rmSync', 'writeFileSync', 'lstatSync', 'statSync'] as const) {
    t.mock.method(fs, method, () => { fileAccess.push(method); throw new Error('Filesystem access forbidden in data-only receipt test') })
  }
  syncBuiltinESMExports()
  try {
    const rejected = structuredClone(plan); rejected.owned.status.ready = false
    await assert.rejects(runGraphQueryProof(rejected), /owned app status must be ready and error-free/iu)
    assert.deepEqual(fileAccess, [])
  } finally { t.mock.restoreAll(); syncBuiltinESMExports() }
})

test('shared query proof omits raw ownership receipts without changing the private proof', () => {
  const publicFacts = {
    ownedId: 'synthetic-owner', rootPid: 41001, startedAt: '2030-01-02T03:04:05.000Z', endedAt: '2030-01-02T03:04:06.000Z',
    sourcePins: { '/synthetic/source.mjs': 'a'.repeat(64) }, runtimePins: { '/synthetic/runtime.js': 'b'.repeat(64) },
    captures: [{ file: 'graph-path-query.png', path: '/synthetic/private/graph-path-query.png', sha256: 'c'.repeat(64), pixels: [3024, 1898],
      state: { geometry: [1512, 949, 2], colorScheme: 'dark', rootSkin: null, bodySkin: null }, nodes: 1, edges: 0 }],
    loadedClients: [{ packageId: 'synthetic-client', sha256: 'd'.repeat(64) }], errors: [], failedRequests: [], cancellations: [],
    scope: 'Synthetic data-only query proof.', cleanupPending: true, publication: false, checksPassed: true,
    initialQueryCase: { mode: 'global', orphans: true, query: '' }, finalQueryCase: { invalidDraft: { query: 'path:' } },
    appearances: [{ name: 'Default', theme: 'Dark', textContrast: 7, inputContrast: 15 }], appearanceContrastFailures: [],
    appearanceOnly: true, orderAndDraftSurviveReload: true, originalVaultBytesUnchanged: true, unsavedDraftPreserved: true,
    draftRecoveryResponse: { saved: true }, narrow: { insidePane: true, overflow: false, controlOverflow: false },
    extraPublicFact: { nested: 'preserved-public-fact' },
  }
  const proof = { ...publicFacts,
    ownedStatus: { privateToken: 'private-status-sentinel', unknown: { deep: [{ value: 'unknown-status-sentinel' }] } },
    launchDisplay: { privateLabel: 'private-display-sentinel', unknown: { deep: [{ value: 'unknown-display-sentinel' }] } },
  }
  const original = structuredClone(proof), cleanup = { id: 'synthetic-owner', rootPid: 41001, stopped: true, remaining: [] }
  const destination = '/synthetic/shared-graph', publishedAt = '2030-01-02T03:04:07.000Z'
  const shared = buildSharedGraphQueryProof(proof, cleanup, destination, publishedAt), serialized = JSON.stringify(shared)
  assert.equal(Object.hasOwn(shared, 'ownedStatus'), false)
  assert.equal(Object.hasOwn(shared, 'launchDisplay'), false)
  for (const sentinel of ['ownedStatus', 'launchDisplay', 'private-status-sentinel', 'unknown-status-sentinel', 'private-display-sentinel', 'unknown-display-sentinel']) {
    assert.equal(serialized.includes(sentinel), false, sentinel)
  }
  const expected = { ...publicFacts, captures: [{ ...publicFacts.captures[0], publishedPath: join(destination, 'graph-path-query.png') }],
    cleanupPending: false, cleanup, publication: true, publishedAt }
  assert.deepEqual(shared, expected)
  assert.deepEqual(JSON.parse(serialized), expected)
  assert.deepEqual(proof, original)
})

test('query capture validation requires the exact editor mode and Graph scope', () => {
  const cases = [
    ['graph-path-query.png', 'live-preview-with-graph', 'Global Graph Canvas'],
    ['graph-color-groups.png', 'live-preview-with-graph', 'Global Graph Canvas'],
    ['linked-graph-color-groups.png', 'source-with-graph', 'Local Graph Canvas'],
    ['graph-query-error.png', 'source-with-graph', 'Global Graph Canvas'],
  ]
  for (const [file, mode, scope] of cases) {
    const state = { geometry: [1512, 949, 2], colorScheme: 'dark', rootSkin: null,
      bodySkin: null, fontsReady: true, route: '/tocktutor/Hub.md', phase: 'ready',
      mode, graphScope: [scope], text: 'Graph fixture content' }
    const original = structuredClone(state)
    assert.doesNotThrow(() => validateGraphQueryCapture(file, state, ['Graph fixture content']))
    assert.deepEqual(state, original)
    assert.throws(() => validateGraphQueryCapture(file, { ...state,
      mode: mode === 'source-with-graph' ? 'live-preview-with-graph' : 'source-with-graph' }, []), /Wrong document mode/u)
    for (const graphScope of [undefined, [], [scope === 'Local Graph Canvas' ? 'Global Graph Canvas' : 'Local Graph Canvas'], [scope, scope]]) {
      assert.throws(() => validateGraphQueryCapture(file, { ...state, graphScope }, []), /Wrong graph scope/u)
    }
    for (const delta of [{ geometry: [1512, 949, 1] }, { colorScheme: 'light' },
      { rootSkin: 'named-skin' }, { bodySkin: 'named-skin' }, { fontsReady: false },
      { route: '/tocktutor/Other.md' }, { phase: 'loading' }]) {
      assert.throws(() => validateGraphQueryCapture(file, { ...state, ...delta }, []))
    }
    assert.throws(() => validateGraphQueryCapture(file, state, ['Missing fixture content']), /Missing visible content/u)
    assert.throws(() => validateGraphQueryCapture('unapproved.png', state, []), /Unapproved Graph query capture/u)
    assert.deepEqual(state, original)
  }
})
