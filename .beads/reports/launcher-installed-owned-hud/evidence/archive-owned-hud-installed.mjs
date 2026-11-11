import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import fs from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { checkedFile, directoryPin } from '../saved-menu-snapshot-custody-prepare.mjs'
import { sealRetiredProfile } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-finder-artwork-installed.noindex-BzACMK/accepted-finder-artwork-installed/retirement-seal-helper.mjs'

const stage = import.meta.dirname
const repo = '/Users/taowang/projects/tockteam'
const [proofSha, mode, ...extra] = process.argv.slice(2)
assert.equal(extra.length, 0)
assert.match(proofSha ?? '', /^[a-f\d]{64}$/u)
assert.ok(['archive', 'retire'].includes(mode))
const stagePin = directoryPin(stage, true)
assert.deepEqual([String(stagePin.dev), String(stagePin.ino), String(stagePin.uid), String(stagePin.mode)],
  ['16777234', '577809794', '501', '16832'])

const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const four = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
const hashFile = bytes => hash('sha256', bytes)
const pin = (path, max = 64 * 1024 ** 2) => ({ path, ...checkedFile(path, max, false) })
function read(row, max = 64 * 1024 ** 2) {
  assert.ok(row.bytes <= max)
  assert.equal(fs.realpathSync(row.path), row.path)
  const fd = fs.openSync(row.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    assert.deepEqual(identity(fs.fstatSync(fd, { bigint: true })), row.identity)
    const bytes = fs.readFileSync(fd)
    assert.deepEqual([bytes.length, hashFile(bytes)], [row.bytes, row.sha256])
    assert.deepEqual(identity(fs.fstatSync(fd, { bigint: true })), row.identity)
    assert.deepEqual(identity(fs.lstatSync(row.path, { bigint: true })), row.identity)
    return bytes
  } finally { fs.closeSync(fd) }
}
const json = row => JSON.parse(read(row))
const encode = value => Buffer.from(JSON.stringify(value, null, 2) + '\n')
function write(path, bytes) {
  const fd = fs.openSync(path, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, 0o600)
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  const result = pin(path, Math.max(bytes.length, 65536))
  assert.deepEqual([result.bytes, result.sha256], [bytes.length, hashFile(bytes)])
  return result
}

