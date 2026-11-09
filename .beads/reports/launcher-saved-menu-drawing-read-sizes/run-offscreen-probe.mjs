import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import fs from 'node:fs'
import { dirname, join } from 'node:path'
import { spawnOwnedChild, stopOwnedChild, hasOwnedChildRetired } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'

const root = dirname(process.argv[1])
const binary = join(root, 'single-line-probe')
assert.equal(fs.realpathSync(root), root)
assert.deepEqual([fs.lstatSync(root).ino, fs.lstatSync(root).mode], [549322515, 0o40700])
assert.equal(fs.realpathSync(binary), binary)
const expected = process.argv[2]
assert.match(expected, /^[a-f0-9]{64}$/u)
const checkBinary = () => assert.equal(hash('sha256', fs.readFileSync(binary)), expected)
const environment = { HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', TMPDIR: root }
const security = () => assert.ok(!execFileSync('/bin/ps', ['-axo', 'comm='], { encoding: 'utf8', env: environment,
  maxBuffer: 1024 * 1024, timeout: 5000 }).split('\n').some(line => line.trim().split('/').at(-1) === 'SecurityAgent'), 'SecurityAgent appeared')
checkBinary()
security()
assert.ok(process.availableMemory() >= 4 * 1024 ** 3)
const child = spawnOwnedChild(binary, [], { cwd: root, env: environment, detached: true, stdio: ['ignore','pipe','pipe'] })
const closed = new Promise((resolve, reject) => {
  child.once('error', reject)
  child.once('close', (code, signal) => resolve({ code, signal }))
})
let abort
const aborted = new Promise((_, reject) => { abort = reject })
const stdout = [], stderr = []
let outputBytes = 0
for (const [stream, sink] of [[child.stdout, stdout], [child.stderr, stderr]]) stream.on('data', data => {
  outputBytes += data.length
  if (outputBytes > 256 * 1024) abort(Error('Probe output exceeds its bound'))
  else sink.push(data)
})
const timeout = setTimeout(() => abort(Error('Offscreen probe timed out')), 30000)
const watch = setInterval(() => { try { security() } catch (error) { abort(error) } }, 250)
let completion, failed
try { completion = await Promise.race([closed, aborted]) }
catch (error) { failed = error }
finally {
  clearTimeout(timeout); clearInterval(watch)
  await stopOwnedChild(child, 250, true)
}
assert.equal(hasOwnedChildRetired(child, { group: true }), true)
const diagnostics = Buffer.concat(stderr).toString()
if (failed) throw failed
assert.deepEqual(completion, { code: 0, signal: null }, diagnostics)
security()
checkBinary()
const result = JSON.parse(Buffer.concat(stdout).toString())
assert.deepEqual([result.offscreen, result.windows, result.statusItemsCreated], [true, 0, 0])
assert.deepEqual([result.checks.length, result.timings.length], [36, 16])
fs.writeFileSync(join(root, 'result.json'), JSON.stringify({ binarySha256: expected, ownedGroupRetired: true, diagnostics, ...result }, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ checkCases: result.checks.length, timings: result.timings.length, childPid: child.pid, retired: true }))
