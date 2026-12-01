#!/usr/bin/env node
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  chmodSync, closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync,
  mkdtempSync, openSync, readFileSync, readSync, readdirSync, realpathSync,
  rmdirSync, unlinkSync, writeFileSync,
} from 'node:fs'
import { rm } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'

import {
  CdpPage, freePort, prepareSmokeEnvironmentRoots, selectCdpDescriptor, smokeEnvironment,
} from '/Users/taowang/projects/tockteam/scripts/launcher-packaged-smoke.mjs'
import {
  createPackagedProofProgress, observePackagedExtensionChildren,
  parseOwnedApplicationOpenInstallationReference,
} from '/Users/taowang/projects/tockteam/scripts/raycast-packaged-desktop-proof.mjs'
import { adoptPrivateMacInstallation, createPrivateMacInstallation } from '/Users/taowang/projects/tockteam/scripts/raycast-private-installation.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from '/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs'
import { spawnOwnedChild, stopTrackedChild, hasOwnedChildRetired, watchTrackedChild } from '/private/var/tmp/tockteam-action-icon-package.noindex-OvepUN/source/scripts/trusted-raycast-process.mjs'
import { superviseMainDisplayCapture } from '/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs'
import { resolvePlaywrightBinding } from '/Users/taowang/projects/tockteam/scripts/capture-tocktutor.mjs'
import { UserRaycastInstallCatalog } from '/Users/taowang/projects/tockteam/src/user-raycast-catalog.ts'
const signedPackageReader = "/private/var/tmp/tockteam-ipad-candidate-29422.noindex-LGGX7uMz/read-current-ipad-package.mjs"
assert.equal(createHash("sha256").update(readFileSync(signedPackageReader)).digest("hex"), "c136908569bf203da0561e2623cfd4dcd83c52a6b3ba4cdc1dd9f9973e0d92c7")
const { readIsolatedOperatorPackage } = await import(signedPackageReader)
import { runSearchFallbacksProof } from './run-operator-search-fallback.mjs'

const PINNED_FALLBACK_SCENE = fileURLToPath(new URL('./run-operator-search-fallback.mjs', import.meta.url))
const PINNED_FALLBACK_SCENE_SHA256 = '4234e4e9ae69f29287d97cc1fc2230223247cbd578b215db2fc3df7df70f4541'
const REPO = '/Users/taowang/projects/tockteam'
const WORK = dirname(fileURLToPath(import.meta.url))
const FORMS_WORKSPACE = '/Users/taowang/Documents/Codex/2026-10-31/read/work/native-file-lifecycle.noindex-YLQ8m8/preference-picker-capability.noindex-EighV0/remaining-compatibility.noindex-MOmGTR/forms-compatibility.noindex-Xno1L6'
const EXPECTED_SOURCE_HEAD = '29422c838435575bbc2dabfad1957a5f5e38bcc4'
const PREPARED_PROFILE_SOURCE_HEAD = '0a3fbf121eb3af7aad7cc82e6cde9d4a11dd7815'
const PROFILE_PREPARED = "/private/tmp/raycast-packaged-desktop.noindex-mRgFDe/operator-profile-prepared.json"
const PROFILE_PREPARED_SHA256 = "4b81059894025cb7cd414b9524e056bf79607b5d9fabac88ba0962c74d8e0919"
const PROFILE_CAPTURE = "/Users/taowang/Documents/Codex/2026-10-31/read/work/preferences-fallback-fixture-refresh.noindex-MnPRTxln/operator-root-capture.json"
const PROFILE_CAPTURE_SHA256 = "432ca04bf7af830831871ac39617312653efd217ae42413ea4a6bb7ba5f1a052"
const PROFILE_INSPECTION = "/Users/taowang/Documents/Codex/2026-10-31/read/work/preferences-fallback-fixture-refresh.noindex-MnPRTxln/operator-profile-inspection.json"
const PROFILE_INSPECTION_SHA256 = "970f14d3a74102b6241750245f55938f2f0b2ce9b1096102a1430557c0596336"
const STAGED_NODE = join(REPO, '.stage/node-runtime/bin/node')
const STAGED_NODE_SHA256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const SMOKE_FLAG = '--tockteam-launcher-packaged-smoke'
const RESULT_SCHEMA = 'tockteam-combined-preferences-search-fallback-session/v1'
const MAX_JSON_BYTES = 2 * 1024 * 1024
const MAX_CAPTURED_BYTES = 1024 * 1024
const MAX_PROFILE_ENTRIES = 12_000
const MAX_PROFILE_FILE_BYTES = 128 * 1024 * 1024
const MAX_PROFILE_TOTAL_BYTES = 512 * 1024 * 1024
const APP_READY_MS = 45_000
const NORMAL_QUIT_MS = 120_000
const OPERATOR_MS = 5 * 60_000
const SECURITY_AGENT_PATTERN = /\/SecurityAgent(?:\s|$)/u

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const wait = ms => new Promise(resolvePromise => setTimeout(resolvePromise, ms))
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value)
  && Object.getPrototypeOf(value) === Object.prototype
const isSha = value => typeof value === 'string' && /^[a-f0-9]{64}$/u.test(value)
const isGitRevision = value => typeof value === 'string' && /^[a-f0-9]{40}$/u.test(value)
const fileId = stat => Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs']
  .map(key => [key, key.endsWith('Ns') ? String(stat[key]) : Number(stat[key])]))
const dirId = stat => Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode']
  .map(key => [key, Number(stat[key])]))

function readPinnedFile(path, expectedSha256, maximumBytes = MAX_JSON_BYTES, { mode = undefined } = {}) {
  assert.ok(isAbsolute(path) && resolve(path) === path, 'Pinned path must be canonical and absolute')
  assert.equal(realpathSync(path), path, 'Pinned path must not traverse a link')
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1n, 'Pinned input must be a single-link regular file')
  assert.equal(before.uid, BigInt(process.getuid()), 'Pinned input has the wrong owner')
  assert.equal(before.mode & 0o0022n, 0n, 'Pinned input must not be writable by group or other users')
  if (mode !== undefined) assert.equal(before.mode & 0o7777n, BigInt(mode), 'Pinned file mode changed')
  assert.ok(before.size > 0n && before.size <= BigInt(maximumBytes), 'Pinned input exceeds its read bound')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let bytes
  try {
    assert.deepEqual(fileId(fstatSync(fd, { bigint: true })), fileId(before), 'Pinned input changed before reading')
    bytes = Buffer.alloc(Number(before.size))
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0, 'Pinned input shortened while reading')
      offset += count
    }
    assert.equal(readSync(fd, Buffer.alloc(1), 0, 1, offset), 0, 'Pinned input grew while reading')
    assert.deepEqual(fileId(fstatSync(fd, { bigint: true })), fileId(before), 'Pinned input changed while reading')
    assert.deepEqual(fileId(lstatSync(path, { bigint: true })), fileId(before), 'Pinned path changed while reading')
    assert.equal(realpathSync(path), path, 'Pinned path changed while reading')
  } finally { closeSync(fd) }
  const actualSha256 = sha256(bytes)
  if (expectedSha256 !== undefined) assert.equal(actualSha256, expectedSha256, 'Pinned input digest changed')
  return { bytes, sha256: actualSha256, identity: fileId(before) }
}

function readPinnedJson(path, expectedSha256, options = {}) {
  const pinned = readPinnedFile(path, expectedSha256, options.maximumBytes ?? MAX_JSON_BYTES, { mode: options.mode ?? 0o600 })
  const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(pinned.bytes))
  assert.ok(plain(value), 'Pinned JSON must be a plain object')
  return { value, ...pinned }
}

function privateDir(path) {
  assert.ok(isAbsolute(path) && resolve(path) === path)
  assert.equal(realpathSync(path), path)
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, BigInt(process.getuid()))
  assert.equal(stat.mode & 0o077n, 0n, 'Private directory must be owner-only')
  return dirId(stat)
}

function gitRead(args) {
  return execFileSync('/usr/bin/git', ['-c', 'core.fsmonitor=false', '-C', REPO, ...args], {
    encoding: 'utf8', timeout: 15_000, maxBuffer: 128 * 1024,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
  }).trim()
}

function assertCurrentSource(expectedHead) {
  assert.equal(expectedHead,EXPECTED_SOURCE_HEAD)
  assert.equal(gitRead(['rev-parse','HEAD']),'e1d769e2272787424498f895c0530846eecdad81')
  assert.equal(gitRead(['status','--porcelain=v1','--untracked-files=all']),'')
  const fixtureDependencies=['src/main.ts','src/user-raycast-catalog.ts','src/user-raycast-install.ts','src/launcher-persistence.ts',
    'src/launcher-command-fallbacks.ts','src/launcher-proof-mode.ts','scripts/raycast-command-preferences-proof-scene.mjs',
    'scripts/raycast-preference-picker-fixture.mjs','scripts/raycast-search-fallbacks-proof-scene.mjs']
  assert.equal(gitRead(['diff','--name-only',expectedHead,'HEAD','--',...fixtureDependencies]),'')
}

