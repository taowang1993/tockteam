import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { Script } from 'node:vm'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { USER_RAYCAST_TOAST_AFTER_RUN_MS, USER_RAYCAST_TOAST_VISIBLE_MS } from '../src/user-raycast-toast-contract.ts'
import { waitFor } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const extension = 'sdk-toast-proof'
const author = 'Fixture Author'
const installationId = hash('sha256', JSON.stringify([extension, author]))
const supportRelative = join('user-data', 'launcher', 'user-raycast-catalog', installationId, 'state', extension + '.support')
const view = { name: 'inspect', title: 'Inspect SDK Toast', mode: 'view' }
const retain = { name: 'retain', title: 'Complete SDK Toast', mode: 'no-view' }
const background = { name: 'background', title: 'Check Silent SDK Toast', mode: 'no-view' }
const labels = {
  ready: 'Toast Fixture Ready', show: 'Show Fixture Toast', update: 'Update Fixture Toast', rerender: 'Rerender Fixture View',
  rerendered: 'Toast View Rerendered', primary: 'Use Original Callback', secondary: 'Verify Secondary Callback',
  firstTitle: 'Preparing Café', firstMessage: 'Original Notification', updatedTitle: 'Updated Café', updatedMessage: 'Updated Notification',
  secondaryDone: 'Secondary Callback Verified', primaryDone: 'Original Callback Verified',
  failure: 'Show Failure Toast', failureTitle: 'Failure Fixture Toast', failureMessage: 'Dismiss This Notification',
  background: 'Check Background Toast', backgroundStarted: 'Background Toast Started',
  retainedTitle: 'Finished Work Toast', retainedAction: 'Finish Owned Toast',
}
const marks = {
  updating: 'update-ready', releaseUpdate: 'release-update', viewDone: 'view-callbacks.json',
  backgroundStarted: 'background-started', releaseBackground: 'release-background', backgroundDone: 'background-toast.json',
  retainedReady: 'retained-ready', retainedDone: 'retained-callback.json',
}
const results = { view: { primary: 1, secondary: 1, hidden: true }, background: { shown: true, updated: true, hidden: true },
  retained: { originalHandle: true, runFinished: true, hidden: true } }
const marker = 'Continue Owned Toast\n'
const json = value => JSON.stringify(value) + '\n'

