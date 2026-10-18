import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { TextSelection } from '@milkdown/prose/state'
import type { EditorView } from '@milkdown/prose/view'
import type { EditorView as SourceEditorView } from '@codemirror/view'
import { undo, redo } from '@codemirror/commands'
import { SourceEditorRuntime } from '../src/source-editor-runtime.tsx'
import { afterEach, expect, it } from 'vitest'
import { LivePreviewEditorRuntime } from '../src/live-preview-editor-runtime.tsx'
import { clearFrontmatterProperties } from '../src/properties.ts'
import { blockAtMarkdownCursor, type MarkdownPaletteActions } from '../src/markdown-palette.ts'

afterEach(cleanup)

it('uses one Source editor transaction with exact mixed-line-ending undo, redo, and prior typing history', async () => {
  const original = '---\r\n# Keep this comment.\ntags: [study]\r\n# Keep another comment.\naliases: [Lesson]\r\n---\n# Lesson\r\n\nKeep this body.\r\n'
  let authored = original
  const native = { current: null as SourceEditorView | null }
  const capture = { current: null as MarkdownPaletteActions['captureReplacement'] | null }
  function Harness() {
    const [content, setContent] = useState(original)
    return <SourceEditorRuntime content={content} editorViewRef={native} captureReplacementRef={capture} onContentChange={source => { authored = source; setContent(source) }} />
  }
  const mounted = render(<Harness />)
  try {
    await waitFor(() => expect(native.current).not.toBeNull())
    expect(capture.current).toBeTypeOf('function')
    const editor = native.current!
    act(() => editor.dispatch({ changes: { from: editor.state.doc.length, insert: 'Typed work.' } }))
    await waitFor(() => expect(authored).toContain('Typed work.'))
    const typed = authored, cleared = clearFrontmatterProperties(typed)
    const replace = capture.current!()!
    act(() => { expect(replace(cleared)).toBe(true) })
    await waitFor(() => expect(authored).toBe(cleared))
    expect(native.current).toBe(editor)
    act(() => { expect(undo(editor)).toBe(true) })
    await waitFor(() => expect(authored).toBe(typed))
    act(() => { expect(redo(editor)).toBe(true) })
    await waitFor(() => expect(authored).toBe(cleared))
    act(() => { expect(undo(editor)).toBe(true); expect(undo(editor)).toBe(true) })
    await waitFor(() => expect(authored).toBe(original))
    expect(replace(cleared)).toBe(false)
  } finally { mounted.unmount() }
})

function fixture(original: string) {
  let authored = original
  const actions = { current: null as MarkdownPaletteActions | null }
  const native = { current: null as EditorView | null }
  let setExternalContent: (source: string) => void = () => {}
  function Harness() {
    const [content, setContent] = useState(original)
    setExternalContent = setContent
    return <LivePreviewEditorRuntime content={content} paletteActionsRef={actions} editorViewRef={native} onMarkdownChange={source => { authored = source; setContent(source) }} />
  }
  const view = render(<Harness />)
  return { actions, native, get authored() { return authored }, view, setContent: (source: string) => setExternalContent(source) }
}

it('clears only the authored properties in one native Live Preview history event, including exact-byte undo and redo', async () => {
  const original = '---\r\n# Keep this comment.\r\naliases: [Lesson]\r\nreviewed: false\r\n---\r\n# Lesson\r\n\r\nKeep **all** body spacing.\r\n'
  const owner = fixture(original)
  try {
    await waitFor(() => expect(owner.actions.current?.captureInsertion).toBeTypeOf('function'), { timeout: 5000 })
    expect(owner.actions.current?.captureReplacement).toBeTypeOf('function')
    const editor = owner.view.container.querySelector<HTMLElement>('.ProseMirror')!
    const replace = owner.actions.current!.captureReplacement()!
    const cleared = clearFrontmatterProperties(original)
    act(() => { expect(replace(cleared)).toBe(true) })
    await waitFor(() => expect(owner.authored).toBe(cleared))
    expect(owner.view.container.querySelector('.ProseMirror')).toBe(editor)
    expect(editor.textContent).toContain('Keep all body spacing.')
    fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true })
    await waitFor(() => expect(owner.authored).toBe(original))
    fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: true })
    await waitFor(() => expect(owner.authored).toBe(cleared))
    expect(replace(original)).toBe(false)
  } finally { owner.view.unmount() }
}, 15_000)

