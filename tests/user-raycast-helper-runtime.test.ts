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

const require = createRequire(import.meta.url)
const esbuild = require('esbuild')
const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner = { webContentsId: 17 }
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function processExists(pid: number): boolean {
  try { process.kill(pid, 0); return true }
  catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return false; throw error }
}

async function waitForGone(pid: number, group = false, timeout = 5000): Promise<void> {
  const target = group ? -pid : pid, deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try { process.kill(target, 0) }
    catch (error) { if ((error as NodeJS.ErrnoException).code === 'ESRCH') return; throw error }
    await delay(10)
  }
  assert.fail(`Owned ${group ? 'process group' : 'process'} ${pid} is still running`)
}

async function waitUntil(predicate: () => boolean, label: string, timeout = 5000): Promise<void> {
  const deadline = Date.now() + timeout
  while (!predicate() && Date.now() < deadline) await delay(10)
  assert.ok(predicate(), `Timed out waiting for ${label}`)
}

test('selected helpers execute with reviewed mode, preserve failures and stop on cancellation', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-helper-runtime-'))
  const runtime = join(root, 'host'), source = join(root, 'source'), assets = join(source, 'assets')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = [], groups = new Set<number>(), helperPids = new Set<number>()
  let manager!: UserRaycastManager
  const deny = async (..._args: unknown[]) => { throw Error('Native effects prohibited') }
  manager = new UserRaycastManager({
    install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_owner, message) => { if (manager.childPid) groups.add(manager.childPid); messages.push(message) },
    onError: (_owner, error) => errors.push(error.message),
    copyText: deny, openWebURL: deny, showInFinder: deny, openFile: deny, openApplication: deny, trashPaths: deny,
  })
  t.after(async () => {
    let closeError: unknown
    let allGone = false
    try {
      try { await manager.close() } catch (error) { closeError = error }
      const survivors = [...groups].filter(pid => processExists(-pid))
      if (survivors.length) for (const pid of survivors) { try { process.kill(-pid, 'SIGKILL') } catch {} }
      const liveHelpers = [...helperPids].filter(processExists)
      if (liveHelpers.length) for (const pid of liveHelpers) { try { process.kill(pid, 'SIGKILL') } catch {} }
      for (const pid of groups) await waitForGone(pid, true)
      for (const pid of helperPids) await waitForGone(pid)
      allGone = ![...groups].some(pid => processExists(-pid)) && ![...helperPids].some(processExists)
      t.diagnostic(`Owned manager groups: ${[...groups].join(', ')}; helper PIDs: ${[...helperPids].join(', ')}`)
      assert.equal(closeError, undefined, 'Normal manager cleanup must succeed')
      assert.deepEqual(survivors, [], 'Normal cleanup stops every owned manager process group without escalation')
      assert.equal(allGone, true, 'Every owned group and helper exits')
    } finally {
      esbuild.stop()
      if (allGone) rmSync(root, { recursive: true, force: true })
    }
  })

  await buildUserRaycast(runtime)
  mkdirSync(assets, { recursive: true, mode: 0o700 })
  const proof = join(root, 'helper-result.json'), helperPath = join(assets, 'helper.js')
  const extension = 'selected-helper-runtime'
  const writeManifest = (version: string): void => writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extension, title: 'Selected Helper Runtime', version, commands: [{ name: 'run', title: 'Run', mode: 'no-view' }] }))
  const helperSource = `#!${process.execPath}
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

  const start = async (): Promise<number> => {
    const opening = manager.start(owner)
    const pid = manager.childPid
    assert.ok(pid, 'Manager starts an owned child process group')
    groups.add(pid)
    await opening
    return pid
  }
  const outcomeFrom = (offset: number) => messages.slice(offset).find(message => message.type === 'outcome' && message.eventId === 'run')

  let offset = messages.length
  const successGroup = await start()
  await waitUntil(() => !!outcomeFrom(offset) || errors.length > 0, 'successful helper outcome')
  assert.equal(outcomeFrom(offset)?.succeeded, true, JSON.stringify({ errors, messages: messages.slice(offset) }))
  const successProof = JSON.parse(readFileSync(proof, 'utf8')) as { argument: string; input: string; pid: number; ppid: number; mode: number }
  helperPids.add(successProof.pid)
  assert.deepEqual(successProof, { argument: unicodeArgument, input: unicodeInput, pid: successProof.pid, ppid: successGroup, mode: 0o700 })
  assert.equal(successProof.ppid, successGroup, 'The selected helper is a child of the actual manager process')
  assert.notEqual(successProof.pid, successProof.ppid)
  t.diagnostic(JSON.stringify({ helperRoundTrip: successProof }))
  await manager.close()
  await waitForGone(successProof.pid)
  await waitForGone(successGroup, true)

  writeManifest('2.0.0'); writeCommand('failure'); writeHelper(helperSource)
  const failedCandidate = install.prepare(source)
  assert.notEqual(failedCandidate.digest, selected.digest)
  install.approve(failedCandidate.digest); install.enable()
  rmSync(proof, { force: true })
  offset = messages.length
  const failureGroup = await start()
  await waitUntil(() => !!outcomeFrom(offset) || errors.length > 0, 'failed helper outcome')
  assert.equal(outcomeFrom(offset)?.succeeded, false, JSON.stringify({ errors, messages: messages.slice(offset) }))
  assert.match(outcomeFrom(offset)?.message ?? '', /Helper exited with status 23/)
  const failureProof = JSON.parse(readFileSync(proof, 'utf8')) as { pid: number; ppid: number; mode: number }
  helperPids.add(failureProof.pid)
  assert.equal(failureProof.ppid, failureGroup)
  assert.equal(failureProof.mode, 0o700)
  assert.equal(install.status().digest, failedCandidate.digest)
  assert.equal(install.status().installed, true)
  assert.equal(install.status().enabled, true)
  assert.equal(statSync(join(root, 'installed', 'current', 'assets', 'helper.js')).mode & 0o777, 0o700)
  assert.equal(install.previousIdentity()?.candidate.digest, selected.digest)
  assert.deepEqual(readFileSync(statePath), privateState)
  await manager.close()
  await waitForGone(failureProof.pid)
  await waitForGone(failureGroup, true)

  const pidJournal = join(root, 'pending-helper.json'), heartbeat = join(root, 'pending-helper-heartbeat.txt')
  const pendingHelper = `#!${process.execPath}
