import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs, { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, statfsSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks, syncBuiltinESMExports } from 'node:module'
import { freemem, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { digestFiles, readSavedMenuBundles } from '/Users/taowang/projects/tockteam/src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '/Users/taowang/projects/tockteam/src/user-raycast-file-modes.ts'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo = '/Users/taowang/projects/tockteam'
const buildRoot = dirname(fileURLToPath(import.meta.url))
const baseline = 'd27277d17d3f025287ffbc3127f6e73c5cd13bdc'
const identity = stat => [stat.dev, stat.ino, stat.uid, stat.mode].map(String)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const strictFile = path => {
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && before.nlink === 1n && before.size <= 8n * 1024n * 1024n && realpathSync(path) === path)
  const bytes = readFileSync(path)
  const after = lstatSync(path, { bigint: true })
  assert.deepEqual(identity(before), identity(after))
  assert.deepEqual([before.size, before.mtimeNs, before.ctimeNs], [after.size, after.mtimeNs, after.ctimeNs])
  assert.equal(BigInt(bytes.length), before.size)
  return { bytes, sha256: sha(bytes) }
}
const tools = []
const run = (file, args, timeout = 12000) => {
  const output = execFileSync(file, args, { timeout, maxBuffer: 128 * 1024, encoding: 'utf8' })
  tools.push({ file, args, exitCode: 0 })
  return output
}
const checkout = () => {
  const git = args => run('/usr/bin/git', ['--no-optional-locks', '-C', repo, ...args])
  assert.equal(git(['rev-parse', 'HEAD']).trim(), baseline)
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=normal']), '')
}

assert.equal(process.platform, 'darwin')
assert.equal(process.arch, 'arm64')
assert.equal(process.version, 'v24.20.0')
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.argv.length, 2)
assert.equal(process.cwd(), repo)
assert.equal(process.env.TMPDIR, buildRoot)
const buildIdentity = ['16777234', '540727438', '501', '16832']
const assertBuildRoot = () => assert.deepEqual(identity(lstatSync(buildRoot, { bigint: true })), buildIdentity)
assertBuildRoot()
assert.equal(realpathSync(buildRoot), buildRoot)
assert.match(buildRoot, /^\/private\/tmp\/tockteam-native-read-overlap\.noindex\.[a-zA-Z0-9]+$/u)
checkout()

const productHeader = 'src/user-raycast-menu-bundle-native.h'
const productInputs = [productHeader, 'src/user-raycast-bundle-files.ts', 'src/user-raycast-file-modes.ts', 'scripts/user-raycast-roster-saved-state.mjs']
  .map(path => ({ path, sha256: strictFile(join(repo, path)).sha256 }))
const signedAddon = join(repo, '.cache/raycast-private-mac-package.noindex-D4C1d0/output/mac-arm64/TockTeam Desktop.app/Contents/Resources/app.asar.unpacked/dist/user-raycast/menu-native.node')
const signedSha = 'd1029e2eab3fce28770d88a53be8b8dc63289caaaa31436496ceb5b69ad4fc2f'
assert.equal(strictFile(signedAddon).sha256, signedSha)
const bridge = '.beads/reports/launcher-saved-menu-native-revision-checks/source/trial-module.cc'
const modulePath = join(buildRoot, 'proof.cc'), trialHeader = join(buildRoot, 'bundle-proof.h')
const compiled = join(buildRoot, 'overlap-proof.node')
const bridgeSha = strictFile(join(repo, bridge)).sha256
assert.equal(strictFile(modulePath).sha256, bridgeSha)
const draftHeader = strictFile(trialHeader)
const draftSource = strictFile(join(buildRoot, 'bundle-files.ts'))
const variantUrl = pathToFileURL(join(repo, 'src/user-raycast-bundle-files.ts')).href + '?saved-menu-overlap'
const hook = registerHooks({
  load(url, context, nextLoad) {
    return url === variantUrl ? { format: 'module-typescript', source: draftSource.bytes, shortCircuit: true } : nextLoad(url, context)
  },
})
let overlapRead
try { overlapRead = (await import(variantUrl)).readSavedMenuBundles }
finally { hook.deregister() }
const writeNew = (path, bytes, mode = 0o600) => {
  assertBuildRoot()
  writeFileSync(path, bytes, { flag: 'wx', mode })
}
const compiler = '/Library/Developer/CommandLineTools/usr/bin/clang++'
const sdk = '/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk'
const headers = join(repo, '.stage/node-runtime/include/node')
const nodeApiSha256 = strictFile(join(headers, 'node_api.h')).sha256
run(compiler, ['-arch', 'arm64', '-mmacosx-version-min=12.0', '-isysroot', sdk, '-std=c++17', '-O2',
  '-Wall', '-Wextra', '-Werror', '-bundle', '-undefined', 'dynamic_lookup', '-I', headers, modulePath, '-o', compiled], 30000)
