import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const sourceHead = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const out = join(work, 'compatibility-reconciliation-e78fb59d')
assert.equal(lstatSync(out, { throwIfNoEntry: false }), undefined, 'Use a new exclusive output directory; preserve existing data')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const clone = value => JSON.parse(JSON.stringify(value))
const safe = path => { assert.ok(path && !path.startsWith('/') && !path.includes('\\') && path.split('/').every(part => part && part !== '.' && part !== '..')); return path }
const read = path => {
  const full = resolve(path)
  assert.ok(full.startsWith(repo + '/') || full.startsWith(work + '/'))
  let current = '/'
  for (const part of full.split('/').filter(Boolean)) { current = join(current, part); assert.equal(lstatSync(current).isSymbolicLink(), false, full) }
  const stat = lstatSync(full); assert.ok(stat.isFile() && stat.size <= 134217728, full)
  const bytes = readFileSync(full); assert.equal(bytes.length, stat.size, full); return bytes
}
const configBytes = read(process.argv[2]); assert.equal(sha(configBytes), process.argv[3])
const config = JSON.parse(configBytes)
assert.equal(config.sourceHead, sourceHead); assert.match(config.evidenceHead, /^[a-f0-9]{40}$/u)
const git = (...args) => { const r = spawnSync('git', args, { cwd: repo, encoding: 'utf8', maxBuffer: 268435456 }); assert.equal(r.status, 0, String(r.stderr)); return r.stdout }
assert.equal(git('rev-parse', 'HEAD').trim(), config.evidenceHead)
const dc = join(work, 'compatibility-reconciliation-dc1133')
const definitions = {
  dcManifest: [join(dc, 'assembly-manifest.json'), '8fb09c1dd6ee4cc5a4cf1ff6132602f8ba4698579598520ad222ad67f4bab2c6'],
  dcPins: [join(dc, 'current-source-pins.json'), '9c08e2cbc40a137dfccb4252b98749c195693dbb5beae3a7d73bcd748fdf231f'],
  dcLedger: [join(dc, 'compatibility-ledger.json'), 'f4ad53f7e2e07f9596b799fd2d0cd6a2d587d525bbec938aa34fd9d9e268d019'],
  dcMember: [join(dc, 'member-evidence.json'), '8088daaa0fe9412fcfbef910b750781b67f1bdd0f055e96ba2c012be950850f5'],
  dcMap: [join(dc, 'semantic-path-map.json'), 'b3355123b200989c4d019315e15b76cfca71ff00dbf926cf4a8691f9b5c5e66d'],
  oldLedger: [join(repo, '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/compatibility-ledger.json'), '468efe9ec735522e9fdcb83334f57484421dfd82d606a4c5c1d794840f769c70'],
  oldMember: [join(repo, '.beads/reports/2026-10-30-raycast-menu-snapshot-progress/member-evidence.json'), 'eacfac9f20ebee0b72fc8cf237b227290e1a687954a5fde9808a024c4a35d2fa'],
  overlay: [config.overlayPath, config.overlaySha256],
  anchor: [config.anchorPath, config.anchorSha256],
  parentNote: [join(work, 'compatibility-parent-semantics-e78fb59d.md'), '681926e4873c26ecb9b0cfa9ee7199e310ebdb68911b513fed95cfe2ad708130'],
  goalObservation: [join(work, 'compatibility-goal-observation-e78fb59d.json'), '7a6a47938c5171560911139e042646e51fb91e30718bf17979200497c631d855'],
  hiddenReview: [join(work, 'launcher-hidden-panels-review.md'), '950fd7ac9631016685eeb18596f4da492f61a7b3f1c1f9ea5a2619f4d9172605'],
  dcReview: [join(work, 'compatibility-reconciliation-dc1133-review.md'), 'ee75e5e014cdd3da80fed25968c437818a345c5c2f4cd2bca7a4c4d1ef8bdb44'],
  archiveAttemptNotes: [join(repo, '.beads/reports/2026-10-31-raycast-hidden-control-panels-assembly-notes.json'), 'e264fdc8cea820834da7f8dc8f9d7d4f4df2c288aacaea2a6efaf1d579983baa'],
  archiveRemainingLogs: [join(repo, '.beads/reports/2026-10-31-raycast-hidden-control-panels-assembly-logs.json'), 'adcb03762de1f83bd212a89591f847009099464d99b21c7c6ee902c9e4f7b5ff'],
}
const inputBytes = Object.fromEntries(Object.entries(definitions).map(([name, [path, expected]]) => { assert.match(expected, /^[a-f0-9]{64}$/u); const bytes = read(path); assert.equal(sha(bytes), expected, name); return [name, bytes] }))
const json = name => JSON.parse(inputBytes[name])
const manifest = json('dcManifest'), pins = json('dcPins'), ledger = json('dcLedger'), member = json('dcMember'), map = json('dcMap')
const oldLedger = json('oldLedger'), oldMember = json('oldMember'), overlay = json('overlay'), anchor = json('anchor')
assert.equal(pins.pins.length, 1057); assert.equal(map.paths.length, 99)
assert.equal(anchor.sourceHead, sourceHead); assert.equal(anchor.files.length, 216)
assert.deepEqual(member.records, oldMember.records); assert.deepEqual(member.historicalEvidence, oldMember.evidence)
assert.equal(member.evidence.length, 510); assert.equal(member.evidence.reduce((sum, row) => sum + (row.current?.assertions?.length ?? 0), 0), 809)
assert.deepEqual(anchor.evidence.map(row => row.id), member.evidence.map(row => row.id))
assert.equal(overlay.overlayPins.length, 2)
assert.deepEqual(overlay.overlayPins.map(row => row.path).sort(), ['plugins/skins/src/client/tailwind.css', 'tests/launcher-control-styles.test.ts'])
const byPath = new Map(pins.pins.map(row => [row.path, row]))
for (const row of overlay.overlayPins) {
  const old = byPath.get(row.path); assert.ok(old); assert.equal(old.sha256, row.oldSha256)
  old.sha256 = row.currentSha256; old.bytes = row.currentBytes
  if (row.path.endsWith('.css')) { old.domain = 'stylesheet'; old.domains = { source: false, script: false, test: false, reference: false, stylesheet: true } }
}
const paths = pins.pins.map(row => safe(row.path))
assert.equal(new Set(paths).size, 1057)
const blobs = spawnSync('git', ['cat-file', '--batch'], { cwd: repo, input: paths.map(path => `${sourceHead}:${path}`).join('\n') + '\n', maxBuffer: 268435456 })
assert.equal(blobs.status, 0, String(blobs.stderr))
let offset = 0
for (const row of pins.pins) {
  const newline = blobs.stdout.indexOf(10, offset), header = blobs.stdout.subarray(offset, newline).toString().split(' ')
  assert.equal(header.length, 3); assert.equal(header[1], 'blob')
  const length = Number(header[2]); assert.ok(Number.isSafeInteger(length) && length >= 0)
  const start = newline + 1, end = start + length; assert.equal(blobs.stdout[end], 10)
  assert.equal(length, row.bytes); assert.equal(sha(blobs.stdout.subarray(start, end)), row.sha256, row.path)
  assert.equal(sha(read(join(repo, row.path))), row.sha256, row.path); offset = end + 1
}
assert.equal(offset, blobs.stdout.length)
for (const row of anchor.files) { const pin = byPath.get(row.path); assert.ok(pin); assert.equal(pin.sha256, row.sha256); assert.equal(pin.bytes, row.bytes) }
const scopePaths = ['src', 'scripts', 'tests', '.agents/references/tocklauncher.md', 'plugins/skins/src/client/tailwind.css']
const changed = git('diff', '--name-status', '46463044b552bffca25803f39b0f391f91db3a82', sourceHead, '--', ...scopePaths).trim().split('\n').map(line => { const [status, path] = line.split('\t'); assert.ok(['A','M'].includes(status)); return { status, path } })
assert.equal(changed.length, 387); assert.equal(changed.filter(row => row.status === 'A').length, 247); assert.equal(changed.filter(row => row.status === 'M').length, 140)
assert.deepEqual([...changed].sort((a,b) => a.path.localeCompare(b.path)), [...overlay.combinedInventory].sort((a,b) => a.path.localeCompare(b.path)))
const reportRows = [...manifest.reports, { path: '.beads/reports/2026-10-31-raycast-hidden-control-panels/report.md', bytes: config.hiddenReportBytes, sha256: config.hiddenReportSha256 }]
assert.equal(new Set(reportRows.map(row => row.path)).size, reportRows.length)
for (const row of reportRows) { const bytes = read(join(repo, safe(row.path))); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256) }
map.paths.push({ path: 'plugins/skins/src/client/tailwind.css', change: 'modified', review: 'parent-stylesheet', reviewRefs: [definitions.parentNote[0], definitions.hiddenReview[0]], featureReportRefs: [reportRows.at(-1).path], parentNote: definitions.parentNote[0] })
for (const row of map.paths) row.parentNote = definitions.parentNote[0]
map.paths.sort((a, b) => a.path.localeCompare(b.path)); map.checkpoint = sourceHead; map.modified = 39
map.expectedSourceScriptPaths = 99; map.expectedStylesheetPaths = 1; map.expectedCodePaths = 100
assert.equal(new Set(map.paths.map(row => row.path)).size, 100); assert.equal(map.paths.filter(row => row.change === 'modified').length, 39); assert.equal(map.paths.filter(row => row.change === 'added').length, 61)
for (const row of map.paths) assert.ok(byPath.has(row.path))
pins.checkpoint = sourceHead
pins.counts = { ...pins.counts, reference: pins.pins.filter(row => row.domain === 'reference').length, stylesheet: 1 }
member.checkpoint = sourceHead; member.source = { ...member.source, head: sourceHead, evidenceHead: config.evidenceHead, anchorIndex: { path: definitions.anchor[0].split('/').at(-1), sha256: definitions.anchor[1] } }
assert.deepEqual(anchor.evidence.map(row => row.current), member.evidence.map(row => row.current))
ledger.checkpoint = `Finite source-delta reconciliation at ${sourceHead}; evidence checkpoint ${config.evidenceHead}; current product build and full acceptance remain unverified.`
ledger.sourcePins = pins.pins.map(({ path, sha256 }) => ({ path, sha256 }))
ledger.history = { ...ledger.history, precedingSourceReconciliationDraft: { sourceHead: manifest.sourceHead, evidenceHead: manifest.evidenceHead, assemblyManifestSha256: definitions.dcManifest[1] } }
ledger.goal.reconciliationObservation = json('goalObservation')
const reconciliation = ledger.verification.currentSourceDeltaReconciliationAfterControls
Object.assign(reconciliation, { checkpoint: sourceHead, evidenceHead: config.evidenceHead, changedFiles: 387, modified: 140, sourceScriptPaths: 99, stylesheetPaths: 1, codePaths: 100, namedModifiedPathReview: 39, parentReview: 'compatibility-parent-semantics-e78fb59d.md', hiddenPanelReview: 'launcher-hidden-panels-review.md' })
const controls = ledger.verification.approvedLauncherControlsSourceReconciliation
Object.assign(controls, { checkpoint: sourceHead, evidenceHead: config.evidenceHead, sourcePaths: map.paths.map(row => row.path), changedInventoryFiles: 387, controlsFixes: 4 })
controls.controlsReports.push('2026-10-31-raycast-hidden-control-panels/report.md')
Object.assign(ledger.currentReconciliation, { sourceHead, evidenceHead: config.evidenceHead, inventory: { paths: 387, added: 247, modified: 140, deleted: 0, sourceScriptPaths: 99, stylesheetPaths: 1, codePaths: 100, sourceScriptModified: 38, stylesheetModified: 1, sourceScriptAdded: 61, scopePaths }, confirmedFindingsFixed: 4, parentReview: 'compatibility-parent-semantics-e78fb59d.md' })
ledger.currentReconciliation.sourcePins = { ...ledger.currentReconciliation.sourcePins, overlayPaths: 4, laterOverlayPaths: 2 }
assert.equal(Object.keys(oldLedger.verification).length, 271)
for (const [key, value] of Object.entries(oldLedger.verification)) assert.deepEqual(ledger.verification[key], value, key)
for (const key of ['requirements', 'explicitExceptions', 'invariants']) assert.deepEqual(ledger[key], oldLedger[key], key)
assert.equal(ledger.requirements.length, 37); assert.equal(ledger.explicitExceptions.length, 3); assert.equal(ledger.invariants.length, 6)
assert.deepEqual(member.records, oldMember.records); assert.deepEqual(member.historicalEvidence, oldMember.evidence)
for (const value of [pins, ledger, member, map]) for (const key of ['semanticAcceptance','sourceIndexComplete','requirementAuditComplete','fullAcceptance','goalComplete','currentRootSelectionMembershipEstablished','semanticReconciliationComplete']) if (key in value) assert.equal(value[key], false, key)
assert.equal(member.source.semanticProof, false); assert.equal(ledger.goal.complete, false)
assert.equal(controls.currentBuild, false); assert.equal(controls.nativeAcceptance, false)
const outputs = new Map([['current-source-pins.json', pins], ['compatibility-ledger.json', ledger], ['member-evidence.json', member], ['semantic-path-map.json', map]].map(([name, value]) => [name, Buffer.from(JSON.stringify(value, null, 2) + '\n')]))
const outputPins = [...outputs].map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: sha(bytes) }))
const generatorPath = fileURLToPath(import.meta.url), generatorBytes = read(generatorPath)
const finalManifest = { schemaVersion: 2, sourceHead, evidenceHead: config.evidenceHead, purpose: 'Finite source/code provenance update; no semantic proof or full acceptance', counts: { currentSourcePins: 1057, changedScopePaths: 387, scopeAdded: 247, scopeModified: 140, sourceScriptPaths: 99, stylesheetPaths: 1, codePaths: 100, modifiedCodePaths: 39, addedCodePaths: 61, groups: 37, clauses: 131, exclusions: 3, originalVerificationValuesPreserved: 271, memberEvidence: 510, assertionLocations: 809 }, scopePaths, inputs: Object.entries(definitions).map(([name,[path,sha256]]) => ({ name, path, bytes: inputBytes[name].length, sha256 })), reports: reportRows, config: { path: process.argv[2], bytes: configBytes.length, sha256: sha(configBytes) }, generator: { path: generatorPath, bytes: generatorBytes.length, sha256: sha(generatorBytes) }, outputs: outputPins, flags: { sourceIndexComplete: false, semanticAcceptance: false, requirementAuditComplete: false, fullAcceptance: false, goalComplete: false, currentRootSelectionMembershipEstablished: false, currentBuild: false, nativeAcceptance: false, installedAcceptance: false, humanAcceptance: false } }
outputs.set('assembly-manifest.json', Buffer.from(JSON.stringify(finalManifest, null, 2) + '\n'))
for (const row of pins.pins) assert.equal(sha(read(join(repo, row.path))), row.sha256, row.path)
for (const [name,[path,expected]] of Object.entries(definitions)) assert.equal(sha(read(path)), expected, name)
for (const row of reportRows) assert.equal(sha(read(join(repo,row.path))), row.sha256)
assert.equal(git('rev-parse','HEAD').trim(), config.evidenceHead)
mkdirSync(out, { mode: 0o700 })
for (const [name,bytes] of outputs) writeFileSync(join(out,name),bytes,{flag:'wx',mode:0o600})
for (const [name,bytes] of outputs) assert.deepEqual(read(join(out,name)),bytes)
console.log(JSON.stringify({ state: 'assembled-for-independent-review', outputDirectory: out, counts: finalManifest.counts, outputs: [...outputs].map(([path,bytes]) => ({ path, bytes: bytes.length, sha256: sha(bytes) })), flags: finalManifest.flags },null,2))
