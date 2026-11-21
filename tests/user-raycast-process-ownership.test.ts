import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import test from 'node:test'

for (const [name, fixture, count] of [
  ['public build ownership rejects reused actors and preserves failed cleanup custody', 'user-raycast-process-ownership.mjs', 20],
  ['Git and compiler cleanup retains roots and routes helper cancellation through its owner', 'user-raycast-process-integration.mjs', 6],
] as const) test(name, { timeout: 20_000 }, async t => {
  const env = Object.fromEntries(['HOME', 'TMPDIR', 'LANG', 'LC_ALL', 'TZ'].flatMap(key => process.env[key] === undefined ? [] : [[key, process.env[key]!]]))
  const { stdout } = await promisify(execFile)(process.execPath,
    ['--experimental-vm-modules', '--test', '--test-concurrency=4', '--test-reporter=tap', fileURLToPath(new URL(`./fixtures/${fixture}`, import.meta.url))],
    { timeout: 15_000, maxBuffer: 512 * 1024, env: { ...env, NODE_DISABLE_COMPILE_CACHE: '1' } })
  assert.match(stdout, new RegExp(`^# tests ${count}$`, 'm'))
  assert.match(stdout, new RegExp(`^# pass ${count}$`, 'm'))
  assert.match(stdout, /^# fail 0$/m)
  assert.match(stdout, /^# cancelled 0$/m)
  assert.match(stdout, /^# skipped 0$/m)
  t.diagnostic(stdout)
})
