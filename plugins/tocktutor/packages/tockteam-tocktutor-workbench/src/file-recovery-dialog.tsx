import { Alert } from '@tockteam/ui/alert'
import { Button } from '@tockteam/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle, type DialogContentProps } from '@tockteam/ui/dialog'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@tockteam/ui/empty'
import { Tooltip, TooltipContent, TooltipTrigger } from '@tockteam/ui/tooltip'
import { Check, RefreshCw, X } from 'lucide-react'
import { useRef, useState, type ReactNode } from 'react'
import type { TockTutorRouteViewProps } from './route.tsx'

type FileRecoveryDialogProps = Pick<TockTutorRouteViewProps,
  'snapshot' | 'onCaptureSnapshot' | 'onClearSnapshots' | 'onReadSnapshot' | 'onRestoreSnapshot'
  | 'onRestoreSnapshotOverwrite' | 'onRestoreTrash' | 'onTrashCurrent'> & {
  onClose(): void
  onCloseAutoFocus?: DialogContentProps['onCloseAutoFocus']
  onRefresh(): void
}

function snapshotDateLabel(createdAt: number): string {
  const date = new Date(createdAt)
  return Number.isNaN(date.getTime()) ? 'Unknown Time' : date.toLocaleString(undefined, { day: 'numeric', hour: 'numeric', minute: '2-digit', month: 'short' })
}

function snapshotRevisionLabel(digest: string): string {
  return digest.startsWith('sha256:') ? digest.slice(7, 15) : digest.slice(0, 8)
}

