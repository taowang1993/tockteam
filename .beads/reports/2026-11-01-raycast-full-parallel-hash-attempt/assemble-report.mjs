import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const relative = '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt'
const destination = join(repo, relative)
const priorPath = '.beads/reports/2026-11-01-raycast-parallel-hash/compatibility-ledger.json'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const parse = path => JSON.parse(readFileSync(path))
const priorBytes = readFileSync(join(repo, priorPath))
assert.equal(sha(priorBytes), 'e2fffde6a3b2b0d81d2aeb12595166004444499ec08655d1f77b22326bcf0867')
const prior = JSON.parse(priorBytes)
const summary = parse(join(work, 'parallel-hash-full-summary.json'))
const locator = parse(join(work, 'parallel-hash-full-root.json'))
const ownerBytes = readFileSync(join(locator.root, 'owner.json'))
assert.equal(sha(ownerBytes),locator.ownerPin.sha256)
const owner = JSON.parse(ownerBytes)
const receipt = parse(join(work, 'parallel-hash-full-evidence-receipt.json'))
assert.equal(summary.status, 'resource-guard-declined-after-reference-parity')
assert.equal(summary.timedSamples, 0)
assert.equal(summary.referenceParityHashes, 64)
assert.equal(summary.materialGainEvaluated, false)
assert.equal(summary.rootOwnerSha256, 'abc6de82f73bda756bb03045bcc6e073e398f6e864e952c5c1c91508301bab8f')
assert.equal(sha(ownerBytes),summary.rootOwnerSha256)
assert.equal(receipt.checksPassed, true)
assert.equal(receipt.fileCount, 92)
assert.equal(receipt.gzipSha256, '0d89e2b5ffd6b690b28d45357ec279c11a6101ff7bff7b9af342e3d1c939f088')
const gzipBytes = readFileSync(join(work,'parallel-hash-full-evidence.json.gz'))
assert.equal(sha(gzipBytes),receipt.gzipSha256)
assert.equal(gzipBytes.length,receipt.gzipBytes)
const raw = gunzipSync(gzipBytes,{maxOutputLength:64*1024*1024})
assert.equal(raw.length,receipt.rawBytes)
assert.equal(sha(raw),receipt.rawSha256)
const packed = JSON.parse(raw)
assert.equal(packed.schemaVersion,1)
assert.equal(packed.files.length,receipt.fileCount)
const byOrigin = new Map()
for (const file of packed.files) {
  assert.ok(!byOrigin.has(file.originPath))
  const bytes = Buffer.from(file.base64,'base64')
  assert.equal(bytes.toString('base64'),file.base64)
  assert.equal(bytes.length,file.bytes)
  assert.equal(sha(bytes),file.sha256)
  byOrigin.set(file.originPath,{...file,decoded:bytes})
}
assert.deepEqual(receipt.entries,packed.files.map(({base64,...file})=>file))
assert.ok(byOrigin.get(join(locator.root,'owner.json')).decoded.equals(ownerBytes))
const copies = [
  ['summary.json', join(work, 'parallel-hash-full-summary.json')],
  ['decision.json', join(work, 'parallel-hash-full-decision.json')],
  ['pre-owner-resources.json', join(work, 'parallel-hash-full-preflight.json')],
  ['control-checks.mjs', join(work, 'parallel-hash-full-control-checks.mjs')],
  ['control-checks-result.json', join(work, 'parallel-hash-full-control-checks-result.json')],
  ['memory-pre-review.md', join(work, 'parallel-hash-available-memory-pre-review.md')],
  ['measure-pre-review.md', join(work, 'parallel-hash-full-measure-pre-review.md')],
  ['launch-pre-review.md', join(work, 'parallel-hash-full-launch-pre-review.md')],
  ['post-review.md', join(work, 'parallel-hash-full-post-review.md')],
  ['evidence.json.gz', join(work, 'parallel-hash-full-evidence.json.gz')],
  ['evidence-receipt.json', join(work, 'parallel-hash-full-evidence-receipt.json')],
  ['pack-config.json', join(work, 'parallel-hash-full-pack-config.json')],
  ['pack-execution.json', join(work, 'parallel-hash-full-pack-exec-result.json')],
  ['analysis-execution.json', join(work, 'parallel-hash-full-analysis-exec-result.json')],
  ['create-owner-execution.json', join(work, 'parallel-hash-full-create-owner-result.json')],
  ['measure-execution.json', join(work, 'parallel-hash-full-measure-exec-result.json')],
  ['analyze-saved.mjs', join(work, 'parallel-hash-full-analyze-saved.mjs')],
  ['pack-evidence.mjs', join(work, 'parallel-hash-pack-evidence.mjs')],
  ['assemble-report.mjs', join(work, 'parallel-hash-full-assemble-report.mjs')],
  ['verify-full-parallel-hash-attempt.mjs', join(work, 'verify-full-parallel-hash-attempt.mjs')],
  ['measurement.json', join(locator.root, 'measurement.json')],
  ['driver-receipt.json', join(locator.root, 'measure-driver.json')],
  ['supervisor-receipt.json', join(locator.root, 'measure-result.json')],
]
const preparedCopies = copies.map(([name, source]) => ({name, source, bytes:readFileSync(source)}))
const unpackedNames = new Set(['evidence.json.gz','evidence-receipt.json','pack-execution.json','assemble-report.mjs','verify-full-parallel-hash-attempt.mjs'])
for (const file of preparedCopies) {
  const entry = byOrigin.get(file.source)
  if (entry) assert.ok(entry.decoded.equals(file.bytes),`Current source differs from packed evidence: ${file.source}`)
  else assert.ok(unpackedNames.has(file.name),`Copied source lacks packed provenance: ${file.source}`)
}
assert.equal(receipt.configPin,sha(readFileSync(join(work,'parallel-hash-full-pack-config.json'))))
assert.equal(receipt.scriptPin,sha(readFileSync(join(work,'parallel-hash-pack-evidence.mjs'))))
mkdirSync(destination, {mode:0o700})
const write = (name, bytes) => writeFileSync(join(destination, name), bytes, {flag:'wx',mode:0o600})
for (const file of preparedCopies) {
  write(file.name, file.bytes)
  assert.ok(readFileSync(join(destination,file.name)).equals(file.bytes))
}
const pin = name => {
  const bytes = readFileSync(join(destination,name))
  return {path:`${relative}/${name}`,bytes:bytes.length,sha256:sha(bytes)}
}
const report = `# Full-Size Parallel Hash Attempt

The 64-job CPU run stopped at its preset memory guard after creating and checking the fixture. **It produced no timed samples and no full-size throughput result.** The native hashing method was not called in this attempt. The earlier 128 MiB result remains separate, and the saved-menu pause remains **735.324 ms**.

The full objective remains incomplete: 37 requirement groups, 131 clauses, exactly three exclusions, and the approved extra launcher controls. This report adds a failed-attempt record; it does not close the performance spike or any product acceptance gate.

## Actual Outcome

The fresh owner was created at execution commit \`01a3564e3194475c54ac5abb683c8837db602184\`; product source remains \`e78fb59dd37f3c8fab007af59a57cff6dcfd633f\`. The creator reused the exact 80,784-byte CPU module \`394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599\` and its existing 89-check receipt. Those native checks were not rerun or recompiled.

The worker allocated 64 distinct synthetic jobs with 128 files each: **8,192 files, 1,069,661,386 file bytes, and 1,069,854,570 framed bytes**. All 64 product-reference digests matched the independently framed Node digests. There were 32 ordinary and 32 executable jobs. This was preparation and parity checking, excluded from benchmark timing.

The after-parity check returned **85,245,952 free bytes**, below the **536,870,912-byte floor**. The worker stopped before starting a sample. Its experimental CPU addon was initialized, but no native \`digestJobs\` call occurred. The raw result keeps \`checksPassed\`, \`complete\`, \`materialGain\`, and \`oneGiBWorkingSetMeasured\` false. The summary records the speedup gate as unevaluated. No retry, lowered floor, forced memory clearing, or replacement benchmark followed.

## Resource Readings

| Boundary | Available Bytes | Free Bytes | RSS Bytes |
| --- | ---: | ---: | ---: |
| Before Owner Creation | 24,552,374,272 | 965,705,728 | 399,540,224 |
| Before Allocation | 24,844,746,752 | 1,335,672,832 | 451,608,576 |
| After Fixture | 24,844,746,752 | 1,335,672,832 | 1,523,548,160 |
| After Parity | 24,634,556,416 | 85,245,952 | 1,523,679,232 |

Total memory was 68,719,476,736 bytes. The process constraint API returned zero, recorded as unknown. RSS stayed below the 2 GiB cap and available memory stayed above 4 GiB; the free-page floor caused the refusal. These are dynamic API readings, not memory reservations. The receipts do not establish why the free-page count fell or why the first two worker readings were identical.

The separately reviewed policy uses both counters. In the exact Node 24.20.0 Darwin implementation, available memory includes free, inactive, and purgeable pages; free memory counts free pages. See [Node process API](https://nodejs.org/download/release/v24.20.0/docs/api/process.html#processavailablememory) and [bundled Darwin libuv source](https://github.com/nodejs/node/blob/v24.20.0/deps/uv/src/unix/darwin.c#L92-L129). The earlier attempt's 2 GiB free-memory guard and decline remain unchanged.

## Cleanup and Preserved Evidence

The supervised phase exited **1** because the driver rejected the incomplete measurement. The saved phase error and both guard-error records remain intact. One new measurement actor was captured and closed; cleanup, final inspection, HOME preservation, and removal of the exact temporary root passed. No unresolved, remaining-owned, unowned-marker, or unowned-group rows remained, and no new SecurityAgent was observed. These are bounds on observed process custody, not an exhaustive global-process or same-user security guarantee.

Five exclusive mode-0600 progress files were written: before native load, before allocation, after fixture, after parity, and terminal. The largest is 20,114 bytes. The exact terminal checkpoint and partial measurement preserve the failed reading. A hard exit could still lose an active batch or leave its newest file incomplete; only earlier completed checkpoints are claimed as the recovery boundary. This run did not exercise an abrupt exit.

The saved-FS analysis passed after the run and checked all 1,057 selected source pins, 225 build-output entries, 3,428 Node-header entries, 1,774 C++-header entries, SDK links, module/reuse pins, and the five checkpoints. It did not rerun a benchmark, query retired process identifiers, or establish complete system-SDK or full staged-dependency provenance.

## Confirmed Findings and Review

Confirmed product findings: **0**. Confirmed tooling findings: **2**, both fixed before their affected step.

1. **P2 — An abrupt worker exit could lose completed timings held only in memory.** The new measurement function and driver now synchronously checkpoint outside timed calls before allocation and after each completed or failed batch. Writes are exclusive, bounded to 100 files of at most 512 KiB each, and fsynced and closed before another batch. Eight tiny control-flow scenarios passed, including checkpoint and terminal-checkpoint failures; the actual run wrote five valid setup/terminal checkpoints. The control checks used 65 actual payload bytes and stubbed workload, native, digest, resource, and clock dependencies. They are not native, full-size, throughput, or crash-durability tests.

2. **P2 — Mutable report inputs lacked equality checks against the packed evidence.** The assembler now validates the pinned gzip, its raw checksum and full file index, binds owner bytes to both locator and archive, and compares each copied packed source byte-for-byte before creating the report directory. No actual data discrepancy was observed. The guards were added before the first assembly; the portable verifier independently checks the finished artifacts and inherited ledger.

Independent prelaunch and post-run reviews applied all three references: simplification, security/hardening, and performance. The final reviews found zero remaining launch blockers and zero evidence-integrity findings. The resource refusal is an unverified performance gate, not a product bug.

## Evidence and Verification

[Partial Measurement](measurement.json), [Driver Receipt](driver-receipt.json), [Supervisor Receipt](supervisor-receipt.json), [Saved-FS Summary](summary.json), [Decision](decision.json), [Pre-Owner Resources](pre-owner-resources.json), [Control-Flow Receipt](control-checks-result.json), [Post-Review](post-review.md), and [Artifact Checks](checks.json).

The gzip contains **92 exact raw files**, including both this run and the reused native-check owner, frozen sources, logs, phase errors, checkpoints, and execution receipts. It is ${receipt.gzipBytes.toLocaleString('en-US')} bytes, SHA-256 \`${receipt.gzipSha256}\`; decompression yields ${receipt.rawBytes.toLocaleString('en-US')} bytes. The older failed attempts and limited benchmark remain in the [previous report](../2026-11-01-raycast-parallel-hash/report.md).

The portable verifier reads saved artifacts and source files only. Use the staged Node with \`verify-full-parallel-hash-attempt.mjs <repository-root>\`; do not execute the packed workload to verify this archive. The execution receipts preserve the exact commands and exits for the control check, owner creation, supervised attempt, saved-FS analysis, and packer. The full-size speedup gate remains unchanged: median at most 0.60 of Node, every paired sample faster, and maximum native-four batch at most 50 ms. It was not evaluated.

The new compatibility ledger preserves every inherited field and all 276 previous verification values, adding only this attempt and its current-attempt pointer for 277 values. Source, requirement, exclusion, invariant, audit, and completion dispositions remain unchanged. No product integration, app launch, GUI/native-menu, installed-app, provider, human, or whole-goal acceptance is claimed. The full-size throughput question and the 735.324 ms saved-menu pause remain open.
`
write('report.md', report)
const attempt = {
  state:'resource-guard-declined-before-timing',sourceHead:owner.sourceHead,executionHead:owner.head,
  inputLedger:{path:priorPath,bytes:priorBytes.length,sha256:sha(priorBytes)},
  report:pin('report.md'),evidence:{...pin('evidence.json.gz'),files:receipt.fileCount,rawBytes:receipt.rawBytes,rawSha256:receipt.rawSha256},summary:pin('summary.json'),
  measurementSha256:summary.measurementSha256,experimentalCpuNativeAddonLoaded:true,productNativeAddonLoaded:false,
  boundaryChecksReused:89,allocatedFixture:true,fixtureParityComplete:true,preparedJobs:64,preparedFiles:8192,
  preparedFileBytes:summary.preparedFileBytes,preparedSpanBytes:summary.preparedSpanBytes,measuredSamples:0,
  materialGainEvaluated:false,materialGain:null,afterParityFreeMemory:summary.afterParityFreeMemory,minimumFreeMemory:summary.requiredFreeMemory,
  phaseTerminal:{code:1,signal:null},checkpointFiles:5,capturedActorRows:1,allPhaseActorsTerminal:true,allPhaseCleanupPassed:true,
  oneGiBMeasurementComplete:false,saved64MaximumMs:735.324,savedMenuPauseFixed:false,
  productIntegrated:false,productBuilt:false,appLaunched:false,installedAcceptance:false,nativeAcceptance:false,visualAcceptance:false,
  providerAcceptance:false,humanAcceptance:false,semanticAcceptance:false,fullAcceptance:false,sourceIndexComplete:false,requirementAuditComplete:false,goalComplete:false,
  limitations:['No timed64-job sample or native digestJobs call; speedup gate unevaluated','Dynamic memory estimates are not reservations; the cause of the free-page drop was not established','Exact Node/V8 CPU prototype only; no product/native UI integration or complete system dependency provenance'],
}
const ledger = structuredClone(prior)
assert.equal(ledger.verification.boundedFullParallelHashAttempt, undefined)
assert.equal(ledger.currentFullParallelHashAttempt, undefined)
ledger.verification.boundedFullParallelHashAttempt = attempt
ledger.currentFullParallelHashAttempt = attempt
const stripped = structuredClone(ledger)
delete stripped.verification.boundedFullParallelHashAttempt
delete stripped.currentFullParallelHashAttempt
assert.deepEqual(stripped, prior)
assert.equal(Object.keys(prior.verification).length,276)
assert.equal(Object.keys(ledger.verification).length,277)
assert.equal(ledger.sourcePins.length,1057)
assert.equal(ledger.requirements.length,37)
assert.equal(ledger.requirements.reduce((sum,row)=>sum+row.members.length,0),131)
assert.equal(ledger.explicitExceptions.length,3)
assert.equal(ledger.invariants.length,6)
write('compatibility-ledger.json', JSON.stringify(ledger,null,2)+'\n')
const artifacts = readdirSync(destination).sort().map(name => {
  const file = pin(name)
  return {...file,path:name}
})
const checks = {schemaVersion:1,scope:'Saved artifact/source verification only; full-size attempt declined before timing',artifacts,references:[{path:priorPath,bytes:priorBytes.length,sha256:sha(priorBytes)}],sourcePins:prior.sourcePins,inheritedVerificationCount:276,verificationCount:277,groups:37,members:131,exclusions:3,invariants:6,oneGiBMeasurementComplete:false,savedMenuPauseFixed:false,fullGoalComplete:false}
write('checks.json', JSON.stringify(checks,null,2)+'\n')
console.log(JSON.stringify({destination,files:artifacts.length+1,artifacts:artifacts.length,sourcePins:checks.sourcePins.length,ledgerSha256:pin('compatibility-ledger.json').sha256,checksSha256:pin('checks.json').sha256,evidenceSha256:receipt.gzipSha256}))
