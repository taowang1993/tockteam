import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from 'react'
import { Input } from '@tockteam/ui/input'
import type { EditorSearchRequest, EditorSearchState } from './editor-search.ts'

export type SourceEditorCursorDirection = 'above' | 'below'
export type SourceEditorFoldAction = 'foldAll' | 'unfoldAll' | 'foldMore' | 'foldLess'
export interface SourceEditorFoldRequest { action: SourceEditorFoldAction; id: number }
export interface SourceEditorInsertTextRequest { cursorOffset?: number; id: number; text: string }
export interface SourceEditorSelectionRange { from: number; to: number }
export interface SourceEditorSelectionRequest extends SourceEditorSelectionRange { id: number }
export interface SourceEditorSelection {
  main: SourceEditorSelectionRange
  ranges: readonly SourceEditorSelectionRange[]
}

export interface SourceEditorProps {
  ariaLabel?: string
  className?: string
  content: string
  cursorCommandRef?: MutableRefObject<((direction: SourceEditorCursorDirection) => boolean) | null>
  captureReplacementRef?: MutableRefObject<import('./markdown-palette.ts').MarkdownPaletteActions['captureReplacement'] | null>
  localEditRevision?: number | undefined
  editable?: boolean
  livePreview?: boolean
  onOpenExternalUrl?: ((url: string) => void) | undefined
  extraExtensions?: readonly unknown[]
  foldRequest?: SourceEditorFoldRequest | null
  id?: string
  insertTextRequest?: SourceEditorInsertTextRequest | null
  onContentChange?: (content: string) => void
  onRenameTitle?: (title: string) => Promise<boolean> | boolean
  onSearchState?: (state: EditorSearchState) => void
  onSelectionChange?: (selection: SourceEditorSelection) => void
  searchCurrentIndex?: number | null
  searchQuery?: string
  searchRequest?: EditorSearchRequest | null
  selectionRequest?: SourceEditorSelectionRequest | null | undefined
  onWidgetState?: (widgets: readonly import('./editor-widgets.ts').EditorWidgetTarget[]) => void
  placeholder?: string
  resolvedEmbeds?: readonly import('./embeds.ts').ResolvedEmbedNode[]
  showFoldGutter?: boolean
  showLineNumbers?: boolean
  spellCheck?: boolean
  title?: string
  editorViewRef?: MutableRefObject<unknown | null>
}

export type SelectionMouseEvent = Pick<MouseEvent, 'altKey' | 'shiftKey'>
export type RectangularSelectionMouseEvent = SelectionMouseEvent & Pick<MouseEvent, 'button'>

/** Alt-click adds a selection range, matching Tockbot's Source editor. */
export function shouldAddEditorSelectionRange(event: SelectionMouseEvent): boolean {
  return event.altKey && !event.shiftKey
}

/** Alt+Shift-drag or middle-drag starts a rectangular selection. */
export function shouldStartEditorRectangularSelection(event: RectangularSelectionMouseEvent): boolean {
  return (event.altKey && event.shiftKey && event.button === 0) || event.button === 1
}

/** Restore the authored newline sequence after CodeMirror's canonical edit. */
export function preserveEditorLineEndings(authored: string, edited: string): string {
  const separators = [...authored.matchAll(/\r\n|\r|\n/gu)].map(match => match[0])
  if (separators.length === 0) return edited
  const preferred = separators.find(separator => separator === '\r\n') ?? separators[0] ?? '\n'
  let index = 0
  return edited.replace(/\n/gu, () => separators[index++] ?? preferred)
}

export function buildSourceChange(current: string, next: string): { from: number; insert: string; to: number } | null {
  if (current === next) return null
  let start = 0
  while (start < current.length && start < next.length && current[start] === next[start]) start += 1
  let currentEnd = current.length
  let nextEnd = next.length
  while (currentEnd > start && nextEnd > start && current[currentEnd - 1] === next[nextEnd - 1]) {
    currentEnd -= 1
    nextEnd -= 1
  }
  return { from: start, insert: next.slice(start, nextEnd), to: currentEnd }
}

const LazySourceEditor = lazy(async () => {
  const module = await import('./source-editor-runtime.tsx')
  return { default: module.SourceEditorRuntime }
})

