import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'
import { hasOwnedChildRetired, stopOwnedChild } from '../src/user-raycast-process.ts'

const request = JSON.stringify({ kind: 'copy', content: { file: '/fixture/private.png' }, concealed: true })
const image = Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0])
function frame(value = image): Buffer {
  const header = Buffer.from([84, 84, 67, 66, 1, value.length ? 1 : 0, 0, 0, 0, 0, 0, 0])
  header.writeUInt32BE(value.length, 8)
  return Buffer.concat([header, value])
}
const output = (value: Buffer): string => `process.stdout.write(Buffer.from(${JSON.stringify([...value])}));process.exit(0)`
const hang = `process.stdin.resume();process.stdin.on('end',()=>{});setInterval(()=>{},1000)`

function removeRootAfterRetirement(root: string, children: ChildProcess[], expectedCount: number, t: { diagnostic: (message: string) => void }): void {
  const retired = children.length === expectedCount && children.every(child => Boolean(child?.pid) && hasOwnedChildRetired(child, { group: true }))
  if (retired) {
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed Clipboard lifecycle root=${root}; worker PIDs=${children.map(child => child.pid).join(',')} are publicly retired`)
  } else t.diagnostic(`Preserved Clipboard lifecycle root=${root}; worker handles were incomplete or not publicly retired`)
  assert.equal(retired, true, 'All expected worker handles must have public group-retired proof')
}

function fixture(t: { after: (fn: () => void | Promise<void>) => void; diagnostic: (message: string) => void }, source: string | ((root: string) => string), options: { timeoutMs?: number; stop?: (child: ChildProcess) => Promise<void>; onProcess?: (pid: number, child: ChildProcess) => void; expectedChildren?: number } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-lifecycle-'))
  const workerPath = join(root, 'clipboard-preparer.mjs')
  const children: ChildProcess[] = []
  const { expectedChildren = 1, ...preparerOptions } = options
  writeFileSync(workerPath, typeof source === 'function' ? source(root) : source)
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, ...preparerOptions, onProcess: (pid: number, child: ChildProcess) => { children.push(child); options.onProcess?.(pid, child) } })
  t.after(async () => {
    await preparer.close(); removeRootAfterRetirement(root, children, expectedChildren, t)
  })
  return { children, preparer, root, workerPath }
}

async function waitForChildren(children: ChildProcess[], count: number): Promise<void> {
  for (let attempt = 0; attempt < 100 && children.length < count; attempt++) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(children.length, count)
}

async function waitForPid(path: string): Promise<number> {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (existsSync(path)) {
      const pid = Number(readFileSync(path, 'utf8'))
      if (Number.isSafeInteger(pid) && pid > 0) return pid
    }
    await new Promise(resolve => setTimeout(resolve, 5))
  }
  throw Error('Owned descendant did not publish a valid PID')
}

test('deadline resolves without an image only after the complete worker group is retired', { timeout: 15_000 }, async t => {
  let descendantPid = 0
  const f = fixture(t, root => {
    const pidFile = join(root, 'descendant.pid')
    return `import { spawn } from 'node:child_process';import { writeFileSync, renameSync } from 'node:fs';process.stdin.resume();process.stdin.on('end',()=>{const child=spawn(process.execPath,['-e','setInterval(()=>{},1000)'],{detached:false,stdio:'ignore'});child.once('spawn',()=>{const ready=${JSON.stringify(pidFile)};writeFileSync(ready+'.pending',String(child.pid),{flag:'wx'});renameSync(ready+'.pending',ready)});setInterval(()=>{},1000)})`
  }, { timeoutMs: 500 })
  const pending = f.preparer.prepareImage(request, () => true)
  await waitForChildren(f.children, 1)
  const pidFile = join(f.root, 'descendant.pid')
  descendantPid = await waitForPid(pidFile)
  assert.ok(Number.isInteger(descendantPid) && descendantPid > 0)
  t.diagnostic(`Owned descendant PID: ${descendantPid}`)
  assert.equal(await pending, undefined)
  assert.equal(f.children.length, 1)
  const worker = f.children[0]
  assert.ok(worker)
  assert.equal(hasOwnedChildRetired(worker, { group: true }), true)
})

test('staleness during a stalled worker rejects and retires the group', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang)
  let live = true
  const pending = f.preparer.prepareImage(request, () => live)
  await waitForChildren(f.children, 1); live = false
  await assert.rejects(pending, /no longer current/)
  assert.equal(hasOwnedChildRetired(f.children[0]!, { group: true }), true)
})

test('close aborts active work, retires its group and rejects future requests', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang)
  const pending = f.preparer.prepareImage(request, () => true)
  await waitForChildren(f.children, 1)
  await f.preparer.close()
  await assert.rejects(pending, /no longer current/)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /closed/)
  assert.equal(hasOwnedChildRetired(f.children[0]!, { group: true }), true)
})

test('cleanup failure retains custody and blocks replacement until close retries successfully', { timeout: 15_000 }, async t => {
  let failOnce = true
  const f = fixture(t, hang, { timeoutMs: 100, stop: async child => {
    if (failOnce) { failOnce = false; throw Error('controlled stop failure') }
    await stopOwnedChild(child, 250, true)
  } })
  await assert.rejects(f.preparer.prepareImage(request, () => true), /cleanup is still pending/)
  assert.equal(f.children.length, 1)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /cleanup is still pending/)
  await f.preparer.close()
  assert.equal(hasOwnedChildRetired(f.children[0]!, { group: true }), true)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /closed/)
})

test('two pending workers share the capacity limit and close retires both', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang, { expectedChildren: 2 })
  const first = f.preparer.prepareImage(request, () => true), second = f.preparer.prepareImage(request, () => true)
  await waitForChildren(f.children, 2)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /busy/)
  await f.preparer.close()
  await Promise.all([assert.rejects(first, /no longer current/), assert.rejects(second, /no longer current/)])
  for (const child of f.children) assert.equal(hasOwnedChildRetired(child, { group: true }), true)
})

test('invalid request wires are refused without starting a worker', async t => {
  const f = fixture(t, output(frame()), { expectedChildren: 0 })
  for (const wire of ['', '{}', JSON.stringify({ kind: 'copy', content: { text: 'not a file' }, concealed: false }), ' '.repeat(65_537)]) {
    await assert.rejects(f.preparer.prepareImage(wire, () => true), /Invalid Clipboard image preparation request/)
  }
  assert.deepEqual(f.children, [])
})

test('stdout frame overflow and stderr diagnostic overflow reject after cleanup', { timeout: 15_000 }, async t => {
  const f = fixture(t, `process.stdin.resume();process.stdin.on('end',()=>{process.stdout.write(Buffer.alloc(33_554_445));setInterval(()=>{},1000)})`, { expectedChildren: 2 })
  await assert.rejects(f.preparer.prepareImage(request, () => true), /output exceeded its bound/)
  assert.equal(f.children.length, 1); assert.equal(hasOwnedChildRetired(f.children[0]!, { group: true }), true)
  writeFileSync(f.workerPath, `process.stdin.resume();process.stdin.on('end',()=>{process.stderr.write(Buffer.alloc(65_537));setInterval(()=>{},1000)})`)
  await assert.rejects(f.preparer.prepareImage(request, () => true), /diagnostics exceeded their bound/)
  assert.equal(f.children.length, 2); assert.equal(hasOwnedChildRetired(f.children[1]!, { group: true }), true)
})

test('throwing process observer still retires the just-started worker', { timeout: 15_000 }, async t => {
  const f = fixture(t, hang, { onProcess: () => { throw Error('controlled observer failure') } })
  await assert.rejects(f.preparer.prepareImage(request, () => true), /controlled observer failure/)
  assert.equal(f.children.length, 1)
  assert.equal(hasOwnedChildRetired(f.children[0]!, { group: true }), true)
})

test('worker startup failure rejects without an unhandled rejection or leaked process', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-startup-'))
  const workerPath = join(root, 'clipboard-preparer.mjs')
  const children: ChildProcess[] = []
  writeFileSync(workerPath, hang)
  const preparer = createUserRaycastClipboardPreparer({ nodePath: join(root, 'missing-node'), workerPath, onProcess: (_pid: number, child: ChildProcess) => children.push(child) })
  t.after(async () => { await preparer.close(); removeRootAfterRetirement(root, children, 0, t) })
  await assert.rejects(preparer.prepareImage(request, () => true), /worker failed/)
  await preparer.close()
  assert.deepEqual(children, [])
})
