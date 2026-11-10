import assert from 'node:assert/strict'
import { test } from 'node:test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync } from 'node:fs'
import { lstat, mkdtemp, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import { createInterface } from 'node:readline'
import { stopChildProcess } from '../scripts/process-cleanup.mjs'
// @ts-expect-error The verification script exposes these observation helpers to proof tests.
import { observeOwnedChild, watchTrackedChild } from '../scripts/trusted-raycast-process.mjs'
import { hasOwnedChildRetired, spawnOwnedChild } from '../src/user-raycast-process.ts'

for (const signal of ['SIGINT', 'SIGTERM'] as const) test(`${signal} drains the detached consumer command and removes its credential copy`, { skip: process.platform !== 'darwin' }, async t => {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'consumer-interrupt-test-')))
  const identity = await lstat(root)
  const home = join(root, 'source'), temporary = join(root, 'temporary'), receipt = join(root, 'proof.json')
  const credential = 'NON_SECRET_TEST_FIXTURE=1\n'
  await mkdir(home); await mkdir(temporary)
  await writeFile(join(home, '.env'), credential, { mode: 0o600 })
  const child = spawnOwnedChild(process.execPath, ['scripts/test-search-index-consumer.mjs', receipt, '--interrupt-control'], {
    env: { ...process.env, DSH_HOME: home, TMPDIR: temporary }, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  })
  const retire = watchTrackedChild(child)
  const lines = createInterface({ input: child.stdout })
  let observedControl = false, stderr = ''
  child.stderr.on('data', chunk => { stderr += chunk })
  const completion = new Promise<{ code: number | null, signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject); child.once('close', (code, signal) => resolve({ code, signal }))
  })
  const deadline = Promise.withResolvers<never>()
  const timer = setTimeout(() => deadline.reject(new Error('Interrupt control timed out')), 15000)
  try {
    const [line] = await Promise.race([
      once(lines, 'line'),
      completion.then(() => { throw new Error('Interrupt control exited before announcing its child') }),
      deadline.promise,
    ])
    const phase = JSON.parse(line)
    assert.equal(phase.phase, 'interrupt-control')
    assert.ok(Number.isSafeInteger(phase.pid) && phase.pid > 1 && phase.pid !== child.pid)
    assert.equal(dirname(phase.fixture), temporary)
    assert.match(basename(phase.fixture), /^tockteam-index-consumer-/u)
    assert.deepEqual(await readdir(temporary), [basename(phase.fixture)])
    assert.equal(await readFile(join(phase.fixture, 'home', '.env'), 'utf8'), credential)
    await observeOwnedChild(child)
    assert.equal(child.exitCode, null)
    assert.equal(child.signalCode, null)
    observedControl = true
    assert.equal(child.kill(signal), true)
    const result = await Promise.race([completion, deadline.promise])
    assert.deepEqual(result, { code: 1, signal: null }, stderr)
    const proof = JSON.parse(await readFile(receipt, 'utf8'))
    assert.equal(proof.accepted, false)
    assert.equal(proof.credentialCopyRemoved, true)
    assert.equal(proof.emergencyCleanup, false)
    assert.equal(existsSync(join(phase.fixture, 'home')), false)
    assert.deepEqual(proof.roots, [{ label: phase.phase, pid: phase.pid, retired: true }], 'The original detached helper must publish its retirement')
    t.diagnostic(`Retired offline consumer helper: ${phase.pid}`)
  } finally {
    clearTimeout(timer); lines.close()
    await retire()
    assert.ok(hasOwnedChildRetired(child, { group: true }), 'The original interrupt control wrapper must retire')
    t.diagnostic(`Retired offline consumer wrapper: ${child.pid}`)
    if (observedControl) {
      const current = await lstat(root)
      assert.ok(current.isDirectory() && current.dev === identity.dev && current.ino === identity.ino)
      await rm(root, { recursive: true })
      t.diagnostic(`Removed owned offline consumer fixture: ${root}`)
    } else {
      t.diagnostic(`Preserved unverified offline consumer fixture: ${root}`)
    }
  }
})

// Opt-in: uses the configured credential, fresh packages, and two real model tasks.
test('a signal during successful consumer finalization cannot publish acceptance', {
  skip: process.platform !== 'darwin' || process.env.TOCKTEAM_INDEX_CONSUMER_MODEL !== '1',
}, async () => {
  const root = await mkdtemp(join(tmpdir(), 'consumer-finalization-test-'))
  const preload = join(root, 'interrupt.mjs'), receipt = join(root, 'proof.json')
  await writeFile(preload, `
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { setTimeout as delay } from 'node:timers/promises'
const remove = fs.promises.rm
let interrupted = false
fs.promises.rm = async function (path, options) {
  if (!interrupted && String(path).includes('/tockteam-index-consumer-') && String(path).endsWith('/home')) {
    interrupted = true
    process.kill(process.pid, 'SIGTERM')
    await delay(50)
  }
  return remove(path, options)
}
syncBuiltinESMExports()
`)
  const child = spawn(process.execPath, ['--import', preload, 'scripts/test-search-index-consumer.mjs', receipt], { detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let stdout = '', timer: ReturnType<typeof setTimeout> | undefined
  child.stdout.on('data', chunk => { stdout += chunk }); child.stderr.resume()
  try {
    const outcome = await Promise.race([
      new Promise(resolve => { child.once('error', error => resolve({ error })); child.once('close', (code, signal) => resolve({ code, signal })) }),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Consumer finalization control timed out')), 360000) }),
    ])
    assert.deepEqual(outcome, { code: 1, signal: null })
    const proof = JSON.parse(await readFile(receipt, 'utf8'))
    assert.equal(proof.accepted, false)
    assert.equal(proof.failure, 'Consumer interrupted')
    assert.equal(proof.calls.length, 2, 'Both real model tasks must pass before this signal')
    assert.equal(proof.credentialCopyRemoved, true)
    assert.equal(proof.fixtureRemoved, true)
    assert.equal(proof.emergencyCleanup, false)
    assert.equal(JSON.parse(stdout.trim().split('\n').at(-1)!).accepted, false)
  } finally { clearTimeout(timer); await stopChildProcess(child, 20000); await rm(root, { recursive: true, force: true }) }
})
