import { Button } from '@tockteam/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@tockteam/ui/dialog'

export type TockTutorSupportPage = 'help' | 'release-notes'

export function TockTutorSupportDialog(props: { page: TockTutorSupportPage; onClose(): void; onCloseAutoFocus(event: Event): void }) {
  const help = props.page === 'help'
  return <Dialog open onOpenChange={open => { if (!open) props.onClose() }}>
    <DialogContent className="tocktutor-support-dialog max-h-[80vh] overflow-y-auto sm:max-w-xl" onCloseAutoFocus={props.onCloseAutoFocus}>
      <DialogHeader>
        <DialogTitle className="m-0">{help ? 'TockTutor Help' : 'Release Notes'}</DialogTitle>
        <DialogDescription className="m-0">{help ? 'A local guide to the tools available in TockTutor. No internet connection is needed.' : 'Recent additions available in this TockTutor build. These are TockTutor notes, not the Obsidian changelog.'}</DialogDescription>
      </DialogHeader>
      <div className="grid gap-5 text-sm leading-6 [&_h3]:m-0 [&_h3]:text-base [&_h3]:font-semibold [&_p]:m-0 [&_ul]:m-0 [&_ul]:list-disc [&_ul]:pl-5">
        {help ? <>
          <section className="grid gap-2"><h3>Notes and Saving</h3><p>Use Files to open a note. Choose Source, Live Preview, or Reading from its editor menu. Save writes your changes to the vault; recovered drafts are not a replacement for saving.</p></section>
          <section className="grid gap-2"><h3>Bases</h3><p>New Base creates and opens a separate .base file. Insert New Base creates that file and places its embed in the current editable Markdown note. Undo removes the inserted reference, not the Base file; the file remains in Files.</p></section>
          <section className="grid gap-2"><h3>Find Tools Quickly</h3><p>Open Command Palette and search by action name. Find in Current Note searches the open note; Search Notes searches the vault. Unavailable actions are disabled rather than changing a different note.</p></section>
          <section className="grid gap-2"><h3>Recovery and Support</h3><p>File Recovery lets you review snapshots and recoverable Trash. Copy Diagnostics shares a short technical summary without your note text, local paths, logs, or credentials.</p></section>
        </> : <>
          <section className="grid gap-2"><h3>Editor Controls</h3><ul><li>Toggle Line Numbers remembers your Source preference per vault.</li><li>Toggle Default Mode for New Tabs leaves existing tabs and drafts unchanged.</li><li>Add Cursor Above and Add Cursor Below use the native Source editor.</li></ul></section>
          <section className="grid gap-2"><h3>Base Insertion</h3><p>Insert New Base keeps the current note and editor open while creating a separate Base and inserting its reference. The insertion belongs to the original selection and can be undone independently.</p></section>
          <section className="grid gap-2"><h3>Local Help and Diagnostics</h3><p>Help and release information are available inside TockTutor. Copy Diagnostics includes only selected app, platform, appearance, and runtime facts; it does not copy raw logs or vault data.</p></section>
        </>}
      </div>
      <Button className="justify-self-end" variant="outline" onClick={props.onClose}>Done</Button>
    </DialogContent>
  </Dialog>
}
