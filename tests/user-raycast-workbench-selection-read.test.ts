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

function documentSelection(text: string) {
  const node = { nodeType: 3, length: text.length, firstChild: null }
  return { isCollapsed: false, rangeCount: 1, getRangeAt: () => ({ commonAncestorContainer: node, startContainer: node, startOffset: 0, endContainer: node, endOffset: node.length, intersectsNode: () => true }), toString: () => text }
}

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
  const f = runner({ activeElement: { tagName: 'BODY' } }, documentSelection('  李\ntext  '))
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
  const f = runner({ activeElement: { tagName: 'BODY' } }, documentSelection('a'.repeat(65_537)))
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

test('refuses a huge document range before copying its selected text', async () => {
  let copies = 0
  const node = { nodeType: 3, length: 1_000_000, firstChild: null }
  const range = { commonAncestorContainer: node, startContainer: node, startOffset: 0, endContainer: node, endOffset: node.length, intersectsNode: () => true }
  const selection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => { copies++; return 'x'.repeat(65_537) } }
  const f = runner({ activeElement: { tagName: 'BODY' } }, selection)
  await assert.rejects(readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), /No valid selected text/)
  assert.equal(copies, 0, 'Refuse the over-limit DOM range before calling Selection.toString')
})

type RangeNode = { nodeType: number; length: number; firstChild: RangeNode | null; nextSibling: RangeNode | null; parentNode: RangeNode | null }
const textNode = (length: number): RangeNode => ({ nodeType: 3, length, firstChild: null, nextSibling: null, parentNode: null })
function elementNode(children: RangeNode[]): RangeNode {
  const node = { ...textNode(0), nodeType: 1, firstChild: children[0] ?? null }
  for (let index = 0; index < children.length; index++) { children[index]!.parentNode = node; children[index]!.nextSibling = children[index + 1] ?? null }
  return node
}

test('preflights only selected text offsets and preserves normal browser selection output', async () => {
  const first = textNode(40_000), middle = textNode(30_000), last = textNode(40_000)
  const root = elementNode([first, elementNode([middle]), last]), expected = 'a'.repeat(10_000)+'b'.repeat(30_000)+'c'.repeat(10_000)
  let copies = 0
  const range = { commonAncestorContainer: root, startContainer: first, startOffset: 30_000, endContainer: last, endOffset: 10_000, intersectsNode: () => true }
  const selection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => { copies++; return expected } }
  assert.equal(await readUserRaycastWorkbenchSelectedText(runner({ activeElement: { tagName: 'BODY' } }, selection).contents, current, signal()), expected)
  assert.equal(copies, 1)
})

test('a small selection in a huge text node does not copy the whole node', async () => {
  const node = textNode(1_000_000), expected = '  selected 李  '
  const range = { commonAncestorContainer: node, startContainer: node, startOffset: 500_000, endContainer: node, endOffset: 500_000+expected.length, intersectsNode: () => true }
  let copies = 0
  const selection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => { copies++; return expected } }
  assert.equal(await readUserRaycastWorkbenchSelectedText(runner({ activeElement: { tagName: 'BODY' } }, selection).contents, current, signal()), expected)
  assert.equal(copies, 1)
})

test('document-range preflight skips unselected subtrees instead of inspecting their large text', async () => {
  const ignored = elementNode([textNode(1_000_000)]), selected = textNode(5), root = elementNode([ignored, selected])
  let copies = 0, inspectedIgnoredText = false
  const range = { commonAncestorContainer: root, startContainer: selected, startOffset: 0, endContainer: selected, endOffset: 5,
    intersectsNode: (node: RangeNode) => { if (node === ignored.firstChild) inspectedIgnoredText = true; return node !== ignored },
  }
  const selection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => { copies++; return 'hello' } }
  assert.equal(await readUserRaycastWorkbenchSelectedText(runner({ activeElement: { tagName: 'BODY' } }, selection).contents, current, signal()), 'hello')
  assert.equal(copies, 1); assert.equal(inspectedIgnoredText, false)
})

