import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const digest = 'a'.repeat(64), flush = () => new Promise(resolve => setImmediate(resolve))
const identity = { extensionId: 'owner-fixture', revision: 0 }, launch = { digest, command: 'source', title: 'Primary Command', subtitle: 'Primary Subtitle', arguments: [{ name: 'query', type: 'text', placeholder: 'Primary Query', required: false }, { name: 'secret', type: 'password', placeholder: 'Primary Password', required: false }] }
const ready = (sessionId: string, title: string) => ({ ...identity, sessionId, type: 'ready', root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { id: 'row', title }, children: [] }] }] } })
const handoff = (sessionId: string, mode = 'no-view') => ({ ...identity, sessionId, type: 'launching', mode, launch: { digest, command: 'target', title: 'Target Command', subtitle: 'Target Subtitle', arguments: [] } })

test('a Host handoff displays target-owned mode and subtitle, retires old controls, and never reuses primary argument drafts', async t => {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document; let emit: (message: any) => void = () => {}
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch }), onUserRaycastView: (callback: any) => { emit = callback; return () => {} } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const query = document.querySelector<HTMLInputElement>('[aria-label="Primary Query"]')!, password = document.querySelector<HTMLInputElement>('[aria-label="Primary Password"]')!
  query.value = 'Primary Draft Only'; password.value = 'Clear on Handoff'; emit(ready('source-session', 'Source View'))
  const oldRow = document.querySelector('[data-item-id="row"]')!
  emit(handoff('target-session'))
  assert.equal(oldRow.isConnected, false, 'A retired source must not leave clickable content')
  assert.equal(view.element.querySelector('h2')!.textContent, 'Target Command'); assert.equal(document.querySelector('[data-user-raycast-command-subtitle]')!.textContent, 'Target Subtitle')
  assert.equal(password.value, ''); assert.equal(query.value, 'Primary Draft Only'); assert.equal(query.closest('fieldset')!.hidden, false); assert.equal(query.closest('fieldset')!.disabled, false)
  emit({ ...identity, type: 'metadata', sessionId: 'source-session', digest, command: 'source', subtitle: 'Retired' }); assert.equal(document.querySelector('[data-user-raycast-command-subtitle]')!.textContent, 'Target Subtitle')
  emit(ready('target-session', 'Must Not Render in No-View')); assert.match(view.element.textContent!, /Running Command/); assert.doesNotMatch(view.element.textContent!, /Must Not Render/)
  emit(ready('source-session', 'Late Source View')); assert.doesNotMatch(view.element.textContent!, /Late Source View/)
  emit({ ...identity, type: 'metadata', sessionId: 'target-session', digest, command: 'target', subtitle: '<b>Target Updated 李</b>' }); assert.equal(document.querySelector('[data-user-raycast-command-subtitle]')!.textContent, '<b>Target Updated 李</b>'); assert.equal(view.element.querySelector('b'), null)
  emit({ ...identity, type: 'outcome', sessionId: 'target-session', eventId: 'run', succeeded: true, message: '' }); assert.match(view.element.textContent!, /Command Complete/)
})

test('a foreground view remains visible when the saved primary is a no-view command and late source results are ignored', async t => {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document; let emit: (message: any) => void = () => {}
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, mode: 'no-view', launch }), onUserRaycastView: (callback: any) => { emit = callback; return () => {} } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  emit(ready('source-session', 'Source')); emit(handoff('target-session', 'view')); emit(ready('target-session', 'Target View'))
  assert.match(view.element.textContent!, /Target View/); assert.doesNotMatch(view.element.textContent!, /Starting Command/, 'Ready views must not retain startup progress')
  emit({ ...identity, type: 'outcome', sessionId: 'source-session', eventId: 'run', succeeded: false, message: 'Retired Failure' }); assert.doesNotMatch(view.element.textContent!, /Retired Failure/)
  emit({ ...handoff('forged-session', 'view'), path: '/private/not-authority' }); assert.match(view.element.textContent!, /Target View/, 'Invalid handoff data cannot retire the current view')
})

test('an approved target startup subtitle survives the new panel’s still-pending primary-state read', async t => {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document, state = Promise.withResolvers<unknown>(); let emit: (message: any) => void = () => {}
  const bridge = { userRaycastState: () => state.promise, onUserRaycastView: (callback: any) => { emit = callback; return () => {} } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() })
  emit(handoff('target-session', 'view')); emit({ ...identity, type: 'metadata', sessionId: 'target-session', digest, command: 'target', subtitle: 'Updated Before State' })
  state.resolve({ installed: true, enabled: true, digest, hasPrevious: false, mode: 'no-view', launch }); await flush()
  assert.equal(document.querySelector('[data-user-raycast-command-subtitle]')!.textContent, 'Updated Before State'); assert.equal(view.element.querySelector('h2')!.textContent, 'Target Command')
})

