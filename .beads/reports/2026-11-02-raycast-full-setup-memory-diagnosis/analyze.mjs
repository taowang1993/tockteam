import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.argv[1], join(work, 'analyze-saved-menu-setup-memory-01.mjs'))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}

const evidenceCommit = 'f09efe9e845201abc3d222f17291a94a98790db8'
const archiveRelative = '.beads/reports/2026-11-02-raycast-full-setup-probe'
const archive = join(repo, archiveRelative)
const inputs = [{"path":"analysis.json","bytes":10894,"sha256":"c4b2c24aacfd2ac5da30f0fdaff4817637c8e46f674d0ba61ef15c3c8bdb2e43"},{"path":"probe/child-stdout.ndjson","bytes":39090,"sha256":"a5abbe26a419a4de029b6e1f5a5fec7fb5735b0e6478de99d2bc41bfe61d2a3a"},{"path":"probe/owner.json","bytes":39681,"sha256":"32ef69748f6550d534388bdf1c78ef7943dfa7f30d7d0f34b57d1e2129d914fb"},{"path":"probe/parent-result.json","bytes":13534,"sha256":"cac2ff9f0475a0777c455c542aab1160cbff864cf34216872ba2138f3c1fe259"},{"path":"probe/sources/saved-menu-comparison-guarded-harness.mjs","bytes":9265,"sha256":"a87c76ee0d5ce6eb5b41959b34781c90c43c104684d0e43e07444ca8340508df"},{"path":"probe/sources/saved-menu-full-setup-probe-child-05.mjs","bytes":24126,"sha256":"3c8a9828158a26def344e5807b984c59ffc2a050a5bb8bf73378fda1254f5468"},{"path":"probe/sources/saved-menu-snapshot-resources.mjs","bytes":4479,"sha256":"c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28"},{"path":"probe/terminal.json","bytes":3642,"sha256":"487938d73b6c74ef6c69ad99ed6446b2715a0cf733e3b8c21684d375b21f66c7"}]
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, maxBuffer: 65536, timeout: 10000 })
assert.equal(git(['rev-parse', 'HEAD']).toString('utf8').trim(), evidenceCommit)
assert.equal(git(['status', '--porcelain=v1', '--untracked-files=normal']).length, 0)
const dirs = [repo, join(repo, '.beads'), join(repo, '.beads/reports'), archive, join(archive, 'probe'), join(archive, 'probe/sources')]
const directoryIdentities = dirs.map(path => {
  const pin = directoryPin(path)
  assert.equal(pin.uid, process.getuid()); assert.equal(pin.mode & 0o022, 0)
  return pin
})
const retainedInputs = inputs.map(row => {
  const path = join(archive, row.path)
  const file = checkedFile(path, 65536)
  assert.equal(file.bytes, row.bytes); assert.equal(file.sha256, row.sha256)
  assert.equal(Number(file.identity.mode) & 0o777, 0o600)
  const gitBytes = git(['show', evidenceCommit + ':' + archiveRelative + '/' + row.path])
  assert.ok(gitBytes.equals(file.content))
  return { ...row, identity: file.identity, text: file.content.toString('utf8') }
})
const textOf = path => {
  const row = retainedInputs.find(value => value.path === path)
  assert.ok(row); return row.text
}
const stdout = textOf('probe/child-stdout.ndjson')
assert.ok(stdout.endsWith('\n'))
const frames = stdout.slice(0, -1).split('\n').map(line => {
  assert.ok(Buffer.byteLength(line) <= 65536)
  return JSON.parse(line)
})
assert.equal(frames.length, 10)
const chunks = frames.filter(row => row.event === 'full-setup-resource-chunk')
assert.deepEqual(chunks.map(row => row.chunkIndex), [0, 1])
assert.deepEqual(chunks.map(row => row.records.length), [64, 20])
const records = chunks.flatMap(row => row.records)
const result = frames.at(-1)
assert.equal(result.event, 'full-setup-probe-child-result')
assert.equal(records.length, 84)
const canonical = Buffer.from(JSON.stringify(records))
for (const proof of [result.resourceEvidence, result.guardState.resourceEvidence]) {
  assert.equal(proof.records, 84); assert.equal(proof.passed, 83)
  assert.equal(proof.bytes, canonical.length); assert.equal(proof.sha256, hash(canonical))
  assert.deepEqual(proof.firstFailed, records.at(-1))
}
assert.equal(canonical.length, 30391)
assert.equal(hash(canonical), 'e4ad3738f2d82322e36f71c1e8134bc7de9afe56d4e9bef0000e8c8a4a5ae437')
const owner = JSON.parse(textOf('probe/owner.json'))
const priorAnalysis = JSON.parse(textOf('analysis.json'))
const terminal = JSON.parse(textOf('probe/terminal.json'))
const parent = JSON.parse(textOf('probe/parent-result.json'))
assert.equal(priorAnalysis.evidenceVerified, true)
assert.equal(priorAnalysis.fullRecipeCompleted, false)
assert.equal(priorAnalysis.generatedVariantStageReached, false)
assert.equal(priorAnalysis.parentDrainStatus, 'rejected')
for (const key of ['actorInvoked', 'actorReturned', 'quiescent', 'childClosed', 'fixtureRemoved',
  'sourceAndDependencyChecksPassedBeforeAndAfter', 'noAutomaticRetry']) assert.equal(terminal[key], true)
