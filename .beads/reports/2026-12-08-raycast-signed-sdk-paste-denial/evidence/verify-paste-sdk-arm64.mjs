import assert from 'node:assert/strict'
import childProcess, { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { basename, dirname, join } from 'node:path'
import { setTimeout } from 'node:timers/promises'
import { UserRaycastInstall } from './source/src/user-raycast-install.ts'
import { UserRaycastManager } from './source/src/user-raycast-manager.ts'
import { pastePreparedUserRaycastClipboard } from './source/src/user-raycast-paste.ts'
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
const resources = '/private/var/tmp/tockteam-mac-replacement-proof.noindex-lppLh6/candidate/TockTeam Desktop.app/Contents/Resources'
const runtime = join(resources, 'app.asar.unpacked/dist/user-raycast')
const artifact = join(resources, 'app.asar.unpacked/dist/trusted-raycast/artifact.tar')
const helperPath = join(runtime, 'applications-helper')
const clipboardAddon = join(runtime, 'clipboard-native.node')
const nodePath = join(resources, 'node-runtime/bin/node')
const profile = '/private/var/tmp/tockteam-bundled-review.noindex-vC8Tj4/direct-runtime-check/bundled-worker-no-network.sb'
const sandbox = '/usr/bin/sandbox-exec'
const nativeProbe = join(root, 'paste-permission-probe')
const sha = bytes => hash('sha256', bytes)
const pins = new Map([
  [join(resources, 'app.asar'), 'e50ed650b89403d7c60fb5d44801cb3ae02e6d39a063ebc49699635d68d74c0c'],
  [nodePath, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'],
  [join(runtime, 'api.mjs'), '2fed8aae4ab04eae9cbdc9d382a3775791dc73f1ba1b49cff019cc0d2e9ec8af'],
  [join(runtime, 'child.mjs'), '7a07a9f75a603b106a74c346d135a104dda31650cf7971d041ee8d63d2e5c5b6'],
  [artifact, '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac'],
  [clipboardAddon, '9af0eea4a71847e0c03a9883e999971ccc6ff45d841f760af7d5ac7e82b104c8'],
  [profile, '5c358b8d847211333e7ba22df82d84f796b5f30a41a2682209a949d783adbd08'],
  [sandbox, 'abc5bb136d6b5cce8fa85d789f78e3326c51ca60cae637b2064adfb67a1dcd9a'],
  [nativeProbe, 'edd69f58bae9a15fbbe49442129e7952c016a01153ff595137adf82308cd4442'],
  [join(root, 'native-symbols.txt'), '78a8e63e4c7970199fd152c8f36fefa9bae4b24d51d60ec0488657da5670b011'],
  [join(root, 'native.stdout'), 'dc4e295b97283991979b2703794c39cda9fdcf7849da00f682762562af765813'],
  [join(root, 'native-terminal-state.txt'), '0bfbb40910cce0cb0fa799397fa6ed300e1409059f0db65c4e95ec6aef864300'],
  [join(root, 'source/src/user-raycast-paste-native.h'), '79da743aab21c85915b9e5b9c224999d655405be57e3c7e947725893672f52a4'],
  [join(root, 'source/src/user-raycast-paste.ts'), 'c51bca838ca1c67f4442e76493cf6573285acc8b74282e84ae76c9f46d40817c'],
])
function verifyPins() {
  for (const [path, expected] of pins) {
    assert.equal(realpathSync(path), path)
    assert.ok(lstatSync(path).isFile())
    assert.equal(sha(readFileSync(path)), expected, path)
  }
}
function checkNoSecurityAgent() {
  const commands = execFileSync('/bin/ps', ['-A', '-o', 'comm='], {encoding: 'utf8', timeout: 2500})
  assert.equal(commands.split('\n').some(command => basename(command.trim()) === 'SecurityAgent'), false)
}
verifyPins()
assert.equal(process.arch, 'arm64')
execFileSync('/usr/bin/codesign', ['--verify', '--strict', '--arch', 'arm64', clipboardAddon], {timeout: 5000, stdio: 'pipe'})
execFileSync('/usr/bin/codesign', ['--verify', '--strict', nativeProbe], {timeout: 5000, stdio: 'pipe'})
checkNoSecurityAgent()
assert.equal(readFileSync(join(root, 'native-retired-exit-code.txt'), 'utf8'), '0\n')
assert.match(readFileSync(join(root, 'native-terminal-state.txt'), 'utf8'), /"LastExitStatus" = 0;/u)
const observed = JSON.parse(readFileSync(join(root, 'native.stdout'), 'utf8'))
assert.equal(observed.parent, 1)
assert.equal(observed.uid, process.getuid())
assert.deepEqual([observed.accessibility, observed.eventPostAccess, observed.pastePermitted], [false, false, false])
const expectedMessage = 'macOS Accessibility permission is required for Paste'
assert.ok(readFileSync(join(root, 'source/src/user-raycast-paste-native.h'), 'utf8').includes('if (!permitted()) return failure(env, "' + expectedMessage + '");'))

const caseRoot = join(scratch, 'command')
const source = join(caseRoot, 'source')
mkdirSync(source, {recursive: true, mode: 0o700})
const content = 'Owned Paste Permission Check 李'
const manifest = JSON.stringify({name: 'signed-paste-permission-fixture', title: 'Signed Paste Permission Fixture', type: 'module', commands: [{name: 'run', mode: 'view'}]})
const fixtureScript = [
  "import React from 'react';",
  "import * as api from '@raycast/api';",
  'const el = React.createElement;',
  `const content = ${JSON.stringify(content)};`,
  'export default function Run() {',
  "  const clipboardAction = el(api.Action, {title: 'Clipboard Paste', onAction: async () => { await api.Clipboard.paste(content); await api.updateCommandMetadata({subtitle: 'Unexpected Clipboard Success'}); }});",
  "  const pasteAction = el(api.Action.Paste, {title: 'Paste Action', content, onPaste: () => api.updateCommandMetadata({subtitle: 'Unexpected Paste Callback'})});",
  "  return el(api.List, null, el(api.List.Item, {id: 'paste-fixture', title: 'Paste Permission Check', actions: el(api.ActionPanel, null, clipboardAction, pasteAction)}));",
  '}',
].join('\n') + '\n'
writeFileSync(join(source, 'package.json'), manifest, {flag: 'wx', mode: 0o600})
writeFileSync(join(source, 'run.js'), fixtureScript, {flag: 'wx', mode: 0o600})
const install = new UserRaycastInstall(join(caseRoot, 'install'))
const candidate = install.prepare(source, 'run')
install.approve(candidate.digest)
install.enable()
const owner = Object.freeze({webContentsId: 71})
const target = Object.freeze({
  pid: 2147483647, startedAt: 1, bundleId: 'local.tockteam.paste-permission-fixture',
  path: join(caseRoot, 'Absent Paste Receiver.app'),
})
assert.equal(existsSync(target.path), false)
const frames = [], errors = [], trace = [], outcomes = []
let effects = 0, sessionCaptures = 0, worker, stopWorker, observationError
function deny() {
  effects++
  throw Error('The Paste permission fixture bars every host effect')
}
const reader = createUserRaycastSelectedTextReader({
  helperPath,
  async query(request, signal) {
    assert.deepEqual(request, {kind: 'selection-target', excludeProcessId: process.pid})
    assert.equal(signal.aborted, false)
    trace.push('capture-test-target')
    return target
  },
})
const bridge = {
  pasteAbiVersion: 1,
  preparePasteTarget(wire) {
    assert.deepEqual(JSON.parse(wire), target)
    assert.equal(observed.pastePermitted, false)
    trace.push('apply-os-permission-refusal')
    throw Error(expectedMessage)
  },
  prepare: deny, write: deny, discard: deny, activatePasteTarget: deny, pasteTargetReady: deny,
  commitPaste: deny, discardPasteTarget: deny,
}
const manager = new UserRaycastManager({
  install, runtime, artifact, nodePath,
  clipboardRead: deny, writeClipboard: deny, copyText: deny, openWebURL: deny, openFile: deny,
  showInFinder: deny, trashPaths: deny, openApplication: deny, chooseFiles: deny, closeMainWindow: deny,
  pasteClipboardForSession(capturedOwner, mode, launchType) {
    assert.deepEqual([capturedOwner, mode, launchType], [owner, 'view', 'userInitiated'])
    sessionCaptures++
    const readTarget = reader.targetForSession(mode, launchType)
    return (activeOwner, request, current) => {
      assert.deepEqual(activeOwner, owner)
      assert.equal(current(), true)
      assert.deepEqual(request, {kind: 'copy', content: {text: content}, concealed: false})
      trace.push('forward-paste-request')
      return pastePreparedUserRaycastClipboard(request, readTarget, {
        isCurrent: current, hide: deny, bridge, prepareClipboard: deny,
      })
    }
  },
  onMessage(actualOwner, frame) { assert.deepEqual(actualOwner, owner); frames.push(frame) },
  onError(_actualOwner, error) { errors.push(String(error.message)) },
})

const originalSpawn = childProcess.spawn
childProcess.spawn = function isolateWorker(command, args, options) {
  if (command !== nodePath) return Reflect.apply(originalSpawn, this, arguments)
  assert.equal(worker, undefined)
  assert.equal(options.detached, true)
  assert.equal(!!options.shell, false)
  assert.deepEqual(options.stdio, ['pipe', 'pipe', 'pipe'])
  const directory = realpathSync(options.cwd)
  assert.equal(dirname(directory), scratch)
  assert.match(basename(directory), /^tockteam-user-raycast-[A-Za-z0-9]{6}$/u)
  assert.deepEqual(args, [join(directory, 'child.mjs')])
  assert.equal(sha(readFileSync(join(directory, 'child.mjs'))), pins.get(join(runtime, 'child.mjs')))
  assert.equal(sha(readFileSync(join(directory, 'api.mjs'))), pins.get(join(runtime, 'api.mjs')))
  assert.equal(sha(readFileSync(join(directory, 'source/run.js'))), sha(fixtureScript))
  assert.equal(sha(readFileSync(join(directory, 'source/package.json'))), sha(manifest))
  assert.equal(options.env.TOCKTEAM_USER_RAYCAST_MODE, 'view')
  assert.equal(options.env.TOCKTEAM_USER_RAYCAST_ID, candidate.extensionId)
  assert.equal(options.env.HOME, directory)
  worker = trackOwnedChild(originalSpawn.call(this, sandbox, ['-f', profile, command, ...args], options), {detached: true})
  stopWorker = watchTrackedChild(worker)
  return worker
}
syncBuiltinESMExports()
const supervisor = setInterval(() => {
  try { checkNoSecurityAgent() } catch (error) {
    observationError ??= error
    void manager.close().catch(() => {})
  }
}, 150)
supervisor.unref()
async function observe(predicate, after = 0) {
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) {
    if (observationError) throw observationError
    assert.deepEqual(errors, [])
    const frame = frames.slice(after).find(predicate)
    if (frame) return frame
    await setTimeout(20)
  }
  throw Error('The packaged Paste fixture did not emit the expected frame')
}
function projectedActions(rootNode) {
  const known = new Map()
  function walk(node) {
    if (!node || typeof node === 'string') return
    const {title, actionEventId} = node.props
    if (actionEventId) known.set(title, actionEventId)
    for (const child of node.children) walk(child)
  }
  walk(rootNode)
  return known
}
try {
  await reader.capture()
  await manager.start(owner, undefined, candidate.digest)
  await observe(frame => frame.type === 'ready')
  for (const title of ['Clipboard Paste', 'Paste Action']) {
    const view = frames.findLast(frame => frame.type === 'ready' || frame.type === 'patch')
    const eventId = projectedActions(view.root).get(title)
    assert.ok(eventId, title)
    const nextFrame = frames.length
    await manager.send(owner, {sessionId: view.sessionId, revision: view.revision, eventId, kind: 'action'})
    const result = await observe(frame => frame.type === 'outcome' && frame.eventId === eventId, nextFrame)
    assert.equal(result.succeeded, false)
    assert.ok(String(result.message).includes(expectedMessage), title)
    outcomes.push({title, sdkOutcome: 'permission-denied', message: result.message})
  }
  assert.equal(sessionCaptures, 1)
  assert.equal(effects, 0)
  assert.deepEqual(trace, ['capture-test-target', 'forward-paste-request', 'apply-os-permission-refusal', 'forward-paste-request', 'apply-os-permission-refusal'])
  assert.equal(frames.some(frame => frame.type === 'metadata' && ['Unexpected Clipboard Success','Unexpected Paste Callback'].includes(frame.subtitle)), false)
} finally {
  clearInterval(supervisor)
  childProcess.spawn = originalSpawn
  syncBuiltinESMExports()
  const cleanupErrors = []
  for (const close of [() => manager.close(), () => reader.close(), async () => { if (stopWorker) await stopWorker(1200) }]) {
    try { await close() } catch (error) { cleanupErrors.push(error) }
  }
  if (cleanupErrors.length) throw new AggregateError(cleanupErrors, 'Owned Paste fixture cleanup failed')
}
assert.ok(worker && hasOwnedChildRetired(worker, {group: true}))
assert.equal(manager.childPid, undefined)
checkNoSecurityAgent()
verifyPins()
rmSync(caseRoot, {recursive: true, force: false})
assert.deepEqual(readdirSync(scratch), [])
const receipt = {
  schema: 1,
  source: 'f0703077e582d129c77b35f0fbeb70d73e4dbdd4',
  clause: 81,
  hostPermissionObservation: {accessibility: observed.accessibility, eventPostAccess: observed.eventPostAccess, pastePermitted: observed.pastePermitted},
  permissionMessage: expectedMessage,
  outputs: outcomes,
  targetFixture: 'stale-and-absent',
  productionControllerTrace: trace,
  prepareClipboardCalls: 0,
  clipboardPublications: 0,
  keyDispatches: 0,
  successCallbacks: 0,
  signedAddonUsedForPermissions: false,
  workerRetired: true,
  privateWorkspaceRemoved: true,
  pins: Object.fromEntries(pins),
}
writeFileSync(join(root, 'paste-sdk-permission-receipt.json'), JSON.stringify(receipt, null, 2) + '\n', {flag: 'wx', mode: 0o600})
