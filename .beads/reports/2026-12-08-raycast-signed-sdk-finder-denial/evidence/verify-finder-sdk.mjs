import assert from 'node:assert/strict'
import childProcess, { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { UserRaycastInstall } from './source/src/user-raycast-install.ts'
import { UserRaycastManager } from './source/src/user-raycast-manager.ts'
import { createUserRaycastSelectedTextReader } from './source/src/user-raycast-selected-text.ts'
import { hasOwnedChildRetired, trackOwnedChild, watchTrackedChild } from './source/scripts/trusted-raycast-process.mjs'

const root = import.meta.dirname
const scratch = join(root, 'runtime-tmp')
assert.equal(process.ppid, 1)
assert.equal(process.env.HOME, '/Users/taowang')
assert.equal(process.env.TMPDIR, scratch)
assert.equal(realpathSync(root), root)
assert.equal(lstatSync(root).mode & 0o777, 0o700)
assert.deepEqual(readdirSync(scratch), [])
const installedApp = '/private/var/tmp/tockteam-mac-replacement-proof.noindex-lppLh6/candidate/TockTeam Desktop.app'
const resources = join(installedApp, 'Contents/Resources')
const runtime = join(resources, 'app.asar.unpacked/dist/user-raycast')
const artifact = join(resources, 'app.asar.unpacked/dist/trusted-raycast/artifact.tar')
const nodePath = join(resources, 'node-runtime/bin/node')
const helperPath = join(runtime, 'applications-helper')
const nativeFixture = join(root, 'finder-preflight-fixture')
const profile = '/private/var/tmp/tockteam-bundled-review.noindex-vC8Tj4/direct-runtime-check/bundled-worker-no-network.sb'
const sandbox = '/usr/bin/sandbox-exec'
const sha = bytes => hash('sha256', bytes)
const pins = [
  [nativeFixture, '563a9172c58c6d460049cd748da81a1591235afe3c8e1bea3bfaa48e6b29c661'],
  [join(root, 'finder-preflight-fixture.m'), '1dc55a397d93d9e95e6ddd82b1f1b7b52c464b3285a2d5827d0a1373fd551afa'],
  [join(root, 'native-symbols.txt'), 'dd20cae67266c06fe18ec85450376c314f17696b437654713378b8fe8b3318c8'],
  [join(root, 'source/src/user-raycast-finder-selection.h'), '9adc1d5e790840ca99a5db529b4a8f3cb0b8c310055d6d0f24354ab30eed91b0'],
  [join(root, 'source/src/user-raycast-process-target.h'), 'd11db822cbcabf25cc1409d439b6ae03b5213f839c122d2f1d60ac1cc5f9a7b6'],
  [join(root, 'source/src/user-raycast-applications.m'), '24889dafc75b3781bb46b3efe61fed8e1e7abed14814f1eca9eaa506e182ee55'],
  [join(resources, 'app.asar'), 'e50ed650b89403d7c60fb5d44801cb3ae02e6d39a063ebc49699635d68d74c0c'],
  [nodePath, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'],
  [join(runtime, 'api.mjs'), '2fed8aae4ab04eae9cbdc9d382a3775791dc73f1ba1b49cff019cc0d2e9ec8af'],
  [join(runtime, 'child.mjs'), '7a07a9f75a603b106a74c346d135a104dda31650cf7971d041ee8d63d2e5c5b6'],
  [artifact, '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac'],
  [helperPath, '80a87e887ed25f8fcf692a9803de7d9c7159e88e99fb1e7a83555fa8f88728a7'],
  [profile, '5c358b8d847211333e7ba22df82d84f796b5f30a41a2682209a949d783adbd08'],
  [sandbox, 'abc5bb136d6b5cce8fa85d789f78e3326c51ca60cae637b2064adfb67a1dcd9a'],
]
function verifyPins() {
  for (const [path, expected] of pins) {
    assert.equal(realpathSync(path), path)
    assert.ok(lstatSync(path).isFile())
    assert.equal(sha(readFileSync(path)), expected, path)
  }
}
function checkNoSecurityAgent() {
  const commands = execFileSync('/bin/ps', ['-A', '-o', 'comm='], { encoding: 'utf8', timeout: 2500 })
  assert.equal(commands.split('\n').some(command => basename(command.trim()) === 'SecurityAgent'), false)
}
verifyPins()
for (const signedFile of [helperPath, nativeFixture]) {
  execFileSync('/usr/bin/codesign', ['--verify', '--strict', signedFile], { timeout: 5000, stdio: 'pipe' })
}
const symbols = readFileSync(join(root, 'native-symbols.txt'), 'utf8')
assert.match(symbols, /_AEDeterminePermissionToAutomateTarget\b/u)
assert.doesNotMatch(symbols, /AESend|AEMachSend|NSAppleScript|posix_spawn|_exec/u)
checkNoSecurityAgent()

const caseRoot = join(scratch, 'command')
const source = join(caseRoot, 'source')
mkdirSync(source, { recursive: true, mode: 0o700 })
const expectedMessage = 'macOS Automation permission is required for Finder selection'
const marker = 'Packaged SDK Received Finder Automation Denial'
const manifest = JSON.stringify({ name: 'signed-finder-permission-fixture', title: 'Signed Finder Permission Fixture', type: 'module', commands: [{ name: 'run', mode: 'no-view' }] })
const fixtureScript = [
  "import assert from 'node:assert/strict';",
  "import * as api from '@raycast/api';",
  'export default async function Run() {',
  `  await assert.rejects(api.getSelectedFinderItems(), error => error instanceof Error && error.message.includes(${JSON.stringify(expectedMessage)}));`,
  `  await api.updateCommandMetadata({ subtitle: ${JSON.stringify(marker)} });`,
  '}',
].join('\n') + '\n'
writeFileSync(join(source, 'package.json'), manifest, { flag: 'wx', mode: 0o600 })
writeFileSync(join(source, 'run.js'), fixtureScript, { flag: 'wx', mode: 0o600 })
const install = new UserRaycastInstall(join(caseRoot, 'install'))
const candidate = install.prepare(source, 'run')
install.approve(candidate.digest)
install.enable()

let finderTarget
let captureFailure
let targetResolutions = 0
const exchange = join(root, 'exchange')
const nativeOutput = join(root, 'native.stdout')
const requestFile = join(exchange, 'permission-request.json')
assert.equal(realpathSync(exchange), exchange)
assert.equal(lstatSync(exchange).mode & 0o777, 0o700)
async function nativeFrame(index, signal) {
  const deadline = Date.now() + 10000
  while (Date.now() < deadline) {
    assert.equal(signal.aborted, false)
    if (existsSync(nativeOutput)) {
      const stat = lstatSync(nativeOutput)
      assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && stat.uid === process.getuid())
      assert.ok(stat.size < 4096)
      const lines = readFileSync(nativeOutput, 'utf8').split('\n')
      if (lines.length > index + 1) return JSON.parse(lines[index])
    }
    await setTimeout(25)
  }
  throw Error('The direct background Finder fixture did not produce its expected frame')
}
const owner = Object.freeze({ webContentsId: 71 })
const nativeReplies = [], frames = [], errors = []
let effects = 0
let worker
let stopWorker
let permissionObserver
let observationError
const deny = () => { effects++; throw Error('App effects are blocked in the Finder permission fixture') }

const reader = createUserRaycastSelectedTextReader({
  helperPath,
  async query(request, signal) {
    assert.equal(signal.aborted, false)
    if (request.kind === 'selection-target') {
      try {
        assert.deepEqual(request, {kind: 'selection-target', excludeProcessId: process.pid})
        assert.equal(targetResolutions++, 0)
        const resolved = await nativeFrame(0, signal)
        if (!resolved.target) {
          writeFileSync(join(root, 'finder-target-refusal.json'), JSON.stringify({
            targetAvailable: resolved.targetAvailable ?? false,
            permissionCalls: resolved.permissionCalls ?? null,
          }) + '\n', {flag: 'wx', mode: 0o600})
          throw new Error('The background fixture could not find a valid current Finder identity')
        }
        assert.deepEqual(Object.keys(resolved).sort(), ['phase', 'target'])
        assert.equal(resolved.phase, 'ready')
        const target = resolved.target
        assert.ok(target && Number.isSafeInteger(target.pid) && target.pid > 1 && target.pid !== process.pid)
        assert.ok(Number.isSafeInteger(target.startedAt) && target.startedAt > 1)
        assert.equal(target.bundleId, 'com.apple.finder')
        assert.equal(target.path, '/System/Library/CoreServices/Finder.app')
        finderTarget = Object.freeze(target)
        return finderTarget
      } catch (error) {
        captureFailure = error
        throw error
      }
    }
    assert.deepEqual(request, {kind: 'selected-finder-items', target: finderTarget})
    assert.equal(nativeReplies.length, 0)
    assert.deepEqual(readdirSync(exchange), [])
    const pending = join(exchange, 'permission-request.pending')
    writeFileSync(pending, JSON.stringify(finderTarget), {flag: 'wx', mode: 0o600})
    assert.equal(existsSync(requestFile), false)
    renameSync(pending, requestFile)
    const {phase, ...native} = await nativeFrame(1, signal)
    assert.equal(phase, 'result')
    writeFileSync(join(root, 'finder-preflight-observation.json'), JSON.stringify(native, null, 2) + '\n', {flag: 'wx', mode: 0o600})
    assert.deepEqual(Object.keys(native).sort(), [
      'askUserIfNeeded', 'classification', 'finderReaderStatus', 'permissionCalls', 'sameFinderProcess',
      'sendAttemptsTrapped', 'staleIdentityRefusedBeforePermission', 'systemStatus', 'targetAvailable',
    ])
    assert.equal(native.targetAvailable, true)
    assert.equal(native.sameFinderProcess, true)
    assert.equal(native.staleIdentityRefusedBeforePermission, true)
    assert.equal(native.permissionCalls, 1)
    assert.equal(native.askUserIfNeeded, false)
    assert.equal(native.sendAttemptsTrapped, 0)
    assert.ok([-1744, -1743].includes(native.systemStatus))
    assert.equal(native.classification, native.systemStatus === -1744 ? 'would-require-consent' : 'not-permitted')
    assert.equal(native.finderReaderStatus, 'permission')
    assert.equal(signal.aborted, false)
    nativeReplies.push(native)
    return {unavailable: native.finderReaderStatus}
  },
})
const manager = new UserRaycastManager({
  install, runtime, artifact, nodePath,
  openWebURL: deny, openFile: deny, showInFinder: deny, openApplication: deny, trashPaths: deny,
  readClipboard: deny, clipboardRead: deny, copyText: deny, writeClipboard: deny,
  chooseFiles: deny, closeMainWindow: deny,
  selectionReadForSession(actualOwner, mode, launchType) {
    assert.deepEqual([actualOwner, mode, launchType], [owner, 'no-view', 'userInitiated'])
    const read = reader.forSession(mode, launchType)
    return (callingOwner, request, isCurrent, signal) => {
      assert.deepEqual(callingOwner, owner)
      assert.deepEqual(request, { kind: 'finder' })
      return read(request, isCurrent, signal)
    }
  },
  onMessage(actualOwner, message) {
    assert.deepEqual(actualOwner, owner)
    frames.push(message)
  },
  onError(_owner, error) { errors.push(String(error.message)) },
})

const originalSpawn = childProcess.spawn
childProcess.spawn = function isolateFixtureWorker(command, args, options) {
  if (command !== nodePath) return Reflect.apply(originalSpawn, this, arguments)
  assert.equal(worker, undefined)
  assert.equal(options.detached, true)
  assert.equal(!!options.shell, false)
  assert.deepEqual(options.stdio, ['pipe', 'pipe', 'pipe'])
  const directory = realpathSync(options.cwd)
  assert.equal(dirname(directory), scratch)
  assert.match(basename(directory), /^tockteam-user-raycast-[A-Za-z0-9]{6}$/u)
  assert.deepEqual(args, [join(directory, 'child.mjs')])
  assert.equal(sha(readFileSync(join(directory, 'child.mjs'))), pins.find(([path]) => path === join(runtime, 'child.mjs'))[1])
  assert.equal(sha(readFileSync(join(directory, 'api.mjs'))), pins.find(([path]) => path === join(runtime, 'api.mjs'))[1])
  assert.equal(sha(readFileSync(join(directory, 'source/run.js'))), sha(fixtureScript))
  assert.equal(sha(readFileSync(join(directory, 'source/package.json'))), sha(manifest))
  assert.equal(options.env.TOCKTEAM_USER_RAYCAST_MODE, 'no-view')
  assert.equal(options.env.TOCKTEAM_USER_RAYCAST_ID, candidate.extensionId)
  assert.equal(options.env.HOME, directory)
  assert.equal(options.env.TOCKTEAM_LINEAR_TEST_CLIENT_ID, undefined)
  const isolatedWorker = originalSpawn.call(this, sandbox, ['-f', profile, command, ...args], options)
  worker = trackOwnedChild(isolatedWorker, { detached: true })
  stopWorker = watchTrackedChild(worker)
  return worker
}
syncBuiltinESMExports()

try {
  permissionObserver = setInterval(() => {
    try { checkNoSecurityAgent() } catch (error) {
      observationError ??= error
      void manager.close().catch(() => {})
    }
  }, 150)
  permissionObserver.unref()
  await reader.capture()
  assert.equal(targetResolutions, 1)
  if (captureFailure) throw captureFailure
  assert.ok(finderTarget)
  await manager.start(owner, undefined, candidate.digest)
  const deadline = Date.now() + 9000
  while (Date.now() < deadline && errors.length === 0 && !observationError
    && (!frames.some(message => message.type === 'outcome') || manager.childPid !== undefined)) await setTimeout(20)
  if (observationError) throw observationError
  assert.deepEqual(errors, [])
  assert.equal(nativeReplies.length, 1)
  assert.ok(frames.some(message => message.type === 'metadata' && message.subtitle === marker))
  assert.ok(frames.some(message => message.type === 'outcome' && message.eventId === 'run' && message.succeeded === true))
  assert.equal(effects, 0)
} finally {
  clearInterval(permissionObserver)
  childProcess.spawn = originalSpawn
  syncBuiltinESMExports()
  const errors = []
  for (const close of [
    () => manager.close(),
    () => reader.close(),
    async () => { if (stopWorker) await stopWorker(1200) },
  ]) {
    try { await close() } catch (error) { errors.push(error) }
  }
  if (errors.length) throw new AggregateError(errors, 'Owned Finder test cleanup failed')
}
assert.ok(worker && hasOwnedChildRetired(worker, { group: true }))
assert.equal(manager.childPid, undefined)
checkNoSecurityAgent()
verifyPins()
rmSync(caseRoot, { recursive: true, force: false })
rmSync(requestFile, { force: false })
assert.deepEqual(readdirSync(exchange), [])
assert.deepEqual(readdirSync(scratch), [])
const summary = {
  schema: 1,
  source: 'f0703077e582d129c77b35f0fbeb70d73e4dbdd4',
  clause: 81,
  permissionMessage: expectedMessage,
  currentFinderMetadataUsedForFixtureCapture: true,
  actualPermissionQueries: nativeReplies[0].permissionCalls,
  actualMacOsStatus: nativeReplies[0].systemStatus,
  actualMacOsDenial: nativeReplies[0].finderReaderStatus,
  staleIdentityRefusedBeforePermission: nativeReplies[0].staleIdentityRefusedBeforePermission,
  packagedSdkReadSucceeded: false,
  fixtureObservedExpectedRefusal: true,
  workerRetired: true,
  directNativeJobReplyReceived: true,
  appleEventSendLinked: false,
  appleEventSendAttempts: nativeReplies[0].sendAttemptsTrapped,
  permissionPromptRequested: nativeReplies[0].askUserIfNeeded,
  privateWorkspaceRemoved: true,
  foregroundChanged: false,
  finderSelectionRead: false,
  clipboardAccessed: false,
  packagePins: Object.fromEntries(pins),
}
writeFileSync(join(root, 'finder-sdk-permission-receipt.json'), `${JSON.stringify(summary, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
