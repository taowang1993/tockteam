import { Button } from '@tockteam/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@tockteam/ui/field'
import { Input } from '@tockteam/ui/input'
import { useId, useRef, useState, type ReactNode } from 'react'
import { compileGraphQuery, MAX_GRAPH_QUERY_LENGTH } from './graph.ts'
import { isValidGraphColorGroup, MAX_GRAPH_COLOR_GROUPS, type GraphColorGroup, type TockTutorSettings } from './settings.ts'

/** Unapplied edits belong to this panel, not the shared persisted filter. */
export function GraphQueryField({ settings, onChange }: {
  settings: TockTutorSettings | undefined
  onChange: (change: Partial<TockTutorSettings>) => boolean
}): ReactNode {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const [storageError, setStorageError] = useState<string | null>(null)
  const value = draft ?? settings?.graphQuery ?? ''
  const syntaxError = compileGraphQuery(value).error
  const error = syntaxError
    ? `${syntaxError} ${draft === null ? 'Showing all paths until this stored filter is corrected.' : 'The last applied filter is unchanged.'}`
    : storageError
  return <Field className="col-span-2 min-w-0 gap-1" data-invalid={error !== null}>
    <FieldLabel htmlFor={id}>Filter Graph</FieldLabel>
    <Input unstyled id={id} aria-label="Filter Graph Note Paths" aria-invalid={error !== null}
      aria-describedby={`${id}-help${error ? ` ${id}-error` : ''}`}
      className="box-border h-8 w-full min-w-0 rounded-md border border-border bg-input px-2 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      maxLength={MAX_GRAPH_QUERY_LENGTH} type="search" value={value}
      onChange={event => {
        const next = event.target.value
        setDraft(next)
        setStorageError(null)
        if (compileGraphQuery(next).error) return
        if (onChange({ graphQuery: next })) setDraft(null)
        else setStorageError('This graph filter could not be remembered. The previous view is unchanged.')
      }} />
    <FieldDescription className="text-xs" id={`${id}-help`}>Use path:Folder or path:"Research Notes". Other text matches paths literally; content and tag search are not supported.</FieldDescription>
    {error && <FieldError className="text-xs" id={`${id}-error`}>{error}</FieldError>}
  </Field>
}

