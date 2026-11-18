import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error Existing first-party source-binding extractor.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

test('an owned workbench proof reuses Main selection and Paste ownership checks', async () => {
  const bindings = argumentMainBindings({ workbenchEffects: true })
  const calls: string[] = []
  const prior = {
    insertText: async () => {},
    isCurrent: () => true,
    readSelectedText: async () => { calls.push('selection'); return 'Owned Selected Text 李' },
    pasteClipboard: (write: () => boolean, current: () => boolean) => {
      assert.equal(current(), true)
      assert.equal(write(), true)
      calls.push('paste')
    },
  }
  const window = {
    isDestroyed: () => false, hide: () => calls.push('hide'), isVisible: () => false,
    webContents: { id: 61, isDestroyed: () => false },
  }
  const context = {
    Error, quitting: false, trustedRaycastDenyEffectsProofEnabled: false,
    trustedRaycastOrigin: { current: prior }, command: { mode: 'view' },
    BrowserWindow: { getAllWindows: () => [window] },
    launcherWindowRegistry: { roleOf: () => 'launcher' },
    trustedCandidateRoot: '/fixture', join: (...parts: string[]) => parts.join('/'),
    userRaycastClipboardPreparer: {},
    userRaycastSelections: {
      forSession: () => async () => { throw Error('External selection prohibited') },
      targetForSession: () => { throw Error('External Paste prohibited') },
    },
    pasteUserRaycastMacClipboard: async (_path: string, _request: unknown, target: typeof prior, current: () => boolean, hide: () => void) => {
      assert.equal(current(), true)
      target.pasteClipboard(() => true, current)
      hide()
    },
  }
  const evaluate = (source: string) => {
    assert.equal(typeof source, 'string', 'The production provider must be extracted')
    return runInNewContext(ts.transpileModule(`(${source})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context)
  }
  const owner = { webContentsId: 61 }
  const read = evaluate(bindings.workbenchSelectionRead)(owner, 'view', 'userInitiated')
  const paste = evaluate(bindings.workbenchPasteClipboard)(owner, 'view', 'userInitiated')
  assert.equal(await read(owner, { kind: 'text' }, () => true, new AbortController().signal), 'Owned Selected Text 李')
  await paste(owner, { kind: 'copy', concealed: false, content: { text: 'Owned Paste 李' } }, () => true)
  assert.deepEqual(calls, ['selection', 'paste', 'hide'])
  calls.length = 0
  await assert.rejects(read({ webContentsId: 62 }, { kind: 'text' }, () => true, new AbortController().signal), /Selection is unavailable/)
  await assert.rejects(paste(owner, { kind: 'copy', concealed: false, content: { text: 'Owned Paste 李' } }, () => false), /Paste is unavailable/)
  assert.deepEqual(calls, [])
})
