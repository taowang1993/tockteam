import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useSyncExternalStore } from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { WorkbenchRouteController, TockTutorRouteView, type WorkbenchRouteRemote } from '../src/route.tsx'

const vault = { id: `vault:${'b'.repeat(64)}`, generation: 1 }
const revision = `file:${'a'.repeat(64)}`
const ok = <T,>(value: T) => Promise.resolve({ ok: true as const, value })
const imagePath = 'Attachments/Nested/photo.png'
afterEach(cleanup)

function fixture() {
  const files = new Map([['One.md', '# One\n']])
  const entries = [
    { kind: 'directory', path: 'Attachments', revision, size: 0 },
    { kind: 'directory', path: 'Attachments/Nested', revision, size: 0 },
    { kind: 'document', path: 'One.md', revision, size: 6 },
    ...[imagePath, 'Attachments/photo.png', 'Attachments/Nested/audio.mp3', 'Attachments/Nested/video.mp4', 'Attachments/Nested/document.pdf'].map(path => ({ kind: 'attachment', path, revision, size: 8 })),
  ]
  const saveDocument = vi.fn(({ path, content }: { path: string; content: string }) => { files.set(path, content); return ok({ generation: 1, path, revision, status: 'saved' }) })
  const previewAttachment = vi.fn((path: string) => {
    const mediaKind = path.endsWith('.mp3') ? 'audio' : path.endsWith('.mp4') ? 'video' : path.endsWith('.pdf') ? 'pdf' : 'image'
    const mimeType = mediaKind === 'audio' ? 'audio/mpeg' : mediaKind === 'video' ? 'video/mp4' : mediaKind === 'pdf' ? 'application/pdf' : 'image/png'
    return ok({ generation: 1, path, revision, size: 8, digest: `sha256:${'a'.repeat(64)}`, mediaKind, mimeType, dataBase64: 'iVBORw0KGgo=' })
  })
  const remote = { $on: () => () => {}, tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Fixture', generation: 1, name: 'Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries, generation: 1, scan: { entries: entries.length }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: (path: string) => ok({ content: files.get(path), digest: `sha256:${'a'.repeat(64)}`, generation: 1, path, revision }),
    readDraft: () => ok({ draft: null, generation: 1 }), saveDraft: () => ok({ generation: 1 }), clearDraft: () => ok({ generation: 1 }), saveDocument,
    outline: ({ path }: { path: string }) => ok({ generation: 1, path, headings: [] }),
    links: ({ path }: { path: string }) => ok({ generation: 1, path, backlinks: [], backlinkDetails: [], outgoing: [], outgoingDetails: [], complete: true, truncated: false, warnings: [] }),
    previewAttachment,
  } } as unknown as WorkbenchRouteRemote
  const controller = new WorkbenchRouteController(remote, () => {}, () => new Date(), null)
  return { controller, remote, files, entries, saveDocument, previewAttachment }
}

function Harness({ controller }: { controller: WorkbenchRouteController }) {
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)
  return <TockTutorRouteView snapshot={snapshot} paneController={controller}
    onActivateTab={(pane, path, id) => { void controller.activateTab(pane, path, id) }}
    onAddPane={() => {}} onEdit={source => controller.edit(source)} onFocusPane={id => { void controller.focusPane(id) }}
    onMode={mode => controller.setMode(mode)} onSave={() => { void controller.save() }} onSelect={path => { void controller.select(path) }}
    onMoveCanvas={() => {}} onToggleTask={() => {}}
    onPreviewAttachment={path => { void controller.previewAttachment(path) }} onCloseAttachmentPreview={() => controller.closeAttachmentPreview()} />
}

