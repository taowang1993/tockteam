import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { checkedFile, directoryPin } from '../saved-menu-snapshot-custody-prepare.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'

const repo = '/Users/taowang/projects/tockteam'
const stage = import.meta.dirname
const guardStage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-current-reviewed-f25-guards.noindex-A6ZhgK'
const stageIdentity = directoryPin(stage, true)
assert.deepEqual([String(stageIdentity.dev), String(stageIdentity.ino), String(stageIdentity.uid), String(stageIdentity.mode)],
  ['16777234', '581764245', '501', '16832'])
const verificationPath = join(guardStage, 'launcher-current-reviewed-guards-verification-01.json')
const archivePath = join(stage, 'accepted-reviewed-f25-guards')
const pendingPath = join(stage, '.accepted-reviewed-f25-guards.pending')
const fileFlags = fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])] ))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n')

function readNoFollow(path, expected = undefined, maxBytes = 256 * 1024 * 1024) {
  assert.ok(typeof path === 'string' && path.startsWith('/') && fs.realpathSync(path) === path, `Require canonical file ${path}`)
  const before = fs.lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1n, `Require single-link regular file ${path}`)
  const beforeIdentity = identity(before)
  if (expected?.identity) assert.deepEqual(beforeIdentity, expected.identity, `File identity changed: ${path}`)
  const fd = fs.openSync(path, fileFlags)
  const chunks = [], digest = createHash('sha256'), buffer = Buffer.allocUnsafe(128 * 1024)
  let length = 0
  try {
    assert.deepEqual(identity(fs.fstatSync(fd, { bigint: true })), beforeIdentity, `File changed before read: ${path}`)
    for (;;) {
      const size = fs.readSync(fd, buffer, 0, buffer.length, null)
      if (size === 0) break
      length += size
      assert.ok(length <= maxBytes, `File exceeds read bound: ${path}`)
      const chunk = Buffer.from(buffer.subarray(0, size))
      chunks.push(chunk); digest.update(chunk)
    }
    assert.deepEqual(identity(fs.fstatSync(fd, { bigint: true })), beforeIdentity, `File changed during read: ${path}`)
  } finally { fs.closeSync(fd) }
  assert.deepEqual(identity(fs.lstatSync(path, { bigint: true })), beforeIdentity, `File changed after read: ${path}`)
  assert.equal(fs.realpathSync(path), path, `File changed to a link: ${path}`)
  const sha256 = digest.digest('hex')
  if (expected) {
    if (expected.bytes !== undefined) assert.equal(length, expected.bytes, `File size changed: ${path}`)
    if (expected.sha256 !== undefined) assert.equal(sha256, expected.sha256, `File hash changed: ${path}`)
  }
  return { path, bytes: length, sha256, identity: beforeIdentity, data: Buffer.concat(chunks, length) }
}

const pin = (path, max = 256 * 1024 * 1024, expectedSha = undefined) => {
  const row = readNoFollow(path, expectedSha ? { sha256: expectedSha } : undefined, max)
  return { path, bytes: row.bytes, sha256: row.sha256, identity: row.identity }
}
const read = (row, max) => {
  const raw = readNoFollow(row.path, row, max)
  return JSON.parse(raw.data.toString('utf8'))
}
function writeExclusive(path, bytes) {
  const fd = fs.openSync(path, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600)
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  const copied = readNoFollow(path, undefined, Math.max(bytes.length, 65536))
  assert.deepEqual([copied.bytes, copied.sha256], [bytes.length, hash(bytes)])
  return { path, bytes: copied.bytes, sha256: copied.sha256, identity: copied.identity }
}
function assertDir(row) {
  assert.ok(row && typeof row.path === 'string' && row.path.startsWith('/') && fs.realpathSync(row.path) === row.path)
  const actual = directoryPin(row.path, true)
  assert.deepEqual(actual, row, `Owned directory identity changed: ${row.path}`)
  return actual
}
const directoryIdentity = path => {
  const row = directoryPin(path, true)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(row[key])]))
}