const COORDINATED_EVIDENCE_COMMIT = "231b3bb6d2b629e1128c509c82aa99e86df47195"
const COORDINATED_SOURCE = {"path":".beads/reports/2026-12-02-raycast-current-source-release/proof.json","bytes":5818,"sha256":"f7c701ab517af17e5d39ffab56a2b4bd678d3a9c452752a938e0ce5f8e3ca228"}
const ACCEPTED_PACKAGE = {"path":"/private/var/tmp/tockteam-ipad-candidate-29422.noindex-LGGX7uMz/detached/package-result.json","sha256":"91be4d596dad7d159b523a720cca635546b46d19f1c4756972b30da3dae0dcda","bytes":3011}

function readCoordinatedEvidence(ref, revision = COORDINATED_EVIDENCE_COMMIT) {
  assert.ok(isGitRevision(revision))
  const bytes = execFileSync('/usr/bin/git', ['-C', REPO, 'show', revision + ':' + ref.path],
    { timeout: 15_000, maxBuffer: MAX_JSON_BYTES, env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' } })
  assert.equal(bytes.length, ref.bytes, ref.path)
  assert.equal(sha256(bytes), ref.sha256, ref.path)
  const value = JSON.parse(bytes)
  assert.ok(plain(value), ref.path)
  return value
}

function validatePackageAcceptance(path, digest, expectedHead) {
  assert.deepEqual([path, digest], [ACCEPTED_PACKAGE.path, ACCEPTED_PACKAGE.sha256])
  const { record: acceptance, pkg: proof } = readIsolatedOperatorPackage(path, digest)
  assert.equal(acceptance.target, expectedHead)
  const release = readPinnedJson(acceptance.release.path, acceptance.release.sha256).value
  assert.equal(release.product, expectedHead)
  assert.equal(release.archive.sha256, proof.asarSha256)
  assert.equal(release.adHoc && release.signatureVerified, true)
  assert.ok(proof.inspection.appPathUsesAsar)

  const releaseIndex = readCoordinatedEvidence(COORDINATED_SOURCE)
  assert.equal(releaseIndex.schema, 'tockteam-current-source-release-verification/v1')
  assert.equal(releaseIndex.product, expectedHead)
  const { tally, releaseTests, artifacts } = releaseIndex.source
  assert.deepEqual(tally, { total: 7698, pass: 7687, skip: 11, fail: 0,
    held: ['tests/tocktutor-graph-validation-contrast.test.ts', 'tests/trusted-raycast-native-effects.test.ts', 'tests/user-raycast-menu-build.test.ts'] })
  const defaultRun = readCoordinatedEvidence(artifacts.reconciled)
  const optIns = readCoordinatedEvidence(artifacts.optIn)
  assert.deepEqual([defaultRun.product, optIns.product], [expectedHead, expectedHead])
  assert.equal(defaultRun.sourceTests.remainingAdmittedDefaultFailures, 0)
  assert.deepEqual(defaultRun.sourceTests.held, tally.held)
  assert.deepEqual(optIns.tally, tally)
  assert.equal(optIns.optedInPasses, releaseTests)
  assert.equal(releaseTests, 38)
  assert.equal(defaultRun.sourceTests.passed + optIns.optedInPasses, tally.pass)
  assert.equal(defaultRun.sourceTests.skipped - optIns.optedInPasses, tally.skip)

  const installedRef = releaseIndex.installed.proof
  const installed = readCoordinatedEvidence(installedRef, installedRef.revision)
  assert.equal(installed.schema, 'tockteam-submenu-focus-inactive-mac/v1')
  assert.deepEqual([installed.product, installed.exactArchive, installed.results.scenarios, installed.results.normalQuits],
    [expectedHead, release.archive.sha256, 15, 5])
  const detached = readCoordinatedEvidence(installed.evidence.detached, installedRef.revision)
  assert.deepEqual(detached.release, acceptance.release)
  assert.equal(detached.package.asarSha256, proof.asarSha256)

  const signedBuild = readCoordinatedEvidence({"path":".beads/reports/2026-12-02-raycast-action-submenu-focus/signed-build-proof.json","bytes":2137,"sha256":"c79785c77db07d55584cde6a1a6ab8947ede726fa25d6bc792dd547502799fb4"})
  assert.deepEqual([signedBuild.product, signedBuild.sourceBuildsMatched, signedBuild.archiveMembersVerified],
    [expectedHead, 208, release.archiveMembersChecked])
  assert.deepEqual(readCoordinatedEvidence(signedBuild.package), release)
  assert.deepEqual([signedBuild.package.sha256, signedBuild.package.bytes], [acceptance.release.sha256, acceptance.release.bytes])
  const buildRef = signedBuild.productBuilds
  assert.equal(buildRef.sha256, release.build.sha256)
  const build = readCoordinatedEvidence(buildRef)
  assert.deepEqual([build.candidate, build.output.length, build.identicalOutputs, build.noticeInventoryEquivalentAfterSourcePathRebase],
    [expectedHead, 208, true, true])
  const types = readCoordinatedEvidence(signedBuild.types)
  assert.deepEqual([types.product, types.passed], [expectedHead, true])
  const notices = readCoordinatedEvidence(releaseIndex.notices.audit)
  assert.deepEqual([notices.product, notices.package, notices.archive, notices.strictSignatureReadbackPassed, notices.notices.length],
    [expectedHead, acceptance.release, release.archive, true, 51])
  assert.deepEqual(release.members.map(({ name }) => name), ['dist/launcher.js', 'dist/launcher.js.map'])
  for (const { name, to } of release.members) {
    const compiled = build.output.find(output => 'dist/' + output.path === name)
    assert.equal(compiled?.sha256, to.sha256, name)
  }
  assert.equal(release.archiveMembersChecked, 3896)
  assert.equal(release.byteIdenticalNoticeAndStagePayloads, true)
  assert.equal(sha256(readFileSync(PINNED_FALLBACK_SCENE)), PINNED_FALLBACK_SCENE_SHA256, 'Reviewed Search Fallback scene changed')
  assert.ok(proof.signatureVerified && proof.adHoc && proof.inspection.assetsVerified && proof.inspection.noticesVerified)
  return { acceptance, sourceRef: { ...COORDINATED_SOURCE, commit: COORDINATED_EVIDENCE_COMMIT },
    buildRef: { ...buildRef, commit: COORDINATED_EVIDENCE_COMMIT }, packageRef: { path, sha256: digest }, proof }
}

function verifyPreparedProfile(preparedPath, preparedSha, capturePath, captureSha, inspectionPath, inspectionSha, expectedHead) {
  const { value: prepared } = readPinnedJson(preparedPath, preparedSha)
  const { value: capture } = readPinnedJson(capturePath, captureSha)
  const { value: inspection } = readPinnedJson(inspectionPath, inspectionSha)
  assert.equal(prepared.schema, 'tockteam-composed-operator-profile-preparation/v2')
  assert.equal(expectedHead, EXPECTED_SOURCE_HEAD)
  assert.equal(prepared.sourceHead, PREPARED_PROFILE_SOURCE_HEAD)
  assert.equal(gitRead(["diff","--name-only",PREPARED_PROFILE_SOURCE_HEAD,expectedHead,"--",...["src/main.ts","src/user-raycast-catalog.ts","src/user-raycast-install.ts","src/launcher-persistence.ts","src/launcher-command-fallbacks.ts","src/launcher-proof-mode.ts","scripts/raycast-command-preferences-proof-scene.mjs","scripts/raycast-preference-picker-fixture.mjs","scripts/raycast-search-fallbacks-proof-scene.mjs"]] ),"")
  assert.equal(prepared.preparationOnly, true)
  assert.equal(prepared.appLaunched, false)
  assert.equal(prepared.nativePickerOpened, false)
  assert.equal(prepared.clipboardReadOrWritten, false)
  assert.equal(prepared.intendedRuntime.mode, 'ordinary packaged smoke')
  assert.deepEqual(prepared.intendedRuntime.proofModeFlags, [])
  assert.equal(prepared.intendedRuntime.ownedPreferencesProofFlagUsed, false)
  assert.equal(prepared.intendedRuntime.nativeChooserInteractionsInThisSession, true)
  assert.equal(prepared.intendedRuntime.nativeChooserAction, 'cancel')
  assert.equal(prepared.intendedRuntime.nativeChooserSelectionExpected, undefined)
  assert.equal(prepared.preferences.savedValues.retainedDraft, 'Retained Draft Before Edit 李')
  assert.equal(prepared.preferences.intendedEditedDraft, 'Retained Draft Edited')
  assert.notEqual(prepared.preferences.savedValues.retainedDraft, prepared.preferences.intendedEditedDraft)
  assert.equal(prepared.selectedInstallation.id, 'legacy')
  assert.equal(prepared.catalog.selectedId, 'legacy')
  assert.equal(prepared.fallbacks.fallbackListInitiallyEmpty, true)
  assert.equal(prepared.fallbacks.operatorMustAddBothThroughActionsMenu, true)
  assert.ok(Array.isArray(prepared.catalog.entries) && prepared.catalog.entries.length === 6)

  assert.equal(inspection.schema, 'tockteam-operator-profile-inspection/v1')
  assert.equal(inspection.preparedPath, preparedPath)
  assert.equal(inspection.preparedSha256, preparedSha)
  assert.equal(inspection.operatorRoot, prepared.operatorRoot)
  assert.deepEqual(inspection.operatorRootIdentity, prepared.operatorRootIdentity)
  assert.deepEqual(inspection.userDataIdentity, prepared.userDataIdentity)
  assert.equal(inspection.catalogEntryCount, 6)
  assert.equal(inspection.fallbackChoicesStillEmpty, true)
  assert.deepEqual(inspection.privateLaunchSettings, {
    'general.hotkey.enabled': false,
    'window.hideWindowOn': ['escapePressed'],
  })
  assert.deepEqual(capture.operatorRoot, prepared.operatorRoot)
  assert.deepEqual(capture.identity, prepared.operatorRootIdentity)
  assert.equal(preparedPath, join(prepared.operatorRoot, 'operator-profile-prepared.json'))
  assert.equal(realpathSync(prepared.operatorRoot), prepared.operatorRoot)
  const rootId = privateDir(prepared.operatorRoot)
  assert.deepEqual(rootId, prepared.operatorRootIdentity)
  assert.equal(prepared.userData, join(prepared.operatorRoot, 'user-data'))
  const dataId = privateDir(prepared.userData)
  assert.deepEqual(dataId, prepared.userDataIdentity)
  assert.deepEqual(realpathSync(inspectionPath), inspectionPath)
  assert.equal(inspection.treeEntryCount, inspection.treeEntries.length)
  assert.deepEqual(snapshotTree(prepared.operatorRoot), inspection.treeEntries,
    'The private profile changed after its preparation inspection')

  const userData = prepared.userData
  const catalog = new UserRaycastInstallCatalog({
    root: join(userData, 'launcher/user-raycast-catalog'),
    legacyRoot: join(userData, 'launcher/user-raycast-install'),
  })
  assert.equal(catalog.selected().id, 'legacy')
  assert.equal(catalog.selected().install.status().digest, prepared.commandPreferences.peer.digest)
  const picker = catalog.installation(prepared.preferences.installationId).preferences(
    prepared.preferences.command, prepared.preferences.digest)
  assert.deepEqual(picker.values, prepared.preferences.savedValues)
  assert.deepEqual(picker.missingRequired, [])
  assert.deepEqual(picker.invalidSaved, [])
  const extDefaults = catalog.installation(prepared.commandPreferences.extension.id).preferences(
    prepared.commandPreferences.extension.command, prepared.commandPreferences.extension.digest)
  assert.deepEqual(extDefaults.values, { display: 'Synthetic Preference Default' })
  const commandDefaults = catalog.installation(prepared.commandPreferences.command.id).preferences(
    prepared.commandPreferences.command.command, prepared.commandPreferences.command.digest)
  assert.deepEqual(commandDefaults.values, { note: 'Synthetic Command Default' })
  for (const row of [prepared.fallbacks.target, prepared.fallbacks.peer]) {
    const status = catalog.installation(row.id).status()
    assert.equal(status.enabled, true)
  }
  const settings = JSON.parse(readFileSync(join(userData, 'launcher/settings.json'), 'utf8'))
  assert.deepEqual(settings['searchEngine.commandFallbacks'] ?? [], [])
  assert.equal(settings['searchEngine.showInstalledCommands'] ?? false, false)
  assert.equal(settings['general.hotkey.enabled'], false)
  assert.deepEqual(settings['window.hideWindowOn'], ['escapePressed'])
  return { prepared, capture, inspection, catalog }
}

function snapshotTree(root) {
  const rows = []
  let totalBytes = 0
  const visit = path => {
    assert.ok(rows.length < MAX_PROFILE_ENTRIES, 'Private profile entry count exceeds its bound')
    const stat = lstatSync(path)
    assert.equal(stat.uid, process.getuid(), 'Prepared profile entry has the wrong owner')
    assert.ok(!stat.isSymbolicLink(), 'Prepared profile must not contain a symlink')
    const rel = relative(root, path).split(sep).join('/') || '.'
    if (stat.isDirectory()) {
      rows.push({ path: rel, kind: 'directory', identity: dirId(stat) })
      for (const name of readdirSync(path).sort()) visit(join(path, name))
      return
    }
    assert.ok(stat.isFile(), `Unexpected prepared profile object: ${rel}`)
    assert.equal(stat.nlink, 1, 'Prepared profile file must not be hard-linked')
    const bytes = readProfileFile(path)
    totalBytes += bytes.length
    assert.ok(totalBytes <= MAX_PROFILE_TOTAL_BYTES, 'Private profile byte total exceeds its bound')
    rows.push({ path: rel, kind: 'file', identity: dirId(stat), bytes: bytes.length, sha256: sha256(bytes) })
  }
  visit(root)
  return rows.sort((a, b) => a.path.localeCompare(b.path, 'en'))
}

function readProcessCensus() {
  const output = execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,lstart=,command='], {
    encoding: 'utf8', timeout: 5000, maxBuffer: 2 * 1024 * 1024,
    env: { PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' },
  })
  return output.split('\n').flatMap(line => {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    return match ? [{ pid: Number(match[1]), parent: Number(match[2]), group: Number(match[3]), birth: match[4], command: match[5] }] : []
  })
}

function readProfileFile(path) {
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1n,
    'Private profile file must be a single-link regular file')
  assert.equal(before.uid, BigInt(process.getuid()))
  assert.equal(before.mode & 0o0022n, 0n, 'Private profile file is writable by another user')
  assert.equal(before.size <= BigInt(MAX_PROFILE_FILE_BYTES), true, 'Private profile file exceeds its bound')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    assert.deepEqual(fileId(fstatSync(fd, { bigint: true })), fileId(before), 'Profile file changed before reading')
    const bytes = Buffer.alloc(Number(before.size))
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0, 'Profile file shortened during read')
      offset += count
    }
    assert.equal(readSync(fd, Buffer.alloc(1), 0, 1, offset), 0, 'Profile file grew during read')
    assert.deepEqual(fileId(fstatSync(fd, { bigint: true })), fileId(before), 'Profile file changed during read')
    assert.deepEqual(fileId(lstatSync(path, { bigint: true })), fileId(before), 'Profile file path changed during read')
    assert.equal(realpathSync(path), path, 'Profile file path is not canonical')
    return bytes
  } finally { closeSync(fd) }
}