for (const key of ['success', 'setupSucceeded', 'forcedStop', 'comparisonInvoked', 'digestJobsInvoked',
  'measureInvoked', 'nativeAddonLoaded', 'performanceMeasured', 'fullGoalComplete']) assert.equal(terminal[key], false)
assert.equal(parent.closed, true); assert.equal(parent.exited, true); assert.equal(parent.quiescent, true)
assert.deepEqual(parent.terminal, { code: 9, signal: null })
assert.equal(parent.forcedStop, false); assert.equal(parent.parentDrainStatus, 'rejected')
assert.equal(parent.cleanupFailureCount, 0)
assert.deepEqual(parent.childResult.resourceEvidence, result.resourceEvidence)
assert.equal(parent.childResult.setupSucceeded, false)
assert.equal(owner.limits.maximumAttempts, 1)
const limits = {
  minimumAvailableBytes: 4294967296, minimumFreeBytes: 536870912,
  minimumTotalBytes: 8589934592, minimumNonzeroConstrainedBytes: 4294967296,
  maximumRssBytes: 2147483648, minimumDiskBytes: 12884901888,
}
for (const [key, value] of Object.entries(limits)) assert.equal(owner.limits[key], value)
const fields = ['availableMemory', 'constrainedMemory', 'freeMemory', 'totalMemory', 'rss',
  'heapTotal', 'heapUsed', 'external', 'arrayBuffers', 'diskFreeBytes']
