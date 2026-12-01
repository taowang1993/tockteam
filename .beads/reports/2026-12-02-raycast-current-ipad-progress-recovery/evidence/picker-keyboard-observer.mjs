import assert from 'node:assert/strict'

export const pickerKeyboardSteps = Object.freeze([
  'colorOpenedWithReturn',
  'colorRedChosenWithReturn',
  'tagsGreenAddedWithReturn',
  'tagsGreenRemovedWithBackspace',
])

export function installPickerKeyboardObserver(bindingName) {
  const record = globalThis[bindingName]
  const form = document.querySelector('form[aria-label="Extension Form"]')
  const color = form?.querySelector('input[role="combobox"][aria-label="Color"]')
  const tags = form?.querySelector('input[role="combobox"][aria-label="Tags"]')
  const tagsControl = tags?.closest('[data-slot="form-picker"]')
  const hasTag = label => Boolean(tagsControl?.querySelector('[data-slot="form-picker-tag"] button[aria-label="Remove ' + label + '"]'))
  if (typeof record !== 'function' || !color || !tags || !tagsControl ||
      color.value !== 'Blue' || !hasTag('Red') || hasTag('Blue') || hasTag('Green')) return false

  const visible = node => node?.isConnected && !node.closest('[hidden], [inert], [aria-hidden="true"]')
  const open = input => input.getAttribute('aria-expanded') === 'true'
  const query = input => input.value.trim().toLowerCase()
  const matchingOption = (input, label) => {
    if (!open(input)) return false
    const list = document.getElementById(input.getAttribute('aria-controls'))
    const option = document.getElementById(input.getAttribute('aria-activedescendant'))
    return visible(list) && form.contains(list) && list.getAttribute('role') === 'listbox' &&
      visible(option) && list.contains(option) && option.getAttribute('role') === 'option' &&
      !option.disabled && option.getAttribute('aria-selected') === 'false' && option.textContent.trim() === label
  }
  const steps = new Set()
  let inputSequence = 0
  const invalidate = () => { inputSequence += 1 }
  const stillFocused = input => form.isConnected && form.contains(input) && visible(input) &&
    !input.disabled && document.hasFocus() && document.activeElement === input

  document.addEventListener('pointerdown', invalidate, true)
  document.addEventListener('focusout', invalidate, true)
  document.addEventListener('keydown', event => {
    invalidate()
    const input = event.target
    if ((input !== color && input !== tags) || !event.isTrusted || event.repeat || event.isComposing ||
        event.keyCode === 229 || event.defaultPrevented || event.shiftKey || event.altKey ||
        event.metaKey || event.ctrlKey || event.getModifierState('AltGraph') || !stillFocused(input)) return

    const observe = (step, after) => {
      if (steps.has(step)) return
      const sequence = inputSequence
      // The worker can acknowledge the field after the first paint. Keep the
      // trusted key armed only while this exact input still owns focus.
      const deadline = performance.now() + 1000
      const check = () => {
        const now = performance.now()
        if (sequence !== inputSequence || !stillFocused(input) || !event.defaultPrevented || now > deadline) return
        if (after()) {
          steps.add(step)
          record(step)
        } else if (now < deadline) {
          setTimeout(check, 16)
        }
      }
      setTimeout(check, 0)
    }
    if (event.key === 'Enter' && input === color) {
      if (!open(color)) {
        observe('colorOpenedWithReturn', () => open(color))
      } else if (query(color) === 'red' && matchingOption(color, 'Red')) {
        observe('colorRedChosenWithReturn', () => !open(color) && color.value === 'Red')
      }
    }
    if (event.key === 'Enter' && input === tags && query(tags) === 'green' &&
        hasTag('Red') && !hasTag('Green') && matchingOption(tags, 'Green')) {
      observe('tagsGreenAddedWithReturn', () => tags.value === '' && hasTag('Red') && hasTag('Green'))
    }
    if (event.key === 'Backspace' && input === tags && tags.value === '' && hasTag('Red') && hasTag('Green')) {
      observe('tagsGreenRemovedWithBackspace', () => tags.value === '' && hasTag('Red') && !hasTag('Green'))
    }
  }, true)
  return true
}

export async function attachPickerKeyboardObserver(cdp, record) {
  const name = 'tockteamPickerKeyboardProofStep'
  const { frameTree } = await cdp.send('Page.getFrameTree')
  const { executionContextId } = await cdp.send('Page.createIsolatedWorld', {
    frameId: frameTree.frame.id,
    worldName: 'tockteam-picker-keyboard-proof',
  })
  await cdp.send('Runtime.enable')
  await cdp.send('Runtime.addBinding', { name, executionContextId })
  const checks = Object.fromEntries(pickerKeyboardSteps.map(step => [step, false]))
  cdp.on('Runtime.bindingCalled', event => {
    if (event.name !== name || event.executionContextId !== executionContextId ||
        !Object.hasOwn(checks, event.payload) || checks[event.payload]) return
    checks[event.payload] = true
    record(event.payload)
  })
  const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
    contextId: executionContextId,
    expression: '(' + installPickerKeyboardObserver.toString() + ')(' + JSON.stringify(name) + ')',
    returnByValue: true,
  })
  assert.equal(exceptionDetails, undefined)
  assert.equal(result.value, true, 'The private picker check expects the Color and Tags test defaults')
  return { checks, appScoped: true, source: 'isolated-world-trusted-picker-keys' }
}

export function summarizePickerKeyboard(session) {
  const { pickerFocus, continuation } = session
  assert.equal(pickerFocus.appScoped, true)
  assert.equal(pickerFocus.source, 'isolated-world-trusted-picker-keys')
  assert.deepEqual(Object.keys(pickerFocus.checks).sort(), [...pickerKeyboardSteps].sort())
  const steps = pickerKeyboardSteps.map(step => {
    assert.equal(typeof pickerFocus.checks[step], 'boolean', step)
    return { step, observed: pickerFocus.checks[step] }
  })
  const visit = continuation?.visits?.length === 1 && !session.continuationWitnessError && !session.continuationReadError
    ? continuation.visits[0] : undefined
  return {
    steps,
    dropdownCallback: visit?.counts?.dropdownChanges === 1 && visit.counts.dropdownSearches > 0 &&
      visit.flags?.dropdownSelectionKnown === true && visit.flags.dropdownGreenSelected === false,
    tagsCallback: visit?.counts?.tagChanges === 2 && visit.flags?.tagSelectionKnown === true &&
      visit.flags.tagHasRed === true && visit.flags.tagHasBlue === false,
  }
}
