import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import {
  publishPreparedUserRaycastClipboard,
  withIsolatedUserRaycastClipboardPreparation,
  type writeUserRaycastMacClipboard,
} from '../src/user-raycast-mac-clipboard.ts'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'
import { pastePreparedUserRaycastClipboard, type pasteUserRaycastMacClipboard, type UserRaycastPasteBridge } from '../src/user-raycast-paste.ts'

type NativeBridge = Parameters<typeof withIsolatedUserRaycastClipboardPreparation>[0]
const textWire = JSON.stringify({ kind: 'copy', content: { text: 'Shutdown fixture' }, concealed: false })
const fileWire = JSON.stringify({ kind: 'copy', content: { file: '/tmp/shutdown-image.png' }, concealed: false })

function bindDesktopEntry<T>(sourceURL: URL, name: string, bindings: Record<string, unknown>): T {
  const source = ts.createSourceFile(sourceURL.pathname, readFileSync(sourceURL, 'utf8'), ts.ScriptTarget.ES2024, true)
  const entry = source.statements.find(statement => ts.isFunctionDeclaration(statement) && statement.name?.text === name)
  assert.ok(entry, 'Expected Desktop entry point ' + name)
  const js = ts.transpileModule('(' + entry.getText(source).replace(/^export /u, '') + ')', {
    compilerOptions: { target: ts.ScriptTarget.ES2024 },
  }).outputText
  return runInNewContext(js, bindings) as T
}

function fixture(basePrepare: NativeBridge['prepare']) {
  const calls: string[] = [], receipt = Object.freeze({ handle: 'base-receipt' })
  let workerStarts = 0
  const broker = createUserRaycastClipboardPreparer({
    nodePath: process.execPath,
    workerPath: '/tmp/fixture/clipboard-preparer.mjs',
    onProcess: () => { workerStarts++ },
  })
  const bridge: NativeBridge = {
    prepare: wire => { calls.push(`prepare:${wire}`); return basePrepare(wire) },
    write: value => { calls.push('write'); assert.equal(value, receipt); return true },
    discard: value => { calls.push('discard'); assert.equal(value, receipt) },
    attachPreparedImage: () => { calls.push('attach-image') },
  }
  const publish = (wire: string) => withIsolatedUserRaycastClipboardPreparation(bridge, broker, () => true, (prepare, current) =>
    publishPreparedUserRaycastClipboard(wire, current, { ...bridge, prepare }))
  return { broker, calls, publish, receipt, workerStarts: () => workerStarts }
}

for (const [label, wire] of [['plain text', textWire], ['optional image', fileWire]] as const) test(`broker close waits for an in-flight ${label} base preparation`, async t => {
  let release!: (value: unknown) => void, started!: () => void
  const preparationStarted = new Promise<void>(resolve => { started = resolve })
  const prepared = new Promise<unknown>(resolve => { release = resolve })
  const f = fixture(async actualWire => { assert.equal(actualWire, wire); started(); return prepared })

  const pendingWrite = f.publish(wire)
  let closing: Promise<void> | undefined
  t.after(async () => {
    release(f.receipt)
    await Promise.allSettled([pendingWrite, ...(closing ? [closing] : [])])
    await f.broker.close()
  })
  await preparationStarted
  let closeSettled = false
  closing = f.broker.close().then(() => { closeSettled = true })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(closeSettled, false, 'close must retain the registered preparation while base preparation is pending')
  assert.deepEqual(f.calls, [`prepare:${wire}`])

  release(f.receipt)
  await assert.rejects(pendingWrite, /preparation is no longer current/)
  await closing
  assert.equal(closeSettled, true)
  assert.deepEqual(f.calls, [`prepare:${wire}`, 'discard'])
  assert.equal(f.workerStarts(), 0)
})

test('closed preparer refuses future wrapped requests before base preparation', async () => {
  let baseCalls = 0
  const f = fixture(async () => { baseCalls++; return f.receipt })
  await f.broker.close()
  await assert.rejects(f.publish(textWire), /closed|no longer current/i)
  assert.equal(baseCalls, 0)
  assert.equal(f.calls.includes('discard'), false)
  assert.equal(f.workerStarts(), 0)
})

test('close waits for a held base preparation failure without inventing a receipt to release', async t => {
  let reject!: (error: Error) => void, started!: () => void
  const preparationStarted = new Promise<void>(resolve => { started = resolve })
  const prepared = new Promise<unknown>((_resolve, rejectPromise) => { reject = rejectPromise })
  const f = fixture(async () => { started(); return prepared })
  const pendingWrite = f.publish(textWire)
  let closing: Promise<void> | undefined
  t.after(async () => {
    reject(Error('Fixture cleanup rejection'))
    await Promise.allSettled([pendingWrite, ...(closing ? [closing] : [])])
    await f.broker.close()
  })
  await preparationStarted
  let closeSettled = false
  closing = f.broker.close().then(() => { closeSettled = true })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(closeSettled, false)
  reject(Error('Fixture base preparation failed'))
  await assert.rejects(pendingWrite, /Fixture base preparation failed/)
  await closing
  assert.equal(closeSettled, true)
  assert.equal(f.calls.includes('discard'), false)
  assert.equal(f.calls.includes('write'), false)
  assert.equal(f.workerStarts(), 0)
})

