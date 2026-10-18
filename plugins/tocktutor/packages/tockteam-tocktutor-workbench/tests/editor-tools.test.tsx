import { act, cleanup, render, waitFor } from '@testing-library/react'
import { redo, undo } from '@codemirror/commands'
import { EditorSelection } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { afterEach, expect, it, vi } from 'vitest'
import { SourceEditor } from '../src/source-editor.tsx'

afterEach(cleanup)

it('shows line numbers without replacing the Source view, selections, draft, scroll, or undo history', async () => {
  const editor = { current: null as unknown | null }
  const original = 'one\r\ntwo\r\nsix'
  let content = original
  const props = { content, editorViewRef: editor, onContentChange: (next: string) => { content = next } }
  const view = render(<SourceEditor {...props} />)
  await waitFor(() => expect(editor.current).not.toBeNull(), { timeout: 5000 })
  const native = editor.current as EditorView
  expect(view.container.querySelector('.cm-lineNumbers')).toBeNull()
  act(() => native.dispatch({ changes: { from: 0, insert: 'Draft ' }, selection: EditorSelection.create([EditorSelection.cursor(7), EditorSelection.cursor(11)], 1) }))
  const selection = native.state.selection
  native.scrollDOM.scrollTop = 42
  view.rerender(<SourceEditor {...props} content={content} showLineNumbers />)
  await waitFor(() => expect(view.container.querySelector('.cm-lineNumbers')).not.toBeNull())
  expect(editor.current).toBe(native)
  expect(native.state.selection.eq(selection)).toBe(true)
  expect(native.scrollDOM.scrollTop).toBe(42)
  expect(content).toBe('Draft one\r\ntwo\r\nsix')
  view.rerender(<SourceEditor {...props} content={content} showLineNumbers={false} />)
  expect(view.container.querySelector('.cm-lineNumbers')).toBeNull()
  act(() => { expect(undo(native)).toBe(true) })
  expect(content).toBe(original)
  act(() => { expect(redo(native)).toBe(true) })
  expect(content).toBe('Draft one\r\ntwo\r\nsix')
  view.rerender(<SourceEditor {...props} content="Authoritative peer text" showLineNumbers />)
  expect(view.container.querySelector('.cm-lineNumbers')).not.toBeNull()
  expect(native.state.doc.toString()).toBe('Authoritative peer text')
  expect(undo(native)).toBe(false)
})

it('adds cursors through native Source commands and edits all ranges in one undoable transaction', async () => {
  const editor = { current: null as unknown | null }
  const cursor = { current: null as ((direction: 'above' | 'below') => boolean) | null }
  const original = 'one\r\ntwo\r\nsix'
  let content = original
  render(<SourceEditor content={content} editorViewRef={editor} cursorCommandRef={cursor} onContentChange={next => { content = next }} />)
  await waitFor(() => expect(cursor.current).toBeTypeOf('function'), { timeout: 5000 })
  const native = editor.current as EditorView
  // jsdom has no column geometry; nonzero-column placement is verified in Desktop.
  act(() => native.dispatch({ selection: { anchor: 4 } }))
  act(() => { expect(cursor.current!('above')).toBe(true) })
  expect(native.state.selection.ranges.map(range => range.head)).toEqual([0, 4])
  act(() => { expect(cursor.current!('below')).toBe(true) })
  expect(native.state.selection.ranges.map(range => native.state.doc.lineAt(range.head).number)).toEqual([1, 2, 3])
  expect(content).toBe(original)
  act(() => native.dispatch(native.state.replaceSelection('X')))
  expect(content).toBe('Xone\r\nXtwo\r\nsixX')
  act(() => { expect(undo(native)).toBe(true) })
  expect(content).toBe(original)
  act(() => { expect(redo(native)).toBe(true) })
  expect(content).toBe('Xone\r\nXtwo\r\nsixX')
})

it('keeps Source focused at the first and last line without changing text or adding duplicate cursors', async () => {
  const editor = { current: null as unknown | null }
  const cursor = { current: null as ((direction: 'above' | 'below') => boolean) | null }
  const onContentChange = vi.fn()
  const rendered = render(<SourceEditor content="Only one line" editorViewRef={editor} cursorCommandRef={cursor} onContentChange={onContentChange} />)
  await waitFor(() => expect(cursor.current).toBeTypeOf('function'), { timeout: 5000 })
  const native = editor.current as EditorView
  const captured = cursor.current!
  act(() => { expect(captured('above')).toBe(false) })
  expect(native.hasFocus).toBe(true)
  act(() => { expect(captured('below')).toBe(false) })
  expect(native.state.selection.ranges).toHaveLength(1)
  expect(onContentChange).not.toHaveBeenCalled()
  rendered.unmount()
  expect(cursor.current).toBeNull()
  expect(captured('below')).toBe(false)
})

it.each([{ editable: false }, { livePreview: true }])('does not add Source cursors to an unavailable editor %j', async options => {
  const editor = { current: null as unknown | null }
  const cursor = { current: null as ((direction: 'above' | 'below') => boolean) | null }
  const onContentChange = vi.fn()
  const rendered = render(<SourceEditor {...options} content={'one\ntwo\nsix'} editorViewRef={editor} cursorCommandRef={cursor} onContentChange={onContentChange} />)
  await waitFor(() => expect(cursor.current).toBeTypeOf('function'), { timeout: 5000 })
  const native = editor.current as EditorView
  const selection = native.state.selection
  const captured = cursor.current!
  expect(captured('above')).toBe(false)
  expect(captured('below')).toBe(false)
  expect(native.state.selection.eq(selection)).toBe(true)
  expect(onContentChange).not.toHaveBeenCalled()
  rendered.unmount()
  expect(cursor.current).toBeNull()
  expect(captured('below')).toBe(false)
})
