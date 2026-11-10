// Trusted, bounded first-party checks inside an extended_display-owned process tree.
// The caller must verify the inert worker's membership before authorizing work,
// then explicitly stop the owned Electron tree; this entry never launches a GUI.
import assert from 'node:assert/strict'
import childProcess, { spawn } from 'node:child_process'
import { syncBuiltinESMExports } from 'node:module'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, openSync, closeSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnOwnedChild, watchTrackedChild } from './trusted-raycast-process.mjs'

const self = fileURLToPath(import.meta.url)
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const save = (path, data) => writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
function planAt(path) {
  assert.ok(isAbsolute(path) && path.includes('.noindex-'), 'Require a private run manifest')
  const plan = JSON.parse(readFileSync(path))
  assert.equal(resolve(plan.privateRoot), dirname(path))
  assert.ok(isAbsolute(plan.node) && Array.isArray(plan.jobs) && plan.jobs.length > 0 && plan.jobs.length <= 16)
  assert.ok(Date.parse(plan.workDeadline) > Date.now() && Date.parse(plan.workDeadline) - Date.now() <= 420000)
  for (const job of plan.jobs) assert.ok(/^[a-z0-9-]+$/u.test(job.key) && isAbsolute(job.cwd) && isAbsolute(job.executable) && job.args.every(arg => typeof arg === 'string'))
  return plan
}

export async function bootOwnedChecks(path) {
  const electron = globalThis[Symbol.for('pi.extended-display.electron')]
  assert.ok(process.versions.electron && electron && electron.app.commandLine.hasSwitch('use-mock-keychain'))
  const plan = planAt(path)
  await electron.app.whenReady()
  const window = new electron.BrowserWindow({ show: false, width: 700, height: 520, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false } })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  await window.loadURL('data:text/html,<title>Graph Verification</title><p>Waiting for owned-process verification.</p>')
  window.showInactive()
  const worker = spawnOwnedChild(plan.node, [self, '--worker', path, hash(readFileSync(path)), String(process.pid), electron.app.commandLine.getSwitchValue('remote-debugging-port')], { detached: true, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env } })
  const retire = watchTrackedChild(worker)
  let limit
  let retirement
  const retireWorker = () => {
    retirement ??= retire(1_000).catch(error => {
      retirement = undefined
      throw error
    })
    return retirement
  }
  let quitPending = false
  let quitReady = false
  electron.app.on('before-quit', event => {
    if (quitReady) return
    event.preventDefault()
    clearTimeout(limit)
    if (quitPending) return
    quitPending = true
    void retireWorker().then(() => {
      quitReady = true
      electron.app.quit()
    }).catch(error => {
      quitPending = false
      console.error(error)
    })
  })
  electron.app.on('window-all-closed', () => electron.app.quit())
  try {
    assert.ok(worker.pid)
    save(join(plan.privateRoot, 'worker-started.json'), { rootPid: process.pid, workerPid: worker.pid, ppid: process.pid, group: worker.pid, manifestSha256: hash(readFileSync(path)), at: new Date().toISOString() })
    worker.stdout.on('data', bytes => process.stdout.write(bytes))
    worker.stderr.on('data', bytes => process.stderr.write(bytes))
    worker.on('exit', (code, signal) => {
      try {
        save(join(plan.privateRoot, 'worker-exited.json'), { pid: worker.pid, code, signal, at: new Date().toISOString() })
        if (!window.isDestroyed()) {
          const text = JSON.stringify('Checks finished. Awaiting explicit owned-tree cleanup.')
          void window.webContents.executeJavaScript('document.body.textContent = ' + text).catch(error => console.error(error))
        }
      } catch (error) { console.error(error) }
    })
  } catch (error) {
    try { await retireWorker() }
    catch (cleanupError) { throw new AggregateError([error, cleanupError], 'Display verification worker startup and cleanup failed') }
    throw error
  }
  limit = setTimeout(() => {
    void retireWorker().catch(error => console.error(error))
  }, Math.max(1, Date.parse(plan.workDeadline) - Date.now()))
}

