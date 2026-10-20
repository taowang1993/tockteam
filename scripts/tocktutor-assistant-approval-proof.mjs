import { fileURLToPath } from 'node:url'

// The browser runner uses the real assistant panel with disposable local Host/session adapters.
const panel = fileURLToPath(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-assistant/src/assistant-panel.tsx', import.meta.url))

export const assistantApprovalFixture = `
import { TockTutorAssistantPanel } from ${JSON.stringify(panel)}

const assistantOk = value => Promise.resolve({ ok: true, value })
const stagedProposal = (proposalId, destination) => ({
  auditCorrelationId: 'browser-audit',
  contentBytes: 1,
  contentChars: 1,
  createdAt: Date.now(),
  destination,
  expiresAt: Date.now() + 120_000,
  operation: 'create',
  preview: '# Browser approval fixture',
  proposalId,
  skippedEntries: [],
  skippedEntryCount: 0,
  warnings: [],
})

let sessionSnapshot = {
  lastAgentError: null,
  openError: null,
  openState: 'open',
  promptError: null,
  running: true,
}
const sessionListeners = new Set()
let chatSnapshot = { legacy: { nodes: [], partial: null, runningCalls: [{ callId: 'read-1', name: 'read_note' }] } }
const chatListeners = new Set()
const sessionSource = {
  getSnapshot: () => sessionSnapshot,
  subscribe(listener) { sessionListeners.add(listener); return () => sessionListeners.delete(listener) },
}
const chatSource = {
  getSnapshot: () => chatSnapshot,
  subscribe(listener) { chatListeners.add(listener); return () => chatListeners.delete(listener) },
}
const queue = [stagedProposal('proposal-same-route', 'Same.md'), stagedProposal('proposal-route-change', 'Late.md')]
const pendingApprovals = []
const abortedProposalIds = []
const ownerRouteContexts = []
let proposalLoadCount = 0
const assistantSessions = {
  binding: () => ({ session: sessionSource }),
  list: { getSnapshot: () => ({ current: 'browser-assistant-agent' }), subscribe: () => () => {} },
  scope: () => undefined,
}
const assistantConversation = { binding: () => ({ target: () => chatSource }) }
const assistantRemote = { tocktutorAssistant: {
  approveProposal: (request, signal) => new Promise(resolve => {
    pendingApprovals.push({ request, signal, resolve })
    signal?.addEventListener('abort', () => { abortedProposalIds.push(request.proposalId) }, { once: true })
  }),
  audit: () => assistantOk({ dropped: 0, entries: [], nextOffset: null, total: 0 }),
  currentSettings: () => assistantOk({ provider: 'browser-fixture', model: 'browser-fixture', writePermission: 'propose' }),
  listProposals: () => {
    proposalLoadCount += 1
    return assistantOk({ nextOffset: null, proposals: [...queue], total: queue.length })
  },
  rejectProposal: request => assistantOk({ auditCorrelationId: 'browser-audit', proposalId: request.proposalId }),
  saveSettings: settings => assistantOk(settings),
} }

proof.assistant = {
  abortedProposalIds,
  ownerRouteContexts,
  get proposalLoadCount() { return proposalLoadCount },
  pendingApprovals,
  publishActivityRefresh() {
    sessionSnapshot = { ...sessionSnapshot, running: false }
    chatSnapshot = { legacy: { nodes: [], partial: null, runningCalls: [] } }
    for (const listener of sessionListeners) listener()
    for (const listener of chatListeners) listener()
  },
  resolveApproval(index) {
    const pending = pendingApprovals[index]
    if (!pending) throw new Error('No deferred browser approval exists at index ' + index)
    const proposalId = pending.request.proposalId
    const proposal = queue.find(item => item.proposalId === proposalId)
    if (!proposal) throw new Error('The deferred approval proposal is no longer in the local queue.')
    queue.splice(queue.indexOf(proposal), 1)
    pending.resolve({ ok: true, value: {
      auditCorrelationId: 'browser-audit',
      destination: proposal.destination,
      operation: proposal.operation,
      proposalId,
      snapshotCaptured: false,
      status: 'created',
    } })
  },
}

renderAssistantPanel = owner => {
  const context = { activePath: owner.activePath, vaultId: owner.vault?.id ?? null, vaultGeneration: owner.vault?.generation ?? null }
  if (ownerRouteContexts.at(-1)?.activePath !== context.activePath) ownerRouteContexts.push(context)
  return <TockTutorAssistantPanel {...owner} remote={assistantRemote} sessions={assistantSessions} uiConversation={assistantConversation} />
}
`

export function assistantApprovalProgram(screenshotPath) {
  return `async page => {
    const pageErrors = [], consoleErrors = [], requests = [], failedRequests = []
    page.on('pageerror', error => pageErrors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
    page.on('request', request => requests.push(request.url()))
    page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText ?? null }))
    const openAssistant = page.getByRole('button', { name: 'Open Assistant', exact: true })
    await openAssistant.waitFor({ state: 'visible' })
    await openAssistant.click()
    const assistantSlot = page.locator('[aria-label="Assistant Panel"]')
    await assistantSlot.waitFor({ state: 'visible' })
    const panel = page.locator('[aria-label="TockTutor Assistant"]')
    await panel.waitFor({ state: 'visible' })
    if (await openAssistant.getAttribute('aria-expanded') !== 'true') throw new Error('The actual Workbench Open Assistant control did not open the Assistant panel.')
    const sameRouteButton = panel.getByRole('button', { name: 'Approve Create Same.md', exact: true })
    await sameRouteButton.waitFor({ state: 'visible' })
    await sameRouteButton.click()
    await page.waitForFunction(() => window.__proof.assistant.pendingApprovals.length === 1)
    const firstBefore = await page.evaluate(() => ({
      running: window.__proof.assistant.pendingApprovals[0].signal?.aborted === false,
      calls: window.__proof.assistant.pendingApprovals[0].request,
      route: location.pathname,
    }))
    if (!firstBefore.running || firstBefore.calls.proposalId !== 'proposal-same-route' || firstBefore.route !== '/tocktutor/One.md') throw new Error('The initial approval did not start on the expected live route: ' + JSON.stringify(firstBefore))

    await page.evaluate(() => window.__proof.assistant.publishActivityRefresh())
    await page.waitForFunction(() => window.__proof.assistant.proposalLoadCount >= 2)
    const afterRefresh = await page.evaluate(() => ({
      signalAborted: window.__proof.assistant.pendingApprovals[0].signal?.aborted ?? false,
      activeCalls: window.__proof.assistant.abortedProposalIds,
      liveCallCount: window.__proof.assistant.pendingApprovals.length,
    }))
    if (afterRefresh.signalAborted || afterRefresh.activeCalls.includes('proposal-same-route')) throw new Error('A same-route session/tool refresh canceled the accepted approval: ' + JSON.stringify(afterRefresh))
    if (!await sameRouteButton.isDisabled() || await sameRouteButton.innerText() !== 'Approving…') throw new Error('The same-route approval stopped presenting as in progress during the refresh.')
    await page.evaluate(() => window.__proof.assistant.resolveApproval(0))
    await panel.getByText('Same.md was created.', { exact: true }).waitFor()
    await panel.getByRole('button', { name: 'Approve Create Late.md', exact: true }).click()
    await page.waitForFunction(() => window.__proof.assistant.pendingApprovals.length === 2)

    await page.evaluate(() => window.__proof.navigateTo('/tocktutor/Other.md'))
    await page.waitForFunction(() => location.pathname === '/tocktutor/Other.md' && window.__proof.assistant.abortedProposalIds.includes('proposal-route-change'))
    const afterRouteChange = await page.evaluate(() => ({
      route: location.pathname,
      aborted: window.__proof.assistant.pendingApprovals[1].signal?.aborted ?? false,
      abortedProposalIds: [...window.__proof.assistant.abortedProposalIds],
      ownerRouteContexts: [...window.__proof.assistant.ownerRouteContexts],
    }))
    if (!afterRouteChange.aborted || afterRouteChange.route !== '/tocktutor/Other.md') throw new Error('A route change did not cancel the old decision: ' + JSON.stringify(afterRouteChange))
    if ((await panel.getByRole('status', { includeHidden: true }).innerText()).trim() !== '') throw new Error('A canceled route decision left a stale progress message visible.')
    if (!afterRouteChange.ownerRouteContexts.some(context => context.activePath === 'Other.md')) throw new Error('The real Workbench assistant slot did not receive the changed note owner context: ' + JSON.stringify(afterRouteChange.ownerRouteContexts))

    await page.evaluate(() => window.__proof.navigateTo('/tocktutor/One.md'))
    await page.waitForFunction(() => location.pathname === '/tocktutor/One.md')
    const revisitedButton = panel.getByRole('button', { name: 'Approve Create Late.md', exact: true })
    await revisitedButton.waitFor({ state: 'visible' })
    if (await revisitedButton.isDisabled()) throw new Error('Returning to the original route revived the canceled decision state.')
    await page.evaluate(() => window.__proof.assistant.resolveApproval(1))
    await page.waitForTimeout(50)
    if (await panel.getByText('Late.md was created.', { exact: true }).count() !== 0) throw new Error('A late result from the aborted route overwrote the revisited route state.')
    if (await revisitedButton.isDisabled()) throw new Error('The aborted route decision left the revisited proposal locked.')
    if ((await panel.getByRole('status', { includeHidden: true }).innerText()).trim() !== '') throw new Error('The revisited route still displays progress from a canceled decision.')

    await panel.getByRole('button', { name: 'Add Context', exact: true }).click()
    const options = page.locator('[aria-label="Assistant Options"]')
    await options.waitFor({ state: 'visible' })
    await options.getByText('Assistant Settings', { exact: true }).click()
    const saveSettingsButton = options.getByRole('button', { name: 'Save Settings', exact: true })
    await saveSettingsButton.waitFor({ state: 'visible' })
    const saveSettingsButtonStyle = await saveSettingsButton.evaluate(button => {
      const style = getComputedStyle(button)
      const foregroundToken = style.getPropertyValue('--dsw-alias-label-primary-foreground').trim()
      const probe = document.createElement('span')
      probe.style.color = foregroundToken
      document.body.append(probe)
      const expectedForegroundFromToken = getComputedStyle(probe).color
      probe.remove()
      return { accessibleName: button.getAttribute('aria-label') ?? button.innerText, className: button.className, color: style.color, backgroundColor: style.backgroundColor, expectedForegroundFromToken }
    })
    if (saveSettingsButtonStyle.color !== saveSettingsButtonStyle.expectedForegroundFromToken || saveSettingsButtonStyle.color === saveSettingsButtonStyle.backgroundColor) throw new Error('The actual Save Settings button text is not legible against its background: ' + JSON.stringify(saveSettingsButtonStyle))
    await page.keyboard.press('Escape')
    await options.waitFor({ state: 'hidden' })
    await panel.getByRole('textbox', { name: 'Assistant Message', exact: true }).click()
    await page.evaluate(() => { if (document.activeElement instanceof HTMLElement) document.activeElement.blur() })
    await page.mouse.move(1_100, 500)
    await page.getByRole('tooltip').waitFor({ state: 'hidden' })
    await page.waitForTimeout(300)

    const visible = await page.evaluate(() => {
      const root = document.querySelector('.tocktutor-workbench')
      const assistant = document.querySelector('[aria-label="Assistant Panel"]')
      const opener = document.querySelector('button[aria-label="Open Assistant"]')
      const approval = document.querySelector('[aria-label="Assistant Panel"] button[aria-label="Approve Create Late.md"]')
      const approvalStyle = approval === null ? null : getComputedStyle(approval)
      const tokenNames = [
        '--tta-accent',
        '--dsw-alias-brand-primary',
        '--dsw-alias-label-primary-foreground',
        '--dsw-alias-button-primary-fill',
      ]
      const approvalTokens = approvalStyle === null ? null : Object.fromEntries(tokenNames.map(name => [name, approvalStyle.getPropertyValue(name).trim()]))
      let expectedApprovalForeground = null
      if (approvalTokens !== null) {
        const foregroundProbe = document.createElement('span')
        foregroundProbe.style.color = approvalTokens['--dsw-alias-label-primary-foreground']
        document.body.append(foregroundProbe)
        expectedApprovalForeground = getComputedStyle(foregroundProbe).color
        foregroundProbe.remove()
      }
      const approvalAncestors = []
      if (approval !== null) for (let node = approval; node instanceof Element; node = node.parentElement) {
        approvalAncestors.push(node)
        if (node === document.documentElement) break
      }
      const matchedColorRules = []
      for (const [styleIndex, sheet] of Array.from(document.styleSheets).entries()) {
        const visit = (rules, layers = []) => {
          for (const rule of rules) {
            const layerName = rule.constructor?.name === 'CSSLayerBlockRule' && typeof rule.name === 'string' ? rule.name : null
            const ruleLayers = layerName === null ? layers : [...layers, layerName]
            if (typeof rule.selectorText === 'string' && rule.style) {
              const matchedDepths = []
              for (const [depth, node] of approvalAncestors.entries()) {
                try { if (node.matches(rule.selectorText)) matchedDepths.push(depth) } catch {}
              }
              const declarations = ['color', 'background-color', ...tokenNames].flatMap(name => {
                const value = rule.style.getPropertyValue(name)
                return value === '' ? [] : [{ name, value, priority: rule.style.getPropertyPriority(name) }]
              })
              if (matchedDepths.length > 0 && declarations.length > 0) matchedColorRules.push({ styleIndex, layers: ruleLayers, selector: rule.selectorText, matchedDepths, declarations })
            }
            if (rule.cssRules) visit(rule.cssRules, ruleLayers)
          }
        }
        try { visit(sheet.cssRules) } catch {}
      }
      return {
        geometry: [innerWidth, innerHeight, devicePixelRatio],
        route: location.pathname,
        phase: root?.dataset.phase ?? null,
        assistantVisible: assistant !== null && assistant.getBoundingClientRect().width > 0,
        assistantOpen: opener?.getAttribute('aria-expanded') === 'true',
        approvalButtonStyle: approval === null || approvalStyle === null ? null : {
          accessibleName: approval.getAttribute('aria-label'),
          text: approval.innerText,
          className: approval.className,
          color: approvalStyle.color,
          backgroundColor: approvalStyle.backgroundColor,
          borderColor: approvalStyle.borderColor,
          tokens: approvalTokens,
          expectedForegroundFromToken: expectedApprovalForeground,
          ancestors: approvalAncestors.map((node, depth) => {
            const style = getComputedStyle(node)
            return { depth, tagName: node.tagName.toLowerCase(), className: typeof node.className === 'string' ? node.className : '', ariaLabel: node.getAttribute('aria-label'), color: style.color, backgroundColor: style.backgroundColor, tokens: Object.fromEntries(tokenNames.map(name => [name, style.getPropertyValue(name).trim()])) }
          }),
          matchedColorRules,
        },
        inlineColorScheme: document.documentElement.style.colorScheme,
        computedColorScheme: getComputedStyle(document.documentElement).colorScheme,
        rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
        bodySkin: document.body.dataset.tockteamSkin ?? null,
        runtimeErrors: window.__proof.runtimeErrors,
        approvalSignals: window.__proof.assistant.pendingApprovals.map(({ request, signal }) => ({ proposalId: request.proposalId, aborted: signal?.aborted ?? false })),
        abortedProposalIds: [...window.__proof.assistant.abortedProposalIds],
        ownerRouteContexts: [...window.__proof.assistant.ownerRouteContexts],
        queue: [...window.__proof.assistant.pendingApprovals].map(({ request }) => request.proposalId),
      }
    })
    visible.saveSettingsButtonStyle = saveSettingsButtonStyle
    if (JSON.stringify(visible.geometry) !== '[1512,949,2]' || visible.route !== '/tocktutor/One.md' || visible.phase !== 'ready' || !visible.assistantVisible || !visible.assistantOpen) throw new Error('Assistant proof route or viewport did not settle: ' + JSON.stringify(visible))
    if (visible.inlineColorScheme !== 'dark' || visible.computedColorScheme !== 'dark' || visible.rootSkin !== null || visible.bodySkin !== null) throw new Error('Assistant proof is not using the canonical dark theme without a skin: ' + JSON.stringify(visible))
    if (visible.approvalButtonStyle === null || visible.approvalButtonStyle.color !== visible.approvalButtonStyle.expectedForegroundFromToken || visible.approvalButtonStyle.color === visible.approvalButtonStyle.backgroundColor) throw new Error('The actual Approve button text is not legible against its background: ' + JSON.stringify(visible.approvalButtonStyle))
    const browserErrors = [
      ...visible.runtimeErrors,
      ...pageErrors.map(message => ({ type: 'pageerror', message })),
      ...consoleErrors.map(message => ({ type: 'console.error', message })),
    ]
    if (browserErrors.length || failedRequests.length) throw new Error('Assistant browser errors or failed requests: ' + JSON.stringify({ browserErrors, failedRequests }))
    const externalRequests = requests.filter(url => /^https?:/u.test(url) && new URL(url).origin !== new URL(page.url()).origin)
    if (externalRequests.length) throw new Error('Assistant proof made an external request: ' + JSON.stringify(externalRequests))
    const text = await panel.innerText()
    if (!text.includes('Late.md') || text.includes('Late.md was created.')) throw new Error('The final panel did not retain the pending proposal without applying a stale completion.')
    await page.screenshot({ path: ${JSON.stringify(screenshotPath)}, scale: 'device' })
    return JSON.stringify({
      scenarios: [
        { name: 'approval-survives-same-route-activity-refresh', passed: true, initial: firstBefore, afterRefresh, status: 'Same.md was created.' },
        { name: 'route-change-cancels-decision-and-drops-late-result-after-return', passed: true, afterRouteChange, lateResultIgnored: true, revisitedButtonEnabled: true },
      ],
      placement: { kind: 'real-workbench-slot', slot: 'tockteam.tocktutor.workbench.assistant', openedBy: 'Open Assistant', fullRouteIntegration: false },
      visible,
      browserErrors,
      networkEvidence: { requests, failedRequests, externalRequests },
      text,
      screenshot: ${JSON.stringify(screenshotPath)},
    })
  }`
}
