const RESULT_SELECTOR = 'button[role="option"]'
const RESULT_SOURCE = 'User Extensions'
const COMMAND_TITLE = 'Show External Effects Proof'
const COMMAND_NAME = 'show'
const COMMAND_VIEW_SELECTOR = '[data-item-id="read-external-selected-text"]'
const REVIEW_SELECTOR = 'dialog[data-launcher-command-shortcut="true"][open]'
const REVIEW_BUTTON = 'Open Command'

function throwIfAborted(signal) {
  if (signal?.aborted) throw signal.reason ?? new Error('Operation aborted')
}

function validateTimeout(timeoutMs, name) {
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0 || timeoutMs > 60_000) {
    throw new RangeError(`${name} must be between 1 and 60000 milliseconds`)
  }
}

function delay(milliseconds, signal) {
  throwIfAborted(signal)
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort)
      resolve()
    }, milliseconds)
    const onAbort = () => {
      clearTimeout(timer)
      signal.removeEventListener('abort', onAbort)
      reject(signal.reason ?? new Error('Operation aborted'))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
  })
}

function validateLauncherUrl(launcherUrl) {
  if (typeof launcherUrl !== 'string') throw new TypeError('The exact owned launcher file URL is required')
  let url
  try { url = new URL(launcherUrl) } catch { throw new TypeError('launcherUrl must be an absolute file URL') }
  if (url.protocol !== 'file:' || url.search || url.hash
      || !url.pathname.endsWith('/Contents/Resources/app.asar/dist/launcher.html')) {
    throw new TypeError('launcherUrl must identify the exact app.asar/dist/launcher.html file without query or fragment')
  }
}

/** Wait for exactly one owned Electron launcher page. `contexts()` and `pages()` are synchronous Playwright APIs. */
export async function waitForExternalLauncherPage(connected, { launcherUrl, timeoutMs = 10_000, pollMs = 50, signal } = {}) {
  validateLauncherUrl(launcherUrl)
  validateTimeout(timeoutMs, 'timeoutMs')
  if (!Number.isFinite(pollMs) || pollMs < 1 || pollMs > 1000) throw new RangeError('pollMs must be between 1 and 1000 milliseconds')
  if (!connected || typeof connected.contexts !== 'function') throw new TypeError('A connected Playwright browser is required')
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    throwIfAborted(signal)
    const contexts = connected.contexts()
    if (!Array.isArray(contexts)) throw new TypeError('Playwright contexts() did not return an array')
    const pages = contexts.flatMap(context => {
      if (!context || typeof context.pages !== 'function') throw new TypeError('Invalid Playwright browser context')
      const current = context.pages()
      if (!Array.isArray(current)) throw new TypeError('Playwright pages() did not return an array')
      return current
    })
    const matches = pages.filter(page => page && typeof page.url === 'function' && page.url() === launcherUrl)
    if (matches.length > 1) throw new Error(`Expected one launcher page, found ${matches.length}`)
    if (matches.length === 1) return matches[0]
    await delay(Math.min(pollMs, Math.max(1, deadline - Date.now())), signal)
  }
  throw new Error('Timed out waiting for the exact owned TockLauncher file URL')
}

async function readVisibleResultRows(page) {
  return page.locator(RESULT_SELECTOR).evaluateAll(rows => rows.map(button => {
    const names = [...button.querySelectorAll('strong')]
    const name = names.length === 1 ? names[0] : null
    const visibleName = name && !name.hidden && name.getClientRects().length > 0
      && !name.closest('[hidden], [aria-hidden="true"]')
      && name.ownerDocument.defaultView.getComputedStyle(name).visibility === 'visible'
    const marker = button.querySelector('[data-launcher-result-marker]')
    const visible = !button.hidden && button.getClientRects().length > 0
      && !button.closest('[hidden], [aria-hidden="true"]')
      && button.ownerDocument.defaultView.getComputedStyle(button).visibility === 'visible'
    return {
      id: button.dataset.resultId ?? '',
      title: visibleName ? name.innerText.trim() : '',
      visible,
      selected: button.getAttribute('aria-selected') === 'true',
      source: marker?.dataset.launcherResultSource ?? '',
      marker: marker?.dataset.launcherResultMarker ?? '',
    }
  }))
}