function titleError(value: string): string | null {
  const normalized = value.trim()
  if (normalized === '') return 'Enter a note title.'
  if (normalized === '.' || normalized === '..') return 'Choose a different note title.'
  if (/[\\/]/u.test(normalized)) return 'Note titles cannot contain a path separator.'
  if (/[\u0000-\u001f\u007f]/u.test(normalized)) return 'Note titles cannot contain control characters.'
  if (normalized.length > 200) return 'Note titles must be 200 characters or fewer.'
  return null
}

export function NoteTitleEditor(props: { compact?: boolean; onRenameTitle?: (title: string) => Promise<boolean> | boolean; title: string }): ReactNode {
  const errorId = useId()
  const [error, setError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [value, setValue] = useState(props.title)
  const pendingRef = useRef(false)
  const skipBlurRef = useRef(false)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!pendingRef.current) {
      setValue(props.title)
      setError(null)
    }
  }, [props.title])

  const restore = (): void => {
    setValue(props.title)
    setError(null)
  }
  const commit = (next: string): void => {
    if (pendingRef.current) return
    const normalized = next.trim()
    const validationError = titleError(normalized)
    if (validationError !== null) {
      setError(validationError)
      return
    }
    if (normalized === props.title) {
      restore()
      return
    }
    if (props.onRenameTitle === undefined) {
      setError('Note renaming is unavailable.')
      return
    }
    pendingRef.current = true
    setPending(true)
    setError(null)
    // Invoke before a blur-triggering tab click can change the active note.
    try {
      void Promise.resolve(props.onRenameTitle(normalized))
        .then(success => {
          if (success === true) {
            setValue(normalized)
            setError(null)
          } else {
            restore()
            setError('The note could not be renamed.')
          }
        }, () => {
          restore()
          setError('The note could not be renamed.')
        })
        .finally(() => {
          pendingRef.current = false
          setPending(false)
        })
    } catch {
      pendingRef.current = false
      setPending(false)
      restore()
      setError('The note could not be renamed.')
    }
  }

  const input = <Input
        unstyled={props.compact === true}
        aria-describedby={error === null ? undefined : errorId}
        aria-invalid={error === null ? undefined : true}
        aria-label="Note title"
        autoComplete="off"
        className={`h-auto w-full border-0 bg-transparent p-0 tracking-[-.01em] text-[var(--tt-text)] outline-none focus-visible:ring-0 ${props.compact ? 'text-[30px] leading-tight font-bold' : 'text-[30px] leading-tight font-[650]'}`}
        disabled={pending}
        readOnly={props.onRenameTitle === undefined}
        onBlur={event => {
          if (skipBlurRef.current) {
            skipBlurRef.current = false
            return
          }
          commit(event.currentTarget.value)
        }}
        onChange={event => { setValue(event.currentTarget.value); setError(null) }}
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            skipBlurRef.current = true
            restore()
            inputRef.current?.blur()
          } else if (event.key === 'Enter') {
            event.preventDefault()
            commit(event.currentTarget.value)
          }
        }}
        ref={inputRef}
        spellCheck={false}
        type="text"
        value={value}
      />
  return (
    <div className={`tocktutor-source-title ${props.compact ? 'mb-5 min-w-0' : 'mx-auto w-[calc(100%-48px)] max-w-3xl pt-[18px]'}`}>
      {props.compact ? <h1 aria-label={value} className="m-0">{input}</h1> : input}
      {error !== null && <p className="mt-1 text-xs text-[var(--dsw-alias-state-error-primary)]" id={errorId} role="alert">{error}</p>}
    </div>
  )
}

export function SourceEditor(props: SourceEditorProps): ReactNode {
  const { className, onRenameTitle, title, ...runtimeProps } = props
  return (
    <div className={`tocktutor-source-surface flex h-full min-h-0 min-w-0 flex-1 flex-col ${className ?? ''}`}>
      {title !== undefined && (onRenameTitle === undefined
        ? <NoteTitleEditor title={title} />
        : <NoteTitleEditor onRenameTitle={onRenameTitle} title={title} />)}
      <Suspense fallback={<div aria-label={props.ariaLabel ?? 'Markdown Source Editor'} className="min-h-0 min-w-0 flex-1">Loading Source Editor…</div>}>
        <LazySourceEditor {...runtimeProps} className="min-h-0 min-w-0 flex-1" />
      </Suspense>
    </div>
  )
}
