const commandName = "Finish Recovered Trash Batch"

export function ownedSearchInputSource(text) {
  if (text !== commandName && text !== '') throw new Error('Unexpected search text for the Finder fixture')
  return `(() => {
    if (document.title !== 'TockLauncher' || document.documentElement.dataset.launcherReady !== 'true') throw new Error('The launcher search is not ready')
    const search = document.getElementById('launcher-search')
    if (!(search instanceof HTMLInputElement) || search.disabled || search.readOnly || !search.getClientRects().length ||
        search.closest('[inert], [hidden], [aria-hidden="true"]') || getComputedStyle(search).visibility !== 'visible') throw new Error('The owned search field is unavailable')
    search.focus({ preventScroll: true })
    if (document.activeElement !== search) throw new Error('The owned search field did not receive focus')
    const value = ${JSON.stringify(text)}
    search.value = value
    search.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: value, isComposing: false }))
    return { value: search.value, focused: document.activeElement === search }
  })()`
}