it('keeps the current native cursor and earlier typing history when replacing a later authored body span', async () => {
  const original = '# Lesson\n\nFirst paragraph.\n\nSecond paragraph.\n'
  const owner = fixture(original)
  try {
    await waitFor(() => expect(owner.actions.current?.captureReplacement).toBeTypeOf('function'))
    const editor = owner.view.container.querySelector<HTMLElement>('.ProseMirror')!
    const beforeTyping = owner.native.current!.state.doc.textContent
    act(() => owner.native.current!.dispatch(owner.native.current!.state.tr.insertText('Typed ', 1)))
    await waitFor(() => expect(owner.authored).toContain('Typed Lesson'))
    const typed = owner.authored
    const next = typed.replace('First paragraph.', 'First paragraph. ^tt-block-1234')
    const cursor = owner.native.current!.state.selection.from
    const replace = owner.actions.current!.captureReplacement()!
    act(() => { expect(replace(next)).toBe(true) })
    await waitFor(() => expect(owner.authored).toBe(next))
    expect(owner.native.current!.state.selection.from).toBe(cursor)
    expect(owner.view.container.querySelector('.ProseMirror')).toBe(editor)
    expect(editor.textContent).toContain('^tt-block-1234')
    fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true })
    await waitFor(() => expect(owner.authored).toBe(typed))
    fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true })
    await waitFor(() => expect(owner.native.current!.state.doc.textContent).toBe(beforeTyping))
    expect(owner.authored).not.toContain('Typed Lesson')
  } finally { owner.view.unmount() }
})

it.each(['selection', 'typing', 'external content', 'unmount'] as const)('rejects a captured authored change after %s', async reason => {
  const original = '# Lesson\n\nA paragraph.\n'
  const owner = fixture(original)
  try {
    await waitFor(() => expect(owner.actions.current?.captureReplacement).toBeTypeOf('function'))
    const replace = owner.actions.current!.captureReplacement()!
    act(() => {
      if (reason === 'selection') owner.native.current!.dispatch(owner.native.current!.state.tr.setSelection(TextSelection.create(owner.native.current!.state.doc, 2)))
      else if (reason === 'typing') owner.native.current!.dispatch(owner.native.current!.state.tr.insertText('X', 1))
      else if (reason === 'external content') owner.setContent(original + '\nAn external edit.\n')
      else owner.view.unmount()
    })
    const authored = owner.authored
    act(() => { expect(replace(original + '\nDo not insert.\n')).toBe(false) })
    expect(owner.authored).toBe(authored)
  } finally { owner.view.unmount() }
})

it('maps the native block under the cursor to the exact authored paragraph, not the first identical paragraph', async () => {
  const original = '---\r\ntags: [study]\r\n---\r\n# Lesson\r\n\r\nRepeated paragraph.\r\n\r\nRepeated paragraph.\r\n'
  const owner = fixture(original)
  try {
    await waitFor(() => expect(owner.actions.current?.captureReplacement).toBeTypeOf('function'))
    expect(owner.actions.current?.blockAtCursor).toBeTypeOf('function')
    let position = 0
    owner.native.current!.state.doc.forEach((node, offset, index) => { if (index === 2) position = offset + 3 })
    act(() => owner.native.current!.dispatch(owner.native.current!.state.tr.setSelection(TextSelection.create(owner.native.current!.state.doc, position))))
    expect(owner.actions.current!.blockAtCursor()).toEqual(blockAtMarkdownCursor(original, original.lastIndexOf('Repeated paragraph.') + 3))
    expect(owner.authored).toBe(original)
  } finally { owner.view.unmount() }
})

it('rejects an oversized authored change without changing the native document or published source', async () => {
  const original = '# Lesson\n'
  const owner = fixture(original)
  try {
    await waitFor(() => expect(owner.actions.current?.captureReplacement).toBeTypeOf('function'))
    const replace = owner.actions.current!.captureReplacement()!
    act(() => { expect(replace('x'.repeat(2_000_001))).toBe(false) })
    expect(owner.authored).toBe(original)
    expect(owner.native.current!.state.doc.textContent).toBe('Lesson')
  } finally { owner.view.unmount() }
})