it('browses nested attachments in Files and returns from an image preview without touching the dirty Source note', async () => {
  const { controller, files, saveDocument } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  controller.setMode('source')
  controller.edit('# One\nUnsaved draft\n')
  const before = controller.getSnapshot()
  const view = render(<Harness controller={controller} />)
  try {
    const sidebar = within(screen.getByRole('complementary', { name: 'Files', exact: true }))
    for (const path of [imagePath, 'Attachments/photo.png', 'Attachments/Nested/audio.mp3', 'Attachments/Nested/video.mp4', 'Attachments/Nested/document.pdf']) expect(sidebar.getByRole('button', { name: path, exact: true })).toBeTruthy()
    expect(sidebar.queryByRole('button', { name: `Note Actions for ${imagePath}` })).toBeNull()
    const row = sidebar.getByRole('button', { name: imagePath, exact: true })
    row.focus()
    await act(async () => { fireEvent.click(row) })
    const dialog = await screen.findByRole('dialog', { name: imagePath, exact: true })
    expect(within(dialog).getByRole('img', { name: imagePath }).getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgo=')
    const after = controller.getSnapshot()
    expect({ path: after.path, source: after.source, mode: after.mode, panes: after.panes }).toEqual({ path: before.path, source: before.source, mode: before.mode, panes: before.panes })
    expect(files.get('One.md')).toBe('# One\n')
    expect(saveDocument).not.toHaveBeenCalled()
    expect(view.container.querySelector('.tocktutor-right-panel')?.getAttribute('data-open')).toBe('false')
    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(row)
    expect(controller.getSnapshot().source).toBe(before.source)
  } finally { view.unmount(); await controller.dispose() }
})

it('closing a pending attachment read prevents its late bytes from reopening the preview', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const original = remote.tocktutorWorkbench.previewAttachment
  let finish: ((value: Awaited<ReturnType<typeof original>>) => void) | undefined
  let signal: AbortSignal | undefined
  remote.tocktutorWorkbench.previewAttachment = (_path, _vault, pendingSignal) => { signal = pendingSignal; return new Promise(resolve => { finish = resolve }) }
  try {
    const pending = controller.previewAttachment(imagePath)
    await waitFor(() => expect(finish).toBeTruthy())
    controller.closeAttachmentPreview()
    finish!(await original(imagePath, vault))
    expect(await pending).toBe(false)
    expect(signal?.aborted).toBe(true)
    expect(controller.getSnapshot().attachmentPreview).toBeNull()
    expect(controller.getSnapshot().path).toBe('One.md')
  } finally { await controller.dispose() }
})

it('an incomplete Files inventory never claims an empty vault', async () => {
  const { controller, remote } = fixture()
  remote.tocktutorWorkbench.listTree = () => ok({ complete: false, cursor: null, entries: [], generation: 1, scan: { entries: 0 }, truncated: true, truncationReason: 'entry-limit', warnings: [] })
  await controller.syncLocation('/tocktutor')
  const view = render(<Harness controller={controller} />)
  try {
    const sidebar = within(screen.getByRole('complementary', { name: 'Files', exact: true }))
    expect(sidebar.getByText(/file list is incomplete/u)).toBeTruthy()
    expect(sidebar.queryByText('No supported files found.')).toBeNull()
  } finally { view.unmount(); await controller.dispose() }
})

it.each([
  ['Attachments/Nested/audio.mp3', 'audio', 'audio/mpeg'],
  ['Attachments/Nested/video.mp4', 'video', 'video/mp4'],
  ['Attachments/Nested/document.pdf', 'iframe', 'application/pdf'],
])('opens the read-only media surface for %s and returns focus on close', async (path, tag, mime) => {
  const { controller, saveDocument } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  controller.setMode('source')
  const view = render(<Harness controller={controller} />)
  try {
    const row = within(screen.getByRole('complementary', { name: 'Files', exact: true })).getByRole('button', { name: path!, exact: true })
    row.focus()
    await act(async () => { fireEvent.click(row) })
    const dialog = await screen.findByRole('dialog', { name: path!, exact: true })
    const media = dialog.querySelector(tag!)!
    expect(media.getAttribute('src')).toBe(`data:${mime};base64,iVBORw0KGgo=`)
    if (tag === 'iframe') expect(media.getAttribute('sandbox')).toBe('')
    else expect(media.hasAttribute('controls')).toBe(true)
    expect(controller.getSnapshot().path).toBe('One.md')
    expect(controller.getSnapshot().mode).toBe('source')
    expect(saveDocument).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close', exact: true }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(row)
  } finally { view.unmount(); await controller.dispose() }
})

