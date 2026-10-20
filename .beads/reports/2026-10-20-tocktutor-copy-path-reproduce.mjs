import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { stripTypeScriptTypes } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DesktopCopyPathChannel } from '../../src/desktop-copy-path-channel.ts'

process.chdir(resolve(import.meta.dirname, '../..'))
const baseRevision = 'afee6d5f'
const sourcePath = 'src/desktop-copy-path-channel.ts'
const beforeSource = execFileSync('git', ['show', `${baseRevision}:${sourcePath}`], { encoding: 'utf8' })
const digest = bytes => createHash('sha256').update(bytes).digest('hex')
const owned = await mkdtemp(join(tmpdir(), 'tocktutor-copy-channel-reproduction-'))
const maximum = 10_000

async function exercise(Channel) {
  let effects = 0
  const channel = new Channel({ isAvailable: () => true, onCopy: async input => {
    effects++
    return { operationId: input.operationId, status: 'copied' }
  } })
  let environment
  const send = async operationId => {
    const response = await fetch(environment.endpoint, {
      method: 'POST', signal: AbortSignal.timeout(2_000),
      headers: { authorization: `Bearer ${environment.token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ canonicalPath: '/tmp/control-only/Note.md', identity: { dev: '1', ino: '2' },
        kind: 'file', operationId, vaultGeneration: 1, vaultId: 'vault' }),
    })
    assert.equal(response.status, 200)
    return await response.json()
  }
  const started = performance.now()
  try {
    environment = await channel.start()
    for (let index = 0; index < maximum; index++) assert.equal((await send(`copy-${index}`)).status, 'copied')
    const duplicate = await send('copy-0')
    const overflow = await send('copy-overflow')
    const effectsAtCapacity = effects
    await channel.stop()
    environment = await channel.start()
    const restarted = await send('copy-0')
    return { maximum, duplicate, overflow, effectsAtCapacity, restarted, effectsAfterRestart: effects,
      milliseconds: Math.round(performance.now() - started) }
  } finally { await channel.stop() }
}

let report
try {
  const stripped = stripTypeScriptTypes(beforeSource, { mode: 'strip' }).replace(/(from\s+['"])(\.\/[^'"]+)(['"])/gu,
    (_match, prefix, specifier, suffix) => prefix + pathToFileURL(resolve('src', specifier)).href + suffix)
  const oldPath = join(owned, 'before.mjs')
  await writeFile(oldPath, stripped, { flag: 'wx', mode: 0o600 })
  const OldChannel = (await import(pathToFileURL(oldPath).href)).DesktopCopyPathChannel
  const before = await exercise(OldChannel), after = await exercise(DesktopCopyPathChannel)
  assert.equal(before.overflow.status, 'copied')
  assert.equal(before.effectsAtCapacity, maximum + 1)
  assert.equal(after.overflow.status, 'unavailable')
  assert.equal(after.effectsAtCapacity, maximum)
  for (const run of [before, after]) {
    assert.equal(run.duplicate.status, 'denied')
    assert.equal(run.restarted.status, 'copied')
  }
  report = { createdAt: new Date().toISOString(), reviewer: '/root', rootPid: process.pid,
    baseRevision, sourcePath, beforeSha256: digest(beforeSource), currentSha256: digest(await readFile(sourcePath)),
    method: 'Independent public HTTP comparison of pinned pre-fix and current channels; real authentication/validation/replay/restart paths, controlled clipboard callback.',
    before, after, limitations: ['No system clipboard or Electron use; controlled native effect.', 'No native or installed-artifact behavior claim.'] }
} finally { await rm(owned, { recursive: true, force: true }) }
report.cleanup = { bothChannelsStoppedInFinally: true, privateModuleRootRemoved: true }
await writeFile('.beads/reports/2026-10-20-tocktutor-copy-path-parent-reproduction.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify({ rootPid: process.pid, before: report.before.overflow.status, after: report.after.overflow.status, cleanup: report.cleanup }))
