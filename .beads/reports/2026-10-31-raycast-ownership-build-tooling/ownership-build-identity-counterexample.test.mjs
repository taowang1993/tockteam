import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import test from 'node:test'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const source = readFileSync(`${work}/ownership-build-supervisor.mjs`, 'utf8')
assert.equal(createHash('sha256').update(source).digest('hex'), '7d7c7ec0114fdf311120b47fd96405503be4aec33d1478dde9d44dc8f11b64cc')
const historicalSource = `${work}/ownership-build-supervisor-before-identity.mjs`
writeFileSync(historicalSource, source, { flag: 'wx', mode: 0o600 })
const proof = readFileSync('/Users/taowang/projects/tockteam/scripts/tocktutor-main-display-proof.mjs', 'utf8')
const collector = proof.slice(proof.indexOf('const identity = row =>'), proof.indexOf('\nexport async function superviseMainDisplayCapture')).replace('export function collectMainDisplayProcesses', 'function collectMainDisplayProcesses')
const cleanup = source.slice(source.indexOf('async function stopOwnedChild() {'), source.indexOf('\nfunction removeTemporaryRoot('))
assert.ok(collector.includes('function collectMainDisplayProcesses'))
assert.ok(cleanup.includes('process.kill(live.pid, signal)'))

test('a same-second reused descendant number is not authority after actual root close', async () => {
  const birth = 'Sat Oct 31 17:00:01 2026'
  const saved = { pid: 42001, parent: 42000, group: 42000, uid: 1000, session: 'abcdef', birth, command: '/fake/owned' }
  const foreign = { pid: 42001, parent: 9001, group: 9001, uid: 1001, session: 'fedcba', birth, command: '/fake/unrelated' }
  const rows = [foreign], signals = []
  const observed = new Map([[`${saved.pid}:${saved.birth}`, saved]])
  const processFake = { kill(pid, signal) { signals.push({ pid, signal }); const at = rows.findIndex(row => row.pid === pid); if (at >= 0) rows.splice(at, 1) } }
  const child = { pid: 42000, exitCode: 0, signalCode: null, kill() { throw Error('A closed fake root cannot be signaled') } }
  const program = `${collector}\n${cleanup}\nstopOwnedChild()`
  await runInNewContext(program, {
    assert, observed, process: processFake, child, childClosed: true, closePromise: Promise.resolve({ code: 0, signal: null }), receipt: {},
    processIdentity: row => `${row.pid}:${row.birth}`,
    census: () => rows.map(row => ({ ...row })), delay: () => Promise.resolve(),
    setTimeout: () => ({}), clearTimeout() {},
  }, { timeout: 1000 })
  assert.deepEqual(signals, [], 'The captured actual source must not signal a reused fake descendant; no OS calls exist in this VM')
})