// Inventory symlinks as links and never traverse their targets; reject hardlinked files.
function sealTree(root) {
  assert.ok(fs.realpathSync(root) === root)
  const digest = createHash('sha256')
  let entries = 0, files = 0, bytes = 0, symlinks = 0
  function visit(relative) {
    const path = relative ? join(root, relative) : root
    const before = fs.lstatSync(path, { bigint: true })
    assert.equal(before.uid, BigInt(process.getuid()), `Unexpected owner: ${path}`)
    if (before.isSymbolicLink()) {
      assert.equal(before.nlink, 1n, `Refuse hardlinked symlink: ${path}`)
      const target = fs.readlinkSync(path, 'utf8')
      assert.ok(Buffer.byteLength(target) <= 4096)
      const record = { relative, type: 'symlink', identity: identity(before), target }
      digest.update(JSON.stringify(record) + '\n'); entries++; symlinks++
    } else if (before.isDirectory()) {
      const record = { relative, type: 'directory', identity: identity(before) }
      digest.update(JSON.stringify(record) + '\n'); entries++
      for (const name of fs.readdirSync(path).sort()) visit(relative ? join(relative, name) : name)
    } else {
      assert.ok(before.isFile() && before.nlink === 1n, `Refuse non-file or hardlink in owned root: ${path}`)
      const row = readNoFollow(path, { identity: identity(before) })
      const record = { relative, type: 'file', identity: row.identity, bytes: row.bytes, sha256: row.sha256 }
      digest.update(JSON.stringify(record) + '\n'); entries++; files++; bytes += row.bytes
    }
    assert.deepEqual(identity(fs.lstatSync(path, { bigint: true })), identity(before), `Root entry changed during inventory: ${path}`)
  }
  visit('')
  return { path: root, entries, files, bytes, symlinks, sha256: digest.digest('hex') }
}

