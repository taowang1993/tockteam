import type { ComponentProps } from 'react'
import { AlertDialogAction, AlertDialogContent } from '@tockteam/ui/alert-dialog'

// Settings render in a portal outside the themed page. The shell omits Tailwind's
// default color palette, so a stock black backdrop can resolve to transparent.
export function LauncherConfirmation(props: ComponentProps<typeof AlertDialogContent>) {
  return <AlertDialogContent
    {...props}
    className="box-border gap-5 bg-surface p-5 text-foreground shadow-xl [&_h2]:m-0 [&_p]:m-0"
    overlayClassName="bg-[rgb(0_0_0/35%)]"
  />
}

export function LauncherDestructiveAction(props: ComponentProps<typeof AlertDialogAction>) {
  return <AlertDialogAction {...props} variant="destructive" className="border-destructive/30 text-foreground [&_svg]:text-destructive" />
}
