import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Button } from '@tockteam/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@tockteam/ui/dialog'
import type { DesktopBridge } from './contracts.ts'
import { formatTockTutorDiagnostics } from './tocktutor-diagnostics.ts'
import { TockTutorPaletteContribution } from '../plugins/shared/tocktutor-palette.ts'
import { isTockTutorPath, type TockTutorPaletteOwnerProps } from '../plugins/sidebar/src/client/tocktutor-route.ts'

export interface TockTutorDiagnosticsCommandProps extends TockTutorPaletteOwnerProps {
  bridge: DesktopBridge
  readAppearance(): { colorScheme: string; skinId: string | null }
}

export function TockTutorDiagnosticsCommand(props: TockTutorDiagnosticsCommandProps) {
  const [state, setState] = useState<'copying' | 'copied' | 'failed' | null>(null)
  const operation = useRef(0), mounted = useRef(true)
  const close = useCallback(() => { operation.current += 1; setState(null) }, [])
  useEffect(() => {
    mounted.current = true
    const route = () => { if (!isTockTutorPath(window.location.pathname)) close() }
    window.addEventListener('popstate', route)
    return () => { mounted.current = false; operation.current += 1; window.removeEventListener('popstate', route) }
  }, [close])
  const commands = useMemo(() => [{ handoff: true, label: 'Copy Diagnostics', run: () => {
    if (!mounted.current || !isTockTutorPath(window.location.pathname)) return
    const token = ++operation.current
    const current = () => mounted.current && token === operation.current && isTockTutorPath(window.location.pathname)
    setState('copying')
    void (async () => {
      try {
        const clipboard = navigator.clipboard
        if (typeof clipboard?.writeText !== 'function') throw new Error('Clipboard unavailable')
        const [info, runtime] = await Promise.all([props.bridge.getInfo(), props.bridge.getRuntimeSnapshot()])
        if (!current()) return
        await clipboard.writeText(formatTockTutorDiagnostics(info, runtime, props.readAppearance()))
        if (current()) setState('copied')
      } catch {
        if (current()) setState('failed')
      }
    })()
  } }], [props.bridge, props.readAppearance])
  return <>
    <TockTutorPaletteContribution {...props} commands={commands} provider="desktop-diagnostics" />
    <Dialog open={state !== null} onOpenChange={open => { if (!open) close() }}>
      <DialogContent className="tockteam-tocktutor-diagnostics" onCloseAutoFocus={event => {
        event.preventDefault()
        if (mounted.current && isTockTutorPath(window.location.pathname)) props.focusEditor?.()
      }}>
        <DialogHeader>
          <DialogTitle className="m-0">Copy Diagnostics</DialogTitle>
          <DialogDescription className="m-0">Only selected app, platform, appearance, and runtime facts are included. Your notes, paths, logs, profile names, plugin names, and credentials are not copied.</DialogDescription>
        </DialogHeader>
        <p className="m-0" role={state === 'failed' ? 'alert' : 'status'}>{state === 'copying' ? 'Preparing diagnostic summary…'
          : state === 'copied' ? 'Diagnostics copied.' : 'Diagnostics could not be copied. Clipboard access may be unavailable, or app information could not be read. Try again from Command Palette.'}</p>
        <Button className="justify-self-end" variant="outline" onClick={close}>{state === 'copying' ? 'Cancel' : 'Done'}</Button>
      </DialogContent>
    </Dialog>
  </>
}