async function readReviewState(page) {
  return page.locator('dialog[open]').evaluateAll(dialogs => {
    const visible = element => !element.hidden && element.getClientRects().length > 0
      && !element.closest('[hidden], [aria-hidden="true"]')
      && element.ownerDocument.defaultView.getComputedStyle(element).visibility === 'visible'
    const openCount = dialogs.length
    const targets = dialogs.filter(dialog => dialog.matches('dialog[data-launcher-command-shortcut="true"][open]') && visible(dialog))
    const dialog = openCount === 1 && targets.length === 1 ? targets[0] : null
    const heading = dialog?.querySelector('#launcher-command-shortcut-heading')
    const messages = dialog ? [...dialog.querySelectorAll('[role="status"][aria-live="polite"]')].filter(visible) : []
    const buttons = dialog ? [...dialog.querySelectorAll('button[data-command-shortcut-run="true"]')]
      .filter(button => !button.disabled && visible(button)) : []
    const title = heading?.textContent?.trim() ?? ''
    const message = messages.length === 1 ? messages[0].textContent?.trim() ?? '' : ''
    const label = buttons.length === 1 ? buttons[0].textContent?.trim() ?? '' : ''
    const recognized = dialog !== null
      && dialog.getAttribute('aria-labelledby') === 'launcher-command-shortcut-heading'
      && heading?.id === 'launcher-command-shortcut-heading'
      && title === 'Show External Effects Proof'
      && message === 'Review this command before running it.'
      && label === 'Open Command' && buttons.length === 1 && messages.length === 1
    return { openCount, targetCount: targets.length, recognized, title, message, label }
  })
}

async function readInputState(search) {
  return search.evaluate(input => ({ value: input.value, focused: input.ownerDocument.activeElement === input }))
}

async function waitUntil(label, { deadline, pollMs, signal }, read, accept) {
  while (Date.now() < deadline) {
    throwIfAborted(signal)
    const value = await read()
    throwIfAborted(signal)
    if (accept(value)) return value
    await delay(Math.min(pollMs, Math.max(1, deadline - Date.now())), signal)
  }
  throw new Error(`Timed out waiting for ${label}`)
}

