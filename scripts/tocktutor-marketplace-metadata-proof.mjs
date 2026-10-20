import { fileURLToPath } from 'node:url'

const marketplacePlugin = fileURLToPath(new URL('../plugins/plugin-marketplace/src/client/plugin.tsx', import.meta.url))
const marketplaceMessages = fileURLToPath(new URL('../plugins/plugin-marketplace/src/client/i18n.ts', import.meta.url))
const desktopOnboarding = fileURLToPath(new URL('../src/desktop-onboarding.ts', import.meta.url))

// The real Marketplace apply() registers the component through its settings slot.
// Bridge data is disposable and local; only the two stats requests are deferred.
export const marketplaceMetadataFixture = `
import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { apply } from ${JSON.stringify(marketplacePlugin)}
import { MARKETPLACE_MESSAGES } from ${JSON.stringify(marketplaceMessages)}
import { installDesktopOnboarding } from ${JSON.stringify(desktopOnboarding)}

const deferred = () => {
  let resolve
  const promise = new Promise(done => { resolve = done })
  return { promise, resolve }
}
const firstStats = deferred()
const secondStats = deferred()
const disposalRefresh = deferred()
const plugin = (id, title) => ({
  category: 'plugins',
  currentCommit: null,
  description: title + ' metadata fixture',
  enabled: false,
  id,
  installed: false,
  latestCommit: null,
  mechanism: 'bundle',
  protected: false,
  pushedAt: null,
  repository: 'example/' + id,
  runtimeRisk: 'profile-bundle',
  stats: null,
  tags: [],
  title,
  trust: 'community',
  updateAvailable: false,
  url: 'https://github.com/example/' + id,
})
const pluginOne = plugin('plugin-one', 'Plugin One')
const pluginTwo = plugin('plugin-two', 'Plugin Two')
let currentSnapshot = {
  auth: { detail: 'ready', status: 'ready' },
  busy: false,
  catalog: [pluginOne, pluginTwo],
  catalogGeneratedAt: null,
  error: null,
  installed: [],
  lastAction: null,
  lifecycle: { candidate: null, current: { profile: 'desktop', state: 'live' }, previous: null },
  plan: null,
  preview: null,
  sourceLocks: [],
  undoAvailable: false,
}
const proof = {
  dispatches: [],
  initialRefreshCompleted: false,
  refreshCalls: 0,
  disposalRefreshSettled: false,
  disposed: false,
  slotName: null,
  slotId: null,
  slotUnregisterCount: 0,
  localeRegisterCount: 0,
  localeUnregisterCount: 0,
  component: null,
  props: null,
  finishStats(pluginId) {
    const stats = { forks: 1, language: 'TypeScript', license: 'MIT', openIssues: 2, stars: 3, updatedAt: null }
    currentSnapshot = {
      ...currentSnapshot,
      catalog: currentSnapshot.catalog.map(entry => entry.id === pluginId ? { ...entry, stats } : entry),
    }
    if (pluginId === pluginOne.id) firstStats.resolve(currentSnapshot)
    else if (pluginId === pluginTwo.id) secondStats.resolve(currentSnapshot)
    else throw new Error('Unknown fixture plugin: ' + pluginId)
  },
  resolveDisposalRefresh() { disposalRefresh.resolve(currentSnapshot) },
}
Object.defineProperty(window, '__proof', { configurable: false, value: proof })

const workspaceChoice = deferred()
const onboarding = {
  chooseCalls: 0,
  chooserSettled: false,
  completeCalls: 0,
  credentialsDescribeCalls: 0,
  credentialsWriteCalls: 0,
  disposed: false,
  openPathsCalls: 0,
  openedPaths: [],
  start() {
    if (this.disposeSetup) throw new Error('Onboarding fixture already started.')
    this.disposeSetup = installDesktopOnboarding({
      bridge: {
        onboarding: {
          status: async () => false,
          complete: async () => { this.completeCalls += 1 },
        },
        chooseWorkspace: async () => {
          this.chooseCalls += 1
          const paths = await workspaceChoice.promise
          this.chooserSettled = true
          return paths
        },
      },
      credentials: {
        describe: async () => {
          this.credentialsDescribeCalls += 1
          return { ok: true, value: { OPENROUTER_API_KEY: { configured: true, writable: false } } }
        },
        set: async () => { this.credentialsWriteCalls += 1; throw new Error('Credential writes are disabled in this browser fixture.') },
      },
      openPaths: async paths => {
        this.openPathsCalls += 1
        this.openedPaths.push(...paths)
      },
    })
    return true
  },
  dispose() {
    if (!this.disposeSetup || this.disposed) return
    this.disposeSetup()
    this.disposed = true
    this.disposeSetup = null
  },
  resolveWorkspace(paths) { workspaceChoice.resolve(paths) },
}
proof.onboarding = onboarding

const bridge = {
  getInfo: async () => ({ preview: null }),
  pluginMarketplace: {
    getSnapshot: async () => currentSnapshot,
    dispatch: async command => {
      proof.dispatches.push({ ...command })
      if (command.type === 'load-repository-stats' && command.pluginId === pluginOne.id) return await firstStats.promise
      if (command.type === 'load-repository-stats' && command.pluginId === pluginTwo.id) return await secondStats.promise
      if (command.type === 'refresh') {
        proof.refreshCalls += 1
        if (proof.refreshCalls === 1) {
          proof.initialRefreshCompleted = true
          return currentSnapshot
        }
        return await disposalRefresh.promise.then(snapshot => {
          proof.disposalRefreshSettled = true
          return snapshot
        })
      }
      return currentSnapshot
    },
  },
}
window.dshDesktop = bridge

const translate = (key, params = {}) => {
  const message = MARKETPLACE_MESSAGES.en[key] ?? key
  return message.replace(/\\{([^}]+)\\}/gu, (match, name) => String(params[name] ?? match))
}
const locale = {
  bind: () => translate,
  getSnapshot: () => ({ active: 'en', revision: 0 }),
  register: () => {
    proof.localeRegisterCount += 1
    return () => { proof.localeUnregisterCount += 1 }
  },
  subscribe: () => () => undefined,
}
const effectCleanups = []
const slotCleanups = []
const slots = {
  inject(name, register) {
    if (name !== 'settings.plugins.tab') throw new Error('Unexpected Marketplace slot injection: ' + name)
    const cleanup = register()
    if (typeof cleanup === 'function') slotCleanups.push(cleanup)
  },
  register(options, component) {
    proof.slotName = options.name
    proof.slotId = options.id
    proof.component = component
    proof.props = options.inject()
    return () => { proof.slotUnregisterCount += 1 }
  },
}
apply({
  effect: effect => {
    const cleanup = effect()
    if (typeof cleanup === 'function') effectCleanups.push(cleanup)
  },
  get: name => name === 'locale' ? locale : name === 'slots' ? slots : undefined,
})
if (typeof proof.component !== 'function') throw new Error('Marketplace apply() did not register its settings slot component.')
const root = createRoot(document.querySelector('main'))
root.render(createElement(proof.component, proof.props))
proof.dispose = () => {
  if (proof.disposed) return
  root.unmount()
  for (const cleanup of [...slotCleanups, ...effectCleanups].reverse()) cleanup()
  proof.disposed = true
}
`

