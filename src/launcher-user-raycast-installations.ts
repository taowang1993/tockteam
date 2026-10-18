import type { UserRaycastSelection, UserRaycastStatus } from './user-raycast-contract.ts'

/** Inert installation IDs only; choosing an option never enables or executes code. */
export function createUserRaycastInstallations(document: Document, onSelect: (request: UserRaycastSelection) => void) {
  const element = document.createElement('div'); element.className = 'flex min-w-0 flex-col gap-2'; element.dataset.userRaycastInstallations = 'true'; element.hidden = true
  const label = document.createElement('label'); label.className = 'flex min-w-0 flex-col gap-1 text-sm'; label.textContent = 'Installed Extension'
  const select = document.createElement('select'); select.setAttribute('aria-label', 'Installed Extension')
  select.className = 'box-border h-9 w-full min-w-0 max-w-full truncate rounded-md border border-input bg-background px-3 font-[family-name:inherit] text-sm text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  const button = document.createElement('button'); button.type = 'button'; button.textContent = 'Select Extension'; button.dataset.userRaycastAction = 'select-installation'
  button.className = 'self-start rounded-md border border-border bg-surface px-3 py-2 font-[family-name:inherit] text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  const hint = document.createElement('p'); hint.className = 'm-0 text-xs text-muted-foreground'; hint.setAttribute('role', 'status')
  label.append(select); element.append(label, button, hint)
  let latest: UserRaycastStatus | undefined, busy = false, selectedId: string | undefined
  const disabled = () => { select.disabled = busy || !latest?.installations?.length; button.disabled = select.disabled || !latest?.installations?.some(entry => entry.id === select.value) || select.value === latest?.selectedId }
  select.addEventListener('change', disabled)
  button.addEventListener('click', () => {
    if (button.disabled || !element.isConnected) return
    const entry = latest?.installations?.find(entry => entry.id === select.value)
    if (entry) onSelect(Object.freeze({ id: entry.id, digest: entry.digest }))
  })
  const reset = () => { select.value = latest?.selectedId ?? ''; disabled() }
  return {
    element, reset, focus: () => { if (!select.disabled) select.focus() },
    update(state: UserRaycastStatus, pending: boolean) {
      latest = state; busy = pending; element.hidden = state.installations === undefined
      if (!state.installations) return
      const previous = select.value, options = new Map(Array.from(select.options).map(option => [option.value, option]))
      const wanted = state.installations.map(entry => {
        const option = options.get(entry.id) ?? document.createElement('option'); option.value = entry.id
        option.textContent = entry.extension ? `${entry.extension.title} · ${entry.ownerOrAuthorName ?? 'Unknown Creator'} · ${entry.enabled ? 'Enabled' : 'Disabled'}` : 'Recovery Available'
        return option
      })
      const currentExists = state.installations.some(entry => entry.id === state.selectedId)
      if (!currentExists) { const option = document.createElement('option'); option.value = ''; option.textContent = wanted.length ? 'Select an Installed Extension' : 'No Installed Extensions'; option.disabled = true; wanted.unshift(option) }
      for (const option of Array.from(select.options)) if (!wanted.includes(option)) option.remove()
      for (const [index, option] of wanted.entries()) if (select.children[index] !== option) select.insertBefore(option, select.children[index] ?? null)
      select.value = selectedId !== state.selectedId || !state.installations.some(entry => entry.id === previous) ? currentExists ? state.selectedId! : '' : previous
      selectedId = state.selectedId
      hint.textContent = !state.installations.length ? 'Choose a built folder or public source to install an extension.' : 'Selecting an extension does not enable or run it.'
      element.setAttribute('aria-busy', String(pending)); disabled()
    },
  }
}