export function GraphColorGroups({ settings, onChange }: {
  settings: TockTutorSettings | undefined
  onChange: (change: Partial<TockTutorSettings>) => boolean
}): ReactNode {
  const id = useId()
  const saved = settings?.graphColorGroups ?? []
  const [drafts, setDrafts] = useState<GraphColorGroup[]>([])
  const [errors, setErrors] = useState(() => new Map<string, string>())
  const [undo, setUndo] = useState<{ group: GraphColorGroup; index: number } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const fields = useRef(new Map<string, HTMLInputElement>())
  const addButton = useRef<HTMLButtonElement>(null)
  const rows = [...saved.map(group => drafts.find(draft => draft.id === group.id) ?? group), ...drafts.filter(draft => !saved.some(group => group.id === draft.id))]
  const edit = (group: GraphColorGroup, field: 'query' | 'color', value: string): void => {
    const next = { ...group, [field]: value }
    setDrafts(current => current.some(draft => draft.id === group.id) ? current.map(draft => draft.id === group.id ? next : draft) : [...current, next])
    setErrors(current => new Map(current).set(group.id, ''))
    if (!isValidGraphColorGroup(next)) return
    const groups = saved.some(item => item.id === next.id) ? saved.map(item => item.id === next.id ? next : item) : [...saved, next]
    if (onChange({ graphColorGroups: groups })) {
      setDrafts(current => current.filter(draft => draft.id !== group.id))
      setUndo(null); setActionError(null)
    } else setErrors(current => new Map(current).set(group.id, 'This group could not be remembered. The previous colors are unchanged.'))
  }
  const move = (group: GraphColorGroup, offset: number): void => {
    const index = saved.findIndex(item => item.id === group.id), next = [...saved]
    if (index < 0 || index + offset < 0 || index + offset >= saved.length) return
    ;[next[index], next[index + offset]] = [next[index + offset]!, next[index]!]
    if (onChange({ graphColorGroups: next })) {
      setUndo(null); setActionError(null); fields.current.get(group.id)?.focus()
    } else setActionError('The group order could not be remembered. The previous order is unchanged.')
  }
  const remove = (group: GraphColorGroup, index: number): void => {
    const committed = saved.find(item => item.id === group.id)
    if (committed && !onChange({ graphColorGroups: saved.filter(item => item.id !== group.id) })) {
      setActionError('This group could not be deleted. The previous colors are unchanged.'); return
    }
    setDrafts(current => current.filter(draft => draft.id !== group.id))
    setActionError(null); if (committed) setUndo({ group: committed, index: saved.indexOf(committed) })
    const remaining = rows.filter(item => item.id !== group.id), target = remaining[Math.min(index, remaining.length - 1)]
    if (target) fields.current.get(target.id)?.focus(); else addButton.current?.focus()
  }
  return <FieldSet className="col-span-2 min-w-0 gap-2">
    <FieldLegend className="text-xs">Color Groups</FieldLegend>
    <FieldDescription className="text-xs">The first matching group wins. Local source notes keep their accent. Invalid saved groups are not applied.</FieldDescription>
    {rows.map((group, index) => {
      const queryError = !group.query.trim() ? 'Enter a query to save this group.' : compileGraphQuery(group.query).error
      const colorError = /^#[0-9a-f]{6}$/iu.test(group.color) ? null : 'Use a six-digit color such as #5e81ac.'
      const prefix = `${id}-${group.id}`
      return <FieldGroup aria-label={`Color Group ${index + 1}`} className="min-w-0 gap-2 rounded-md border border-border p-2" key={group.id} role="group">
        <Field className="min-w-0 gap-1" data-invalid={queryError !== null}>
          <FieldLabel htmlFor={`${prefix}-query`}>Query</FieldLabel>
          <Input ref={element => { if (element) fields.current.set(group.id, element); else fields.current.delete(group.id) }} id={`${prefix}-query`} aria-invalid={queryError !== null} aria-describedby={queryError ? `${prefix}-query-error` : undefined}
            maxLength={MAX_GRAPH_QUERY_LENGTH} value={group.query} onChange={event => edit(group, 'query', event.target.value)} />
          {queryError && <FieldError className="text-xs" id={`${prefix}-query-error`}>{queryError}</FieldError>}
        </Field>
        <Field className="min-w-0 gap-1" data-invalid={colorError !== null}>
          <FieldLabel htmlFor={`${prefix}-color`}>Color</FieldLabel>
          <div className="flex min-w-0 items-center gap-2">
            <span aria-hidden="true" className="size-4 shrink-0 rounded-full ring-1 ring-foreground" style={{ backgroundColor: colorError ? 'transparent' : group.color }} />
            <Input id={`${prefix}-color`} aria-invalid={colorError !== null} aria-describedby={colorError ? `${prefix}-color-error` : undefined}
              className="min-w-0" maxLength={7} value={group.color} onChange={event => edit(group, 'color', event.target.value)} />
          </div>
          {colorError && <FieldError className="text-xs" id={`${prefix}-color-error`}>{colorError}</FieldError>}
        </Field>
        <div className="flex flex-wrap gap-1">
          <Button size="sm" variant="ghost" disabled={saved.findIndex(item => item.id === group.id) <= 0} onClick={() => move(group, -1)} type="button">Move Up</Button>
          <Button size="sm" variant="ghost" disabled={!saved.some(item => item.id === group.id) || saved.at(-1)?.id === group.id} onClick={() => move(group, 1)} type="button">Move Down</Button>
          <Button size="sm" variant="ghost" onClick={() => remove(group, index)} type="button">Delete Group</Button>
        </div>
        {errors.get(group.id) && <FieldError className="text-xs">{errors.get(group.id)}</FieldError>}
      </FieldGroup>
    })}
    {actionError && <FieldError className="text-xs">{actionError}</FieldError>}
    {undo && <Button size="sm" variant="outline" disabled={!saved.some(group => group.id === undo.group.id) && rows.length >= MAX_GRAPH_COLOR_GROUPS} onClick={() => {
      if (saved.some(group => group.id === undo.group.id)) { setUndo(null); setActionError(null); return }
      if (rows.length >= MAX_GRAPH_COLOR_GROUPS) return
      const restored = [...saved]
      restored.splice(Math.min(undo.index, restored.length), 0, undo.group)
      if (onChange({ graphColorGroups: restored })) { setUndo(null); setActionError(null) }
      else setActionError('The deleted group could not be restored. Your current groups are unchanged.')
    }} type="button">Undo Delete</Button>}
    <Button ref={addButton} size="sm" variant="outline" disabled={rows.length >= MAX_GRAPH_COLOR_GROUPS} onClick={() => setDrafts(current => [...current, { id: `graph-${crypto.randomUUID()}`, query: '', color: '#888888' }])} type="button">Add Group</Button>
    <FieldDescription className="text-xs">Up to 16 groups. A new group is saved only when its query and color are valid.</FieldDescription>
  </FieldSet>
}