function assertNoSecurityAgent(rows) {
  assert.equal(rows.filter(row => SECURITY_AGENT_PATTERN.test(row.command)).length, 0,
    'A system security dialog was already present before the owned session')
}

function outputCounter() {
  const digest = createHash('sha256')
  let bytes = 0, exceeded = false
  return {
    push(chunk) {
      if (bytes >= MAX_CAPTURED_BYTES) { exceeded = true; return }
      const selected = chunk.subarray(0, MAX_CAPTURED_BYTES - bytes)
      digest.update(selected); bytes += selected.length
      if (selected.length < chunk.length) exceeded = true
    },
    snapshot() { return { prefixBytes: bytes, prefixSha256: digest.copy().digest('hex'), exceeded } },
  }
}

function writePrivateJson(path, value) {
  const bytes = Buffer.from(`${JSON.stringify(value, null, 2)}\n`)
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
  assert.equal(lstatSync(path).mode & 0o777, 0o600)
  const directoryFd = openSync(dirname(path), constants.O_RDONLY)
  try { fsyncSync(directoryFd) } finally { closeSync(directoryFd) }
  return { path, sha256: sha256(bytes), bytes: bytes.length }
}

function childClosePromise(child) {
  return new Promise(resolvePromise => {
    if (child.exitCode !== null || child.signalCode !== null) {
      resolvePromise({ code: child.exitCode, signal: child.signalCode, at: new Date().toISOString() })
      return
    }
    child.once('close', (code, signal) => resolvePromise({ code, signal, at: new Date().toISOString() }))
  })
}