run('/usr/bin/codesign', ['--force', '--sign', '-', '--timestamp=none', compiled])
run('/usr/bin/codesign', ['--verify', '--strict', compiled])
const compiledSha = strictFile(compiled).sha256
const require = createRequire(import.meta.url)
const current = require(signedAddon)
const trial = require(compiled)
assert.equal(current.abiVersion, 6)
const referenceRead = current.readSavedMenuBatchWithRevisionCheck
const trialRead = trial.readSavedMenuBatchWithRevisionCheck
const trialStart = trial.startSavedMenuBatch
assert.equal(typeof referenceRead, 'function')
assert.equal(typeof trialRead, 'function')
assert.equal(typeof trialStart, 'function')
const draftPins = { header: draftHeader.sha256, source: draftSource.sha256, bridge: bridgeSha }

const count = 64, rounds = 7, MiB = 1024 ** 2
// Freeze the primary shape and guardrails before the first measurement.
const gate = Object.freeze({ fullMedianSavedMs: 12, fullImprovedPairs: 6, maxOtherMedianRegressionMs: 4, maxCpuRatio: 1.15 })
const start = performance.now(), resources = []
function checkResources(phase) {
  assert.ok(performance.now() - start < 150000, 'Trial exceeded 150 seconds')
  const disk = statfsSync(buildRoot)
  const row = { phase, available: process.availableMemory(), free: freemem(), total: totalmem(),
    constrained: process.constrainedMemory(), rss: process.memoryUsage.rss(), diskFree: disk.bavail * disk.bsize }
  resources.push(row)
  assert.ok(row.available >= 4096 * MiB && row.free >= 512 * MiB && row.total >= 8192 * MiB)
  assert.ok((!row.constrained || row.constrained >= 4096 * MiB) && row.rss <= 2048 * MiB && row.diskFree >= 12288 * MiB)
}
checkResources('before-fixture')
const root = join(buildRoot, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
mkdirSync(root, { mode: 0o700 })
const creation = new Map()
const trackDirectory = path => creation.set(path.slice(root.length + 1), {
  identity: identity(lstatSync(path, { bigint: true })),
})
trackDirectory(root)
const assertCreatedDirectory = path => {
  const expected = creation.get(path.slice(root.length + 1))
  assert.ok(expected && !expected.sha256)
  const actual = lstatSync(path, { bigint: true })
  assert.ok(actual.isDirectory())
  assert.deepEqual(identity(actual), expected.identity)
}
function writeFixture(path, bytes, mode = 0o600, write = writeFileSync) {
  assertBuildRoot()
  assertCreatedDirectory(root)
  assertCreatedDirectory(dirname(path))
  const fd = openSync(path, 'wx', mode)
  try {
    const opened = fstatSync(fd, { bigint: true })
    assert.ok(opened.isFile() && opened.nlink === 1n && opened.size === 0n)
    const key = path.slice(root.length + 1), fileIdentity = identity(opened)
    creation.set(key, { identity: fileIdentity, sha256: sha(Buffer.alloc(0)) })
    try {
      write(fd, bytes)
      assert.equal(fstatSync(fd, { bigint: true }).size, BigInt(bytes.length))
    } finally {
      // A write may fail after creating a prefix. Track the expected prefix
      // while the exclusive descriptor still identifies the created leaf.
      const after = fstatSync(fd, { bigint: true })
      assert.deepEqual(identity(after), fileIdentity)
      assert.ok(after.size >= 0n && after.size <= BigInt(bytes.length))
      creation.set(key, { identity: fileIdentity, sha256: sha(bytes.subarray(0, Number(after.size))) })
    }
  } finally { closeSync(fd) }
}
function admitCreated() {
  assertBuildRoot()
  assertCreatedDirectory(root)
  const receipt = captureRosterFixture(root)
  assert.equal(receipt.entries.length, creation.size)
  for (const entry of receipt.entries) {
    const expected = creation.get(entry.path)
    assert.ok(expected)
    assert.deepEqual([entry.dev, entry.ino, entry.uid, String(entry.mode)], expected.identity)
    assert.equal(entry.sha256, expected.sha256)
  }
  return receipt
}
const icon = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+Xq9sAAAAASUVORK5CYII=', 'base64')
const largeBody = Buffer.alloc(15 * MiB + 768 * 1024, 0x58)
const rows = [], shapeSizes = {}, parity = {}, controls = {}
let fixture, removal, gateResult, failure, partialWriteControl
try {
  const control = join(root, 'partial-control'), bytes = Buffer.from('Known Written Prefix')
  assert.throws(() => writeFixture(control, bytes, 0o600, fd => {
    writeFileSync(fd, bytes.subarray(0, 5))
    throw new Error('Injected partial write failure')
  }), /Injected partial write failure/u)
  const entry = admitCreated().entries.find(entry => entry.path === 'partial-control')
  assert.equal(entry.bytes, 5)
  assert.equal(entry.sha256, sha(bytes.subarray(0, 5)))
  assertCreatedDirectory(root)
  const leaf = lstatSync(control, { bigint: true })
  assert.deepEqual(identity(leaf), creation.get(entry.path).identity)
  assert.equal(String(leaf.ctimeNs), entry.ctimeNs)
  unlinkSync(control)
  creation.delete(entry.path)
  partialWriteControl = { recoveredBytes: entry.bytes, removed: true }

  function seed(shape, index) {
    const tag = shape + '-' + String(index).padStart(3, '0'), folder = join(root, tag)
    assertBuildRoot()
    assertCreatedDirectory(root)
    mkdirSync(folder, { mode: 0o700 }); trackDirectory(folder)
    const files = new UserRaycastFiles()
    const add = (name, bytes, executable = false) => {
      const path = join(folder, name)
      writeFixture(path, bytes, executable ? 0o700 : 0o600)
      files.set(name, bytes, executable)
    }
    add('package.json', Buffer.from(JSON.stringify({ name: tag, title: 'Probe ' + tag, commands: [{ name: 'bench000', mode: 'menu-bar' }] })))
    add('icon.png', icon)
    if (shape === 'full') largeBody.write(tag, 0, 'ascii')
    add('payload.bin', shape === 'full' ? largeBody : Buffer.from(tag))
    for (let i = 0; i < 124; i++) {
      const leaf = i === 0 ? 'bench000' : 'leaf-' + String(i).padStart(3, '0')
      add(leaf + '.js', Buffer.from('throw Error("Inert Fixture ' + tag + ' ' + i + '")\n'), index % 3 === 0 && i === 1)
    }
    const digest = digestFiles(files)
    const selectionPath = join(folder, 'selection.json'), selection = Buffer.from(JSON.stringify({ command: 'bench000', digest }))
    writeFixture(selectionPath, selection)
    return { folder, digest, size: [...files.values()].reduce((bytes, file) => bytes + file.length, 0) }
  }
  const full = [], compact = []
  for (let i = 0; i < count; i++) {
    if (i % 8 === 0) checkResources('seed-' + i)
    full.push(seed('full', i))
    compact.push(seed('compact', i))
  }
  fixture = admitCreated()
  assert.deepEqual([fixture.totals.files, fixture.totals.directories, fixture.totals.symlinks], [16384, 129, 0])
  checkResources('after-seal')
  console.log(JSON.stringify({ phase: 'sealed', fixture: { root, totals: fixture.totals, sha256: fixture.sha256 }, gate }))

  function verifyRead(outcome, inputs) {
    assert.equal(outcome.length, inputs.length)
    return sha(JSON.stringify(outcome.map((bundle, index) => {
      assert.ok(bundle)
      const expected = inputs[index]
      assert.equal(bundle.digest, expected.digest)
      assert.ok(bundle.files.has('bench000.js'))
      assert.deepEqual(bundle.files.get('icon.png'), icon)
      assert.equal(JSON.parse(bundle.files.get('package.json').toString('utf8')).name, expected.folder.split('/').at(-1))
      assert.deepEqual(JSON.parse(bundle.selection.toString('utf8')), { command: 'bench000', digest: expected.digest })
      return bundle.digest
    })))
  }
  function reader() {
    const calls = { active: 0, synchronous: 0, started: 0, joined: 0 }
    return {
      calls,
      read(jobs) { calls.synchronous++; return trialRead(jobs) },
      start(jobs) {
        assert.equal(calls.active, 0)
        const finish = trialStart(jobs)
        calls.started++; calls.active++
        return () => {
          try { return finish() }
          finally { calls.active--; calls.joined++ }
        }
      },
    }
  }
  const compactFolders = compact.map(input => input.folder)
  const capture = []
  readSavedMenuBundles(compactFolders.slice(0, 8), jobs => { capture.push(...jobs); return jobs.map(() => undefined) })
  assert.equal(capture.length, 8)
  const finish = trialStart(capture), output = finish()
  assert.throws(() => finish(), /Saved menu batch already finished/u)
  assert.deepEqual(output.verifyRevisions(), Array(8).fill(true))
  assert.deepEqual(output.verifyRevisions(), [])
  controls.oneShot = true

  const interrupted = compactFolders.slice(0, 16), interruptedReader = reader()
  interrupted.slice = function (offset, end) {
    if (offset === 8) throw new Error('Injected planning failure')
    return Array.prototype.slice.call(this, offset, end)
  }
  assert.throws(() => overlapRead(interrupted, interruptedReader.read, interruptedReader.start), /Injected planning failure/u)
  assert.deepEqual(interruptedReader.calls, { active: 0, synchronous: 0, started: 1, joined: 1 })
  controls.interruptedPlan = interruptedReader.calls

  const planning = reader(), originalLstat = fs.lstatSync
  let activeDuringPlanning, phaseReader = planning
  fs.lstatSync = (path, ...args) => {
    if (path === compactFolders[8] && activeDuringPlanning === undefined) activeDuringPlanning = phaseReader.calls.active
    return originalLstat(path, ...args)
  }
  syncBuiltinESMExports()
  try {
    verifyRead(readSavedMenuBundles(compactFolders.slice(0, 16), planning.read), compact.slice(0, 16))
    assert.equal(activeDuringPlanning, 0)
    activeDuringPlanning = undefined
    phaseReader = reader()
    verifyRead(overlapRead(compactFolders.slice(0, 16), phaseReader.read, phaseReader.start), compact.slice(0, 16))
    assert.equal(activeDuringPlanning, 1)
    controls.activeDuringPlanning = { baseline: 0, candidate: 1 }
  } finally {
    fs.lstatSync = originalLstat
    syncBuiltinESMExports()
  }
  const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]
  const scenarios = [
    ['full', full],
    ['mixed', [...full.slice(0, count / 2), ...compact.slice(count / 2)]],
    ['compact', compact],
  ]
  for (const [name, inputs] of scenarios) {
    const directories = inputs.map(input => input.folder)
    shapeSizes[name] = inputs.reduce((sum, input) => sum + input.size, 0)
    parity[name] = verifyRead(readSavedMenuBundles(directories, referenceRead), inputs)
    const measure = async (kind, round) => {
      checkResources(name + '-' + kind + '-' + round + '-start')
      await nextTurn()
      const { calls, read, start } = reader()
      const begin = performance.now(), cpu = process.cpuUsage()
      const outcome = overlapRead(directories, read, kind === 'candidate' ? start : undefined)
      const end = performance.now(), usage = process.cpuUsage(cpu)
      assert.deepEqual(calls, kind === 'candidate' ? { active: 0, synchronous: 0, started: 8, joined: 8 }
        : { active: 0, synchronous: 8, started: 0, joined: 0 })
      assert.equal(verifyRead(outcome, inputs), parity[name])
      checkResources(name + '-' + kind + '-' + round + '-end')
      return { kind, calls, durationMs: end - begin, cpuMs: (usage.user + usage.system) / 1000 }
    }
    await measure('baseline', 'warm')
    await measure('candidate', 'warm')
    for (let i = 0; i < rounds; i++) {
      const order = i % 2 === 0 ? ['baseline', 'candidate'] : ['candidate', 'baseline']
      const arms = []
      for (const kind of order) arms.push(await measure(kind, i + 1))
      const first = arms.find(arm => arm.kind === 'baseline'), second = arms.find(arm => arm.kind === 'candidate')
      rows.push({ name, round: i + 1, arms, savedMs: first.durationMs - second.durationMs, cpuRatio: second.cpuMs / first.cpuMs })
    }
  }
  const totals = Object.fromEntries(scenarios.map(([name]) => {
    const selected = rows.filter(row => row.name === name)
    return [name, { medianSavedMs: median(selected.map(row => row.savedMs)),
      faster: selected.filter(row => row.savedMs > 0).length, medianCpuRatio: median(selected.map(row => row.cpuRatio)) }]
  }))
  gateResult = { totals, passed: totals.full.medianSavedMs >= gate.fullMedianSavedMs && totals.full.faster >= gate.fullImprovedPairs
    && totals.mixed.medianSavedMs >= -gate.maxOtherMedianRegressionMs && totals.compact.medianSavedMs >= -gate.maxOtherMedianRegressionMs
    && Object.values(totals).every(row => row.medianCpuRatio <= gate.maxCpuRatio) }
} catch (error) { failure = String(error.stack ?? error) }
finally {
  // In a partial setup only remove entries with an exclusive-write receipt.
  // A failed or unexpected write leaves the tree available for reconciliation.
  try {
    assertBuildRoot()
    removal = removeRosterFixture(root, fixture ?? admitCreated())
    assert.throws(() => lstatSync(root), { code: 'ENOENT' })
  } catch (error) { failure = [failure, String(error.stack ?? error)].filter(Boolean).join('\n') }
}
checkout()
for (const pin of productInputs) assert.equal(strictFile(join(repo, pin.path)).sha256, pin.sha256)
assert.equal(strictFile(signedAddon).sha256, signedSha)
assert.equal(strictFile(compiled).sha256, compiledSha)
assert.deepEqual([strictFile(trialHeader).sha256, strictFile(join(buildRoot, 'bundle-files.ts')).sha256, strictFile(modulePath).sha256],
  [draftPins.header, draftPins.source, draftPins.bridge])
const result = { baseline, node: process.version, productInputs, compiledSha, signedSha, nodeApiSha256, draftPins, controls,
  gate, gateResult, rows, shapeSizes, parity, resources, tools, fixture: fixture && { root, sha256: fixture.sha256, totals: fixture.totals },
  removal, failure, partialWriteControl }
writeNew(join(buildRoot, 'result.json'), JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify({ phase: 'terminal', gateResult, removal, failure, rows: rows.length, ms: performance.now() - start }))
if (failure) process.exitCode = 1