function commandSource(command) {
  const prefix = `'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const api = require('@raycast/api')
const { environment, Toast, showToast } = api
const { setTimeout } = require('node:timers/promises')
global.fetch = () => { throw Error('Network prohibited in the Toast fixture') }
const labels = ${JSON.stringify(labels)}, marks = ${JSON.stringify(marks)}, results = ${JSON.stringify(results)}
const marker = ${JSON.stringify(marker)}
assert.equal(environment.extensionName, ${JSON.stringify(extension)})
assert.equal(environment.commandName, ${JSON.stringify(command.name)})
assert.equal(environment.commandMode, ${JSON.stringify(command.mode)})
assert.equal(environment.launchType, ${JSON.stringify(command === background ? 'background' : 'userInitiated')})
assert.deepEqual(Toast.Style, { Success: 'SUCCESS', Failure: 'FAILURE', Animated: 'ANIMATED' })
const support = environment.supportPath
assert.ok(path.isAbsolute(support) && support.endsWith(path.sep + ${JSON.stringify(supportRelative)}))
assert.equal(fs.realpathSync(support), support)
const info = fs.lstatSync(support)
assert.ok(info.isDirectory() && info.uid === process.getuid() && (info.mode & 0o077) === 0)
const write = (name, body) => fs.writeFileSync(path.join(support, name), body, { flag: 'wx', mode: 0o600 })
const record = (name, value) => write(name, JSON.stringify(value) + '\\n')
async function released(name) {
  const leaf = path.join(support, name), deadline = Date.now() + 20000
  while (!fs.existsSync(leaf) || fs.lstatSync(leaf).size !== Buffer.byteLength(marker)) {
    assert.ok(Date.now() < deadline, 'Timed out waiting for the owned Toast fixture')
    await setTimeout(40)
  }
  assert.equal(fs.realpathSync(leaf), leaf)
  assert.equal(fs.readFileSync(leaf, 'utf8'), marker)
}
`
  if (command === background) return prefix + `
exports.default = async () => {
  write(marks.backgroundStarted, marker)
  await released(marks.releaseBackground)
  const toast = await showToast({ title: 'Suppressed Fixture Toast', style: Toast.Style.Animated,
    primaryAction: { title: 'Suppressed Callback', onAction: () => { throw Error('Background Toast action was invoked') } } })
  assert.ok(toast instanceof Toast)
  toast.title = 'Updated Suppressed Toast'
  toast.style = Toast.Style.Failure
  assert.equal(toast.title, 'Updated Suppressed Toast')
  assert.equal(toast.style, Toast.Style.Failure)
  await toast.hide()
  record(marks.backgroundDone, results.background)
}
`
  if (command === retain) return prefix + `
let runFinished = false
exports.default = async () => {
  const toast = await showToast({ title: labels.retainedTitle, style: Toast.Style.Animated,
    primaryAction: { title: labels.retainedAction, onAction: async current => {
      assert.ok(runFinished, 'This callback must follow the original run')
      assert.equal(current, toast)
      await current.hide()
      record(marks.retainedDone, results.retained)
    } } })
  assert.ok(toast instanceof Toast)
  write(marks.retainedReady, marker)
  runFinished = true
}
`
  return prefix + `
const React = require('react')
const { Action, ActionPanel, Detail, LaunchType, launchCommand } = api
const h = React.createElement
exports.default = function InspectToast() {
  const [heading, setHeading] = React.useState(labels.ready)
  const state = React.useRef({ toast: null, primary: 0, secondary: 0 }).current
  const exact = current => {
    assert.equal(current, state.toast)
    assert.equal(current.title, labels.updatedTitle)
    assert.equal(current.message, labels.updatedMessage)
    assert.equal(current.style, Toast.Style.Success)
  }
  const show = async () => {
    assert.equal(state.toast, null)
    state.toast = await showToast({ title: labels.firstTitle, message: labels.firstMessage, style: Toast.Style.Animated,
      primaryAction: { title: labels.primary, onAction: async current => {
        exact(current)
        assert.equal(state.secondary, 1)
        assert.equal(++state.primary, 1)
        await current.hide()
        record(marks.viewDone, { primary: state.primary, secondary: state.secondary, hidden: true })
        setHeading(labels.primaryDone)
      } },
      secondaryAction: { title: labels.secondary, onAction: current => {
        exact(current)
        assert.equal(++state.secondary, 1)
        setHeading(labels.secondaryDone)
      } } })
    assert.ok(state.toast instanceof Toast)
  }
  const update = async () => {
    assert.ok(state.toast instanceof Toast)
    write(marks.updating, marker)
    await released(marks.releaseUpdate)
    state.toast.title = labels.updatedTitle
    state.toast.message = labels.updatedMessage
    state.toast.style = Toast.Style.Success
  }
  const showFailure = async () => {
    const failure = await showToast(Toast.Style.Failure, labels.failureTitle, labels.failureMessage)
    assert.ok(failure instanceof Toast)
    assert.equal(failure.style, Toast.Style.Failure)
  }
  const startBackground = async () => {
    await launchCommand({ name: ${JSON.stringify(background.name)}, type: LaunchType.Background })
    setHeading(labels.backgroundStarted)
  }
  const actions = [[labels.show, show], [labels.update, update], [labels.rerender, () => setHeading(labels.rerendered)],
    [labels.failure, showFailure], [labels.background, startBackground]]
  return h(Detail, { markdown: '# ' + heading, actions: h(ActionPanel, null,
    ...actions.map(([title, onAction]) => h(Action, { key: title, title, onAction }))) })
}
`
}

function assertPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0, path)
  assert.equal(realpathSync(path), path)
}

