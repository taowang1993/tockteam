import assert from 'node:assert/strict'
import { mkdtemp, writeFile, readFile, chmod, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastApplicationHelper } from '../src/user-raycast-application-helper.ts'

const target = { pid: 101, startedAt: 1700000000123456, bundleId: 'example.Editor', path: '/fixture/Editor.app' }
async function fixture(t: TestContext, mode = 'normal') {
  const root = await mkdtemp(join(tmpdir(), 'raycast-selection-pipe-'))
  const path = join(root, 'helper')
  const receiptPath = join(root, 'received-kinds')
  await writeFile(receiptPath, '', { mode: 0o600 })
  // This first-party stand-in has no AX, clipboard, window, or application access.
  await writeFile(path, `#!${process.execPath}
import {createInterface} from 'node:readline';
import {appendFileSync} from 'node:fs';
if(process.argv[2]!=='--selection-session')process.exit(2);
const target=${JSON.stringify(target)},mode=${JSON.stringify(mode)},receiptPath=${JSON.stringify(receiptPath)};let reads=0;
if(mode==='stall')await new Promise(resolve=>setTimeout(resolve,1200));
for await(const line of createInterface({input:process.stdin})){
 const r=JSON.parse(line);
 if(r.kind==='capture'||r.kind==='read')appendFileSync(receiptPath,r.kind+'\\n');
 if(mode==='stall'||(mode==='stall-read'&&r.kind==='read'))continue;
 const value=r.kind==='capture'?target:mode==='max-value'?'x'.repeat(65534):'Selected '+(++reads)+' 李';
 const frame={sequence:r.sequence,value};
 if(mode==='wrong-sequence')frame.sequence++;
 if(mode==='oversized')frame.value='x'.repeat(65538);
 process.stdout.write(JSON.stringify(frame)+'\\n');
 if(mode==='unsolicited')process.stdout.write(JSON.stringify(frame)+'\\n');
}
`, { mode: 0o700 })
  await chmod(path, 0o700)
  const helper = createUserRaycastApplicationHelper(path)
  t.after(async () => { try { await helper.close() } finally { await rm(root, { recursive: true, force: true }) } })
  const seen = async (kind: 'capture' | 'read', request: Promise<unknown>): Promise<void> => {
    // The helper already bounds the request. A shorter timer can expire during child startup.
    let settled = false
    const finish = () => { settled = true }
    void request.then(finish, finish)
    while (!settled && !t.signal.aborted) {
      const received = (await readFile(receiptPath, 'utf8')).split('\n')
      if (!settled && received.includes(kind)) return
      await new Promise(resolve => setTimeout(resolve, 10))
    }
    throw Error('Selection stand-in did not receive the expected request kind')
  }
  return Object.assign(helper, { seen })
}

test('an owned selection pipe retains its field and reads fresh text only on demand', { timeout: 10000 }, async t => {
  const helper = await fixture(t), opening = new AbortController()
  const lease = await helper.captureSelection(99, opening.signal)
  assert.deepEqual(lease.target, target)
  assert.equal(await lease.read(new AbortController().signal), 'Selected 1 李')
  assert.equal(await lease.read(new AbortController().signal), 'Selected 2 李')
  opening.abort()
  await assert.rejects(lease.read(new AbortController().signal), /current|closed/)
  await helper.close()
})

test('a cancelled selection capture retires the original child and cannot publish a late target', { timeout: 10000 }, async t => {
  const helper = await fixture(t, 'stall'), opening = new AbortController()
  const capture = helper.captureSelection(99, opening.signal)
  await helper.seen('capture', capture)
  opening.abort()
  await assert.rejects(capture, /current|closed/)
  await helper.close()
  await assert.rejects(helper.captureSelection(99, new AbortController().signal), /closed/)
})

test('cancelling an in-flight lease read retires its child and rejects later reads', { timeout: 10000 }, async t => {
  const helper = await fixture(t, 'stall-read')
  const lease = await helper.captureSelection(99, new AbortController().signal)
  const reader = new AbortController()
  const pending = lease.read(reader.signal)
  try {
    await helper.seen('read', pending)
    reader.abort()
    await assert.rejects(pending, /current|closed|failed/)
    await helper.close()
    await assert.rejects(lease.read(new AbortController().signal), /closed|current/)
  } finally {
    reader.abort()
    await helper.close()
  }
})

test('closing during a pending lease read rejects it and drains the child', { timeout: 10000 }, async t => {
  const helper = await fixture(t, 'stall-read')
  const lease = await helper.captureSelection(99, new AbortController().signal)
  const pending = lease.read(new AbortController().signal)
  try {
    await helper.seen('read', pending)
    await helper.close()
    await assert.rejects(pending, /current|closed|failed/)
    await assert.rejects(lease.read(new AbortController().signal), /closed|current/)
  } finally {
    await helper.close()
  }
})

test('the ninth queued lease read is refused while eight reads stall and cancellation drains all', { timeout: 10000 }, async t => {
  const helper = await fixture(t, 'stall-read')
  const lease = await helper.captureSelection(99, new AbortController().signal)
  const reads = new AbortController()
  const pending = Array.from({ length: 8 }, () => lease.read(reads.signal))
  try {
    await helper.seen('read', Promise.race(pending))
    await assert.rejects(lease.read(reads.signal), /busy/)
    reads.abort()
    const settledPromise = Promise.allSettled(pending)
    await helper.close()
    const settled = await settledPromise
    assert.equal(settled.length, 8)
    assert.ok(settled.every(result => result.status === 'rejected'))
  } finally {
    reads.abort()
    await helper.close()
    await Promise.allSettled(pending)
  }
})

for (const mode of ['wrong-sequence', 'oversized', 'unsolicited']) {
  test(`an invalid ${mode} selection frame fails closed and drains its original child`, { timeout: 10000 }, async t => {
    const helper = await fixture(t, mode)
    await assert.rejects(helper.captureSelection(99, new AbortController().signal).then(lease => lease.read(new AbortController().signal)), /selection|Selection/)
    await helper.close()
  })
}

test('selection capture refuses invalid process identity before starting a child', async t => {
  const helper = await fixture(t)
  for (const pid of [0, -1, 1.5, Number.NaN, 0x80000000]) {
    await assert.rejects(helper.captureSelection(pid, new AbortController().signal), /process/)
  }
})

test('selection transport preserves the existing 64 KiB JSON value boundary', { timeout: 10000 }, async t => {
  const helper = await fixture(t, 'max-value')
  const lease = await helper.captureSelection(99, new AbortController().signal)
  assert.equal(await lease.read(new AbortController().signal), 'x'.repeat(65534))
})
