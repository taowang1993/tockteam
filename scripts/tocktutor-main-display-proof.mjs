// Human-authorized main-display Desktop verification. Never attaches to a user app.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { prepareGraphProof } from './tocktutor-graph-proof.mjs'
import { captureRun, resolvePlaywrightBinding, selectSurfaces } from './capture-tocktutor.mjs'
import { spawnOwnedChild as spawn, stopOwnedChild } from './trusted-raycast-process.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600 })
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const census = () => execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,lstart=,command='], { encoding: 'utf8', timeout: 5000 }).split('\n').flatMap(line => {
  const m = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
  return m ? [{ pid: Number(m[1]), parent: Number(m[2]), group: Number(m[3]), birth: m[4], command: m[5] }] : []
})
const identity = row => `${row.pid}:${row.birth}`
export function collectMainDisplayProcesses(rows, observed) {
  const owned = new Set(rows.filter(row => observed.has(identity(row))).map(row => row.pid))
  let changed = true
  while (changed) { changed = false; for (const row of rows) if (owned.has(row.parent) && !owned.has(row.pid)) { owned.add(row.pid); changed = true } }
  for (const row of rows) if (owned.has(row.pid)) observed.set(identity(row), row)
  return rows.filter(row => observed.has(identity(row)))
}

export async function superviseMainDisplayCapture({ capture, inspect, stop, cleanup, intervalMs = 200 }) {
  const controller = new AbortController()
  let timer, stopPromise, rejectFault
  const errors = []
  const recordFailure = error => {
    if (!errors.some(saved => saved === error || saved instanceof Error && error instanceof Error && saved.name === error.name && saved.message === error.message)) errors.push(error)
  }
  const fault = new Promise((_resolve, reject) => { rejectFault = reject })
  const stopOnce = () => { stopPromise ??= Promise.resolve().then(stop).catch(recordFailure) }
  const interrupt = error => { recordFailure(error); controller.abort(error); stopOnce() }
  const fail = error => { interrupt(error); rejectFault(error) }
  const inspectTerminal = () => { try { inspect() } catch (error) { interrupt(error) } }
  try {
    inspect()
    timer = setInterval(() => { try { inspect() } catch (error) { fail(error) } }, intervalMs)
    return await Promise.race([Promise.resolve().then(() => capture(controller.signal)), fault])
  } catch (error) {
    interrupt(error)
    throw error
  } finally {
    try {
      try { await stopPromise; await cleanup?.(controller.signal) }
      catch (error) { interrupt(error) }
      await stopPromise
      const previousStop = stopPromise
      inspectTerminal()
      await stopPromise
      if (stopPromise !== previousStop) inspectTerminal()
    } finally { clearInterval(timer) }
    if (errors.length > 1) throw new AggregateError(errors, 'Capture or cleanup failed')
    if (errors.length) throw errors[0]
  }
}
const portForRun = () => new Promise((resolve, reject) => {
  const server = createServer()
  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(error => error ? reject(error) : resolve(port)) })
})