function parseOptions() {
  const { values } = parseArgs({ options: {
    'run-owned-combined-session': { type: 'boolean' },
    'inspect-profile-only': { type: 'boolean' },
    'validate-inputs-only': { type: 'boolean' },
    'expected-source-head': { type: 'string', default: EXPECTED_SOURCE_HEAD },
    'staged-node-sha256': { type: 'string', default: STAGED_NODE_SHA256 },
    'package-acceptance': { type: 'string' },
    'package-acceptance-sha256': { type: 'string' },
    'installation-reference-file': { type: 'string' },
    'installation-reference-file-sha256': { type: 'string' },
    'profile-prepared': { type: 'string', default: PROFILE_PREPARED },
    'profile-prepared-sha256': { type: 'string', default: PROFILE_PREPARED_SHA256 },
    'profile-capture': { type: 'string', default: PROFILE_CAPTURE },
    'profile-capture-sha256': { type: 'string', default: PROFILE_CAPTURE_SHA256 },
    'profile-inspection': { type: 'string', default: PROFILE_INSPECTION },
    'profile-inspection-sha256': { type: 'string', default: PROFILE_INSPECTION_SHA256 },
    'playwright-module': { type: 'string' },
  }, strict: true, allowPositionals: false })
  values['expected-source-head'] ??= EXPECTED_SOURCE_HEAD
  values['staged-node-sha256'] ??= STAGED_NODE_SHA256
  values['profile-prepared'] ??= PROFILE_PREPARED
  values['profile-prepared-sha256'] ??= PROFILE_PREPARED_SHA256
  values['profile-capture'] ??= PROFILE_CAPTURE
  values['profile-capture-sha256'] ??= PROFILE_CAPTURE_SHA256
  values['profile-inspection'] ??= PROFILE_INSPECTION
  values['profile-inspection-sha256'] ??= PROFILE_INSPECTION_SHA256
  const runMode = values['run-owned-combined-session'] === true
  const profileOnly = values['inspect-profile-only'] === true
  const inputsOnly = values['validate-inputs-only'] === true
  assert.equal(Number(runMode) + Number(profileOnly) + Number(inputsOnly), 1, 'Select exactly one mode')
  assert.ok(isGitRevision(values['expected-source-head']), 'expected-source-head must be a full Git revision')
  assert.ok(isSha(values['staged-node-sha256']), 'staged-node-sha256 must be a SHA-256')
  for (const name of ['profile-prepared', 'profile-capture', 'profile-inspection']) {
    assert.ok(isAbsolute(values[name]) && resolve(values[name]) === values[name], `${name} must be canonical and absolute`)
  }
  for (const name of ['profile-prepared-sha256', 'profile-capture-sha256', 'profile-inspection-sha256'])
    assert.ok(isSha(values[name]), `${name} must be a SHA-256`)
  if (runMode || inputsOnly) for (const name of ['package-acceptance', 'playwright-module']) {
    assert.ok(typeof values[name] === 'string' && isAbsolute(values[name]) && resolve(values[name]) === values[name], `${name} must be canonical and absolute`)
  }
  if (runMode || inputsOnly) {
    assert.ok(isSha(values['package-acceptance-sha256']), 'package-acceptance-sha256 must be a SHA-256')
  }
  if (runMode) {
    if (values['installation-reference-file'] !== undefined) {
      assert.ok(isAbsolute(values['installation-reference-file'])
        && resolve(values['installation-reference-file']) === values['installation-reference-file'],
      'installation-reference-file must be canonical and absolute')
      assert.ok(isSha(values['installation-reference-file-sha256']), 'installation-reference-file-sha256 must be a SHA-256')
    } else {
      assert.equal(values['installation-reference-file-sha256'], undefined,
        'An installation-reference digest requires its path')
    }
  }
  return values
}

function checkRuntime(values) {
  assert.equal(process.platform, 'darwin', 'This installed workflow is macOS-only')
  assert.equal(process.versions.node, '24.20.0', 'Use staged Node 24.20.0')
  assert.equal(resolve(process.execPath), realpathSync(STAGED_NODE), 'Use the staged Node binary')
  const node = lstatSync(STAGED_NODE)
  assert.ok(node.isFile() && !node.isSymbolicLink() && realpathSync(STAGED_NODE) === STAGED_NODE)
  assert.equal(sha256(readFileSync(STAGED_NODE)), values['staged-node-sha256'], 'Staged Node changed')
}

function checkHostSupport(values) {
  checkRuntime(values)
  assert.equal(process.stdin.isTTY, true, 'Fresh operator approval requires a terminal')
  assert.equal(process.stdout.isTTY, true, 'Fresh operator approval requires a terminal')
}

async function askExact(readline, question, expected, timeoutMs, signal) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(new Error('Operator response timed out')), timeoutMs)
  const abort = () => controller.abort(signal.reason)
  signal?.addEventListener('abort', abort, { once: true })
  try {
    const answer = await readline.question(`${question}\nType exactly: ${expected}\n> `, { signal: controller.signal })
    return typeof answer === 'string' && answer.trim() === expected
  } catch (error) {
    if (controller.signal.aborted) return false
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', abort)
  }
}

