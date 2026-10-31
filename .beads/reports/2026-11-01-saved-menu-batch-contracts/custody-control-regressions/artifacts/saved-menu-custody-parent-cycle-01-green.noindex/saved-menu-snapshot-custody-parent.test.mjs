import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'
import { EventEmitter } from 'node:events'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const frozen = JSON.parse(fs.readFileSync(new URL('./frozen.json', import.meta.url)))
for (const row of frozen.files) {
  const bytes = fs.readFileSync(new URL(`./${row.name}`, import.meta.url))
  assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
const helper = '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
assert.equal(sha(fs.readFileSync(helper)), '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
const { captureRosterFixture, removeRosterFixture } = await import(helper)
const { runSnapshotLifecycle } = await import('./saved-menu-snapshot-lifecycle.mjs')
const { superviseMainDisplayCapture } = await import('./saved-menu-snapshot-supervision.mjs')
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
let variants = 0

function fixture(t) {
  const root = join(work, `tockteam-user-raycast-roster-${randomUUID()}.noindex`)
  const files = new Map(), directories = new Map()
  let receipt
  const pin = path => {
    const stat = fs.lstatSync(path, { bigint: true })
    return { dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: Number(stat.mode) }
  }
  const seal = () => {
    const candidate = captureRosterFixture(root)
    assert.deepEqual(candidate.entries.map(row => row.path).sort(), [...directories.keys(), ...files.keys()].sort())
    for (const [name, identity] of directories) {
      const row = candidate.entries.find(row => row.path === name)
      assert.equal(row.kind, 'directory')
      assert.deepEqual({ dev: row.dev, ino: row.ino, uid: row.uid, mode: row.mode }, identity)
    }
    for (const [name, bytes] of files) {
      const row = candidate.entries.find(row => row.path === name), previous = receipt?.entries.find(row => row.path === name)
      assert.equal(row.kind, 'file'); assert.equal(row.bytes, bytes.length); assert.equal(row.sha256, sha(bytes))
      if (previous) assert.deepEqual(row, previous)
    }
    assert.ok(candidate.totals.bytes < 256 * 1024)
    receipt = candidate
  }
  t.after(() => {
    if (!receipt) { t.diagnostic(`Preserved unreceipted parent harness: ${root}`); return }
    assert.deepEqual(captureRosterFixture(root), receipt)
    const result = removeRosterFixture(root, receipt)
    assert.equal(result.removed, true); assert.equal(fs.existsSync(root), false)
    t.diagnostic(JSON.stringify({ event: 'parent-adapter-harness-cleanup', removed: true, knownFiles: files.size, actualChildLaunched: false }))
  })
  fs.mkdirSync(root, { mode: 0o700 }); directories.set('', pin(root)); seal()
  const makeDirectory = (path, options) => {
    fs.mkdirSync(path, options)
    const relative = path.slice(root.length + 1)
    assert.ok(relative && !relative.startsWith('..'))
    directories.set(relative, pin(path)); seal()
  }
  const put = (path, content, options) => {
    const bytes = Buffer.isBuffer(content) ? content : Buffer.from(content)
    fs.writeFileSync(path, bytes, options)
    files.set(path.slice(root.length + 1), bytes); seal()
  }
  makeDirectory(join(root, 'frozen'), { mode: 0o700 })
  const parentSource = fs.readFileSync(new URL('./saved-menu-snapshot-custody-supervisor.mjs', import.meta.url), 'utf8')
  const names = parentSource.match(/const sourceNames = \[([\s\S]*?)\]\.sort\(\)/u)
  assert.ok(names)
  const selectedNames = [...names[1].matchAll(/'([A-Za-z0-9.-]+\.mjs)'/gu)].map(match => match[1])
  assert.ok(selectedNames.length >= 10 && selectedNames.length <= 16)
  const rows = frozen.files.filter(row => selectedNames.includes(row.name))
  assert.equal(rows.length, selectedNames.length)
  for (const row of rows) put(join(root, 'frozen', row.name), fs.readFileSync(new URL(`./${row.name}`, import.meta.url)), { flag: 'wx', mode: 0o600 })
  const rootPin = path => { const stat = fs.lstatSync(path); return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode } }
  const owner = { schemaVersion: 1, purpose: 'snapshot-custody-control', home: process.env.HOME, head: '5c9e77aaaced9c97b7ec4c66536068f54e3c78ba',
    root: rootPin(root), frozen: rootPin(join(root, 'frozen')), files: rows }
  const ownerBytes = Buffer.from(JSON.stringify(owner) + '\n')
  put(join(root, 'owner.json'), ownerBytes, { flag: 'wx', mode: 0o600 })
  return { root, owner, ownerSha256: sha(ownerBytes), makeDirectory, put }
}

async function controlledParent(t, scenario) {
  const f = fixture(t), output = [], telemetry = [], writeError = new Error('Injected refusal-record write failure')
  const captureError = new Error('Injected temporary identity capture failure')
  const fakeProcess = new EventEmitter()
  Object.assign(fakeProcess, { argv: ['/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node', undefined, 'success'], execArgv: [],
    execPath: '/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node', version: 'v24.20.0', versions: { modules: '137', v8: '13.6.233.17-node.53' },
    arch: 'arm64', platform: 'darwin', pid: 73, getuid: () => process.getuid(), env: { HOME: process.env.HOME, NODE_DISABLE_COMPILE_CACHE: '1',
      TOCKTEAM_SNAPSHOT_CUSTODY_ROOT: f.root, TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256: f.ownerSha256 },
    stdout: { write: text => output.push(text) }, stderr: { write: text => output.push(text) },
  })
  let processQueries = 0, spawns = 0, signals = 0, pinFaultInjected = false, lifecycleFailure, writerFailed = false
  const values = { availableMemory: 8 * 1024 ** 3, constrainedMemory: 0, freeMemory: scenario === 'refusal-write' ? 256 * 1024 ** 2 : 1024 ** 3,
    totalMemory: 32 * 1024 ** 3, rss: 64 * 1024 ** 2, heapTotal: 1024, heapUsed: 512, external: 256, arrayBuffers: 128, diskFreeBytes: 16 * 1024 ** 3 }
  const ports = {
    process: fakeProcess,
    supervision: { superviseMainDisplayCapture },
    childProcess: {
      execFileSync(command, args) {
        if (command === '/usr/bin/git') { assert.deepEqual(args, ['rev-parse', 'HEAD']); return f.owner.head + '\n' }
        assert.equal(command, '/bin/ps'); processQueries++; return ''
      },
      spawn() { spawns++; throw new Error('Unexpected actor launch in a pure-port parent control') },
    },
    fs: { ...fs,
      mkdirSync: f.makeDirectory,
      writeFileSync: f.put,
      lstatSync(path, options) {
        if (scenario === 'temporary-pin' && path === join(f.root, 'success-tmp.noindex') && fs.existsSync(path) && !pinFaultInjected) {
          pinFaultInjected = true
          throw captureError
        }
        return fs.lstatSync(path, options)
      },
    },
    performance: { now: () => 0 },
    readSnapshotSystemResources: () => ({ values: { ...values }, failures: [] }),
    createSnapshotProgress: () => ({ write(stage, metadata) {
      if (writerFailed) throw new Error('Injected writer is latched', { cause: writeError })
      telemetry.push({ stage, metadata })
      if (scenario === 'refusal-write' && stage === 'refused-resources') { writerFailed = true; throw writeError }
      return { sequence: telemetry.length - 1 }
    } }),
    async runSnapshotLifecycle(input) {
      try { return await runSnapshotLifecycle(input) }
      catch (error) { lifecycleFailure = error; throw error }
    },
  }
  fakeProcess.kill = () => { signals++; throw new Error('Unexpected PID signal in a pure-port parent control') }
  let source = fs.readFileSync(new URL('./saved-menu-snapshot-custody-supervisor.mjs', import.meta.url), 'utf8')
  const key = `__tockteamParentAdapterFixture${++variants}`
  assert.equal(Object.hasOwn(globalThis, key), false)
  const replaceOnce = (before, after) => { assert.equal(source.split(before).length, 2); source = source.replace(before, after) }
  replaceOnce("import { execFileSync, spawn } from 'node:child_process'", `const { execFileSync, spawn } = globalThis[${JSON.stringify(key)}].childProcess`)
  const fsImport = source.match(/^import \{ [^\n]+ \} from 'node:fs'$/mu)
  assert.ok(fsImport)
  replaceOnce(fsImport[0], fsImport[0].replace('import ', 'const ').replace(" from 'node:fs'", ` = globalThis[${JSON.stringify(key)}].fs`))
  replaceOnce("import { performance } from 'node:perf_hooks'", `const { performance } = globalThis[${JSON.stringify(key)}]`)
  replaceOnce("import { readSnapshotSystemResources } from './saved-menu-snapshot-system-sampler.mjs'", `const { readSnapshotSystemResources } = globalThis[${JSON.stringify(key)}]`)
  replaceOnce("import { createSnapshotProgress } from './saved-menu-snapshot-progress-writer.mjs'", `const { createSnapshotProgress } = globalThis[${JSON.stringify(key)}]`)
  replaceOnce("import { runSnapshotLifecycle } from './saved-menu-snapshot-lifecycle.mjs'", `const { runSnapshotLifecycle } = globalThis[${JSON.stringify(key)}]`)
  const supervisionImport = source.match(/^import \{ superviseMainDisplayCapture \} from '[^']+'$/mu)
  assert.ok(supervisionImport)
  replaceOnce(supervisionImport[0], `const { superviseMainDisplayCapture } = globalThis[${JSON.stringify(key)}].supervision`)
  replaceOnce('async function main()', 'export async function main()')
  replaceOnce('/^saved-menu-custody\\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u', '/^tockteam-user-raycast-roster-[A-Za-z0-9-]+\\.noindex$/u')
  source = source.replace(/from '((?:\.\/|\/)[^']+)'/gu, (_match, path) => `from '${new URL(path, import.meta.url).href}'`)
  source = `const process = globalThis[${JSON.stringify(key)}].process\n${source}`
  assert.doesNotMatch(source, /from 'node:child_process'|from 'node:perf_hooks'|from '\.\//u)
  Object.defineProperty(globalThis, key, { value: ports, configurable: true })
  let parent
  try { parent = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`) }
  finally { delete globalThis[key] }
  await parent.main()
  assert.equal(spawns, 0); assert.equal(signals, 0)
  const report = JSON.parse(fs.readFileSync(join(f.root, 'success-result.json')))
  t.diagnostic(JSON.stringify({ event: 'parent-adapter-control', scenario, actualChildLaunched: false, fakeCensusCalls: processQueries, spawns, signals }))
  return { ...f, report, lifecycleFailure, writeError, captureError, output, telemetry }
}

test('a temporary root created before its failed identity capture is preserved and never claimed absent', { timeout: 5000 }, async t => {
  const f = await controlledParent(t, 'temporary-pin')
  assert.equal(fs.existsSync(join(f.root, 'success-tmp.noindex')), true)
  assert.equal(f.report.lifecycleOutcome.fixtureRemoved, false)
  assert.equal(f.report.temporaryAbsent, false)
  assert.equal(f.report.complete, false)
  assert.equal(f.lifecycleFailure.failures.find(row => row.stage === 'work').error, f.captureError)
})

test('a failed refusal checkpoint retains the original resource error and diagnostic write error', { timeout: 5000 }, async t => {
  const f = await controlledParent(t, 'refusal-write')
  const admission = f.lifecycleFailure.failures.find(row => row.stage === 'admission').error
  assert.ok(admission instanceof AggregateError)
  assert.equal(admission.errors[0].code, 'SNAPSHOT_RESOURCE_REFUSED')
  assert.equal(admission.errors[1], f.writeError)
  assert.equal(f.report.complete, false)
})