test('the total selected text budget applies across nodes before any string copy', async () => {
  const first = textNode(40_000), last = textNode(30_000), root = elementNode([first, last])
  let copies = 0
  const range = { commonAncestorContainer: root, startContainer: first, startOffset: 0, endContainer: last, endOffset: last.length, intersectsNode: () => true }
  const selection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => { copies++; return 'oversized' } }
  await assert.rejects(readUserRaycastWorkbenchSelectedText(runner({ activeElement: { tagName: 'BODY' } }, selection).contents, current, signal()), /No valid selected text/)
  assert.equal(copies, 0)
})

test('markup-only document selections obey the DOM-node budget before conversion', async () => {
  for (const children of [4095, 4096]) {
    const root = elementNode(Array.from({ length: children }, () => elementNode([])))
    let copies = 0
    const range = { commonAncestorContainer: root, startContainer: root, startOffset: 0, endContainer: root, endOffset: children, intersectsNode: () => true }
    const selection = { isCollapsed: false, rangeCount: 1, getRangeAt: () => range, toString: () => { copies++; return '\n'.repeat(children) } }
    const pending = readUserRaycastWorkbenchSelectedText(runner({ activeElement: { tagName: 'BODY' } }, selection).contents, current, signal())
    if (children === 4095) assert.equal(await pending, '\n'.repeat(children))
    else await assert.rejects(pending, /No valid selected text/)
    assert.equal(copies, children === 4095 ? 1 : 0)
  }
})

for (const tagName of ['INPUT', 'TEXTAREA']) {
  test('workbench read rejects a range ending past the current ' + tagName + ' value', async () => {
    const activeElement = { tagName, type: 'search', value: 'prefix選', selectionStart: 6, selectionEnd: 8 }
    const f = runner({ activeElement })
    await assert.rejects(readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), /No valid selected text/)
  })
}

test('workbench read refuses a non-string control value without invoking its slice', async () => {
  let slices = 0
  const value = { length: 3, slice() { slices++; return 'abc' } }
  const f = runner({ activeElement: { tagName: 'TEXTAREA', selectionStart: 0, selectionEnd: 3, value } })
  await assert.rejects(readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), /No valid selected text/)
  assert.equal(slices, 0)
})

for (const reason of ['replacement', 'abort']) {
  test('workbench read reports a retired selection on late rejection after ' + reason, async () => {
    const deferred = Promise.withResolvers<unknown>()
    const contents = { executeJavaScriptInIsolatedWorld: () => deferred.promise }
    const controller = new AbortController()
    let live = true
    const result = readUserRaycastWorkbenchSelectedText(contents, () => live, controller.signal)
    if (reason === 'abort') controller.abort()
    else live = false
    deferred.reject(Error('isolated failure'))
    await assert.rejects(result, { message: 'The captured selection is no longer current' })
  })
}

for (const how of ['throw', 'rejection']) {
  test('workbench read normalizes an isolated execution ' + how + ' for a current selection', async () => {
    const contents = { executeJavaScriptInIsolatedWorld() {
      const failure = Error('isolated failure')
      if (how === 'throw') throw failure
      return Promise.reject(failure)
    } }
    await assert.rejects(readUserRaycastWorkbenchSelectedText(contents, current, signal()), {
      message: 'Selected text is unavailable in the captured window',
    })
  })
}

test('workbench read preserves an exact UTF-16 suffix and reads the control value once', async () => {
  let reads = 0
  const suffix = ' 李🌱\n'
  const activeElement = { tagName: 'TEXTAREA', selectionStart: 1, selectionEnd: 1 + suffix.length,
    get value() { reads++; return 'a' + suffix } }
  const f = runner({ activeElement })
  assert.equal(await readUserRaycastWorkbenchSelectedText(f.contents, current, signal()), suffix)
  assert.equal(reads, 1)
})
