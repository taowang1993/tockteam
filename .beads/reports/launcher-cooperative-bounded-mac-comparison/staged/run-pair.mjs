import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'
import { createUserRaycastOwnedTemporary } from '/Users/taowang/projects/tockteam/scripts/user-raycast-owned-temporary.mjs'
import { hasRestoreAdmission, parseProofRecord, readRetryableRestoreAdmission, RESTORE_ADMISSION, RESTORE_RETRY_LIMIT,
  retainProofRecord, runRestoreArms } from './proof-observation.mjs'

const repo = '/Users/taowang/projects/tockteam', stage = dirname(fileURLToPath(import.meta.url)), work = dirname(stage), cache = join(repo, '.cache')
const head = '9776c0522ff2ea61e8ea258a378a3add864c2d7a'
const order = ['baseline', 'candidate', 'candidate', 'baseline']
const gates = { minimumMedianPairedMaximumGapSavingsMs: 10, requireBothMaximumGapPairsFaster: true, maximumMedianMeasuredMainCpuRatio: 1.15,
  eachPassLiveWindowMs: 500, discoveryYielding: true, fourDistinctOwnedColdLaunches: true,
  macMemoryDefinition: 'HOST_VM_INFO.free+inactive+purgeable', identicalMemoryReaderForBothRoles: true, normalKernelPressureRequired: true,
  nativeMemoryQueryWithoutSubprocesses: true, minimumFixtureStartFreeBytes: 4 * 1024 ** 3,
  minimumHostAvailableBeforeLaunchBytes: Math.ceil(10.4 * 1024 ** 3), minimumImmediateHostAvailableBytes: Math.ceil(8.5 * 1024 ** 3), minimumHostFreeBytes: 512 * 1024 ** 2,
  minimumAvailableBeforeLaunchBytes: 4 * 1024 ** 3, consecutiveHostReadings: 3, hostWaitSeconds: 150, restoreAdmission: RESTORE_ADMISSION,
  maxAdmissionRetries: RESTORE_RETRY_LIMIT, recoveryDelayMs: 20000 }
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const pin = path => ({ path, ...fingerprintMacBundleFile(path), identity: full(lstatSync(path, { bigint: true })) })
const directory = path => {
  assert.equal(realpathSync(path), path)
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && stat.uid === BigInt(process.getuid()))
  return full(stat)
}
function checked(path, expected, maximum = 65536) {
  const before = pin(path)
  if (typeof expected === 'string') assert.equal(before.sha256, expected)
  else if (expected) assert.deepEqual(before, expected)
  assert.ok(before.bytes <= maximum)
  const bytes = readFileSync(path)
  assert.equal(hash(bytes), before.sha256)
  assert.deepEqual(full(lstatSync(path, { bigint: true })), before.identity)
  return { before, bytes }
}
function json(path, expected, maximum) {
  const value = checked(path, expected, maximum)
  return parseProofRecord(value.before, value.bytes)
}
function ownedStage() {
  const identity = directory(stage)
  assert.deepEqual([identity.dev, identity.ino, identity.uid, identity.mode], ["16777234","577726521","501","16832"])
}
function save(path, value) {
  ownedStage()
  assert.notEqual(value, undefined)
  writeFileSync(path, Buffer.isBuffer(value) ? value : JSON.stringify(value, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  return pin(path)
}
const git = (...args) => execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', repo, '-c', 'core.fsmonitor=false', ...args],
  { timeout: 15000, maxBuffer: 1024 * 1024 })
function checkout() {
  assert.equal(git('rev-parse', 'HEAD').toString().trim(), head)
  assert.equal(git('status', '--porcelain=v1', '--untracked-files=normal').length, 0)
}
const processList = () => execFileSync('/bin/ps', ['-axo', 'pid=,lstart=,comm='], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024, timeout: 5000 })
function noSecurityAgent() {
  assert.ok(!processList().split('\n').some(line => /(?:\/|\s)SecurityAgent\s*$/u.test(line)), 'SecurityAgent is present')
}
const liveIdentities = () => new Set(processList().split('\n').flatMap(line => {
  const match = line.match(/^\s*(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+.+$/u)
  return match ? [match[1] + ':' + match[2]] : []
}))

assert.equal(process.cwd(), repo)
assert.equal(process.version, 'v24.20.0')
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
const env = { HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1',
  __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52', TMPDIR: stage }
assert.deepEqual({ ...process.env }, env)
assert.ok(process.argv.length === 5 || process.argv.length === 6)
const [candidateProofSha, setupSha, modulesSha] = process.argv.slice(2)
const preflightOnly = process.argv.length === 6
if (preflightOnly) assert.equal(process.argv[5], '--preflight-only')
assert.equal(candidateProofSha, '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535')
for (const digest of [setupSha, modulesSha]) assert.match(digest, /^[a-f0-9]{64}$/u)
ownedStage(); checkout(); noSecurityAgent()
const setup = json(join(stage, 'fixture-setup.json'), setupSha)
const inventory = json(setup.data.inventory.path, setup.data.inventory, 16 * 1024 * 1024)
const modules = json(join(stage, 'restore-modules.json'), modulesSha, 256 * 1024)
const memoryProof = modules.data.memoryProof
assert.deepEqual(pin(memoryProof.path), memoryProof)
assert.equal(memoryProof.sha256, 'aa3eba59685297a74e649f6c46e547af0294bd819cd65cc15cd849e626d158f0')
assert.equal(setup.data.head, head); assert.equal(modules.data.head, head)
assert.equal(setup.data.preAdmission.minimumFreeBytes, gates.minimumFixtureStartFreeBytes)
assert.equal(setup.data.preAdmission.minimumAvailableBytes, gates.minimumHostAvailableBeforeLaunchBytes)
assert.deepEqual(setup.data.preAdmission.readings.map(row => row.consecutive), [1, 2, 3])
const seedResources = json(setup.data.resourceHistory.path, setup.data.resourceHistory, 2 * 1024 ** 2)
const lastSeedReadings = seedResources.data.filter(row => row.stage === 'pre-admission').slice(-3)
assert.equal(lastSeedReadings.length, 3)
for (const [index, row] of lastSeedReadings.entries()) {
  assert.equal(row.passed, true)
  assert.ok(row.freeMemory >= setup.data.preAdmission.minimumFreeBytes && row.availableMemory >= setup.data.preAdmission.minimumAvailableBytes)
  assert.deepEqual(setup.data.preAdmission.readings[index], { freeMemory: row.freeMemory, availableMemory: row.availableMemory, consecutive: index + 1 })
}
assert.deepEqual(modules.data.modules.map(({ role, revision }) => [role, revision]), [
  ['baseline', 'd0375ab430a4c35fd2606fc76fad2de47a1b5063'],
  ['candidate', 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'],
])
assert.deepEqual(modules.data.fixtureSetup, setup.pin)
assert.equal(setup.data.witness.restored, true)
assert.deepEqual([setup.data.policy.errors, setup.data.policy.unknownOutcomes, setup.data.addons.hashLoads], [0, 0, 0])
assert.ok(setup.data.policy.attempts > 0 && setup.data.policy.attempts === setup.data.policy.returnedUndefined)
assert.equal(inventory.data.sha256, setup.data.inventoryEntrySha256)
assert.equal(inventory.data.root, setup.data.root)
assert.deepEqual(inventory.data.totals, { files: 25415, directories: 329, bytes: 3292041188, symlinks: 0 })
const fixtureReader = pin(join(stage, 'verify-fixture.mjs'))
assert.equal(fixtureReader.sha256, '271ae4b8a34941e580ddbb959675eba29ee20b818c66dc5cb5178c2781226170')
const observationModule = pin(join(stage, 'proof-observation.mjs'))
assert.equal(observationModule.sha256, 'e3d2d23c9935dae206f31924771cdee5532e23a9165c51417c550acba06d54e1')
const fixtureChecks = []
function fixtureMemory() {
  const sample = readSnapshotSystemResources(cache)
  assert.deepEqual(sample.failures, [])
  const vm = execFileSync('/usr/bin/vm_stat', [], { encoding: 'utf8', timeout: 5000, maxBuffer: 65536 })
  const page = Number(vm.match(/page size of (\d+) bytes/)[1])
  const fileBacked = Number(vm.match(/^File-backed pages:\s+(\d+)\.$/m)[1]) * page
  return { freeMemory: sample.values.freeMemory, availableMemory: sample.values.availableMemory, rss: sample.values.rss, fileBacked }
}
function fixture(role, index, attempt, boundary) {
  assert.deepEqual(pin(fixtureReader.path), fixtureReader)
  const before = fixtureMemory()
  const output = execFileSync(process.execPath, [fixtureReader.path, inventory.pin.sha256], { cwd: repo, env,
    encoding: 'utf8', timeout: 90000, maxBuffer: 65536 })
  const after = fixtureMemory()
  const verification = JSON.parse(output)
  assert.deepEqual([verification.root, verification.inventorySha256, verification.receiptSha256, verification.openedFiles, verification.hintedFiles, verification.hooksRestored],
    [inventory.data.root, inventory.data.sha256, inventory.pin.sha256, 25415, 196, true])
  assert.deepEqual(verification.totals, inventory.data.totals)
  assert.deepEqual(pin(fixtureReader.path), fixtureReader)
  const row = { role, index: index + 1, attempt, boundary, before, after, verification }
  fixtureChecks.push(row)
  console.log(JSON.stringify({ phase: 'outer-fixture-verified', role, index: index + 1, attempt, boundary,
    beforeFree: before.freeMemory, afterFree: after.freeMemory, fileBackedDelta: after.fileBacked - before.fileBacked,
    hintedFiles: verification.hintedFiles, workerMs: verification.elapsedMs }))
}
const proofs = new Map([
  ['baseline', json(join(cache, 'raycast-private-mac-package.noindex-H4cR2m/result.json'), 'efeb8e5e2fc23498448f2f9e255afe8f86e88bc919973db11f14c1d00ab3fc4f')],
  ['candidate', json(join(cache, 'raycast-private-mac-package.noindex-dDaNco/result.json'), candidateProofSha)],
])
for (const [role, proof] of proofs) {
  assert.equal(proof.data.work, dirname(proof.pin.path))
  assert.equal(proof.data.signatureVerified, true); assert.equal(proof.data.installed, false); assert.equal(proof.data.launched, false)
  assert.equal(proof.data.inspection.native.sha256, role === 'baseline'
    ? 'b1f8a614c68b5075f644927e44459bd7f9c6c7243056d81761d387e14bc0947c'
    : '3b2385202f515399f8e65308a50c12912b5b86831b310ad3db7a0d977a7c3b98')
  assert.equal(proof.data.inspection.main.sha256, role === 'baseline'
    ? '7e0feca5b7a6225736c682b62eae62d43b4209981059d0d60c8c8b3a230e627a'
    : '6f03987a51d2ad00e8a1cd627e3ebb56609c83c0759257a3f4a60acbbbff84f5')
  assert.equal(pin(proof.data.inspection.appPath).sha256, proof.data.inspection.archive.sha256)
  assert.equal(pin(proof.data.inspection.native.path).sha256, proof.data.inspection.native.sha256)
}
const fixedSources = [
  [join(stage, 'owned-supervisor.mjs'), 'efdcc126d9652127f0973c278bed79c41dce6711fc6200895d21c7d3916d96d3'],
  [join(work, 'launcher-packaged-command-worker-03.mjs'), 'a6284fcff9433863955748c31459df46656effe2b1c8e0090ddc26b295c298b0'],
  [join(repo, 'scripts/raycast-packaged-desktop-proof.mjs'), '2303c40d2d3bdb633db0528684d4031bda4b47921d45cca5db42f493a154c13b'],
  [join(repo, 'scripts/tocktutor-installed-proof.mjs'), '9ad973ad223fa6adac767f98539e96acd8fe4d794ee8d21a96bab933228df2ff'],
  [join(repo, 'scripts/trusted-raycast-process.mjs'), '0295854fbf849ee2a79c0014a8fe9bff96166137009277b0d9e1d0a0cb8540e5'],
]
const [controller, worker, proofModule, lifecycleModule, cleanupModule] = fixedSources.map(([path, sha]) => {
  const value = pin(path); assert.equal(value.sha256, sha); return value
})
const operationalSources = [pin(fileURLToPath(import.meta.url)), ...[
  'scripts/user-raycast-roster-saved-state.mjs',
  'scripts/user-raycast-owned-temporary.mjs',
].map(relative => {
  const value = pin(join(repo, relative))
  assert.equal(hash(git('show', head + ':' + relative)), value.sha256)
  return value
})]
const rosterSource = operationalSources.find(row => row.path === join(repo, 'scripts/user-raycast-roster-saved-state.mjs'))
assert.deepEqual(rosterSource, setup.data.helperPins.find(row => row.path === rosterSource.path))
const nodePin = pin(process.execPath)
assert.equal(nodePin.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const oldClosure = json(join(work, 'launcher-saved-menu-tick-cpu-native-closure-01.json'),
  '7ad8b9cb40691d33b8f2b72901ec2063ad31a3e525d900040e099c9174488a15')
const runnerClosure = oldClosure.data.paths.map(old => {
  assert.ok(old.path.startsWith(repo + '/'))
  const selected = pin(old.path)
  assert.equal(hash(git('show', head + ':' + old.path.slice(repo.length + 1))), selected.sha256)
  return selected
})
assert.equal(runnerClosure.length, 164)
const hudObservation = pin(join(repo, 'scripts/raycast-owned-hud-observation.mjs'))
assert.equal(hash(git('show', head + ':scripts/raycast-owned-hud-observation.mjs')), hudObservation.sha256)
assert.ok(!runnerClosure.some(row => row.path === hudObservation.path))
runnerClosure.push(hudObservation)
assert.equal(runnerClosure.length, 165)
const historical = json(join(repo, '.beads/reports/launcher-saved-menu-tick-cpu/evidence/native-app.json'),
  '7c4c556c332c276199f4be25308288d3301299709e0f98c209e51d208ab687f9', 256 * 1024)
const wiresOf = rows => rows.map(row => [row.title, row.wireSha256])
const historicalWires = wiresOf(historical.data.savedMenuRestore.result.buttons)
assert.equal(historicalWires.length, 64)
const macMemoryReader = pin(join(repo, 'scripts/user-raycast-proof-mac-resources.mjs'))
assert.equal(macMemoryReader.sha256, '3baf81377b7aab1b2c578555ab143c9362e6c2cf927888cb17f10651933b4bf6')
const resourcePins = [...setup.data.helperPins.filter(row => /saved-menu-snapshot-(?:resources|system-sampler|port-promises)\.mjs$/u.test(row.path)), macMemoryReader]
for (const selected of resourcePins) assert.deepEqual(pin(selected.path), selected)
if (preflightOnly) {
  assert.equal(gates.minimumHostAvailableBeforeLaunchBytes, Math.ceil(10.4 * 1024 ** 3))
  assert.equal(gates.minimumHostFreeBytes, 512 * 1024 ** 2)
  assert.equal(gates.minimumImmediateHostAvailableBytes, Math.ceil(8.5 * 1024 ** 3))
  assert.equal(gates.minimumAvailableBeforeLaunchBytes, 4 * 1024 ** 3)
  assert.deepEqual(modules.data.modules[0].inputs.map(row => row.path), modules.data.modules[1].inputs.map(row => row.path))
  for (const variant of modules.data.modules) {
    assert.equal(variant.inputs.length, 125, `Expected 125 compiled inputs for ${variant.role}`)
    assert.deepEqual(pin(variant.module.path), variant.module)
    assert.deepEqual(captureRosterFixture(variant.root), variant.tree)
    for (const selected of variant.inputs) {
      const { compiledSourceSha256: _, compiledSourceBytes: __, ...wire } = selected
      assert.deepEqual(pin(wire.path), wire)
    }
  }
  console.log(JSON.stringify({ phase: 'paired-restore-preflight-passed', head, candidateProof: proofs.get('candidate').pin,
    setup: setup.pin, modules: modules.pin, fixtureReader, observationModule, fixedSources: [controller, worker, proofModule, lifecycleModule, cleanupModule],
    builderInputCount: modules.data.modules.map(row => row.inputs.length), gates }))
  process.exit(0)
}
const { createSnapshotResourceBoundary } = await import(pathToFileURL(join(work, 'saved-menu-snapshot-resources.mjs')).href)
const { readSnapshotSystemResources } = await import(pathToFileURL(join(work, 'saved-menu-snapshot-system-sampler.mjs')).href)
const resources = createSnapshotResourceBoundary({ readResources() {
  const read = readSnapshotSystemResources(cache)
  assert.deepEqual(read.failures, [])
  return read.values
} })
const { runPackagedAppProof } = await import(pathToFileURL(controller.path).href)
const runsRoot = join(stage, 'runs')
mkdirSync(runsRoot, { mode: 0o700 })
const plan = save(join(runsRoot, 'plan.json'), { head, order, gates, fixture: setup.pin, modules: modules.pin, fixtureReader,
  observationModule,
  baseline: proofs.get('baseline').pin, candidate: proofs.get('candidate').pin, historicalWireDigest: hash(JSON.stringify(historicalWires)),
  authority: 'User October 26 main-display approval for own inactive Electron only' })
console.log(JSON.stringify({ phase: 'paired-restore-plan', plan, order, gates }))
const observations = [], admissionRefusals = []
let mayRemoveFixture = true, primaryFailure, fixtureRetirement, moduleRetirements = []

async function waitForHostHeadroom(role, index) {
  let last, consecutive = 0
  for (let seconds = 0; seconds <= gates.hostWaitSeconds; seconds++) {
    const sample = readSnapshotSystemResources(cache)
    assert.deepEqual(sample.failures, [])
    const { freeMemory, availableMemory } = sample.values
    consecutive = availableMemory >= gates.minimumHostAvailableBeforeLaunchBytes && freeMemory >= gates.minimumHostFreeBytes ? consecutive + 1 : 0
    last = { role, index: index + 1, seconds, freeMemory, availableMemory, consecutive }
    if (consecutive >= gates.consecutiveHostReadings) return last
    if (seconds % 15 === 0) {
      noSecurityAgent()
      console.log(JSON.stringify({ phase: 'waiting-for-host-headroom', ...last }))
    }
    if (seconds < gates.hostWaitSeconds) await new Promise(resolve => setTimeout(resolve, 1000))
  }
  throw new Error('Host prelaunch headroom refused ' + JSON.stringify(last))
}

async function launch(role, index, attempt) {
  if (index > 0 && attempt === 1) await new Promise(resolve => setTimeout(resolve, 250))
  noSecurityAgent(); checkout(); fixture(role, index, attempt, 'prelaunch')
  const proof = proofs.get(role), variant = modules.data.modules.find(row => row.role === role)
  assert.equal(variant.inputs.length, 125, `Expected 125 compiled inputs for ${role}`)
  assert.deepEqual(pin(variant.module.path), variant.module)
  assert.deepEqual(captureRosterFixture(variant.root), variant.tree)
  for (const selected of variant.inputs) {
    const { compiledSourceSha256: _, compiledSourceBytes: __, ...wire } = selected
    assert.deepEqual(pin(wire.path), wire)
  }
  const hostAdmission = await waitForHostHeadroom(role, index)
  noSecurityAgent(); resources.check('before-launch'); checkout()
  const codePins = [...new Map([
    controller, worker, proofModule, lifecycleModule, cleanupModule, observationModule, fixtureReader, nodePin, ...operationalSources, ...runnerClosure, proof.pin,
    pin(proof.data.inspection.appPath), pin(proof.data.inspection.native.path),
    variant.module, memoryProof, setup.pin, inventory.pin, modules.pin, plan, ...resourcePins,
  ].map(row => [row.path, row])).values()]
  const immediateHost = readSnapshotSystemResources(cache)
  assert.deepEqual(immediateHost.failures, [])
  assert.ok(immediateHost.values.availableMemory >= gates.minimumImmediateHostAvailableBytes, 'Immediate pre-spawn available memory is below 8.5 GiB')
  assert.ok(immediateHost.values.freeMemory >= gates.minimumHostFreeBytes, 'Immediate pre-spawn free memory is below 512 MiB')
  assert.ok(immediateHost.values.availableMemory >= gates.minimumAvailableBeforeLaunchBytes, 'Immediate pre-spawn available memory is below 4 GiB')
  hostAdmission.immediatelyBeforeSpawn = { freeMemory: immediateHost.values.freeMemory, availableMemory: immediateHost.values.availableMemory }
  const receiptDir = join(runsRoot, String(index + 1).padStart(2, '0') + '-' + role + '-attempt-' + attempt)
  mkdirSync(receiptDir, { mode: 0o700 })
  const root = mkdtempSync(join(cache, 'raycast-overlap-supervision.noindex-'))
  const owner = createUserRaycastOwnedTemporary(root); owner.pin()
  const tmp = join(root, 'tmp'); mkdirSync(tmp, { mode: 0o700 })
  const scope = {
    schema: 'raycast-packaged-app-launch/v1', role, attempt, sourceRevision: head, signedProduct: variant.revision, parent: cache, parentIdentity: directory(cache),
    root, rootIdentity: directory(root), node: process.execPath, environment: { ...env, TMPDIR: tmp }, controller, worker, proofModule, lifecycleModule, cleanupModule,
    codePins, hostAdmission, consumerRootKind: 'uninstalled-private-copy',
    limits: { deadlineMs: 1800000, eachLogBytes: 65536, phaseFiles: 128, starts: 1 },
    authority: { ownInactiveApp: true, preserveHome: true, mockKeychainFirst: true, preEntryPlacement: true, stopOnNewSecurityAgent: true,
      noGlobalInput: true, noExtensionExecution: true, systemInstallation: false, liveWindowMs: 500, oneLaunch: true },
    appArgs: ['--main-display-authorized', '--package-proof=' + proof.pin.path, '--package-proof-sha256=' + proof.pin.sha256,
      '--saved-menu-restore-only', '--saved-menu-restore-module=' + variant.module.path, '--saved-menu-restore-module-sha256=' + variant.module.sha256],
  }
  const scopeBytes = Buffer.from(JSON.stringify(scope) + '\n')
  assert.ok(scopeBytes.length <= 65536)
  const scopePin = save(join(receiptDir, 'scope.json'), scopeBytes)
  let terminal, fail, appPin, removedRoot, removedConsumer, sourceCensus
  try {
    process.env.TMPDIR = tmp
    mayRemoveFixture = false
    try { terminal = await runPackagedAppProof(scopePin) }
    catch (error) { fail = error; terminal = error.terminal }
    if (!terminal) throw fail ?? new Error('Missing supervisor terminal receipt')
    const terminalRead = json(terminal.path, terminal)
    const result = terminalRead.data
    assert.deepEqual(result.scope, scopePin)
    retainProofRecord(terminalRead, bytes => save(join(receiptDir, 'supervisor.json'), bytes))
    for (const log of result.logs) {
      const bytes = checked(log.path, log.sha256).bytes
      save(join(receiptDir, basename(log.path)), bytes)
    }
    assert.equal(result.stopped, true, 'Retirement could not be verified')
    let appReport, protectedCount
    const consumer = result.consumerRoot
    if (consumer) {
      assert.match(consumer, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
      assert.equal(result.consumerPhase.root, consumer)
      const consumerOwner = createUserRaycastOwnedTemporary(consumer); consumerOwner.pin()
      let consumerStopped = false
      try {
        const appReceipt = json(join(consumer, 'result.json'), undefined, 256 * 1024)
        appReport = appReceipt.data
        assert.equal(appReport.root, consumer)
        assert.deepEqual(appReport.remainingOwned, [])
        assert.deepEqual(appReport.unownedMarkerMatches, [])
        appPin = retainProofRecord(appReceipt, bytes => save(join(receiptDir, 'app.json'), bytes))
        protectedCount = json(join(consumer, 'protected-files.json'), undefined, 8 * 1024 * 1024).data.length
        const rows = [...result.observedProcesses, ...appReport.processTree], active = liveIdentities()
        sourceCensus = new Set(rows.map(row => row.pid + ':' + row.birth))
        assert.ok([...sourceCensus].every(key => !active.has(key)))
        consumerStopped = true
        mayRemoveFixture = true
      } finally {
        if (consumerStopped) {
          consumerOwner.remove()
          assert.throws(() => lstatSync(consumer), { code: 'ENOENT' })
          removedConsumer = consumer
        }
      }
    } else mayRemoveFixture = true
    owner.remove()
    assert.throws(() => lstatSync(root), { code: 'ENOENT' })
    removedRoot = root
    fixture(role, index, attempt, 'postflight')
    const retirement = save(join(receiptDir, 'retirement.json'), { root, consumer, removedRoot, removedConsumer,
      retiredIdentities: sourceCensus?.size ?? 0, fixtureIntact: true, ownedAppStopped: result.stopped })
    if (fail && !appReport) throw fail
    resources.check('after-launch'); checkout(); noSecurityAgent()
    assert.ok(appReport)
    assert.equal(appReport.cleanupPassed, true); assert.equal(appReport.securityAgentAppeared, false)
    assert.equal(appReport.sourceBundleMatches, true); assert.equal(appReport.sourceAsarUnchanged, true); assert.equal(appReport.sourceNativeUnchanged, true)
    assert.deepEqual(appReport.changedProtectedFiles, []); assert.deepEqual(appReport.errors, []); assert.deepEqual(appReport.failedRequests, [])
    assert.ok(protectedCount > 16000)
    assert.equal(appReport.packageProof.sha256, proof.pin.sha256)
    assert.equal(appReport.packageProof.asarSha256, proof.data.inspection.archive.sha256)
    assert.equal(appReport.packageProof.nativeSha256, proof.data.inspection.native.sha256)
    assert.equal(appReport.sessions.length, 1)
    const [session] = appReport.sessions
    assert.equal(session.args[0], '--use-mock-keychain')
    assert.equal(session.focus.focusedWindowCount, 0)
    if (fail) {
      const retired = removedRoot === root && removedConsumer === consumer && sourceCensus?.size > 0
      const records = readRetryableRestoreAdmission(appReport, result, retired)
      if (!records) throw fail
      const refusal = { role, index: index + 1, attempt, app: appPin, supervisor: terminalRead.pin, scope: scopePin, retirement, records }
      const receipt = save(join(receiptDir, 'admission-refusal.json'), refusal)
      admissionRefusals.push({ ...refusal, receipt })
      console.log(JSON.stringify({ phase: 'paired-restore-admission-refused', role, index: index + 1, attempt, receipt,
        minAvailable: Math.min(...records.map(record => record.availableMemory)),
        maxAvailable: Math.max(...records.map(record => record.availableMemory)) }))
      return { role, index: index + 1, attempt }
    }
    assert.equal(result.verificationProcessComplete, true)
    assert.deepEqual(result.closeResult, { code: 0, signal: null })
    assert.equal(appReport.checksPassed, true)
    assert.equal(session.placement.armedBeforeWindows, true)
    assert.ok(session.placement.windows.every(win => win.focusable === false && win.primaryDisplayId === win.displayId))
    assert.equal(session.afterSavedMenuRestore.focusedWindowCount, 0)
    assert.deepEqual(session.normalExit, { code: 0, signal: null })
    const scene = appReport.savedMenuRestore, measured = scene.result
    assert.equal(scene.executable, proof.data.executable)
    assert.equal(scene.moduleSha256, variant.module.sha256)
    assert.equal(scene.sha256, proof.data.inspection.native.sha256)
    assert.equal(scene.versions.electron, '42.3.0')
    assert.equal(scene.appProfileHadNoInstallationMarkers, true)
    assert.equal(measured.reader, 'joined')
    assert.equal(measured.readiness.missingReady, role === 'candidate' ? 0 : 8)
    assert.ok(role === 'baseline' ? measured.readiness.readyCalls === 0 : measured.readiness.readyCalls > 8, 'Candidate must exercise cooperative waiting')
    assert.equal(measured.count, 64)
    const admission = measured.admission.records
    assert.ok(admission.length >= 1 && admission.length <= RESTORE_ADMISSION.readings)
    assert.ok(hasRestoreAdmission(admission), 'Restore admission must contain three consecutive qualifying readings')
    assert.deepEqual([admission.at(-1).stage, admission.at(-1).passed, admission.at(-1).issues], ['restore-admission', true, ''])
    assert.ok(admission.at(-1).availableMemory >= RESTORE_ADMISSION.minimumAvailableBytes)
    assert.deepEqual(measured.resources.map(row => [row.stage, row.passed]), [
      ['before-restore', true], ['before-native-create', true], ['after-teardown', true],
    ])
    assert.equal(measured.validation.revisions.length, 8)
    assert.equal(measured.validation.reads.length, 8)
    assert.equal(measured.validation.joins.length, 8)
    assert.deepEqual(wiresOf(measured.buttons), historicalWires)
    assert.equal(measured.buttons.length, 64)
    assert.ok(measured.buttons.every(row => row.closeAttempts === 1))
    assert.deepEqual(measured.callbacks, { clicks: 0, tracking: 0, open: 0, send: 0 })
    assert.ok(measured.window.windowElapsedMs >= gates.eachPassLiveWindowMs)
    assert.equal(measured.memoryEstimates.length, measured.admission.records.length + measured.resources.length)
    for (const [sampleIndex, memory] of measured.memoryEstimates.entries()) {
      assert.equal(memory.source, 'macOS-host-vm-info-libuv-1.52')
      assert.equal(memory.pressureLevel, 1)
      assert.equal(memory.nativeLibuv, '1.51.0')
      assert.ok(Number.isSafeInteger(memory.availableMemory) && memory.availableMemory >= memory.freeMemory)
      const record = [...measured.admission.records, ...measured.resources][sampleIndex]
      assert.equal(memory.availableMemory, record.availableMemory)
      assert.equal(memory.nativeFreeMemory, record.freeMemory)
    }
    const observation = { role, index: index + 1, attempt, memoryEstimates: measured.memoryEstimates, app: appPin, supervisor: terminalRead.pin, scope: scopePin, retirement,
      protectedCount, hostAdmission, inAppAdmission: measured.admission, inAppResourceChecks: measured.resources,
      validationMs: measured.validation.ms, validationCpuMs: measured.validation.cpuMs, publicationMs: measured.publication.ms, publicationCpuMs: measured.publication.cpuMs,
      measuredMainCpuMs: measured.validation.cpuMs + measured.publication.cpuMs + measured.window.windowCpuMs, readiness: measured.readiness,
      firstTickMs: measured.window.firstTickMs, windowMs: measured.window.windowElapsedMs, windowMainCpuMs: measured.window.windowCpuMs,
      maximumThroughFirstTickMs: measured.maxThroughFirstTickMs, maximumThroughFixedWindowMs: measured.maxThroughFixedWindowMs,
      maxLaterGapMs: measured.window.maxLaterGap?.durationMs ?? null, restoreWallMs: measured.wallMs, closeLoopMs: measured.closeLoopMs }
    observations.push(observation)
    console.log(JSON.stringify({ phase: 'paired-restore-arm-complete', ...observation }))
  } finally {
    process.env.TMPDIR = stage
  }
}
try {
  await runRestoreArms(order, launch, async refusal => {
    console.log(JSON.stringify({ phase: 'waiting-to-retry-restore-admission', ...refusal, delayMs: gates.recoveryDelayMs }))
    await new Promise(resolve => setTimeout(resolve, gates.recoveryDelayMs))
  })
} catch (error) {
  primaryFailure = String(error.stack ?? error).slice(0, 8000)
} finally {
  if (mayRemoveFixture) {
    try {
      ownedStage()
      fixtureRetirement = removeRosterFixture(inventory.data.root, inventory.data)
      assert.throws(() => lstatSync(inventory.data.root), { code: 'ENOENT' })
      moduleRetirements = modules.data.modules.map(row => removeRosterFixture(row.root, row.tree))
    } catch (error) { primaryFailure = [primaryFailure, String(error.stack ?? error).slice(0, 4000)].filter(Boolean).join('\n') }
  }
}
const pairs = observations.length === 4 ? [[observations[0], observations[1]], [observations[3], observations[2]]].map(([baseline, candidate]) => ({
  baseline: baseline.index, candidate: candidate.index,
  validationSavingsMs: baseline.validationMs - candidate.validationMs,
  maximumThroughFirstTickSavingsMs: baseline.maximumThroughFirstTickMs - candidate.maximumThroughFirstTickMs,
  maximumThroughFixedWindowSavingsMs: baseline.maximumThroughFixedWindowMs - candidate.maximumThroughFixedWindowMs,
  measuredMainCpuRatio: candidate.measuredMainCpuMs / baseline.measuredMainCpuMs,
})) : []
const validationSavingsMedianMs = pairs.length === 2 ? pairs.reduce((sum, row) => sum + row.validationSavingsMs, 0) / 2 : null
const maximumGapSavingsMedianMs = pairs.length === 2 ? pairs.reduce((sum, row) => sum + row.maximumThroughFixedWindowSavingsMs, 0) / 2 : null
const measuredMainCpuRatioMedian = pairs.length === 2 ? pairs.reduce((sum, row) => sum + row.measuredMainCpuRatio, 0) / 2 : null
const gatePassed = pairs.length === 2 && pairs.every(row => row.maximumThroughFixedWindowSavingsMs > 0)
  && maximumGapSavingsMedianMs >= gates.minimumMedianPairedMaximumGapSavingsMs
  && measuredMainCpuRatioMedian <= gates.maximumMedianMeasuredMainCpuRatio
checkout()
const result = save(join(runsRoot, 'paired-result.json'), { plan, observations, admissionRefusals, pairs, validationSavingsMedianMs, maximumGapSavingsMedianMs, measuredMainCpuRatioMedian, gatePassed, fixtureChecks,
  failure: primaryFailure, fixtureRetirement, moduleRetirements, resources: resources.snapshots(), appAcceptanceComplete: false, wholeGoalComplete: false })
console.log(JSON.stringify({ phase: 'paired-restore-terminal', result, validationSavingsMedianMs, maximumGapSavingsMedianMs, measuredMainCpuRatioMedian, gatePassed, pairs, failure: primaryFailure }))
if (primaryFailure || observations.length !== 4 || !gatePassed) process.exitCode = 1