it('shows loading, hands focus to the existing image viewer, and still returns to Files', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  controller.setMode('source')
  const original = remote.tocktutorWorkbench.previewAttachment
  let finish: ((value: Awaited<ReturnType<typeof original>>) => void) | undefined
  remote.tocktutorWorkbench.previewAttachment = () => new Promise(resolve => { finish = resolve })
  const view = render(<Harness controller={controller} />)
  try {
    const row = within(screen.getByRole('complementary', { name: 'Files', exact: true })).getByRole('button', { name: imagePath, exact: true })
    row.focus()
    fireEvent.click(row)
    const loading = await screen.findByRole('dialog', { name: imagePath, exact: true })
    expect(within(loading).getByRole('status').textContent).toBe('Loading preview…')
    await act(async () => { finish!(await original(imagePath, vault)) })
    const viewer = await screen.findByRole('dialog', { name: imagePath, exact: true })
    expect(viewer.hasAttribute('data-tocktutor-image-viewer')).toBe(true)
    await waitFor(() => expect(document.activeElement).toBe(viewer))
    fireEvent.keyDown(viewer, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(row)
  } finally { view.unmount(); await controller.dispose() }
})

it('an unavailable attachment shows an honest message without changing the note', async () => {
  const { controller, remote, saveDocument } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  controller.setMode('source')
  remote.tocktutorWorkbench.previewAttachment = async () => { throw new Error('This attachment is missing or unavailable.') }
  const view = render(<Harness controller={controller} />)
  try {
    fireEvent.click(within(screen.getByRole('complementary', { name: 'Files', exact: true })).getByRole('button', { name: imagePath, exact: true }))
    const dialog = await screen.findByRole('dialog', { name: imagePath, exact: true })
    await waitFor(() => expect(within(dialog).getByRole('status').textContent).toContain('missing or unavailable'))
    expect(controller.getSnapshot().attachmentPreview).toBeNull()
    expect(controller.getSnapshot().source).toBe('# One\n')
    expect(saveDocument).not.toHaveBeenCalled()
  } finally { view.unmount(); await controller.dispose() }
})

it.each([
  { generation: 2 },
  { path: 'Elsewhere/photo.png' },
  { mediaKind: 'pdf', mimeType: 'text/html' },
  { dataBase64: 'not base64' },
])('refuses unsafe or unrelated attachment results: %j', async patch => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const original = remote.tocktutorWorkbench.previewAttachment
  const result = await original(imagePath, vault)
  if (!result.ok) throw new Error('Invalid fixture')
  remote.tocktutorWorkbench.previewAttachment = async () => ({ ok: true, value: { ...result.value, ...patch } }) as Awaited<ReturnType<typeof original>>
  try {
    expect(await controller.previewAttachment(imagePath)).toBe(false)
    expect(controller.getSnapshot().attachmentPreview).toBeNull()
    expect(controller.getSnapshot().attachmentPreviewStatus).toBe('error')
    expect(controller.getSnapshot().path).toBe('One.md')
  } finally { await controller.dispose() }
})

it('a vault replacement cancels a pending preview and cannot publish its old bytes', async () => {
  const { controller, remote, entries } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const original = remote.tocktutorWorkbench.previewAttachment
  let finish: ((value: Awaited<ReturnType<typeof original>>) => void) | undefined
  remote.tocktutorWorkbench.previewAttachment = () => new Promise(resolve => { finish = resolve })
  const otherVault = { id: `vault:${'c'.repeat(64)}`, generation: 2 }
  try {
    const pending = controller.previewAttachment(imagePath)
    remote.tocktutorWorkbench.currentVault = () => ok({ displayPath: '~/Other', generation: 2, name: 'Other', vault: otherVault })
    remote.tocktutorWorkbench.listTree = () => ok({ complete: true, cursor: null, entries, generation: 2, scan: { entries: entries.length }, truncated: false, truncationReason: null, warnings: [] })
    remote.tocktutorWorkbench.openDocument = path => ok({ content: '# Other\n', digest: `sha256:${'a'.repeat(64)}`, generation: 2, path, revision })
    remote.tocktutorWorkbench.readDraft = () => ok({ draft: null, generation: 2 })
    await controller.reload()
    finish!(await original(imagePath, vault))
    expect(await pending).toBe(false)
    expect(controller.getSnapshot().vault).toEqual(otherVault)
    expect(controller.getSnapshot().source).toBe('# Other\n')
    expect(controller.getSnapshot().attachmentPreview).toBeNull()
    expect(controller.getSnapshot().attachmentPreviewPath).toBeNull()
  } finally { await controller.dispose() }
})

