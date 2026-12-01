import assert from 'node:assert/strict'

export const dateFocusSteps = Object.freeze([
  'formCalendarOpenedWithReturn',
  'formCalendarEscapeRestoredFocus',
  'formNumericEscapeRestoredFocus',
  'actionSearchFocusedWithShortcut',
  'actionDateOpenedFromSearch',
  'actionNumericEscapeRestoredFocus',
  'actionDateCancelRestoredFocus',
  'inlineActionDateEscapeReturnedToSearch',
])

export const dateFocusRepeatStep = 'formNumericEscapeRepeatStayedInForm'

export async function attachDateFocusObserver(cdp, record) {
  const name = 'tockteamDateFocusOperatorStep'
  const { frameTree } = await cdp.send('Page.getFrameTree')
  const { executionContextId } = await cdp.send('Page.createIsolatedWorld', {
    frameId: frameTree.frame.id,
    worldName: 'tockteam-date-focus-proof',
  })
  await cdp.send('Runtime.enable')
  await cdp.send('Runtime.addBinding', { name, executionContextId })
  const checks = Object.fromEntries(dateFocusSteps.map(step => [step, false]))
  const optional = { [dateFocusRepeatStep]: false }
  let next = 0
  cdp.on('Runtime.bindingCalled', event => {
    if (event.name !== name || event.executionContextId !== executionContextId) return
    const expected = dateFocusSteps[next]
    if (event.payload === dateFocusRepeatStep && expected === 'actionSearchFocusedWithShortcut' && !optional[dateFocusRepeatStep]) {
      optional[dateFocusRepeatStep] = true
      record(dateFocusRepeatStep)
      return
    }
    if (!expected || event.payload !== expected) return
    checks[expected] = true
    next += 1
    record(expected)
  })
  const { result, exceptionDetails } = await cdp.send('Runtime.evaluate', {
    contextId: executionContextId,
    expression: `(${installDateFocusObserver.toString()})(${JSON.stringify(name)}, ${JSON.stringify(dateFocusSteps)}, ${JSON.stringify(dateFocusRepeatStep)})`,
    returnByValue: true,
  })
  assert.equal(exceptionDetails, undefined, 'Date observer evaluation failed in its isolated world')
  assert.equal(result.value, true, 'Date controls or recorder binding are missing')
  return { checks, optional }
}

