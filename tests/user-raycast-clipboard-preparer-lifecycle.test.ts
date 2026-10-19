import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'
// @ts-expect-error First-party process-group cleanup is JavaScript-only.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const request = JSON.stringify({ kind: 'copy', content: { file: '/fixture/private.png' }, concealed: true })
const image = Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0])
function frame(value = image): Buffer {
  const header = Buffer.from([84, 84, 67, 66, 1, value.length ? 1 : 0, 0, 0, 0, 0, 0, 0])
  header.writeUInt32BE(value.length, 8)
  return Buffer.concat([header, value])
}
const output = (value: Buffer): string => `process.stdout.write(Buffer.from(${JSON.stringify([...value])}));process.exit(0)`
const hang = `process.stdin.resume();process.stdin.on('end',()=>{});setInterval(()=>{},1000)`

function fixture(t: { after: (fn: () => void | Promise<void>) => void; diagnostic: (message: string) => void }, source: string | ((root: string) => string), options: { timeoutMs?: number; stop?: (child: import('node:child_process').ChildProcess) => Promise<void>; onProcess?: (pid: number) => void } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-lifecycle-'))
  const workerPath = join(root, 'clipboard-preparer.mjs')
  const pids: number[] = []
  writeFileSync(workerPath, typeof source === 'function' ? source(root) : source)
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, ...options, onProcess: pid => { pids.push(pid); options.onProcess?.(pid) } })
  t.after(async () => {
    try {
      await preparer.close()
      for (const pid of pids) assert.throws(() => process.kill(-pid, 0), /ESRCH/)
      t.diagnostic(`Stopped Clipboard preparation groups: ${pids.join(',') || '(none)'}`)
    } finally { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false) }
  })
  return { pids, preparer, root, workerPath }
}

async function waitForPids(pids: number[], count: number): Promise<void> {
  for (let attempt = 0; attempt < 100 && pids.length < count; attempt++) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(pids.length, count)
}

async function waitForFile(path: string): Promise<void> {
  for (let attempt = 0; attempt < 80 && !existsSync(path); attempt++) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(existsSync(path), true)
}

test('deadline resolves without an image only after the complete worker group is retired', { timeout: 15_000 }, async t => {
  let descendantPid = 0
  const f = fixture(t, root => {
    const pidFile = join(root, 'descendant.pid')
    return `import { spawn } from 'node:child_process';import { writeFileSync } from 'node:fs';process.stdin.resume();process.stdin.on('end',()=>{const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{detached:false,stdio:'ignore'});writeFileSync(${JSON.stringify(pidFile)},String(child.pid));setInterval(()=>{},1000)})`
  }, { timeoutMs: 500 })
  const pending = f.preparer.prepareImage(request, () => true)
  await waitForPids(f.pids, 1)
  const pidFile = join(f.root, 'descendant.pid')
  await waitForFile(pidFile); descendantPid = Number(readFileSync(pidFile, 'utf8'))
  assert.ok(Number.isInteger(descendantPid) && descendantPid > 0)
  t.diagnostic(`Owned descendant PID: ${descendantPid}`)
  assert.equal(await pending, undefined)
  assert.equal(f.pids.length, 1)
  assert.throws(() => process.kill(-f.pids[0]!, 0), /ESRCH/)
  assert.throws(() => process.kill(descendantPid, 0), /ESRCH/)
})

test('staleness during a stalled worker rejects and retires the group', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang)
  let live = true
  const pending = f.preparer.prepareImage(request, () => live)
  await waitForPids(f.pids, 1); live = false
  await assert.rejects(pending, /no longer current/)
  assert.throws(() => process.kill(-f.pids[0]!, 0), /ESRCH/)
})

test('close aborts active work, retires its group and rejects future requests', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang)
  const pending = f.preparer.prepareImage(request, () => true)
  await waitForPids(f.pids, 1)
  await f.preparer.close()
  await assert.rejects(pending, /no longer current/)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /closed/)
  assert.throws(() => process.kill(-f.pids[0]!, 0), /ESRCH/)
})

test('cleanup failure retains custody and blocks replacement until close retries successfully', { timeout: 15_000 }, async t => {
  let failOnce = true
  const f = fixture(t, hang, { timeoutMs: 100, stop: async child => {
    if (failOnce) { failOnce = false; throw Error('controlled stop failure') }
    await stopOwnedChild(child, 250, true)
  } })
  await assert.rejects(f.preparer.prepareImage(request, () => true), /cleanup is still pending/)
  assert.equal(f.pids.length, 1)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /cleanup is still pending/)
  await f.preparer.close()
  assert.throws(() => process.kill(-f.pids[0]!, 0), /ESRCH/)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /closed/)
})

test('two pending workers share the capacity limit and close retires both', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang)
  const first = f.preparer.prepareImage(request, () => true), second = f.preparer.prepareImage(request, () => true)
  await waitForPids(f.pids, 2)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /busy/)
  await f.preparer.close()
  await Promise.all([assert.rejects(first, /no longer current/), assert.rejects(second, /no longer current/)])
  for (const pid of f.pids) assert.throws(() => process.kill(-pid, 0), /ESRCH/)
})

test('invalid request wires are refused without starting a worker', async t => {
  const f = fixture(t, output(frame()))
  for (const wire of ['', '{}', JSON.stringify({ kind: 'copy', content: { text: 'not a file' }, concealed: false }), ' '.repeat(65_537)]) {
    await assert.rejects(f.preparer.prepareImage(wire, () => true), /Invalid Clipboard image preparation request/)
  }
  assert.deepEqual(f.pids, [])
})

test('stdout frame overflow and stderr diagnostic overflow reject after cleanup', { timeout: 15_000 }, async t => {
  const f = fixture(t, `process.stdin.resume();process.stdin.on('end',()=>{process.stdout.write(Buffer.alloc(33_554_445));setInterval(()=>{},1000)})`)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /output exceeded its bound/)
  assert.equal(f.pids.length, 1); assert.throws(() => process.kill(-f.pids[0]!, 0), /ESRCH/)
  writeFileSync(f.workerPath, `process.stdin.resume();process.stdin.on('end',()=>{process.stderr.write(Buffer.alloc(65_537));setInterval(()=>{},1000)})`)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /diagnostics exceeded their bound/)
  assert.equal(f.pids.length, 2); assert.throws(() => process.kill(-f.pids[1]!, 0), /ESRCH/)
})

test('throwing process observer still retires the just-started worker', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang, { onProcess: () => { throw Error('controlled observer failure') } })
  await assert.rejects(f.preparer.prepareImage(request, () => true), /controlled observer failure/)
  assert.equal(f.pids.length, 1)
  assert.throws(() => process.kill(-f.pids[0]!, 0), /ESRCH/)
})

test('worker startup failure rejects without an unhandled rejection or leaked process', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-startup-'))
  const workerPath = join(root, 'clipboard-preparer.mjs')
  writeFileSync(workerPath, hang)
  const preparer = createUserRaycastClipboardPreparer({ nodePath: join(root, 'missing-node'), workerPath })
  t.after(async () => { try { await preparer.close() } finally { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false) } })
  await assert.rejects(preparer.prepareImage(request, () => true), /worker failed/)
  await preparer.close()
})
