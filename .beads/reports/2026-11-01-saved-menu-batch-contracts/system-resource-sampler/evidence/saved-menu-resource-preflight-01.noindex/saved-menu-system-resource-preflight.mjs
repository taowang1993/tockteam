import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const toolDirectory = dirname(fileURLToPath(import.meta.url))
const repository = '/Users/taowang/projects/tockteam'
const samplingDirectory = join(repository, '.cache')
const nodePath = join(repository, '.stage/node-runtime/bin/node')
assert.equal(process.argv.length, 2)
assert.deepEqual(process.execArgv, [])
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE', 'NODE_V8_COVERAGE', 'NODE_COMPILE_CACHE']) assert.equal(process.env[key], undefined)
assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
assert.equal(realpathSync(process.execPath), nodePath)
assert.equal(process.version, 'v24.20.0')
assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53')
assert.equal(process.arch, 'arm64')
assert.equal(process.platform, 'darwin')
assert.equal(realpathSync(toolDirectory), toolDirectory)

const frozen = JSON.parse(readFileSync(join(toolDirectory, 'frozen.json')))
const expectedNames = [
  'saved-menu-system-resource-preflight.mjs',
  'saved-menu-snapshot-system-sampler.mjs',
  'saved-menu-snapshot-resources.mjs',
  'saved-menu-snapshot-port-promises.mjs',
].sort()
assert.deepEqual(frozen.files.map(row => row.name).sort(), expectedNames)
function sourceGuard() {
  for (const row of frozen.files) {
    const path = join(toolDirectory, row.name), stat = lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.size <= 65536)
    const bytes = readFileSync(path)
    assert.equal(bytes.length, row.bytes)
    assert.equal(createHash('sha256').update(bytes).digest('hex'), row.sha256)
  }
}
sourceGuard()
const { readSnapshotSystemResources } = await import('./saved-menu-snapshot-system-sampler.mjs')
const { createSnapshotResourceBoundary } = await import('./saved-menu-snapshot-resources.mjs')
sourceGuard()

function directoryPin(path) {
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()))
  assert.equal(realpathSync(path), path)
  return { dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode) }
}
const before = { repository: directoryPin(repository), cache: directoryPin(samplingDirectory) }
let sample, record, refusalCode = null, readCount = 0
const boundary = createSnapshotResourceBoundary({ readResources() {
  readCount++
  sample = readSnapshotSystemResources(samplingDirectory)
  return sample.values
} })
try { record = boundary.check('read-only-preflight') }
catch (error) {
  assert.equal(error.code, 'SNAPSHOT_RESOURCE_REFUSED')
  refusalCode = error.code
  record = error.record
}
const after = { repository: directoryPin(repository), cache: directoryPin(samplingDirectory) }
assert.deepEqual(after, before)
sourceGuard()
assert.equal(readCount, 1)
assert.equal(boundary.snapshots().length, 1)
const report = {
  schemaVersion: 1,
  scope: 'One read-only resource preflight; these estimates do not reserve resources or authorize a later launch.',
  samplingDirectory, before, after, directoryIdentityUnchanged: true,
  runtime: { path: nodePath, node: process.version, abi: process.versions.modules, v8: process.versions.v8, arch: process.arch,
    nodeExecArguments: process.execArgv, preloadEnvironmentClear: true, coverageEnvironmentClear: true,
    compileCacheDisabled: true, environmentKeys: Object.keys(process.env).sort() },
  sourceFiles: frozen.files,
  readCount, sample, policy: record, refusalCode,
  actualHostResourcesRead: true,
  nativeAddonLoaded: false,
  largeFixtureCreated: false,
  driverLaunched: false,
  performanceMeasured: false,
  launchApproved: false,
}
const output = JSON.stringify(report, null, 2) + '\n'
assert.ok(Buffer.byteLength(output) <= 128 * 1024)
process.stdout.write(output)
process.exitCode = record.passed ? 0 : 2
