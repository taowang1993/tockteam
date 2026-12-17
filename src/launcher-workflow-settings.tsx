import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import { AlertDialog, AlertDialogCancel, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@tockteam/ui/alert-dialog'
import { LauncherConfirmation, LauncherDestructiveAction } from './launcher-settings-confirmation.tsx'
import { Button } from '@tockteam/ui/button'
import { Checkbox } from '@tockteam/ui/checkbox'
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@tockteam/ui/field'
import { Input } from '@tockteam/ui/input'
import { Label } from '@tockteam/ui/label'
import { NativeSelect, NativeSelectOption } from '@tockteam/ui/native-select'
import type { LauncherSettingsSnapshot } from './launcher-settings-contract.ts'
import {
  LAUNCHER_WORKFLOW_SETTING_KEY,
  isLauncherWorkflows,
  parseLauncherWorkflows,
  initialLauncherWorkflowSettings,
  createLauncherWorkflowSaveGate,
  type LauncherWorkflow,
  type LauncherWorkflowAction,
} from './launcher-workflow-contract.ts'
import { LAUNCHER_TERMINALS, type LauncherTerminalId, type LauncherTerminalPlatform } from './launcher-terminal-config.ts'
import { launcherFixedText } from './launcher-i18n.ts'
import { useLauncherDirtyState } from './launcher-settings-dirty.ts'

const ACTION_TYPES = Object.freeze([
  ['OpenFile', 'Open File'],
  ['OpenUrl', 'Open URL'],
  ['OpenTerminal', 'Open Terminal'],
  ['ExecuteCommand', 'Execute Command'],
] as const)

type DraftAction = {
  args: Record<string, string>
  handlerId: LauncherWorkflowAction['handlerId']
  id: string
  name: string
}

type DraftWorkflow = {
  actions: DraftAction[]
  id: string
  name: string
  requiresConfirmation: boolean
}

type WorkflowSettingsProps = Readonly<{
  busy: boolean
  save: (key: string, value: unknown) => Promise<boolean>
  snapshot: LauncherSettingsSnapshot
}>

let nextWorkflowId = 0

function platform(): LauncherTerminalPlatform {
  if (typeof navigator !== 'undefined' && /Windows/iu.test(`${navigator.platform} ${navigator.userAgent}`)) return 'Windows'
  if (typeof navigator !== 'undefined' && /Macintosh|Mac OS X/iu.test(`${navigator.platform} ${navigator.userAgent}`)) return 'macOS'
  return 'Linux'
}

function newId(prefix: string): string {
  nextWorkflowId += 1
  return `${prefix}-${Date.now().toString(36)}-${nextWorkflowId.toString(36)}`.slice(0, 128)
}

function copyWorkflow(workflow: LauncherWorkflow): DraftWorkflow {
  return {
    actions: workflow.actions.map(action => ({ args: { ...action.args }, handlerId: action.handlerId, id: action.id, name: action.name })),
    id: workflow.id,
    name: workflow.name,
    requiresConfirmation: workflow.requiresConfirmation === true,
  }
}

function actionValue(action: DraftAction): LauncherWorkflowAction {
  switch (action.handlerId) {
    case 'OpenFile': return { args: { filePath: action.args.filePath ?? '' }, handlerId: 'OpenFile', id: action.id, name: action.name }
    case 'OpenUrl': return { args: { url: action.args.url ?? '' }, handlerId: 'OpenUrl', id: action.id, name: action.name }
    case 'OpenTerminal': return { args: { command: action.args.command ?? '', terminalId: (action.args.terminalId ?? '') as LauncherTerminalId }, handlerId: 'OpenTerminal', id: action.id, name: action.name }
    case 'ExecuteCommand': return { args: { command: action.args.command ?? '' }, handlerId: 'ExecuteCommand', id: action.id, name: action.name }
  }
}

function workflowValue(draft: DraftWorkflow): LauncherWorkflow {
  return {
    actions: draft.actions.map(actionValue),
    id: draft.id,
    name: draft.name,
    requiresConfirmation: draft.requiresConfirmation,
  }
}

function actionLabel(handlerId: LauncherWorkflowAction['handlerId']): string {
  const label = ACTION_TYPES.find(([id]) => id === handlerId)?.[1] ?? handlerId
  return launcherFixedText(label)
}

function makeAction(currentPlatform: LauncherTerminalPlatform): DraftAction {
  return {
    args: { command: '', filePath: '', terminalId: LAUNCHER_TERMINALS[currentPlatform][0]?.id ?? '', url: '' },
    handlerId: 'OpenFile',
    id: newId('workflow-action'),
    name: '',
  }
}

function validWorkflow(value: DraftWorkflow, currentPlatform: LauncherTerminalPlatform): boolean {
  try { return isLauncherWorkflows([workflowValue(value)], currentPlatform) }
  catch { return false }
}

function validAction(value: DraftAction, currentPlatform: LauncherTerminalPlatform): boolean {
  try {
    return isLauncherWorkflows([{ actions: [actionValue(value)], id: 'workflow-validation', name: 'Validation' }], currentPlatform)
  } catch { return false }
}

export function LauncherWorkflowSettings({ busy, save, snapshot }: WorkflowSettingsProps): ReactNode {
  const currentPlatform = useMemo(platform, [])
  const fixed = launcherFixedText
  const [workflows, setWorkflows] = useState(() => initialLauncherWorkflowSettings(snapshot))
  const [selectedId, setSelectedId] = useState(() => initialLauncherWorkflowSettings(snapshot)[0]?.id ?? '')
  const [draft, setDraft] = useState<DraftWorkflow | null>(() => {
    const first = initialLauncherWorkflowSettings(snapshot)[0]
    return first === undefined ? null : copyWorkflow(first)
  })
  const [pendingAction, setPendingAction] = useState<DraftAction>(() => makeAction(currentPlatform))
  const [deletePending, setDeletePending] = useState(false)
  const [pendingSelection, setPendingSelection] = useState<{ workflow: LauncherWorkflow | null } | null>(null)
  const selectionTriggerRef = useRef<HTMLButtonElement | null>(null)
  const deleteTriggerRef = useRef<HTMLButtonElement>(null)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const dirtyRef = useRef(false)
  useLauncherDirtyState(dirtyRef.current)
  const selectedIdRef = useRef(selectedId)
  const saveWorkflow = useMemo(() => createLauncherWorkflowSaveGate(save), [save])

  useEffect(() => {
    if (dirtyRef.current || savingRef.current) return
    const next = initialLauncherWorkflowSettings(snapshot)
    const selected = next.find(workflow => workflow.id === selectedIdRef.current) ?? next[0]
    selectedIdRef.current = selected?.id ?? ''
    setWorkflows(next)
    setSelectedId(selected?.id ?? '')
    setDraft(selected === undefined ? null : copyWorkflow(selected))
    setPendingAction(makeAction(currentPlatform))
  }, [currentPlatform, snapshot])

  const selectWorkflow = (workflow: LauncherWorkflow): void => {
    dirtyRef.current = false
    selectedIdRef.current = workflow.id
    setSelectedId(workflow.id)
    setDraft(copyWorkflow(workflow))
    setPendingAction(makeAction(currentPlatform))
    setDeletePending(false)
  }

  const addWorkflow = (): void => {
    const id = newId('workflow')
    dirtyRef.current = true
    selectedIdRef.current = id
    setSelectedId(id)
    setDraft({ actions: [], id, name: '', requiresConfirmation: false })
    setPendingAction(makeAction(currentPlatform))
    setDeletePending(false)
  }

  const requestSelection = (workflow: LauncherWorkflow | null, trigger: HTMLButtonElement): void => {
    if (workflow?.id === selectedIdRef.current) return
    if (dirtyRef.current) { selectionTriggerRef.current = trigger; setPendingSelection({ workflow }); return }
    if (workflow) selectWorkflow(workflow); else addWorkflow()
  }

  const persist = async (next: readonly LauncherWorkflow[], selected: string): Promise<void> => {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      if (!await saveWorkflow(next)) return
      dirtyRef.current = false
      selectedIdRef.current = selected
      setWorkflows([...next])
      setSelectedId(selected)
      const chosen = next.find(workflow => workflow.id === selected)
      setDraft(chosen === undefined ? null : copyWorkflow(chosen))
      setPendingAction(makeAction(currentPlatform))
      setDeletePending(false)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const updateDraftName = (event: ChangeEvent<HTMLInputElement>): void => {
    dirtyRef.current = true
    setDraft(previous => previous === null ? previous : { ...previous, name: event.target.value })
  }
  const selectedWorkflow = workflows.find(workflow => workflow.id === selectedId)

  return (
    <div className="mt-3" data-testid="tocklauncher-workflows">
      <AlertDialog open={pendingSelection !== null} onOpenChange={open => { if (!open) setPendingSelection(null) }}>
        <LauncherConfirmation data-testid="tocklauncher-workflow-discard-dialog" onCloseAutoFocus={event => { event.preventDefault(); selectionTriggerRef.current?.focus() }}>
          <AlertDialogHeader><AlertDialogTitle>{fixed('Discard Unsaved Changes?')}</AlertDialogTitle><AlertDialogDescription className="text-foreground">{fixed('Your unsaved changes will be lost.')}</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="tocklauncher-workflow-discard-cancel">{fixed('Keep Editing')}</AlertDialogCancel>
            <LauncherDestructiveAction onClick={() => { if (pendingSelection?.workflow) selectWorkflow(pendingSelection.workflow); else addWorkflow(); setPendingSelection(null) }}>{fixed('Discard Changes')}</LauncherDestructiveAction>
          </AlertDialogFooter>
        </LauncherConfirmation>
      </AlertDialog>
      <p className="mb-3 text-xs leading-5 text-muted-foreground">{launcherFixedText('Review each action before it runs. Commands start in your home folder and have time and output limits. You can cancel them. Logs omit command text and output.')}</p>
      <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(10rem,0.8fr)_minmax(0,1.8fr)]">
        <div aria-label={fixed('Saved Workflows')} className="min-w-0 rounded-md border border-border/60 p-2">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h4 className="text-sm font-medium text-foreground">{fixed('Workflows')}</h4>
            <Button aria-label={fixed('Add Workflow')} data-testid="tocklauncher-workflow-add" size="sm" type="button" variant="outline" disabled={busy || saving || workflows.length >= 64} onClick={event => requestSelection(null, event.currentTarget)}>{fixed('Add')}</Button>
          </div>
          <div className="flex min-w-0 flex-col gap-1" role="list">
            {workflows.length === 0 ? <p className="px-2 py-3 text-xs text-muted-foreground">{fixed('No saved workflows.')}</p> : workflows.map(workflow => (
              <div key={workflow.id} role="listitem">
                <Button unstyled aria-current={workflow.id === selectedId ? 'true' : undefined} className="box-border w-full min-w-0 cursor-pointer rounded-md border-0 bg-transparent px-2 py-2 text-left text-sm text-foreground hover:bg-muted aria-current:bg-accent" disabled={busy || saving} type="button" onClick={event => requestSelection(workflow, event.currentTarget)}>
                  <span className="block truncate" title={workflow.name}>{workflow.name}</span>
                  <span className="block text-xs text-muted-foreground">{workflow.actions.length} {fixed(workflow.actions.length === 1 ? 'action' : 'actions')}</span>
                </Button>
              </div>
            ))}
          </div>
        </div>

        <div aria-label={fixed('Selected Workflow Editor')} className="min-w-0 rounded-md border border-border/60 p-3">
          {draft === null ? <p className="text-sm text-muted-foreground">{fixed('Add or select a workflow to edit its ordered actions.')}</p> : <>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-medium text-foreground">{selectedWorkflow === undefined ? fixed('New Workflow') : fixed('Edit Workflow')}</h4>
              <span className="max-w-full truncate text-xs text-muted-foreground">ID: {draft.id}</span>
            </div>
            <div className="grid gap-3">
              <Field data-invalid={draft.name.trim().length === 0 || draft.name.length > 128}>
                <FieldLabel htmlFor="tocklauncher-workflow-name">{fixed('Workflow Name')}</FieldLabel>
                <Input id="tocklauncher-workflow-name" aria-describedby="tocklauncher-workflow-name-help" aria-invalid={draft.name.trim().length === 0 || draft.name.length > 128} disabled={busy || saving} maxLength={128} value={draft.name} onChange={updateDraftName} />
                <FieldDescription id="tocklauncher-workflow-name-help" className="text-xs">{fixed('Use 1–128 characters.')}</FieldDescription>
              </Field>
              <Field orientation="horizontal">
                <Checkbox id="tocklauncher-workflow-confirmation" aria-label={fixed('Workflow Requires Confirmation')} checked={draft.requiresConfirmation} disabled={busy || saving} onCheckedChange={checked => { dirtyRef.current = true; setDraft(previous => previous === null ? previous : { ...previous, requiresConfirmation: checked === true }) }} />
                <FieldLabel htmlFor="tocklauncher-workflow-confirmation">{fixed('Require Launcher Confirmation (Commands Always Do)')}</FieldLabel>
              </Field>

              <div>
                <h5 className="mt-0 mb-2 text-sm font-medium text-foreground">{fixed('Ordered Actions')}</h5>
                {draft.actions.length === 0 ? <p className="text-xs text-muted-foreground">{fixed('No actions yet. Add one below.')}</p> : <ol className="m-0 grid gap-2 pl-0">
                  {draft.actions.map((action, index) => <li className="flex min-w-0 items-center justify-between gap-2 text-sm" key={action.id}>
                    <span className="min-w-0 truncate"><span className="mr-1 text-muted-foreground">{index + 1}.</span>{action.name || fixed('Unnamed Action')} · {actionLabel(action.handlerId)}</span>
                    <Button aria-label={`${fixed('Remove')} ${action.name || `${fixed('action')} ${index + 1}`}`} size="sm" type="button" variant="outline" disabled={busy || saving} onClick={() => { dirtyRef.current = true; setDraft(previous => previous === null ? previous : { ...previous, actions: previous.actions.filter(candidate => candidate.id !== action.id) }) }}>{fixed('Remove')}</Button>
                  </li>)}
                </ol>}
              </div>

              <FieldSet className="grid gap-2 rounded-md border border-border/60 p-2">
                <FieldLegend className="px-1 text-xs text-foreground" variant="label">{fixed('New Action')}</FieldLegend>
                <Label htmlFor="tocklauncher-workflow-action-name">{fixed('Action Name')}</Label>
                <Input id="tocklauncher-workflow-action-name" aria-describedby="tocklauncher-workflow-action-name-help" aria-required="true" aria-invalid={pendingAction.name.length > 0 && pendingAction.name.trim().length === 0} disabled={busy || saving} maxLength={128} value={pendingAction.name} onChange={event => { dirtyRef.current = true; setPendingAction(previous => ({ ...previous, name: event.target.value })) }} />
                <p id="tocklauncher-workflow-action-name-help" className="m-0 text-xs text-muted-foreground">{fixed('Enter a name of up to 128 characters to add an action.')}</p>
                <Label htmlFor="tocklauncher-workflow-action-type">{fixed('Action Type')}</Label>
                <NativeSelect id="tocklauncher-workflow-action-type" aria-label={fixed('New Action Type')} value={pendingAction.handlerId} disabled={busy || saving} onChange={event => { dirtyRef.current = true; setPendingAction(previous => ({ ...previous, handlerId: event.target.value as DraftAction['handlerId'] })) }}>
                  {ACTION_TYPES.map(([id]) => <NativeSelectOption key={id} value={id}>{actionLabel(id)}</NativeSelectOption>)}
                </NativeSelect>
                {pendingAction.handlerId === 'OpenFile' ? <>
                  <Label htmlFor="tocklauncher-workflow-file-path">{fixed('Absolute File Path')}</Label>
                  <Input id="tocklauncher-workflow-file-path" aria-label={fixed('New Action File Path')} maxLength={4096} value={pendingAction.args.filePath} disabled={busy || saving} onChange={event => { dirtyRef.current = true; setPendingAction(previous => ({ ...previous, args: { ...previous.args, filePath: event.target.value } })) }} />
                </> : null}
                {pendingAction.handlerId === 'OpenUrl' ? <>
                  <Label htmlFor="tocklauncher-workflow-url">{fixed('HTTP(S) URL')}</Label>
                  <Input id="tocklauncher-workflow-url" aria-label={fixed('New Action URL')} maxLength={4096} value={pendingAction.args.url} disabled={busy || saving} onChange={event => { dirtyRef.current = true; setPendingAction(previous => ({ ...previous, args: { ...previous.args, url: event.target.value } })) }} />
                </> : null}
                {pendingAction.handlerId === 'OpenTerminal' ? <>
                  <Label htmlFor="tocklauncher-workflow-terminal">{fixed('Terminal')}</Label>
                  <NativeSelect id="tocklauncher-workflow-terminal" aria-label={fixed('New Action Terminal')} disabled={busy || saving || LAUNCHER_TERMINALS[currentPlatform].length === 0} value={pendingAction.args.terminalId} onChange={event => { dirtyRef.current = true; setPendingAction(previous => ({ ...previous, args: { ...previous.args, terminalId: event.target.value } })) }}>
                    {LAUNCHER_TERMINALS[currentPlatform].map(terminal => <NativeSelectOption key={terminal.id} value={terminal.id}>{terminal.name}</NativeSelectOption>)}
                  </NativeSelect>
                </> : null}
                {pendingAction.handlerId === 'OpenTerminal' || pendingAction.handlerId === 'ExecuteCommand' ? <>
                  <Label htmlFor="tocklauncher-workflow-command">{fixed('Command')}</Label>
                  <Input id="tocklauncher-workflow-command" aria-label={fixed('New Action Command')} maxLength={pendingAction.handlerId === 'OpenTerminal' ? 512 : 2048} value={pendingAction.args.command} disabled={busy || saving} onChange={event => { dirtyRef.current = true; setPendingAction(previous => ({ ...previous, args: { ...previous.args, command: event.target.value } })) }} />
                </> : null}
                <Button data-testid="tocklauncher-workflow-add-action" size="sm" type="button" variant="outline" disabled={busy || saving || draft.actions.length >= 16 || !validAction(pendingAction, currentPlatform)} onClick={() => {
                  dirtyRef.current = true
                  setDraft(previous => previous === null ? previous : { ...previous, actions: [...previous.actions, { ...pendingAction, args: { ...pendingAction.args } }] })
                  setPendingAction(makeAction(currentPlatform))
                }}>{fixed('Add Action')}</Button>
              </FieldSet>

              <div className="flex flex-wrap justify-end gap-2">
                {selectedWorkflow === undefined ? null : (
                  <AlertDialog open={deletePending} onOpenChange={setDeletePending}>
                    <AlertDialogTrigger asChild><Button ref={deleteTriggerRef} data-testid="tocklauncher-workflow-delete" size="sm" type="button" variant="outline" disabled={busy || saving}>{launcherFixedText('Delete')}</Button></AlertDialogTrigger>
                    <LauncherConfirmation data-testid="tocklauncher-workflow-delete-dialog">
                      <AlertDialogHeader>
                        <AlertDialogTitle>{fixed('Confirm Workflow Deletion')}</AlertDialogTitle>
                        <AlertDialogDescription>{fixed('This permanently removes the selected workflow from launcher settings.')}</AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel data-testid="tockteam-workflow-delete-cancel" size="sm" disabled={busy || saving}>{launcherFixedText('Cancel')}</AlertDialogCancel>
                        <LauncherDestructiveAction data-testid="tocklauncher-workflow-confirm-delete" size="sm" disabled={busy || saving} onClick={() => { void persist(workflows.filter(workflow => workflow.id !== draft.id), workflows.find(workflow => workflow.id !== draft.id)?.id ?? '').finally(() => requestAnimationFrame(() => document.querySelector<HTMLButtonElement>('[data-testid="tocklauncher-workflow-add"]')?.focus())) }}>{fixed('Delete Workflow')}</LauncherDestructiveAction>
                      </AlertDialogFooter>
                    </LauncherConfirmation>
                  </AlertDialog>
                )}
                <Button data-testid="tocklauncher-workflow-save" size="sm" type="button" disabled={busy || saving || !validWorkflow(draft, currentPlatform)} onClick={() => {
                  const value = workflowValue(draft)
                  if (!isLauncherWorkflows([value], currentPlatform)) return
                  const next = workflows.some(workflow => workflow.id === value.id)
                    ? workflows.map(workflow => workflow.id === value.id ? value : workflow)
                    : [...workflows, value]
                  void persist(next, value.id)
                }}>{fixed('Save Workflow')}</Button>
              </div>
            </div>
          </>}
        </div>
      </div>
    </div>
  )
}
