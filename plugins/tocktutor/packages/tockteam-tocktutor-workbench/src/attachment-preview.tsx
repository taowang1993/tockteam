import { Alert } from '@tockteam/ui/alert'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@tockteam/ui/dialog'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ImageViewerDialog, safeRasterImageDataUrl } from './image-viewer.tsx'
import type { AttachmentPreviewResult } from './types.ts'

/** Only Host-resolved, bounded bytes become passive media URLs. */
export function attachmentPreviewDataUrl(preview: AttachmentPreviewResult): string | null {
  const data = preview.dataBase64
  if (typeof preview.mimeType !== 'string' || typeof data !== 'string' || data.length === 0 || data.length > 35_000_000
    || data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(data)) return null
  const mime = preview.mimeType.toLowerCase()
  const family = preview.mediaKind === 'pdf' ? mime === 'application/pdf'
    : (preview.mediaKind === 'image' || preview.mediaKind === 'audio' || preview.mediaKind === 'video')
      && new RegExp(`^${preview.mediaKind}/[a-z0-9.+-]+$`, 'u').test(mime)
  return family ? `data:${mime};base64,${data}` : null
}

/** Retain the inspector's compact preview; Files can use the larger surface. */
export function AttachmentPreviewContent(props: { preview: AttachmentPreviewResult; compact?: boolean }): ReactNode {
  const [failed, setFailed] = useState(false)
  const url = attachmentPreviewDataUrl(props.preview)
  if (failed || url === null) return <Alert role="status">This attachment has no available preview.</Alert>
  const compact = props.compact !== false
  const mediaClass = compact ? 'mt-2 max-h-48 max-w-full' : 'mt-2 max-h-[65dvh] max-w-full'
  const fail = (): void => { setFailed(true) }
  if (props.preview.mediaKind === 'image') return <img alt={props.preview.path} className={mediaClass} onError={fail} src={url} />
  if (props.preview.mediaKind === 'audio') return <audio aria-label={props.preview.path} className="mt-2 w-full" controls onError={fail} src={url} />
  if (props.preview.mediaKind === 'video') return <video aria-label={props.preview.path} className={mediaClass} controls onError={fail} src={url} />
  return <iframe className={compact ? 'mt-2 h-48 w-full' : 'mt-2 h-[65dvh] w-full'} onError={fail} sandbox="" src={url} title={props.preview.path} />
}

export function AttachmentPreviewDialog(props: {
  path: string | null
  status: 'idle' | 'loading' | 'ready' | 'error'
  error: string | null
  preview: AttachmentPreviewResult | null
  onClose(): void
  returnFocusRef: RefObject<HTMLElement | null>
}): ReactNode {
  const pendingPath = useRef(props.path)
  const origin = useRef<HTMLElement | null>(null)
  const focus = useRef<HTMLElement | null>(null)
  useLayoutEffect(() => {
    pendingPath.current = props.path
    // Keep a dialog-owned copy through the parent's close-state cleanup.
    if (props.path !== null) focus.current = props.returnFocusRef.current ?? origin.current
      ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null)
  }, [props.path, props.status, props.returnFocusRef])
  useEffect(() => { if (props.path === null) origin.current = null }, [props.path])
  const preview = props.status === 'ready' && props.preview?.path === props.path ? props.preview : null
  const url = preview === null ? null : attachmentPreviewDataUrl(preview)
  const raster = preview?.mediaKind === 'image' ? safeRasterImageDataUrl(url) : null
  if (preview !== null && raster !== null) return <ImageViewerDialog image={{ alt: preview.path, src: raster }} onClose={props.onClose} returnFocusRef={focus} />
  return <Dialog open={props.path !== null} onOpenChange={open => { if (!open) props.onClose() }}>
    <DialogContent
      className="tocktutor-icons z-[2147483647] top-[calc(50%+var(--tockteam-titlebar-height,0px)/2)] max-h-[calc(100dvh-var(--tockteam-titlebar-height,0px)-2rem)] max-w-[min(760px,calc(100vw-2rem))] overflow-auto bg-popover text-popover-foreground focus-visible:outline-2 focus-visible:outline-ring [-webkit-app-region:no-drag]"
      data-tocktutor-attachment-preview=""
      overlayClassName="z-[2147483646]"
      onOpenAutoFocus={() => { origin.current = document.activeElement instanceof HTMLElement ? document.activeElement : null }}
      onCloseAutoFocus={event => {
        // Loading -> image hands focus to the existing image viewer, not back to Files.
        if (pendingPath.current !== null) { event.preventDefault(); return }
        const opener = focus.current ?? origin.current
        if (opener?.isConnected) { event.preventDefault(); opener.focus() }
      }}
    >
      <DialogTitle className="min-w-0 truncate pr-8 text-sm">{props.path ?? 'Attachment Preview'}</DialogTitle>
      <DialogDescription>This read-only preview does not change your note.</DialogDescription>
      {props.status === 'loading' ? <p className="m-0 text-sm text-muted-foreground" role="status">Loading preview…</p>
        : preview !== null ? <AttachmentPreviewContent compact={false} key={`${preview.path}:${preview.digest}`} preview={preview} />
          : <Alert role="status">{props.error ?? 'The attachment preview is unavailable.'}</Alert>}
    </DialogContent>
  </Dialog>
}
