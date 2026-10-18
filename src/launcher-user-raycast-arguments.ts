import { isUserRaycastLaunchInfo, snapshotUserRaycastArgumentDefinitions, snapshotUserRaycastOpenRequest, type UserRaycastArgumentDefinition, type UserRaycastLaunchInfo, type UserRaycastOpenRequest } from './user-raycast-contract.ts'

let controlSequence = 0
/** Pre-launch drafts only; no extension field handles, persistence or native authority. */
export function createUserRaycastArguments(document: Document, submit: () => void) {
  const element = document.createElement('fieldset')
  element.setAttribute('aria-label', 'Command Arguments'); element.dataset.userRaycastArguments = 'true'
  const fields: Array<{ definition: UserRaycastArgumentDefinition; input: HTMLInputElement | HTMLSelectElement; error: HTMLElement; row: HTMLElement }> = []
  let signature = '', current: UserRaycastLaunchInfo | undefined, pendingFocus: HTMLElement | undefined, disposed = false
  const clearError = (field: typeof fields[number]): void => { field.input.removeAttribute('aria-invalid'); field.row.removeAttribute('data-invalid'); field.error.textContent = '' }
  const fail = (field: typeof fields[number], text: string): false => {
    field.input.setAttribute('aria-invalid', 'true'); field.row.dataset.invalid = 'true'; field.error.textContent = text; pendingFocus ??= field.input
    return false
  }
  const keydown = (event: KeyboardEvent): void => {
    if (disposed || element.disabled || event.defaultPrevented || event.isComposing || event.repeat || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    const index = fields.findIndex(field => field.input === event.target)
    if (index < 0) return
    if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); submit(); return }
    const input = fields[index]!.input
    if (input.tagName !== 'INPUT' || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    const text = input as HTMLInputElement, next = event.key === 'ArrowRight' ? index + 1 : index - 1
    if (text.selectionStart !== text.selectionEnd || (event.key === 'ArrowRight' ? text.selectionEnd !== text.value.length : text.selectionStart !== 0) || !fields[next]) return
    event.preventDefault(); event.stopPropagation()
    const target = fields[next]!.input; target.focus()
    if (target.tagName === 'INPUT') { const at = event.key === 'ArrowRight' ? 0 : target.value.length; (target as HTMLInputElement).setSelectionRange(at, at) }
  }
  element.addEventListener('keydown', keydown)
  const update = (info: UserRaycastLaunchInfo | undefined, disabled: boolean, unavailable?: string): void => {
    if (disposed) return
    const admitted = info !== undefined && isUserRaycastLaunchInfo(info) ? Object.freeze({ digest: info.digest, command: info.command, title: info.title, arguments: snapshotUserRaycastArgumentDefinitions(info.arguments)! }) : undefined
    const next = JSON.stringify(admitted ? { digest: admitted.digest, command: admitted.command, arguments: admitted.arguments } : null)
    if (next !== signature) {
      for (const field of fields) field.input.value = ''
      fields.length = 0; pendingFocus = undefined; element.replaceChildren(); signature = next; current = admitted
      if (admitted?.arguments.length) {
        const legend = document.createElement('legend'); legend.className = 'mb-1 max-w-full break-words p-0 text-sm font-semibold'; legend.textContent = `Command Arguments — ${admitted.title}`
        const group = document.createElement('div'); group.className = 'flex min-w-0 flex-wrap items-start gap-2'
        for (const definition of admitted.arguments) {
          const row = document.createElement('label'); row.className = 'flex min-w-0 basis-40 flex-1 flex-col gap-1 text-sm'
          const name = document.createElement('span'); name.className = 'break-words font-medium'; name.textContent = definition.placeholder || definition.name
          const input = definition.type === 'dropdown' ? document.createElement('select') : document.createElement('input')
          input.id = `tockteam-raycast-argument-${++controlSequence}`; input.name = definition.name; input.setAttribute('aria-label', name.textContent); input.required = definition.required
          input.className = 'box-border h-9 w-full min-w-0 max-w-full rounded-md border border-input bg-background px-3 py-1 font-[family-name:inherit] text-sm text-foreground placeholder:text-muted-foreground placeholder:opacity-100 focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
          if (input.tagName === 'INPUT') {
            const text = input as HTMLInputElement; text.type = definition.type; text.placeholder = definition.placeholder; text.maxLength = 16384; text.autocomplete = 'off'; text.spellcheck = false
          } else {
            const empty = document.createElement('option'); empty.value = ''; empty.textContent = 'Choose an Option'; input.append(empty)
            for (const choice of definition.data!) { const option = document.createElement('option'); option.value = choice.value; option.textContent = choice.title; input.append(option) }
          }
          const hint = document.createElement('span'); hint.id = `${input.id}-hint`; hint.className = 'text-xs text-muted-foreground'; hint.textContent = definition.required ? 'Required' : 'Optional'
          const error = document.createElement('span'); error.id = `${input.id}-error`; error.className = 'break-words text-xs text-destructive'; error.setAttribute('role', 'alert')
          input.setAttribute('aria-describedby', `${hint.id} ${error.id}`)
          const field = { definition, input, error, row }; fields.push(field)
          input.addEventListener('input', () => { if (!disposed) clearError(field) }); input.addEventListener('change', () => { if (!disposed) clearError(field) })
          row.append(name, input, hint, error); group.append(row)
        }
        element.append(legend, group)
      }
    } else if (admitted) {
      const legend = element.querySelector('legend')
      if (legend) legend.textContent = `Command Arguments — ${admitted.title}`
    }
    current = admitted
    if (unavailable) {
      current = undefined
      for (const field of fields) field.input.value = ''
      fields.length = 0; signature = ''; element.replaceChildren()
      const message = document.createElement('p'); message.className = 'm-0 text-sm text-destructive'; message.setAttribute('role', 'note'); message.textContent = unavailable; element.append(message)
    }
    element.disabled = disabled
    const visible = Boolean(fields.length || unavailable); element.hidden = !visible
    element.className = visible ? 'm-0 flex min-w-0 flex-col gap-2 border-0 p-0' : 'hidden'
    if (!disabled && pendingFocus) { pendingFocus.focus(); pendingFocus = undefined }
  }
  const collect = (digest: string): UserRaycastOpenRequest | false => {
    if (disposed) return false
    pendingFocus = undefined
    const values: Array<[string, string]> = []
    let valid = true
    for (const field of fields) {
      const value = field.input.value; clearError(field)
      if (field.definition.required && !value.trim()) valid = fail(field, 'Enter a value for this argument.')
      else if (!value.isWellFormed() || new TextEncoder().encode(value).byteLength > 16384) valid = fail(field, 'Use valid text up to 16 KiB.')
      else if (field.definition.type === 'dropdown' && value !== '' && !field.definition.data!.some(option => option.value === value)) valid = fail(field, 'Choose a listed option.')
      values.push([field.definition.name, value])
    }
    if (!valid || current && current.digest !== digest) return false
    const request = snapshotUserRaycastOpenRequest({ digest, arguments: Object.fromEntries(values) })
    if (!request && fields[0]) return fail(fields[0], 'The combined command inputs are too long.')
    return request ?? false
  }
  return { element, update, collect, clearPasswords: () => { for (const field of fields) if (field.definition.type === 'password') field.input.value = '' },
    dispose: () => { disposed = true; for (const field of fields) field.input.value = ''; fields.length = 0; current = undefined; element.removeEventListener('keydown', keydown); element.replaceChildren() } }
}
