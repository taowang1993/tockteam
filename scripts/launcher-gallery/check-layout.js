// Runs in the isolated renderer. Test visible behavior after the scene has settled.
export function checkLayout(id) {
  const failures = []
  const check = (ok, message) => { if (!ok) failures.push(message) }
  const find = selector => document.querySelector(selector)
  // Paint translucent layers in order before measuring text contrast.
  function checkContrast(element, label, parent) {
    const ctx = document.createElement('canvas').getContext('2d')
    const luminance = color => {
      ctx.fillStyle = color
      ctx.fillRect(0, 0, 1, 1)
      const [r, g, b] = Array.from(ctx.getImageData(0, 0, 1, 1).data, c => {
        const v = c / 255
        return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4
      })
      return .2126 * r + .7152 * g + .0722 * b
    }
    if (parent) luminance(getComputedStyle(parent).backgroundColor)
    const style = getComputedStyle(element)
    const a = luminance(style.backgroundColor), b = luminance(style.color)
    const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05)
    check(ratio >= 4.5, label + ' contrast is ' + ratio.toFixed(2))
  }
  if (id.startsWith('overlay-shortcut-') || id.startsWith('overlay-preferences-')) {
    const modal = find('dialog[open]')
    const color = getComputedStyle(modal).backgroundColor
    const pixel = document.createElement('canvas').getContext('2d')
    pixel.fillStyle = color
    pixel.fillRect(0, 0, 1, 1)
    check(pixel.getImageData(0, 0, 1, 1).data[3] === 255, 'Search results can show through the dialog (' + color + ')')
    check(modal.contains(document.activeElement), 'Focus escaped the dialog')
    check(modal.scrollWidth <= modal.clientWidth, 'Dialog needs horizontal scrolling')
  }
  if (['no-matches', 'no-items', 'unavailable'].includes(id)) {
    const status = find('#launcher-status')
    const box = status.getBoundingClientRect()
    const center = box.y + box.height / 2
    check(status.innerText.trim() && box.height > 24 && Math.abs(center - innerHeight / 2) < 55,
      'No visible search feedback in the empty results area')
    check(document.activeElement === find('#launcher-search'), 'Typing lost search focus')
  }
  if (id === 'warning') {
    const warning = find('#launcher-status')
    check(warning.scrollWidth <= warning.clientWidth && warning.scrollHeight <= warning.clientHeight, 'Truncated warning')
    check(find('#launcher-footer-selection').scrollWidth <= find('#launcher-footer-selection').clientWidth,
      'Warning displaced the selection')
  }
  if (id === 'history' || id === 'history-empty') {
    const menu = find('#launcher-history')
    check(menu.scrollWidth <= menu.clientWidth, 'History spills sideways')
    const end = menu.getBoundingClientRect().bottom
    const rows = [...menu.querySelectorAll('[role="menuitem"]')]
    check(rows.every(row => row.getBoundingClientRect().bottom <= end), 'A short search history cuts through the last query')
    check(rows.every(row => parseFloat(getComputedStyle(row).columnGap) >= 6), 'History text touches its icon')
  }
  if (id === 'home') {
    const local = find('#launcher-local-extensions')
    const search = find('#launcher-search')
    check(getComputedStyle(local).borderStyle !== 'outset', 'Local Extensions uses an unthemed system button')
    check(parseFloat(getComputedStyle(search).paddingRight) >= find('#launcher-history-toggle').offsetWidth,
      'Long search text can reach the history button')
  }
  if (['extension-list', 'extension-list-detail', 'extension-form', 'extension-detail'].includes(id)) {
    const pane = find('[data-user-raycast]')
    const back = pane.querySelector('button')
    const bounds = back.getBoundingClientRect()
    check(bounds.width < innerWidth * 0.4 && pane.querySelector('h2').getBoundingClientRect().top < 44,
      'Back button pushes the title onto a second row')
    if (id === 'extension-list-detail') {
      for (const title of pane.querySelectorAll('[data-slot="item-title"]')) {
        check(title.getBoundingClientRect().height <= 44, 'Wrapped short title ' + title.textContent)
      }
    }
    if (id === 'extension-list') {
      const last = [...pane.querySelectorAll('[data-item-id]')].at(-1)
      const footer = pane.querySelector('[aria-label="Actions"]')
      check(last.getBoundingClientRect().bottom <= footer.getBoundingClientRect().top - 8, 'Four short rows do not fit')
    }
    if (id === 'extension-form') {
      const input = document.activeElement
      const scroll = Array.from(pane.querySelectorAll('div')).find(el => el.contains(input) && el.scrollHeight > el.clientHeight && getComputedStyle(el).overflowY === 'auto')
      if (scroll) check(input.getBoundingClientRect().left - scroll.getBoundingClientRect().left >= 2, 'Form focus outline is clipped')
    }
  }
  if (id === 'overlay-preferences-save-error') {
    const dialog = find('dialog[open]')
    const alert = dialog.querySelector('[role="alert"]')
    const box = alert.getBoundingClientRect(), viewport = dialog.getBoundingClientRect()
    check(alert.textContent.includes('could not be saved') && box.top >= viewport.top && box.bottom <= viewport.bottom,
      'Save failure is outside the scrolled preferences dialog')
    const save = dialog.querySelector('[data-user-raycast-preference-action="save"]').getBoundingClientRect()
    check(save.bottom <= viewport.bottom && box.bottom <= save.top && save.top - box.bottom <= 24, 'Save error is not next to the retry button')
    check(dialog.querySelector('[data-preference-name="workspace"]').value === 'Product Studio', 'Lost unsaved draft')
  }
  if (id === 'overlay-extension-preferences') {
    const field = find('[data-user-raycast-preferences] [data-preference-name="workspace"]')
    check(field.getBoundingClientRect().bottom <= innerHeight, 'Editor opens below the fold')
  }
  if (id.startsWith('overlay-shortcut-')) {
    check(!find('#launcher-status').classList.contains('launcher-search-feedback'), 'Stale empty state behind shortcut')
  }
  if (/^tool-(base64|rowland)-empty$/u.test(id)) {
    check(!find('.launcher-local-tool [role="status"]').textContent.includes('ready'), 'No output has been generated yet')
  }
  if (id === 'tool-rowland-invalid') {
    const error = find('.launcher-local-tool [role="alert"]')
    check(!error.hidden && error.textContent && !find('[aria-label="Rowland Output"]').value,
      'A formatting failure is presented as usable output')
  }
  if (id.startsWith('tool-uuid-')) {
    const generate = find('.launcher-local-tool .launcher-primary-button')
    const quantity = find('[aria-label="Number of UUIDs"]')
    check(Math.abs(generate.getBoundingClientRect().left - quantity.getBoundingClientRect().left) < 2,
      'Generate button is in the label column')
  }
  if (id.startsWith('overlay-first-use-') || id.startsWith('tool-uuid-')) {
    const button = find('.launcher-primary-button:not(:disabled)') ||
      find('[data-view="extension-first-use"] footer button:not(:disabled)')
    if (button) checkContrast(button, 'Primary button')
  }
  if (id === 'tool-rowland-invalid' || id === 'tool-base64-invalid') {
    const status = find('.launcher-local-tool [role="status"]')
    check(status.hidden || !status.textContent, 'Invalid input also declares a working tool unavailable')
  }
  if (id === 'bundled-kaomoji') {
    const grid = find('[aria-label="Kaomoji Results"]')
    const cells = [...grid.querySelectorAll('li[aria-label]')]
    check(cells.length === 15 && grid.scrollHeight <= grid.clientHeight, 'Kaomoji names clipped in a three-row grid')
    check(cells[0].querySelector('img').getBoundingClientRect().width * .08 >= 13,
      'Kaomoji text smaller than the row labels')
    const longest = grid.querySelector('[aria-label="Blush"] img')
    check(longest.getBoundingClientRect().width <= longest.parentElement.getBoundingClientRect().width, 'Long faces must keep their full width')
  }
  if (id === 'bundled-can-i-use-details') {
    const input = find('[data-view="can-i-use"] input')
    check(input.placeholder === 'Search Browsers', 'Browser search invites a translation')
  }
  if (id === 'long-labels') {
    const name = [...document.querySelectorAll('[data-result-id] strong')].find(el => el.textContent.endsWith('.pdf'))
    check(name && name.clientWidth >= name.scrollWidth, 'Short description takes space from the file name')
  }
  if (['actions', 'search-actions-filtered', 'search-actions-empty', 'extension-actions',
    'extension-submenu', 'more-action-empty', 'more-action-search'].includes(id)) {
    const panel = find('.launcher-actions-panel:not([hidden])')
    const input = panel.querySelector('[role="combobox"]')
    const field = input.getBoundingClientRect(), box = panel.getBoundingClientRect()
    const style = getComputedStyle(input)
    check(document.activeElement === input && field.top >= box.top && field.bottom <= box.bottom
      && parseFloat(style.borderBottomWidth) >= 1 && style.borderBottomColor !== 'rgba(0, 0, 0, 0)',
    'The focused Actions filter or its underline is clipped')
    if (id === 'search-actions-filtered') check(input.value === 'copy' &&
      panel.querySelector('[aria-selected="true"]')?.textContent.includes('Copy Path'), 'Copy Path was not selected')
  }
  if (id.startsWith('settings-')) {
    const main = find('main')
    const width = main.getBoundingClientRect().right
    const outside = [...main.querySelectorAll('*')].filter(el => el.getBoundingClientRect().right > width + 1 &&
      el.getClientRects().length && !el.closest('[hidden], .sr-only'))
    check(outside.length === 0, 'Settings extend past the page edge ' + outside.slice(0, 3).map(el =>
      el.localName + '.' + (el.dataset.slot || el.className?.toString().slice(0, 26)) + ' ' + Math.round(el.getBoundingClientRect().right - width)))
    check(!/Electron main|renderer authority|bounded manual-rescan|Desktop-owned|DSH appearance|matching surface|provider slices|appearance owner|launcher internals|main-owned/u.test(main.innerText),
      'Internal implementation terminology in user-facing settings')
  }
  if (['settings-reset', 'settings-workflow-discard', 'settings-workflow-delete', 'settings-discard'].includes(id)) {
    const overlay = find('[data-slot="alert-dialog-overlay"]')
    const box = overlay.getBoundingClientRect()
    const color = getComputedStyle(overlay).backgroundColor
    const canvas = document.createElement('canvas').getContext('2d')
    canvas.fillStyle = color
    canvas.fillRect(0, 0, 1, 1)
    check(canvas.getImageData(0, 0, 1, 1).data[3] >= 64 && box.width >= innerWidth && box.height >= innerHeight,
      'Confirmation lacks a dimmed background (' + color + ')')
    check(document.activeElement === find('[data-slot="alert-dialog-cancel"]'), 'Confirmation should focus the safe choice')
    const dialog = find('[data-slot="alert-dialog-content"]')
    for (const slot of ['action','description']) {
      const element = find('[data-slot="alert-dialog-' + slot + '"]')
      checkContrast(element, 'Dialog ' + slot, dialog)
    }
    if (id === 'settings-reset') check(/restart/iu.test(dialog.innerText), 'Reset confirmation omits the restart')
  }
  if (id === 'settings-workflow-editor') {
    const field = find('#tocklauncher-workflow-action-name')
    check(field.getAttribute('aria-invalid') !== 'true', 'Untouched optional action shows a validation error')
    check(find('[data-testid="tocklauncher-workflow-add-action"]').disabled, 'A blank action cannot be added')
  }
  if (id === 'settings-browser') {
    check(Boolean(find('main [aria-label="Enable Global Shortcut"]')), 'The global shortcut switch only says Enabled')
  }
  if (id.startsWith('settings-')) {
    const status = [...find('main').querySelectorAll('[role="status"]')].find(el => el.innerText === 'TockLauncher settings are ready.')
    check(!status || status.offsetHeight <= 1, 'Idle status duplicates the loaded settings')
  }
  if (['keyboard-calendar','keyboard-numeric','keyboard-action-calendar','extension-calendar'].includes(id)) {
    const grid = find(id === 'keyboard-action-calendar' ? '[data-date-action-picker] [data-slot="date-calendar"]' : '[data-slot="date-calendar"]')
    const popup = grid.parentElement
    const editor = popup.querySelector('input')
    const bounds = popup.getBoundingClientRect()
    const top = grid.querySelector('h3').getBoundingClientRect().top
    const end = editor.getBoundingClientRect().bottom
    check(top >= bounds.top && end <= bounds.bottom - 2 && bounds.top >= 0 && bounds.bottom <= innerHeight,
      'Month and numeric date editor do not fit together (' + Math.round(end - top) + 'px in ' + Math.round(bounds.height) + 'px)')
    check(popup.scrollHeight <= popup.clientHeight + 1, 'The calendar requires scrolling')
    if (id === 'keyboard-numeric') {
      check(document.activeElement === editor && editor.value.endsWith('18:28:10.784'), 'Lost focus or milliseconds in numeric editor')
    }
    if (id === 'keyboard-action-calendar') {
      const apply = [...document.querySelectorAll('button')].find(el => el.textContent === 'Apply Date')
      const rect = apply.getBoundingClientRect()
      check(rect.top >= bounds.bottom || rect.left >= bounds.right, 'The calendar covers the Apply Date button')
    }
  }
  if (id === 'inputs-error') {
    const message = find('[data-launcher-command-inputs] [role="alert"]')
    if (message) checkContrast(message, 'Input error', find('#launcher-root'))
    const retry = find('[data-launcher-command-inputs] button')
    check(retry?.textContent === 'Try Again' && retry.offsetWidth > 0 && !retry.disabled, 'An unavailable command needs an explicit retry')
  }
  if (['required', 'overlay-preferences-save-error', 'tool-base64-invalid', 'tool-rowland-invalid', 'more-invalid-form', 'warning'].includes(id)) {
    for (const el of document.querySelectorAll('.text-destructive, .launcher-command-error, [data-tone="error"]')) {
      if (el.offsetHeight > 1 && el.innerText?.trim()) checkContrast(el, id + ' message', el.closest('dialog[open]') || find('#launcher-root'))
    }
  }
  if (id.startsWith('notice-') || ['extension-toast', 'extension-error'].includes(id)) {
    const stack = find('[aria-label="Extension Notifications"]')
    const card = stack.querySelector('[data-toast-id]')
    check(card?.offsetWidth > 0, 'Notification is missing')
    const dismiss = card?.querySelector('[data-toast-dismiss]')
    check(dismiss?.offsetWidth > 25 && dismiss.offsetWidth <= 100, 'Dismiss should be a compact button')
    const spinner = stack.querySelector('[data-toast-working]')
    if (spinner) check(spinner.offsetWidth >= 10 && spinner.offsetHeight >= 10, 'Working indicator is not visible')
    if (id === 'notice-stack') {
      const list = find('[aria-label="Extension Results"]').closest('.overflow-auto')
      check(list.clientHeight >= 100 && list.getBoundingClientRect().bottom <= stack.getBoundingClientRect().top,
        'Stacked notifications leave no room for the result list')
    }
    if (id === 'notice-background') {
      check(stack.getBoundingClientRect().bottom < find('#launcher-footer').getBoundingClientRect().top,
        'Background feedback appears below the launcher footer')
      check(stack.scrollHeight <= stack.clientHeight, 'A short progress message is cut off')
    }
  }
  if (id.startsWith('alert-')) {
    const primary = find('#alert-primary'), box = find('[role="dialog"]')
    const expected = document.body.dataset.alertPrimaryStyle === 'default' ? primary : find('#alert-dismiss')
    check(document.activeElement === expected, 'Alert opened with unexpected focus')
    const focus = getComputedStyle(expected)
    check(focus.outlineColor !== getComputedStyle(box).backgroundColor && parseFloat(focus.outlineWidth) >= 2,
      'Keyboard focus blends into the alert background')
    checkContrast(primary, 'Alert action', box)
    check(find('#alert-message').tabIndex === (id === 'alert-long' ? 0 : -1), 'Long message cannot be reached by keyboard')
    check(box.getBoundingClientRect().bottom <= innerHeight && box.getBoundingClientRect().top >= 0, 'Dialog exceeds the window')
  }
  if (id.startsWith('hud-')) {
    const title = find('.hud__title')
    check(title?.innerText.trim() && title.scrollHeight <= title.clientHeight, 'Missing confirmation text')
    checkContrast(title, 'Confirmation text', find('.hud'))
  }
  return failures
}