/** Open the fixed external-effects command through normal search/review UI; never invokes a command action. */
export async function openExternalCommand(page, { installationId, timeoutMs = 15_000, pollMs = 50, signal } = {}) {
  validateTimeout(timeoutMs, 'timeoutMs')
  if (!Number.isFinite(pollMs) || pollMs < 1 || pollMs > 1000) throw new RangeError('pollMs must be between 1 and 1000 milliseconds')
  if (typeof installationId !== 'string' || !/^[A-Za-z0-9._:-]{1,160}$/u.test(installationId)) {
    throw new TypeError('A valid owned installation id is required')
  }
  if (!page || typeof page.locator !== 'function') throw new TypeError('An owned Playwright page is required')
  const deadline = Date.now() + timeoutMs
  const expectedId = `user-raycast:${installationId}:${COMMAND_NAME}`
  const search = page.locator('#launcher-search')
  throwIfAborted(signal)
  await search.fill(COMMAND_TITLE)
  let searchResetRepairs = 0
  let ownedQueryObserved = false
  const targetRows = await waitUntil('the unique visible external-effects command result', { deadline, pollMs, signal }, async () => {
    const input = await readInputState(search)
    const openDialogs = await page.locator('dialog[open]').count()
    if (input.value === COMMAND_TITLE && input.focused) ownedQueryObserved = true
    if (ownedQueryObserved && input.value === '' && input.focused && openDialogs === 0 && searchResetRepairs === 0) {
      searchResetRepairs += 1
      await search.fill(COMMAND_TITLE)
      return { input, allRows: [], exact: [] }
    }
    const allRows = await readVisibleResultRows(page)
    const rows = allRows.filter(row => row.id === expectedId || row.title === COMMAND_TITLE)
    const exact = allRows.filter(row => row.visible && row.id === expectedId && row.title === COMMAND_TITLE
      && row.source === RESULT_SOURCE && row.marker === expectedId)
    if (rows.some(row => row.visible && row.id === expectedId && !exact.includes(row))) {
      throw new Error('The owned command result did not match the exact visible title/source/marker contract')
    }
    return { input, allRows, exact }
  }, state => state.input.value === COMMAND_TITLE && state.input.focused && state.exact.length === 1)

  if (await page.locator('dialog[open]').count() !== 0) throw new Error('Unexpected dialog before command activation')
  const initialTarget = targetRows.exact[0]
  let selectionArrowPresses = 0
  const visibleCount = targetRows.allRows.filter(row => row.visible).length
  while (!initialTarget.selected && selectionArrowPresses < Math.max(1, visibleCount)) {
    throwIfAborted(signal)
    await search.press('ArrowDown')
    selectionArrowPresses += 1
    const selected = await waitUntil('the exact command row selection', { deadline, pollMs, signal }, async () => {
      const input = await readInputState(search)
      const rows = await readVisibleResultRows(page)
      const candidates = rows.filter(row => row.visible && row.id === expectedId && row.title === COMMAND_TITLE
        && row.source === RESULT_SOURCE && row.marker === expectedId)
      if (candidates.length > 1) throw new Error('Duplicate exact command rows appeared during selection')
      return { input, candidates }
    }, state => state.input.value === COMMAND_TITLE && state.input.focused && state.candidates.length === 1)
    if (selected.candidates[0].selected) break
  }
  const beforeEnter = (await readVisibleResultRows(page)).filter(row => row.visible && row.id === expectedId
    && row.title === COMMAND_TITLE && row.source === RESULT_SOURCE && row.marker === expectedId)
  if (beforeEnter.length !== 1 || !beforeEnter[0].selected) throw new Error('The exact command row was not selected before Enter')
  if ((await page.locator('dialog[open]').count()) !== 0) throw new Error('Unexpected dialog before Enter')
  throwIfAborted(signal)
  await search.press('Enter')

  const activation = await waitUntil('the command review or command view', { deadline, pollMs, signal }, async () => {
    const review = await readReviewState(page)
    const viewCount = await page.locator(COMMAND_VIEW_SELECTOR).count()
    return { review, viewCount }
  }, state => state.review.openCount > 0 || state.viewCount > 0)
  let reviewOpened = false
  if (activation.review.openCount > 0) {
    if (!activation.review.recognized || activation.viewCount !== 0) {
      throw new Error('An unexpected dialog appeared instead of the exact command-review prompt')
    }
    reviewOpened = true
    const dialog = page.locator(REVIEW_SELECTOR)
    await dialog.getByRole('button', { name: REVIEW_BUTTON, exact: true }).click()
    await waitUntil('the opened command view after review', { deadline, pollMs, signal }, async () => ({
      review: await readReviewState(page), viewCount: await page.locator(COMMAND_VIEW_SELECTOR).count(),
    }), state => state.review.openCount === 0 && state.viewCount === 1)
  } else if (activation.viewCount !== 1) {
    throw new Error('Expected exactly one command view after activation')
  }
  const commandView = page.locator(COMMAND_VIEW_SELECTOR)
  await commandView.waitFor({ state: 'visible', timeout: Math.max(1, deadline - Date.now()) })
  return {
    installationId,
    command: COMMAND_NAME,
    title: COMMAND_TITLE,
    resultId: expectedId,
    resultSource: RESULT_SOURCE,
    selectionArrowPresses,
    searchResetRepairs,
    enterCount: 1,
    reviewOpened,
    commandViewOpened: true,
    commandViewSelector: COMMAND_VIEW_SELECTOR,
    actionInvoked: false,
  }
}
