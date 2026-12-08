import assert from 'node:assert/strict'
import childProcess, { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { UserRaycastInstall } from './source/src/user-raycast-install.ts'
import { UserRaycastManager } from './source/src/user-raycast-manager.ts'
import { createUserRaycastApplicationHelper } from './source/src/user-raycast-application-helper.ts'
import { createUserRaycastSelectedTextReader } from './source/src/user-raycast-selected-text.ts'
import { hasOwnedChildRetired, spawnOwnedChild, trackOwnedChild, watchTrackedChild } from './source/scripts/trusted-raycast-process.mjs'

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
const profile = '/private/var/tmp/tockteam-bundled-review.noindex-vC8Tj4/direct-runtime-check/bundled-worker-no-network.sb'
const sandbox = '/usr/bin/sandbox-exec'
const sha = bytes => hash('sha256', bytes)
const pins = [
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
execFileSync('/usr/bin/codesign', ['--verify', '--strict', helperPath], { timeout: 5000, stdio: 'pipe' })
checkNoSecurityAgent()

const caseRoot = join(scratch, 'command')
const source = join(caseRoot, 'source')
mkdirSync(source, { recursive: true, mode: 0o700 })
const expectedMessage = 'macOS Accessibility permission is required for selected text'
const marker = 'Packaged SDK Received Accessibility Denial'
const manifest = JSON.stringify({ name: 'signed-selection-permission-fixture', title: 'Signed Selection Permission Fixture', type: 'module', commands: [{ name: 'run', mode: 'no-view' }] })
const fixtureScript = [
  "import assert from 'node:assert/strict';",
  "import * as api from '@raycast/api';",
  'export default async function Run() {',
  `  await assert.rejects(api.getSelectedText(), error => error instanceof Error && error.message.includes(${JSON.stringify(expectedMessage)}));`,
  `  await api.updateCommandMetadata({ subtitle: ${JSON.stringify(marker)} });`,
  '}',
].join('\n') + '\n'
writeFileSync(join(source, 'package.json'), manifest, { flag: 'wx', mode: 0o600 })
writeFileSync(join(source, 'run.js'), fixtureScript, { flag: 'wx', mode: 0o600 })
const install = new UserRaycastInstall(join(caseRoot, 'install'))
const candidate = install.prepare(source, 'run')
install.approve(candidate.digest)
install.enable()

const targetChild = spawnOwnedChild(process.execPath, ['--input-type=module', '-e', 'setTimeout(() => {}, 25000)'], { detached: true, stdio: 'ignore', cwd: root })
const stopTarget = watchTrackedChild(targetChild)
const target = Object.freeze({
  pid: targetChild.pid,
  startedAt: 1,
  bundleId: 'local.tockteam.signed-selection-sdk-fixture',
  path: join(caseRoot, 'Absent Selection Receiver.app'),
})
assert.ok(Number.isSafeInteger(target.pid) && target.pid > 1)
assert.equal(existsSync(target.path), false)
const transport = createUserRaycastApplicationHelper(helperPath)
const owner = Object.freeze({ webContentsId: 71 })
const nativeReplies = [], frames = [], errors = []
let effects = 0
let worker
let stopWorker
let permissionObserver
let observationError
const deny = () => { effects++; throw Error('App effects are blocked in the selection permission fixture') }

const reader = createUserRaycastSelectedTextReader({
  helperPath,
  query: deny,
  captureSelection: async (excludeProcessId, signal) => {
    assert.equal(excludeProcessId, process.pid)
    assert.equal(signal.aborted, false)
    return {
      target,
      async read(readSignal) {
        assert.equal(readSignal.aborted, false)
        assert.equal(existsSync(target.path), false)
        const reply = await transport.query({ kind: 'selected-text', target }, readSignal)
        nativeReplies.push(reply)
        assert.deepEqual(reply, { unavailable: 'permission' })
        return reply
      },
    }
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
      assert.deepEqual(request, { kind: 'text' })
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
  assert.equal(sha(readFileSync(join(directory, 'child.mjs'))), pins[3][1])
  assert.equal(sha(readFileSync(join(directory, 'api.mjs'))), pins[2][1])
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
  await manager.start(owner, undefined, candidate.digest)
  const deadline = Date.now() + 9000
  while (Date.now() < deadline && errors.length === 0 && !observationError
    && (!frames.some(message => message.type === 'outcome') || manager.childPid !== undefined)) await setTimeout(20)
  if (observationError) throw observationError
  assert.deepEqual(errors, [])
  assert.deepEqual(nativeReplies, [{ unavailable: 'permission' }])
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
    () => transport.close(),
    async () => { if (stopWorker) await stopWorker(1200) },
    () => stopTarget(700),
  ]) {
    try { await close() } catch (error) { errors.push(error) }
  }
  if (errors.length) throw new AggregateError(errors, 'Owned selection test cleanup failed')
}
assert.ok(worker && hasOwnedChildRetired(worker, { group: true }))
assert.ok(hasOwnedChildRetired(targetChild, { group: true }))
assert.equal(manager.childPid, undefined)
checkNoSecurityAgent()
verifyPins()
rmSync(caseRoot, { recursive: true, force: false })
assert.deepEqual(readdirSync(scratch), [])
const summary = {
  schema: 1,
  source: 'f0703077e582d129c77b35f0fbeb70d73e4dbdd4',
  clause: 81,
  permissionMessage: expectedMessage,
  syntheticRetainedTarget: true,
  actualSignedHelperRequests: nativeReplies.length,
  actualMacOsDenial: nativeReplies[0].unavailable,
  packagedSdkReadSucceeded: false,
  fixtureObservedExpectedRefusal: true,
  workerRetired: true,
  nativeTransportClosed: true,
  targetFixtureRetired: true,
  privateWorkspaceRemoved: true,
  foregroundChanged: false,
  userSelectionRead: false,
  clipboardAccessed: false,
  packagePins: Object.fromEntries(pins),
}
writeFileSync(join(root, 'sdk-permission-receipt.json'), `${JSON.stringify(summary, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
