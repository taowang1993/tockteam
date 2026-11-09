import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, rmSync, statfsSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs'
import { createRequire, registerHooks } from 'node:module'
import { freemem, totalmem } from 'node:os'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { setImmediate as nextTurn } from 'node:timers/promises'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { digestFiles, readSavedMenuBundles } from '/Users/taowang/projects/tockteam/src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '/Users/taowang/projects/tockteam/src/user-raycast-file-modes.ts'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { checkDirectoryEnumeration } from './directory-controls-reviewed.mjs'

const repo = '/Users/taowang/projects/tockteam'
const buildRoot = dirname(fileURLToPath(import.meta.url))
const baseline = '131944e0cfdb99801b64e4603c4d497328f4f0b8'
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
const buildIdentity = ['16777234', '549339714', '501', '16832']
const assertBuildRoot = () => assert.deepEqual(identity(lstatSync(buildRoot, { bigint: true })), buildIdentity)
assertBuildRoot()
assert.equal(realpathSync(buildRoot), buildRoot)
assert.match(buildRoot, /^\/private\/tmp\/tockteam-native-menu-enumeration\.noindex\.[a-zA-Z0-9]+$/u)
checkout()

const productHeader = 'src/user-raycast-menu-bundle-native.h'
const productInputs = [productHeader, 'src/user-raycast-bundle-files.ts', 'src/user-raycast-file-modes.ts', 'scripts/user-raycast-roster-saved-state.mjs']
  .map(path => ({ path, sha256: strictFile(join(repo, path)).sha256 }))