/** Recovery is a modal task; the workspace's existing pane choice stays untouched. */
export function FileRecoveryDialog(props: FileRecoveryDialogProps): ReactNode {
  const { snapshot } = props
  const recoverySnapshots = (snapshot.snapshots ?? []).filter(entry => snapshot.path !== null && entry.path === snapshot.path)
  const selectedSnapshot = snapshot.path !== null && snapshot.selectedSnapshot?.snapshot.path === snapshot.path
    ? snapshot.selectedSnapshot : null
  const [rovingSnapshotId, setRovingSnapshotId] = useState<string | null>(null)
  const rovingId = recoverySnapshots.some(entry => entry.id === rovingSnapshotId)
    ? rovingSnapshotId : selectedSnapshot?.snapshot.id ?? recoverySnapshots[0]?.id ?? null
  const snapshotOptionRefs = useRef(new Map<string, HTMLButtonElement>())
  const headingRef = useRef<HTMLElement>(null)
  const selectSnapshot = (id: string): void => {
    setRovingSnapshotId(id)
    props.onReadSnapshot?.(id)
    snapshotOptionRefs.current.get(id)?.focus()
  }
  return <Dialog open onOpenChange={open => { if (!open) props.onClose() }}>
    <DialogContent
      aria-modal="true"
      unstyled
      className="tocktutor-file-recovery-dialog box-border fixed top-1/2 left-1/2 z-[2147483647] grid h-[min(804px,calc(100dvh-96px))] w-[calc(100%-48px)] max-w-[1100px] -translate-x-1/2 -translate-y-1/2 grid-cols-[248px_minmax(0,1fr)] overflow-hidden rounded-[18px] border border-border-strong bg-surface text-sm text-foreground shadow-xl outline-none [font-family:inherit] [&_*]:box-border [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-[-2px] [&_button:focus-visible]:outline-ring motion-reduce:[&_*]:!duration-0 max-[640px]:w-[calc(100%-24px)] max-[640px]:grid-cols-[minmax(120px,0.8fr)_minmax(0,1.2fr)]"
      onCloseAutoFocus={props.onCloseAutoFocus}
      onOpenAutoFocus={event => {
        event.preventDefault()
        const option = rovingId === null ? undefined : snapshotOptionRefs.current.get(rovingId)
        const focusTarget = option ?? headingRef.current
        focusTarget?.focus()
      }}
      overlayClassName="z-[2147483646]"
      showCloseButton={false}
    >
      <div className="flex min-h-0 min-w-0 flex-col border-r border-border bg-[var(--tockteam-shell-chrome,var(--dsw-alias-bg-layer-1))]">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 px-4 outline-none" ref={headingRef} tabIndex={-1}>
          <DialogTitle className="m-0 text-sm">File Recovery</DialogTitle>
          <Tooltip><TooltipTrigger asChild><Button aria-label="Refresh Recovery" onClick={props.onRefresh} size="icon-sm" type="button" variant="ghost"><RefreshCw aria-hidden="true" /></Button></TooltipTrigger><TooltipContent>Refresh Recovery</TooltipContent></Tooltip>
        </header>
        <DialogDescription className="m-0 truncate px-4 pb-3 text-xs" title={snapshot.path ?? undefined}>{snapshot.path ?? 'No File Selected'}</DialogDescription>
        <section aria-label="Snapshot Selector" className="min-h-0 min-w-0 flex-1 overflow-auto px-2 pb-3">
          <h3 className="sr-only">Snapshots</h3>
          {recoverySnapshots.length > 0 ? <div aria-label="Recovery Snapshots" className="grid min-w-0 content-start gap-1" role="listbox">
            {recoverySnapshots.map((entry, index) => {
              const selected = selectedSnapshot?.snapshot.id === entry.id
              return <Button
                unstyled
                aria-label={`Snapshot ${String(index + 1)} · ${entry.reason} · ${snapshotDateLabel(entry.createdAt)} · rev ${snapshotRevisionLabel(entry.digest)}`}
                aria-selected={selected}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_16px] gap-x-1 gap-y-1 rounded-md border-0 bg-transparent px-3 py-2.5 text-left text-xs text-foreground hover:bg-accent focus-visible:bg-accent aria-selected:bg-accent"
                key={entry.id}
                onClick={() => { selectSnapshot(entry.id) }}
                onKeyDown={event => {
                  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') return
                  event.preventDefault()
                  const next = event.key === 'Home' ? 0 : event.key === 'End' ? recoverySnapshots.length - 1
                    : (index + (event.key === 'ArrowDown' ? 1 : -1) + recoverySnapshots.length) % recoverySnapshots.length
                  const nextSnapshot = recoverySnapshots[next]
                  if (nextSnapshot !== undefined) selectSnapshot(nextSnapshot.id)
                }}
                ref={element => {
                  if (element === null) snapshotOptionRefs.current.delete(entry.id)
                  else snapshotOptionRefs.current.set(entry.id, element)
                }}
                role="option"
                tabIndex={entry.id === rovingId ? 0 : -1}
                type="button"
              >
                <span className="truncate font-medium tabular-nums">{snapshotDateLabel(entry.createdAt)}</span>
                {selected ? <Check aria-hidden="true" className="row-span-2 size-4 self-center" /> : <span aria-hidden="true" className="row-span-2" />}
                <span className="truncate text-[11px] text-muted-foreground">{entry.reason} · rev {snapshotRevisionLabel(entry.digest)}</span>
              </Button>
            })}
          </div> : <Empty unstyled className="px-2 py-3 text-xs text-muted-foreground"><EmptyDescription unstyled>No snapshots for the active file.</EmptyDescription></Empty>}
        </section>
        <section aria-label="Trash" className="flex max-h-[200px] min-h-0 shrink-0 flex-col gap-2 border-t border-border p-3">
          <h3 className="m-0 text-xs font-medium">Trash</h3>
          <div className="grid min-h-0 gap-1 overflow-auto">
            {(snapshot.trash ?? []).map((entry, index) => <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-1" key={entry.id}>
              <span className="truncate text-xs" title={entry.originalPath}>{entry.originalPath}</span>
              <Button aria-label={`Restore Trash Entry ${String(index + 1)}`} disabled={!props.onRestoreTrash} onClick={() => { props.onRestoreTrash?.(entry.id) }} size="sm" type="button" variant="ghost">Restore</Button>
            </div>)}
            {(snapshot.trash?.length ?? 0) === 0 && <Empty unstyled className="text-xs text-muted-foreground"><EmptyDescription unstyled>Trash is empty.</EmptyDescription></Empty>}
          </div>
          <Button className="h-auto min-h-8 whitespace-normal text-left" disabled={snapshot.path === null || !props.onTrashCurrent} onClick={props.onTrashCurrent} size="sm" type="button" variant="ghost">Move Current File to Trash</Button>
        </section>
      </div>
      <section aria-label="Selected Snapshot Content" className="flex min-h-0 min-w-0 flex-col">
        <header className="flex min-h-14 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-2 max-[640px]:px-3">
          <div className="min-w-0 flex-1">
            <h3 className="m-0 truncate text-sm font-medium" title={snapshot.path ?? undefined}>{snapshot.path?.split('/').at(-1) ?? 'Snapshot Preview'}</h3>
            {selectedSnapshot !== null && <p className="m-0 mt-1 truncate text-xs text-muted-foreground">{snapshotDateLabel(selectedSnapshot.snapshot.createdAt)} · rev {snapshotRevisionLabel(selectedSnapshot.snapshot.digest)}</p>}
          </div>
          {selectedSnapshot !== null && <div className="flex flex-wrap items-center gap-2">
            <Button disabled={!props.onRestoreSnapshotOverwrite || snapshot.saveStatus !== 'saved' || snapshot.revision === null} onClick={() => { props.onRestoreSnapshotOverwrite?.(selectedSnapshot.snapshot.id) }} size="sm" type="button" variant="outline">Restore Original</Button>
            <Button disabled={!props.onRestoreSnapshot} onClick={() => { props.onRestoreSnapshot?.(selectedSnapshot.snapshot.id) }} size="sm" type="button" variant="outline">Restore as New</Button>
          </div>}
          <Tooltip><TooltipTrigger asChild><Button aria-label="Close File Recovery" className="bg-transparent hover:bg-transparent" onClick={props.onClose} size="icon-sm" type="button" variant="ghost"><X aria-hidden="true" /></Button></TooltipTrigger><TooltipContent>Close File Recovery</TooltipContent></Tooltip>
        </header>
        {snapshot.draftRecovered === true && <Alert className="m-3 w-auto" role="status">A local draft was recovered for this note.</Alert>}
        {snapshot.message === 'Recovery data could not be loaded.' && <Alert className="m-3 w-auto" role="alert">{snapshot.message}</Alert>}
        {selectedSnapshot !== null
          ? <pre aria-label="Snapshot Preview" className="m-0 min-h-0 flex-1 overflow-auto whitespace-pre-wrap break-words px-6 py-5 [font-family:inherit] text-[14px] leading-[1.5] max-[640px]:px-3">{selectedSnapshot.content}</pre>
          : <Empty><EmptyHeader><EmptyTitle>No Snapshot Selected</EmptyTitle><EmptyDescription>Select a snapshot to inspect its content.</EmptyDescription></EmptyHeader></Empty>}
        {snapshot.saveStatus !== 'saved' && selectedSnapshot !== null && <p className="m-0 px-5 py-3 text-xs text-muted-foreground">Save this note before restoring the original.</p>}
      </section>
    </DialogContent>
  </Dialog>
}
