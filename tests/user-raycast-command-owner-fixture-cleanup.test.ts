import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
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
  const child = spawn(process.execPath, ['--test', script], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: childEnv,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  safeToRemove = false
  let stdout = '', stderr = ''
  child.stdout.on('data', value => { stdout += value.toString() })
  child.stderr.on('data', value => { stderr += value.toString() })
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  const deadline = setTimeout(() => { void stopChildProcess(child).catch(() => {}) }, 20_000)
  try {
    const result = await closed
    assert.match(stdout, /an early setup error stays observable/)
    assert.match(stdout, /a later setup error stays observable/)
    assert.equal(result.code, 0, `Fixture setup cleanup failed: ${stdout}\n${stderr}`)
    assert.equal(result.signal, null)
  } finally {
    clearTimeout(deadline)
    await stopChildProcess(child)
    safeToRemove = true
  }
})
