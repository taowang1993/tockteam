// Never inherit a provider, real SDK directory or output path from a live check.
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { focusProofDescendants } from '../trusted-raycast-focus-proof-client.ts'
import { graphReviewProcessIdentity, readGraphReviewProcessSnapshot, selectObservedGraphReviewProcesses } from '../tocktutor-graph-review-processes.mjs'
import { root, scopes } from './build.mjs'

async function run(args, env, signal) {
  signal.throwIfAborted()
  const child = spawn(process.execPath, args, { env, cwd: root, stdio: 'inherit' })
  const exit = once(child, 'exit')
  const seen = new Map()
  const observe = async () => {
    const rows = await readGraphReviewProcessSnapshot()
    for (const row of focusProofDescendants(rows, child.pid)) seen.set(graphReviewProcessIdentity(row), row)
    return rows
  }
  const cancel = () => {
    child.kill('SIGTERM')
    setTimeout(() => child.kill('SIGKILL'), 10000).unref()
  }
  signal.addEventListener('abort', cancel, { once: true })
  const timeout = setTimeout(cancel, 300000)
  try {
    await observe()
    while (child.exitCode === null && child.signalCode === null) {
      await Promise.race([exit, delay(1500, null, { ref: false })])
      await observe()
    }
    const [code] = await exit
    signal.throwIfAborted()
    assert.equal(code, 0, 'Failed ' + args[0])
  } finally {
    clearTimeout(timeout)
    signal.removeEventListener('abort', cancel)
    if (child.exitCode === null && !child.signalCode) {
      cancel()
      await exit
    }
    const live = async () => selectObservedGraphReviewProcesses([...seen.values()], await readGraphReviewProcessSnapshot())
    for (let i = 0; i < 40 && (await live()).length; i++) {
      if (i === 10 || i === 30) for (const row of await live()) {
        try { process.kill(row.pid, i === 10 ? 'SIGTERM' : 'SIGKILL') } catch (e) { if (e.code !== 'ESRCH') throw e }
      }
      await delay(100)
    }
    assert.equal((await live()).length, 0, 'A fixture process remains')
  }
}

export async function capture(work, signal) {
  const env = { ...process.env, TMPDIR: work }
  for (const key of Object.keys(env)) if (/^(?:TOCKTEAM_LINEAR_|LAUNCHER_GALLERY_)/u.test(key)) delete env[key]
  env.TOCKTEAM_LINEAR_GALLERY_FORMS = join(work, 'forms.json')
  await run(['--test', 'tests/user-raycast-linear-commands.test.ts'], env, signal)
  for (const scope of scopes) {
    const options = scope === 'main' ? {} : scope === 'settings' ? { LAUNCHER_GALLERY_SETTINGS: '1' } : { LAUNCHER_GALLERY_DOCUMENT: scope }
    await run(['scripts/capture-launcher.mjs', join(work, 'round-' + scope)], { ...env, ...options }, signal)
  }
}