function checkGit(head) {
  assert.equal(execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), head)
  assert.equal(execFileSync('/usr/bin/git', ['status', '--porcelain=v1', '--untracked-files=all'], { cwd: repo, encoding: 'utf8' }), '')
}
function checkActorsAbsent(actors, roots, workspaces = []) {
  const output = execFileSync('/bin/ps', ['-axo', 'pid=,lstart=,command='], { encoding: 'utf8', timeout: 5000, maxBuffer: 8 * 1024 * 1024 })
  for (const line of output.split('\n')) {
    const row = line.match(/^\s*(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    if (!row) continue
    const key = row[1] + ':' + row[2], command = row[3]
    assert.ok(!actors.has(key), `Recorded process remains live: ${key}`)
    assert.ok(!roots.some(root => command.includes(root)), `Owned root remains in a live command: ${command}`)
    assert.ok(!workspaces.some(workspace => command.includes(workspace)), `Recorded workspace remains in a live command: ${command}`)
    assert.ok(!/\/SecurityAgent(?:\s|$)/u.test(command), 'SecurityAgent appeared during the bounded run')
  }
}
function verifyProcessCensus(terminal, app, proof, scope) {
  const combined = new Map()
  for (const [label, rows] of [['app', app.processTree], ['supervisor', terminal.observedProcesses]]) {
    assert.ok(Array.isArray(rows) && rows.length > 0)
    const seen = new Set()
    for (const row of rows) {
      assert.ok(Number.isSafeInteger(row.pid) && row.pid > 0 && typeof row.birth === 'string' && row.birth.length > 0)
      const key = row.pid + ':' + row.birth
      assert.ok(!seen.has(key), `${label} process census repeats ${key}`); seen.add(key)
      const previous = combined.get(key)
      if (previous) assert.deepEqual([row.parent, row.group], [previous.parent, previous.group], `Process identity differs across censuses: ${key}`)
      else combined.set(key, row)
    }
  }
  assert.equal(combined.size, proof.childCensus.totalUniqueActorIdentities)
  const guardRuns = app.reviewedInstalledGuards.runs
  const children = app.reviewedInstalledGuards.childWitnesses
  assert.equal(guardRuns.length, 7)
  assert.equal(children.length, 4)
  assert.deepEqual([proof.childWitnessCount, proof.childCensus.mainSpawnAndClose,
    proof.childCensus.appSamples, proof.childCensus.supervisorSamples], [7, 7, 4, 5])
  assert.deepEqual(guardRuns.map(({ row, evidence }) => [row.folder, row.command, evidence.kind]), scope.expected.guards)
  const same = (a, b) => a.pid === b.pid && a.birth === b.birth && a.parent === b.parent && a.group === b.group
  const session = app.sessions[0]
  const node = join(app.privateInstallation.destination, 'Contents/Resources/node-runtime/bin/node')
  const byPid = new Map(children.map(row => [row.pid, row]))
  assert.equal(byPid.size, 4)
  let appChildSamples = 0, supervisorChildSamples = 0
  const unsampledCommands = []
  const workspaces = []
  for (const run of guardRuns) {
    const { row, pid, receipt, frames } = run
    const child = byPid.get(pid)
    assert.deepEqual([frames[0].pid, frames[0].parent, frames[0].workspace, receipt.pid, receipt.workspace],
      [pid, session.rootPid, receipt.workspace, pid, receipt.workspace])
    assert.ok(typeof frames[0].sessionId === 'string' && frames[0].sessionId.length > 0)
    assert.deepEqual([frames[0].type, frames[0].key, frames.at(-1).type, frames.at(-1).signal],
      ['birth', row.folder + '/' + row.command, 'close', 'SIGTERM'])
    assert.deepEqual(run.exit, frames.at(-1))
    assert.deepEqual([run.exit.code, run.exit.signal], [null, 'SIGTERM'])
    for (const type of ['birth', 'spawn', 'close']) assert.equal(frames.filter(frame => frame.type === type).length, 1)
    assert.deepEqual(frames.filter(frame => frame.type === 'trace-error'), [])
    workspaces.push(receipt.workspace)
    const expectedCommand = node + ' --require ' + join(app.root, 'first-party-command', row.folder + '.cjs') + ' ' + join(receipt.workspace, 'child.mjs')
    const appRows = app.processTree.filter(row => row.pid === pid)
    const supervisorRows = terminal.observedProcesses.filter(row => row.pid === pid)
    assert.ok(appRows.length <= 1 && supervisorRows.length <= 1)
    if (appRows.length) appChildSamples++
    if (supervisorRows.length) supervisorChildSamples++
    if (!appRows.length && !supervisorRows.length) unsampledCommands.push(row.folder + '/' + row.command)
    assert.ok([...appRows, ...supervisorRows].every(sample =>
      sample.parent === session.rootPid && sample.group === pid
      && (sample.command === expectedCommand || sample.command === '(node)')))
    if (child) {
      assert.equal(child.command, expectedCommand)
      assert.equal(appRows.length, 1)
      assert.deepEqual([child.pid, child.parent, child.group, child.birth],
        [appRows[0].pid, appRows[0].parent, appRows[0].group, appRows[0].birth])
      assert.ok(appRows.every(sample => same(sample, child)))
    } else assert.equal(appRows.length, 0, `App census child witness missing for ${pid}`)
    assert.ok(appRows.every(sample => sample.command === expectedCommand || sample.command === '(node)'))
    assert.ok(supervisorRows.every(sample => sample.command === expectedCommand || sample.command === '(node)'))
  }
  assert.deepEqual([appChildSamples, supervisorChildSamples], [4, 5])
  assert.deepEqual(unsampledCommands.sort(), ['google-chrome/new-window', 'spotify-player/nowPlayingMenuBar'])
  assert.deepEqual(proof.childCensus.unsampledCommands.slice().sort(), unsampledCommands)
  return { actors: [...combined.values()], workspaces }
}

function loadProof(expectedSha) {
  const verification = pin(verificationPath, 256 * 1024, 'b3ec5c0347f511d37440196c6d4910fb845d48490492e797e6bb7b87cc7e88cd')
  assert.equal(verification.sha256, expectedSha, 'Pass the exact current verification SHA')
  const proof = read(verification, 256 * 1024)
  assert.deepEqual([proof.head, proof.signedProduct, proof.wholeGoalComplete],
    ['add30a15fa6973fcf3d9ccc140a3e88aed784ca4', 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241', false])
  assert.deepEqual([proof.appAndSupervisorStopped, proof.strictWorkerPassed, proof.retainedPackage,
    proof.installedRootIdentityJoined, proof.allObservedIdentitiesAbsent], [true, true, true, true, true])
  assert.equal(proof.childWitnessCount, 7)
  assert.deepEqual([proof.originalOuter.exitCode, proof.correctedReadback, proof.childCensus.mainSpawnAndClose,
    proof.childCensus.appSamples, proof.childCensus.supervisorSamples], [1, true, 7, 4, 5])
  assert.equal(proof.originalOuter.failedAssertion, 'app sample count 4 !== command count 7 at launch.mjs:355')
  assert.deepEqual(Object.keys(proof.roots).sort(), ['consumer', 'supervisor'])
  assert.equal(proof.profileRoot, proof.roots.consumer.path + '/transition.noindex')
  const scope = read(proof.scope), closure = read(proof.closure), terminal = read(proof.terminal), app = read(proof.consumer)
  assert.deepEqual([scope.sourceRevision, scope.signedProduct, scope.role, closure.head],
    [proof.head, proof.signedProduct, 'current-reviewed-f25-guards', proof.head])
  assert.equal(scope.stage, guardStage)
  assert.deepEqual(directoryPin(guardStage, true), scope.stageIdentity)
  assert.equal(Object.hasOwn(app, 'isolatedProfileRoot'), false)
  assert.equal(app.root, proof.profileRoot)
  assert.equal(app.checksPassed, true); assert.equal(app.cleanupPassed, true)
  assert.deepEqual([app.errors, app.failedRequests, app.changedProtectedFiles, app.remainingOwned,
    app.unownedMarkerMatches, app.unownedGroupMatches], [[], [], [], [], [], []])
  assert.deepEqual([app.securityAgentAppeared, app.asarUnchanged, app.nativeUnchanged,
    app.sourceAsarUnchanged, app.sourceNativeUnchanged, app.sourceBundleMatches], [false, true, true, true, true, true])
  assert.equal(app.sourceRevision, proof.head)
  assert.deepEqual([terminal.stopped, terminal.verificationProcessComplete, terminal.disposableInstallationRequested,
    terminal.systemInstallation, terminal.closeResult.code, terminal.closeResult.signal], [true, true, true, false, 0, null])
  assert.deepEqual([app.sessions.length, app.sessions[0].normalExit.code, app.sessions[0].normalExit.signal,
    app.sessions[0].focus.focusedWindowCount, app.sessions[0].afterReviewedInstalled.focusedWindowCount], [1, 0, null, 0, 0])
  assert.equal(app.sessions[0].args[0], '--use-mock-keychain')
  const consumerRoot = proof.roots.consumer, supervisorRoot = proof.roots.supervisor
  assert.match(consumerRoot.path, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  assert.match(supervisorRoot.path, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-current-reviewed-guards-supervision\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(proof.transition.path, join(consumerRoot.path, 'transition.noindex'))
  const roots = [assertDir(consumerRoot), assertDir(supervisorRoot)]
  const transition = assertDir(proof.transition)
  assert.equal(dirname(consumerRoot.path), join(repo, '.cache'))
  assert.equal(dirname(supervisorRoot.path), join(repo, '.cache'))
  assert.deepEqual(fs.readdirSync(consumerRoot.path), ['transition.noindex'])
  for (const name of ['Applications', 'Backups']) assert.deepEqual(fs.readdirSync(join(transition.path, name)), [])
  assert.deepEqual([scope.expected.guards.length, scope.expected.captureFiles.length, scope.limits.starts,
    scope.limits.extensionChildren], [7, 0, 1, 7])
  assert.deepEqual([scope.authority.globalInput, scope.authority.accounts, scope.authority.clipboard,
    scope.authority.KeychainInteraction, scope.authority.nativeLoadProbe, scope.authority.externalNetwork,
    scope.authority.systemInstallation, scope.authority.privateSingleInstallation], [false, false, false, false, false, false, false, true])
  assert.equal(app.sessions[0].nativeLoad.performed, false)
  assert.deepEqual(proof.captures, [])
  assert.deepEqual(app.captures, [])
  const guardFacts = read(scope.guardFacts, 2 * 1024 * 1024)
  assert.deepEqual([guardFacts.guards.childWitnessCount, guardFacts.guards.captures], [7, []])
  assert.deepEqual(guardFacts.guards.keys.map(row => row.key), scope.expected.guards.map(([folder, command]) => folder + '/' + command))
  const { actors, workspaces } = verifyProcessCensus(terminal, app, proof, scope)
  const actorKeys = new Set(actors.map(row => row.pid + ':' + row.birth))
  checkActorsAbsent(actorKeys, roots.map(row => row.path).concat(transition.path), workspaces)

  const packageProof = read(scope.packageProof)
  assert.deepEqual([packageProof.sourceRevision, packageProof.signatureVerified, packageProof.adHoc,
    packageProof.homePreserved, packageProof.installed, packageProof.launched],
  ['f25c66a94cc73bd803dc31f2edf862e6cdeb0241', true, true, true, false, false])
  assert.equal(packageProof.bundle.sha256, scope.expected.bundleSha256)
  const packageRoot = packageProof.privateApp
  assert.ok(roots.every(root => packageRoot !== root.path && !packageRoot.startsWith(root.path + '/')))
  assert.deepEqual([packageProof.inspection.archive.sha256, packageProof.inspection.main.sha256,
    packageProof.inspection.native.sha256], [scope.expected.asarSha256, '6f03987a51d2ad00e8a1cd627e3ebb56609c83c0759257a3f4a60acbbbff84f5', scope.expected.nativeSha256])

  const protectedPin = proof.protectedPin
  const protectedItems = read(protectedPin, 16 * 1024 * 1024)
  assert.ok(Array.isArray(protectedItems) && protectedItems.length === 16635)
  const profile = app.privateInstallation.removal.profilePreserved
  assert.ok(Number.isSafeInteger(profile.entries) && profile.entries > 0)
  assert.match(profile.sha256, /^[a-f0-9]{64}$/u)
  const audit = read(scope.approvedInputAudit)
  assert.equal(audit.extensionExecuted, false)
  assert.deepEqual([audit.reviewedInputs.receiptSha256, audit.reviewedInputs.outputFiles],
    ['2e409e9e12e6f853a5140a3f4e0064ce6cc93204fec59b626d61c7f5b0beaa2b', 142])
  const binding = scope.packageBinding
  assert.deepEqual([binding.draft.sha256, binding.rootVerification.sha256, binding.admission.sha256],
    ['aa7c3b47abd66d1b90974e8a9cf05d1fad88d8b573b38b34b4fe630171ff60da',
      'c0184f6ece5d1ba3f45f0e37426d86f938a5c3934214f0b708240b4375d249bf',
      'd79fc595ce800b4b383bdc27a28347c5cc6ce364d6b69bb1261a345ab12953c8'])
  const staticBinding = read(binding.draft), rootBinding = read(binding.rootVerification), admission = read(binding.admission)
  assert.deepEqual([staticBinding.status, staticBinding.product.sourceRevision, rootBinding.staticOnly,
    rootBinding.appLaunched, rootBinding.rootReviewFindings], ['static_only', proof.signedProduct, true, false, 0])
  assert.deepEqual([admission.packageProofSha256, admission.asarSha256, admission.mainSha256,
    admission.appLaunched, admission.extensionExecuted, admission.nativeEffects, admission.packageModified],
  [scope.packageProof.sha256, scope.expected.asarSha256, packageProof.inspection.main.sha256, false, false, false, false])
  checkGit(proof.head)
  return { verification, proof, scope, closure, terminal, app, actors, actorKeys, workspaces, roots, transition, packageProof, protectedPin, protectedItems, audit, guardFacts,
    cacheDirectory: directoryPin(join(repo, '.cache')) }
}

function buildEntries(prepared) {
  const { proof, scope, terminal, packageProof, protectedPin, audit } = prepared
  const entries = [
    ['verification.json', pin(verificationPath, 256 * 1024, proofHash)],
    ['scope.json', proof.scope], ['closure.json', proof.closure], ['supervisor.json', proof.terminal],
    ['app.json', proof.consumer], ['protected-files.json', protectedPin],
    ['launch.mjs', pin(join(scope.stage, 'launch.mjs'), 4 * 1024 * 1024)],
    ['current-readback.mjs', pin(join(scope.stage, 'corrected-readback.mjs'), 4 * 1024 * 1024,
      'd563d2eb4a7d14dfeecbe0c3c402635bb9f49886b4a1b7966e5521e452909333')],
    ['before-final-preflight-readback.mjs', pin(join(scope.stage, 'corrected-readback-before-final-preflight.mjs'), 4 * 1024 * 1024,
      'c29eb9eaabfa230745e1f3a03e6748057d37bb338081bbfdd684c9f90fa28734')],
    ['worker.mjs', scope.worker], ['owned-supervisor.mjs', scope.controller],
    ['proof-runner.mjs', scope.proofModule], ['proof-scene.mjs', scope.scene], ['bundled-scene.mjs', scope.bundledScene],
    ['lifecycle-module.mjs', scope.lifecycleModule], ['cleanup-module.mjs', scope.cleanupModule],
    ['package-proof.json', scope.packageProof], ['matrix-binding-draft.json', scope.packageBinding.draft],
    ['matrix-binding-root-verification.json', scope.packageBinding.rootVerification], ['current-package-admission.json', scope.packageBinding.admission],
    ['approved-input-audit.json', scope.approvedInputAudit],
    ['guard-facts.json', scope.guardFacts],
    ['approved-build-receipt.json', pin(join(repo, audit.reviewedInputs.receipt), 64 * 1024 * 1024, audit.reviewedInputs.receiptSha256)],
  ]
  for (const capture of proof.captures) entries.push([capture.file, capture])
  for (const log of terminal.logs) {
    const name = basename(log.path)
    assert.ok(name === 'worker-stdout.log' || name === 'worker-stderr.log')
    entries.push([name, pin(log.path, 8 * 1024 * 1024, log.sha256)])
  }
  for (const [relative, expectedSha] of Object.entries(audit.reviewedInputs.controls)) {
    const name = basename(relative)
    assert.ok(['chrome-test-data.json', 'user-raycast-controlled-runtime.cjs', 'user-raycast-controlled-http.cjs'].includes(name))
    entries.push([name, pin(join(repo, relative), 16 * 1024 * 1024, expectedSha)])
  }
  const staticProof = packageProof.sourceStaticInspection
  if (staticProof?.path) entries.push(['package-static-receipt.json', pin(staticProof.path, 256 * 1024 * 1024, staticProof.sha256)])
  assert.equal(new Set(entries.map(([name]) => name)).size, entries.length, 'Archive names must be unique')
  for (const [name] of entries) assert.match(name, /^[a-zA-Z0-9.-]+$/u)
  return entries
}

function checkOriginalInputs(prepared) {
  for (const row of [...prepared.scope.codePins, ...prepared.closure.paths]) {
    readNoFollow(row.path, row, Math.max(row.bytes, 65536))
  }
}
function checkProtected(prepared) {
  for (const row of prepared.protectedItems) {
    assert.ok(row.path.startsWith(repo + '/'))
    // Protected source is read-only and may legitimately have multiple hard links.
    assert.equal(fingerprintMacBundleFile(row.path).sha256, row.sha256, row.path)
  }
}
function checkPackage(prepared) {
  const proofPin = prepared.scope.packageProof
  const current = pin(proofPin.path, 1024 * 1024, proofPin.sha256)
  assert.deepEqual([current.bytes, current.sha256], [proofPin.bytes, proofPin.sha256])
  const bundle = fingerprintMacBundle(prepared.packageProof.privateApp)
  assert.deepEqual(bundle, prepared.packageProof.bundle)
}
function rootSeals(prepared) { return prepared.roots.map(root => sealTree(root.path)) }
function checkRoots(prepared, expectedSeals = undefined) {
  prepared.roots.forEach((root, index) => assertDir(root))
  assertDir(prepared.transition)
  assert.deepEqual(fs.readdirSync(prepared.roots[0].path), ['transition.noindex'])
  for (const name of ['Applications', 'Backups']) assert.deepEqual(fs.readdirSync(join(prepared.transition.path, name)), [])
  if (expectedSeals) assert.deepEqual(rootSeals(prepared), expectedSeals)
}
function checkArchived(manifest, expectedSha, expectedManifestSha = undefined) {
  const manifestPin = pin(join(archivePath, 'archive-manifest.json'), 256 * 1024)
  if (expectedManifestSha) assert.equal(manifestPin.sha256, expectedManifestSha)
  const current = read(manifestPin, 256 * 1024)
  assert.deepEqual(current, manifest)
  assert.equal(current.verification.sha256, expectedSha)
  assert.deepEqual(directoryIdentity(archivePath), current.archiveIdentity)
  const names = current.files.map(row => row.file).sort()
  assert.deepEqual(fs.readdirSync(archivePath).sort(), [...names, 'archive-manifest.json'].sort())
  for (const row of current.files) readNoFollow(join(archivePath, row.file), row.archivePin, Math.max(row.bytes, 65536))
  return manifestPin
}

const [phase, proofHash, manifestHash, approval] = process.argv.slice(2)
assert.ok(phase === 'archive' || phase === 'retire')
assert.match(proofHash ?? '', /^[a-f0-9]{64}$/u)
if (phase === 'archive') assert.deepEqual([manifestHash, approval], [undefined, undefined])
else { assert.match(manifestHash ?? '', /^[a-f0-9]{64}$/u); assert.equal(approval, '--archive-reviewed') }

const prepared = loadProof(proofHash)
const entries = buildEntries(prepared)
const archiveNames = entries.map(([name]) => name)
const rootSealPins = rootSeals(prepared)
checkRoots(prepared, rootSealPins)
checkPackage(prepared); checkProtected(prepared); checkOriginalInputs(prepared)

if (phase === 'archive') {
  assert.throws(() => fs.lstatSync(archivePath), { code: 'ENOENT' })
  assert.throws(() => fs.lstatSync(pendingPath), { code: 'ENOENT' })
  const stageBefore = directoryPin(stage, true)
  const archivedFiles = []
  fs.mkdirSync(pendingPath, { mode: 0o700 })
  directoryPin(pendingPath, true)
  for (const [name, sourcePin] of entries) {
    const source = readNoFollow(sourcePin.path, sourcePin, Math.max(sourcePin.bytes, 65536))
    const target = join(pendingPath, name)
    const archivedPin = writeExclusive(target, source.data)
    readNoFollow(sourcePin.path, sourcePin, Math.max(sourcePin.bytes, 65536))
    archivedFiles.push({ file: name, source: sourcePin.path, bytes: source.bytes, sha256: source.sha256,
      sourceIdentity: source.identity, archivePin: archivedPin })
  }
  checkRoots(prepared, rootSealPins)
  checkPackage(prepared); checkProtected(prepared); checkOriginalInputs(prepared)
  checkActorsAbsent(prepared.actorKeys, prepared.roots.map(root => root.path).concat(prepared.transition.path), prepared.workspaces)
  const manifest = {
    schema: 'launcher-reviewed-f25-guards-archive/v1',
    head: prepared.proof.head, signedProduct: prepared.proof.signedProduct,
    verification: { path: verificationPath, bytes: prepared.verification.bytes, sha256: proofHash },
    roots: prepared.roots, transition: prepared.transition, rootSeals: rootSealPins,
    actorIdentitiesAbsent: prepared.actors.length,
    mainOwnedSpawnCloseTraces: 7, appCensusSamples: 4, supervisorCensusSamples: 5,
    unsampledCommands: prepared.proof.childCensus.unsampledCommands,
    captureCount: 0, protectedFiles: prepared.protectedItems.length,
    profile: {root: prepared.proof.profileRoot, ...prepared.app.privateInstallation.removal.profilePreserved},
    originalOuter: { exitCode: 1, failedAssertion: prepared.proof.originalOuter.failedAssertion },
    limits: prepared.scope.limits,
    retainedPackage: { proof: prepared.scope.packageProof, privateApp: prepared.packageProof.privateApp,
      bundle: prepared.packageProof.bundle, sourceRevision: prepared.packageProof.sourceRevision },
    limitations: {
      accounts: false, externalNetwork: false, globalInput: false, clipboard: false,
      keychainInteraction: false, nativeLoadProbe: false, systemInstallation: false,
      captures: false, wholeGoalComplete: false,
      census: 'Seven Main-owned ChildProcess birth/spawn/close(SIGTERM) traces are recorded. OS census joined four app samples and five supervisor samples; two fast commands had no OS sample. No OS birth identity is claimed for those unsampled commands.',
      outerRun: 'The original outer run exited 1 on app sample count 4 versus command count 7. Its result is preserved as a failed outer wrapper; the corrected readback is the current verification proof.',
      controlledFixtureProcessAction: 'brew/services-menu only; the action uses the owned fixture brew executable and does not operate a real brew service.',
      acceptance: 'Seven reviewed installed guard scenarios completed according to their pinned outcomes. This is guarded-command evidence only; no images, account access, native-load probe, system install, real service action, or whole-goal completion is claimed.',
    },
    files: archivedFiles,
    archiveIdentity: directoryIdentity(pendingPath),
    wholeGoalComplete: false,
  }
  writeExclusive(join(pendingPath, 'archive-manifest.json'), encode(manifest))
  assert.deepEqual(directoryPin(stage, true), stageBefore)
  checkRoots(prepared, rootSealPins)
  fs.renameSync(pendingPath, archivePath)
  assert.deepEqual(directoryIdentity(archivePath), manifest.archiveIdentity)
  const manifestPin = pin(join(archivePath, 'archive-manifest.json'), 256 * 1024)
  checkArchived(manifest, proofHash, manifestPin.sha256)
  assert.deepEqual(directoryPin(stage, true), stageBefore)
  console.log(JSON.stringify({ phase, archivePath, manifest: manifestPin, archivedFiles: archiveNames.length,
    rootsRetained: true, actors: prepared.actors.length, captures: prepared.proof.captures.length, wholeGoalComplete: false }))
} else {
  const manifestPin = pin(join(archivePath, 'archive-manifest.json'), 256 * 1024)
  assert.equal(manifestPin.sha256, manifestHash)
  const manifest = read(manifestPin, 256 * 1024)
  assert.equal(manifest.schema, 'launcher-reviewed-f25-guards-archive/v1')
  assert.deepEqual([manifest.verification.sha256, manifest.head, manifest.signedProduct, manifest.wholeGoalComplete],
    [proofHash, prepared.proof.head, prepared.proof.signedProduct, false])
  checkArchived(manifest, proofHash, manifestHash)
  checkRoots(prepared, manifest.rootSeals)
  checkActorsAbsent(prepared.actorKeys, prepared.roots.map(root => root.path).concat(prepared.transition.path), prepared.workspaces)
  assert.deepEqual(prepared.roots.map(row => row.path).sort(), [manifest.roots[0].path, manifest.roots[1].path].sort())
  assert.equal(prepared.roots.length, 2, 'Retire only the two verification.roots')
  for (const root of prepared.roots) {
    assertDir(root)
  checkActorsAbsent(prepared.actorKeys, prepared.roots.map(row => row.path).concat(prepared.transition.path), prepared.workspaces)
    fs.rmSync(root.path, { recursive: true, force: false })
    assert.throws(() => fs.lstatSync(root.path), { code: 'ENOENT' }, `Owned root remains: ${root.path}`)
  }
  assert.deepEqual(directoryPin(prepared.cacheDirectory.path), prepared.cacheDirectory, 'Cache parent changed during retirement')
  checkActorsAbsent(prepared.actorKeys, prepared.roots.map(root => root.path).concat(prepared.transition.path), prepared.workspaces)
  checkPackage(prepared); checkOriginalInputs(prepared); checkProtected(prepared)
  checkArchived(manifest, proofHash, manifestHash)
  const retirement = {
    schema: 'launcher-reviewed-f25-guards-retirement/v1', verificationSha256: proofHash,
    archiveManifestSha256: manifestHash, rootsRemoved: prepared.roots.map(root => root.path),
    transitionRemovedWithConsumerRoot: prepared.transition.path, actorsAbsent: prepared.actors.length,
    packagePreserved: prepared.packageProof.privateApp, captures: 0,
    protectedFilesUnchanged: prepared.protectedItems.length,
    profileEntriesPreservedBeforeRetirement: prepared.app.privateInstallation.removal.profilePreserved.entries,
    limitations: manifest.limitations, retired: true, wholeGoalComplete: false,
  }
  const receipt = writeExclusive(join(archivePath, 'retirement.json'), encode(retirement))
  console.log(JSON.stringify({ phase, archivePath, retirement: receipt, rootsRemoved: prepared.roots.length,
    actorsAbsent: prepared.actors.length, packagePreserved: prepared.packageProof.privateApp, wholeGoalComplete: false }))
}
