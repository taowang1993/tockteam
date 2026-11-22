// Explicitly authorized, offline first-party Raycast verification on the main display.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { isAbsolute, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { stop } from 'esbuild'
import { prepareCommandOwnerPreview, prepareInternalLinkPreview } from './user-raycast-command-owner-proof.mjs'
import { prepareArgumentPreview } from './user-raycast-argument-proof.mjs'
import { prepareNativeMenuPreview } from './raycast-native-menu-proof.mjs'
import { prepareReviewedCommandPreview } from './user-raycast-reviewed-command-proof.mjs'
import { prepareFormKeysPreview } from './user-raycast-form-keys-proof.mjs'
import { prepareInstallationPreview } from './user-raycast-installation-proof.mjs'
import { prepareNativeInteractionPreview } from './user-raycast-native-interaction-proof.mjs'
import { ownedWorkbenchEffectsScope, prepareOwnedWorkbenchEffectsPreview } from './raycast-owned-workbench-effects-proof.mjs'
import { ownedExternalEffectsScope, prepareOwnedExternalEffectsPreview } from './raycast-owned-external-effects-proof.mjs'
import { removeOwnedExternalReceiverApp } from './raycast-owned-external-receiver-runtime.mjs'
import { resolvePlaywrightBinding } from './capture-tocktutor.mjs'
import { collectMainDisplayProcesses, superviseMainDisplayCapture } from './tocktutor-main-display-proof.mjs'
import { spawnOwnedChild as spawn, stopOwnedChild, watchTrackedChild, hasOwnedChildRetired } from './trusted-raycast-process.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const identity = row => `${row.pid}:${row.birth}`
const census = () => execFileSync('/bin/ps', ['-axo', 'pid=,ppid=,pgid=,lstart=,command='], { encoding: 'utf8', timeout: 5000 }).split('\n').flatMap(line => {
  const match = line.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\S+\s+\S+\s+\S+\s+\S+\s+\S+)\s+(.+)$/u)
  return match ? [{ pid: Number(match[1]), parent: Number(match[2]), group: Number(match[3]), birth: match[4], command: match[5] }] : []
})

export function mainDisplayProofScene(name) {
  if (name === 'internal-links') return { script: 'user-raycast-command-owner-proof.mjs', prepare: prepareInternalLinkPreview }
  if (name === 'command-owner') return { script: 'user-raycast-command-owner-proof.mjs', prepare: prepareCommandOwnerPreview }
  if (name === 'arguments') return { script: 'user-raycast-argument-proof.mjs', prepare: prepareArgumentPreview }
  if (name === 'native-interaction') return { script: 'user-raycast-native-interaction-proof.mjs', prepare: prepareNativeInteractionPreview, workMs: 30 * 60 * 1000 }
  if (name === 'workbench-effects') return { script: 'raycast-owned-workbench-effects-proof.mjs', prepare: prepareOwnedWorkbenchEffectsPreview }
  if (name === 'external-effects') return { script: 'raycast-owned-external-effects-proof.mjs', prepare: prepareOwnedExternalEffectsPreview }
  if (name === 'native-menu') return { script: 'raycast-native-menu-proof.mjs', prepare: prepareNativeMenuPreview }
  if (name === 'reviewed-command') return { script: 'user-raycast-reviewed-command-proof.mjs', prepare: prepareReviewedCommandPreview }
  if (name === 'form-keys') return { script: 'user-raycast-form-keys-proof.mjs', prepare: prepareFormKeysPreview }
  if (name === 'installation-selection') return { script: 'user-raycast-installation-proof.mjs', prepare: prepareInstallationPreview }
  throw Error('Choose an existing offline first-party scene')
}

export function mainDisplayLaunchSpec(options) {
  assert.equal(options.authorized, true, 'Requires direct human main-display authorization')
  assert.ok(Number.isSafeInteger(options.port) && options.port > 0 && options.port <= 65535, 'Invalid debug port')
  for (const name of ['entry', 'userData', 'temporary']) assert.ok(isAbsolute(options[name]), `Expected absolute ${name}`)
  const env = Object.fromEntries(Object.entries(options.env).filter(([key]) => !/^(?:DSH_|TOCKTEAM_|ELECTRON_RUN_AS_NODE$|NODE_OPTIONS$)/u.test(key)))
  Object.assign(env, { TMPDIR: options.temporary, TMP: options.temporary, TEMP: options.temporary })
  return { args: ['--use-mock-keychain', `--user-data-dir=${options.userData}`, '--remote-debugging-address=127.0.0.1', `--remote-debugging-port=${options.port}`, options.entry], env }
}

