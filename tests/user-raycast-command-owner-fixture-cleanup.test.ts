import assert from 'node:assert/strict'
import { spawn, type ChildProcessByStdio } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Readable } from 'node:stream'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
// @ts-expect-error The proof-runner observation helpers are implemented in JavaScript.
import { hasOwnedChildRetired, spawnOwnedChild, watchTrackedChild } from '../scripts/trusted-raycast-process.mjs'
import { stopChildProcess } from '../scripts/process-cleanup.mjs'

test('command-owner fixtures remove private roots when setup fails', { timeout: 25_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-fixture-cleanup-'))
  let safeToRemove = true
  t.after(() => { if (safeToRemove) rmSync(root, { recursive: true, force: true }) })
  const temporary = join(root, 'tmp')
  mkdirSync(temporary)
  const script = join(root, 'setup-failures.test.mjs')
  const fixture = new URL('./fixtures/user-raycast-command-owner.ts', import.meta.url).href
  writeFileSync(script, `import assert from 'node:assert/strict';
import {test,after} from 'node:test';
import {readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {commandOwnerFixture} from ${JSON.stringify(fixture)};
test('an early setup error stays observable',async t=>{
 await assert.rejects(commandOwnerFixture(t,'exports.default=()=>null','view',{},'cleanup-fixture',{assets:{'../invalid':'never written'}}),{code:'ERR_ASSERTION'});
});
test('a later setup error stays observable',async t=>{
 await assert.rejects(commandOwnerFixture(t,'exports.default=()=>null','view',{},'cleanup-fixture',{oauthRegistrations:()=>{throw Error('Controlled setup failure')}}),/Controlled setup failure/);
});
after(()=>assert.deepEqual(readdirSync(tmpdir()).filter(name=>name.startsWith('tockteam-command-owner-')),[],'Setup errors must retire private fixture roots'));
`)
  const childEnv: NodeJS.ProcessEnv = { ...process.env, TMPDIR: temporary, TEMP: temporary, TMP: temporary }
  delete childEnv.NODE_TEST_CONTEXT
  const child: ChildProcessByStdio<null, Readable, Readable> = process.platform === 'win32'
    ? spawn(process.execPath, ['--test', script], {
      cwd: fileURLToPath(new URL('..', import.meta.url)), env: childEnv, detached: false, stdio: ['ignore', 'pipe', 'pipe'],
    })
    : spawnOwnedChild(process.execPath, ['--test', script], {
      cwd: fileURLToPath(new URL('..', import.meta.url)), env: childEnv, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    })
  const retire = process.platform === 'win32' ? undefined : watchTrackedChild(child)
  const cleanup = async () => {
    if (retire) {
      await retire(5000)
      assert.ok(hasOwnedChildRetired(child, { group: true }))
    } else {
      await stopChildProcess(child, 5000, 1000)
    }
  }
  safeToRemove = false
  let stdout = '', stderr = ''
  child.stdout.on('data', value => { stdout += value.toString() })
  child.stderr.on('data', value => { stderr += value.toString() })
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  const deadline = setTimeout(() => { void cleanup().catch(() => {}) }, 20_000)
  try {
    const result = await closed
    await cleanup()
    assert.match(stdout, /an early setup error stays observable/)
    assert.match(stdout, /a later setup error stays observable/)
    assert.equal(result.code, 0, `Fixture setup cleanup failed: ${stdout}\n${stderr}`)
    assert.equal(result.signal, null)
  } finally {
    clearTimeout(deadline)
    await cleanup()
    safeToRemove = true
  }
})