const verification = pin(join(stage, 'verification-owned-hud-installed.json'), 256 * 1024)
assert.equal(verification.sha256, proofSha)
const proof = json(verification)
assert.ok(proof.checksPassed && proof.appAndSupervisorStopped && !proof.wholeGoalComplete)
assert.deepEqual([proof.head, proof.product], ['8365dbf209e59a6b9f2fbe1aef86ed56ecbfd188', 'f25c66a94cc73bd803dc31f2edf862e6cdeb0241'])
const scopePin = proof.scope, closurePin = proof.closure, terminal = proof.terminal
const scope = json(scopePin), closure = json(closurePin), sup = json(terminal), appPin = proof.consumer, app = json(appPin)
assert.deepEqual(sup.scope, scopePin)
assert.deepEqual(sup.closeResult, { code: 0, signal: null })
assert.ok(sup.verificationProcessComplete && sup.stopped && !sup.failure)
assert.deepEqual([scope.sourceRevision, scope.signedProduct, closure.head], [proof.head, 'f25c66a9', proof.head])
assert.equal(scope.role, 'installed-owned-hud')
assert.equal(scope.authority.exactOwnedHudFixtureOnly, true)
assert.deepEqual([scope.authority.privateSingleInstallation, scope.authority.allowedChildren], [true, 1])
assert.equal(scope.packageProof.path, join(repo, '.cache/raycast-private-mac-package.noindex-dDaNco/result.json'))
assert.equal(scope.packageProof.sha256, '37ff9a66ec63d480b80ece366e9292498a5d0c19cf7ff1d1d964396310856535')
assert.ok(app.cleanupPassed && app.checksPassed && !app.securityAgentAppeared)
assert.deepEqual([app.remainingOwned, app.unownedMarkerMatches, app.unownedGroupMatches, app.changedProtectedFiles], [[], [], [], []])
assert.deepEqual([app.sourceAsarUnchanged, app.sourceNativeUnchanged, app.sourceBundleMatches], [true, true, true])
assert.deepEqual([app.privateInstallation.systemInstallation, app.privateInstallation.singleInstall], [false, true])
const consumerRoot = proof.consumerRootPin.path
const consumerOuter = dirname(consumerRoot)
const supervisorRoot = proof.supervisorRoot.path
const profileRoot = app.isolatedProfileRoot
assert.match(consumerOuter, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
assert.equal(dirname(consumerOuter), join(repo, '.cache'))
assert.equal(consumerRoot, join(consumerOuter, 'transition.noindex'))
assert.match(supervisorRoot, /^\/Users\/taowang\/projects\/tockteam\/\.cache\/raycast-current-owned-hud-installed-supervision\.noindex-[A-Za-z0-9]+$/u)
assert.match(profileRoot, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
assert.deepEqual([sup.consumerRoot, app.root, sup.lastPhase.result], [consumerRoot, consumerRoot, join(consumerRoot, 'result.json')])
assert.equal(terminal.path, join(supervisorRoot, 'supervisor-result.json'))
assert.equal(app.privateInstallation.destination, join(consumerRoot, 'Applications/TockTeam Desktop.app'))
assert.deepEqual(app.privateInstallation.transactions, [{ phase: 'initial', destination: app.privateInstallation.destination,
  asarSha256: app.packageProof.asarSha256 }])
assert.deepEqual([app.privateInstallation.removal.temporaryInstallRemoved, app.privateInstallation.removal.backupsRemoved,
  app.privateInstallation.removal.sourcePreserved], [true, true, true])
assert.ok(app.privateInstallation.removal.profilePreserved.entries > 0)
assert.equal(fs.existsSync(app.privateInstallation.destination), false)
assert.equal(app.sessions.length, 1)
const session = app.sessions[0]
assert.ok(session.cleanQuit)
assert.deepEqual(session.normalExit, { code: 0, signal: null })
assert.equal(session.args[0], '--use-mock-keychain')
assert.ok(session.args.includes('--no-proxy-server'))
assert.ok(session.args.includes('--user-data-dir=' + join(profileRoot, 'user-data')))
assert.ok(session.args.includes('--tockteam-launcher-owned-hud-proof'))

const flow = app.ownedHud?.flow
assert.ok(flow)
assert.deepEqual([flow.naturalRetirement, flow.request], [true, {
  title: 'Owned HUD Fixture', options: { clearRootSearch: false, popToRootType: 'default' },
}])
assert.deepEqual([flow.observation.shown, flow.observation.closed, flow.observation.launcherHidden,
  flow.observation.outcome.succeeded, flow.observation.outcome.eventId], [true, true, true, true, 'run'])
assert.ok(flow.observation.readingMs >= 1950 && flow.observation.readingMs < 10000)
assert.equal(flow.observation.showCalls, 1)
assert.equal(flow.observation.showEvents, 0)
assert.deepEqual(flow.children, [flow.child])
assert.deepEqual([app.ownedHud.fixtures.installationId, app.ownedHud.fixtures.extensionId,
  app.ownedHud.fixtures.command, app.ownedHud.fixtures.digest],
  ['legacy', 'owned-hud-proof', 'show', '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b'])
assert.deepEqual([scope.fixtures.installationId, scope.fixtures.extensionId, scope.fixtures.command,
  scope.fixtures.digest, scope.fixtures.title],
  ['legacy', 'owned-hud-proof', 'show', '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b', 'Owned HUD Fixture'])
assert.deepEqual(proof.fixtures, scope.fixtures)
assert.deepEqual([app.ownedHud.fixtures.sourceSeal.schemaVersion, app.ownedHud.fixtures.sourceSeal.files,
  app.ownedHud.fixtures.sourceSeal.directories, app.ownedHud.fixtures.sourceSeal.symlinks,
  app.ownedHud.fixtures.sourceSeal.bytes, app.ownedHud.fixtures.sourceSeal.sha256],
  [1, 2, 1, 0, 285, '7975446bd8ef52eb93b9ed8dc3f5422cf0798fcfb58bf3cf1e3f128f0bb7d9ce'])
assert.equal(app.ownedHud.childWitnesses.length, 1)
assert.equal(proof.commandChildren, 1)
const witness = proof.childWitness
assert.ok(witness)
assert.deepEqual(app.ownedHud.childWitnesses, [witness])
assert.deepEqual(flow.children, [`${witness.pid}:${witness.birth}`])
const sameIdentity = row => row.pid === witness.pid && row.birth === witness.birth
  && row.parent === witness.parent && row.group === witness.group
assert.deepEqual([witness.parent, witness.group], [app.sessions[0].rootPid, witness.pid])
const commandNode = join(app.privateInstallation.destination, 'Contents/Resources/node-runtime/bin/node')
const childPrefix = commandNode + ' ' + join(profileRoot, 'user-data/tmp') + '/tockteam-user-raycast-'
assert.ok(witness.command.startsWith(childPrefix) && witness.command.endsWith('/child.mjs'))
assert.match(witness.command.slice(childPrefix.length), /^[A-Za-z0-9]+\/child\.mjs$/u)
for (const [label, rows] of [['app census', app.processTree], ['supervisor census', sup.observedProcesses]]) {
  const matches = rows.filter(sameIdentity)
  assert.ok(matches.length > 0, `${label} misses exact HUD child witness`)
  assert.ok(matches.every(row => row.command === witness.command || row.command === '(node)'))
}
assert.equal(app.processTree.filter(sameIdentity).length, 1)
assert.deepEqual(app.captures.map(row => row.file), ['packaged-owned-hud-complete.png'])
assert.deepEqual([proof.capture.name, proof.nativeCapture.file], ['packaged-owned-hud-complete.png', 'packaged-owned-hud-native.png'])
const captureRows = [
  [proof.capture.name, proof.capture, app.captures[0], [3024, 1898]],
  [proof.nativeCapture.file, proof.nativeCapture, app.ownedHud.nativeCapture, proof.nativeCapture.pixels],
].map(([name, recorded, row, pixels]) => {
  assert.equal(row.file, name)
  assert.deepEqual([recorded.bytes, recorded.sha256], [row.bytes, row.sha256])
  const capture = pin(recorded.path, 32 * 1024 ** 2)
  assert.deepEqual([capture.bytes, capture.sha256], [recorded.bytes, recorded.sha256])
  const bytes = read(capture, 32 * 1024 ** 2)
  assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], pixels)
  return [name, capture]
})
const nativeCapture = proof.nativeCapture
assert.deepEqual([nativeCapture.mode, nativeCapture.geometryEmulated, nativeCapture.canonicalDark,
  nativeCapture.bounds.width, nativeCapture.bounds.height], ['composed-packaged-native-hud', false, true, 640, 160])