async function worker(path, expectedHash, parent, port) {
  const plan = planAt(path), started = Date.now(), authorization = join(plan.privateRoot, 'start.json')
  assert.equal(hash(readFileSync(path)), expectedHash)
  assert.equal(process.ppid, Number(parent))
  console.log(JSON.stringify({ inertWorkerPid: process.pid, ppid: process.ppid, group: process.pid }))
  while (!existsSync(authorization)) {
    assert.ok(Date.now() < Date.parse(plan.workDeadline), 'Inert worker deadline')
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  const receipt = JSON.parse(readFileSync(authorization))
  assert.equal(receipt.rootPid, Number(parent)); assert.equal(receipt.manifestSha256, expectedHash)
  assert.ok(receipt.workerMembershipVerified === true && typeof receipt.ownedId === 'string')
  const endpoint = new URL(receipt.cdpEndpoint)
  assert.ok(['127.0.0.1', 'localhost'].includes(endpoint.hostname) && endpoint.port === port)
  const results = []
  for (const job of plan.jobs) {
    assert.ok(Date.now() < Date.parse(plan.workDeadline))
    const fd = openSync(join(plan.privateRoot, `${job.key}.log`), 'wx', 0o600)
    const child = spawn(job.executable, job.args, { cwd: job.cwd, stdio: ['ignore', fd, fd], env: { ...process.env, ...job.env, NODE_OPTIONS: `--import=${self}`, TOCKTEAM_OWNED_CHILD_JOURNAL: join(plan.privateRoot, `${job.key}-children.jsonl`), TOCKTEAM_OWNED_GROUP: String(process.pid), TOCKTEAM_OWNED_CDP: receipt.cdpEndpoint, TOCKTEAM_OWNED_CHECK_ROOT: plan.privateRoot, TOCKTEAM_PLAYWRIGHT_MODULE: plan.playwrightModule } })
    save(join(plan.privateRoot, `${job.key}-started.json`), { pid: child.pid, ppid: process.pid, group: process.pid, job, at: new Date().toISOString() })
    const timeout = setTimeout(() => { try { child.kill('SIGTERM') } catch {} }, Math.max(1, Date.parse(plan.workDeadline) - Date.now()))
    const result = await new Promise(resolve => { child.once('error', error => resolve({ code: null, error: String(error) })); child.once('close', (code, signal) => resolve({ code, signal })) })
    clearTimeout(timeout); closeSync(fd)
    results.push({ key: job.key, ...result }); save(join(plan.privateRoot, `${job.key}-exited.json`), { pid: child.pid, ...result, at: new Date().toISOString() })
    if (result.code !== 0 && !job.expectedFailure) break
  }
  save(join(plan.privateRoot, 'results.json'), { startedAt: new Date(started).toISOString(), endedAt: new Date().toISOString(), results, cleanupPending: true })
}
// Log dependency-owned compiler/worker subprocesses as well as direct jobs.
if (process.env.TOCKTEAM_OWNED_CHILD_JOURNAL) {
  // Keep even tiny Node jobs alive long enough for the native owned-tree journal.
  // This is startup residency, not process inspection or a cleanup assertion.
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 1500)
  const journal = (event, child, command) => writeFileSync(process.env.TOCKTEAM_OWNED_CHILD_JOURNAL, JSON.stringify({ event, pid: child.pid, ppid: process.pid, group: Number(process.env.TOCKTEAM_OWNED_GROUP), command, at: new Date().toISOString() }) + '\n', { flag: 'a', mode: 0o600 })
  for (const name of ['spawn', 'execFile', 'exec', 'fork']) {
    const original = childProcess[name]
    childProcess[name] = function (...args) {
      const child = original.apply(this, args)
      journal('spawn', child, args[0]); child.once('close', () => journal('close', child, args[0]))
      return child
    }
  }
  for (const name of ['spawnSync', 'execFileSync', 'execSync']) {
    const original = childProcess[name]
    childProcess[name] = function (...args) {
      const result = original.apply(this, args)
      if (result?.pid) journal('sync-exited', result, args[0])
      return result
    }
  }
  syncBuiltinESMExports()
}
if (process.argv[2] === '--worker' && process.argv[1] && resolve(process.argv[1]) === self) worker(...process.argv.slice(3)).catch(error => { console.error(error); process.exitCode = 1 })
