import { fileURLToPath } from 'node:url'

// Source fixture and visible-control assertions for the bounded browser runner.
// Every authorization and Host response here belongs to disposable local data.
const panel = fileURLToPath(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-import-export/src/review-panel.tsx', import.meta.url))

export const importReviewFixture = `
import { ImportExportReviewPanel } from ${JSON.stringify(panel)}
const reviewGate = () => {
  let resolve, reject
  const promise = new Promise((done, fail) => { resolve = done; reject = fail })
  return { promise, resolve, reject }
}
const review = {
  authorizations: [], requests: [], mode: 'pending', staleKind: 'import', counts: {},
  configure(mode, staleKind = 'import') {
    this.mode = mode; this.staleKind = staleKind
    this.authorizations = []; this.requests = []; this.counts = {}
    this.authorization = reviewGate(); this.stale = reviewGate(); this.lost = reviewGate()
  },
  async authorize(operation, expectedVault) {
    if (expectedVault?.id !== vault.id || expectedVault?.generation !== vault.generation) throw new Error('Review authorization lost its active vault binding.')
    const authorization = operation + '-' + (this.authorizations.length + 1)
    this.authorizations.push({ operation, authorization, expectedVault })
    if (this.mode === 'pending' && this.authorizations.length === 1) return await this.authorization.promise
    return { authorization }
  },
  async respond(kind, request) {
    this.requests.push({ kind, ...request })
    this.counts[kind] = (this.counts[kind] ?? 0) + 1
    if (this.mode === 'overlap' && this.counts[kind] === 1) return await (kind === this.staleKind ? this.stale : this.lost).promise
    const common = { createdAt: 1, expiresAt: 10000, operationId: kind + '-fixture', planDigest: 'sha256:' + 'e'.repeat(64), reviewToken: 'fixture-review-token', totalBytes: 3, vault }
    return { ok: true, value: kind === 'backup'
      ? { ...common, archiveDigest: 'sha256:' + 'd'.repeat(64), destinationLabel: 'backup.zip', entries: 1 }
      : { ...common, collisionPolicy: 'preserve-existing', items: [{ id: 'item-1', destination: 'Imported.md', size: 3 }], schemaVersion: 1, skipped: [], warnings: [], source: { label: 'Local Import Fixture' } } }
  },
}
review.configure('pending')
proof.review = review
const reviewRemote = { 'tocktutor-import-export': {
  inspect: request => review.respond('import', request),
  'prepare-backup': request => review.respond('backup', request),
  'abandon-import': () => ok({ status: 'cancelled' }),
  'abandon-backup': () => ok({ status: 'cancelled' }),
  'cancel-import': () => ok({ status: 'cancelled' }),
  'cancel-backup': () => ok({ status: 'cancelled' }),
} }
if (includeImportReview) window.dshDesktop.tockTutor = { authorize: (...args) => review.authorize(...args) }
`

export function importReviewProgram(screenshotPath) {
  return `async page => {
    const pageErrors = [], consoleErrors = []
    page.on('pageerror', error => pageErrors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
    await page.getByRole('button', { name: 'Workspace', exact: true }).click()
    await page.getByRole('menuitem', { name: 'Reviews and Actions', exact: true }).click()
    const panel = page.getByRole('region', { name: 'Import, Backup, and Restore', exact: true })
    await panel.waitFor({ state: 'visible' })
    const start = kind => panel.getByRole('button', { name: kind === 'import' ? 'Inspect Selected Format' : 'Create Vault Backup', exact: true }).click()
    const cancel = async () => {
      await panel.getByRole('button', { name: 'Cancel', exact: true }).click()
      await panel.getByRole('button', { name: 'Inspect Selected Format', exact: true }).waitFor()
    }
    const reviewHeading = kind => panel.getByRole('heading', { name: kind === 'backup' ? 'Review 1 Planned Backup Entries' : 'Review 1 Planned Item', exact: true })
    const scenarios = []
    await start('import')
    await page.waitForFunction(() => window.__proof.review.authorizations.length === 1)
    await cancel()
    await page.evaluate(() => window.__proof.review.authorization.resolve({ authorization: 'fixture-late-import' }))
    // startBackup awaits its own authorization; the earlier authorization promise
    // has already queued its continuation before this visible click is dispatched.
    await start('backup')
    await reviewHeading('backup').waitFor()
    const pending = await page.evaluate(() => ({ authorizations: window.__proof.review.authorizations, requests: window.__proof.review.requests }))
    if (JSON.stringify(pending.authorizations.map(item => item.operation)) !== '["import-source","backup"]' || pending.requests.length !== 1 || pending.requests[0].kind !== 'backup') throw new Error('Canceled authorization blocked the different operation: ' + JSON.stringify(pending))
    scenarios.push({ name: 'cancel-pending-authorization-then-backup', passed: true, ...pending })
    await cancel()
    for (const staleKind of ['backup', 'import']) {
      const currentKind = staleKind === 'import' ? 'backup' : 'import'
      await page.evaluate(kind => window.__proof.review.configure('overlap', kind), staleKind)
      await start(staleKind)
      await page.waitForFunction(() => window.__proof.review.requests.length === 1)
      await cancel()
      await start(currentKind)
      await page.waitForFunction(() => window.__proof.review.requests.length === 2)
      await page.evaluate(() => window.__proof.review.stale.resolve({ ok: false, error: { message: 'Fixture terminal response.' } }))
      await page.evaluate(() => window.__proof.review.lost.reject(new Error('Fixture response lost.')))
      await panel.getByText('Fixture response lost.', { exact: true }).waitFor()
      await start(currentKind)
      await reviewHeading(currentKind).waitFor()
      const overlap = await page.evaluate(kind => {
        const review = window.__proof.review
        return { authorizations: review.authorizations, requests: review.requests.filter(request => request.kind === kind) }
      }, currentKind)
      if (overlap.authorizations.length !== 2 || overlap.requests.length !== 2 || overlap.requests[0].authorization !== overlap.requests[1].authorization) throw new Error('Stale response erased current retry authorization: ' + JSON.stringify(overlap))
      scenarios.push({ name: 'stale-' + staleKind + '-preserves-' + currentKind + '-retry', passed: true, ...overlap })
      if (staleKind === 'backup') await cancel()
    }
    const visible = await page.evaluate(() => {
      const root = document.querySelector('.tocktutor-workbench')
      const panel = document.querySelector('[aria-label="Workbench Utilities"]')
      return { geometry: [innerWidth, innerHeight, devicePixelRatio], route: location.pathname, phase: root?.dataset.phase, panel: panel?.dataset.view,
        theme: { inline: document.documentElement.style.colorScheme, computed: getComputedStyle(document.documentElement).colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null }, runtimeErrors: window.__harnessRuntimeErrors }
    })
    if (JSON.stringify(visible.geometry) !== '[1512,949,2]' || visible.route !== '/tocktutor/One.md' || visible.phase !== 'ready' || visible.panel !== 'extensions' || visible.theme.inline !== 'dark' || visible.theme.computed !== 'dark' || visible.theme.skin !== null) throw new Error('Import review visible state mismatch: ' + JSON.stringify(visible))
    if (pageErrors.length || consoleErrors.length || visible.runtimeErrors.length) throw new Error('Import review browser runtime errors: ' + JSON.stringify({ pageErrors, consoleErrors, runtimeErrors: visible.runtimeErrors }))
    const text = await panel.innerText()
    if (text.includes('fixture-review-token') || text.includes('fixture-late-import') || text.includes('backup-2')) throw new Error('Opaque fixture authorization leaked into the review UI.')
    await page.screenshot({ path: ${JSON.stringify(screenshotPath)}, scale: 'device' })
    return JSON.stringify({ scenarios, visible, pageErrors, consoleErrors, text, screenshot: ${JSON.stringify(screenshotPath)} })
  }`
}