assert.deepEqual([app.captures[0].state.geometry, app.captures[0].state.colorScheme,
  app.captures[0].state.skin, app.captures[0].state.bodySkin, app.captures[0].state.node],
  [[1512, 949, 2], 'dark', null, null, 'undefined'])
assert.deepEqual([app.captures[0].geometryEmulated, app.captures[0].mode, app.captures[0].canonicalDark],
  [true, 'composed-packaged-launcher', true])
assert.match(app.captures[0].state.route, /\/dist\/launcher\.html$/u)
assert.deepEqual(app.ownedHud.flow, flow)

const consumerRootPin = proof.consumerRootPin
const transition = consumerRootPin
const consumerOuterPin = directoryPin(consumerOuter, true)
const supervisorRootPin = proof.supervisorRoot
const profileRootPin = directoryPin(profileRoot, true)
const rootPins = [consumerOuterPin, transition, supervisorRootPin, profileRootPin]
const rootsToRetire = [consumerOuter, supervisorRoot, profileRoot]
assert.equal(rootsToRetire.length, 3)
assert.equal(new Set(rootsToRetire).size, 3)
const phaseReceiptPin = pin(proof.phaseReceipt.path, 65536)
assert.deepEqual(phaseReceiptPin, proof.phaseReceipt)
assert.equal(dirname(phaseReceiptPin.path), consumerRoot)
assert.deepEqual(json(phaseReceiptPin), sup.consumerPhase.phaseReceipt)
const transitionPath = transition.path
function checkRoots() {
  for (const row of rootPins) assert.deepEqual(directoryPin(row.path, true), row)
  assert.deepEqual(fs.readdirSync(consumerOuter).sort(), ['transition.noindex'])
  for (const leaf of ['Applications', 'Backups']) assert.deepEqual(fs.readdirSync(join(transitionPath, leaf)), [])
  assert.deepEqual(fs.readdirSync(profileRoot).sort(), ['user-data'])
}
const actors = new Set([...sup.observedProcesses, ...app.processTree].map(row => row.pid + ':' + row.birth))
assert.equal(actors.size, proof.actors)
assert.ok([...actors].includes(`${witness.pid}:${witness.birth}`))
function stopped() {
  const live = execFileSync('/bin/ps', ['-axo', 'pid=,lstart=,command='], { encoding: 'utf8', timeout: 5000, maxBuffer: 4 * 1024 ** 2 })
    .split('\n').flatMap(line => {
      const row = line.match(/^\s*(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
      return row ? [{ id: row[1] + ':' + row[2], command: row[3] }] : []
    })
  assert.ok(live.every(row => !actors.has(row.id) && !rootsToRetire.some(root => row.command.includes(root))
    && !row.command.includes(transitionPath) && !/\/SecurityAgent(?:\s|$)/u.test(row.command)))
}
const pkgPin = scope.packageProof
const pkg = json(pkgPin)
assert.deepEqual([pkg.sourceRevision, pkg.signatureVerified, pkg.installed, pkg.launched, pkg.homePreserved],
  ['f25c66a94cc73bd803dc31f2edf862e6cdeb0241', true, false, false, true])
const packageAssets = proof.packageAssets
function checkPackage() {
  assert.deepEqual(pin(pkgPin.path, 1024 * 1024), pkgPin)
  for (const row of [packageAssets.archive, packageAssets.native, packageAssets.fileDialogNative]) {
    assert.deepEqual(pin(row.path, Math.max(row.bytes, 16 * 1024 ** 2)), row)
  }
}
function checkOriginalInputs() {
  for (const row of [...scope.codePins, ...closure.paths]) {
    assert.deepEqual(pin(row.path, Math.max(row.bytes, 65536)), row)
  }
}
const protectedPin = proof.protectedPin
const protectedItems = json(protectedPin)
assert.ok(protectedItems.length > 0)
function checkProtected() {
  for (const row of protectedItems) {
    assert.ok(row.path.startsWith(repo + '/'))
    assert.equal(checkedFile(row.path, 256 * 1024 ** 2, false).sha256, row.sha256, row.path)
  }
}
const productPaths = [pkgPin.path, pkg.privateApp, pkg.executable, app.packageProof.sourceAsar, app.packageProof.sourceNative]
assert.ok(productPaths.every(path => rootsToRetire.every(root => path !== root && !path.startsWith(root + '/'))))

const archive = join(stage, 'accepted-owned-hud-installed')
const pending = join(stage, 'accepted-owned-hud-installed.pending')
const manifestPath = join(archive, 'archive-manifest.json')
const logRows = sup.logs.map(row => {
  const item = pin(row.path, 8 * 1024 ** 2)
  assert.deepEqual([item.bytes, item.sha256], [row.bytes, row.sha256])
  return [basename(row.path), item]
})
const entries = [
  ['verification.json', verification], ['scope.json', scopePin], ['closure.json', closurePin],
  ['app.json', appPin], ['supervisor.json', terminal], ['protected-files.json', protectedPin],
  ['phase-receipt.json', phaseReceiptPin], ['terminal-pin.json', pin(join(stage, 'terminal-owned-hud-installed-pin.json'))],
  ...captureRows, ...logRows,
  ['run-owned-hud-installed.mjs', pin(join(stage, 'run-owned-hud-installed.mjs'))],
  ['worker.mjs', pin(join(stage, 'worker.mjs'))], ['archive-owned-hud-installed.mjs', pin(import.meta.filename)],
  ['custody-helper.mjs', pin(new URL('../saved-menu-snapshot-custody-prepare.mjs', import.meta.url).pathname)],
  ['retirement-seal-helper.mjs', pin('/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-finder-artwork-installed.noindex-BzACMK/accepted-finder-artwork-installed/retirement-seal-helper.mjs')],
  ['proof-runner.mjs', scope.proofModule], ['proof-scene.mjs', scope.scene], ['supervisor.mjs', scope.controller],
  ['observation.mjs', scope.observationModule], ['worker-pin.mjs', scope.worker], ['package-result.json', pkgPin],
]
assert.equal(new Set(entries.map(([leaf]) => leaf)).size, entries.length)
for (const [leaf] of entries) assert.match(leaf, /^[a-z\d.-]+$/u)
const rootSeals = () => rootsToRetire.map(path => ({ path, seal: sealRetiredProfile(path) }))
function checkArchive(manifest) {
  assert.equal(manifest.schema, 'launcher-owned-hud-installed-archive/v1')
  assert.deepEqual([manifest.verification, manifest.rootPins, manifest.actors], [verification, rootPins, actors.size])
  assert.equal(manifest.wholeGoalComplete, false)
  assert.deepEqual(manifest.transition, transition)
  assert.deepEqual([manifest.captureCount, manifest.files.length], [2, entries.length])
  assert.deepEqual(fs.readdirSync(archive).sort(), [...entries.map(([name]) => name), 'archive-manifest.json'].sort())
  for (const [index, [name, source]] of entries.entries()) {
    const row = manifest.files[index]
    assert.deepEqual([row.file, row.path, row.bytes, row.sha256], [name, join(archive, name), source.bytes, source.sha256])
    const current = pin(row.path, Math.max(row.bytes, 65536))
    assert.deepEqual([current.bytes, current.sha256], [source.bytes, source.sha256])
  }
  assert.deepEqual(four(directoryPin(archive, true)), manifest.archiveIdentity)
}

if (mode === 'archive') {
  assert.throws(() => fs.lstatSync(archive), { code: 'ENOENT' })
  assert.throws(() => fs.lstatSync(pending), { code: 'ENOENT' })
  checkRoots(); stopped(); checkPackage(); checkProtected(); checkOriginalInputs()
  const seals = rootSeals()
  fs.mkdirSync(pending, { mode: 0o700 })
  const files = entries.map(([name, source]) => ({
    ...write(join(pending, name), read(source, Math.max(source.bytes, 65536))), file: name, path: join(archive, name),
  }))
  write(join(pending, 'archive-manifest.json'), encode({ schema: 'launcher-owned-hud-installed-archive/v1',
    verification, rootPins, transition, rootSeals: seals, actors: actors.size, captureCount: captureRows.length,
    packagePath: pkg.privateApp, archiveIdentity: four(directoryPin(pending, true)), files, wholeGoalComplete: false }))
  assert.deepEqual(fs.readdirSync(pending).sort(), [...entries.map(([name]) => name), 'archive-manifest.json'].sort())
  checkRoots(); stopped(); checkPackage(); checkProtected(); checkOriginalInputs()
  assert.deepEqual(rootSeals(), seals)
  fs.renameSync(pending, archive)
  checkArchive(json(pin(manifestPath, 256 * 1024)))
  console.log(JSON.stringify({ mode, archive, manifest: pin(manifestPath, 256 * 1024), actors: actors.size,
    captures: captureRows.length, rootsRetained: true, wholeGoalComplete: false }))
} else {
  const manifest = json(pin(manifestPath, 256 * 1024))
  checkArchive(manifest); checkRoots(); stopped(); checkPackage(); checkProtected(); checkOriginalInputs()
  assert.deepEqual(rootSeals(), manifest.rootSeals)
  checkRoots(); stopped()
  for (const path of rootsToRetire) {
    const row = rootPins.find(candidate => candidate.path === path)
    assert.ok(row)
    assert.deepEqual(directoryPin(path, true), row)
    fs.rmSync(path, { recursive: true, force: false })
    assert.throws(() => fs.lstatSync(path), { code: 'ENOENT' })
  }
  stopped(); checkPackage(); checkProtected(); checkOriginalInputs()
  const result = { verificationSha: proofSha, archive, manifest: pin(manifestPath, 256 * 1024), actors: actors.size,
    protectedFiles: protectedItems.length, captures: captureRows.length, rootsRemoved: rootsToRetire,
    profileEntriesPreserved: app.privateInstallation.removal.profilePreserved.entries, packagePreserved: pkg.privateApp,
    retired: true, wholeGoalComplete: false }
  const receipt = write(join(archive, 'retirement.json'), encode(result))
  console.log(JSON.stringify({ ...result, receipt }))
}