const freePort = () => new Promise((resolve, reject) => {
  const server = createServer()
  server.once('error', reject)
  server.listen(0, '127.0.0.1', () => { const port = server.address().port; server.close(error => error ? reject(error) : resolve(port)) })
})

export function armMainDisplayWindows(app, screen, root) {
  let firstWindow
  app.on('browser-window-created', (_event, window) => {
    firstWindow ??= window
    const canonical = window === firstWindow
    const primary = screen.getPrimaryDisplay()
    window.setPosition(primary.workArea.x, primary.workArea.y)
    window.webContents.once('did-finish-load', () => {
      const actual = screen.getDisplayMatching(window.getBounds())
      const record = { provider: 'user-authorized-main-display', primaryDisplayId: primary.id, displayId: actual.id, windowId: window.id, bounds: window.getBounds(), workArea: primary.workArea, onMainDisplay: actual.id === primary.id }
      save(join(root, 'display-window-' + window.id + '.json'), record)
      if (canonical) save(join(root, 'display.json'), record)
    })
  })
}

export async function bootRaycastMainDisplay(root) {
  const { app, screen } = await import('electron')
  assert.ok(app.commandLine.hasSwitch('use-mock-keychain'))
  assert.equal(app.getPath('userData'), join(root, 'user-data'))
  armMainDisplayWindows(app, screen, root)
  await import(pathToFileURL(join(root, 'entry.mjs')).href)
}

