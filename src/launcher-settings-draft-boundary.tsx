import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertDialog, AlertDialogCancel, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@tockteam/ui/alert-dialog'
import { LauncherConfirmation, LauncherDestructiveAction } from './launcher-settings-confirmation.tsx'
import { createLauncherDraftTracker, LauncherDraftContext } from './launcher-settings-dirty.ts'
import { LAUNCHER_SETTINGS_QUIT_EVENT } from './launcher-window-contract.ts'
import { launcherFixedText as fixed } from './launcher-i18n.ts'

/** Preserve mounted drafts across page navigation; intercept dismissal before the owning dialog. */
export function LauncherSettingsDraftBoundary({ children, close }: Readonly<{ children: ReactNode; close: () => void }>): ReactNode {
  const tracker = useMemo(createLauncherDraftTracker, [])
  const root = useRef<HTMLDivElement>(null)
  const action = useRef<((discard: boolean) => void) | undefined>(undefined)
  const [pending, setPending] = useState<'leave' | 'quit'>()
  const decide = (discard: boolean): void => {
    const finish = action.current
    if (!finish) return
    action.current = undefined
    setPending(undefined)
    if (discard) tracker.clear()
    queueMicrotask(() => finish(discard))
  }
  useEffect(() => () => {
    action.current?.(false)
    action.current = undefined
  }, [])
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent): void => { if (tracker.hasChanges()) { event.preventDefault(); event.returnValue = '' } }
    const reviewQuit = (event: Event): void => {
      if (!tracker.hasChanges()) return
      event.preventDefault()
      // The first event only asks whether the workbench needs to be shown.
      if (!(event instanceof CustomEvent) || typeof event.detail !== 'function') return
      const reply: (discard: boolean) => void = event.detail
      if (action.current) { reply(false); return }
      action.current = discard => {
        if (discard) close()
        reply(discard)
      }
      setPending('quit')
    }
    const intercept = (event: Event): void => {
      if (!tracker.hasChanges()) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('[data-testid="tocklauncher-discard-dialog"]')) return
      if (action.current) { event.preventDefault(); event.stopImmediatePropagation(); return }
      const dialog = target?.closest('[role="dialog"], [role="alertdialog"]')
      if (dialog && dialog !== root.current?.closest('[role="dialog"]') && !root.current?.contains(dialog)) return
      const escape = event instanceof KeyboardEvent && event.key === 'Escape'
      if (event instanceof KeyboardEvent && !escape) return
      if (!escape && (root.current?.contains(target) || target?.closest('[data-tocklauncher-navigation], [data-tocklauncher-settings-trigger]'))) return
      event.preventDefault(); event.stopImmediatePropagation()
      const trigger = !escape ? target?.closest<HTMLElement>('button, a') : undefined
      action.current = discard => { if (discard) { if (trigger) trigger.click(); else close() } }
      setPending('leave')
    }
    window.addEventListener('beforeunload', beforeUnload)
    window.addEventListener(LAUNCHER_SETTINGS_QUIT_EVENT, reviewQuit)
    document.addEventListener('pointerdown', intercept, true)
    document.addEventListener('click', intercept, true)
    window.addEventListener('keydown', intercept, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      window.removeEventListener(LAUNCHER_SETTINGS_QUIT_EVENT, reviewQuit)
      document.removeEventListener('pointerdown', intercept, true)
      document.removeEventListener('click', intercept, true)
      window.removeEventListener('keydown', intercept, true)
    }
  }, [close, tracker])
  return <LauncherDraftContext.Provider value={tracker}>
    <div ref={root}>{children}</div>
    <AlertDialog open={pending !== undefined} onOpenChange={open => { if (!open) decide(false) }}>
      <LauncherConfirmation data-testid="tocklauncher-discard-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>{fixed('Discard Unsaved Changes?')}</AlertDialogTitle>
          <AlertDialogDescription>{pending === 'quit'
            ? fixed('Some edits have not been saved. Keep editing or discard them and quit TockTeam.')
            : fixed('Some edits have not been saved. Stay to correct them, or discard them and leave settings.')}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{fixed('Keep Editing')}</AlertDialogCancel>
          <LauncherDestructiveAction onClick={() => decide(true)}>
            {pending === 'quit' ? fixed('Discard and Quit') : fixed('Discard and Leave')}
          </LauncherDestructiveAction>
        </AlertDialogFooter>
      </LauncherConfirmation>
    </AlertDialog>
  </LauncherDraftContext.Provider>
}
