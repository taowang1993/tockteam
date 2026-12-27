import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
import { nodeFixtureHeader } from './fixtures/user-raycast-node-script.ts'

const require = createRequire(import.meta.url)
const esbuild = require('esbuild')
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner = { webContentsId: 17 }
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function waitUntil(predicate: () => boolean, label: string, timeout = 5000): Promise<void> {
  const deadline = Date.now() + timeout
  while (!predicate() && Date.now() < deadline) await delay(10)
  assert.ok(predicate(), `Timed out waiting for ${label}`)
}

test('selected helpers execute with reviewed mode, preserve failures and stop on cancellation', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-runtime-'))
  const runtime = join(root, 'host'), source = join(root, 'source'), assets = join(source, 'assets')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = []
  const children = observeSpawnedChildren(t), sessions: CapturedChildRetirement[] = []
  let launchAttempts = 0
  const deny = async (..._args: unknown[]) => { throw Error('Native effects prohibited') }
  const manager = new UserRaycastManager({
    install, runtime, nodePath: process.execPath, artifact,
    onSession: () => { sessions.push(children.capture(manager.childPid)) },
    onMessage: (_owner, message) => messages.push(message),
    onError: (_owner, error) => errors.push(error.message),
    copyText: deny, openWebURL: deny, showInFinder: deny, openFile: deny, openApplication: deny, trashPaths: deny,
  })
  t.after(async () => {
    try {
      await manager.close()
      assert.equal(sessions.length, launchAttempts, 'Every Manager launch needs its original child receipt')
      for (const session of sessions) {
        session.assertRetired()
        t.diagnostic(`Retired original selected helper command child: ${session.pid}`)
      }
      assert.equal(manager.childPid, undefined)
    } finally {
      esbuild.stop()
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
  })

  await buildUserRaycast(runtime)
  mkdirSync(assets, { recursive: true, mode: 0o700 })
  const proof = join(root, 'helper-result.json'), helperPath = join(assets, 'helper.js')
  const extension = 'selected-helper-runtime'
  const writeManifest = (version: string): void => writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extension, title: 'Selected Helper Runtime', version, commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
  const helperSource = `${nodeFixtureHeader()}
const fs = require('node:fs');
const chunks = [];
process.stdin.on('data', chunk => chunks.push(chunk));
process.stdin.on('end', () => {
  const result = { argument: process.argv[3], input: Buffer.concat(chunks).toString('utf8'), pid: process.pid, ppid: process.ppid, mode: fs.statSync(__filename).mode & 0o777 };
  fs.writeFileSync(process.argv[2], JSON.stringify(result));
  if (process.argv[4] === 'failure') { process.exitCode = 23; return; }
  process.stdout.write(JSON.stringify(result));
});
`
  const unicodeArgument = 'café 李 🙂', unicodeInput = 'stdin: 雪だるま ☃️'
  const writeCommand = (behavior: 'success' | 'failure'): void => writeFileSync(join(source, 'run.js'), `
    const path = require('node:path');
    const { execFileSync } = require('node:child_process');
    const { environment } = require('@raycast/api');
    exports.default = async () => {
      const executable = path.join(environment.assetsPath, 'helper.js');
      let output;
      try { output = execFileSync(executable, [${JSON.stringify(proof)}, ${JSON.stringify(unicodeArgument)}, ${JSON.stringify(behavior)}], {
        input: ${JSON.stringify(unicodeInput)}, encoding: 'utf8', timeout: 4000, maxBuffer: 4096
      }); } catch (error) { throw Error('Helper exited with status ' + error.status); }
      const result = JSON.parse(output);
      if (result.argument !== ${JSON.stringify(unicodeArgument)} || result.input !== ${JSON.stringify(unicodeInput)}) throw Error('Helper round trip changed input');
    };
  `)
  const writeHelper = (contents: string): void => { writeFileSync(helperPath, contents); chmodSync(helperPath, 0o700) }
  writeManifest('1.0.0'); writeCommand('success'); writeHelper(helperSource)
  const selected = install.prepare(source)
  assert.equal(existsSync(proof), false, 'Preparation does not run the selected helper')
  install.approve(selected.digest)
  assert.equal(existsSync(proof), false, 'Approval does not run the selected helper')
  install.enable()
  assert.equal(existsSync(proof), false, 'Enablement does not run the selected helper')
  const statePath = install.statePath(extension), privateState = Buffer.from('{"preserved":"helper-runtime-state"}')
  writeFileSync(statePath, privateState, { mode: 0o600 })
  chmodSync(statePath, 0o600)

  const start = async (): Promise<CapturedChildRetirement> => {
    launchAttempts++
    await manager.start(owner)
    assert.equal(sessions.length, launchAttempts)
    return sessions.at(-1)!
  }
  const outcomeFrom = (offset: number) => messages.slice(offset).find(message => message.type === 'outcome' && message.eventId === 'run')

  let offset = messages.length
  const success = await start()
  await waitUntil(() => !!outcomeFrom(offset) || errors.length > 0, 'successful helper outcome')
  assert.equal(outcomeFrom(offset)?.succeeded, true, JSON.stringify({ errors, messages: messages.slice(offset) }))
  const successProof = JSON.parse(readFileSync(proof, 'utf8')) as { argument: string; input: string; pid: number; ppid: number; mode: number }
  assert.deepEqual(successProof, { argument: unicodeArgument, input: unicodeInput, pid: successProof.pid, ppid: success.pid, mode: 0o700 })
  assert.notEqual(successProof.pid, successProof.ppid)
  t.diagnostic(JSON.stringify({ helperRoundTrip: successProof }))
  await manager.close()
  success.assertRetired()

  writeManifest('2.0.0'); writeCommand('failure'); writeHelper(helperSource)
  const failedCandidate = install.prepare(source)
  assert.notEqual(failedCandidate.digest, selected.digest)
  install.approve(failedCandidate.digest); install.enable()
  rmSync(proof, { force: true })
  offset = messages.length
  const failure = await start()
  await waitUntil(() => !!outcomeFrom(offset) || errors.length > 0, 'failed helper outcome')
  assert.equal(outcomeFrom(offset)?.succeeded, false, JSON.stringify({ errors, messages: messages.slice(offset) }))
  assert.match(outcomeFrom(offset)?.message ?? '', /Helper exited with status 23/)
  const failureProof = JSON.parse(readFileSync(proof, 'utf8')) as { pid: number; ppid: number; mode: number }
  assert.equal(failureProof.ppid, failure.pid)
  assert.equal(failureProof.mode, 0o700)
  assert.equal(install.status().digest, failedCandidate.digest)
  assert.equal(install.status().installed, true)
  assert.equal(install.status().enabled, true)
  assert.equal(statSync(join(root, 'installed', 'current', 'assets', 'helper.js')).mode & 0o777, 0o700)
  assert.equal(install.previousIdentity()?.candidate.digest, selected.digest)
  assert.deepEqual(readFileSync(statePath), privateState)
  await manager.close()
  failure.assertRetired()

  const pidJournal = join(root, 'pending-helper.json'), heartbeat = join(root, 'pending-helper-heartbeat.txt')
  const shutdown = join(root, 'pending-helper-stopped.json')
  const pendingHelper = `${nodeFixtureHeader()}
const fs = require('node:fs');
const [ready, heartbeat, shutdown] = process.argv.slice(2);
const owner = { pid: process.pid, ppid: process.ppid };
let writes = 0;
const timer = setInterval(() => { if (writes < 80) { fs.appendFileSync(heartbeat, '.'); writes++; } }, 20);
process.once('SIGTERM', () => {
  clearInterval(timer);
  fs.writeFileSync(shutdown, JSON.stringify({ ...owner, signal: 'SIGTERM', bytes: fs.statSync(heartbeat).size }), { flag: 'wx' });
  process.exit(0);
});
fs.writeFileSync(ready, JSON.stringify(owner), { flag: 'wx' });
`
  writeManifest('3.0.0')
  writeFileSync(join(source, 'run.js'), `
    const path = require('node:path');
    const { execFile } = require('node:child_process');
    const { environment } = require('@raycast/api');
    exports.default = async () => {
      const child = execFile(path.join(environment.assetsPath, 'helper.js'), ${JSON.stringify([pidJournal, heartbeat, shutdown])}, { timeout: 12000, maxBuffer: 4096 });
      child.on('error', () => {});
      return new Promise(() => {});
    };
  `)
  writeHelper(pendingHelper)
  const pendingCandidate = install.prepare(source)
  install.approve(pendingCandidate.digest); install.enable()
  offset = messages.length
  const pending = await start()
  await waitUntil(() => existsSync(pidJournal) && existsSync(heartbeat) && readFileSync(heartbeat).length >= 2, 'pending helper heartbeat')
  const pendingProof = JSON.parse(readFileSync(pidJournal, 'utf8')) as { pid: number; ppid: number }
  assert.equal(pendingProof.ppid, pending.pid, 'The pending helper belongs to the original manager child')
  assert.ok(Number.isSafeInteger(pendingProof.pid) && pendingProof.pid > 1 && pendingProof.pid !== pending.pid)
  pending.assertRunning()
  assert.deepEqual(readFileSync(statePath), privateState)
  await manager.close()
  pending.assertRetired()
  assert.ok(existsSync(shutdown), 'The original pending helper acknowledges its shutdown')
  const stopped: unknown = JSON.parse(readFileSync(shutdown, 'utf8'))
  const heartbeatAfterClose = readFileSync(heartbeat)
  assert.deepEqual(stopped, { ...pendingProof, signal: 'SIGTERM', bytes: heartbeatAfterClose.length })
  t.diagnostic(`Observed selected helper shutdown: ${pendingProof.pid}`)
  await delay(80)
  assert.deepEqual(readFileSync(heartbeat), heartbeatAfterClose, 'A cancelled helper cannot write after its process group closes')
  assert.deepEqual(readFileSync(statePath), privateState, 'Cancellation preserves private state')
  assert.equal(existsSync(proof), true)
  assert.deepEqual(errors, [], 'Expected helper failure is reported as a command outcome, not a manager/native error')
})
