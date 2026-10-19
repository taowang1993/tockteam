import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'
// @ts-expect-error First-party Main binding helper is JavaScript-only.
import { commandLinkMainBinding, commandLinkMainEvent } from '../scripts/user-raycast-deep-link-proof.mjs'

function pause(ms: number): Promise<void> { return new Promise(resolve => setTimeout(resolve, ms)) }

test('quit cleanup gate retries refused worker retirement before resolving', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-quit-'))
  const workerPath = join(root, 'clipboard-preparer.mjs'), pids: number[] = []
  writeFileSync(workerPath, `process.stdin.resume();process.stdin.on('end',()=>setInterval(()=>{},1000))`)
  let stopCalls = 0, allowRetirement = false
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, onProcess: pid => pids.push(pid), stop: async child => {
    stopCalls++
    if (!allowRetirement) throw Error('fixture refuses retirement')
    // @ts-expect-error First-party process cleanup helper is JavaScript-only.
    const { stopOwnedChild } = await import('../scripts/trusted-raycast-process.mjs')
    await stopOwnedChild(child, 250, true)
  } })
  t.after(async () => {
    allowRetirement = true
    try {
      await preparer.close()
      for (const pid of pids) assert.throws(() => process.kill(-pid, 0), /ESRCH/)
      t.diagnostic(`Stopped Clipboard preparation groups: ${pids.join(',')}`)
    } finally { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false) }
  })
  const wire = JSON.stringify({ kind: 'copy', content: { file: '/fixture/image.png' }, concealed: false })
  const pending = preparer.prepareImage(wire, () => true)
  void pending.catch(() => {})
  for (let tries = 0; tries < 100 && pids.length === 0; tries++) await pause(5)
  assert.equal(pids.length, 1)
  const closeBeforeQuit = (preparer as typeof preparer & { closeBeforeQuit?: () => Promise<void> }).closeBeforeQuit
  assert.equal(typeof closeBeforeQuit, 'function', 'the broker must expose a retrying cleanup gate for secure quit')
  let finished = false
  const gate = closeBeforeQuit!.call(preparer).then(() => { finished = true })
  for (let tries = 0; tries < 100 && stopCalls === 0; tries++) await pause(5)
  assert.equal(stopCalls, 1)
  assert.equal(finished, false)
  allowRetirement = true
  await gate
  await assert.rejects(pending, /no longer current|cleanup is still pending/)
  await assert.rejects(preparer.prepareImage(wire, () => true), /closed/)
  assert.throws(() => process.kill(-pids[0]!, 0), /ESRCH/)
})

function quitContext(gate: Promise<void>, options: { flushFails?: boolean; workflowFails?: boolean } = {}) {
  const calls: string[] = []
  const context = {
    secureTeardownExitCode: 0, secureTeardownPromise: undefined, secureTeardownReady: false, process: {}, quitting: false, userRaycastLinksReady: true,
    userRaycastLinks: { cancel: () => calls.push('cancel') }, invalidateAllLauncherProviders() {},
    launcherWorkflow: { waitForIdle: async () => { if (options.workflowFails) throw Error('controlled workflow failure') } },
    runtimeStartGate: { close() {} }, launcherLifecycle: undefined, launcherController: { dispose: () => calls.push('dispose') },
    launcherIpcDisposer: undefined, workbenchLauncherIpcDisposer: undefined, launcherUpdater: undefined,
    closeLauncherSettingsOperations: async () => {}, launcherCoreFlush: async () => { if (options.flushFails) throw Error('controlled core flush failure'); calls.push('core-flush') },
    launcherClipboardCleanup: () => gate, launcherCustomBrowser: undefined, launcherPersistence: undefined,
    stopRuntimeAndChannels: async () => {}, stopPreviewSurface: async () => {}, marketplaceAgentGateway: undefined,
    logStream: undefined, appendLog: () => calls.push('log'),
    app: { quit: () => { assert.equal(context.secureTeardownReady, true); calls.push('quit') }, exit: () => { assert.equal(context.secureTeardownReady, true); calls.push('exit') } }, calls,
  }
  const code = ts.transpileModule(commandLinkMainBinding('requestSecureQuit') + '\nrequestSecureQuit', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const quit = runInNewContext(code, context) as (reason: string) => Promise<void>
  return { calls, context, quit }
}

test('ordinary secure quit waits for clipboard retirement even if launcher flush fails', async () => {
  const deferred = Promise.withResolvers<void>(), f = quitContext(deferred.promise, { flushFails: true })
  const pending = f.quit('native-quit')
  try {
    await pause(0)
    assert.equal(f.context.secureTeardownReady, false)
    assert.equal(f.calls.includes('quit') || f.calls.includes('exit'), false)
    deferred.resolve(); await pending
    assert.equal(f.calls.at(-1), 'quit')
  } finally { deferred.resolve(); await pending.catch(() => {}) }
})

test('secure quit catch path also waits for clipboard retirement before exiting', async () => {
  const deferred = Promise.withResolvers<void>(), f = quitContext(deferred.promise, { workflowFails: true })
  const pending = f.quit('native-quit')
  const rejected = assert.rejects(pending, /controlled workflow failure/)
  try {
    await pause(0)
    assert.equal(f.context.secureTeardownReady, false)
    assert.equal(f.calls.includes('quit') || f.calls.includes('exit'), false)
    deferred.resolve(); await rejected
    for (let tries = 0; tries < 100 && !f.calls.includes('quit') && !f.calls.includes('exit'); tries++) await pause(5)
    assert.equal(f.calls.at(-1), 'quit')
  } finally { deferred.resolve(); await rejected }
})

test('native before-quit keeps preventing exit until secure teardown is ready', () => {
  const calls: string[] = [], context: { quitting: boolean; secureTeardownReady: boolean; requestSecureQuit: () => number } = { quitting: false, secureTeardownReady: false, requestSecureQuit: () => calls.push('begin') }
  const code = ts.transpileModule('(' + commandLinkMainEvent('before-quit') + ')', { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const listener = runInNewContext(code, context) as (event: { preventDefault: () => void }) => void
  let prevented = 0
  listener({ preventDefault: () => { prevented++ } })
  assert.equal(prevented, 1); assert.deepEqual(calls, ['begin'])
  context.quitting = true
  listener({ preventDefault: () => { prevented++ } })
  assert.equal(prevented, 2); assert.deepEqual(calls, ['begin', 'begin'])
  context.secureTeardownReady = true
  listener({ preventDefault: () => { prevented++ } })
  assert.equal(prevented, 2); assert.deepEqual(calls, ['begin', 'begin'])
})