async function main() {
  const workbenchOptions = { 'workbench-effects-approved': { type: 'boolean' }, ...Object.fromEntries(['native', 'preparer'].flatMap(key => ['path', 'sha256'].map(field => ['workbench-' + key + '-' + field, { type: 'string' }]))) }
  const externalOptions = { 'external-effects-approved': { type: 'boolean' }, 'external-paste-only': { type: 'boolean' }, ...Object.fromEntries(['native', 'preparer', 'selection-helper', 'receiver'].flatMap(key => ['path', 'sha256'].map(field => ['external-' + key + '-' + field, { type: 'string' }]))) }
  const { values } = parseArgs({ options: { 'main-display-authorized': { type: 'boolean' }, 'authorization-text': { type: 'string' }, 'authorization-date': { type: 'string' }, 'playwright-module': { type: 'string' }, scene: { type: 'string', default: 'command-owner' }, 'native-interaction-approved': { type: 'boolean' }, 'native-chooser-only': { type: 'boolean' }, 'native-authorization-text': { type: 'string' }, 'native-authorization-date': { type: 'string' }, 'reviewed-runtime-approved': { type: 'boolean' }, 'reviewed-proof': { type: 'string' }, 'reviewed-folder': { type: 'string' }, 'reviewed-command': { type: 'string' }, 'chrome-fixtures': { type: 'string' }, ...workbenchOptions, ...externalOptions } })
  assert.equal(values['main-display-authorized'], true, 'Requires direct human main-display authorization')
  assert.ok(values['authorization-text']?.trim() && /^\d{4}-\d{2}-\d{2}$/u.test(values['authorization-date'] ?? ''), 'Record the direct human authorization text and date')
  assert.equal(process.platform, 'darwin')
  const scene = mainDisplayProofScene(values.scene)
  if (values['native-chooser-only']) assert.equal(values.scene, 'native-interaction', '--native-chooser-only is available only for --scene=native-interaction')
  if (values['workbench-effects-approved']) assert.equal(values.scene, 'workbench-effects', 'Selection/Paste approval is scene-specific')
  const workbenchScope = values.scene === 'workbench-effects' ? ownedWorkbenchEffectsScope(values) : undefined
  if (values['external-effects-approved']) assert.equal(values.scene, 'external-effects', 'External selection/Paste approval is scene-specific')
  if (values['external-paste-only']) assert.equal(values.scene, 'external-effects', 'External case selector is scene-specific')
  const externalScope = values.scene === 'external-effects' ? ownedExternalEffectsScope(values) : undefined
  if (values.scene === 'native-interaction') {
    assert.equal(values['native-interaction-approved'], true, 'Requires separate native interaction approval')
    assert.ok(values['native-authorization-text']?.trim() && /^\d{4}-\d{2}-\d{2}$/u.test(values['native-authorization-date'] ?? ''), 'Record the fresh native interaction approval text and date')
  }
  if (values.scene === 'reviewed-command') {
    assert.equal(values['reviewed-runtime-approved'], true, 'Requires separate reviewed runtime approval')
    for (const name of ['reviewed-proof', 'reviewed-folder', 'reviewed-command']) assert.ok(values[name]?.trim(), `Missing ${name}`)
  }
  const binding = resolvePlaywrightBinding(values['playwright-module'])
  const tracked = execFileSync('/usr/bin/git', ['ls-files', '-z'], { cwd: repo, maxBuffer: 16 * 1024 * 1024 }).toString().split('\0').filter(Boolean)
  const outputs = execFileSync('rg', ['--files', '--hidden', '--no-ignore', 'dist'], { cwd: repo, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).trim().split('\n')
  const paths = [...new Set([...tracked, ...outputs, 'scripts/user-raycast-main-display-proof.mjs', 'tests/user-raycast-main-display-proof.test.ts'])].filter(path => !lstatSync(join(repo, path)).isDirectory())
  const protectedFiles = paths.map(path => ({ path: join(repo, path), sha256: hash(readFileSync(join(repo, path))) }))
  const root = realpathSync(mkdtempSync('/tmp/raycast-main-display.noindex-')), rootStat = lstatSync(root)
  console.log(JSON.stringify({ phase: 'owned-root', root, identity: { dev: rootStat.dev, ino: rootStat.ino, uid: rootStat.uid, mode: rootStat.mode } }))
  const now = Date.now(), workMs = scene.workMs ?? 600000, scope = { workEnd: now + workMs, captureEnd: now + workMs - 60000, sourceReadonlyPins: protectedFiles.filter(pin => /\/(?:src|scripts|tests)\//u.test(pin.path) && !pin.path.includes('/plugins/')) }
  if (values.scene === 'reviewed-command') scope.reviewed = { approved: true, proof: values['reviewed-proof'], folder: values['reviewed-folder'], command: values['reviewed-command'], chromeFixtures: values['chrome-fixtures'] }
  if (values.scene === 'native-interaction') scope.nativeInteractionApproval = { approved: true, text: values['native-authorization-text'], date: values['native-authorization-date'] }
  if (values['native-chooser-only']) scope.nativeChooserOnly = true
  if (workbenchScope) Object.assign(scope, workbenchScope)
  if (externalScope) Object.assign(scope, externalScope)
  save(join(root, 'scope.json'), scope)
  const report = { startedAt: new Date(now).toISOString(), privateRoot: root, scene: values.scene, revision: execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), authorization: { text: values['authorization-text'], date: values['authorization-date'], provider: 'user-authorized-main-display', extendedDisplayGuardUsed: false }, playwright: binding.proof, launched: false, checksPassed: false, cleanupPassed: false, publication: false }
  const observed = new Map(), owned = [], output = []
  const preexistingSecurity = new Set(census().filter(row => /\/SecurityAgent(?:\s|$)/u.test(row.command)).map(identity))
  let electronChild, captureChild, nativeExecutable, externalPrepared, securityAgentAppeared = false
  if (scope.nativeInteractionApproval) report.nativeInteractionAuthorization = scope.nativeInteractionApproval
  if (workbenchScope) report.workbenchEffectsAuthorization = { ...workbenchScope.workbenchEffectsApproval, approvalReceiptVerified: false, originalClipboardSavedOrRestored: false }
  if (externalScope) report.externalEffectsAuthorization = { ...externalScope.externalEffectsApproval, caseIndexes: externalScope.externalEffectCaseIndexes, approvalReceiptVerified: false, originalClipboardSavedOrRestored: false }
  const observe = () => {
    assert.ok(Date.now() < scope.workEnd, 'Main-display proof deadline exceeded')
    const rows = census()
    collectMainDisplayProcesses(rows, observed)
    if (nativeExecutable && rows.some(row => (row.command === nativeExecutable || row.command.startsWith(nativeExecutable + ' ')) && (!electronChild || row.pid !== electronChild.pid))) throw Error('Another generic Electron instance prevents unique native app ownership')
    if (rows.some(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !preexistingSecurity.has(identity(row)))) {
      securityAgentAppeared = true
      throw Error('SecurityAgent appeared; stopping the owned proof')
    }
  }
  const own = child => {
    const item = { child, stop: undefined, identity: undefined }
    owned.push(item)
    item.stop = watchTrackedChild(child)
    for (const stream of [child.stdout, child.stderr]) stream.on('data', bytes => { output.push(bytes.toString()); if (output.join('').length > 1000000) output.shift() })
    child.on('error', error => output.push(String(error)))
    const row = census().find(row => row.pid === child.pid && row.parent === process.pid && row.group === child.pid)
    assert.ok(row, 'Fresh child parent/group identity was not observed')
    item.identity = identity(row); observed.set(item.identity, row)
  }
  let stopping
  const stopOwned = () => stopping ??= (async () => {
    const failures = []
    for (const item of [...owned].reverse()) {
      try { collectMainDisplayProcesses(census(), observed) } catch (error) { failures.push(String(error)) }
      try {
        if (item.stop) await item.stop(1000)
        else await stopOwnedChild(item.child, 1000, true)
        assert.equal(hasOwnedChildRetired(item.child, { group: true }), true, 'Owned child group retirement was not certified')
      } catch (error) { failures.push(String(error)) }
    }
    if (failures.length) throw Error(failures.join('\n'))
  })()
  try {
    console.log(JSON.stringify({ phase: 'preparing', root }))
    // Preparation can start esbuild's service before Electron exists. Track its
    // actual parent/birth too; marker matching alone cannot find that service.
    const supervisor = census().find(row => row.pid === process.pid)
    assert.ok(supervisor)
    const preparation = new Map([[identity(supervisor), supervisor]])
    const observePreparation = () => {
      observe()
      const rows = census().filter(row => row.command !== '/bin/ps -axo pid=,ppid=,pgid=,lstart=,command=')
      for (const row of collectMainDisplayProcesses(rows, preparation)) if (row.pid !== process.pid) observed.set(identity(row), row)
    }
    try { await superviseMainDisplayCapture({ capture: () => scene.prepare(root, scope), inspect: observePreparation, stop: async () => { stop(); await stopOwned() } }) }
    finally { stop() }
    const prepared = read(join(root, 'prepared.json')), entry = join(root, 'main-display-entry.mjs')
    if (externalScope) externalPrepared = prepared.receiverPreparation
    writeFileSync(entry, `import{bootRaycastMainDisplay}from ${JSON.stringify(pathToFileURL(import.meta.filename).href)};await bootRaycastMainDisplay(${JSON.stringify(root)});\n`, { mode: 0o600, flag: 'wx' })
    const userData = join(root, 'user-data'), temporary = join(root, 'tmp'), port = await freePort()
    mkdirSync(userData, { mode: 0o700 }); mkdirSync(temporary, { mode: 0o700 })
    const spec = mainDisplayLaunchSpec({ authorized: true, entry, userData, temporary, port, env: process.env })
    const executable = realpathSync(join(repo, 'node_modules/electron/dist/Electron.app/Contents/MacOS/Electron'))
    if (values.scene === 'native-interaction' || workbenchScope || externalScope) { nativeExecutable = executable; observe() }
    electronChild = spawn(executable, spec.args, { cwd: repo, env: spec.env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
    report.launched = true; own(electronChild)
    report.launch = { executable, sha256: hash(readFileSync(executable)), args: spec.args, rootPid: electronChild.pid, preservedHome: spec.env.HOME }
    await superviseMainDisplayCapture({ inspect: observe, stop: stopOwned, cleanup: stopOwned, capture: async signal => {
      const readyEnd = Date.now() + 60000
      while (!existsSync(join(root, 'display.json'))) {
        signal.throwIfAborted()
        assert.ok(electronChild.exitCode === null && electronChild.signalCode === null, output.join('').slice(-8000))
        assert.ok(Date.now() < readyEnd, 'Electron setup timed out')
        await wait(100)
      }
      report.display = read(join(root, 'display.json')); assert.equal(report.display.onMainDisplay, true)
      save(join(root, 'capture-plan.json'), { playwrightModule: values['playwright-module'], captureDeadline: prepared.deadline - 15000, owned: { id: `main-display-${electronChild.pid}`, rootPid: electronChild.pid, displayId: report.display.displayId, provider: report.authorization.provider, ...(nativeExecutable ? { appPath: resolve(executable, '../../..') } : {}), cdpEndpoint: `http://127.0.0.1:${port}/` } })
      captureChild = spawn(process.execPath, [join(repo, 'scripts', scene.script), 'capture', root], { cwd: repo, env: spec.env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
      own(captureChild)
      console.log(JSON.stringify({ phase: 'capturing', root, rootPid: electronChild.pid }))
      await new Promise((resolve, reject) => { captureChild.once('error', reject); captureChild.once('close', (code, signal) => code === 0 && !signal ? resolve() : reject(Error(`Capture exited ${code}/${signal}: ${output.join('').slice(-8000)}`))) })
      const proof = read(join(root, 'unpublished/proof.json'))
      assert.equal(proof.captureChecksPassed, true); assert.equal(values.scene === 'native-interaction' ? proof.nativeMenuClosed : proof.managerClosed, true)
      if (workbenchScope || externalScope) {
        const end = Date.now() + 5000
        while (electronChild.exitCode === null && electronChild.signalCode === null) { assert.ok(Date.now() < end, 'The workbench app did not quit normally'); await wait(25) }
        assert.equal(electronChild.exitCode, 0); assert.equal(electronChild.signalCode, null)
        report.normalAppExit = { code: electronChild.exitCode, signal: electronChild.signalCode }
      }
      report.capture = { path: join(root, 'unpublished/proof.json'), sha256: hash(readFileSync(join(root, 'unpublished/proof.json'))), themes: proof.themes.length, screenshots: proof.captures.length }
      report.checksPassed = true
    } })
  } catch (error) { report.checksPassed = false; report.failure = error.stack ?? String(error) }
  finally {
    stop()
    try { await stopOwned() } catch (error) { report.cleanupFailure = String(error) }
    const rows = census()
    if (rows.some(row => /\/SecurityAgent(?:\s|$)/u.test(row.command) && !preexistingSecurity.has(identity(row)))) {
      securityAgentAppeared = true; report.checksPassed = false; report.failure ??= 'SecurityAgent appeared during terminal cleanup'
    }
    report.processTree = [...observed.values()]
    report.remainingOwned = collectMainDisplayProcesses(rows, observed)
    report.unownedMarkerMatches = rows.filter(row => !observed.has(identity(row)) && (row.command.includes(root) || externalPrepared && row.command.includes(externalPrepared.root.path)))
    report.ownedGroupCertificates = owned.map(item => ({ pid: item.child.pid, identity: item.identity, retired: hasOwnedChildRetired(item.child, { group: true }) }))
    report.normalAppExitVerified = (workbenchScope !== undefined || externalScope !== undefined) && report.normalAppExit?.code === 0 && report.normalAppExit.signal === null
    report.cleanupPassed = !report.cleanupFailure && report.ownedGroupCertificates.every(item => item.retired) && report.remainingOwned.length === 0 && report.unownedMarkerMatches.length === 0
    report.securityAgentAppeared = securityAgentAppeared
    report.changedProtectedFiles = protectedFiles.filter(pin => !existsSync(pin.path) || hash(readFileSync(pin.path)) !== pin.sha256)
    if (externalPrepared && report.cleanupPassed && !securityAgentAppeared) {
      try { report.externalReceiverCleanup = removeOwnedExternalReceiverApp(externalPrepared) }
      catch (error) { report.cleanupPassed = false; report.cleanupFailure ??= String(error) }
    }
    report.protectedFiles = protectedFiles
    report.output = output.join(''); report.endedAt = new Date().toISOString()
    save(join(root, 'result.json'), report)
    console.log(JSON.stringify({ phase: 'terminal', result: join(root, 'result.json'), checksPassed: report.checksPassed, cleanupPassed: report.cleanupPassed, changedProtectedFiles: report.changedProtectedFiles.length, failure: report.failure }))
  }
  if (!report.checksPassed || !report.cleanupPassed || report.changedProtectedFiles.length) process.exitCode = 1
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main().catch(error => { stop(); console.error(error); process.exitCode = 1 })
