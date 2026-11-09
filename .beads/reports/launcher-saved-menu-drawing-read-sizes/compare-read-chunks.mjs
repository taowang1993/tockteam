import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, statfsSync, unlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { freemem, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { digestFiles, readSavedMenuBundles } from '/Users/taowang/projects/tockteam/src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '/Users/taowang/projects/tockteam/src/user-raycast-file-modes.ts'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

const repo = '/Users/taowang/projects/tockteam'
const buildRoot = dirname(fileURLToPath(import.meta.url))
const baseline = 'd360a8f7d101d9fc461e3cf7915ead03436c8921'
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
const buildIdentity = ['16777234', '549322621', '501', '16832']
const assertBuildRoot = () => assert.deepEqual(identity(lstatSync(buildRoot, { bigint: true })), buildIdentity)
assertBuildRoot()
assert.equal(realpathSync(buildRoot), buildRoot)
assert.match(buildRoot, /^\/private\/tmp\/tockteam-native-menu-chunks\.noindex\.[a-zA-Z0-9]+$/u)
checkout()

const productHeader = 'src/user-raycast-menu-bundle-native.h'
const productInputs = [productHeader, 'src/user-raycast-bundle-files.ts', 'src/user-raycast-file-modes.ts', 'scripts/user-raycast-roster-saved-state.mjs']
  .map(path => ({ path, sha256: strictFile(join(repo, path)).sha256 }))
const bridge = '.beads/reports/launcher-saved-menu-native-revision-checks/source/trial-module.cc'
const header = strictFile(join(repo, productHeader))
assert.equal(header.sha256, 'c770bc035d4d227af7e16da35095927a63a034231603112b3ea5567d5706b61a')
const bridgeFile = strictFile(join(repo, bridge))
assert.equal(bridgeFile.sha256, 'bc5b9ecefd4ec8b5378f8506721d86a2a9968805b68b4f624adb8e2faaa7d4f1')
const marker = 'constexpr size_t chunkBytes = 256 * 1024;'
assert.equal(header.bytes.toString().split(marker).length, 2)
const writeNew = (path, bytes, mode = 0o600) => {
  assertBuildRoot()
  writeFileSync(path, bytes, { flag: 'wx', mode })
}
const security = () => {
  const names = execFileSync('/bin/ps', ['-axo', 'comm='], { encoding: 'utf8', timeout: 5000 })
  assert.ok(!names.split('\n').some(name => name.trim().split('/').at(-1) === 'SecurityAgent'))
}
const compiler = '/Library/Developer/CommandLineTools/usr/bin/clang++'
const sdk = '/Library/Developer/CommandLineTools/SDKs/MacOSX.sdk'
const headers = join(repo, '.stage/node-runtime/include/node')
const nodeApiSha256 = strictFile(join(headers, 'node_api.h')).sha256
const require = createRequire(import.meta.url)
const arms = ['256KiB', '1MiB', '2MiB']
const variants = new Map()
const gate = Object.freeze({ fullMedianSavedMs: 6, fullImprovedPairs: 5, maxOtherMedianRegressionMs: 3, maxCpuRatio: 1.05 })
for (const [index, arm] of arms.entries()) {
  const factor = [256, 1024, 2048][index]
  const source = index === 0 ? header.bytes : Buffer.from(header.bytes.toString().replace(marker, 'constexpr size_t chunkBytes = ' + factor + ' * 1024;'))
  const folder = join(buildRoot, arm)
  mkdirSync(folder, { mode: 0o700 })
  const modulePath = join(folder, 'proof.cc'), trialHeader = join(folder, 'bundle-proof.h'), compiled = join(folder, 'chunks-proof.node')
  writeNew(modulePath, bridgeFile.bytes)
  writeNew(trialHeader, source)
  security()
  run(compiler, ['-arch', 'arm64', '-mmacosx-version-min=12.0', '-isysroot', sdk, '-std=c++17', '-O2',
    '-Wall', '-Wextra', '-Werror', '-bundle', '-undefined', 'dynamic_lookup', '-I', headers, modulePath, '-o', compiled], 30000)
  security()
  run('/usr/bin/codesign', ['--verify', '--strict', compiled])
  security()
  const compiledSha = strictFile(compiled).sha256
  const native = require(compiled)
  assert.equal(typeof native.startSavedMenuBatch, 'function')
  variants.set(arm, { factor, start: native.startSavedMenuBatch, compiled, compiledSha, modulePath, trialHeader, sourceSha: sha(source) })
}
const count = 64, MiB = 1024 ** 2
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
  function reader(arm) {
    const native = variants.get(arm)
    const calls = { active: 0, started: 0, joined: 0, verified: 0 }
    return {
      calls,
      start(jobs) {
        assert.equal(calls.active, 0)
        const finish = native.start(jobs)
        calls.started++; calls.active++
        return () => {
          try {
            const result = finish()
            const check = Object.getOwnPropertyDescriptor(result, 'verifyRevisions')?.value
            assert.equal(typeof check, 'function')
            Object.defineProperty(result, 'verifyRevisions', { value: () => { calls.verified++; return check() } })
            return result
          } finally { calls.active--; calls.joined++ }
        }
      },
    }
  }
  const captured = []
  readSavedMenuBundles(compact.slice(0, 8).map(input => input.folder), jobs => {
    captured.push(...jobs)
    return jobs.map(() => undefined)
  })
  assert.equal(captured.length, 8)
  for (const [arm, native] of variants) {
    const finish = native.start(captured), output = finish()
    assert.throws(() => finish(), /Saved menu batch already finished/u)
    assert.deepEqual(output.verifyRevisions(), Array(8).fill(true))
    assert.deepEqual(output.verifyRevisions(), [])
    const [execution, files] = captured[0]
    const changed = [...files[0]]
    changed[7] += 1n
    const bad = native.start([[execution, [changed, ...files.slice(1)]], ...captured.slice(1)])()
    assert.equal(bad[0], undefined)
    assert.deepEqual(bad.verifyRevisions(), [false, ...Array(7).fill(true)])
    controls[arm] = { oneShot: true, wrongRevisionRefused: true }
  }
  const median = values => {
    const sorted = [...values].sort((a, b) => a - b), mid = sorted.length / 2
    return sorted.length % 2 ? sorted[Math.floor(mid)] : (sorted[mid - 1] + sorted[mid]) / 2
  }
  const scenarios = [
    ['full', full],
    ['mixed', [...full.slice(0, count / 2), ...compact.slice(count / 2)]],
    ['compact', compact],
  ]
  const order = [
    [0,1,2], [1,2,0], [2,0,1], [2,1,0], [1,0,2], [0,2,1],
  ]
  for (const [name, inputs] of scenarios) {
    const directories = inputs.map(input => input.folder)
    shapeSizes[name] = inputs.reduce((sum, input) => sum + input.size, 0)
    parity[name] = verifyRead(readSavedMenuBundles(directories, variants.get(arms[0]).start), inputs)
    const measure = async (arm, round) => {
      checkResources(name + '-' + arm + '-' + round + '-start')
      await nextTurn()
      const { calls, start } = reader(arm)
      const begin = performance.now(), cpu = process.cpuUsage()
      const outcome = readSavedMenuBundles(directories, start)
      const end = performance.now(), usage = process.cpuUsage(cpu)
      assert.deepEqual(calls, { active: 0, started: 8, joined: 8, verified: 8 })
      assert.equal(verifyRead(outcome, inputs), parity[name])
      checkResources(name + '-' + arm + '-' + round + '-end')
      return { arm, calls, durationMs: end - begin, cpuMs: (usage.user + usage.system) / 1000 }
    }
    for (const arm of arms) await measure(arm, 'warm')
    for (const [index, roundOrder] of order.entries()) {
      const passes = []
      for (const kind of roundOrder) passes.push(await measure(arms[kind], index + 1))
      rows.push({ name, round: index + 1, passes })
    }
  }
  gateResult = Object.fromEntries(arms.slice(1).map(arm => {
    const totals = Object.fromEntries(scenarios.map(([name]) => {
      const values = rows.filter(row => row.name === name).map(({ passes }) => {
        const a = passes.find(x => x.arm === arms[0]), b = passes.find(x => x.arm === arm)
        return { savedMs: a.durationMs - b.durationMs, cpuRatio: b.cpuMs / a.cpuMs }
      })
      return [name, { medianSavedMs: median(values.map(row => row.savedMs)),
        faster: values.filter(row => row.savedMs > 0).length, medianCpuRatio: median(values.map(row => row.cpuRatio)) }]
    }))
    return [arm, { totals, passed: totals.full.medianSavedMs >= gate.fullMedianSavedMs && totals.full.faster >= gate.fullImprovedPairs
      && totals.mixed.medianSavedMs >= -gate.maxOtherMedianRegressionMs && totals.compact.medianSavedMs >= -gate.maxOtherMedianRegressionMs
      && Object.values(totals).every(row => row.medianCpuRatio <= gate.maxCpuRatio) }]
  }))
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
for (const native of variants.values()) {
  assert.equal(strictFile(native.compiled).sha256, native.compiledSha)
  assert.equal(strictFile(native.trialHeader).sha256, native.sourceSha)
  assert.equal(strictFile(native.modulePath).sha256, bridgeFile.sha256)
}
security()
const variantPins = [...variants].map(([arm, { start: _start, ...pin }]) => ({ arm, ...pin }))
const result = { baseline, node: process.version, productInputs, nodeApiSha256, variants: variantPins, controls,
  gate, gateResult, rows, shapeSizes, parity, resources, tools, fixture: fixture && { root, sha256: fixture.sha256, totals: fixture.totals },
  removal, failure, partialWriteControl }
writeNew(join(buildRoot, 'result.json'), JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify({ phase: 'terminal', gateResult, removal, failure, rows: rows.length, ms: performance.now() - start }))
if (failure) process.exitCode = 1