export async function prepareSdkToastProof(fixture, userData) {
  assert.equal(userData, join(dirname(fixture), 'user-data'))
  for (const path of [dirname(fixture), fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [])
  assert.ok(readdirSync(userData).every(name => name === 'skins.json'), 'Toast proof requires a fresh private profile')
  const launcher = join(userData, 'launcher')
  mkdirSync(launcher, { mode: 0o700 })
  const write = (name, data) => writeFileSync(join(fixture, name), data, { mode: 0o600, flag: 'wx' })
  const commands = [view, retain, background]
  write('package.json', JSON.stringify({ name: extension, title: view.title, author, commands }))
  for (const command of commands) {
    const source = commandSource(command)
    new Script(source, { filename: command.name + '.js' })
    write(command.name + '.js', source)
  }
  const catalog = new UserRaycastInstallCatalog({ root: join(launcher, 'user-raycast-catalog'), legacyRoot: join(launcher, 'user-raycast-install') })
  const candidate = await catalog.prepare(fixture, view.name)
  assert.equal(candidate.extensionId, extension)
  const { id, install } = await catalog.approve(candidate.digest)
  assert.equal(id, installationId)
  install.enable()
  const support = join(dirname(install.statePath(extension)), extension + '.support')
  assert.equal(support, join(dirname(fixture), supportRelative))
  assert.equal(existsSync(support), false)
  return { install, fixture, support, identity: { id, extensionId: extension, digest: candidate.digest,
    commands: commands.map(command => command.name), sourceSeal: fingerprintMacBundle(fixture) } }
}

async function witness(support, name, body) {
  const path = join(support, name), bytes = Buffer.byteLength(body)
  await waitFor(() => existsSync(path) && lstatSync(path).size === bytes, Boolean, 12000)
  assert.equal(realpathSync(path), path)
  const seal = fingerprintMacBundleFile(path)
  assert.deepEqual(seal, { bytes, sha256: hash('sha256', body) })
  assert.equal(readFileSync(path, 'utf8'), body)
  return seal
}

async function openSdkToastCommand(page, fixtures, activeChildren, command) {
  assert.deepEqual(activeChildren(), [])
  const search = page.locator('#launcher-search')
  await search.fill(command.title)
  await page.locator(`[data-result-id="user-raycast:${fixtures.identity.id}:${command.name}"][aria-selected="true"]`).waitFor()
  await search.press('Enter')
  const [child] = await waitFor(activeChildren, rows => rows.length === 1, 15000)
  return child
}

export async function runSdkToastProof(page, { fixtures, phase, shot, activeChildren }) {
  const search = page.locator('#launcher-search')
  const detail = page.getByRole('region', { name: 'Extension Detail', exact: true })
  const region = page.getByRole('region', { name: 'Extension Notifications', exact: true })
  const cards = page.locator('[data-toast-id]')
  const button = name => detail.getByRole('button', { name, exact: true })
  const heading = name => detail.getByRole('heading', { name, exact: true })
  const action = name => region.getByRole('button', { name, exact: true })
  const press = async control => {
    await control.and(page.locator(':enabled')).waitFor()
    await control.press('Enter')
  }
  const open = command => openSdkToastCommand(page, fixtures, activeChildren, command)
  const note = async (style, title, message) => {
    const card = region.locator(`[data-toast-style="${style}"]`)
    await card.getByText(title, { exact: true }).waitFor()
    if (message) await card.getByText(message, { exact: true }).waitFor()
    assert.equal(await cards.count(), 1)
    return card
  }
  const read = (name, body = marker) => witness(fixtures.support, name, body)
  const release = name => {
    assertPrivateDirectory(fixtures.support)
    writeFileSync(join(fixtures.support, name), marker, { mode: 0o600, flag: 'wx' })
  }
  const idle = () => waitFor(activeChildren, rows => rows.length === 0, 15000)

  phase('sdk-toast-show')
  const foreground = await open(view)
  await heading(labels.ready).waitFor()
  await button(labels.show).click()
  const first = await note('animated', labels.firstTitle, labels.firstMessage)
  const card = await first.elementHandle()
  const primary = action(labels.primary)
  const original = await primary.elementHandle()
  await shot('packaged-sdk-toast-animated.png')

  phase('sdk-toast-update-and-actions')
  await button(labels.update).click()
  await read(marks.updating)
  await primary.focus()
  assert.equal(await original.evaluate(element => document.activeElement === element), true)
  release(marks.releaseUpdate)
  await note('success', labels.updatedTitle, labels.updatedMessage)
  assert.equal(await card.evaluate(element => element.isConnected && element.dataset.toastStyle === 'success'), true)
  assert.equal(await original.evaluate(element => element.isConnected && document.activeElement === element), true)
  await shot('packaged-sdk-toast-updated.png')
  await button(labels.rerender).click()
  await heading(labels.rerendered).waitFor()
  assert.deepEqual(activeChildren(), [foreground])
  await press(action(labels.secondary))
  await heading(labels.secondaryDone).waitFor()
  await press(primary)
  await heading(labels.primaryDone).waitFor()
  await cards.waitFor({ state: 'detached' })
  assert.equal(await original.evaluate(element => !element.isConnected && element.disabled), true)
  const viewReceipt = await read(marks.viewDone, json(results.view))

  phase('sdk-toast-dismiss')
  await button(labels.failure).click()
  await note('failure', labels.failureTitle, labels.failureMessage)
  await shot('packaged-sdk-toast-failure.png')
  await action('Dismiss Notification').click()
  await cards.waitFor({ state: 'detached' })
  await heading(labels.primaryDone).waitFor()

  phase('sdk-toast-background-suppression')
  const observer = await page.evaluateHandle(() => {
    let additions = 0
    const count = records => {
      for (const entry of records) for (const node of entry.addedNodes) if (node instanceof Element) {
        additions += Number(node.matches('[data-toast-id]')) + node.querySelectorAll('[data-toast-id]').length
      }
    }
    const watch = new MutationObserver(count)
    watch.observe(document.body, { subtree: true, childList: true })
    return { stop: () => { count(watch.takeRecords()); watch.disconnect(); return additions } }
  })
  let other, backgroundReceipt, renderedBackgroundToasts
  try {
    await button(labels.background).click()
    await heading(labels.backgroundStarted).waitFor()
    await read(marks.backgroundStarted)
    const running = await waitFor(activeChildren, rows => rows.length === 2 && rows.includes(foreground), 15000)
    other = running.find(child => child !== foreground)
    release(marks.releaseBackground)
    backgroundReceipt = await read(marks.backgroundDone, json(results.background))
    await waitFor(activeChildren, rows => rows.length === 1 && rows[0] === foreground, 15000)
  } finally {
    renderedBackgroundToasts = await observer.evaluate(value => value.stop())
    await observer.dispose()
  }
  assert.equal(renderedBackgroundToasts, 0)
  assert.equal(await cards.count(), 0)
  await shot('packaged-sdk-toast-background.png')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await idle()

  phase('sdk-toast-completed-no-view')
  const retained = await open(retain)
  await note('animated', labels.retainedTitle)
  await read(marks.retainedReady)
  await page.getByText('Command Complete', { exact: true }).waitFor()
  assert.deepEqual(activeChildren(), [retained])
  assert.equal(existsSync(join(fixtures.support, marks.retainedDone)), false)
  await shot('packaged-sdk-toast-retained.png')
  await press(action(labels.retainedAction))
  const retainedReceipt = await read(marks.retainedDone, json(results.retained))
  await cards.waitFor({ state: 'detached' })
  await idle()
  await search.waitFor()
  assert.deepEqual(fingerprintMacBundle(fixtures.fixture), fixtures.identity.sourceSeal)
  assert.equal(new Set([foreground, other, retained]).size, 3)
  return { children: [foreground, other, retained], styles: ['animated', 'success', 'failure'],
    keptCardAndFocusOnUpdate: true, hidOriginalHandle: true, dismissedFailure: true, completedNoViewRetired: true,
    renderedBackgroundToasts, viewReceipt, backgroundReceipt, retainedReceipt }
}

export async function runSdkToastExpiryProof(page, { fixtures, phase, shot, activeChildren }) {
  const search = page.locator('#launcher-search')
  const detail = page.getByRole('region', { name: 'Extension Detail', exact: true })
  const ready = detail.getByRole('heading', { name: labels.ready, exact: true })
  const trigger = detail.getByRole('button', { name: labels.failure, exact: true })
  const region = page.getByRole('region', { name: 'Extension Notifications', exact: true })
  const cards = page.locator('[data-toast-id]')
  const idle = () => waitFor(activeChildren, rows => rows.length === 0, 15000)
  const toleranceMs = 250

  phase('sdk-toast-expiry-view-focus')
  const foreground = await openSdkToastCommand(page, fixtures, activeChildren, view)
  await ready.waitFor()
  await trigger.and(page.locator(':enabled')).waitFor()
  const requestedAt = performance.now()
  await trigger.press('Enter')
  const failure = region.locator('[data-toast-style="failure"]')
  await failure.getByText(labels.failureTitle, { exact: true }).waitFor()
  assert.equal(await cards.count(), 1)
  const dismiss = await failure.getByRole('button', { name: 'Dismiss Notification', exact: true }).elementHandle()
  await dismiss.focus()
  const focusedAt = performance.now()
  const beforeFocusMs = focusedAt - requestedAt
  assert.ok(beforeFocusMs < USER_RAYCAST_TOAST_VISIBLE_MS / 2, 'Acquire DOM focus before half the visible dwell')
  assert.equal(await dismiss.evaluate(button => button === document.activeElement && !document.hidden), true)
  await delay(USER_RAYCAST_TOAST_VISIBLE_MS + toleranceMs)
  await shot('packaged-sdk-toast-expiry-view-paused.png')
  assert.equal(await dismiss.evaluate(button => button.isConnected && button === document.activeElement && !button.disabled), true)
  const focusedMs = performance.now() - focusedAt

  phase('sdk-toast-expiry-view-resume')
  const releasingAt = performance.now()
  await trigger.focus()
  await failure.waitFor({ state: 'detached' })
  const afterBlurMs = performance.now() - releasingAt
  assert.ok(afterBlurMs >= USER_RAYCAST_TOAST_VISIBLE_MS - beforeFocusMs - toleranceMs, 'The visible dwell must pause while the Toast owns focus')
  assert.equal(await dismiss.evaluate(button => !button.isConnected && button.disabled), true)
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true)
  assert.equal(await cards.count(), 0)
  assert.deepEqual(activeChildren(), [foreground])
  await ready.waitFor()
  await shot('packaged-sdk-toast-expiry-view-cleared.png')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await search.waitFor()
  await idle()

  phase('sdk-toast-expiry-completed-no-view')
  const openingAt = performance.now()
  const retained = await openSdkToastCommand(page, fixtures, activeChildren, retain)
  const animated = region.locator('[data-toast-style="animated"]')
  await animated.getByText(labels.retainedTitle, { exact: true }).waitFor()
  const retainedReady = await witness(fixtures.support, marks.retainedReady, marker)
  await page.getByText('Command Complete', { exact: true }).waitFor()
  const completedAt = performance.now()
  const beforeCompletionMs = completedAt - openingAt
  assert.ok(beforeCompletionMs < USER_RAYCAST_TOAST_AFTER_RUN_MS / 2, 'Observe Command Complete with time left on the Host deadline')
  assert.deepEqual(activeChildren(), [retained])
  assert.equal(await cards.count(), 1)
  const retainedAction = await animated.getByRole('button', { name: labels.retainedAction, exact: true }).elementHandle()
  await retainedAction.focus()
  await shot('packaged-sdk-toast-expiry-completed-pending.png')
  assert.equal(await retainedAction.evaluate(button => button === document.activeElement && !button.disabled), true)
  await animated.waitFor({ state: 'detached', timeout: USER_RAYCAST_TOAST_AFTER_RUN_MS + USER_RAYCAST_TOAST_VISIBLE_MS })
  const afterCompletionMs = performance.now() - completedAt
  assert.ok(afterCompletionMs >= USER_RAYCAST_TOAST_AFTER_RUN_MS - beforeCompletionMs - toleranceMs, 'The original no-view Toast remains until the Host deadline')
  assert.equal(await retainedAction.evaluate(button => !button.isConnected && button.disabled), true)
  await idle()
  await search.waitFor()
  assert.equal(await cards.count(), 0)
  assert.equal(existsSync(join(fixtures.support, marks.retainedDone)), false)
  await shot('packaged-sdk-toast-expiry-completed-retired.png')
  assert.deepEqual(fingerprintMacBundle(fixtures.fixture), fixtures.identity.sourceSeal)
  assert.notEqual(foreground, retained)
  return { children: [foreground, retained], retainedReady, viewStayedActive: true, noViewRetiredWithoutAction: true,
    viewExpiry: { beforeFocusMs, focusedMs, afterBlurMs }, noViewExpiry: { beforeCompletionMs, afterCompletionMs } }
}