for (let index = 0; index < records.length; index++) {
  const row = records[index]
  assert.equal(row.stage, index === 0 ? 'before-owner' : index === 1 ? 'before-fixture' : 'setup-current')
  assert.deepEqual(Object.keys(row).sort(), ['stage', ...fields, 'constrainedMemoryState',
    'promiseObservation', 'passed', 'issues'].sort())
  for (const field of fields) assert.ok(Number.isSafeInteger(row[field]) && row[field] >= 0)
  const issues = []
  if (row.availableMemory < limits.minimumAvailableBytes) issues.push('Available memory below 4 GiB')
  if (row.freeMemory < limits.minimumFreeBytes) issues.push('Free memory below 512 MiB')
  if (row.totalMemory < limits.minimumTotalBytes) issues.push('Total memory below 8 GiB')
  if (row.constrainedMemory !== 0 && row.constrainedMemory < limits.minimumNonzeroConstrainedBytes) issues.push('Known process memory limit below 4 GiB')
  if (row.rss > limits.maximumRssBytes) issues.push('Process RSS exceeds 2 GiB')
  if (row.diskFreeBytes < limits.minimumDiskBytes) issues.push('Free disk below 12 GiB')
  assert.equal(row.issues, issues.join('; '))
  assert.equal(row.passed, issues.length === 0)
  assert.equal(row.promiseObservation, 'not-a-promise')
  assert.equal(row.constrainedMemoryState, 'unknown-zero')
}
assert.equal(records.filter(row => row.passed).length, 83)
assert.deepEqual(records.filter(row => !row.passed), [records.at(-1)])
assert.equal(records.at(-1).issues, 'Free memory below 512 MiB')
assert.equal(result.guardState.setupCurrentnessCalls, 10496)
assert.equal(records.filter(row => row.stage === 'setup-current').length, 10496 / 128)
assert.equal(result.guardState.resourceReads, 84)
assert.equal(result.guardState.deadline.passed, true)
assert.equal(result.guardState.deadline.elapsedMs, 68874.116625)
assert.equal(result.setupSucceeded, false)
assert.equal(result.comparisonInvoked, false)
assert.equal(result.nativeAddonLoaded, false)
assert.equal(result.performanceMeasured, false)
assert.equal(result.unexpectedDigestCalls, 0)
assert.equal(result.unexpectedMeasureCalls, 0)
assert.equal(result.unexpectedAddonLoads, 0)
assert.equal(result.fixtureState.ready, false)
assert.equal(result.fixtureState.comparison, null)
assert.deepEqual(frames.filter(row => row.event === 'full-setup-seed-progress').map(row => row.keyedInstallations), [8, 16, 24, 32])
assert.equal(result.fixtureState.witness.failed, false)
assert.equal(result.fixtureState.witness.restored, true)
assert.equal(result.fixtureState.witness.pendingOperations, 0)
assert.equal(result.fixtureState.witness.openDescriptors, 0)
assert.equal(result.fixtureState.witness.openFileHandles, 0)
assert.equal(result.fixtureState.removed, true)
assert.equal(result.fixtureState.removedBytes, 2012805321)
assert.equal(result.fixtureState.receiptSummary.totals.files, 15335)
assert.equal(result.fixtureState.receiptSummary.totals.directories, 163)
assert.equal(result.fixtureState.receiptSummary.totals.bytes, result.fixtureState.removedBytes)
for (const pair of result.guardState.disposalCounterProofs) {
  assert.equal(pair.passed, true); assert.deepEqual(pair.before, pair.after)
}
const statistics = Object.fromEntries(fields.map(field => {
  const values = records.map(row => row[field]), minimum = Math.min(...values), maximum = Math.max(...values)
  return [field, {
    unit: 'bytes', first: values[0], last: values.at(-1), delta: values.at(-1) - values[0],
    minimum, minimumOrdinals: values.flatMap((value, index) => value === minimum ? [index + 1] : []),
    maximum, maximumOrdinals: values.flatMap((value, index) => value === maximum ? [index + 1] : []),
  }]
}))
const first = records[0], last = records.at(-1)
const failedMarginBytes = last.freeMemory - limits.minimumFreeBytes
assert.equal(failedMarginBytes, -71696384)
const sources = [
  { title: 'Node v24.20.0 Process Documentation', url: 'https://nodejs.org/download/release/v24.20.0/docs/api/process.html#processavailablememory',
    statement: 'Available memory is reported in bytes. A zero constrained-memory result can mean no limit or an unknown limit.' },
  { title: 'Node v24.20.0 OS Documentation', url: 'https://nodejs.org/download/release/v24.20.0/docs/api/os.html#osfreemem',
    statement: 'os.freemem reports free system memory in bytes.' },
  { title: 'Node v24.20.0 Process Bindings', url: 'https://github.com/nodejs/node/blob/v24.20.0/src/node_process_methods.cc#L230-L238',
    statement: 'The process bindings delegate available and constrained memory to the corresponding libuv functions.' },
  { title: 'Node v24.20.0 OS Bindings', url: 'https://github.com/nodejs/node/blob/v24.20.0/src/node_os.cc#L137-L145',
    statement: 'The OS binding delegates free memory to uv_get_free_memory.' },
  { title: 'Node v24.20.0 Darwin Implementation', url: 'https://github.com/nodejs/node/blob/v24.20.0/deps/uv/src/unix/darwin.c#L92-L130',
    statement: 'On Darwin, the tagged implementation computes free memory from free pages, and available memory from free, inactive, and purgeable page counts. Both multiply by the system page size and make separate host_statistics calls.' },
]
const diagnosis = {
  schemaVersion: 1, kind: 'saved-full-setup-resource-diagnosis',
  issue: 'tockteam-qwzg.8.13.8.1.9.2.3.13', evidenceCommit,
  sourceInputs: retainedInputs.map(({text, ...row}) => row),
  directoryIdentities, canonicalRecords: { bytes: canonical.length, sha256: hash(canonical), count: records.length },
  stageCounts: { 'before-owner': 1, 'before-fixture': 1, 'setup-current': 82 },
  statistics, limits, failedOrdinal: 84, failedMarginBytes, failedRecord: last,
  sampledPasses: 83, sampledRefusals: 1, sampledRssHeadroomBytes: limits.maximumRssBytes - statistics.rss.maximum,
  sequentialReadingDifferences: {
    availableMinusFreeFirstBytes: first.availableMemory - first.freeMemory,
    availableMinusFreeLastBytes: last.availableMemory - last.freeMemory,
    caveat: 'These are differences between separate API calls, not atomic inactive or purgeable page measurements.',
  },
  setupCurrentnessCalls: 10496, sampleEveryCurrentnessCalls: 128,
  lastSetupElapsedMs: result.guardState.deadline.elapsedMs,
  seedProgressStrides: [8, 16, 24, 32],
  partialFixture: { ...result.fixtureState.receiptSummary, removedBytes: result.fixtureState.removedBytes },
  upstreamSources: sources, upstreamVersion: 'v24.20.0',
  upstreamSourceIsNotIndependentBinaryOriginAuthentication: true,
  confirmedCodeFindings: 0,
  conclusions: {
    recordedFreeMemoryFloorRefusalVerified: true,
    missingResourceOrDeadlineBugEstablished: false,
    fileCacheCauseEstablished: false, processLeakEstablished: false, systemMemoryPressureMeasured: false,
    completeSetupHeadroomEstablished: false, performanceGainEvaluated: false,
  },
  limitations: [
    'Each saved record contains sequential memory and disk API calls, with no per-record timestamp or individual page categories.',
    'The 128-currentness-call cadence is not a fixed time interval; sampled maxima are not continuous process peaks.',
    'System memory and filesystem statistics include activity beyond the worker. Fixture file bytes and free-disk changes do not measure cached RAM.',
    'A shared decline in free memory and growth in fixture data is consistent with several causes and does not attribute the decline.',
    'Three API documentation/source layers establish upstream release semantics; this diagnosis does not independently authenticate the staged binary build origin.',
  ],
  nextStep: {
    kind: 'source-and-design-review-only',
    purpose: 'Assess whether a fixture-specific descriptor policy could reduce cache population without changing workload bytes, custody, guard thresholds, or comparison fairness.',
    prerequisitesBeforeAnyExecution: [
      'Use primary Darwin documentation and inspect the exact existing read/write descriptor paths.',
      'Reject global cache purges, forced garbage collection, resource-floor substitution, and asymmetric comparator caching.',
      'Require a separate concrete scope, bounded validation and independent implementation/launch review before any new fixture, native load, host sampling or full attempt.',
    ],
    remedySelected: false, spentSetupProfileMayBeReplayed: false,
  },
  effects: { savedDataOnly: true, fixtureCreated: false, originalProducerReplayed: false,
    capturedCodeImported: false, liveResourceReads: 0, liveObservationClockReads: 0, pidOrRetiredSessionQueries: 0,
    nativeAddonLoads: 0, productOrLedgerChanged: false, fullGoalComplete: false },
}
const tableRows = [
  ['Free system memory', 'freeMemory', 1024 ** 2, 'MiB'],
  ['Available memory', 'availableMemory', 1024 ** 3, 'GiB'],
  ['Sampled process RSS', 'rss', 1024 ** 2, 'MiB'],
  ['V8 heap used', 'heapUsed', 1024 ** 2, 'MiB'],
  ['External memory', 'external', 1024 ** 2, 'MiB'],
  ['Array buffers', 'arrayBuffers', 1024 ** 2, 'MiB'],
  ['Free disk', 'diskFreeBytes', 1024 ** 3, 'GiB'],
].map(([label, key, scale, unit]) => {
  const row = statistics[key], number = value => (value / scale).toFixed(3)
  return '| ' + [label + ' (' + unit + ')', number(row.first), number(row.last),
    number(row.minimum), number(row.maximum), number(row.delta)].join(' | ') + ' |'
})
const report = [
  '# Full-Setup Resource Diagnosis', '',
  'The single full-recipe setup attempt stopped at its unchanged free-memory floor. All 84 saved resource records match the committed evidence: 83 passed, and record 84 refused 465,174,528 bytes (443.625 MiB) against 536,870,912 bytes (512 MiB), a 71,696,384-byte shortfall (68.375 MiB).', '',
  'Evidence commit: ' + evidenceCommit + '. Tracked task: ' + diagnosis.issue + '. Confirmed code findings: 0.', '',
  '## Saved Measurements', '',
  '| Metric | First | Last | Minimum | Maximum | Last Minus First |',
  '| --- | ---: | ---: | ---: | ---: | ---: |',
  ...tableRows, '',
  'All magnitudes use binary units: MiB = 1,048,576 bytes; GiB = 1,073,741,824 bytes. The JSON companion retains exact bytes and all minimum/maximum sample ordinals. RSS, heap, external memory, and array buffers have different or overlapping scopes and must not be added as separate allocations.', '',
  'The sampled RSS maximum was 427,507,712 bytes (407.703 MiB), below the unchanged 2 GiB limit. Available memory stayed at or above 25,039,405,056 bytes (23.320 GiB), above its separate 4 GiB floor. Constrained memory was zero throughout, retaining the existing unknown-zero interpretation. All total-memory and disk-space checks passed.', '',
  '## What the APIs Mean', '',
  'The [Node v24.20.0 process documentation](https://nodejs.org/download/release/v24.20.0/docs/api/process.html#processavailablememory) defines available memory in bytes; its constrained-memory API uses zero for either no constraint or an unknown constraint. The [OS documentation](https://nodejs.org/download/release/v24.20.0/docs/api/os.html#osfreemem) describes free system memory.', '',
  'The tagged [process bindings](https://github.com/nodejs/node/blob/v24.20.0/src/node_process_methods.cc#L230-L238) and [OS bindings](https://github.com/nodejs/node/blob/v24.20.0/src/node_os.cc#L137-L145) call libuv. The [Darwin implementation](https://github.com/nodejs/node/blob/v24.20.0/deps/uv/src/unix/darwin.c#L92-L130) calculates free memory from free pages and available memory from free, inactive, and purgeable page counts, multiplied by the page size. Thus a large available reading and a small free reading can coexist.', '',
  'The probe calls those APIs separately. Subtracting its readings does not provide an atomic measurement of inactive or purgeable pages. The upstream versioned source establishes release semantics; this diagnosis adds no independent authentication of the staged binary build origin.', '',
  '## What Remains Unresolved', '',
  'The records contain one before-owner check, one before-fixture check, and 82 setup-current checks, sampled every 128 setup currentness calls (10,496 calls). They have no individual timestamps and do not form a fixed-interval time series. The final setup deadline observation was 68,874.116625 ms and passed its 45-minute budget; it does not timestamp the earlier memory records.', '',
  'The partial fixture contained 2,012,805,321 bytes in 15,335 files and 163 directories and was removed through its creator witness. Free disk declined by 2,079,965,184 bytes between the first and final saved checks. File bytes and disk-space changes cannot establish how much RAM held filesystem cache or attribute system-wide memory movement to this worker. Neither a process leak nor file caching is established as the cause.', '',
  'Only seed strides 8, 16, 24, and 32 were emitted. Full setup and the generated-variant stage remained incomplete. No comparison, digest job, native addon load, measurement, or material-gain assessment occurred. The interrupted parent drain remains a rejected outcome, as preserved in the original report.', '',
  '## Next Review', '',
  'Review the existing descriptor paths and Darwin documentation to assess a fixture-specific cache policy. A candidate must preserve recipe bytes, exact custody, existing memory floors, and symmetric comparator I/O. Global cache purges, forced garbage collection, floor substitutions, and replay of the spent setup profile remain excluded. No remedy is selected by these saved measurements; any new functional validation, host sampling, native load, or setup attempt needs its own concrete scope and implementation/launch review.', '',
  '## Verification', '',
  'The data-only analyzer reads eight bounded, hash-checked evidence files and compares every byte with its Git blob at the evidence commit. It independently recomputes all six resource gates for every saved row, checks the canonical record hash, refusal identity, setup cadence, seed progress, zero comparison ports, and creator cleanup counters. Captured JavaScript is read as text and never imported. No fixture, live resource sampler, observation clock, old process handle, product file, or compatibility ledger is used or changed.', '',
  'The original full-setup evidence remains at ../2026-11-02-raycast-full-setup-probe/report.md. Successful full setup, the performance comparison, and the full 37-group/131-clause goal remain open.', '',
].join('\n')
for (const row of retainedInputs) {
  const after = checkedFile(join(archive, row.path), 65536)
  assert.equal(after.sha256, row.sha256); assert.deepEqual(after.identity, row.identity)
}
assert.deepEqual(dirs.map(path => directoryPin(path)), directoryIdentities)
assert.equal(git(['rev-parse', 'HEAD']).toString('utf8').trim(), evidenceCommit)
assert.equal(git(['status', '--porcelain=v1', '--untracked-files=normal']).length, 0)
const json = saveNew('saved-menu-setup-memory-diagnosis-01.json', JSON.stringify(diagnosis, null, 2) + '\n')
const markdown = saveNew('saved-menu-setup-memory-diagnosis-01.md', report)
console.log(JSON.stringify({ json, markdown, canonicalRecords: diagnosis.canonicalRecords,
  sampledPasses: 83, sampledRefusals: 1, failedMarginBytes, savedDataOnly: true,
  fixtureCreated: false, productOrLedgerChanged: false, fullGoalComplete: false }))
