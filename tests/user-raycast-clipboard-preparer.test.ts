import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'
// @ts-expect-error First-party owned process-group retirement is JavaScript-only.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

const request = JSON.stringify({ kind: 'copy', content: { file: '/fixture/Original 李.png' }, concealed: true })
const image = Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 0, 0])
function frame(value?: Buffer): Buffer {
  const header = Buffer.from([84, 84, 67, 66, 1, value ? 1 : 0, 0, 0, 0, 0, 0, 0])
  header.writeUInt32BE(value?.length ?? 0, 8)
  return Buffer.concat([header, value ?? Buffer.alloc(0)])
}

test('optional Clipboard image preparation uses one owned process and retires it before returning bytes', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-')), workerPath = join(root, 'clipboard-preparer.mjs'), roots: number[] = []
  writeFileSync(workerPath, `let wire='';process.stdin.setEncoding('utf8');for await(const chunk of process.stdin)wire+=chunk;if(wire!==${JSON.stringify(request)})process.exit(2);process.stdout.write(Buffer.from(${JSON.stringify([...frame(image)])}));`)
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, onProcess: pid => roots.push(pid) })
  t.after(async () => { try { await preparer.close(); for(const pid of roots)assert.throws(()=>process.kill(-pid,0),/ESRCH/);t.diagnostic('Stopped Clipboard preparation groups: '+roots.join(',')) } finally { rmSync(root,{recursive:true,force:true}) } })
  assert.equal(roots.length, 0, 'Construction stays inert')
  const result = await preparer.prepareImage(request, () => true)
  assert.deepEqual(result, image)
  assert.equal(roots.length, 1)
  assert.throws(()=>process.kill(-roots[0]!,0),/ESRCH/)
})

test('worker environment excludes unrelated parent secrets while preserving HOME', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-env-')), workerPath = join(root, 'clipboard-preparer.mjs'), roots: number[] = []
  const key = 'TOCKTEAM_PREPARER_TEST_SECRET', previous = process.env[key]
  process.env[key] = 'fixture-only-parent-secret'
  writeFileSync(workerPath, `for await(const chunk of process.stdin){};if(process.env.${key}!==undefined||process.env.HOME!==${JSON.stringify(process.env.HOME)})process.exit(2);process.stdout.write(Buffer.from(${JSON.stringify([...frame(image)])}));`)
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, onProcess: pid => roots.push(pid) })
  t.after(async () => { try { await preparer.close(); for(const pid of roots)assert.throws(()=>process.kill(-pid,0),/ESRCH/); t.diagnostic('Stopped Clipboard preparation groups: '+roots.join(',')) } finally { if(previous===undefined)delete process.env[key];else process.env[key]=previous;rmSync(root,{recursive:true,force:true}) } })
  assert.deepEqual(await preparer.prepareImage(request, () => true), image)
})

test('worker retirement cannot publish an image after its original action becomes stale', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-retire-')), workerPath = join(root, 'clipboard-preparer.mjs'), roots: number[] = []
  writeFileSync(workerPath, `for await(const chunk of process.stdin){};process.stdout.write(Buffer.from(${JSON.stringify([...frame(image)])}));`)
  let live = true
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, onProcess: pid => roots.push(pid), stop: async child => { await stopOwnedChild(child,250,true); live=false } })
  t.after(async () => { try { await preparer.close(); for(const pid of roots)assert.throws(()=>process.kill(-pid,0),/ESRCH/);t.diagnostic('Stopped Clipboard preparation groups: '+roots.join(',')) } finally { rmSync(root,{recursive:true,force:true}) } })
  await assert.rejects(preparer.prepareImage(request, () => live), /no longer current/)
})

test('worker protocol distinguishes no image from an empty or malformed success', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-wire-')), workerPath = join(root, 'clipboard-preparer.mjs'), roots: number[] = []
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, onProcess: pid => roots.push(pid) })
  t.after(async () => { try { await preparer.close(); for(const pid of roots)assert.throws(()=>process.kill(-pid,0),/ESRCH/);t.diagnostic('Stopped Clipboard preparation groups: '+roots.join(',')) } finally { rmSync(root,{recursive:true,force:true}) } })
  writeFileSync(workerPath, `for await(const chunk of process.stdin){};process.stdout.write(Buffer.from(${JSON.stringify([...frame()])}));`)
  assert.equal(await preparer.prepareImage(request, () => true), undefined)
  for (const malformed of [Buffer.alloc(0), image, frame(image).subarray(0, 13), Buffer.concat([frame(), image]), Buffer.from([...frame()].map((v,i)=>i===4?2:v)), Buffer.from([...frame(image)].map((v,i)=>i<4?v|128:v)), frame(Buffer.alloc(8))]) {
    writeFileSync(workerPath, `for await(const chunk of process.stdin){};process.stdout.write(Buffer.from(${JSON.stringify([...malformed])}));`)
    await assert.rejects(preparer.prepareImage(request, () => true), /invalid image data/)
  }
})

test('a failed stop retains native receipt cleanup until process retirement is confirmed', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-preparer-custody-')), workerPath = join(root, 'clipboard-preparer.mjs'), roots: number[] = []
  writeFileSync(workerPath, 'process.stdin.resume();setInterval(()=>{},1000)')
  let fail = true, discards = 0
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, timeoutMs: 50, onProcess: pid => roots.push(pid), stop: async child => { if(fail)throw Error('Fixture Stop Refusal');await stopOwnedChild(child,250,true) } })
  t.after(async () => { fail = false; try { await preparer.close(); for(const pid of roots)assert.throws(()=>process.kill(-pid,0),/ESRCH/);t.diagnostic('Stopped Clipboard preparation groups: '+roots.join(',')) } finally { rmSync(root,{recursive:true,force:true}) } })
  await assert.rejects(preparer.prepareImage(request, () => true), /cleanup is still pending/)
  const discardAfterCleanup = (preparer as unknown as { discardAfterCleanup: (discard: () => void) => void }).discardAfterCleanup
  assert.equal(typeof discardAfterCleanup, 'function')
  discardAfterCleanup(() => { assert.throws(()=>process.kill(-roots[0]!,0),/ESRCH/);discards++ })
  assert.equal(discards, 0)
  await assert.rejects(preparer.close(), /cleanup is still pending/)
  assert.equal(discards, 0)
  fail = false; await preparer.close(); assert.equal(discards, 1)
  await preparer.close(); assert.equal(discards, 1)
})