export function installDateFocusObserver(bindingName, steps, repeatStep = 'formNumericEscapeRepeatStayedInForm') {
  const publish = globalThis[bindingName]
  const dateSelector = 'form[aria-label="Extension Form"] [aria-label="Form Date Date Expression"]'
  const form = document.querySelector(dateSelector)?.closest('form')
  if (typeof publish !== 'function' || !form) return false

  let next = 0
  let keySequence = 0
  let formNumericEscape
  let openedCalendar
  let openedPicker
  let armedCancel
  let inlinePicker
  let inlinePickConfirmed
  const inlineStep = 'inlineActionDateEscapeReturnedToSearch'
  const inlineButton = node => node?.matches('button[data-user-raycast-action]') &&
    node.closest('form') === form && !node.disabled &&
    (node.getAttribute('aria-label') ?? node.textContent.trim()) === 'Pick Action Date'
  const visible = node => node?.isConnected && !node.closest('[hidden], [inert], [aria-hidden="true"]')
  const findSearch = () => document.querySelector('[data-slot="action-panel"] input[aria-label="Search Actions"]')
  const findPicker = () => document.querySelector('[data-date-action-picker][role="group"][aria-label="Pick a Date"]')
  const afterActivation = (step, matches, waitMs = 0) => {
    if (steps[next] !== step) return
    const sequence = keySequence
    const deadline = Date.now() + waitMs
    const observe = () => {
      if (sequence !== keySequence || steps[next] !== step) return
      if (matches()) {
        next += 1
        publish(step)
      } else if (waitMs && Date.now() < deadline) {
        setTimeout(observe, 25)
      }
    }
    setTimeout(observe, 0)
  }
  const activeNumericCalendar = (field, numeric) => {
    if (!visible(field) || field.getAttribute('aria-haspopup') !== 'grid' ||
        !visible(numeric) || !numeric.matches('input[type="date"], input[type="datetime-local"]')) return
    const control = field.closest('[data-slot="date-control"]')
    const grid = document.getElementById(field.getAttribute('aria-controls'))
    if (control && numeric.closest('[data-slot="date-control"]') === control && visible(grid) &&
        grid.matches('[role="grid"]') && control.contains(grid)) return grid
  }
  const numericEscape = (step, field, numeric, staysOpen) => {
    const grid = activeNumericCalendar(field, numeric)
    if (!grid) return
    const value = numeric.value
    const restored = () => staysOpen() && !visible(grid) && visible(field) &&
      document.activeElement === field && numeric.value === value
    afterActivation(step, () => {
      if (!restored()) return false
      if (step === 'formNumericEscapeRestoredFocus') formNumericEscape = { field, restored }
      return true
    })
  }
  document.addEventListener('keydown', event => {
    if (!event.isTrusted) return
    armedCancel = undefined
    const modified = event.isComposing || event.keyCode === 229 || event.getModifierState?.('AltGraph') ||
      event.ctrlKey || event.altKey || event.shiftKey
    if (event.repeat) {
      const witness = formNumericEscape
      if (witness && !modified && !event.metaKey && event.key === 'Escape' &&
          event.target === witness.field && document.activeElement === witness.field) {
        setTimeout(() => {
          if (formNumericEscape === witness && witness.restored()) {
            formNumericEscape = undefined
            publish(repeatStep)
          }
        }, 0)
      }
      return
    }
    keySequence += 1
    formNumericEscape = undefined
    if (modified || !visible(form) || event.target !== document.activeElement) return
    const input = document.querySelector(dateSelector)
    const button = form.querySelector('button[aria-label="Show Calendar for Form Date"]')
    if (!visible(input) || !form.contains(input) || !visible(button)) return
    const search = findSearch()

    if (event.metaKey && event.key.toLowerCase() === 'k' && form.contains(event.target) && !visible(search)) {
      afterActivation('actionSearchFocusedWithShortcut', () => {
        const filter = findSearch()
        return visible(filter) && document.activeElement === filter
      })
      return
    }
    if (event.metaKey) return

    const calendar = document.getElementById(button.getAttribute('aria-controls'))
    const open = () => button.getAttribute('aria-expanded') === 'true' && visible(calendar)
    if (event.key === 'Enter' && event.target === button && !open()) {
      afterActivation('formCalendarOpenedWithReturn', () => {
        if (!open() || document.activeElement !== input) return false
        openedCalendar = calendar
        return true
      })
    }
    if (event.key === 'Escape' && event.target === input && calendar === openedCalendar && open()) {
      afterActivation('formCalendarEscapeRestoredFocus', () => !open() && visible(input) && document.activeElement === input)
    }
    const picker = findPicker()
    if (event.key === 'Escape' && steps[next] === 'formNumericEscapeRestoredFocus' && open() &&
        !visible(picker) && !visible(search)) {
      numericEscape('formNumericEscapeRestoredFocus', input, event.target, () => visible(form) && form.contains(input) && !open())
    }
    if (event.key === 'Escape' && steps[next] === 'actionNumericEscapeRestoredFocus' &&
        visible(picker) && picker === openedPicker) {
      const field = picker.querySelector('input[aria-label="Date and Time Date Expression"]')
      numericEscape('actionNumericEscapeRestoredFocus', field, event.target, () => findPicker() === picker && visible(picker) && picker.contains(field))
    }
    if (steps[next] === inlineStep && event.key === 'Escape' && inlinePickConfirmed &&
        !inlinePickConfirmed.group.isConnected && !visible(picker) && !visible(search) &&
        inlineButton(event.target) && event.target.dataset.userRaycastAction === inlinePickConfirmed.id) {
      afterActivation(inlineStep, () => {
        const launcherSearch = document.getElementById('launcher-search')
        return !visible(form) && visible(launcherSearch) && document.activeElement === launcherSearch
      }, 3000)
      return
    }
    if (event.key !== 'Enter') return

    if (steps[next] === inlineStep && inlinePicker?.group === picker && visible(picker)) {
      const field = picker.querySelector('input[aria-label="Date and Time Date Expression"]')
      const grid = document.getElementById(field?.getAttribute('aria-controls'))
      const day = document.getElementById(field?.getAttribute('aria-activedescendant'))
      if (event.target === field && field.getAttribute('aria-haspopup') === 'grid' &&
          visible(grid) && grid.contains(day) && day.getAttribute('aria-disabled') === 'false') {
        inlinePickConfirmed = inlinePicker
      }
    }
    if (event.target === search && visible(search) &&
        search.value.trim().toLowerCase() === 'pick action date' && !visible(picker)) {
      afterActivation('actionDateOpenedFromSearch', () => {
        const group = findPicker()
        const field = group?.querySelector('input[aria-label="Date and Time Date Expression"]')
        if (!visible(field) || document.activeElement !== field) return false
        openedPicker = group
        return true
      })
    }
    if (steps[next] === 'actionDateCancelRestoredFocus' && visible(picker) && picker === openedPicker &&
        picker.contains(event.target) && event.target.matches('button[data-user-raycast-action="date-cancel"]')) {
      armedCancel = event.target
    }
  }, true)
  document.addEventListener('click', event => {
    const button = event.target.closest?.('button[data-user-raycast-action]')
    if (steps[next] === inlineStep && event.isTrusted && inlineButton(button) &&
        !visible(findPicker()) && !visible(findSearch())) {
      inlinePicker = inlinePickConfirmed = undefined
      const id = button.dataset.userRaycastAction
      setTimeout(() => {
        const group = findPicker()
        if (visible(group) && !group.closest('[data-slot="action-panel"]')) inlinePicker = {group,id}
      }, 0)
      return
    }
    const cancel = armedCancel
    armedCancel = undefined
    if (!event.isTrusted || event.detail !== 0 || !cancel || event.target !== cancel ||
        findPicker() !== openedPicker || !visible(cancel) || !openedPicker.contains(cancel)) return
    afterActivation('actionDateCancelRestoredFocus', () => {
      const active = document.activeElement
      return !visible(findPicker()) && visible(active) &&
        active.matches('[data-slot="action-panel"] [role="option"][aria-label="Pick Action Date"]')
    })
  }, true)
  return true
}