async function main() {
  const { values } = parseArgs({ options: {
    'main-display-authorized': { type: 'boolean' },
    'playwright-module': { type: 'string' },
    surface: { type: 'string', default: 'reading,live-preview,source' },
  } })
  assert.equal(values['main-display-authorized'], true, 'Requires direct human main-display authorization')
  const binding = resolvePlaywrightBinding(values['playwright-module'])
  const selected = selectSurfaces(values.surface)
  assert.ok(selected.every(surface => !['web-viewer', 'marketplace'].includes(surface.id)), 'Network-dependent scenes are outside this offline proof')
  const privateRoot = realpathSync(mkdtempSync('/tmp/tocktutor-main-display.noindex-'))
  const report = { startedAt: new Date().toISOString(), privateRoot, sourceRevision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(),
    authorization: { source: 'Direct human instruction in this conversation on2026-10-23', text: 'You can launch electron in the main display.', provider: 'user-authorized-main-display', extendedDisplayGuardUsed: false },
    selected: selected.map(surface => surface.id), launched: false, checksPassed: false, cleanupPassed: false, publication: false,
    qualifications: ['Real Desktop with isolated fixture; no user app/profile/clipboard/Keychain or Raycast extension/account use.', 'Renderer emulation does not prove physical window size or native permission/dialog/installed-app behavior.', 'No human visual acceptance is inferred.'] }
  console.log(JSON.stringify({ phase: 'preparing', privateRoot }))
  let child, capture, rootIdentity, securityAgentAppeared = false
  const observed = new Map(), preexistingSecurity = new Set(census().filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command)).map(identity))
  const output = []
  const outputs = [
    ...read(join(repo, '.beads/reports/2026-10-21-tocktutor-current-root-reproducibility.json')).outputs,
    ...read(join(repo, '.beads/reports/2026-10-20-tocktutor-final-nested-rebuild.json')).reproducible.files,
  ]
  for (const file of outputs) assert.equal(hash(readFileSync(join(repo, file.path))), file.sha256)
  report.protectedOutputCount = outputs.length
  try {
    const prepared = prepareGraphProof({ privateRoot, resources: join(repo, '.stage'), playwrightModule: values['playwright-module'], allowCurrentStage: true })
    const plan = read(prepared.preparedPath)
    const fixtures = {
      'comparison.md': '---\ntags: [review, markdown]\nstatus: Ready\n---\n# Markdown Rendering Lab\n\nGraph reliability: highlighting, and inline code in one paragraph.\n\n**Bold** and *italic*, ==highlighting==, and `inline code`.\n\n## Formatting\n\n- First item\n- Second item\n\n> A callout for the review.\n\n[[Z000]] [[Z002]] ![[pic.png]]\n\n' + Array.from({ length: 8 }, (_, i) => `### Reading Section ${i + 1}\n\nA complete paragraph for scrolling and editor verification.\n\n`).join('') + '## Data\n\n| Name | Status |\n| --- | --- |\n| Lesson | Ready |\n\n## Code and Notes\n\n```ts\nconst lesson = "Ready"\n```\n\n### Small Heading\n\nA final note.\n',
      'Viewer.md': '# Image Viewer\n\n![[pic.png]]\n',
      'Images.md': '# Images in Your Notes\n\n![[pic.png|320]]\n',
      'Diagrams.md': '# Migration Diagrams\n\n```mermaid\nflowchart LR\n  A[Lesson] --> B[Review]\n```\n',
      'Notes/Welcome.md': '# Welcome\n\n![[pic.png]]\n',
      'Bases/Lessons.base': 'views:\n  - type: table\n    name: Lesson\n',
      'Boards/Lesson.canvas': JSON.stringify({ nodes: [{ id: 'lesson', type: 'text', text: '# Lesson\n\nCanvas review.', x: 0, y: 0, width: 350, height: 200 }], edges: [] }),
    }
    for (const [path, text] of Object.entries(fixtures)) {
      const destination = join(plan.fixtureRoot, path)
      mkdirSync(resolve(destination, '..'), { recursive: true })
      writeFileSync(destination, text, { mode: 0o600 })
      plan.files[path] = hash(Buffer.from(text))
    }
    plan.approvedSurfaces = selected.map(surface => surface.id)
    save(prepared.preparedPath, plan)
    // A run-specific entry contains inputs only; reusable launch behavior stays here.
    writeFileSync(prepared.entry, `import { bootMainDisplayProof } from ${JSON.stringify(pathToFileURL(import.meta.filename).href)};\nbootMainDisplayProof(${JSON.stringify(prepared.preparedPath)});\n`, { mode: 0o600 })
    const electron = realpathSync(join(repo, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'))
    assert.equal(readFileSync(join(repo, 'node_modules/electron/dist/version'), 'utf8').trim().replace(/^v/u, ''), read(join(repo, 'node_modules/electron/package.json')).version)
    const userData = join(privateRoot, 'user-data'), port = await portForRun()
    mkdirSync(userData, { mode: 0o700 })
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^(?:DSH_|TOCKTEAM_|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/u.test(key)))
    env.TOCKTEAM_MAIN_DISPLAY_REVIEW = '1'
    const launchedAt = new Date().toISOString()
    child = spawn(electron, ['--use-mock-keychain', `--user-data-dir=${userData}`, '--remote-debugging-address=127.0.0.1', `--remote-debugging-port=${port}`, prepared.entry], { cwd: privateRoot, env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    report.launched = true
    report.launch = { rootPid: child.pid, executable: electron, executableSha256: hash(readFileSync(electron)), args: child.spawnargs.slice(1), launchedAt, preservedHome: env.HOME }
    for (const stream of [child.stdout, child.stderr]) stream.on('data', bytes => { output.push(bytes.toString()); if (output.join('').length > 1000000) output.shift() })
    const observe = () => {
      const rows = census()
      if (!rootIdentity) {
        const root = rows.find(row => row.pid === child.pid && row.parent === process.pid && row.group === child.pid)
        assert.ok(root, 'Fresh Electron parent/group identity was not observed')
        rootIdentity = identity(root)
        observed.set(rootIdentity, root)
        report.launch.nativeIdentity = root
      }
      collectMainDisplayProcesses(rows, observed)
      if (rows.some(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !preexistingSecurity.has(identity(row)))) {
        securityAgentAppeared = true
        throw new Error('SecurityAgent appeared; stop and inspect the owned tree')
      }
    }
    capture = await superviseMainDisplayCapture({ inspect: observe, stop: () => stopOwnedChild(child, 500, true), capture: async signal => {
      const readyDeadline = Date.now() + 90000
      while (!existsSync(join(privateRoot, 'main-display.json'))) {
        signal.throwIfAborted()
        assert.equal(child.exitCode, null, `Electron exited before Desktop setup: ${output.join('').slice(-8000)}`)
        assert.equal(child.signalCode, null, `Electron stopped before Desktop setup: ${output.join('').slice(-8000)}`)
        assert.ok(Date.now() < readyDeadline, 'Desktop setup timed out')
        await wait(100)
      }
      report.display = read(join(privateRoot, 'main-display.json'))
      assert.equal(report.display.onMainDisplay, true)
      plan.owned = { id: `main-display-${child.pid}`, rootPid: child.pid, cdpEndpoint: `http://127.0.0.1:${port}/`, entry: prepared.entry, displayId: report.display.displayId, provider: 'user-authorized-main-display' }
      Object.assign(plan, { launchedAt, workDeadline: new Date(Date.parse(launchedAt) + 360000).toISOString(), cleanupDeadline: new Date(Date.parse(launchedAt) + 480000).toISOString(), playwrightBinding: binding.proof })
      save(join(privateRoot, 'plan.json'), plan)
      console.log(JSON.stringify({ phase: 'launched', privateRoot, rootPid: child.pid, endpoint: plan.owned.cdpEndpoint }))
      return await captureRun(plan, selected, binding.chromium, { signal })
    } })
    report.capture = { output: capture.output, proof: join(capture.output, 'proof.json'), captureChecksPassed: capture.proof.captureChecksPassed, screenshots: capture.proof.captures.map(({ path, sha256, pixels, surface }) => ({ path, sha256, pixels, surface })) }
    assert.ok(!securityAgentAppeared, 'SecurityAgent appeared during the run')
    assert.equal(capture.proof.captureChecksPassed, true, capture.proof.failure)
    report.checksPassed = true
  } catch (error) {
    report.failure = error.stack ?? String(error)
  } finally {
    if (child) {
      try {
      await stopOwnedChild(child, 3000, true).catch(error => { report.cleanupFailure = String(error) })
      // DSH may own a detached group. Check each recorded birth before signaling it.
      for (let phase = 0; phase < 3; phase++) {
        const rows = census(), current = collectMainDisplayProcesses(rows, observed)
        if (!current.length) break
        for (const row of current) { try { process.kill(row.pid, phase < 2 ? 'SIGTERM' : 'SIGKILL') } catch (error) { if (error.code !== 'ESRCH') throw error } }
        await wait(phase < 2 ? 800 : 300)
      }
      report.observedProcessTree = [...observed.values()]
      const rows = census()
      report.remainingOwned = collectMainDisplayProcesses(rows, observed)
      report.unownedMarkerMatches = rows.filter(row => !observed.has(identity(row)) && row.command.includes(privateRoot))
      report.cleanupPassed = !report.cleanupFailure && report.remainingOwned.length === 0 && report.unownedMarkerMatches.length === 0
      report.exit = { code: child.exitCode, signal: child.signalCode }
      } catch (error) { report.cleanupFailure = String(error); report.cleanupPassed = false }
    } else report.cleanupPassed = true
    report.securityAgentAppeared = securityAgentAppeared
    report.output = output.join('')
    report.changedOutputs = outputs.filter(file => hash(readFileSync(join(repo, file.path))) !== file.sha256)
    report.endedAt = new Date().toISOString()
    save(join(privateRoot, 'result.json'), report)
    console.log(JSON.stringify({ phase: 'terminal', report: join(privateRoot, 'result.json'), checksPassed: report.checksPassed, cleanupPassed: report.cleanupPassed, failure: report.failure }))
  }
  if (!report.checksPassed || !report.cleanupPassed || report.changedOutputs.length) process.exitCode = 1
}

export async function bootMainDisplayProof(preparedPath) {
  const electron = await import('electron')
  assert.equal(process.env.TOCKTEAM_MAIN_DISPLAY_REVIEW, '1')
  assert.ok(electron.app.commandLine.hasSwitch('use-mock-keychain'))
  const { bootGraphProof } = await import('./tocktutor-graph-proof.mjs')
  bootGraphProof(preparedPath, { electron, authorization: 'user-approved-main-display' })
  await electron.app.whenReady()
  const primary = electron.screen.getPrimaryDisplay()
  electron.app.on('browser-window-created', (_event, window) => {
    if (window.isDestroyed()) return
    window.setPosition(primary.workArea.x, primary.workArea.y)
    const actual = electron.screen.getDisplayMatching(window.getBounds())
    save(join(read(preparedPath).privateRoot, 'main-display.json'), { displayId: actual.id, primaryDisplayId: primary.id, windowId: window.id, bounds: window.getBounds(), workArea: primary.workArea, onMainDisplay: actual.id === primary.id, provider: 'user-authorized-main-display' })
  })
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main().catch(error => { console.error(error); process.exitCode = 1 })
