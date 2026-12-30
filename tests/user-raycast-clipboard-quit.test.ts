import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { createUserRaycastClipboardPreparer } from '../src/user-raycast-clipboard-preparer.ts'
import { hasOwnedChildRetired, stopOwnedChild } from '../src/user-raycast-process.ts'
// @ts-expect-error First-party Main binding helper is JavaScript-only.
import { commandLinkMainBinding, commandLinkMainEvent } from '../scripts/user-raycast-deep-link-proof.mjs'
// @ts-expect-error First-party AST helper reads the production launcher shutdown callback.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'

function pause(ms: number): Promise<void> { return new Promise(resolve => setTimeout(resolve, ms)) }

test('the actual focus-proof emergency timer also waits for owned Clipboard retirement', async () => {
  const source = ts.createSourceFile('main.ts',readFileSync(new URL('../src/main.ts',import.meta.url),'utf8'),ts.ScriptTarget.ES2024,true)
  let emergency: ts.Expression | undefined
  const visit = (node:ts.Node):void => {
    if(ts.isCallExpression(node)&&node.expression.getText(source)==='installLauncherFocusProof') {
      const object = node.arguments[0]
      assert.ok(object&&ts.isObjectLiteralExpression(object))
      const property = object.properties.find(item=>ts.isPropertyAssignment(item)&&item.name.getText(source)==='emergencyExit')
      assert.ok(property&&ts.isPropertyAssignment(property));emergency=property.initializer
    }
    ts.forEachChild(node,visit)
  }
  visit(source);assert.ok(emergency)
  const helper = source.statements.find(node=>ts.isFunctionDeclaration(node)&&node.name?.text==='emergencyExitAfterClipboardCleanup')
  const gate=Promise.withResolvers<void>(),exits:number[]=[],context={launcherClipboardCleanup:()=>gate.promise,secureTeardownReady:false,app:{exit:(code:number)=>exits.push(code)},setTimeout:(callback:()=>void)=>{callback();return{unref(){}}}}
  const code=ts.transpileModule((helper?.getText(source)??'')+'\n('+emergency.getText(source)+')',{compilerOptions:{target:ts.ScriptTarget.ES2024}}).outputText
  const exit=runInNewContext(code,context) as (code:0|1)=>void
  try {
    exit(1);await pause(0)
    assert.deepEqual(exits,[],'The emergency timer must not abandon a detached worker')
    assert.equal(context.secureTeardownReady,false)
    gate.resolve();await pause(0)
    assert.deepEqual(exits,[1]);assert.equal(context.secureTeardownReady,true)
  } finally {gate.resolve()}
})