test('quit waits for an acquired Paste receipt and its target while activation is pending', async t => {
  const clipboardReceipt = Object.freeze({ content: true }), targetReceipt = Object.freeze({ target: true })
  const waiting = Promise.withResolvers<void>(), resume = Promise.withResolvers<void>()
  const calls: string[] = []
  const broker = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath: '/tmp/fixture/clipboard-preparer.mjs' })
  let ready = false
  const bridge: NativeBridge & UserRaycastPasteBridge = {
    pasteAbiVersion: 1,
    async prepare(wire) { assert.equal(wire, textWire); calls.push('prepared'); return clipboardReceipt },
    attachPreparedImage() { assert.fail('Text Paste must skip image preparation') },
    write() { assert.fail('Paste must not write while quitting') },
    discard(receipt) { assert.equal(receipt, clipboardReceipt); calls.push('discarded content') },
    preparePasteTarget() { return targetReceipt },
    activatePasteTarget(receipt) { assert.equal(receipt, targetReceipt); return true },
    pasteTargetReady() { return ready },
    commitPaste() { assert.fail('Paste must not commit while quitting') },
    discardPasteTarget(receipt) { assert.equal(receipt, targetReceipt); calls.push('discarded target') },
  }
  const paste = bindDesktopEntry<typeof pasteUserRaycastMacClipboard>(new URL('../src/user-raycast-paste.ts', import.meta.url),
    'pasteUserRaycastMacClipboard', {
      userRaycastMacClipboardBridge: () => bridge,
      withIsolatedUserRaycastClipboardPreparation,
      pastePreparedUserRaycastClipboard: (...[value, target, options]: Parameters<typeof pastePreparedUserRaycastClipboard>) =>
        pastePreparedUserRaycastClipboard(value, target, { ...options, now: () => 0, wait: () => { waiting.resolve(); return resume.promise } }),
    })
  const pending = paste('/fixture/clipboard-native.node', JSON.parse(textWire), async (_current, signal) => ({
    target: { pid: 42, startedAt: 1700000000123456, bundleId: 'com.example.fixture', path: '/Applications/Fixture.app' },
    signal,
    isCurrent: () => true,
  }), () => true, () => assert.fail('Paste must not hide the Launcher while quitting'), broker)
  void pending.catch(() => {})
  let closing: Promise<void> | undefined
  t.after(async () => {
    ready = true
    resume.resolve()
    await Promise.allSettled([pending, ...(closing ? [closing] : [])])
    await broker.close()
  })

  await waiting.promise
  assert.deepEqual(calls, ['prepared'])
  closing = broker.closeBeforeQuit().then(() => { calls.push('ready to quit') })
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.deepEqual(calls, ['prepared'], 'quit must wait while Paste owns the content and target')
  ready = true
  resume.resolve()
  await assert.rejects(pending, /Paste is no longer current/u)
  await closing
  assert.deepEqual(calls, ['prepared', 'discarded content', 'discarded target', 'ready to quit'])
})

test('quit discards a prepared Copy receipt when it starts before publication', async t => {
  const calls: string[] = [], receipt = Object.freeze({ content: true })
  const broker = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath: '/tmp/fixture/clipboard-preparer.mjs' })
  t.after(() => broker.close())
  let quitQueued = false
  const finished = Promise.withResolvers<void>()
  const bridge: NativeBridge = {
    async prepare(wire) { assert.equal(wire, textWire); calls.push('prepared'); return receipt },
    attachPreparedImage() { assert.fail('Text Copy must skip image preparation') },
    write() { assert.fail('Copy must not write while quitting') },
    discard(value) { assert.equal(value, receipt); calls.push('discarded') },
  }
  const copy = bindDesktopEntry<typeof writeUserRaycastMacClipboard>(new URL('../src/user-raycast-mac-clipboard.ts', import.meta.url),
    'writeUserRaycastMacClipboard', {
      userRaycastMacClipboardBridge: () => bridge,
      publishPreparedUserRaycastClipboard,
      withIsolatedUserRaycastClipboardPreparation,
    })
  const pending = copy('/fixture/clipboard-native.node', textWire, () => {
    if (calls.includes('prepared') && !quitQueued) {
      quitQueued = true
      // The post-prepare check queues quit before the publisher resumes with the receipt.
      queueMicrotask(() => {
        void broker.closeBeforeQuit().then(() => { calls.push('ready to quit'); finished.resolve() }, finished.reject)
      })
    }
    return true
  }, broker)
  await assert.rejects(pending, /Clipboard write is no longer current/u)
  assert.equal(quitQueued, true)
  await finished.promise
  assert.deepEqual(calls, ['prepared', 'discarded', 'ready to quit'])
})
