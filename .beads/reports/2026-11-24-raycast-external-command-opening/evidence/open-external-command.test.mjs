import test from 'node:test'
import assert from 'node:assert/strict'
import * as driver from './open-external-command.mjs'

class Locator {
  constructor(page, selector, rows = undefined) { this.page = page; this.selector = selector; this.rows = rows }
  async fill(value) { this.page.fillCount += 1; this.page.query = value; this.page.searchElement.value = value; this.page.searchElement.ownerDocument.activeElement = this.page.searchElement; this.page.focused = true }
  async press(key) {
    this.page.keys.push(key)
    if (key === 'ArrowDown') this.page.advanceSelection()
    if (key === 'Enter') await this.page.activate()
  }
  async evaluateAll(fn) {
    if (this.selector === 'button[role="option"]') return fn(this.page.resetOnSecondRead && this.page.searchReadCount === 1 ? [] : this.page.rows)
    if (this.selector === 'dialog[open]') return fn(this.page.dialogs)
    return fn([])
  }
  async evaluate(fn) {
    if (this.selector === '#launcher-search') {
      this.page.searchReadCount += 1
      if (this.page.resetOnSecondRead && this.page.searchReadCount === 2) {
        this.page.searchElement.value = ''
        this.page.searchElement.ownerDocument.activeElement = this.page.resetRemainsFocused ? this.page.searchElement : null
        this.page.query = ''
      }
      return fn(this.page.searchElement)
    }
    return fn({})
  }
  async count() {
    if (this.selector === '[data-item-id="read-external-selected-text"]') return this.page.viewOpen ? 1 : 0
    if (this.selector === 'dialog[open]') return this.page.dialogs.length
    return 0
  }
  locator(selector) { return new Locator(this.page, selector) }
  getByRole(role, options) {
    return {
      click: async () => {
        this.page.clickedReview = { role, ...options }
        this.page.dialogs = []
        this.page.viewOpen = true
      },
    }
  }
  async waitFor() {
    if (this.selector === '[data-item-id="read-external-selected-text"]' && !this.page.viewOpen) throw new Error('not visible')
  }
}

function row({ selected = false, title = 'Show External Effects Proof', id = 'user-raycast:owned:show', source = 'User Extensions', marker = id } = {}) {
  const strong = { innerText: title, hidden: false, getClientRects: () => [1], closest: () => null,
    ownerDocument: { defaultView: { getComputedStyle: () => ({ visibility: 'visible' }) } } }
  const markerNode = { dataset: { launcherResultSource: source, launcherResultMarker: marker } }
  return { dataset: { resultId: id }, title, hidden: false, selected,
    getAttribute(name) { return name === 'aria-selected' && this.selected ? 'true' : null },
    getClientRects: () => [1], closest: () => null,
    ownerDocument: { defaultView: { getComputedStyle: () => ({ visibility: 'visible' }) } },
    querySelectorAll: selector => selector === 'strong' ? [strong] : [],
    querySelector: selector => selector === '[data-launcher-result-marker]' ? markerNode : null }
}

class FakePage {
  constructor({ selected = false, unrelated = false, review = false, resetOnSecondRead = false, resetRemainsFocused = true } = {}) {
    this.query = ''
    this.focused = false
    this.keys = []
    this.viewOpen = false
    this.dialogs = []
    this.clickedReview = null
    this.searchElement = { value: '', ownerDocument: { activeElement: null } }
    this.rows = [row({ selected })]
    if (unrelated) this.rows.unshift(row({ selected: !selected, title: 'Other Command', id: 'user-raycast:other:show', marker: 'user-raycast:other:show' }))
    this.pendingReview = review
    this.resetOnSecondRead = resetOnSecondRead
    this.resetRemainsFocused = resetRemainsFocused
    this.searchReadCount = 0
    this.fillCount = 0
  }
  locator(selector) { return new Locator(this, selector) }
  getByRole(role, options) { return new Locator(this, 'dialog[open]').getByRole(role, options) }
  async activate() {
    const exact = this.rows.find(candidate => candidate.dataset.resultId === 'user-raycast:owned:show')
    if (!exact?.selected) return
    if (this.pendingReview) { this.dialogs = [reviewDialog()]; this.pendingReview = false }
    else this.viewOpen = true
  }
  advanceSelection() {
    const target = this.rows.find(candidate => candidate.dataset.resultId === 'user-raycast:owned:show')
    if (target) { for (const candidate of this.rows) candidate.selected = false; target.selected = true }
  }
}

function reviewDialog({ title = 'Show External Effects Proof', message = 'Review this command before running it.', label = 'Open Command' } = {}) {
  const heading = { id: 'launcher-command-shortcut-heading', textContent: title }
  const status = { textContent: message, hidden: false, getClientRects: () => [1], closest: () => null,
    ownerDocument: { defaultView: { getComputedStyle: () => ({ visibility: 'visible' }) } } }
  const button = { textContent: label, hidden: false, disabled: false, getClientRects: () => [1], closest: () => null,
    ownerDocument: { defaultView: { getComputedStyle: () => ({ visibility: 'visible' }) } } }
  return { hidden: false, getClientRects: () => [1], closest: () => null, ownerDocument: { defaultView: { getComputedStyle: () => ({ visibility: 'visible' }) } }, getAttribute: name => name === 'aria-labelledby' ? 'launcher-command-shortcut-heading' : null,
    matches: selector => selector === 'dialog[data-launcher-command-shortcut="true"][open]',
    querySelector: selector => selector === '#launcher-command-shortcut-heading' ? heading : null,
    querySelectorAll: selector => selector === '[role="status"][aria-live="polite"]' ? [status] : selector === 'button[data-command-shortcut-run="true"]' ? [button] : [] }
}