test('a retired source action’s late failure cannot clear or overwrite the replacement view', async t => {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document, receipt = Promise.withResolvers<void>(); let emit: (message: any) => void = () => {}
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch }), onUserRaycastView: (callback: any) => { emit = callback; return () => {} }, userRaycastEvent: () => receipt.promise } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const source = ready('source-session', 'Source'); (source.root.children[0]!.children[0]!.children as unknown[]).push({ type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Launch', actionEventId: 'action-0' }, children: [] }] })
  emit(source); document.querySelector<HTMLButtonElement>('[data-user-raycast-action="action-0"]')!.click(); await flush()
  emit(handoff('target-session', 'view')); emit(ready('target-session', 'Target View')); receipt.reject(Error('Old Source Failure')); await flush()
  assert.match(view.element.textContent!, /Target View/); assert.doesNotMatch(view.element.textContent!, /Old Source Failure/)
})

test('returning to a primary exposes its required inputs without borrowing target values or retiring the target first', async t => {
  for (const keepDraft of [true, false]) await t.test(keepDraft ? 'existing primary drafts' : 'fresh target panel', async t => {
    const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document, requests: unknown[] = []; let emit: (message: any) => void = () => {}
    const required = { ...launch, arguments: launch.arguments.map(argument => ({ ...argument, required: true })) }
    const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch: required }), onUserRaycastView: (callback: any) => { emit = callback; return () => {} }, userRaycastOpen: async (request: unknown) => { requests.push(request) } } as unknown as LauncherPreloadBridge
    const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
    const query = document.querySelector<HTMLInputElement>('[aria-label="Primary Query"]')!, password = document.querySelector<HTMLInputElement>('[aria-label="Primary Password"]')!
    if (keepDraft) { query.value = 'Kept Primary Query'; password.value = 'Old Secret Must Be Cleared' }
    emit(handoff('target-session', 'view')); emit(ready('target-session', 'Target Remains Available'))
    document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
    assert.deepEqual(requests, []); assert.match(view.element.textContent!, /Target Remains Available/)
    assert.equal(query.closest('fieldset')!.hidden, false, 'Required primary input errors must be visible')
    assert.equal(query.closest('fieldset')!.disabled, false, 'The primary editor must remain usable before a valid replacement is submitted')
    assert.equal(query.value, keepDraft ? 'Kept Primary Query' : ''); assert.equal(password.value, '')
    query.value = 'Primary Query Only'; password.value = 'New Non-Real Password'
    document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
    assert.deepEqual(requests, [{ digest, arguments: { query: 'Primary Query Only', secret: 'New Non-Real Password' } }]); assert.equal(password.value, '')
  })
})

test('the production launcher mounts an owned handoff even when no compatibility panel was open', async t => {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch }), onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const context = { isMac: true, document, bridge, root: document.body, createUserRaycastView, isUserRaycastViewMessage, userHudOwner: undefined, userView: undefined as ReturnType<typeof createUserRaycastView> | undefined, userFeedback: undefined as ReturnType<typeof createUserRaycastView> | undefined, userFeedbackShortcutActionId: undefined, commandShortcut: undefined, clearUserFeedback: undefined as unknown, invokingInstalledCommand: false, installedInvocationSession: undefined, installedInvocationView: undefined, activeLocalTool: undefined as HTMLElement | undefined, activeLocalToolId: undefined, workflowInteractionBlocked: () => true, closeLocalTool: () => {}, hideLauncherControls: () => {}, openUserRaycastTool: undefined as unknown }
  t.after(() => { context.userView?.dispose(); dom.window.close() })
  const source = ts.createSourceFile('launcher.ts', readFileSync(new URL('../src/launcher.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true), mounts: string[] = [], listeners: string[] = [], feedbackCleanups: string[] = []
  const find = (node: ts.Node): void => { if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'openUserRaycastTool') mounts.push(node.initializer!.getText(source)); if (ts.isVariableDeclaration(node) && node.name.getText(source) === 'clearUserFeedback') feedbackCleanups.push(node.initializer!.getText(source)); if (ts.isCallExpression(node) && node.expression.getText(source) === 'bridge.onUserRaycastView') listeners.push(node.arguments[0]!.getText(source)); ts.forEachChild(node, find) }; find(source); assert.equal(mounts.length, 1); assert.equal(listeners.length, 1); assert.equal(feedbackCleanups.length, 1)
  const evaluate = (code: string): any => runInNewContext(ts.transpileModule(`(${code})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  context.openUserRaycastTool = evaluate(mounts[0]!); context.clearUserFeedback = evaluate(feedbackCleanups[0]!); const receive = evaluate(listeners[0]!); receive(handoff('target-session', 'view')); await flush()
  assert.ok(context.userView); assert.equal(document.querySelector('h2')!.textContent, 'Target Command'); assert.equal(document.querySelector('[data-user-raycast-command-subtitle]')!.textContent, 'Target Subtitle')
  const mounted = context.userView; receive(handoff('next-session', 'view')); assert.equal(context.userView, mounted, 'Existing panel owns its direct subscription and is not remounted')
})

test('handoff declarations carry only bounded exact data and never target paths or argument values', () => {
  const value = handoff('target-session', 'view'); assert.equal(isUserRaycastViewMessage(value), true)
  for (const patch of [{ sessionId: '' }, { revision: 1 }, { mode: 'tool' }, { path: '/private/no' }, { arguments: { query: 'private' } }, { launch: { ...value.launch, context: { secret: 'no' } } }]) assert.equal(isUserRaycastViewMessage({ ...value, ...patch }), false)
})