async function waitUntil(label, read, accept, { timeoutMs, child, signal } = {}) {
  const deadline = Date.now() + timeoutMs
  let last
  while (Date.now() < deadline) {
    signal?.throwIfAborted()
    if (child !== undefined) assert.ok(child.exitCode === null && child.signalCode === null, `TockTeam exited while waiting for ${label}`)
    try {
      last = await read()
      if (accept(last)) return last
    } catch (error) {
      if (signal?.aborted || child && (child.exitCode !== null || child.signalCode !== null)) throw error
    }
    await wait(150)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

function removeProfileTree(root) {
  const initial = snapshotTree(root)
  for (const entry of [...initial].sort((a, b) => b.path.split('/').length - a.path.split('/').length || b.path.localeCompare(a.path, 'en'))) {
    const path = entry.path === '.' ? root : join(root, ...entry.path.split('/'))
    const stat = lstatSync(path)
    assert.equal(stat.uid, process.getuid())
    assert.ok(!stat.isSymbolicLink())
    if (entry.kind === 'file') {
      assert.deepEqual(dirId(stat), entry.identity)
      assert.equal(stat.nlink, 1)
      const bytes = readProfileFile(path)
      assert.equal(bytes.length, entry.bytes, 'Owned profile file size changed before cleanup')
      assert.equal(sha256(bytes), entry.sha256, 'Owned profile file content changed before cleanup')
      unlinkSync(path)
    } else {
      assert.deepEqual(dirId(stat), entry.identity)
      if (entry.path !== '.') rmdirSync(path)
    }
  }
  rmdirSync(root)
  assert.throws(() => lstatSync(root), error => error?.code === 'ENOENT')
  return { entryCount: initial.length, treeSha256: sha256(Buffer.from(JSON.stringify(initial))) }
}

function assertAppState(page, prepared) {
  return page.evaluate(({ pickerId, pickerDigest, legacyDigest }) => {
    const state = window.tockteamLauncher?.userRaycastState?.()
    return state && {
      installed: state.installed, enabled: state.enabled, selectedId: state.selectedId,
      digest: state.digest, launchCommand: state.launch?.command,
      launcherCommandsVisible: state.launcherCommandsVisible,
      picker: state.installations?.find(entry => entry.id === pickerId),
      legacy: state.installations?.find(entry => entry.id === 'legacy'),
      expectedPickerDigest: pickerDigest, expectedLegacyDigest: legacyDigest,
    }
  }, {
    pickerId: prepared.preferences.installationId,
    pickerDigest: prepared.preferences.digest,
    legacyDigest: prepared.commandPreferences.peer.digest,
  })
}

async function selectInstallationThroughUi(page, id, expectedDigest, signal) {
  signal?.throwIfAborted()
  await page.locator('#launcher-local-extensions').click()
  const picker = page.getByRole('combobox', { name: 'Installed Extension', exact: true })
  await picker.waitFor({ state: 'visible' })
  await picker.selectOption(id)
  await page.getByRole('button', { name: 'Select Extension', exact: true }).click()
  await waitUntil('the requested installed extension selection',
    () => page.evaluate(() => window.tockteamLauncher?.userRaycastState?.()),
    state => state?.selectedId === id && state.digest === expectedDigest,
    { timeoutMs: 10_000, signal })
}

async function reviewCommandIfNeeded(page, signal) {
  const deadline = Date.now() + 2_000
  const button = page.getByRole('button', { name: 'Run Reviewed Command', exact: true })
  while (Date.now() < deadline) {
    signal.throwIfAborted()
    if (await button.count() > 0 && await button.isVisible()) {
      const dialog = page.locator('dialog[open]')
      const message = (await dialog.innerText()).trim()
      assert.match(message, /Review this command before running it\./u)
      await button.click()
      return { shown: true, label: 'Run Reviewed Command' }
    }
    await wait(100)
  }
  return { shown: false, label: null }
}

export function preferenceDialogScreenshot(entry) {
  return `preference-api-${entry.extensionId}-${entry.command}.png`
}

export async function runCommandPreferenceDialogs(page, fixtures, { record, invoke = runPreferenceApiCaller, ...common }) {
  for (const fixture of fixtures) {
    const result = await invoke(page, { ...common, ...fixture })
    record(fixture.entry, result)
  }
}

async function runPreferenceApiCaller(page, { entry, title, fieldTitle, defaultValue, marker, catalog, peerDigest, signal, child, activeChildren, phase, shot }) {
  const search = page.locator('#launcher-search')
  if (await page.getByRole('button', { name: 'Back to Search', exact: true }).isVisible().catch(() => false)) {
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  }
  await search.waitFor({ state: 'visible' })
  await search.fill(title)
  const row = page.locator(`[data-result-id="user-raycast:${entry.id}:${entry.command}"][aria-selected="true"]`)
  await row.waitFor({ state: 'visible' })
  assert.equal((await row.locator('strong').first().textContent())?.trim(), title)
  await phase(`preference-api-open-${entry.command}`)
  await search.press('Enter')
  const review = await reviewCommandIfNeeded(page, signal)
  await waitUntil(`${entry.command} child`, activeChildren, rows => rows.length === 1,
    { timeoutMs: 15_000, child, signal })

  const dialog = page.locator('dialog[data-user-raycast-preferences-dialog]')
  await dialog.waitFor({ state: 'visible' })
  const region = dialog.getByRole('region', { name: 'Extension Preferences', exact: true })
  const field = region.getByRole('textbox', { name: fieldTitle, exact: true })
  await field.waitFor({ state: 'visible' })
  assert.equal(await field.inputValue(), defaultValue, 'The public preference API did not expose its declared default')
  const actual = catalog.installation(entry.id).preferences(entry.command, entry.digest)
  assert.deepEqual(actual.values, entry.command === 'open' && entry.extensionId === 'owned-preferences-proof'
    ? { display: defaultValue } : { note: defaultValue })
  assert.deepEqual(actual.missingRequired, [])
  await shot(preferenceDialogScreenshot(entry))

  const focusAtOpen=await dialog.evaluate(node=>({
    within:node.contains(node.ownerDocument.activeElement),
    control:node.ownerDocument.activeElement?.getAttribute('aria-label')
      ??node.ownerDocument.activeElement?.textContent?.trim()?.slice(0,100)??null
  }))
  await phase('operator-preference-dialog-'+entry.extensionId)
  await dialog.waitFor({ state:'hidden', timeout:OPERATOR_MS })
  const focusAfterClose=await search.evaluate(node=>node.ownerDocument.activeElement===node)
  await waitUntil(`${entry.command} public callback`,
    () => catalog.installation(entry.id).launchInfo(entry.command)?.subtitle,
    value => value === marker,
    { timeoutMs: 15_000, child, signal })
  await waitUntil(`${entry.command} natural child retirement`, activeChildren, rows => rows.length === 0,
    { timeoutMs: 15_000, child, signal })
  const state = await page.evaluate(() => window.tockteamLauncher?.userRaycastState?.())
  assert.equal(state.selectedId, 'legacy')
  assert.equal(state.digest, peerDigest)
  assert.equal(state.enabled, false)
  assert.deepEqual(catalog.installation(entry.id).preferences(entry.command, entry.digest).values,
    entry.command === 'open' && entry.extensionId === 'owned-preferences-proof'
      ? { display: defaultValue } : { note: defaultValue })
  return { command: entry.command, title, fieldTitle, defaultValue, callback: marker,
    reviewPromptShown: review.shown, valueUnchanged: true, childRetired: true, peerPreserved: true,
    closedWhileAwaitingOperator:true,focusAtOpen,focusAfterClose }
}

async function runPickerCancelAndSave(page, { prepared, catalog, signal, child, activeChildren, phase, shot, checkpoint }) {
  await selectInstallationThroughUi(page, prepared.preferences.installationId, prepared.preferences.digest, signal)
  await page.getByRole('button', { name: 'Edit Preferences', exact: true }).click()
  const settings = page.getByRole('region', { name: 'Extension Preferences', exact: true })
  await settings.getByRole('form', { name: 'Edit Extension Preferences', exact: true }).waitFor()
  const field = name => settings.locator(`[data-preference-name="${name}"]`)
  const file = field('fixtureFile'), folder = field('fixtureFolder'), application = field('fixtureApplication'), draft = field('retainedDraft')
  const chooseFile = page.locator('button[data-user-raycast-preference-pick="fixtureFile"]')
  const save = settings.getByRole('button', { name: 'Save Preferences', exact: true })
  const status = text => settings.getByRole('status').filter({ hasText: text })
  const savedBefore = catalog.installation(prepared.preferences.installationId).preferences(
    prepared.preferences.command, prepared.preferences.digest)
  const expectedBefore = prepared.preferences.savedValues
  assert.deepEqual(savedBefore.values, expectedBefore)
  assert.deepEqual({
    fixtureFile: await file.inputValue(), fixtureFolder: await folder.inputValue(),
    fixtureApplication: await application.inputValue(), retainedDraft: await draft.inputValue(),
  }, expectedBefore)
  assert.deepEqual(activeChildren(), [], 'Opening the preference editor must not launch an extension')
  await shot('preferences-before-operator-edit.png')
  await phase('preferences-ready-for-keyboard-voiceover-and-one-cancel')
  const observed = await waitUntil('the one native file-picker cancellation and draft edit', async () => ({
    status: await status('Selection cancelled. Your changes are still here.').isVisible().catch(() => false),
    draft: await draft.inputValue().catch(() => undefined),
    file: await file.inputValue().catch(() => undefined),
    folder: await folder.inputValue().catch(() => undefined),
    application: await application.inputValue().catch(() => undefined),
    focusReturned: await chooseFile.evaluate(button => document.activeElement === button).catch(() => false),
  }), value => value.status && value.draft === prepared.preferences.intendedEditedDraft
    && value.file === expectedBefore.fixtureFile && value.folder === expectedBefore.fixtureFolder
    && value.application === expectedBefore.fixtureApplication && value.focusReturned,
  { timeoutMs: OPERATOR_MS, child, signal })
  const afterCancelSaved = catalog.installation(prepared.preferences.installationId).preferences(
    prepared.preferences.command, prepared.preferences.digest)
  assert.equal(afterCancelSaved.revision, savedBefore.revision, 'Cancel must not change the saved revision')
  assert.deepEqual(afterCancelSaved.values, expectedBefore, 'Cancel must not persist any unsaved field')
  checkpoint('preference-picker-cancel', {
    installation: prepared.preferences.installationId, command: prepared.preferences.command, digest: prepared.preferences.digest,
    checkedState: observed, savedRevision: afterCancelSaved.revision, savedValues: afterCancelSaved.values,
    savedRevisionUnchanged: true, nativeCancelEventObserved: false,
  })
  await shot('preferences-after-one-cancel.png')
  await phase('preferences-save-edited-draft')
  await save.click()
  await status('Saved. Open the command again to use these settings.').waitFor({ state: 'visible' })
  const expectedSaved = { ...expectedBefore, retainedDraft: prepared.preferences.intendedEditedDraft }
  assert.deepEqual({
    fixtureFile: await file.inputValue(), fixtureFolder: await folder.inputValue(),
    fixtureApplication: await application.inputValue(), retainedDraft: await draft.inputValue(),
  }, expectedSaved)
  const afterSave = catalog.installation(prepared.preferences.installationId).preferences(
    prepared.preferences.command, prepared.preferences.digest)
  assert.deepEqual(afterSave.values, expectedSaved)
  assert.deepEqual(afterSave.missingRequired, [])
  assert.deepEqual(afterSave.invalidSaved, [])
  assert.notEqual(afterSave.revision, savedBefore.revision)
  checkpoint('preference-picker-save', {
    installation: prepared.preferences.installationId, command: prepared.preferences.command, digest: prepared.preferences.digest,
    savedRevision: afterSave.revision, previousSavedRevision: savedBefore.revision, savedValues: afterSave.values,
  })
  await shot('preferences-saved-after-cancel.png')
  await settings.getByRole('button', { name: 'Close Preferences', exact: true }).click()
  await settings.waitFor({ state: 'hidden' })
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await page.locator('#launcher-search').waitFor({ state: 'visible' })
  assert.deepEqual(activeChildren(), [])

  const search = page.locator('#launcher-search')
  await search.fill(prepared.preferences.title)
  const row = page.locator(`[data-result-id="user-raycast:${prepared.preferences.installationId}:${prepared.preferences.command}"][aria-selected="true"]`)
  await row.waitFor({ state: 'visible' })
  assert.equal((await row.locator('strong').first().textContent())?.trim(), prepared.preferences.title)
  await phase('preferences-sdk-readback-command')
  await search.press('Enter')
  const review = await reviewCommandIfNeeded(page, signal)
  await waitUntil('preference SDK readback command child', activeChildren, rows => rows.length === 1,
    { timeoutMs: 15_000, child, signal })
  const detail = page.locator('[aria-label="Extension Detail"]')
  await detail.waitFor({ state: 'visible' })
  const code = detail.locator('[data-slot="detail-text"] pre code')
  await code.waitFor({ state: 'visible' })
  const readback = JSON.parse(await code.innerText())
  assert.deepEqual(Object.keys(readback).sort(), ['application', 'directory', 'draft', 'file'])
  assert.equal(readback.file, expectedSaved.fixtureFile)
  assert.equal(readback.directory, expectedSaved.fixtureFolder)
  assert.equal(readback.draft, expectedSaved.retainedDraft)
  assert.ok(readback.application && typeof readback.application === 'object' && !Array.isArray(readback.application))
  assert.equal(readback.application.path, expectedSaved.fixtureApplication)
  assert.equal(readback.application.name, prepared.preferences.application.expectedName)
  assert.equal(readback.application.bundleId, prepared.preferences.application.expectedBundleId)
  await shot('preferences-sdk-readback.png')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await waitUntil('preference readback child retirement', activeChildren, rows => rows.length === 0,
    { timeoutMs: 15_000, child, signal })
  return {
    initialSavedValues: expectedBefore,
    intendedEditedDraft: prepared.preferences.intendedEditedDraft,
    waitingForOperatorWhenPickerResultArrived: true,
    voiceOverSpeechObservedByRunner: false,
    nativeCancelStatusObserved: observed.status,
    nativeCancelEventObserved: false,
    focusReturnedToChooseFile: observed.focusReturned,
    savedRevisionUnchangedOnCancel: true,
    savedValuesAfterCancelUnchanged: true,
    savedValuesAfterSave: expectedSaved,
    revisionAdvancedOnSave: true,
    sdkReadback: readback,
    reviewPromptShownForReadbackCommand: review.shown,
  }
}

async function run(values) {
  checkHostSupport(values)
  const originalHome = process.env.HOME
  assert.ok(typeof originalHome === 'string' && isAbsolute(originalHome))
  const currentHead = values['expected-source-head']
  assertCurrentSource(currentHead)
  assert.equal(sha256(readFileSync(STAGED_NODE)), values['staged-node-sha256'], 'Staged Node changed')
  const playwright = resolvePlaywrightBinding(values['playwright-module'])
  const packageAccepted = validatePackageAcceptance(values['package-acceptance'], values['package-acceptance-sha256'], currentHead)
  const profile = verifyPreparedProfile(values['profile-prepared'], values['profile-prepared-sha256'],
    values['profile-capture'], values['profile-capture-sha256'], values['profile-inspection'], values['profile-inspection-sha256'], currentHead)
  let installationReference
  if (values['installation-reference-file'] !== undefined) {
    const referenceJson = readPinnedJson(values['installation-reference-file'], values['installation-reference-file-sha256']).value
    installationReference = parseOwnedApplicationOpenInstallationReference(JSON.stringify(referenceJson))
    assert.ok(installationReference, 'The supplied shared private installation reference is invalid')
  }
  const prepared = profile.prepared, catalog = profile.catalog

  const readline = createInterface({ input: process.stdin, output: process.stdout })
  let runRoot, screenshotRoot, privateInstall, child, launcher, browser, page, stopChild, childClose
  let stdoutCounter, stderrCounter, proofProgress
  let appGroupRetired = false, retirementPromise
  let securityBaseline = []
  const witnessedChildren = new Map()
  const outcome = {
    schema: RESULT_SCHEMA,
    startedAt: new Date().toISOString(),
    sourceHead: currentHead,
    packageAcceptance: { path: values['package-acceptance'], sha256: values['package-acceptance-sha256'],
      packageResult: packageAccepted.packageRef, source: packageAccepted.sourceRef, build: packageAccepted.buildRef,
      bundleSha256: packageAccepted.proof.bundle.sha256 },
    preparedProfile: { preparedPath: values['profile-prepared'], preparedSha256: values['profile-prepared-sha256'],
      capturePath: values['profile-capture'], captureSha256: values['profile-capture-sha256'],
      inspectionPath: values['profile-inspection'], inspectionSha256: values['profile-inspection-sha256'],
      operatorRoot: prepared.operatorRoot, userData: prepared.userData },
    installationReference: installationReference
      ? { path: installationReference.path, sha256: installationReference.sha256, adopted: false, stagedByThisRun: false }
      : { path: null, sha256: null, adopted: false, stagedByThisRun: true },
    playwrightBinding: playwright.proof,
    homePreserved: false,
    appStarted: false,
    launcherOpenedViaToggle: false,
    commandPreferences: [],
    operatorCheckpoints: [],
    picker: null,
    searchFallbacks: null,
    appNormalExit: false,
    quitMethod: null,
    originalAppGroupRetired: false,
    privateAppRemoved: false,
    privateProfileRemoved: false,
    profileRetirement: null,
    securityMonitor: {
      method: 'createPackagedProofProgress+superviseMainDisplayCapture',
      intervalMs: 200,
      preflightSecurityAgentCount: securityBaseline.filter(row => SECURITY_AGENT_PATTERN.test(row.command)).length,
      preflightClear: securityBaseline.every(row => !SECURITY_AGENT_PATTERN.test(row.command)),
      interruptionObserved: false,
      guardFailure: false,
      originalAppGroupRetiredBeforeCleanup: false,
    },
    checksPassed: false,
    cleanupPassed: false,
    cleanupHeld: false,
    failure: null,
  }

  const activeChildren = () => {
    const prefix = join(prepared.userData, 'tmp/tockteam-user-raycast-')
    const live = readProcessCensus().filter(row => row.command.includes(prefix) && /\/child\.mjs(?:\s|$)/u.test(row.command))
    for (const row of live) witnessedChildren.set(`${row.pid}:${row.birth}`, { pid: row.pid, birth: row.birth })
    return live.map(row => `${row.pid}:${row.birth}`).sort()
  }

  const retireAppGroup = async () => {
    if (!child) return
    if (!retirementPromise) {
      const original = child
      retirementPromise = (async () => {
        if (stopChild) await stopChild(2000)
        else await stopTrackedChild(original, 500)
        appGroupRetired = hasOwnedChildRetired(original, { group: true })
        outcome.originalAppGroupRetired = appGroupRetired
        if (outcome.securityMonitor) outcome.securityMonitor.originalAppGroupRetiredBeforeCleanup = appGroupRetired
        assert.ok(appGroupRetired, 'The original packaged-app group was not fully retired')
      })()
    }
    await retirementPromise
  }

  const inspectSecurity = () => {
    try {
      proofProgress?.inspectSecurityAgent(readProcessCensus())
    } catch (error) {
      if (outcome.securityMonitor) {
        if (error?.proofInterruption) {
          outcome.securityMonitor.interruptionObserved = true
          outcome.securityInterruption = error.proofInterruption
        } else {
          outcome.securityMonitor.guardFailure = true
          outcome.securityMonitor.guardFailureMessage = error instanceof Error ? error.message.slice(0, 256) : 'unclassified'
        }
      }
      throw error
    }
  }

  try {
    securityBaseline = readProcessCensus()
    outcome.securityMonitor.preflightSecurityAgentCount = securityBaseline.filter(row => SECURITY_AGENT_PATTERN.test(row.command)).length
    outcome.securityMonitor.preflightClear = outcome.securityMonitor.preflightSecurityAgentCount === 0
    assertNoSecurityAgent(securityBaseline)
    const approved = await askExact(readline,
      `This launches the verified signed package with a fresh isolated user-data profile. HOME is preserved and --use-mock-keychain is first. If no prepared install reference is supplied, a new disposable copy will be made after this approval. The private profile has general.hotkey.enabled=false and window.hideWindowOn=[escapePressed]; startup may still briefly attempt its default Option+Space registration, and OS shortcut state is not inspected. The ordinary packaged smoke entry skips only the app's two explicit URL-protocol registration calls; persisted macOS handler state and bundle discovery are not inspected. The runner will use only TockTeam's own window and will not open a browser or network receiver. It will exercise Open Preference Fixture and Open Command Preferences Fixture without saving their defaults, open the seeded Preference Picker editor, and perform an SDK readback. You will use keyboard and VoiceOver in the visible editor, change Retained Draft from Retained Draft Before Edit 李 to Retained Draft Edited, then open Choose File and cancel once; no path will be selected. The runner verifies visible cancellation status, focus return, and unchanged saved values before it saves the edited draft. It then runs the fallback Actions and callback in the same app session. After the app group is retired, the app copy is removed if no system prompt or lifecycle guard failure was observed. The private profile is removed only after all checks and a normal app exit; otherwise owned artifacts are retained.\n\nType the approval phrase to start this exact run.`,
      'RUN COMBINED PREFERENCES AND SEARCH FALLBACK CHECK', 120_000)
    if (!approved) {
      outcome.failure = 'operator-did-not-approve'
      outcome.homePreserved = process.env.HOME === originalHome
      outcome.cleanupPassed = true
      return outcome
    }

    runRoot = realpathSync(mkdtempSync('/private/tmp/tockteam-combined-preferences.noindex-'))
    chmodSync(runRoot, 0o700)
    privateDir(runRoot)
    screenshotRoot = join(runRoot, 'screenshots')
    mkdirSync(screenshotRoot, { mode: 0o700 })
    proofProgress = createPackagedProofProgress(runRoot, { baseline: securityBaseline })
    proofProgress.phase('combined-operator-session-started')

    const asarSha256 = fingerprintMacBundleFile(packageAccepted.proof.inspection.appPath).sha256
    if (installationReference === undefined) {
      const cacheRoot = join(REPO, '.cache')
      const outer = mkdtempSync(join(cacheRoot, 'raycast-installed-proof.noindex-'))
      chmodSync(outer, 0o700)
      assert.equal(realpathSync(outer), outer)
      const outerIdentity = lstatSync(outer)
      assert.ok(outerIdentity.isDirectory() && !outerIdentity.isSymbolicLink() && outerIdentity.uid === process.getuid())
      assert.equal(outerIdentity.mode & 0o777, 0o700)
      const preparation = createPrivateMacInstallation({
        root: outer,
        source: packageAccepted.proof.privateApp,
        asarSha256,
        bundle: packageAccepted.proof.bundle,
      })
      privateInstall = preparation
      outcome.installationRoot = outer
      proofProgress.phase('creating-one-use-signed-app-copy')
      await preparation.install()
      installationReference = await preparation.prepareForHandoff()
      outcome.installationReference = {
        path: installationReference.path,
        sha256: installationReference.sha256,
        adopted: false,
        stagedByThisRun: true,
      }
    }
    const installationRoot = dirname(dirname(installationReference.path))
    privateInstall = await adoptPrivateMacInstallation({
      root: installationRoot,
      source: packageAccepted.proof.privateApp,
      asarSha256,
      bundle: packageAccepted.proof.bundle,
      prepared: installationReference,
    })
    assert.equal(privateInstall.adoptedPreparedCopy, true)
    assert.equal(privateInstall.destination, join(installationRoot, 'transition.noindex/Applications/TockTeam Desktop.app'))
    outcome.installationReference.adopted = true
    proofProgress.phase('shared-prepared-installation-adopted')

    const userData = prepared.userData
    await prepareSmokeEnvironmentRoots(userData)
    const settingsPath = join(userData, 'launcher/settings.json')
    const settings = JSON.parse(readFileSync(settingsPath, 'utf8'))
    assert.equal(settings['general.hotkey.enabled'], false)
    assert.deepEqual(settings['window.hideWindowOn'], ['escapePressed'])
    assert.equal(settings['searchEngine.showInstalledCommands'] ?? false, false)
    const port = await freePort()
    const executable = join(privateInstall.destination, 'Contents/MacOS/TockTeam Desktop')
    const appArgs = ['--use-mock-keychain', '--remote-debugging-address=127.0.0.1',
      `--remote-debugging-port=${String(port)}`, `--user-data-dir=${userData}`, SMOKE_FLAG, '--toggle']
    assert.equal(appArgs[0], '--use-mock-keychain')
    const env = smokeEnvironment({ TOCKTEAM_PACKAGED_SMOKE: '1' }, userData)
    env.HOME = originalHome
    delete env.TOCKTEAM_LAUNCHER_SMOKE_EXTENDED_DISPLAY
    delete env.TOCKTEAM_LAUNCHER_SMOKE_REQUIRE_EXTENDED_DISPLAY
    delete env.TOCKTEAM_INSTALLED_SMOKE
    delete env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF
    delete env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF
    delete env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE
    delete env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF
    for (const name of Object.keys(env)) {
      if (name.startsWith('TOCKTEAM_LAUNCHER_') && /(?:APPROVED|PROOF|NONCE)$/u.test(name)) delete env[name]
    }
    env.TOCKTEAM_PACKAGED_SMOKE = '1'
    assert.equal(env.HOME, originalHome)
    assert.equal(env.TMPDIR, join(userData, 'tmp'))

    await superviseMainDisplayCapture({
      capture: async signal => {
        inspectSecurity()
        child = spawnOwnedChild(executable, appArgs, { cwd: userData, detached: true, shell: false, env,
          stdio: ['ignore', 'pipe', 'pipe'] })
        outcome.appStarted = true
        outcome.launch = { executable, executableSha256: sha256(readFileSync(executable)), pid: child.pid,
          args: appArgs, homePreserved: env.HOME === originalHome, profileIsolated: true,
          profileSettings: { hotkeyEnabled: false, hideWindowOn: ['escapePressed'], defaultBlurBehaviorOutsideCheck: true,
            startupDefaultShortcutAttemptPossible: true, osShortcutStateInspected: false } }
        stdoutCounter = outputCounter(); stderrCounter = outputCounter()
        child.stdout?.on('data', chunk => stdoutCounter.push(Buffer.from(chunk)))
        child.stderr?.on('data', chunk => stderrCounter.push(Buffer.from(chunk)))
        childClose = childClosePromise(child)
        stopChild = watchTrackedChild(child)
        proofProgress.phase('ordinary-packaged-app-launched')

    const cdpPages = async () => {
      const response = await fetch(`http://127.0.0.1:${String(port)}/json/list`, { signal: AbortSignal.timeout(1500) })
      assert.equal(response.ok, true)
      const pages = await response.json()
      assert.ok(Array.isArray(pages) && pages.length <= 16)
      return pages
    }
    const outputState = () => ({ stdout: stdoutCounter.snapshot(), stderr: stderrCounter.snapshot() })
        const launcherDescriptor = await waitUntil('the owned TockTeam launcher window', cdpPages,
          pages => selectCdpDescriptor(pages, 'TockLauncher', port),
          { timeoutMs: APP_READY_MS, child, signal })
        assert.ok(typeof launcherDescriptor?.webSocketDebuggerUrl === 'string')
        launcher = await CdpPage.connect(launcherDescriptor.webSocketDebuggerUrl)
    await waitUntil('launcher ready state', () => launcher.evaluate('document.documentElement.dataset.launcherReady'),
          value => value === 'true', { timeoutMs: APP_READY_MS, child, signal })
    browser = await playwright.chromium.connectOverCDP(`http://127.0.0.1:${String(port)}/`, { timeout: 10_000 })
    const pages = browser.contexts().flatMap(context => context.pages()).filter(pageValue => pageValue.url().endsWith('/dist/launcher.html'))
    assert.equal(pages.length, 1)
    page = pages[0]
    page.setDefaultTimeout(7000)
    const expectedUrl = pathToFileURL(join(privateInstall.destination, 'Contents/Resources/app.asar/dist/launcher.html')).href
    assert.equal(page.url(), expectedUrl, 'Connected only to the prepared private app copy')
    assert.equal(await page.title(), 'TockLauncher')
    assert.equal(await launcher.evaluate('document.title'), 'TockLauncher')
    await launcher.call('Page.bringToFront')
    outcome.launcherOpenedViaToggle = true
    proofProgress.phase('owned-launcher-ready')

    const expectedInitial = await assertAppState(page, prepared)
    assert.equal(expectedInitial?.installed, true)
    assert.equal(expectedInitial?.selectedId, 'legacy')
    assert.equal(expectedInitial?.digest, prepared.commandPreferences.peer.digest)
    assert.equal(expectedInitial?.enabled, false)
    assert.equal(expectedInitial?.picker?.extension?.digest, prepared.preferences.digest)
    assert.equal(expectedInitial?.legacy?.extension?.digest, prepared.commandPreferences.peer.digest)
    assert.equal(JSON.parse(readFileSync(settingsPath, 'utf8'))['general.hotkey.enabled'], false)

    const visibility = page.getByRole('checkbox', { name: 'Show Installed Extension Commands', exact: true })
    await page.locator('#launcher-local-extensions').click()
    await visibility.setChecked(true)
    await waitUntil('installed command visibility', () => page.evaluate(() => window.tockteamLauncher.userRaycastState()),
      state => state?.launcherCommandsVisible === true, { timeoutMs: 10_000, child, signal })
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()

    const checkpoint = (kind, observation) => {
      assert.match(kind,/^[a-z0-9-]+$/u)
      outcome.operatorCheckpoints.push(writePrivateJson(join(runRoot, kind + '.json'), {
        schema: 'tockteam-preferences-fallback-checkpoint/v1',
        kind, runRoot, sourceHead: currentHead, package: outcome.packageAcceptance.packageResult,
        preparedProfileSha256: outcome.preparedProfile.preparedSha256,
        observedAt: new Date().toISOString(), observation,
      }))
    }
    await runCommandPreferenceDialogs(page, [
      { entry: prepared.commandPreferences.extension, title: 'Open Preference Fixture',
        fieldTitle: 'Fixture Display', defaultValue: 'Synthetic Preference Default', marker: 'Preference Callback Completed' },
      { entry: prepared.commandPreferences.command, title: 'Open Command Preferences Fixture',
        fieldTitle: 'Command Note', defaultValue: 'Synthetic Command Default', marker: 'Command Preference Callback Completed' },
    ], {
      catalog,
      peerDigest: prepared.commandPreferences.peer.digest, signal,
      child, activeChildren, phase: name => proofProgress.phase(name),
      shot: name => captureShot(page, screenshotRoot, outcome, name),
      record: (entry, result) => {
        outcome.commandPreferences.push(result)
        checkpoint('preference-dialog-' + entry.extensionId, { installation: entry.id, digest: entry.digest, result })
      },
    })

    const pickerResult = await runPickerCancelAndSave(page, {
      prepared, catalog, signal, child, activeChildren,
      phase: name => proofProgress.phase(name), shot: name => captureShot(page, screenshotRoot, outcome, name), checkpoint,
    })
    outcome.picker = pickerResult
    checkpoint('preference-picker-sdk-readback', pickerResult)

    await selectInstallationThroughUi(page, prepared.fallbacks.peer.id, prepared.fallbacks.peer.digest, signal)
    await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
    const target = { ...prepared.fallbacks.target, install: catalog.installation(prepared.fallbacks.target.id) }
    const other = { ...prepared.fallbacks.peer, install: catalog.installation(prepared.fallbacks.peer.id) }
    const fallbackPromise = runSearchFallbacksProof(page, {
      fixtures: { launcher: join(userData, 'launcher'), catalog, target, other },
      phase: name => proofProgress.phase(name),
      shot: name => captureShot(page, screenshotRoot, outcome, name),
      activeChildren, signal, withRestart: false, reopened: false,
      operatorActivate:async ({viewSearch})=>{
        proofProgress.phase('operator-fallback-ready-for-keyboard')
        await viewSearch.waitFor({state:'visible',timeout:OPERATOR_MS})
        return {viewOpenedWhileAwaitingOperator:true}
      },
      recordOperatorFallback: observation => checkpoint('search-fallback-activation', observation),
    })
    fallbackPromise.catch(() => {})
    outcome.searchFallbacks = await fallbackPromise
    assert.deepEqual(activeChildren(), [], 'All public fallback command children must retire before quit')
    outcome.observedExtensionChildren = [...witnessedChildren.values()]
    assert.ok(outcome.observedExtensionChildren.length <= 16, 'Observed extension child count exceeds its bound')
    assert.equal(catalog.selected().id, prepared.fallbacks.peer.id)
    assert.deepEqual(JSON.parse(readFileSync(settingsPath, 'utf8'))['searchEngine.commandFallbacks'] ?? [], [])
    assert.equal(stdoutCounter.snapshot().exceeded, false, 'App stdout exceeded its capture bound')
    assert.equal(stderrCounter.snapshot().exceeded, false, 'App stderr exceeded its capture bound')
    outcome.checksPassed = true
    outcome.homePreserved = process.env.HOME === originalHome

    proofProgress.phase('requesting-normal-owned-app-close')
    try { await launcher.call('Browser.close'); outcome.quitCommandResponseObserved = true }
    catch { outcome.quitCommandResponseObserved = false }
    const exit = await Promise.race([childClose, wait(NORMAL_QUIT_MS).then(() => undefined)])
    assert.ok(exit, 'The normal app window close did not terminate the original process')
    outcome.appExit = exit
    outcome.appNormalExit = exit.code === 0 && exit.signal === null
    assert.equal(outcome.appNormalExit, true, 'The app did not exit normally')
    outcome.quitMethod = 'owned-app-CDP-Browser.close'
      },
      inspect: inspectSecurity,
      stop: retireAppGroup,
      intervalMs: 200,
    })
  } catch (error) {
    outcome.checksPassed = false
    outcome.failure = error instanceof Error ? error.message.slice(0, 512) : 'unclassified-failure'
    outcome.homePreserved = process.env.HOME === originalHome
    const interruption = error?.proofInterruption
      ?? (error instanceof AggregateError ? error.errors.find(inner => inner?.proofInterruption)?.proofInterruption : undefined)
    if (interruption !== undefined) {
      if (outcome.securityMonitor) outcome.securityMonitor.interruptionObserved = true
      outcome.securityInterruption = interruption
    }
  } finally {
    readline.close()
    if (stdoutCounter && stderrCounter) outcome.output = { stdout: stdoutCounter.snapshot(), stderr: stderrCounter.snapshot() }
    try { launcher?.close() } catch { outcome.launcherCloseFailure = true }
    if (child) {
      try { await retireAppGroup() } catch { outcome.appRetirementFailure = true }
    }
    if (browser) {
      if (!child || appGroupRetired) {
        try { await browser.close(); outcome.playwrightConnectionClosed = true }
        catch { outcome.playwrightConnectionCloseFailure = true }
      } else outcome.playwrightConnectionHeld = true
    }
    let securityClearForCleanup = outcome.securityMonitor?.interruptionObserved !== true
      && outcome.securityMonitor?.guardFailure !== true
    if (securityClearForCleanup && proofProgress) {
      try { inspectSecurity() }
      catch { securityClearForCleanup = false }
    }
    if (privateInstall && (!child || appGroupRetired) && securityClearForCleanup) {
      try {
        await privateInstall.settle()
        const removed = await privateInstall.removeOwnedCopies()
        assert.deepEqual(removed, { temporaryInstallRemoved: true, backupsRemoved: true, sourcePreserved: true })
        outcome.privateAppRemoved = true
      } catch { outcome.privateAppCleanupFailure = true; outcome.cleanupHeld = true }
    } else if (privateInstall) outcome.cleanupHeld = true
    if (outcome.checksPassed && outcome.appNormalExit && appGroupRetired && outcome.privateAppRemoved
      && outcome.securityMonitor?.interruptionObserved !== true && outcome.securityMonitor?.guardFailure !== true) {
      try {
        outcome.profileRetirement = removeProfileTree(profile.prepared.operatorRoot)
        outcome.privateProfileRemoved = true
      } catch { outcome.profileCleanupFailure = true; outcome.cleanupHeld = true }
    } else if (runRoot && !outcome.privateProfileRemoved) outcome.cleanupHeld = true
    outcome.originalAppGroupRetired = child ? appGroupRetired : true
    outcome.homePreserved = process.env.HOME === originalHome
    outcome.cleanupPassed = outcome.originalAppGroupRetired
      && (child === undefined || outcome.appNormalExit === true)
      && (privateInstall === undefined || outcome.privateAppRemoved === true)
      && (runRoot === undefined || outcome.privateProfileRemoved === true)
      && outcome.homePreserved
      && outcome.playwrightConnectionCloseFailure !== true
      && outcome.appRetirementFailure !== true
      && outcome.privateAppCleanupFailure !== true
      && outcome.profileCleanupFailure !== true
      && outcome.securityMonitor?.interruptionObserved !== true
      && outcome.securityMonitor?.guardFailure !== true
      && outcome.cleanupHeld !== true
    outcome.finishedAt = new Date().toISOString()
    if (runRoot) {
      outcome.runRoot = runRoot
      outcome.screenshots = outcome.screenshots ?? []
      outcome.receipt = writePrivateJson(join(runRoot, 'result.json'), outcome)
    }
  }
  return outcome
}

export async function captureShot(page, screenshotRoot, outcome, name) {
  assert.ok(/^[a-z0-9-]+\.png$/u.test(name))
  const path = join(screenshotRoot, name)
  const bytes = await page.screenshot({ animations: 'disabled', fullPage: false })
  writeFileSync(path, bytes, { flag:'wx', mode:0o600, flush:true })
  outcome.screenshots ??= []
  outcome.screenshots.push({ name, sha256: sha256(bytes), bytes: bytes.length })
}

async function main() {
  const values = parseOptions()
  if (values['inspect-profile-only'] === true) {
    checkRuntime(values)
    assertCurrentSource(values['expected-source-head'])
    const profile = verifyPreparedProfile(values['profile-prepared'], values['profile-prepared-sha256'],
      values['profile-capture'], values['profile-capture-sha256'], values['profile-inspection'],
      values['profile-inspection-sha256'], values['expected-source-head'])
    process.stdout.write(`${JSON.stringify({
      schema: 'tockteam-combined-session-profile-preflight/v1',
      checksPassed: true,
      sourceHead: values['expected-source-head'],
      preparedProfile: values['profile-prepared'],
      preparedSha256: values['profile-prepared-sha256'],
      inspection: values['profile-inspection'],
      inspectionSha256: values['profile-inspection-sha256'],
      catalogEntryCount: profile.inspection.catalogEntryCount,
      selectedExtension: profile.catalog.selected().id,
      selectedDigest: profile.catalog.selected().install.status().digest,
      preferenceValues: profile.catalog.installation(profile.prepared.preferences.installationId)
        .preferences(profile.prepared.preferences.command, profile.prepared.preferences.digest).values,
      commandFallbacksInitiallyEmpty: profile.prepared.fallbacks.fallbackListInitiallyEmpty,
      privateLaunchSettings: profile.inspection.privateLaunchSettings,
      appLaunched: false,
      nativeChooserOpened: false,
    }, null, 2)}\n`)
    return
  }
  if (values['validate-inputs-only'] === true) {
    checkRuntime(values)
    assertCurrentSource(values['expected-source-head'])
    const accepted = validatePackageAcceptance(values['package-acceptance'],
      values['package-acceptance-sha256'], values['expected-source-head'])
    const profile = verifyPreparedProfile(values['profile-prepared'], values['profile-prepared-sha256'],
      values['profile-capture'], values['profile-capture-sha256'], values['profile-inspection'],
      values['profile-inspection-sha256'], values['expected-source-head'])
    const playwright = resolvePlaywrightBinding(values['playwright-module'])
    process.stdout.write(`${JSON.stringify({
      schema: 'tockteam-combined-session-input-preflight/v1',
      checksPassed: true,
      sourceHead: values['expected-source-head'],
      packageAcceptance: { path: values['package-acceptance'], sha256: values['package-acceptance-sha256'] },
      packageResult: accepted.packageRef,
      signedBundle: accepted.proof.bundle,
      preparedProfile: values['profile-prepared'],
      preparedProfileSha256: values['profile-prepared-sha256'],
      selectedExtension: profile.catalog.selected().id,
      catalogEntryCount: profile.inspection.catalogEntryCount,
      privateLaunchSettings: profile.inspection.privateLaunchSettings,
      playwrightBinding: playwright.proof,
      appLaunched: false,
      installationClaimed: false,
      nativeChooserOpened: false,
    }, null, 2)}\n`)
    return
  }
  const result = await run(values)
  if (!result.appStarted) process.stdout.write('No app was started.\n')
  if (result.receipt) process.stdout.write(`Private receipt: ${result.receipt.path}\nSHA-256: ${result.receipt.sha256}\n`)
  if (result.failure === 'operator-did-not-approve') process.exitCode = 2
  else if (!result.checksPassed || !result.cleanupPassed) process.exitCode = 1
}

if (process.argv[1] !== undefined && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main().catch(error => {
    process.stderr.write(`Combined operator session stopped: ${error instanceof Error ? error.message.slice(0, 512) : 'unclassified failure'}\n`)
    process.exitCode = 1
  })
}