it('Files remains useful with only attachments and no note to edit', async () => {
  const { controller, entries, saveDocument } = fixture()
  entries.splice(entries.findIndex(entry => entry.kind === 'document'), 1)
  await controller.syncLocation('/tocktutor')
  const view = render(<Harness controller={controller} />)
  try {
    const sidebar = within(screen.getByRole('complementary', { name: 'Files', exact: true }))
    expect(sidebar.queryByText('No supported files found.')).toBeNull()
    fireEvent.click(sidebar.getByRole('button', { name: imagePath, exact: true }))
    await screen.findByRole('dialog', { name: imagePath, exact: true })
    expect(controller.getSnapshot().path).toBeNull()
    expect(controller.getSnapshot().source).toBe('')
    expect(saveDocument).not.toHaveBeenCalled()
  } finally { view.unmount(); await controller.dispose() }
})

it('a preview does not cancel an intentionally opened note that is still being read', async () => {
  const { controller, remote, files, entries } = fixture()
  files.set('Two.md', '# Two\n')
  entries.push({ kind: 'document', path: 'Two.md', revision, size: 6 })
  await controller.syncLocation('/tocktutor/One.md')
  const original = remote.tocktutorWorkbench.openDocument
  let finish: ((value: Awaited<ReturnType<typeof original>>) => void) | undefined
  remote.tocktutorWorkbench.openDocument = (...args) => args[0] === 'Two.md' ? new Promise(resolve => { finish = resolve }) : original(...args)
  try {
    const selecting = controller.select('Two.md')
    await waitFor(() => expect(finish).toBeTruthy())
    expect(await controller.previewAttachment(imagePath)).toBe(true)
    finish!(await original('Two.md', vault))
    expect(await selecting).toBe(true)
    expect(controller.getSnapshot().path).toBe('Two.md')
    expect(controller.getSnapshot().source).toBe('# Two\n')
  } finally { await controller.dispose() }
})

it('Escape can cancel the loading surface before the Host returns bytes', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  const original = remote.tocktutorWorkbench.previewAttachment
  let finish: ((value: Awaited<ReturnType<typeof original>>) => void) | undefined
  remote.tocktutorWorkbench.previewAttachment = () => new Promise(resolve => { finish = resolve })
  const view = render(<Harness controller={controller} />)
  try {
    const row = within(screen.getByRole('complementary', { name: 'Files', exact: true })).getByRole('button', { name: imagePath, exact: true })
    row.focus()
    fireEvent.click(row)
    const loading = await screen.findByRole('dialog', { name: imagePath, exact: true })
    fireEvent.keyDown(loading, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(row)
    await act(async () => { finish!(await original(imagePath, vault)) })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(controller.getSnapshot().attachmentPreviewPath).toBeNull()
  } finally { view.unmount(); await controller.dispose() }
})

it('failed media decoding shows an unavailable state rather than an inert player', async () => {
  const { controller } = fixture()
  await controller.syncLocation('/tocktutor')
  const path = 'Attachments/Nested/audio.mp3'
  const view = render(<Harness controller={controller} />)
  try {
    fireEvent.click(within(screen.getByRole('complementary', { name: 'Files', exact: true })).getByRole('button', { name: path, exact: true }))
    const dialog = await screen.findByRole('dialog', { name: path, exact: true })
    fireEvent.error(within(dialog).getByLabelText(path))
    expect(within(dialog).getByRole('status').textContent).toContain('no available preview')
    expect(dialog.querySelector('audio')).toBeNull()
    expect(controller.getSnapshot().path).toBeNull()
  } finally { view.unmount(); await controller.dispose() }
})