test('driver exports bounded launcher discovery and ordinary command opening', () => {
  assert.equal(typeof driver?.waitForExternalLauncherPage, 'function', 'driver must export waitForExternalLauncherPage')
  assert.equal(typeof driver?.openExternalCommand, 'function', 'driver must export openExternalCommand')
})

test('waitForExternalLauncherPage accepts synchronous Playwright page arrays and waits for the exact launcher path', async () => {
  let reads = 0
  const launcherUrl = 'file:///Applications/TockTeam.app/Contents/Resources/app.asar/dist/launcher.html'
  const target = { url: () => launcherUrl }
  const connected = { contexts: () => [{ pages: () => (++reads === 1 ? [] : [{ url: () => 'file:///other.html' }, target]) }] }
  assert.equal(await driver.waitForExternalLauncherPage(connected, { launcherUrl, timeoutMs: 250, pollMs: 1 }), target)
  assert.ok(reads >= 2)
})

test('launcher discovery refuses another app copy, HTTP pages, and duplicate exact pages', async () => {
  const launcherUrl = 'file:///Applications/TockTeam.app/Contents/Resources/app.asar/dist/launcher.html'
  const otherCopy = 'file:///private/tmp/Other.app/Contents/Resources/app.asar/dist/launcher.html'
  const contexts = pages => ({ contexts: () => [{ pages: () => pages }] })
  await assert.rejects(driver.waitForExternalLauncherPage(contexts([{ url: () => otherCopy }]), { launcherUrl, timeoutMs: 20, pollMs: 1 }), /Timed out/u)
  await assert.rejects(driver.waitForExternalLauncherPage(contexts([{ url: () => 'http://127.0.0.1:9222/dist/launcher.html' }]), { launcherUrl, timeoutMs: 20, pollMs: 1 }), /Timed out/u)
  await assert.rejects(driver.waitForExternalLauncherPage(contexts([{ url: () => launcherUrl }, { url: () => launcherUrl }]), { launcherUrl, timeoutMs: 50, pollMs: 1 }), /Expected one launcher page, found 2/u)
})

test('openExternalCommand selects the exact row before one Enter and opens its view without running an action', async () => {
  const page = new FakePage({ selected: true, unrelated: true })
  const result = await driver.openExternalCommand(page, { installationId: 'owned', timeoutMs: 100 })
  assert.equal(result.commandViewOpened, true)
  assert.equal(result.reviewOpened, false)
  assert.equal(result.enterCount, 1)
  assert.equal(page.keys.at(-1), 'Enter')
  assert.equal(page.keys.filter(key => key === 'Enter').length, 1)
  assert.equal(page.viewOpen, true)
  assert.equal(result.actionInvoked, false)
  assert.equal(result.searchResetRepairs, 0)
})

test('openExternalCommand moves selection to the exact row and verifies the ordinary command review before opening', async () => {
  const page = new FakePage({ unrelated: true, review: true })
  const result = await driver.openExternalCommand(page, { installationId: 'owned', timeoutMs: 100 })
  assert.equal(result.selectionArrowPresses, 1)
  assert.equal(result.reviewOpened, true)
  assert.deepEqual(page.clickedReview, { role: 'button', name: 'Open Command', exact: true })
  assert.equal(result.commandViewOpened, true)
  assert.equal(result.enterCount, 1)
  assert.equal(result.actionInvoked, false)
  assert.equal(result.searchResetRepairs, 0)
})

test('openExternalCommand repairs one observed focused search reset with no open dialogs', async () => {
  const page = new FakePage({ selected: true, resetOnSecondRead: true }); page.debug = true
  const result = await driver.openExternalCommand(page, { installationId: 'owned', timeoutMs: 300, pollMs: 1 })
  assert.equal(result.searchResetRepairs, 1)
  assert.equal(page.fillCount, 2)
  assert.equal(result.enterCount, 1)
  assert.equal(result.commandViewOpened, true)
})

test('openExternalCommand does not repair a cleared search after focus is lost', async () => {
  const page = new FakePage({ selected: true, resetOnSecondRead: true, resetRemainsFocused: false })
  await assert.rejects(driver.openExternalCommand(page, { installationId: 'owned', timeoutMs: 35, pollMs: 1 }), /Timed out waiting/u)
  assert.equal(page.fillCount, 1)
  assert.equal(page.keys.includes('Enter'), false)
})

test('openExternalCommand refuses a result with an unexpected source or marker before Enter', async () => {
  const page = new FakePage()
  page.rows[0] = row({ selected: true, source: 'Other Source' })
  await assert.rejects(driver.openExternalCommand(page, { installationId: 'owned', timeoutMs: 100 }), /exact visible title\/source\/marker/u)
  assert.equal(page.keys.includes('Enter'), false)
})

test('openExternalCommand refuses an unrecognized review dialog without clicking through', async () => {
  const page = new FakePage({ review: true })
  page.pendingReview = true
  page.activate = async function () { this.dialogs = [reviewDialog({ message: 'Different prompt' })] }
  await assert.rejects(driver.openExternalCommand(page, { installationId: 'owned', timeoutMs: 100 }), /unexpected dialog/u)
  assert.equal(page.clickedReview, null)
})

test('launcher discovery propagates page enumeration errors instead of swallowing them', async () => {
  const error = new Error('page enumeration failed')
  await assert.rejects(driver.waitForExternalLauncherPage({ contexts() { throw error } }, { launcherUrl: 'file:///Applications/TockTeam.app/Contents/Resources/app.asar/dist/launcher.html', timeoutMs: 50 }), error)
})