export function marketplaceMetadataProgram(screenshotPath, onboardingScreenshotPath) {
  return `async page => {
    const pageErrors = [], consoleErrors = [], consoleWarnings = [], requests = [], failedRequests = []
    page.on('pageerror', error => pageErrors.push(error.message))
    page.on('console', message => {
      if (message.type() === 'error') consoleErrors.push(message.text())
      if (message.type() === 'warning') consoleWarnings.push(message.text())
    })
    page.on('request', request => requests.push(request.url()))
    page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText ?? null }))
    const inspectVisual = selector => page.evaluate(selector => {
      const element = document.querySelector(selector)
      if (!element) return null
      const style = getComputedStyle(element)
      const rect = element.getBoundingClientRect()
      const channels = value => {
        const values = value.match(/[0-9.]+/gu)?.map(Number) ?? []
        if ((values.length !== 3 && values.length !== 4) || (values.length === 4 && values[3] !== 1)) return null
        return values.slice(0, 3)
      }
      const luminance = color => {
        if (!color) return null
        const linear = color.map(value => {
          const channel = value / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
      }
      const foregroundLuminance = luminance(channels(style.color))
      const backgroundLuminance = luminance(channels(style.backgroundColor))
      const contrastRatio = foregroundLuminance === null || backgroundLuminance === null
        ? null
        : (Math.max(foregroundLuminance, backgroundLuminance) + 0.05) / (Math.min(foregroundLuminance, backgroundLuminance) + 0.05)
      return {
        text: (element.innerText ?? element.textContent ?? '').trim(),
        visible: rect.width > 0 && rect.height > 0 && style.display !== 'none' && style.visibility !== 'hidden',
        foreground: style.color,
        background: style.backgroundColor,
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        contrastRatio,
      }
    }, selector)
    const readability = (facts, expectedLabel, bodyFontFamily) => {
      const checks = {
        visible: facts?.visible === true,
        label: typeof facts?.text === 'string' && facts.text.includes(expectedLabel),
        bodyUsesSansFont: bodyFontFamily.includes('sans-serif'),
        labelUsesSansFont: facts?.fontFamily?.includes('sans-serif') === true,
        contrastAtLeast4_5: typeof facts?.contrastRatio === 'number' && facts.contrastRatio >= 4.5,
      }
      return { facts, bodyFontFamily, checks, passed: Object.values(checks).every(Boolean) }
    }
    await page.addInitScript(() => {
      const errors = [], warnings = []
      Object.defineProperty(window, '__marketplaceRuntimeErrors', { configurable: false, value: errors })
      Object.defineProperty(window, '__marketplaceRuntimeWarnings', { configurable: false, value: warnings })
      addEventListener('error', event => errors.push({ type: 'error', message: event.message, source: event.filename, line: event.lineno }))
      addEventListener('unhandledrejection', event => errors.push({ type: 'unhandledrejection', message: String(event.reason) }))
      for (const method of ['error', 'warn']) {
        const original = console[method].bind(console)
        console[method] = (...args) => {
          const entry = { type: 'console.' + method, message: args.map(String).join(' ') }
          if (method === 'error') errors.push(entry)
          else warnings.push(entry)
          original(...args)
        }
      }
    })
    await page.reload({ waitUntil: 'domcontentloaded' })
    const root = page.locator('[data-tockteam-plugin-marketplace-settings]')
    await root.waitFor({ state: 'visible' })
    const cardOne = page.locator('button[data-tockteam-marketplace-plugin="plugin-one"]')
    const cardTwo = page.locator('button[data-tockteam-marketplace-plugin="plugin-two"]')
    const refresh = root.locator('header button').first()
    await cardOne.waitFor({ state: 'visible' })
    await page.waitForFunction(() => window.__proof.initialRefreshCompleted && document.querySelector('[data-tockteam-plugin-marketplace-settings] header button')?.textContent?.trim() === 'Refresh' && !document.querySelector('[data-tockteam-plugin-marketplace-settings] header button')?.disabled)
    const statsCommands = () => page.evaluate(() => window.__proof.dispatches.filter(command => command.type === 'load-repository-stats').map(command => command.pluginId))
    const assertBusyAndSelectable = async selectedId => {
      const state = await page.evaluate(() => {
        const root = document.querySelector('[data-tockteam-plugin-marketplace-settings]')
        const refresh = root?.querySelector('header button')
        const cards = [...(root?.querySelectorAll('[data-tockteam-marketplace-plugin]') ?? [])]
        return { refreshText: refresh?.textContent?.trim() ?? null, refreshDisabled: refresh?.disabled ?? null, cards: cards.map(card => ({ id: card.getAttribute('data-tockteam-marketplace-plugin'), selected: card.getAttribute('data-selected') === 'true', disabled: card.disabled })) }
      })
      if (state.refreshText !== 'Working…' || state.refreshDisabled !== true) throw new Error('Marketplace controls did not stay busy during repository metadata loading: ' + JSON.stringify(state))
      if (state.cards.some(card => card.disabled)) throw new Error('Plugin cards must remain selectable while repository metadata is loading: ' + JSON.stringify(state.cards))
      if (selectedId !== undefined && state.cards.find(card => card.id === selectedId)?.selected !== true) throw new Error('The selected Marketplace card did not remain visible: ' + JSON.stringify(state.cards))
      return state
    }

    await cardOne.click()
    await page.waitForFunction(() => window.__proof.dispatches.filter(command => command.type === 'load-repository-stats').length === 1)
    await page.waitForFunction(() => {
      const refresh = document.querySelector('[data-tockteam-plugin-marketplace-settings] header button')
      return refresh?.textContent?.trim() === 'Working…' && refresh.disabled
    })
    const firstBusy = await assertBusyAndSelectable('plugin-one')
    await cardTwo.click()
    await page.waitForFunction(() => document.querySelector('button[data-tockteam-marketplace-plugin="plugin-two"]')?.getAttribute('data-selected') === 'true')
    await page.waitForTimeout(50)
    const whileFirstDeferred = await assertBusyAndSelectable('plugin-two')
    const beforeFirstResolution = await statsCommands()
    if (JSON.stringify(beforeFirstResolution) !== '["plugin-one"]') throw new Error('Selecting Plugin Two dispatched its metadata request before Plugin One settled: ' + JSON.stringify(beforeFirstResolution))
    const firstDetails = await page.locator('[aria-label="Plugin Two details"]').innerText()
    if (!firstDetails.includes('Plugin Two')) throw new Error('Plugin Two details did not follow the current selection while its metadata was queued.')

    await page.evaluate(() => window.__proof.finishStats('plugin-one'))
    await page.waitForFunction(() => window.__proof.dispatches.filter(command => command.type === 'load-repository-stats').length === 2)
    const whileSecondDeferred = await assertBusyAndSelectable('plugin-two')
    const afterFirstResolution = await statsCommands()
    if (JSON.stringify(afterFirstResolution) !== '["plugin-one","plugin-two"]') throw new Error('Queued Marketplace metadata dispatch order changed: ' + JSON.stringify(afterFirstResolution))
    await page.evaluate(() => window.__proof.finishStats('plugin-two'))
    await page.waitForFunction(() => {
      const refresh = document.querySelector('[data-tockteam-plugin-marketplace-settings] header button')
      return refresh?.textContent?.trim() === 'Refresh' && !refresh.disabled
    })
    const alerts = await root.locator('[role="alert"]').allTextContents()
    if (alerts.some(text => text.trim() !== '')) throw new Error('Marketplace displayed a stale metadata error: ' + JSON.stringify(alerts))
    const finalDetails = await page.locator('[aria-label="Plugin Two details"]').innerText()
    if (!finalDetails.includes('Plugin Two')) throw new Error('Plugin Two details were replaced after its queued metadata completed.')
    const visible = await page.evaluate(() => {
      const root = document.querySelector('[data-tockteam-plugin-marketplace-settings]')
      const refresh = root?.querySelector('header button')
      const cards = [...(root?.querySelectorAll('[data-tockteam-marketplace-plugin]') ?? [])]
      return {
        geometry: [innerWidth, innerHeight, devicePixelRatio],
        route: location.pathname,
        slotName: window.__proof.slotName,
        slotId: window.__proof.slotId,
        visible: root !== null && root.getBoundingClientRect().width > 0,
        selectedId: cards.find(card => card.getAttribute('data-selected') === 'true')?.getAttribute('data-tockteam-marketplace-plugin') ?? null,
        cards: cards.map(card => ({ id: card.getAttribute('data-tockteam-marketplace-plugin'), disabled: card.disabled })),
        refreshText: refresh?.textContent?.trim() ?? null,
        refreshDisabled: refresh?.disabled ?? null,
        detailsText: document.querySelector('[aria-label="Plugin Two details"]')?.textContent?.trim() ?? null,
        alerts: Array.from(root?.querySelectorAll('[role="alert"]') ?? []).map(alert => alert.textContent?.trim() ?? ''),
        inlineColorScheme: document.documentElement.style.colorScheme,
        computedColorScheme: getComputedStyle(document.documentElement).colorScheme,
        rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null,
        dispatches: window.__proof.dispatches,
        runtimeErrors: window.__marketplaceRuntimeErrors,
        runtimeWarnings: window.__marketplaceRuntimeWarnings,
      }
    })
    if (JSON.stringify(visible.geometry) !== '[1512,949,2]' || visible.route !== '/marketplace-metadata' || visible.slotName !== 'settings.plugins.tab' || visible.slotId !== 'tockteam-plugin-marketplace' || !visible.visible) throw new Error('Marketplace route, slot, or viewport mismatch: ' + JSON.stringify(visible))
    if (visible.inlineColorScheme !== 'dark' || visible.computedColorScheme !== 'dark' || visible.rootSkin !== null || visible.bodySkin !== null) throw new Error('Marketplace proof must use built-in dark appearance with no active skin: ' + JSON.stringify(visible))
    if (visible.selectedId !== 'plugin-two' || visible.refreshText !== 'Refresh' || visible.refreshDisabled || visible.alerts.some(text => text !== '')) throw new Error('Marketplace selection or pending/error state did not settle: ' + JSON.stringify(visible))
    if (JSON.stringify(await statsCommands()) !== '["plugin-one","plugin-two"]') throw new Error('Unexpected repository metadata command sequence: ' + JSON.stringify(await statsCommands()))
    const bodyFontFamily = await page.evaluate(() => getComputedStyle(document.body).fontFamily)
    const primaryActionVisual = await inspectVisual('aside[aria-label="Plugin Two details"] button[data-primary="true"]')
    const primaryActionReadability = readability(primaryActionVisual, 'Preview install', bodyFontFamily)
    if (!primaryActionReadability.passed) return JSON.stringify({
      geometry: visible.geometry,
      route: visible.route,
      activePanel: visible.slotName,
      visibleState: visible,
      visualReadability: { marketplacePrimaryAction: primaryActionReadability, onboardingChooseFolder: null, passed: false },
      failure: 'Marketplace primary action failed its pre-capture text/font/contrast assertions.',
      screenshot: null,
    })
    const screenshot = ${JSON.stringify(screenshotPath)}
    await page.screenshot({ path: screenshot, scale: 'device' })

    await refresh.click()
    await page.waitForFunction(() => window.__proof.refreshCalls === 2 && document.querySelector('[data-tockteam-plugin-marketplace-settings] header button')?.textContent?.trim() === 'Working…')
    const busyBeforeDispose = await assertBusyAndSelectable('plugin-two')
    await page.evaluate(() => window.__proof.dispose())
    await page.evaluate(() => window.__proof.resolveDisposalRefresh())
    await page.waitForFunction(() => window.__proof.disposalRefreshSettled)
    await page.waitForTimeout(50)
    const disposed = await page.evaluate(() => ({
      disposed: window.__proof.disposed,
      unmounted: document.querySelector('[data-tockteam-plugin-marketplace-settings]') === null,
      slotUnregisterCount: window.__proof.slotUnregisterCount,
      localeUnregisterCount: window.__proof.localeUnregisterCount,
      deferredRefreshSettled: window.__proof.disposalRefreshSettled,
    }))
    if (!disposed.disposed || !disposed.unmounted || disposed.slotUnregisterCount !== 1 || disposed.localeUnregisterCount !== 1 || !disposed.deferredRefreshSettled) throw new Error('Marketplace dispose/unmount did not release registrations and settle the deferred request: ' + JSON.stringify(disposed))

    await page.evaluate(() => window.__proof.onboarding.start())
    const setupDialog = page.locator('dialog[data-tockteam-onboarding="true"]')
    await setupDialog.waitFor({ state: 'visible' })
    await page.waitForFunction(() => {
      const dialog = document.querySelector('dialog[data-tockteam-onboarding="true"]')
      return dialog?.open === true && dialog.querySelector('h2')?.textContent === 'Choose a Workspace'
    })
    const onboardingVisible = await page.evaluate(() => {
      const dialog = document.querySelector('dialog[data-tockteam-onboarding="true"]')
      const button = dialog?.querySelector('#tockteam-onboarding-choose')
      return {
        geometry: [innerWidth, innerHeight, devicePixelRatio],
        open: dialog?.open ?? false,
        heading: dialog?.querySelector('h2')?.textContent ?? null,
        chooseButton: button?.textContent?.trim() ?? null,
        chooseDisabled: button?.disabled ?? null,
        inlineColorScheme: document.documentElement.style.colorScheme,
        computedColorScheme: getComputedStyle(document.documentElement).colorScheme,
        rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null,
      }
    })
    if (JSON.stringify(onboardingVisible.geometry) !== '[1512,949,2]' || !onboardingVisible.open || onboardingVisible.heading !== 'Choose a Workspace' || onboardingVisible.chooseDisabled || !onboardingVisible.chooseButton?.includes('Choose Folder')) throw new Error('Desktop onboarding setup dialog was not visible and ready: ' + JSON.stringify(onboardingVisible))
    if (onboardingVisible.inlineColorScheme !== 'dark' || onboardingVisible.computedColorScheme !== 'dark' || onboardingVisible.rootSkin !== null || onboardingVisible.bodySkin !== null) throw new Error('Onboarding proof must use built-in dark appearance with no active skin: ' + JSON.stringify(onboardingVisible))
    const onboardingChooseVisual = await inspectVisual('#tockteam-onboarding-choose')
    const onboardingChooseReadability = readability(onboardingChooseVisual, 'Choose Folder', bodyFontFamily)
    if (!onboardingChooseReadability.passed) throw new Error('Onboarding choose-folder action failed its pre-capture text/font/contrast assertions: ' + JSON.stringify(onboardingChooseReadability))
    const onboardingScreenshot = ${JSON.stringify(onboardingScreenshotPath)}
    await page.screenshot({ path: onboardingScreenshot, scale: 'device' })
    await setupDialog.getByRole('button', { name: 'Choose Folder', exact: true }).click()
    await page.waitForFunction(() => window.__proof.onboarding.chooseCalls === 1)
    const onboardingPending = await page.evaluate(() => ({
      chooseCalls: window.__proof.onboarding.chooseCalls,
      chooseDisabled: document.querySelector('#tockteam-onboarding-choose')?.disabled ?? null,
      openPathsCalls: window.__proof.onboarding.openPathsCalls,
      dialogOpen: document.querySelector('dialog[data-tockteam-onboarding="true"]')?.open ?? false,
    }))
    if (onboardingPending.chooseCalls !== 1 || !onboardingPending.chooseDisabled || !onboardingPending.dialogOpen || onboardingPending.openPathsCalls !== 0) throw new Error('Deferred onboarding chooser did not remain pending before disposal: ' + JSON.stringify(onboardingPending))
    await page.evaluate(() => window.__proof.onboarding.dispose())
    const onboardingRemovedBeforeLateResult = await page.evaluate(() => ({
      disposed: window.__proof.onboarding.disposed,
      dialogCount: document.querySelectorAll('dialog[data-tockteam-onboarding="true"]').length,
      openDialogCount: document.querySelectorAll('dialog[open]').length,
    }))
    if (!onboardingRemovedBeforeLateResult.disposed || onboardingRemovedBeforeLateResult.dialogCount !== 0 || onboardingRemovedBeforeLateResult.openDialogCount !== 0) throw new Error('Disposed onboarding contribution left its setup dialog mounted: ' + JSON.stringify(onboardingRemovedBeforeLateResult))
    await page.evaluate(() => window.__proof.onboarding.resolveWorkspace(['/tmp/late-onboarding-browser-fixture']))
    await page.waitForFunction(() => window.__proof.onboarding.chooserSettled)
    await page.waitForTimeout(50)
    const onboardingFinal = await page.evaluate(() => ({
      disposed: window.__proof.onboarding.disposed,
      chooserSettled: window.__proof.onboarding.chooserSettled,
      chooseCalls: window.__proof.onboarding.chooseCalls,
      openPathsCalls: window.__proof.onboarding.openPathsCalls,
      openedPaths: window.__proof.onboarding.openedPaths,
      dialogCount: document.querySelectorAll('dialog[data-tockteam-onboarding="true"]').length,
      openDialogCount: document.querySelectorAll('dialog[open]').length,
      completeCalls: window.__proof.onboarding.completeCalls,
      credentialsDescribeCalls: window.__proof.onboarding.credentialsDescribeCalls,
      credentialsWriteCalls: window.__proof.onboarding.credentialsWriteCalls,
    }))
    if (!onboardingFinal.disposed || !onboardingFinal.chooserSettled || onboardingFinal.chooseCalls !== 1 || onboardingFinal.openPathsCalls !== 0 || onboardingFinal.openedPaths.length !== 0 || onboardingFinal.dialogCount !== 0 || onboardingFinal.openDialogCount !== 0 || onboardingFinal.completeCalls !== 0 || onboardingFinal.credentialsWriteCalls !== 0) throw new Error('Late chooser response escaped the disposed onboarding lifecycle: ' + JSON.stringify(onboardingFinal))

    const requestOrigin = new URL(page.url()).origin
    const externalRequests = requests.filter(url => /^https?:/u.test(url) && new URL(url).origin !== requestOrigin)
    const networkEvidence = { requests, failedRequests, externalRequests }
    const runtimeErrors = await page.evaluate(() => window.__marketplaceRuntimeErrors)
    const runtimeWarnings = await page.evaluate(() => window.__marketplaceRuntimeWarnings)
    const browserErrors = [...runtimeErrors, ...pageErrors.map(message => ({ type: 'pageerror', message })), ...consoleErrors.map(message => ({ type: 'console.error', message }))]
    const browserWarnings = [...runtimeWarnings, ...consoleWarnings.map(message => ({ type: 'console.warning', message }))]
    if (externalRequests.length || failedRequests.length) throw new Error('Marketplace proof made an unexpected or failed request: ' + JSON.stringify(networkEvidence))
    if (browserErrors.length || browserWarnings.length) throw new Error('Marketplace browser runtime errors or warnings: ' + JSON.stringify({ browserErrors, browserWarnings }))
    return JSON.stringify({
      geometry: visible.geometry,
      theme: { inline: visible.inlineColorScheme, computed: visible.computedColorScheme, rootSkin: visible.rootSkin, bodySkin: visible.bodySkin },
      route: visible.route,
      activePanel: visible.slotName,
      visibleState: visible,
      scenarios: [
        { name: 'select-two-while-one-metadata-is-deferred', dispatchedBeforeResolution: beforeFirstResolution, selected: 'plugin-two', cardsStayedSelectable: true, refreshStayedBusy: firstBusy.refreshText === whileFirstDeferred.refreshText && whileFirstDeferred.refreshDisabled, passed: true },
        { name: 'queued-two-loads-after-one-and-pending-does-not-clear-between', dispatchOrder: afterFirstResolution, firstPending: whileFirstDeferred.refreshText, secondPending: whileSecondDeferred.refreshText, finalRefresh: visible.refreshText, staleAlerts: visible.alerts, passed: true },
        { name: 'dispose-unmount-settles-late-refresh-without-stale-ui', busyBeforeDispose, disposed, passed: true },
        { name: 'disposed-onboarding-ignores-late-workspace-choice', setup: onboardingVisible, chooserWhilePending: onboardingPending, removedBeforeLateResult: onboardingRemovedBeforeLateResult, finalState: onboardingFinal, passed: true },
      ],
      disposal: disposed,
      onboardingLifecycle: { visible: onboardingVisible, pending: onboardingPending, removedBeforeLateResult: onboardingRemovedBeforeLateResult, finalState: onboardingFinal, screenshot: onboardingScreenshot },
      visualReadability: { marketplacePrimaryAction: primaryActionReadability, onboardingChooseFolder: onboardingChooseReadability, passed: true },
      browserErrors,
      browserWarnings,
      networkEvidence,
      screenshot,
    })
  }`
}