test('quit cleanup gate retries refused worker retirement before resolving', { timeout: 15_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-clipboard-quit-'))
  const workerPath = join(root, 'clipboard-preparer.mjs'), children: ChildProcess[] = []
  writeFileSync(workerPath, `process.stdin.resume();process.stdin.on('end',()=>setInterval(()=>{},1000))`)
  let stopCalls = 0, allowRetirement = false
  const preparer = createUserRaycastClipboardPreparer({ nodePath: process.execPath, workerPath, onProcess: (_pid: number, child: ChildProcess) => children.push(child), stop: async child => {
    stopCalls++
    if (!allowRetirement) throw Error('fixture refuses retirement')
    await stopOwnedChild(child, 250, true)
  } })
  t.after(async () => {
    allowRetirement = true
    await preparer.close()
    const retired = children.length === 1 && children.every(child => Boolean(child?.pid) && hasOwnedChildRetired(child, { group: true }))
    if (retired) { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); t.diagnostic(`Removed Clipboard quit root=${root}; worker PIDs=${children.map(child => child.pid).join(',')} are publicly retired`) }
    else t.diagnostic(`Preserved Clipboard quit root=${root}; worker handles were incomplete or not publicly retired`)
    assert.equal(retired, true, 'The quit worker must have public group-retired proof')
  })
  const wire = JSON.stringify({ kind: 'copy', content: { file: '/fixture/image.png' }, concealed: false })
  const pending = preparer.prepareImage(wire, () => true)
  void pending.catch(() => {})
  for (let tries = 0; tries < 100 && children.length === 0; tries++) await pause(5)
  assert.equal(children.length, 1)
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
  assert.equal(hasOwnedChildRetired(children[0]!, { group: true }), true)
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
  const calls: string[] = []
  const context = { quitting: false, secureTeardownReady: false, requestInteractiveQuit: () => calls.push('begin') }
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

test('quit with a settings draft defers teardown, rejects stale approval and keeps ordinary quit working', async () => {
  const calls: string[] = []
  let ready = false
  let decision = Promise.withResolvers<boolean>()
  const frame = {
    detached: false,
    executeJavaScript: async (source: string) => {
      if (source.includes('CustomEvent')) { calls.push('confirm'); return await decision.promise }
      calls.push('probe')
      return ready
    },
  }
  const context = {
    quitting: false, reviewingLauncherQuit: false, workbenchGeneration: 1,
    LAUNCHER_SETTINGS_QUIT_EVENT: 'tockteam-launcher-settings-quit',
    launcherHiddenVisualProofEnabled: false, launcherInactiveVisualProofEnabled: false,
    isEligibleDesktopRevealWindow: () => true,
    mainWindow: { webContents: { mainFrame: frame, isCrashed: () => false } },
    activateWorkbench: () => calls.push('reveal'),
    requestSecureQuit: (reason: string) => calls.push(reason),
    appendLog: () => calls.push('error'),
  }
  const code = ts.transpileModule(commandLinkMainBinding('requestInteractiveQuit') + '\nrequestInteractiveQuit', {
    compilerOptions: { target: ts.ScriptTarget.ES2024 },
  }).outputText
  const request = runInNewContext(code, context) as (reason: string) => Promise<void>
  const pending = request('native-quit')
  await request('tray')
  await pause(0)
  assert.deepEqual(calls, ['probe', 'reveal', 'confirm'])
  decision.resolve(false)
  await pending
  assert.deepEqual(calls.splice(0), ['probe', 'reveal', 'confirm'])
  decision = Promise.withResolvers<boolean>()
  const stale = request('tray')
  await pause(0)
  context.workbenchGeneration++
  decision.resolve(true)
  await stale
  assert.deepEqual(calls.splice(0), ['probe', 'reveal', 'confirm'])
  context.launcherInactiveVisualProofEnabled = true
  await request('launcher-command-quit')
  assert.deepEqual(calls.splice(0), ['probe', 'confirm', 'launcher-command-quit'])
  ready = true
  await request('tray')
  assert.deepEqual(calls.splice(0), ['probe', 'tray'])
  context.quitting = true
  await request('native-quit')
  assert.deepEqual(calls, [])
})

test('native quit waits for extension sign-out before ending the Desktop log', async () => {
  const { context, calls, quit } = quitContext(Promise.resolve())
  const signOut = Promise.withResolvers<void>()
  const closed = { close: async () => {} }
  Object.assign(context, {
    mainWindow: undefined, reviewingLauncherQuit: false, requestSecureQuit: quit,
    launcherResultImages: undefined, userRaycastIconAssets: undefined, userRaycastBuildStorage: undefined,
    userRaycastBuildAbort: undefined, userRaycastBuildDone: undefined, userRaycastBuildOwners: new Set(),
    userRaycastFetchAbort: undefined, userRaycastFetchDone: undefined, retryUserRaycastGitSourceCleanup: async () => {},
    commandShortcutIntents: undefined, commandShortcutRecording: undefined, commandShortcutRegistrations: undefined,
    userRaycastSelection: undefined, userRaycastApplications: closed, userRaycastSelections: closed,
    userRaycastApplicationHelper: closed, userRaycastClipboardPreparer: closed, trustedRaycast: undefined,
    discovery: closed, fileSearch: closed, network: closed, os: closed, terminal: closed, workflow: closed, local: closed, coreSearch: closed,
    userRaycastRefresh: { stop: async () => { calls.push('stop refresh') } },
    userRaycast: { close: async () => {
      calls.push('sign out')
      await signOut.promise
      context.appendLog()
    } },
    destroyUserRaycastMenu() {}, logStream: { end: () => calls.push('end log') },
  })
  const source = [
    `launcherCoreFlush = (${rootSearchMainBindings('flush')})`,
    commandLinkMainBinding('requestInteractiveQuit'),
    `(${commandLinkMainEvent('before-quit')})`,
  ].join('\n')
  const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  const beforeQuit = runInNewContext(code, context) as (event: { preventDefault(): void }) => void
  let prevented = 0
  const event = { preventDefault: () => { prevented++ } }
  beforeQuit(event)
  try {
    await pause(0)
    beforeQuit(event)
    assert.equal(prevented, 2)
    assert.equal(context.secureTeardownReady, false)
    assert.deepEqual(calls.slice(-2), ['stop refresh', 'sign out'])
  } finally {
    signOut.resolve()
    await context.secureTeardownPromise
  }
  beforeQuit(event)
  assert.equal(prevented, 2)
  assert.equal(calls.filter(call => call === 'sign out').length, 1)
  assert.deepEqual(calls.slice(-3), ['log', 'end log', 'quit'])
})
