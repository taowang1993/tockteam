import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { AttachmentDownloadDialog } from '../src/attachment-download-dialog.tsx'
import { reviewRemoteAttachments, type AttachmentDownloadResult } from '../src/remote-attachments.ts'
afterEach(cleanup)
const review = reviewRemoteAttachments('![x](https://example.com/image.png)')
const result: AttachmentDownloadResult = { status: 'downloaded', message: 'Downloaded 1 attachment.', storedPaths: ['Attachments/image.png'], uncertainPaths: [] }
it('shows explicit bounded website review and does not start until the named confirmation button is activated', async () => {
  const download = vi.fn(async () => result), close = vi.fn(), focus = vi.fn()
  render(<AttachmentDownloadDialog review={review} notePath="Notes/Lesson.md" current onClose={close} onReturnFocus={focus} onDownload={download} />)
  expect(screen.getByRole('dialog', { name: 'Download Attachments' })).toBeDefined()
  expect(screen.getByText('https://example.com/image.png')).toBeDefined(); expect(screen.getByText(/5 MiB/)).toBeDefined()
  expect(download).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Download 1 Attachment' }))
  await waitFor(() => expect(screen.getByRole('button', { name: 'Done', exact: true })).toBeDefined())
  expect(download).toHaveBeenCalledOnce(); expect(screen.getByText('Attachments/image.png')).toBeDefined()
})
it('aborts a pending run when the review loses its owner, and exposes partial and uncertain outcomes', async () => {
  let release!: (value: AttachmentDownloadResult) => void
  const download = vi.fn((_signal: AbortSignal) => new Promise<AttachmentDownloadResult>(resolve => { release = resolve })), close = vi.fn(), focus = vi.fn()
  const mounted = render(<AttachmentDownloadDialog review={review} notePath="Notes/Lesson.md" current onClose={close} onReturnFocus={focus} onDownload={download} />)
  fireEvent.click(screen.getByRole('button', { name: 'Download 1 Attachment' }))
  const signal = download.mock.calls[0]![0] as unknown as AbortSignal
  expect(signal.aborted).toBe(false)
  mounted.rerender(<AttachmentDownloadDialog review={review} notePath="Notes/Lesson.md" current={false} onClose={close} onReturnFocus={focus} onDownload={download} />)
  expect(signal.aborted).toBe(true)
  await act(async () => release({ status: 'failed', message: 'Links remain unchanged.', storedPaths: ['Attachments/image.png'], uncertainPaths: ['Attachments/other.png'] }))
  expect(screen.getByRole('alert').textContent).toBe('Links remain unchanged.')
  expect(screen.getByRole('heading', { name: 'Stored Files' })).toBeDefined(); expect(screen.getByRole('heading', { name: 'Possibly Stored Files' })).toBeDefined()
})
it('cancels without effects, prevents duplicate submissions, and aborts pending work on unmount', () => {
  const close = vi.fn(), download = vi.fn((_signal: AbortSignal) => new Promise<AttachmentDownloadResult>(() => {}))
  const mounted = render(<AttachmentDownloadDialog review={review} notePath="Lesson.md" current onClose={close} onReturnFocus={() => {}} onDownload={download} />)
  fireEvent.click(screen.getByRole('button', { name: 'Cancel', exact: true })); expect(close).toHaveBeenCalledOnce(); expect(download).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Download 1 Attachment' }))
  expect(screen.queryByRole('button', { name: 'Download 1 Attachment' })).toBeNull(); expect(download).toHaveBeenCalledOnce()
  const signal = download.mock.calls[0]![0]!
  mounted.unmount(); expect(signal.aborted).toBe(true)
})
it('disables stale and empty reviews without loading remote previews', () => {
  const download = vi.fn(async () => result)
  const mounted = render(<AttachmentDownloadDialog review={review} notePath="Lesson.md" current={false} onClose={() => {}} onReturnFocus={() => {}} onDownload={download} />)
  expect(screen.getByRole('button', { name: 'Download 1 Attachment' }).hasAttribute('disabled')).toBe(true)
  mounted.rerender(<AttachmentDownloadDialog review={reviewRemoteAttachments('# Nothing remote')} notePath="Lesson.md" current onClose={() => {}} onReturnFocus={() => {}} onDownload={download} />)
  expect(screen.getByText(/No downloadable attachments/)).toBeDefined(); expect(download).not.toHaveBeenCalled(); expect(document.querySelector('img, iframe, video, audio')).toBeNull()
})