it('disposal cancels attachment reads and non-attachment paths never enter the preview', async () => {
  const { controller, remote } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  expect(await controller.previewAttachment('One.md')).toBe(false)
  expect(await controller.previewAttachment('Missing.png')).toBe(false)
  const original = remote.tocktutorWorkbench.previewAttachment
  let finish: ((value: Awaited<ReturnType<typeof original>>) => void) | undefined
  remote.tocktutorWorkbench.previewAttachment = () => new Promise(resolve => { finish = resolve })
  const pending = controller.previewAttachment(imagePath)
  await controller.dispose()
  finish!(await original(imagePath, vault))
  expect(await pending).toBe(false)
  expect(controller.getSnapshot().attachmentPreview).toBeNull()
  expect(await controller.previewAttachment(imagePath)).toBe(false)
})

it('the open Inspector keeps its compact inline attachment preview without a Files popup or note changes', async () => {
  const { controller, files, saveDocument } = fixture()
  await controller.syncLocation('/tocktutor/One.md')
  controller.setMode('source')
  controller.edit('# One\nUnsaved Inspector draft\n')
  const before = controller.getSnapshot()
  const view = render(<Harness controller={controller} />)
  try {
    fireEvent.keyDown(screen.getByRole('button', { name: 'Workspace', exact: true }), { key: 'Enter' })
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Attachments and Embeds', exact: true }))
    const inspector = await screen.findByRole('complementary', { name: 'Workbench Utilities', exact: true })
    expect(inspector.getAttribute('data-open')).toBe('true')
    expect(inspector.getAttribute('data-view')).toBe('attachments')
    fireEvent.click(within(inspector).getByRole('button', { name: imagePath, exact: true }))
    await waitFor(() => expect(controller.getSnapshot().attachmentPreview?.path).toBe(imagePath))
    expect(screen.queryByRole('dialog', { name: imagePath, exact: true })).toBeNull()
    const image = within(inspector).getByRole('img', { name: imagePath, exact: true })
    expect(image.getAttribute('src')).toBe('data:image/png;base64,iVBORw0KGgo=')
    expect(image.className).toContain('max-h-48')
    expect(inspector.getAttribute('aria-hidden')).toBe('false')
    expect(inspector.getAttribute('data-open')).toBe('true')
    expect(inspector.getAttribute('data-view')).toBe('attachments')
    const after = controller.getSnapshot()
    expect({ path: after.path, source: after.source, mode: after.mode, panes: after.panes, layout: after.layout, focusedPaneId: after.focusedPaneId }).toEqual({ path: before.path, source: before.source, mode: before.mode, panes: before.panes, layout: before.layout, focusedPaneId: before.focusedPaneId })
    expect(files.get('One.md')).toBe('# One\n')
    expect(saveDocument).not.toHaveBeenCalled()
    fireEvent.click(within(inspector).getByRole('button', { name: 'Close Attachment Preview', exact: true }))
    await waitFor(() => expect(controller.getSnapshot().attachmentPreview).toBeNull())
    expect(inspector.getAttribute('data-open')).toBe('true')
    expect(inspector.getAttribute('data-view')).toBe('attachments')
    expect(controller.getSnapshot().source).toBe(before.source)
    const filesRow = within(screen.getByRole('complementary', { name: 'Files', exact: true })).getByRole('button', { name: imagePath, exact: true })
    filesRow.focus()
    await act(async () => { fireEvent.click(filesRow) })
    const filesDialog = await screen.findByRole('dialog', { name: imagePath, exact: true })
    fireEvent.keyDown(filesDialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: imagePath, exact: true })).toBeNull())
    expect(document.activeElement).toBe(filesRow)
    fireEvent.click(within(inspector).getByRole('button', { name: imagePath, exact: true }))
    await waitFor(() => expect(controller.getSnapshot().attachmentPreview?.path).toBe(imagePath))
    expect(screen.queryByRole('dialog', { name: imagePath, exact: true })).toBeNull()
    expect(within(inspector).getByRole('img', { name: imagePath, exact: true }).className).toContain('max-h-48')
    expect(controller.getSnapshot().source).toBe(before.source)
    expect(saveDocument).not.toHaveBeenCalled()
  } finally { view.unmount(); await controller.dispose() }
})
