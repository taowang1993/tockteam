import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createServer } from 'node:http'
import { lstat, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { realpathSync } from 'node:fs'
import { build, stop } from 'esbuild'
import { focusProofDescendants } from './trusted-raycast-focus-proof-client.ts'
import { stopChildProcess } from './process-cleanup.mjs'
import { buildTailwindCss } from './tailwind.mjs'
import { readCaptureFile } from './tocktutor-capture-artifact.mjs'
import { importReviewFixture, importReviewProgram } from './tocktutor-import-review-proof.mjs'
import { assistantApprovalFixture, assistantApprovalProgram } from './tocktutor-assistant-approval-proof.mjs'
import { marketplaceMetadataFixture, marketplaceMetadataProgram } from './tocktutor-marketplace-metadata-proof.mjs'

const repo = resolve(import.meta.dirname, '..')
const workbenchRoot = join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-workbench')
const webClipRoot = join(repo, 'plugins/tocktutor/packages/tockbot-web-clip')
const assistantRoot = join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-assistant')
const marketplaceRoot = join(repo, 'plugins/plugin-marketplace')
const approvedPageHtml = '<!doctype html><html><head><meta charset="utf-8"><title>Approved Local Fixture</title></head><body><main><h1>Approved Inert Page</h1><p>Returned by the controlled Host fixture.</p></main></body></html>'

const fixture = `
import React, { useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { TockTutorRoute } from ${JSON.stringify(join(workbenchRoot, 'src/route.tsx'))}
import { apply as applyWebClip } from ${JSON.stringify(join(webClipRoot, 'src/client.tsx'))}
import { SUPPORTED_TOCKTEAM_DESKTOP_VERSION, WEB_CLIP_VIEWER_API_PATH } from ${JSON.stringify(join(webClipRoot, 'src/viewer.ts'))}

const proof = {
  apiCalls: [],
  approvedDocuments: [],
  loadUrls: [],
  runtimeErrors: window.__harnessRuntimeErrors,
  unexpectedFetches: [],
  sidebarRegistered: false,
}
Object.defineProperty(window, '__proof', { configurable: false, value: proof })

window.fetch = async (input, init = {}) => {
  const rawUrl = typeof input === 'string' || input instanceof URL ? String(input) : input.url
  const url = new URL(rawUrl, location.href)
  if (url.origin !== location.origin || url.pathname !== WEB_CLIP_VIEWER_API_PATH) {
    proof.unexpectedFetches.push({ method: init.method ?? 'GET', url: url.href })
    throw new Error('The browser proof blocked an unexpected Host request.')
  }
  let body
  try { body = JSON.parse(String(init.body ?? '')) } catch { throw new Error('The browser proof received an invalid request body.') }
  proof.apiCalls.push({ method: String(init.method ?? 'GET').toUpperCase(), path: url.pathname, body })
  if (String(init.method ?? '').toUpperCase() !== 'POST' || typeof body.url !== 'string') {
    throw new Error('The Web Viewer Host request did not match the expected API contract.')
  }
  const result = {
    contentType: 'text/html',
    html: ${JSON.stringify(approvedPageHtml)},
    title: 'Approved Local Fixture',
    url: body.url,
  }
  return new Response(JSON.stringify(result), { status: 200, headers: { 'content-type': 'application/json' } })
}

const nativeCreateElement = document.createElement.bind(document)
document.createElement = (name, options) => {
  const element = nativeCreateElement(name, options)
  if (String(name).toLowerCase() !== 'webview') return element
  element.getWebContentsId = () => 1842
  element.loadURL = async url => {
    proof.loadUrls.push(url)
    element.querySelector('iframe[data-proof-document]')?.remove()
    if (url === 'about:blank') return
    const approved = proof.approvedDocuments.find(candidate => candidate.url === url)
    if (!approved) throw new Error('The mocked WebView refused a document without Host approval.')
    const frame = nativeCreateElement('iframe')
    frame.setAttribute('data-proof-document', '')
    frame.setAttribute('sandbox', '')
    frame.setAttribute('title', 'Approved Viewer Document')
    frame.style.cssText = 'display:block;width:100%;height:100%;border:0'
    frame.srcdoc = approved.html
    element.append(frame)
  }
  queueMicrotask(() => element.dispatchEvent(new Event('dom-ready')))
  return element
}

const bridge = {
  authorizeDocument: async (frameId, html) => {
    if (frameId !== 1842 || html !== ${JSON.stringify(approvedPageHtml)}) throw new Error('The Host authorization payload was unexpected.')
    const url = 'tockteam-authorized://browser-proof/approved-document'
    proof.approvedDocuments.push({ frameId, html, url })
    return url
  },
}
window.dshDesktop = {
  getInfo: async () => ({ version: SUPPORTED_TOCKTEAM_DESKTOP_VERSION }),
  webClip: bridge,
}

const registeredSlots = new Map()
const slots = {
  inject: (_name, register) => register(),
  register: (descriptor, render) => {
    registeredSlots.set(descriptor.name, render)
    return () => registeredSlots.delete(descriptor.name)
  },
}
const context = {
  get: name => name === 'tockTeamSurface' ? { kind: 'desktop' }
    : name === 'desktopSidebar' ? { registerTab: () => { proof.sidebarRegistered = true; return () => {} } }
      : name === 'slots' ? slots : undefined,
  effect: effect => effect(),
  slots,
}
applyWebClip(context)

const vault = { id: 'vault:${'a'.repeat(64)}', generation: 1 }
const fileRevision = 'file:${'b'.repeat(64)}'
const fileDigest = 'sha256:${'d'.repeat(64)}'
const files = new Map([['One.md', '# One\\n']])
const ok = value => Promise.resolve({ ok: true, value })
const remote = {
  $on: () => () => {},
  tocktutorWorkbench: {
    currentVault: () => ok({ displayPath: '~/Browser Fixture', generation: vault.generation, name: 'Browser Fixture', vault }),
    listTree: () => ok({ complete: true, cursor: null, entries: [...files].map(([path, content]) => ({ kind: 'document', path, revision: fileRevision, size: content.length })), generation: vault.generation, scan: { entries: files.size }, truncated: false, truncationReason: null, warnings: [] }),
    openDocument: async path => ({ ok: true, value: { content: files.get(path) ?? '', digest: fileDigest, generation: vault.generation, path, revision: fileRevision } }),
    readDraft: ({ expectedVault }) => ok({ draft: null, generation: expectedVault.generation }),
    saveDraft: ({ expectedVault }) => ok({ generation: expectedVault.generation }),
    clearDraft: ({ expectedVault }) => ok({ generation: expectedVault.generation }),
    saveDocument: async request => { files.set(request.path, request.content); return { ok: true, value: { generation: request.expectedVault.generation, path: request.path, revision: fileRevision, snapshotId: 'browser-proof', status: 'saved' } } },
    createDocument: ({ path, content, expectedVault }) => { files.set(path, content); return ok({ generation: expectedVault.generation, path, revision: fileRevision, status: 'created' }) },
    outline: ({ path, expectedVault }) => ok({ generation: expectedVault.generation, path, headings: [] }),
    links: ({ path, expectedVault }) => ok({ generation: expectedVault.generation, path, backlinks: [], outgoing: [], complete: true, truncated: false, warnings: [] }),
  },
}

${importReviewFixture}

let renderAssistantPanel = () => null
/* ASSISTANT_APPROVAL_FIXTURE */

function Fixture() {
  const [path, setPath] = useState(location.pathname)
  const navigate = next => { history.pushState({}, '', next); setPath(next) }
  proof.navigateTo = navigate
  useEffect(() => {
    const pop = () => setPath(location.pathname)
    addEventListener('popstate', pop)
    return () => removeEventListener('popstate', pop)
  }, [])
  const renderSlot = (name, owner, options = {}) => {
    if (includeImportReview && name === 'tockteam.tocktutor.workbench.review') return <ImportExportReviewPanel {...owner} remote={reviewRemote} />
    if (includeAssistantApproval && name === 'tockteam.tocktutor.workbench.assistant') return renderAssistantPanel(owner)
    const render = registeredSlots.get(name)
    return render ? render(owner) : options.fallback ?? null
  }
  const activePath = path.startsWith('/tocktutor/') ? decodeURIComponent(path.slice('/tocktutor/'.length)) : null
  return <>
    <TockTutorRoute location={{ pathname: path, search: '', hash: '' }} remote={remote} navigate={navigate} renderSlot={renderSlot} />
  </>
}

window.localStorage.removeItem('tocktutor.webViewer.v1')
createRoot(document.querySelector('main')).render(<Fixture />)
`

function processCensus() {
  const output = execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,lstart=,command='], { encoding: 'utf8', timeout: 5000 })
  const rows = output.split(/\r?\n/u).flatMap(line => {
    const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
    return match ? [{ pid: Number(match[1]), ppid: Number(match[2]), pgid: Number(match[3]), startedAt: match[4], command: match[5] }] : []
  })
  assert.ok(rows.length > 0, 'The process census must return parseable process identities')
  return rows
}

const processIdentity = row => `${row.pid}:${row.pgid}:${row.startedAt}`

function parseArgs(args) {
  const options = { evidence: undefined, report: undefined, timeout: 60000, reviewCancellation: false, assistantApproval: false, marketplaceMetadata: false }
  for (let index = 0; index < args.length; index += 1) {
    const value = args[index]
    if (value === '--evidence') options.evidence = args[++index]
    else if (value === '--report') options.report = args[++index]
    else if (value === '--timeout') options.timeout = Number(args[++index])
    else if (value === '--review-cancellation') options.reviewCancellation = true
    else if (value === '--assistant-approval') options.assistantApproval = true
    else if (value === '--marketplace-metadata') options.marketplaceMetadata = true
    else if (value === '--help') return { help: true }
    else throw new Error(`Unknown argument: ${value}`)
  }
  assert.ok(Number.isSafeInteger(options.timeout) && options.timeout >= 1000 && options.timeout <= 300000, 'Timeout must be 1000..300000 ms')
  assert.ok(!options.marketplaceMetadata || (!options.reviewCancellation && !options.assistantApproval), 'Marketplace metadata mode runs as its own browser proof')
  if (options.evidence !== undefined) {
    const evidence = resolve(options.evidence), parent = realpathSync.native(dirname(evidence))
    const roots = [tmpdir(), '/tmp', '/private/tmp'].map(path => realpathSync.native(path))
    assert.ok(isAbsolute(options.evidence) && roots.some(root => { const rel = relative(root, parent); return rel === '' || rel !== '..' && !rel.startsWith(`..${sep}`) && !isAbsolute(rel) }), 'Evidence must be a fresh directory under an approved temporary root')
    assert.ok(evidence !== parent && resolve(evidence) === evidence, 'Evidence must name a new child directory')
    assert.ok(evidence !== repo && !evidence.startsWith(`${repo}/`), 'Evidence must be outside the repository')
  }
  if (options.report !== undefined) {
    const report = resolve(options.report)
    const parent = realpathSync.native(dirname(report))
    const reportRoot = realpathSync.native(join(repo, '.beads/reports'))
    const child = relative(reportRoot, parent)
    assert.ok(child === '' || child !== '..' && !child.startsWith(`..${sep}`) && !isAbsolute(child), 'Report must remain in the repository report folder')
    assert.ok(report.endsWith('.json'), 'Report must name a fresh JSON file')
    options.report = join(parent, basename(report))
  }
  return options
}

async function main() {
  const options = parseArgs(process.argv.slice(2))
  if (options.help) {
    console.log('Usage: node scripts/tocktutor-web-viewer-proof.mjs [--evidence /tmp/new-owned-dir] [--report .beads/reports/new-proof.json] [--timeout 60000] [--review-cancellation | --assistant-approval | --marketplace-metadata]')
    return
  }
  let ownedRoot = options.evidence ? resolve(options.evidence) : await mkdtemp(join(tmpdir(), 'tocktutor-web-viewer-proof-'))
  if (options.evidence) await mkdir(ownedRoot, { mode: 0o700 })
  ownedRoot = realpathSync.native(ownedRoot)
  const ownedStat = await lstat(ownedRoot)
  assert.ok(ownedStat.isDirectory() && !ownedStat.isSymbolicLink() && ownedStat.uid === process.getuid() && (ownedStat.mode & 0o777) === 0o700, 'Evidence directory must be owned, nonsymlinked, and mode 0700')
  const session = `tocktutor-web-viewer-${process.pid}`
  const baseline = processCensus()
  const observed = new Map()
  const processGroups = new Set()
  const cliRoots = []
  const cliCommands = []
  let server
  let esbuildStopped = false
  let browserOpened = false
  let failure
  const result = {
    schemaVersion: 1,
    proofMode: options.marketplaceMetadata ? 'marketplace-metadata' : 'web-viewer',
    startedAt: new Date().toISOString(),
    rootPid: process.pid,
    session,
    evidenceRoot: ownedRoot,
    geometry: { cssPixels: [1512, 949], deviceScaleFactor: 2, screenshotPixels: [3024, 1898] },
    theme: { requested: 'dark', inlineColorScheme: null, computedColorScheme: null, rootSkin: null, bodySkin: null },
    route: null,
    activePanel: null,
    editorMode: null,
    scenarios: [],
    hostApiCalls: [],
    browserErrors: [],
    externalRequests: [],
    browserWarnings: [],
    visualReadability: null,
    screenshot: null,
    cleanup: { verified: false, remaining: [], processGroups: [], observed: [] },
    passed: false,
  }

  const recordSnapshot = (rows, rootPid = undefined) => {
    const roots = []
    if (rootPid !== undefined) {
      const root = rows.find(row => row.pid === rootPid)
      if (root) {
        processGroups.add(root.pgid)
        roots.push(root.pid)
        observed.set(processIdentity(root), root)
      }
      processGroups.add(rootPid)
      roots.push(rootPid)
    }
    for (const row of rows) {
      if (row.command.includes(session)) {
        processGroups.add(row.pgid)
        roots.push(row.pid)
        observed.set(processIdentity(row), row)
      }
      if (processGroups.has(row.pgid)) observed.set(processIdentity(row), row)
    }
    for (const root of new Set(roots)) {
      for (const row of [rows.find(candidate => candidate.pid === root), ...focusProofDescendants(rows, root)].filter(Boolean)) {
        observed.set(processIdentity(row), row)
        processGroups.add(row.pgid)
      }
    }
    return rows
  }
  const observe = (rootPid = undefined) => recordSnapshot(processCensus(), rootPid)

  const cli = async (...args) => {
    const child = spawn('playwright-cli', [`-s=${session}`, ...args], { cwd: ownedRoot, env: process.env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0, 'Playwright CLI must start with a process id')
    cliRoots.push({ pid: child.pid, pgid: child.pid })
    cliCommands.push(['playwright-cli', `-s=${session}`, ...args])
    let stdout = '', stderr = '', timedOut = false
    child.stdout.setEncoding('utf8').on('data', chunk => { stdout += chunk })
    child.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk })
    observe(child.pid)
    const closed = new Promise((resolveClose, rejectClose) => {
      child.once('error', rejectClose)
      child.once('close', (code, signal) => code === 0 ? resolveClose() : rejectClose(new Error(`playwright-cli failed (${code ?? signal}): ${stdout}${stderr}`)))
    })
    const timer = setTimeout(() => {
      timedOut = true
      void stopChildProcess(child, 250, 500).catch(error => { result.cleanup.timeoutCleanupError = String(error) })
    }, options.timeout)
    try {
      await closed
    } finally {
      clearTimeout(timer)
      observe(child.pid)
    }
    if (timedOut) throw new Error(`playwright-cli timed out after ${options.timeout} ms`)
    await writeFile(join(ownedRoot, 'playwright-output.txt'), stdout + stderr, { flag: 'a', mode: 0o600 })
    if (stdout.includes('### Error')) throw new Error(stdout)
    return stdout
  }

  console.log(JSON.stringify({ event: 'proof-start', rootPid: process.pid, session, evidenceRoot: ownedRoot }))
  try {
    const configPath = join(ownedRoot, 'playwright.json')
    await writeFile(configPath, JSON.stringify({ browser: { browserName: 'chromium', launchOptions: { channel: 'chromium', headless: true, args: ['--use-mock-keychain'] }, contextOptions: { viewport: { width: 1512, height: 949 }, deviceScaleFactor: 2, colorScheme: 'dark' } } }), { mode: 0o600, flag: 'wx' })
    const cssSources = options.marketplaceMetadata ? [
      { base: marketplaceRoot, pattern: 'src/**/*.{ts,tsx}', negated: false },
      { base: join(repo, 'plugins/ui'), pattern: 'src/**/*.{ts,tsx}', negated: false },
    ] : [
      { base: workbenchRoot, pattern: 'src/**/*.{ts,tsx}', negated: false },
      { base: webClipRoot, pattern: 'src/**/*.{ts,tsx}', negated: false },
      { base: join(repo, 'plugins/tocktutor/packages/tockteam-tocktutor-import-export'), pattern: 'src/**/*.{ts,tsx}', negated: false },
      { base: join(repo, 'plugins/ui'), pattern: 'src/**/*.{ts,tsx}', negated: false },
    ]
    if (options.marketplaceMetadata) cssSources.push({ base: repo, pattern: 'src/desktop-onboarding.ts', negated: false })
    if (options.assistantApproval) cssSources.push({ base: assistantRoot, pattern: 'src/**/*.{ts,tsx}', negated: false })
    const css = await buildTailwindCss(repo, cssSources)
    const assistantTailwindCss = options.assistantApproval ? {
      sourceRoot: assistantRoot,
      sourceGlob: 'src/**/*.{ts,tsx}',
      sourceIncluded: cssSources.some(source => source.base === assistantRoot && source.pattern === 'src/**/*.{ts,tsx}'),
      accentBackgroundRuleEmitted: css.includes('.bg-\\[var\\(--tta-accent\\)\\]{background-color:var(--tta-accent)}'),
      primaryForegroundRuleEmitted: css.includes('.text-primary-foreground{color:var(--dsw-alias-label-primary-foreground)}'),
      importantPrimaryForegroundRuleEmitted: css.includes('.text-primary-foreground\\!{color:var(--dsw-alias-label-primary-foreground)!important}'),
    } : null
    if (assistantTailwindCss !== null) assert.ok(assistantTailwindCss.sourceIncluded && assistantTailwindCss.accentBackgroundRuleEmitted && assistantTailwindCss.primaryForegroundRuleEmitted && assistantTailwindCss.importantPrimaryForegroundRuleEmitted, 'Assistant Tailwind sources must emit the approval button color classes')
    const themeSource = await readFile(join(repo, '.stage/dsh-runtime/node_modules/@deepseek-ai/dsh-client-ui-theme/lib/client.js'), 'utf8')
    const themeSheets = [...themeSource.matchAll(/^\s*var \w+_css_default = (".*");$/gm)].map(([, literal]) => JSON.parse(literal))
    assert.equal(themeSheets.length, 6, 'Load all six pinned DSH theme sheets')
    let js
    const globalTypographyCss = options.marketplaceMetadata
      ? '<style>body { margin:0; font:var(--dsw-font-s-14); background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary) } button,input { font:inherit;color:inherit }</style>'
      : ''
    const html = `<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><link rel="icon" href="data:,"><style>${themeSheets.join('\n')}</style>${globalTypographyCss}<style>${css}</style></head><body data-ds-dark-theme style="margin:0"><main style="box-sizing:border-box;height:100vh"></main><script type="module" src="/fixture.js"></script></body></html>`
    server = createServer((request, response) => {
      if (request.url === '/fixture.js') {
        response.setHeader('Content-Type', 'text/javascript')
        response.end(js)
        return
      }
      if (request.url === '/favicon.ico') { response.writeHead(204); response.end(); return }
      response.setHeader('Content-Type', 'text/html; charset=utf-8')
      response.end(html)
    })
    const fixtureSource = options.marketplaceMetadata
      ? marketplaceMetadataFixture
      : fixture.replace('/* ASSISTANT_APPROVAL_FIXTURE */', options.assistantApproval ? assistantApprovalFixture : '')
    const fixtureContents = options.marketplaceMetadata
      ? fixtureSource
      : `const includeImportReview = ${options.reviewCancellation};\nconst includeAssistantApproval = ${options.assistantApproval};\n${fixtureSource}`
    const built = await build({
      stdin: { contents: fixtureContents, resolveDir: options.marketplaceMetadata ? marketplaceRoot : workbenchRoot, loader: 'tsx' },
      bundle: true,
      format: 'esm',
      platform: 'browser',
      write: false,
      loader: { '.svg': 'dataurl', '.woff2': 'dataurl' },
      ...(options.marketplaceMetadata ? { nodePaths: [join(marketplaceRoot, 'node_modules'), join(repo, 'node_modules'), join(repo, 'plugins/ui/node_modules')] } : {}),
    })
    js = built.outputFiles[0].contents
    stop()
    esbuildStopped = true
    await new Promise((resolveListen, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolveListen) })
    const localUrl = options.marketplaceMetadata
      ? `http://127.0.0.1:${server.address().port}/marketplace-metadata`
      : `http://127.0.0.1:${server.address().port}/tocktutor/One.md`
    await cli('open', localUrl, `--config=${configPath}`)
    browserOpened = true
    observe()
    const screenshotPath = join(ownedRoot, options.marketplaceMetadata ? 'tocktutor-marketplace-metadata-proof.png' : 'tocktutor-web-viewer-proof.png')
    const onboardingScreenshotPath = join(ownedRoot, 'tocktutor-desktop-onboarding-disposal-proof.png')
    const program = `async page => {
      const pageErrors = []
      const consoleErrors = []
      const requests = []
      const failedRequests = []
      page.on('pageerror', error => pageErrors.push(error.message))
      page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()) })
      page.on('request', request => requests.push(request.url()))
      page.on('requestfailed', request => failedRequests.push({ url: request.url(), error: request.failure()?.errorText ?? null }))
      await page.addInitScript(() => {
        const errors = []
        Object.defineProperty(window, '__harnessRuntimeErrors', { configurable: false, value: errors })
        addEventListener('error', event => errors.push({ type: 'error', message: event.message, source: event.filename, line: event.lineno }))
        addEventListener('unhandledrejection', event => errors.push({ type: 'unhandledrejection', message: String(event.reason) }))
        const original = console.error.bind(console)
        console.error = (...args) => { errors.push({ type: 'console.error', message: args.map(String).join(' ') }); original(...args) }
      })
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.locator('.tocktutor-workbench[data-phase="ready"]').waitFor()
      const geometry = await page.evaluate(() => [innerWidth, innerHeight, devicePixelRatio])
      if (JSON.stringify(geometry) !== '[1512,949,2]') throw new Error('Browser viewport or device scale mismatch: ' + JSON.stringify(geometry))
      const workspaceButton = page.getByRole('button', { name: 'Workspace', exact: true })
      await workspaceButton.click()
      await page.getByRole('menuitem', { name: 'Web Viewer', exact: true }).click()
      const form = page.getByRole('form', { name: 'Web Viewer Address' })
      await form.waitFor({ state: 'visible' })
      const input = form.getByRole('textbox', { name: 'URL', exact: true })
      const go = form.getByRole('button', { name: 'Go', exact: true })
      const frame = page.frameLocator('webview iframe[title="Approved Viewer Document"]')
      const heading = frame.getByRole('heading', { name: 'Approved Inert Page', exact: true })
      const readViewState = async () => page.evaluate(() => {
        const root = document.querySelector('.tocktutor-workbench')
        const utility = document.querySelector('[aria-label="Workbench Utilities"][data-view="web"]')
        const editor = root?.querySelector('.tocktutor-crepe-editor .ProseMirror, .cm-content, section[aria-label="Reading View"]')
        const editorMode = editor?.matches('.cm-content') ? 'source' : editor?.matches('.ProseMirror') ? 'live-preview' : editor ? 'reading' : null
        const form = utility?.querySelector('form[aria-label="Web Viewer Address"]')
        const frame = utility?.querySelector('webview iframe[title="Approved Viewer Document"]')
        const errors = utility?.querySelectorAll('[role="alert"]') ?? []
        return {
          geometry: [innerWidth, innerHeight, devicePixelRatio],
          route: decodeURIComponent(location.pathname),
          phase: root?.getAttribute('data-phase') ?? null,
          activePanel: utility?.getAttribute('data-view') ?? null,
          panelVisible: utility !== null && !utility.hidden && utility.getBoundingClientRect().width > 0,
          formVisible: form !== null && form.getBoundingClientRect().width > 0,
          urlInput: form?.querySelector('input[aria-label="URL"]')?.value ?? null,
          webViewerMode: form ? 'web-viewer' : null,
          editorMode,
          inlineColorScheme: document.documentElement.style.colorScheme,
          computedColorScheme: getComputedStyle(document.documentElement).colorScheme,
          rootSkin: document.documentElement.dataset.tockteamSkin ?? null,
          bodySkin: document.body.dataset.tockteamSkin ?? null,
          frameSandbox: frame?.getAttribute('sandbox') ?? null,
          frameAllowsScripts: frame?.hasAttribute('allow-scripts') ?? false,
          viewerAlerts: Array.from(errors).map(node => node.innerText.trim()),
          apiCalls: window.__proof.apiCalls,
          approvedDocuments: window.__proof.approvedDocuments.map(({ frameId, html, url }) => ({ frameId, htmlLength: html.length, url })),
          loadUrls: window.__proof.loadUrls,
          unexpectedFetches: window.__proof.unexpectedFetches,
          runtimeErrors: window.__proof.runtimeErrors,
          sidebarRegistered: window.__proof.sidebarRegistered,
        }
      })
      const calls = async () => page.evaluate(() => window.__proof.apiCalls)
      const submitAccepted = async (value, expectedUrl) => {
        await input.fill(value)
        await go.click()
        await heading.waitFor()
        await page.waitForFunction(expected => document.querySelector('form[aria-label="Web Viewer Address"] input[aria-label="URL"]')?.value === expected, expectedUrl)
        const state = await readViewState()
        const last = state.apiCalls.at(-1)
        if (last?.path !== '/web-clip/api/viewer' || last.method !== 'POST' || last.body?.url !== expectedUrl) throw new Error('Normalized Host request mismatch for ' + value + ': ' + JSON.stringify(last))
        if (state.activePanel !== 'web' || state.webViewerMode !== 'web-viewer' || state.frameSandbox !== '' || state.frameAllowsScripts) throw new Error('The Web Viewer did not render the approved page in an inert frame: ' + JSON.stringify(state))
        if (state.viewerAlerts.length !== 0) throw new Error('Unexpected Web Viewer alert after accepted URL: ' + JSON.stringify(state.viewerAlerts))
        return state
      }
      const submitRejected = async (value, label) => {
        const beforeCalls = (await calls()).length
        await input.fill(value)
        await go.click()
        const alert = page.locator('[aria-label="Workbench Utilities"][data-view="web"] [role="alert"]').first()
        await alert.waitFor({ state: 'visible' })
        const after = await calls()
        if (after.length !== beforeCalls) throw new Error('Rejected URL reached the Host API: ' + label)
        const text = await alert.innerText()
        if (!text.trim()) throw new Error('Rejected URL did not explain the validation error: ' + label)
        const state = await readViewState()
        if (state.frameSandbox !== '' || state.apiCalls.length !== beforeCalls) throw new Error('Rejected URL replaced the approved page: ' + label)
        return { input: value, label, alert: text.trim(), hostCallsBefore: beforeCalls, hostCallsAfter: after.length }
      }

      const hostPortState = await submitAccepted('example.com:8080/article', 'https://example.com:8080/article')
      const pageText = await frame.locator('body').innerText()
      if (!pageText.includes('Approved Inert Page') || !pageText.includes('Returned by the controlled Host fixture.')) throw new Error('Approved inert Host page content was not visible: ' + pageText)
      const sandbox = await page.locator('webview iframe[title="Approved Viewer Document"]').getAttribute('sandbox')
      if (sandbox !== '') throw new Error('Approved Host HTML must run without sandbox permissions.')
      const defaultHostnameState = await submitAccepted('example.com/article', 'https://example.com/article')
      const explicitHttpsState = await submitAccepted('HTTPS://Example.COM:443/secure', 'https://example.com/secure')
      const rejections = []
      for (const [value, label] of [
        ['http://127.0.0.1/', 'private IP host'],
        ['http://localhost/', 'local hostname'],
        ['https://user:secret@example.com/', 'embedded credentials'],
        ['javascript:alert(1)', 'javascript scheme'],
        ['file:///etc/passwd', 'file scheme'],
      ]) rejections.push(await submitRejected(value, label))
      const finalState = await submitAccepted('example.com:8080/article', 'https://example.com:8080/article')
      const finalPageText = await frame.locator('body').innerText()
      const errors = await page.evaluate(() => window.__proof.runtimeErrors)
      const requestUrls = requests.filter(url => /^https?:/u.test(url))
      const externalRequests = requestUrls.filter(url => new URL(url).origin !== new URL(${JSON.stringify(localUrl)}).origin)
      const networkEvidence = { requests, failedRequests, externalRequests }
      if (externalRequests.length || failedRequests.length || (await page.evaluate(() => window.__proof.unexpectedFetches.length)) !== 0) throw new Error('Unexpected or failed browser network request: ' + JSON.stringify(networkEvidence))
      if (errors.length || pageErrors.length || consoleErrors.length) throw new Error('Browser runtime errors: ' + JSON.stringify({ errors, pageErrors, consoleErrors }))
      const theme = await page.evaluate(() => ({ inline: document.documentElement.style.colorScheme, computed: getComputedStyle(document.documentElement).colorScheme, rootSkin: document.documentElement.dataset.tockteamSkin ?? null, bodySkin: document.body.dataset.tockteamSkin ?? null }))
      if (theme.inline !== 'dark' || theme.computed !== 'dark' || theme.rootSkin !== null || theme.bodySkin !== null) throw new Error('Canonical dark theme or skin state mismatch: ' + JSON.stringify(theme))
      if (finalState.route !== '/tocktutor/One.md' || finalState.phase !== 'ready' || finalState.activePanel !== 'web' || !finalState.panelVisible || !finalState.formVisible || finalState.editorMode !== 'live-preview') throw new Error('Unexpected visible route, content mode, or panel state: ' + JSON.stringify(finalState))
      if (!finalPageText.includes('Approved Inert Page')) throw new Error('Final approved page content was not visible.')
      const screenshot = ${JSON.stringify(screenshotPath)}
      await page.screenshot({ path: screenshot, scale: 'device' })
      return JSON.stringify({ geometry, theme, route: finalState.route, phase: finalState.phase, activePanel: finalState.activePanel, visibleState: finalState, hostPortState, defaultHostnameState, explicitHttpsState, rejections, pageText: finalPageText, networkEvidence, pageErrors, consoleErrors, screenshot })
    }`
    const output = await cli('run-code', options.marketplaceMetadata ? marketplaceMetadataProgram(screenshotPath, onboardingScreenshotPath) : program)
    const browserResult = extractJSON(output)
    if (options.marketplaceMetadata) {
      result.marketplaceMetadata = browserResult
      result.geometry = browserResult.geometry
      result.route = browserResult.route
      result.phase = 'component-mounted'
      result.activePanel = browserResult.activePanel
      result.visibleState = browserResult.visibleState
      result.visualReadability = browserResult.visualReadability ?? null
      if (browserResult.visualReadability?.passed === false) throw new Error(browserResult.failure ?? 'Marketplace visual readability assertions failed.')
      result.theme = { requested: 'dark', inlineColorScheme: browserResult.theme.inline, computedColorScheme: browserResult.theme.computed, rootSkin: browserResult.theme.rootSkin, bodySkin: browserResult.theme.bodySkin }
      result.scenarios = browserResult.scenarios
      result.onboardingLifecycle = browserResult.onboardingLifecycle
      result.hostApiCalls = browserResult.visibleState.dispatches
      result.browserErrors = browserResult.browserErrors
      result.browserWarnings = browserResult.browserWarnings
      result.externalRequests = browserResult.networkEvidence.externalRequests
      result.networkEvidence = browserResult.networkEvidence
      assert.equal(browserResult.visualReadability?.passed, true, 'Marketplace proof must pass text, font, and contrast checks before capturing screenshots')
      const screenshot = readCaptureFile(browserResult.screenshot, { maxBytes: 16 * 1024 ** 2 })
      assert.equal(screenshot.bytes.toString('ascii', 12, 16), 'IHDR', 'Marketplace screenshot must be a PNG')
      assert.deepEqual([screenshot.bytes.readUInt32BE(16), screenshot.bytes.readUInt32BE(20)], [3024, 1898], 'Marketplace screenshot must be 3024×1898 device pixels')
      result.screenshot = { path: screenshot.path, sha256: screenshot.sha256, bytes: screenshot.bytes.length, identity: screenshot.identity, pixels: [3024, 1898], localOnly: true }
      assert.deepEqual(result.geometry, [1512, 949, 2], 'Marketplace screenshot must use the exact CSS viewport and device scale')
      assert.equal(result.theme.inlineColorScheme, 'dark', 'Marketplace proof must request built-in dark mode')
      assert.equal(result.theme.computedColorScheme, 'dark', 'Marketplace proof must render in dark mode')
      assert.equal(result.theme.rootSkin, null, 'Marketplace proof must not apply a named skin')
      assert.equal(result.theme.bodySkin, null, 'Marketplace proof must not apply a named skin')
      assert.deepEqual(result.browserErrors, [], 'Marketplace browser errors must be empty')
      assert.deepEqual(result.browserWarnings, [], 'Marketplace browser warnings must be empty')
      assert.deepEqual(result.externalRequests, [], 'Marketplace fixture must not make external requests')
      assert.deepEqual(result.networkEvidence.failedRequests, [], 'Marketplace fixture requests must complete')
      assert.equal(browserResult.disposal?.disposed, true, 'Marketplace component must be disposed after the deferred response settles')
      assert.equal(browserResult.onboardingLifecycle?.finalState?.disposed, true, 'Desktop onboarding setup must be disposed after its deferred chooser resolves')
      assert.equal(browserResult.onboardingLifecycle?.finalState?.openPathsCalls, 0, 'Late onboarding chooser results must not start a workspace')
      assert.deepEqual(browserResult.onboardingLifecycle?.finalState?.openedPaths, [], 'Late onboarding chooser paths must not escape into a session')
      assert.equal(browserResult.onboardingLifecycle?.finalState?.dialogCount, 0, 'Disposed Desktop onboarding dialog must stay removed')
      const onboardingScreenshot = readCaptureFile(browserResult.onboardingLifecycle.screenshot, { maxBytes: 16 * 1024 ** 2 })
      assert.equal(onboardingScreenshot.bytes.toString('ascii', 12, 16), 'IHDR', 'Onboarding screenshot must be a PNG')
      assert.deepEqual([onboardingScreenshot.bytes.readUInt32BE(16), onboardingScreenshot.bytes.readUInt32BE(20)], [3024, 1898], 'Onboarding screenshot must be 3024×1898 device pixels')
      result.onboardingLifecycle.screenshot = { path: onboardingScreenshot.path, sha256: onboardingScreenshot.sha256, bytes: onboardingScreenshot.bytes.length, identity: onboardingScreenshot.identity, pixels: [3024, 1898], localOnly: true }
    } else {
    result.geometry = browserResult.geometry
    result.theme = { requested: 'dark', inlineColorScheme: browserResult.theme.inline, computedColorScheme: browserResult.theme.computed, rootSkin: browserResult.theme.rootSkin, bodySkin: browserResult.theme.bodySkin }
    result.route = browserResult.route
    result.phase = browserResult.phase
    result.activePanel = browserResult.activePanel
    result.webViewerMode = browserResult.visibleState.webViewerMode
    result.editorMode = browserResult.visibleState.editorMode
    result.visibleState = browserResult.visibleState
    result.scenarios = [
      { name: 'host-port-prefix', input: 'example.com:8080/article', expectedRequestUrl: 'https://example.com:8080/article', renderedTitle: 'Approved Inert Page', renderedText: browserResult.pageText, passed: true },
      { name: 'default-https-prefix', input: 'example.com/article', expectedRequestUrl: 'https://example.com/article', passed: true },
      { name: 'explicit-https-normalization', input: 'HTTPS://Example.COM:443/secure', expectedRequestUrl: 'https://example.com/secure', passed: true },
      ...browserResult.rejections.map(item => ({ name: 'rejected-' + item.label, ...item, passed: item.hostCallsBefore === item.hostCallsAfter })),
    ]
    result.hostApiCalls = browserResult.visibleState.apiCalls
    result.browserErrors = [...browserResult.visibleState.runtimeErrors, ...browserResult.pageErrors.map(message => ({ type: 'pageerror', message })), ...browserResult.consoleErrors.map(message => ({ type: 'console.error', message }))]
    result.externalRequests = browserResult.networkEvidence.externalRequests
    result.networkEvidence = browserResult.networkEvidence
    const screenshot = readCaptureFile(browserResult.screenshot, { maxBytes: 16 * 1024 ** 2 })
    assert.equal(screenshot.bytes.toString('ascii', 12, 16), 'IHDR', 'Screenshot must be a PNG')
    assert.deepEqual([screenshot.bytes.readUInt32BE(16), screenshot.bytes.readUInt32BE(20)], [3024, 1898], 'Screenshot must be 3024×1898 device pixels')
    result.screenshot = { path: screenshot.path, sha256: screenshot.sha256, bytes: screenshot.bytes.length, identity: screenshot.identity, pixels: [3024, 1898], localOnly: true }
    assert.equal(result.hostApiCalls.at(-1)?.body?.url, 'https://example.com:8080/article', 'Final host:port request must preserve the non-default port')
    assert.deepEqual(result.externalRequests, [], 'Browser fixture must not make actual internet requests')
    assert.deepEqual(result.browserErrors, [], 'Browser errors must be empty')
    if (options.reviewCancellation) {
      result.importReview = extractJSON(await cli('run-code', importReviewProgram(join(ownedRoot, 'tocktutor-import-review-proof.png'))))
      const reviewScreenshot = readCaptureFile(result.importReview.screenshot, { maxBytes: 16 * 1024 ** 2 })
      assert.equal(reviewScreenshot.bytes.toString('ascii', 12, 16), 'IHDR')
      assert.deepEqual([reviewScreenshot.bytes.readUInt32BE(16), reviewScreenshot.bytes.readUInt32BE(20)], [3024, 1898])
      result.importReview.screenshot = { path: reviewScreenshot.path, sha256: reviewScreenshot.sha256, bytes: reviewScreenshot.bytes.length, identity: reviewScreenshot.identity, pixels: [3024, 1898], localOnly: true }
    }
    if (options.assistantApproval) {
      result.assistantApproval = extractJSON(await cli('run-code', assistantApprovalProgram(join(ownedRoot, 'tocktutor-assistant-approval-proof.png'))))
      result.assistantApproval.tailwindCss = assistantTailwindCss
      const approvalScreenshot = readCaptureFile(result.assistantApproval.screenshot, { maxBytes: 16 * 1024 ** 2 })
      assert.equal(approvalScreenshot.bytes.toString('ascii', 12, 16), 'IHDR', 'Assistant screenshot must be a PNG')
      assert.deepEqual([approvalScreenshot.bytes.readUInt32BE(16), approvalScreenshot.bytes.readUInt32BE(20)], [3024, 1898], 'Assistant screenshot must be 3024×1898 device pixels')
      result.assistantApproval.screenshot = { path: approvalScreenshot.path, sha256: approvalScreenshot.sha256, bytes: approvalScreenshot.bytes.length, identity: approvalScreenshot.identity, pixels: [3024, 1898], localOnly: true }
      assert.deepEqual(result.assistantApproval.browserErrors, [], 'Assistant panel browser errors must be empty')
      assert.deepEqual(result.assistantApproval.networkEvidence.externalRequests, [], 'Assistant panel proof must not access external hosts')
      assert.equal(result.assistantApproval.scenarios.length, 2, 'Both assistant approval lifetime scenarios must run')
    }
    }
    result.passed = true
  } catch (error) {
    failure = error
    result.failure = String(error)
    result.stack = error?.stack ?? null
    result.passed = false
    if (browserOpened && !options.marketplaceMetadata) {
      const failureScreenshot = join(ownedRoot, 'failure-state.png')
      try {
        await cli('screenshot', `--filename=${failureScreenshot}`)
        result.failureScreenshot = failureScreenshot
      } catch (screenshotError) { result.failureScreenshotError = String(screenshotError) }
    }
  } finally {
    if (!esbuildStopped) {
      try { stop(); esbuildStopped = true } catch (error) { result.cleanup.esbuildStopError = String(error) }
    }
    if (browserOpened) {
      try { await cli('close') } catch (error) { result.cleanup.closeError = String(error) }
    }
    if (server?.listening) {
      try {
        await new Promise(resolveClose => { server.closeAllConnections?.(); server.close(resolveClose) })
      } catch (error) { result.cleanup.serverCloseError = String(error) }
    }
    try {
      let rows = observe()
      const survivors = () => [...observed.values()].filter(before => rows.some(after => processIdentity(after) === processIdentity(before)))
      const liveOwnedGroups = () => [...processGroups].filter(pgid => rows.some(row => row.pgid === pgid && [...observed.values()].some(before => before.pgid === pgid && processIdentity(before) === processIdentity(row))))
      for (const pgid of liveOwnedGroups()) { try { process.kill(-pgid, 'SIGTERM') } catch (error) { if (error.code !== 'ESRCH') result.cleanup.termError = String(error) } }
      for (const row of survivors()) { try { process.kill(row.pid, 'SIGTERM') } catch (error) { if (error.code !== 'ESRCH') result.cleanup.termError = String(error) } }
      if (observed.size) await new Promise(resolveWait => setTimeout(resolveWait, 300))
      rows = observe()
      for (const pgid of liveOwnedGroups()) { try { process.kill(-pgid, 'SIGKILL') } catch (error) { if (error.code !== 'ESRCH') result.cleanup.killError = String(error) } }
      for (const row of survivors()) { try { process.kill(row.pid, 'SIGKILL') } catch (error) { if (error.code !== 'ESRCH') result.cleanup.killError = String(error) } }
      if (observed.size) await new Promise(resolveWait => setTimeout(resolveWait, 300))
      rows = observe()
      const remaining = survivors()
      result.cleanup.remaining = remaining.map(({ pid, ppid, pgid, startedAt, command }) => ({ pid, ppid, pgid, startedAt, command }))
      result.cleanup.observed = [...observed.values()].map(({ pid, ppid, pgid, startedAt, command }) => ({ pid, ppid, pgid, startedAt, command }))
      result.cleanup.processGroups = [...processGroups]
      result.cleanup.cliRoots = cliRoots
      result.cleanup.baselineSessionRows = baseline.filter(row => row.command.includes(session)).length
      result.cleanup.remainingSessionRows = rows.filter(row => row.command.includes(session)).map(({ pid, ppid, pgid, startedAt, command }) => ({ pid, ppid, pgid, startedAt, command }))
      result.cleanup.serverStopped = server?.listening !== true
      result.cleanup.esbuildStopped = esbuildStopped
      result.cleanup.verified = result.cleanup.remaining.length === 0 && result.cleanup.remainingSessionRows.length === 0 && result.cleanup.serverStopped && result.cleanup.esbuildStopped && !result.cleanup.closeError && !result.cleanup.serverCloseError && !result.cleanup.esbuildStopError
    } catch (error) {
      result.cleanup.censusError = String(error)
      result.cleanup.verified = false
    }
    result.commands = {
      invocation: [process.execPath, ...process.argv.slice(1)],
      playwrightCli: cliCommands,
      browser: 'Chromium headless; --use-mock-keychain; HOME preserved',
      fixtureBuild: 'in-memory esbuild bundle; Tailwind CSS built in memory',
    }
    result.endedAt = new Date().toISOString()
    result.passed = result.passed && result.cleanup.verified
    result.gaps = options.marketplaceMetadata ? [
      'The actual Marketplace apply() and settings.plugins.tab component plus src/desktop-onboarding.ts are bundled from current source. The bridge, catalog, locale service, credentials adapter, workspace chooser, and deferred replies use disposable in-memory fixtures; this proof does not start the full DSH client or Desktop shell.',
      'Repository metadata responses are controlled deferred fixture values; no actual Marketplace network, repository, or native operation is invoked.',
      'The screenshot remains in the isolated temporary evidence directory and has not been published to the TockTutor gallery.',
    ] : [
      'The form, route, client API normalization, Host response parsing, and document-approval call use current source. Electron WebView methods and the Desktop authorization bridge use a local adapter; this proof does not start Electron.',
      'The Host fetch is controlled and local to the page. The returned inert HTML is rendered through a sandboxed srcdoc iframe; no actual internet request is made.',
      ...(options.assistantApproval ? ['The assistant approval proof mounts the current TockTutorAssistantPanel through the real TockTutor Workbench assistant slot and opens it through the visible Open Assistant control. Session, conversation, vault, queue, and Host adapters are isolated in memory; this does not run the complete application route, start the DSH agent, or invoke a real vault mutation. The assistant package source is included in the Tailwind scan, and the proof records the emitted approval button color rules and computed theme values.'] : []),
      'The screenshot remains in the isolated temporary evidence directory and has not been published to the TockTutor gallery.',
    ]
    try { await writeFile(join(ownedRoot, 'proof.json'), JSON.stringify(result, null, 2) + '\n', { mode: 0o600, flag: 'wx' }) } catch (error) { result.cleanup.proofWriteError = String(error); result.passed = false }
    if (options.report !== undefined) {
      try {
        const report = {
          schemaVersion: 1,
          title: options.marketplaceMetadata ? 'TockTutor Marketplace Metadata Browser Verification' : 'TockTutor Web Viewer Browser Verification',
          date: result.startedAt.slice(0, 10),
          findingCount: 0,
          outcome: result.passed ? 'passed' : 'failed',
          commands: result.commands,
          coverage: {
            assertions: result.scenarios,
            hostApiCalls: result.hostApiCalls,
            geometry: result.geometry,
            theme: result.theme,
            route: result.route,
            phase: result.phase,
            activePanel: result.activePanel,
            webViewerMode: result.webViewerMode,
            editorMode: result.editorMode,
            visibleState: result.visibleState,
            browserErrors: result.browserErrors,
            externalRequests: result.externalRequests,
            browserWarnings: result.browserWarnings,
            visualReadability: result.visualReadability,
            cleanup: result.cleanup,
            importReview: result.importReview ?? null,
            assistantApproval: result.assistantApproval ?? null,
            marketplaceMetadata: result.marketplaceMetadata ?? null,
            onboardingLifecycle: result.onboardingLifecycle ?? null,
          },
          evidence: {
            directory: ownedRoot,
            proof: join(ownedRoot, 'proof.json'),
            screenshot: result.screenshot,
            onboardingScreenshot: result.onboardingLifecycle?.screenshot ?? null,
            publication: 'not published; parent must inspect and use the allowlisted transactional publication workflow',
          },
          gaps: result.gaps,
          failure: result.failure ?? null,
        }
        await writeFile(options.report, JSON.stringify(report, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
        result.report = options.report
      } catch (error) {
        result.reportWriteError = String(error)
        result.passed = false
      }
    }
  }
  console.log(JSON.stringify({ event: 'proof-end', rootPid: process.pid, passed: result.passed, cleanupVerified: result.cleanup.verified, evidenceRoot: ownedRoot, report: result.report ?? null }))
  if (failure || !result.passed) throw new Error(`Web Viewer proof failed: ${result.failure ?? JSON.stringify(result.cleanup)}`)
}

function extractJSON(output) {
  const line = String(output).split(/\r?\n/u).find(value => value.startsWith('{') || value.startsWith('"'))
  assert.ok(line, 'Playwright did not return JSON state')
  const parsed = JSON.parse(line)
  if (typeof parsed === 'string') {
    try { return JSON.parse(parsed) } catch { return parsed }
  }
  return parsed
}

if (process.argv[1] === new URL(import.meta.url).pathname) main().catch(error => { console.error(String(error)); process.exitCode = 1 })