const fs = require('node:fs');
fs.writeFileSync(process.argv[2], JSON.stringify({ pid: process.pid, ppid: process.ppid }));
let writes = 0;
setInterval(() => { if (writes < 80) { fs.appendFileSync(process.argv[3], '.'); writes++; } }, 20);
`
  writeManifest('3.0.0')
  writeFileSync(join(source, 'run.js'), `
    const path = require('node:path');
    const { execFile } = require('node:child_process');
    const { environment } = require('@raycast/api');
    exports.default = async () => {
      const child = execFile(path.join(environment.assetsPath, 'helper.js'), [${JSON.stringify(pidJournal)}, ${JSON.stringify(heartbeat)}], { timeout: 12000, maxBuffer: 4096 });
      child.on('error', () => {});
      return new Promise(() => {});
    };
  `)
  writeHelper(pendingHelper)
  const pendingCandidate = install.prepare(source)
  install.approve(pendingCandidate.digest); install.enable()
  offset = messages.length
  const pendingGroup = await start()
  await waitUntil(() => existsSync(pidJournal) && existsSync(heartbeat) && readFileSync(heartbeat).length >= 2, 'pending helper heartbeat')
  const pendingProof = JSON.parse(readFileSync(pidJournal, 'utf8')) as { pid: number; ppid: number }
  helperPids.add(pendingProof.pid)
  assert.equal(pendingProof.ppid, pendingGroup, 'The pending helper shares the owned manager parent')
  assert.deepEqual(readFileSync(statePath), privateState)
  await manager.close()
  await waitForGone(pendingProof.pid)
  await waitForGone(pendingGroup, true)
  const heartbeatAfterClose = readFileSync(heartbeat)
  await delay(80)
  assert.deepEqual(readFileSync(heartbeat), heartbeatAfterClose, 'A cancelled helper cannot write after its process group closes')
  assert.deepEqual(readFileSync(statePath), privateState, 'Cancellation preserves private state')
  assert.equal(existsSync(proof), true)
  assert.deepEqual(errors, [], 'Expected helper failure is reported as a command outcome, not a manager/native error')
})
