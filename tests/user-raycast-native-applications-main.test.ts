import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { test } from 'node:test'
import type { UserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'
import { readUserRaycastClipboard, type UserRaycastClipboardRequest } from '../src/user-raycast-clipboard.ts'

function mainFactory(name = 'applicationLookupForSession'): string {
  const source = ts.createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ts.ScriptTarget.ES2024, true)
  const factories: string[] = []
  const visit = (node: ts.Node): void => {
    if (ts.isNewExpression(node) && node.expression.getText(source) === 'UserRaycastManager') {
      const options = node.arguments?.[0]
      if (options && ts.isObjectLiteralExpression(options)) for (const property of options.properties) {
        if (ts.isPropertyAssignment(property) && property.name.getText(source) === name) factories.push(property.initializer.getText(source))
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)
  assert.equal(factories.length, 1, `Desktop must bind one finite ${name} reader`)
  return ts.transpileModule(`(${factories[0]})`, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
}

test('Main binds private clipboard reads to a live owner, the fixed Electron APIs and proof-mode denial', () => {
  let destroyed = false, contentsDestroyed = false, current = true, menuActive = false, calls = 0
  const owner = { webContentsId: 31 }, signal = new AbortController().signal
  const context = {
    trustedRaycastDenyEffectsProofEnabled: false, readUserRaycastClipboard,
    userRaycast: { get menuActive() { return menuActive } },
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => destroyed, webContents: { id: 31, isDestroyed: () => contentsDestroyed } }] },
    clipboard: {
      availableFormats: () => { calls++; return ['text/plain', 'text/html'] }, readText: () => { calls++; return 'Private Fixture' },
      readHTML: () => { calls++; return '<p>Inert</p>' }, read: (format: string) => { calls++; assert.equal(format, 'public.file-url'); return 'file:///fixture/Private%20Note.md' },
    },
  }
  const read = runInNewContext(mainFactory('clipboardRead'), context) as (owner: { webContentsId: number }, request: UserRaycastClipboardRequest, current: () => boolean, signal: AbortSignal) => unknown
  const invoke = (actualOwner = owner, actualSignal = signal) => read(actualOwner, { kind: 'content' }, () => current, actualSignal)
  context.trustedRaycastDenyEffectsProofEnabled = true; assert.throws(invoke, /no longer current/); context.trustedRaycastDenyEffectsProofEnabled = false
  destroyed = true; assert.throws(invoke, /no longer current/); destroyed = false
  contentsDestroyed = true; assert.throws(invoke, /no longer current/); contentsDestroyed = false
  current = false; assert.throws(invoke, /no longer current/); current = true
  assert.throws(() => invoke({ webContentsId: 99 }), /no longer current/)
  const aborted = new AbortController(); aborted.abort(); assert.throws(() => invoke(owner, aborted.signal), /no longer current/)
  assert.equal(calls, 0)
  assert.deepEqual(invoke(), { text: 'Private Fixture', html: '<p>Inert</p>', file: '/fixture/Private Note.md' }); assert.equal(calls, 4)
  destroyed = true; menuActive = true
  assert.deepEqual(invoke(), { text: 'Private Fixture', html: '<p>Inert</p>', file: '/fixture/Private Note.md' })
  context.trustedRaycastDenyEffectsProofEnabled = true; assert.throws(invoke, /no longer current/)
  assert.equal(calls, 8)
})

test('Main binds app reads to the original live window/session and proof-mode denial', async () => {
  let destroyed = false, contentsDestroyed = false, windowId = 31, current = true, menuActive = false
  const modes: string[] = [], calls: UserRaycastApplicationLookup[] = []
  const context = {
    trustedRaycastDenyEffectsProofEnabled: false,
    userRaycastApplications: { forSession: (mode: string) => {
      modes.push(mode)
      return async (request: UserRaycastApplicationLookup, isCurrent: () => boolean, signal: AbortSignal) => {
        if (!isCurrent() || signal.aborted) throw Error('Application lookup is unavailable')
        calls.push(request); return []
      }
    } },
    userRaycast: { get menuActive() { return menuActive } },
    BrowserWindow: { getAllWindows: () => [{ isDestroyed: () => destroyed, webContents: { id: windowId, isDestroyed: () => contentsDestroyed } }] },
  }
  type Owner = { webContentsId: number }
  type Provider = (owner: Owner, request: UserRaycastApplicationLookup, current: () => boolean, signal: AbortSignal) => Promise<unknown>
  const factory = runInNewContext(mainFactory(), context) as (owner: Owner, mode: 'view' | 'no-view' | 'menu-bar') => Provider
  const owner = { webContentsId: 31 }, read = factory(owner, 'view'), request = { kind: 'all' as const }, signal = new AbortController().signal
  const invoke = (actualOwner = owner) => read(actualOwner, request, () => current, signal)
  assert.deepEqual(modes, ['view'])
  context.trustedRaycastDenyEffectsProofEnabled = true; await assert.rejects(invoke(), /unavailable/); context.trustedRaycastDenyEffectsProofEnabled = false
  destroyed = true; await assert.rejects(invoke(), /unavailable/); destroyed = false
  contentsDestroyed = true; await assert.rejects(invoke(), /unavailable/); contentsDestroyed = false
  windowId = 99; await assert.rejects(invoke(), /unavailable/); windowId = 31
  current = false; await assert.rejects(invoke(), /unavailable/); current = true
  await assert.rejects(invoke({ webContentsId: 99 }), /unavailable/)
  assert.deepEqual(calls, [])
  assert.deepEqual(await invoke(), []); assert.deepEqual(calls, [request])
  destroyed = true; menuActive = true
  await factory(owner, 'menu-bar')(owner, request, () => true, signal)
  assert.equal(calls.length, 2)
  current = false; await assert.rejects(invoke(), /unavailable/); assert.equal(calls.length, 2)
})