const nativePath = join(buildRoot, 'enumeration-probe.node')
const pin = (path, expected) => {
  const result = strictFile(path)
  assert.equal(result.sha256, expected, path)
  return result.bytes
}
const inputs = {
  binary: [nativePath, '4ac88366877f9c83ec453bc5f13508a39a9917599cc4369543cd3d1e76ee4151'],
  nativeSource: [join(buildRoot, 'enumeration-probe.cc'), '60d0c198fcbe34c062dd76bbbc89f2f70ce00dc8de487429fe2f011186471298'],
  nativeHeader: [join(buildRoot, 'bundle-proof.h'), 'c770bc035d4d227af7e16da35095927a63a034231603112b3ea5567d5706b61a'],
  typescript: [join(buildRoot, 'bundle-files-enumerated.ts'), 'feaeea5004042542d75fcfbab20f0a06bc9b5c9d8a4207005b892419d97b1e26'],
  contract: [join(buildRoot, 'directory-controls-reviewed.mjs'), 'ad42ce47187c7e585211ece830e3f6baded356cd54a0a615d0da36def86fe7b5'],
  gate: [join(buildRoot, 'gate.json'), 'b2ed5c9559246fdac994be684e7342313f59d06a6e79656534f3926429ce95cb'],
}
for (const pair of Object.values(inputs)) pin(...pair)
const gate = JSON.parse(pin(...inputs.gate))
assert.equal(gate.sourceHead, baseline)
const arms = gate.arms
const security = () => {
  const names = execFileSync('/bin/ps', ['-axo', 'comm='], { encoding: 'utf8', timeout: 5000 })
  assert.ok(!names.split('\n').some(name => name.trim().split('/').at(-1) === 'SecurityAgent'))
}
security()
const native = createRequire(import.meta.url)(nativePath)
const nativeControls = checkDirectoryEnumeration(native, buildRoot)
const variantURL = pathToFileURL(join(repo, 'src/user-raycast-bundle-files.ts')).href + '?enumeration-probe'
const bytes = pin(...inputs.typescript)
const hook = registerHooks({load(url, context, next) {
  return url === variantURL ? { format: 'module-typescript', source: bytes, shortCircuit: true } : next(url, context)
}})
let readWithEnumeration
try { readWithEnumeration = (await import(variantURL)).readSavedMenuBundles }
finally { hook.deregister() }
const scanners = { relative: native.readDirectoryRelative, bulk: native.readDirectoryBulk }
function readArm(arm, directories, read, scan = scanners[arm]) {
  return arm === 'baseline' ? readSavedMenuBundles(directories, read) : readWithEnumeration(directories, read, scan)
}
const writeNew = (path, contents) => {
  assertBuildRoot()
  writeFileSync(path, contents, { flag: 'wx', mode: 0o600 })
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
    const nested = ['pack-a', 'pack-b', 'pack-b/deeper']
    if (index % 2) for (const name of nested) {
      const path = join(folder, name)
      mkdirSync(path, { mode: 0o700 })
      trackDirectory(path)
    }
    for (let i = 0; i < 124; i++) {
      const leaf = i === 0 ? 'bench000' : (i === 2 ? '雪-🧪-' : 'leaf-') + String(i).padStart(3, '0')
      const name = index % 2 && i !== 0 ? nested[i % nested.length] + '/' + leaf : leaf
      add(name + '.js', Buffer.from('throw Error("Inert Fixture ' + tag + ' ' + i + '")\n'), index % 3 === 0 && i === 1)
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
  assert.deepEqual([fixture.totals.files, fixture.totals.directories, fixture.totals.symlinks], [16384, 321, 0])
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
  function checkedMutation(arm) {
    const control = mkdtempSync(join(buildRoot, 'enumeration-mutation-'))
    const before = lstatSync(control).ino
    try {
      const locations = ['one', 'two'].map(name => join(control, name))
      for (const path of locations) {
        mkdirSync(path, { mode: 0o700 })
        writeNew(join(path, 'package.json'), '{"name":"fixture","commands":[{"name":"bench000","mode":"menu-bar"}]}')
        writeNew(join(path, 'icon.png'), icon)
        writeNew(join(path, 'bench000.js'), 'abcdefgh')
      }
      const edited = join(locations[0], 'bench000.js')
      utimesSync(edited, 1700000000, 1700000000)
      const sameFields = state => [state.dev, state.ino, state.mode, state.size, state.mtimeNs]
      const prior = lstatSync(edited, { bigint: true })
      let changed = false
      const original = readArm(arm, locations, native.startSavedMenuBatch)
      assert.ok(original.every(Boolean))
      const result = readArm(arm, locations, jobs => {
        assert.equal(jobs.length, 2)
        const finish = native.startSavedMenuBatch(jobs)
        return () => {
          const outputs = finish()
          assert.ok(outputs.every(Boolean))
          writeFileSync(edited, 'ABCDEFGH')
          utimesSync(edited, 1700000000, 1700000000)
          const after = lstatSync(edited, { bigint: true })
          assert.deepEqual(sameFields(after), sameFields(prior))
          assert.notEqual(after.ctimeNs, prior.ctimeNs)
          changed = true
          return outputs
        }
      })
      assert.equal(changed, true)
      assert.equal(result[0], undefined)
      assert.equal(result[1]?.digest, original[1].digest)
      symlinkSync('bench000.js', join(locations[0], 'link.js'))
      const withLink = readArm(arm, locations, native.startSavedMenuBatch)
      assert.equal(withLink[0], undefined)
      assert.equal(withLink[1]?.digest, original[1].digest)
      return { inPlaceEditRefused: true, symlinkRefused: true }
    } finally {
      assertBuildRoot()
      assert.equal(realpathSync(control), control)
      assert.equal(lstatSync(control).ino, before)
      rmSync(control, { recursive: true })
      assert.throws(() => lstatSync(control), { code: 'ENOENT' })
    }
  }
  for (const arm of arms) controls[arm] = checkedMutation(arm)
  function reader() {
    const calls = { active: 0, started: 0, joined: 0, verified: 0 }
    return {
      calls,
      start(jobs) {
        assert.equal(calls.active, 0)
        const finish = native.startSavedMenuBatch(jobs)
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
    let expectedJobs
    for (const arm of arms) {
      const planned = []
      const outcome = readArm(arm, directories, jobs => {
        planned.push(jobs)
        return native.startSavedMenuBatch(jobs)
      })
      assert.equal(planned.length, 8)
      assert.ok(planned.every(batch => batch.length === 8))
      const digest = verifyRead(outcome, inputs)
      if (arm === 'baseline') { expectedJobs = planned; parity[name] = digest }
      else {
        assert.deepEqual(planned, expectedJobs, name + ' ' + arm + ' checked job plans')
        assert.equal(digest, parity[name])
      }
    }
    const measure = async (arm, round) => {
      checkResources(name + '-' + arm + '-' + round + '-start')
      await nextTurn()
      const { calls, start } = reader()
      let directoriesScanned = 0, fallbacks = 0
      const scan = scanners[arm] && ((...args) => {
        const rows = scanners[arm](...args)
        directoriesScanned++
        if (rows === undefined) fallbacks++
        return rows
      })
      const begin = performance.now(), cpu = process.cpuUsage()
      const outcome = readArm(arm, directories, start, scan)
      const end = performance.now(), usage = process.cpuUsage(cpu)
      assert.deepEqual(calls, { active: 0, started: 8, joined: 8, verified: 8 })
      assert.equal(fallbacks, 0)
      assert.equal(directoriesScanned, arm === 'baseline' ? 0 : 160)
      assert.equal(verifyRead(outcome, inputs), parity[name])
      checkResources(name + '-' + arm + '-' + round + '-end')
      return { arm, calls, directoriesScanned, fallbacks, durationMs: end - begin, cpuMs: (usage.user + usage.system) / 1000 }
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
for (const pair of Object.values(inputs)) pin(...pair)
security()
const result = { baseline, node: process.version, productInputs, inputs, nativeControls, controls, jobPlansIdentical: !failure,
  gate, gateResult, rows, shapeSizes, parity, resources, tools, fixture: fixture && { root, sha256: fixture.sha256, totals: fixture.totals },
  removal, failure, partialWriteControl }
writeNew(join(buildRoot, 'result.json'), JSON.stringify(result, null, 2) + '\n')
console.log(JSON.stringify({ phase: 'terminal', gateResult, removal, failure, rows: rows.length, ms: performance.now() - start }))
if (failure) process.exitCode = 1
