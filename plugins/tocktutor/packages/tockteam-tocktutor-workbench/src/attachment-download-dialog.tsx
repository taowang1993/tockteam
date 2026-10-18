import { Alert } from '@tockteam/ui/alert'
import { Button } from '@tockteam/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@tockteam/ui/dialog'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AttachmentDownloadResult, RemoteAttachmentReview } from './remote-attachments.ts'
export interface AttachmentDownloadDialogProps {
  review: RemoteAttachmentReview
  notePath: string
  folder?: string
  current: boolean
  onClose(): void
  onReturnFocus(): void
  onDownload(signal: AbortSignal, progress: (done: number, total: number, stage: 'download' | 'store') => void): Promise<AttachmentDownloadResult>
}

/** No preview or remote request is made while reviewing. Escape/outside close aborts the owned job. */
export function AttachmentDownloadDialog(props: AttachmentDownloadDialogProps): ReactNode {
  const [pending, setPending] = useState(false), [result, setResult] = useState<AttachmentDownloadResult | null>(null)
  const [progress, setProgress] = useState('Preparing the download.')
  const abort = useRef<AbortController | null>(null), mounted = useRef(true)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; abort.current?.abort() } }, [])
  useEffect(() => { if (!props.current) abort.current?.abort() }, [props.current])
  const close = () => { abort.current?.abort(); props.onClose() }
  const start = async () => {
    if (abort.current || !props.current || !props.review.targets.length || result) return
    const owned = new AbortController(); abort.current = owned; setPending(true)
    try {
      const returned = await props.onDownload(owned.signal, (done, total, stage) => {
        if (mounted.current && !owned.signal.aborted) setProgress(`${stage === 'download' ? 'Downloading' : 'Storing'} attachment ${done + 1} of ${total}.`)
      })
      if (mounted.current) setResult(returned)
    } catch {
      if (mounted.current) setResult({ status: 'failed', message: 'The download result could not be verified. Check the note and attachment folder before retrying.', storedPaths: [], uncertainPaths: [] })
    } finally { if (abort.current === owned) abort.current = null; if (mounted.current) setPending(false) }
  }
  const count = props.review.targets.length
  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="tocktutor-icons z-[2147483647] top-[calc(50%+var(--tockteam-titlebar-height,0px)/2)] max-h-[calc(100dvh-var(--tockteam-titlebar-height,0px)-2rem)] max-w-[min(600px,calc(100vw-2rem))] overflow-auto bg-popover text-popover-foreground focus-visible:outline-2 focus-visible:outline-ring [-webkit-app-region:no-drag]"
      overlayClassName="z-[2147483646]" onCloseAutoFocus={event => { event.preventDefault(); props.onReturnFocus() }}>
      <DialogTitle>Download Attachments</DialogTitle>
      <DialogDescription className="break-all">Review downloads for {props.notePath}. This contacts the listed websites and their public redirects. No website sign-in or browser cookies are used.</DialogDescription>
      {!result && <>
        <p className="m-0 break-all text-xs text-muted-foreground">Files will be stored in {props.folder ?? 'Attachments'}. Existing files will not be replaced.</p>
        <p className="m-0 text-xs text-muted-foreground">Limits: 8 unique attachments, 5 MiB each, 20 MiB total, and 60 seconds. Files are checked for supported signatures, not scanned for malware.</p>
        {count ? <ul aria-label="Reviewed Websites" className="m-0 grid max-h-72 list-none gap-2 overflow-auto p-0">
          {props.review.targets.map(target => <li key={target.url} className="min-w-0 border-b border-border py-2 text-sm">
            <span className="break-all">{target.url}</span>
            <span className="mt-1 block text-xs text-muted-foreground">{target.spans.length} destination{target.spans.length === 1 ? '' : 's'} in this note.</span>
          </li>)}
        </ul> : <p className="m-0 text-sm" role="status">No downloadable attachments were found. Local files and ordinary web-page links are left alone.</p>}
        {props.review.skipped > 0 && <p className="m-0 text-xs text-muted-foreground">Some destinations are unsafe, ambiguous, unsupported, or beyond this batch's limit. They will remain unchanged.</p>}
        {!props.current && !pending && <Alert role="status">The note or vault changed. Close this review and run the command again.</Alert>}
        <p className="m-0 text-xs text-muted-foreground">Links update only after every reviewed file is stored. If a download stops, links stay unchanged and any stored files are kept.</p>
      </>}
      {pending && <p className="m-0 text-sm tabular-nums" role="status">{progress}</p>}
      {result && <>
        <Alert role={result.status === 'failed' ? 'alert' : 'status'}>{result.message}</Alert>
        {result.storedPaths.length > 0 && <section aria-label="Stored Files"><h3 className="m-0 text-sm font-semibold">Stored Files</h3>
          <ul className="my-2 pl-5 text-sm">{result.storedPaths.map(path => <li className="break-all" key={path}>{path}</li>)}</ul></section>}
        {result.uncertainPaths.length > 0 && <section aria-label="Possibly Stored Files"><h3 className="m-0 text-sm font-semibold">Possibly Stored Files</h3>
          <p className="my-2 text-xs text-muted-foreground">A request stopped before its result could be verified. Check these paths before removing or retrying anything.</p>
          <ul className="my-2 pl-5 text-sm">{result.uncertainPaths.map(path => <li className="break-all" key={path}>{path}</li>)}</ul></section>}
      </>}
      <div className="flex flex-wrap justify-end gap-2">
        {result ? <Button variant="outline" onClick={close}>Done</Button> : <>
          <Button variant="outline" onClick={pending ? () => { abort.current?.abort(); setProgress('Stopping the download.') } : close}>{pending ? 'Stop Download' : 'Cancel'}</Button>
          {!pending && <Button disabled={!props.current || !count} onClick={() => { void start() }}>Download {count} Attachment{count === 1 ? '' : 's'}</Button>}
        </>}
      </div>
    </DialogContent>
  </Dialog>
}
