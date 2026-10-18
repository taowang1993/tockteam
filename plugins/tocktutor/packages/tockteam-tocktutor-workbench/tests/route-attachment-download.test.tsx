import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { EditorView } from '@codemirror/view'
import { redo, undo } from '@codemirror/commands'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'
import { REMOTE_ATTACHMENT_LIMITS } from '../src/remote-attachments.ts'
const vault = { id: `vault:${'d'.repeat(64)}`, generation: 1 }, revision = `file:${'c'.repeat(64)}`
const source = '---\r\ntags: [study]\r\n---\r\n# Lesson\r\n\r\n[PDF](<https://example.com/report.pdf#page=2> "Keep title")\r\n'
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
const pdf = { dataBase64: btoa('%PDF-1.7\nbody'), byteLength: 13, mimeType: 'application/pdf', extension: 'pdf', url: 'https://example.com/report.pdf' }
const response = (body = pdf) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
afterEach(() => { cleanup(); vi.unstubAllGlobals() })
function fixture(initial = source) {
  const files = new Map([['Notes/Lesson.md', initial], ['Notes/Other.md', '# Other\n']]), attachments = new Map<string, string>()
  const store = vi.fn(async ({ path, dataBase64 }: { path: string; dataBase64: string }) => { attachments.set(path, dataBase64); return ok({ status: 'stored', path, generation: 1, mimeType: 'application/pdf', size: atob(dataBase64).length, digest: `sha256:${'c'.repeat(64)}` }) })
  const save = vi.fn(async ({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ status: 'saved', path, generation: 1, revision }) })
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files].map(([path, content]) => ({ kind: 'document', path, revision, size: content.length })).concat([...attachments].map(([path]) => ({ kind: 'attachment', path, revision, size: 13 }))), generation: 1, scan: { entries: files.size + attachments.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'c'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }), saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }),
    saveDocument: save, storeAttachment: store,
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinkDetails: [], backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  } } as unknown as WorkbenchRouteRemote
  const values = new Map<string, string>(), storage = { getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => { values.set(k, v) }, removeItem: (k: string) => { values.delete(k) } }
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(2026, 9, 9), storage)
  function Harness() {
    const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
    return <TockTutorRouteView snapshot={snapshot} paneController={controller} onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
      onAddPane={() => {}} onEdit={s => controller.edit(s)} onFocusPane={id => { void controller.focusPane(id) }} onMode={m => controller.setMode(m)}
      onSave={() => { void controller.save() }} onSelect={p => { void controller.select(p) }} onMoveCanvas={() => {}} onToggleTask={() => {}}
      onOpenCommandPalette={() => controller.setCommandPaletteOpen(true)} onCloseCommandPalette={() => controller.setCommandPaletteOpen(false)}
      onFocusEditor={() => document.querySelector<HTMLElement>('.cm-content, .ProseMirror')?.focus()} />
  }
  return { controller, remote, files, attachments, store, save, Harness }
}
async function openReview(controller: WorkbenchRouteController) {
  act(() => controller.setCommandPaletteOpen(true))
  fireEvent.change(await screen.findByRole('combobox', { name: 'Search Commands' }), { target: { value: 'Download Attachments for Current Note' } })
  await act(async () => { fireEvent.click(await screen.findByRole('option', { name: 'Download Attachments for Current Note', exact: true })) })
  return await screen.findByRole('dialog', { name: 'Download Attachments' })
}
it.each(['source', 'live-preview'] as const)('reviews without effects, then stores before exact native %s replacement with undo/redo retaining the file', async mode => {
  const f = fixture(), fetcher = vi.fn(async () => response()); vi.stubGlobal('fetch', fetcher)
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode(mode)
  const mounted = render(<f.Harness />)
  try {
    const selector = mode === 'source' ? '.cm-content' : '.ProseMirror'
    await waitFor(() => expect(mounted.container.querySelector(selector)).not.toBeNull(), { timeout: 5000 })
    const editor = mounted.container.querySelector<HTMLElement>(selector)!
    await openReview(f.controller)
    expect(fetcher).not.toHaveBeenCalled(); expect(f.store).not.toHaveBeenCalled(); expect(f.save).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true }))
    expect(f.controller.getSnapshot().source).toBe(source)
    await openReview(f.controller)
    fireEvent.click(screen.getByRole('button', { name: 'Download 1 Attachment' }))
    const expected = source.replace('https://example.com/report.pdf#page=2', '../Attachments/report.pdf#page=2')
    await waitFor(() => expect(f.controller.getSnapshot().source).toBe(expected), { timeout: 5000 })
    expect(f.attachments.has('Attachments/report.pdf')).toBe(true); expect(f.files.get('Notes/Lesson.md')).toBe(source)
    expect(f.save).not.toHaveBeenCalled(); expect(mounted.container.querySelector(selector)).toBe(editor)
    await waitFor(() => expect(screen.getByRole('button', { name: 'Done', exact: true })).toBeDefined())
    fireEvent.click(screen.getByRole('button', { name: 'Done', exact: true }))
    if (mode === 'source') act(() => { expect(undo(EditorView.findFromDOM(editor)!)).toBe(true) })
    else fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true })
    await waitFor(() => expect(f.controller.getSnapshot().source).toBe(source))
    expect(f.attachments.has('Attachments/report.pdf')).toBe(true)
    if (mode === 'source') act(() => { expect(redo(EditorView.findFromDOM(editor)!)).toBe(true) })
    else fireEvent.keyDown(editor, { key: 'z', code: 'KeyZ', ctrlKey: true, shiftKey: true })
    await waitFor(() => expect(f.controller.getSnapshot().source).toBe(expected))
  } finally { mounted.unmount(); await f.controller.dispose() }
}, 15_000)
it('stages the whole reviewed batch before any file write and never rewrites a partial download', async () => {
  const initial = source + '[second](https://example.com/second.pdf)\r\n', f = fixture(initial)
  const fetcher = vi.fn().mockResolvedValueOnce(response()).mockRejectedValueOnce(new Error('Download failed.')); vi.stubGlobal('fetch', fetcher)
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const request = f.controller.captureAttachmentDownload()!
    const replace = vi.fn(() => true)
    const result = await request.run(new AbortController().signal, replace)
    expect(result.status).toBe('failed'); expect(f.store).not.toHaveBeenCalled(); expect(replace).not.toHaveBeenCalled(); expect(f.controller.getSnapshot().source).toBe(initial)
  } finally { await f.controller.dispose() }
})
it('reports verified and possibly stored files after partial storage without deleting files or changing links', async () => {
  const initial = source + '[second](https://example.com/second.pdf)\r\n', f = fixture(initial); vi.stubGlobal('fetch', vi.fn(async () => response()))
  f.store.mockImplementationOnce(async ({ path, dataBase64 }) => { f.attachments.set(path, dataBase64); return ok({ status: 'stored', path, generation: 1, mimeType: 'application/pdf', size: 13, digest: `sha256:${'c'.repeat(64)}` }) }).mockImplementationOnce(async ({ path, dataBase64 }) => { f.attachments.set(path, dataBase64); throw new Error('Connection lost after write.') })
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const request = f.controller.captureAttachmentDownload()!, replace = vi.fn(() => true)
    const result = await request.run(new AbortController().signal, replace)
    expect(result.status).toBe('failed'); expect(result.storedPaths).toEqual(['Attachments/report.pdf']); expect(result.uncertainPaths).toEqual(['Attachments/second.pdf'])
    expect(result.message).toMatch(/links.*unchanged/iu); expect(replace).not.toHaveBeenCalled(); expect(f.controller.getSnapshot().source).toBe(initial); expect(f.attachments.size).toBe(2)
  } finally { await f.controller.dispose() }
})
it.each(['edit-undo', 'mode', 'note', 'dispose', 'abort'] as const)('refuses delayed downloads after %s without storage or a replacement', async changed => {
  const f = fixture(); let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  vi.stubGlobal('fetch', vi.fn(async () => { await gate; return response() }))
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const request = f.controller.captureAttachmentDownload()!, replace = vi.fn(() => true), abort = new AbortController(), pending = request.run(abort.signal, replace)
    if (changed === 'edit-undo') { f.controller.edit(source + 'change'); f.controller.edit(source) }
    else if (changed === 'mode') f.controller.setMode('reading')
    else if (changed === 'note') await f.controller.select('Notes/Other.md')
    else if (changed === 'dispose') await f.controller.dispose()
    else abort.abort()
    release(); const result = await pending
    expect(result.status).toBe('failed'); expect(f.store).not.toHaveBeenCalled(); expect(replace).not.toHaveBeenCalled()
  } finally { release(); await f.controller.dispose() }
})
it('retains verified files but refuses a delayed source commit after an edit during storage', async () => {
  const f = fixture(); let release!: () => void, began!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), started = new Promise<void>(resolve => { began = resolve })
  vi.stubGlobal('fetch', vi.fn(async () => response()))
  f.store.mockImplementationOnce(async ({ path, dataBase64 }) => { began(); await gate; f.attachments.set(path, dataBase64); return ok({ status: 'stored', path, generation: 1, mimeType: 'application/pdf', size: 13, digest: `sha256:${'c'.repeat(64)}` }) })
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const replace = vi.fn(() => true), pending = f.controller.captureAttachmentDownload()!.run(new AbortController().signal, replace)
    await started; f.controller.edit(source + 'Keep this new edit.'); release()
    const result = await pending
    expect(result.status).toBe('failed'); expect(result.storedPaths).toEqual(['Attachments/report.pdf']); expect(replace).not.toHaveBeenCalled(); expect(f.controller.getSnapshot().source).toBe(source + 'Keep this new edit.')
  } finally { release(); await f.controller.dispose() }
})
it('bounds the decoded aggregate and never starts storing an over-budget staged batch', async () => {
  const initial = Array.from({ length: 5 }, (_, i) => `[pdf](https://example.com/${i}.pdf)`).join('\n'), f = fixture(initial)
  const body = { ...pdf, byteLength: REMOTE_ATTACHMENT_LIMITS.fileBytes, dataBase64: btoa('%PDF-1.7\n' + 'x'.repeat(REMOTE_ATTACHMENT_LIMITS.fileBytes - 9)) }
  const fetcher = vi.fn(async () => response(body)); vi.stubGlobal('fetch', fetcher)
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const replace = vi.fn(() => true), result = await f.controller.captureAttachmentDownload()!.run(new AbortController().signal, replace)
    expect(fetcher).toHaveBeenCalledTimes(5); expect(result.status).toBe('failed'); expect(f.store).not.toHaveBeenCalled(); expect(replace).not.toHaveBeenCalled()
  } finally { await f.controller.dispose() }
})
it.each(['throw', 'false', 'unreported'] as const)('does not claim success or unchanged links after an uncertain native %s result', async outcome => {
  const f = fixture(); vi.stubGlobal('fetch', vi.fn(async () => response()))
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const result = await f.controller.captureAttachmentDownload()!.run(new AbortController().signal, next => { if (outcome !== 'unreported') f.controller.edit(next); if (outcome === 'throw') throw new Error('Unexpected native callback failure'); return outcome !== 'false' })
    expect(result.status).toBe('failed'); expect(result.message).toMatch(/(verify|verified|check.*note)/iu); expect(result.message).not.toMatch(/links remain unchanged/iu); expect(result.storedPaths).toEqual(['Attachments/report.pdf'])
  } finally { await f.controller.dispose() }
})
it('aborts a hanging approved request at the fixed batch deadline without storage', async () => {
  const f = fixture(); let signal: AbortSignal | undefined
  vi.stubGlobal('fetch', vi.fn((_url: string, options: RequestInit) => new Promise<Response>((_resolve, reject) => {
    signal = options.signal as AbortSignal; signal.addEventListener('abort', () => reject(new DOMException('Stopped', 'AbortError')), { once: true })
  })))
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  vi.useFakeTimers()
  try {
    const pending = f.controller.captureAttachmentDownload()!.run(new AbortController().signal, () => false)
    await vi.advanceTimersByTimeAsync(REMOTE_ATTACHMENT_LIMITS.timeoutMs + 1)
    expect((await pending).status).toBe('failed'); expect(signal?.aborted).toBe(true); expect(f.store).not.toHaveBeenCalled()
  } finally { vi.useRealTimers(); await f.controller.dispose() }
})
it('reports an unverified storage response without linking a possibly written file', async () => {
  const f = fixture(); vi.stubGlobal('fetch', vi.fn(async () => response()))
  f.store.mockImplementationOnce(async ({ path, dataBase64 }) => { f.attachments.set(path, dataBase64); return ok({ status: 'stored', path, generation: 1, mimeType: 'application/pdf', size: 99, digest: `sha256:${'c'.repeat(64)}` }) })
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const replace = vi.fn(() => true), result = await f.controller.captureAttachmentDownload()!.run(new AbortController().signal, replace)
    expect(result.status).toBe('failed'); expect(result.uncertainPaths).toEqual(['Attachments/report.pdf']); expect(replace).not.toHaveBeenCalled(); expect(f.controller.getSnapshot().source).toBe(source)
  } finally { await f.controller.dispose() }
})
it('reserves unique destinations and retains files if the native commit becomes unavailable', async () => {
  const f = fixture(); f.attachments.set('Attachments/report.pdf', 'existing'); vi.stubGlobal('fetch', vi.fn(async () => response()))
  await f.controller.syncLocation('/tocktutor/Notes%2FLesson.md'); f.controller.setMode('source')
  try {
    const result = await f.controller.captureAttachmentDownload()!.run(new AbortController().signal, () => false)
    expect(result.status).toBe('failed'); expect(result.storedPaths).toEqual(['Attachments/report 2.pdf']); expect(f.controller.getSnapshot().source).toBe(source); expect(f.attachments.get('Attachments/report.pdf')).toBe('existing')
  } finally { await f.controller.dispose() }
})
