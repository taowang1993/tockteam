import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { readUserRaycastWorkbenchSelectedText } from '../src/user-raycast-workbench-selection.ts'

function runner(document: Record<string, any>, selection: unknown = null) {
  const calls: unknown[][] = []
  const contents = {
    executeJavaScriptInIsolatedWorld: async (world: number, scripts: Array<{ code: string }>, userGesture: boolean) => {
      calls.push([world, scripts.length, userGesture])
      assert.equal(world, 1004); assert.equal(scripts.length, 1); assert.equal(userGesture, false)
      return runInNewContext(scripts[0]!.code, { document, window: { getSelection: () => selection } })
    },
  }
  return { calls, contents }
}

const current = () => true
const signal = () => new AbortController().signal

test('reads only the selected range from supported input and textarea controls', async () => {
  for (const type of ['text', 'search', 'url', 'tel']) {
    const f = runner({ activeElement: { tagName: 'INPUT', type, value: 'before exact text after', selectionStart: 7, selectionEnd: 17 } })
    assert.equal(await readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), 'exact text')
    assert.deepEqual(f.calls, [[1004, 1, false]])
  }
  const f = runner({ activeElement: { tagName: 'TEXTAREA', value: 'a\nselected\nz', selectionStart: 2, selectionEnd: 10 } })
  assert.equal(await readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), 'selected')
})

test('rejects password and unsupported input types without reading their value', async () => {
  for (const type of ['password', 'email', 'number', 'file', 'hidden']) {
    let valueReads = 0
    const activeElement = { tagName: 'INPUT', type, get value() { valueReads++; return 'secret' }, selectionStart: 0, selectionEnd: 6 }
    const f = runner({ activeElement })
    await assert.rejects(readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), /No valid selected text/)
    assert.equal(valueReads, 0)
  }
})

test('reads a noncollapsed one-range document selection and preserves exact whitespace', async () => {
  const f = runner({ activeElement: { tagName: 'BODY' } }, { isCollapsed: false, rangeCount: 1, toString: () => '  李\ntext  ' })
  assert.equal(await readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), '  李\ntext  ')
  for (const value of [null, { isCollapsed: true, rangeCount: 1, toString: () => 'x' }, { isCollapsed: false, rangeCount: 2, toString: () => 'x' }]) {
    const invalid = runner({ activeElement: { tagName: 'BODY' } }, value)
    await assert.rejects(readUserRaycastWorkbenchSelectedText(invalid.contents, current, signal()), /No valid selected text/)
  }
})

test('rejects iframe targets, invalid ranges and over-limit text', async () => {
  for (const activeElement of [
    { tagName: 'IFRAME' },
    { tagName: 'INPUT', type: 'text', value: 'x', selectionStart: 0, selectionEnd: 0 },
    { tagName: 'INPUT', type: 'text', value: 'x', selectionStart: -1, selectionEnd: 1 },
    { tagName: 'INPUT', type: 'text', value: 'x', selectionStart: 0, selectionEnd: Number.POSITIVE_INFINITY },
  ]) {
    const f = runner({ activeElement })
    await assert.rejects(readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), /No valid selected text/)
  }
  const f = runner({ activeElement: { tagName: 'BODY' } }, { isCollapsed: false, rangeCount: 1, toString: () => 'a'.repeat(65_537) })
  await assert.rejects(readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), /No valid selected text/)
})

test('rejects malformed and JSON-encoded oversize results from isolated execution', async () => {
  for (const result of ['', 1, '\ud800', '李'.repeat(22_000)]) {
    const contents = { executeJavaScriptInIsolatedWorld: async () => result }
    await assert.rejects(readUserRaycastWorkbenchSelectedText(contents, current, signal()), /No valid selected text/)
  }
})

test('walks nested shadow active elements with a bounded depth', async () => {
  const selected = { tagName: 'INPUT', type: 'text', value: 'selection', selectionStart: 0, selectionEnd: 9 }
  let active: any = selected
  for (let depth = 0; depth < 16; depth++) active = { tagName: 'DIV', shadowRoot: { activeElement: active } }
  const f = runner({ activeElement: active })
  assert.equal(await readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), 'selection')
  const tooDeep = { activeElement: { tagName: 'DIV', shadowRoot: { activeElement: active } } }
  await assert.rejects(readUserRaycastWorkbenchSelectedText(runner(tooDeep).contents, current, signal()), /No valid selected text/)
})

test('checks currentness and abort before and after isolated execution', async () => {
  let executions = 0
  const deferred = Promise.withResolvers<unknown>()
  const contents = { executeJavaScriptInIsolatedWorld: async () => { executions++; return deferred.promise } }
  await assert.rejects(readUserRaycastWorkbenchSelectedText(contents, () => false, signal()), /no longer current/)
  assert.equal(executions, 0)

  let currentNow = true
  const pending = readUserRaycastWorkbenchSelectedText(contents, () => currentNow, signal())
  currentNow = false; deferred.resolve('late result')
  await assert.rejects(pending, /no longer current/)

  const controller = new AbortController(), pendingAbort = Promise.withResolvers<unknown>()
  const abortingContents = { executeJavaScriptInIsolatedWorld: async () => pendingAbort.promise }
  const aborted = readUserRaycastWorkbenchSelectedText(abortingContents, current, controller.signal)
  controller.abort(); pendingAbort.resolve('late result')
  await assert.rejects(aborted, /no longer current/)
})

test('refuses when isolated-world execution is unavailable', async () => {
  await assert.rejects(readUserRaycastWorkbenchSelectedText({}, current, signal()), /unavailable/)
})
