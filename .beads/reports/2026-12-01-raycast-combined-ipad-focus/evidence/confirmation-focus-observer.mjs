import assert from 'node:assert/strict'

const confirmationSteps = Object.freeze([
  'confirmationInitialFocus',
  'confirmationCheckboxCheckedWithSpace',
  'confirmationDismissedWithReturn',
])

export function installConfirmationKeyboardObserver(bindingName) {
  const report = globalThis[bindingName]
  const dialog = document.querySelector('main[role="dialog"][aria-modal="true"][aria-labelledby="alert-title"]')
  const title = dialog?.querySelector('#alert-title')
  const primary = dialog?.querySelector('button#alert-primary')
  const dismiss = dialog?.querySelector('button#alert-dismiss')
  const checkbox = dialog?.querySelector('input#alert-remember[type="checkbox"]')
  const label = dialog?.querySelector('label[for="alert-remember"]')
  if (typeof report !== 'function' || document.title !== 'Session Confirmation' || title?.textContent !== 'Session Confirmation' ||
      dialog.querySelector('#alert-message')?.textContent !== 'Choose an option to record a private result.' ||
      primary?.textContent !== 'Confirm Choice' || dismiss?.textContent !== 'Dismiss Choice' ||
      !checkbox || checkbox.checked || label?.textContent.trim() !== 'Do Not Show This Message Again') return false

  let initialFocus = false
  let spaceDown = false
  let spaceReleased = false
  let checkedWithSpace = false
  let armedDismissal = false
  let dismissed = false
  const observeInitialFocus = () => {
    if (initialFocus || checkbox.checked || !document.hasFocus() || document.activeElement !== primary) return
    initialFocus = true
    report('confirmationInitialFocus')
  }
  const actualKey = event => event.isTrusted && !event.repeat && !event.isComposing &&
    !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey &&
    document.hasFocus() && event.target === document.activeElement
  document.addEventListener('focusin', observeInitialFocus, true)
  window.addEventListener('focus', observeInitialFocus, true)
  document.addEventListener('keydown', event => {
    spaceDown = false
    spaceReleased = false
    armedDismissal = false
    if (!initialFocus || !actualKey(event)) return
    spaceDown = event.target === checkbox && event.key === ' ' && !checkbox.checked
    armedDismissal = event.target === dismiss && event.key === 'Enter' && checkbox.checked && checkedWithSpace
  }, true)
  document.addEventListener('keyup', event => {
    spaceReleased = spaceDown && actualKey(event) && event.target === checkbox && event.key === ' '
    spaceDown = false
  }, true)
  document.addEventListener('change', event => {
    if (event.target !== checkbox) return
    if (!checkbox.checked) checkedWithSpace = false
    if (!event.isTrusted || !document.hasFocus() || !spaceReleased || !checkbox.checked || checkedWithSpace) return
    checkedWithSpace = true
    spaceReleased = false
    report('confirmationCheckboxCheckedWithSpace')
  }, true)
  document.addEventListener('click', event => {
    if (event.target !== dismiss || !event.isTrusted || event.detail !== 0 ||
        !document.hasFocus() || !armedDismissal || !checkbox.checked || dismissed) return
    dismissed = true
    report('confirmationDismissedWithReturn')
  }, true)
  observeInitialFocus()
  return true
}

const alertDocumentPrefix = 'data:text/html;charset=utf-8,'
function isFixtureAlert(url) {
  if (url.length > 64 * 1024 || !url.startsWith(alertDocumentPrefix)) return false
  try {
    return decodeURIComponent(url.slice(alertDocumentPrefix.length)).includes('<title>Session Confirmation</title>')
  } catch { return false }
}

export function observeOwnedConfirmationFocus(launcher, record) {
  const result = {
    confirmationInitialFocus: false,
    confirmationCheckboxCheckedWithSpace: false,
    confirmationDismissedWithReturn: false,
    confirmationLauncherFocusRestored: false,
    ownedAlertWindows: 0,
    observerFailed: false,
  }
  const context = launcher.context()
  const watch = async candidate => {
    if (candidate === launcher || candidate.context() !== context) return
    try { await candidate.waitForURL(url => isFixtureAlert(url.href), { timeout: 5000 }) }
    catch { return }
    result.ownedAlertWindows += 1
    if (result.ownedAlertWindows !== 1) return
    const cdp = await context.newCDPSession(candidate)
    const { frameTree } = await cdp.send('Page.getFrameTree')
    assert.ok(isFixtureAlert(frameTree.frame.url))
    const { executionContextId } = await cdp.send('Page.createIsolatedWorld', {
      frameId: frameTree.frame.id,
      worldName: 'tockteam-confirmation-keyboard-proof',
    })
    const name = 'tockteamConfirmationProofStep'
    await cdp.send('Runtime.enable')
    await cdp.send('Runtime.addBinding', { name, executionContextId })
    let next = 0
    let closed = false
    let restoring = false
    const reportReturnFocus = () => {
      if (restoring || !closed || !result.confirmationDismissedWithReturn || launcher.isClosed()) return
      restoring = true
      void launcher.waitForFunction(() => {
        const active = document.activeElement
        return document.hasFocus() && active?.matches('form[aria-label="Extension Form"] button[data-user-raycast-action]') &&
          (active.getAttribute('aria-label') ?? active.textContent.trim()) === 'Open Session Confirmation'
      }, undefined, { timeout: 4000 }).then(() => {
        result.confirmationLauncherFocusRestored = true
        record('confirmationLauncherFocusRestored')
      }, () => {
        result.observerFailed = true
      })
    }
    cdp.on('Runtime.bindingCalled', event => {
      const expected=confirmationSteps[next]
      if (!expected || event.executionContextId !== executionContextId || event.name !== name || event.payload !== expected) return
      result[expected] = true
      next += 1
      record(expected)
      reportReturnFocus()
    })
    candidate.once('close', () => {
      closed = true
      reportReturnFocus()
    })
    const { result: bound, exceptionDetails } = await cdp.send('Runtime.evaluate', {
      contextId: executionContextId,
      expression: '(' + installConfirmationKeyboardObserver.toString() + ')(' + JSON.stringify(name) + ')',
      returnByValue: true,
    })
    assert.equal(exceptionDetails, undefined)
    assert.equal(bound.value, true, 'The confirmation window has different controls or a prechecked preference')
  }
  context.on('page', candidate => {
    void watch(candidate).catch(() => { result.observerFailed = true })
  })
  return result
}
