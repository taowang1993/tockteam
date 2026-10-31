import assert from 'node:assert/strict'
import { lstatSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, basename, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { repo, workBase, node, record, verifyPins, verifyTree, sha256 } from './parallel-hash-inputs.mjs'

const phase = process.argv[2], root = process.env.TOCKTEAM_PARALLEL_HASH_ROOT
assert.equal(phase, 'measure')
assert.equal(dirname(root), workBase)
assert.match(basename(root), /^parallel-hash-experiment\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
assert.equal(process.execPath, node)
assert.equal(process.version, 'v24.20.0')
for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE']) assert.equal(process.env[key], undefined)
const originalHome = process.env.HOME, ownerPath = join(root, 'owner.json'), ownerBytes = readFileSync(ownerPath), owner = JSON.parse(ownerBytes), ownerPin = record(ownerPath)
assert.ok(typeof originalHome === 'string' && originalHome.length > 0)
assert.equal(process.arch, owner.nodeAbi.arch)
assert.equal(process.versions.modules, owner.nodeAbi.modules)
assert.equal(process.versions.v8, owner.nodeAbi.v8)
for (const [key, value] of Object.entries(owner.nodeAbi.options)) assert.equal(process.config.variables[key], value)
const assertRoot = () => {
  const stat = lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.dev === owner.dev && stat.ino === owner.ino && stat.uid === owner.uid && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700 && realpathSync(root) === root)
  assert.deepEqual(record(ownerPath), ownerPin)
  assert.ok(readFileSync(ownerPath).equals(ownerBytes))
  assert.equal(process.env.HOME, originalHome)
}
const verifyInputs = () => {
  assertRoot()
  const prior = JSON.parse(readFileSync(join(owner.reuse.root, 'owner.json')))
  const priorStat = lstatSync(owner.reuse.root)
  assert.ok(priorStat.isDirectory() && !priorStat.isSymbolicLink() && prior.root === owner.reuse.root && priorStat.dev === prior.dev && priorStat.ino === prior.ino && priorStat.uid === prior.uid && prior.uid === process.getuid() && (priorStat.mode & 0o777) === 0o700 && realpathSync(owner.reuse.root) === owner.reuse.root)
  verifyPins([...owner.sources, ...owner.proofPins, ...owner.frozenProofPins, ...owner.supportPins, ...owner.reusePins, owner.nodePin, owner.modulePin])
  verifyTree(join(repo, 'dist'), owner.dist)
  verifyTree(owner.includeRoot, owner.headers)
  verifyTree(owner.cppIncludeRoot, owner.cppHeaders)
  for (const row of owner.sdkLinks) assert.equal(realpathSync(row.path), row.target)
  assertRoot()
}
const writeOwned = (name, value) => { assertRoot(); writeFileSync(join(root, name), JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 }); assertRoot() }
const receipt = { phase, startedAt: new Date().toISOString(), ownerSha256: sha256(ownerBytes), inputsBefore: false, inputsAfter: false, checksPassed: false, reusedBoundaryChecks: 89, reusedFrom: owner.reuse.root, oneGiBMeasurementComplete: false, productMutation: false, guiOrAppRun: false }
try {
  let launched
  for (let attempt = 0; attempt < 500 && !launched; ++attempt) {
    try { launched = JSON.parse(readFileSync(join(root, 'measure-launched.json'))) }
    catch (error) { if (error.code !== 'ENOENT') throw error; await new Promise(resolve => setTimeout(resolve, 20)) }
  }
  assert.ok(launched && launched.pid === process.pid && launched.phase === phase && launched.homePreserved)
  assert.equal(launched.node, node)
  assert.equal(launched.driver, join(root, 'frozen', 'parallel-hash-driver.mjs'))
  verifyInputs()
  receipt.inputsBefore = true
  assert.equal(owner.modulePin.sha256, owner.reuse.moduleSha256)
  const native = createRequire(import.meta.url)(owner.modulePin.path)
  const { runMeasurement } = await import(pathToFileURL(join(root, 'frozen', 'parallel-hash-limited-measure.mjs')).href)
  const measurement = runMeasurement(native, owner.decision)
  assert.equal(measurement.checksPassed, true)
  measurement.oneGiBMeasurementComplete = false
  measurement.reusedBoundaryChecks = 89
  writeOwned('measurement.json', measurement)
  receipt.measurement = { medians: measurement.medians, fractionOfNode: measurement.fractionOfNode, maximumNativeFourBatchMs: measurement.maximumNativeFourBatchMs, materialGain: measurement.materialGain }
  verifyInputs()
  receipt.inputsAfter = true
  receipt.checksPassed = true
} catch (error) { receipt.failure = error.stack ?? String(error); console.error(receipt.failure); process.exitCode = 1 }
finally {
  receipt.endedAt = new Date().toISOString()
  receipt.homePreserved = process.env.HOME === originalHome
  writeOwned('measure-driver.json', receipt)
  console.log(JSON.stringify({ checksPassed: receipt.checksPassed, failure: receipt.failure, ...receipt.measurement }))
}
