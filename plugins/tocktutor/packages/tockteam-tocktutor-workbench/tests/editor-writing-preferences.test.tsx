import { act, cleanup, render, waitFor } from '@testing-library/react'
import { undo } from '@codemirror/commands'
import { undo as undoProseMirror } from '@milkdown/prose/history'
import type { EditorView as ProseMirrorView } from '@milkdown/prose/view'
import { LivePreviewEditor } from '../src/live-preview-editor.tsx'
import type { EditorView } from '@codemirror/view'
import { afterEach, expect, it } from 'vitest'
import { SourceEditor } from '../src/source-editor.tsx'

afterEach(cleanup)

it('changes spellcheck without replacing the Source editor, selection, scroll, or undo history', async () => {
  const editor = { current: null as unknown | null }
  let content = '# Lesson\n\nBody.\n'
  const props = { content, editorViewRef: editor, onContentChange: (value: string) => { content = value } }
  const rendered = render(<SourceEditor {...props} spellCheck />)
  await waitFor(() => expect(editor.current).not.toBeNull(), { timeout: 5000 })
  const native = editor.current as EditorView
  act(() => native.dispatch({ changes: { from: 10, insert: 'Draft ' }, selection: { anchor: 10, head: 16 } }))
  native.scrollDOM.scrollTop = 42
  rendered.rerender(<SourceEditor {...props} content={content} spellCheck={false} />)
  await waitFor(() => expect(rendered.container.querySelector('.cm-content')?.getAttribute('spellcheck')).toBe('false'))
  expect(editor.current).toBe(native)
  expect(native.state.selection.main.from).toBe(10)
  expect(native.state.selection.main.to).toBe(16)
  expect(native.scrollDOM.scrollTop).toBe(42)
  act(() => { expect(undo(native)).toBe(true) })
  expect(content).toBe('# Lesson\n\nBody.\n')
  rendered.rerender(<SourceEditor {...props} content="# Peer Update\n" spellCheck={false} />)
  expect(rendered.container.querySelector('.cm-content')?.getAttribute('spellcheck')).toBe('false')
})

it('applies spelling assistance to Live Preview in place while preserving selection and undo', async () => {
  const editor = { current: null as unknown | null }
  let content = '# Lesson\n\nBody.\n'
  const props = { content, editorViewRef: editor, onMarkdownChange: (value: string) => { content = value } }
  const rendered = render(<LivePreviewEditor {...props} spellCheck />)
  await waitFor(() => expect(editor.current).not.toBeNull(), { timeout: 5000 })
  const native = editor.current as ProseMirrorView
  await waitFor(() => expect(rendered.container.querySelector('.ProseMirror')?.getAttribute('spellcheck')).toBe('true'))
  act(() => { native.dispatch(native.state.tr.insertText('Draft ', 2)) })
  const selection = native.state.selection
  rendered.rerender(<LivePreviewEditor {...props} content={content} spellCheck={false} />)
  await waitFor(() => expect(rendered.container.querySelector('.ProseMirror')?.getAttribute('spellcheck')).toBe('false'))
  expect(editor.current).toBe(native)
  expect(native.state.selection.eq(selection)).toBe(true)
  act(() => { expect(undoProseMirror(native.state, native.dispatch)).toBe(true) })
  expect(native.state.doc.textContent).toBe('LessonBody.')
})
