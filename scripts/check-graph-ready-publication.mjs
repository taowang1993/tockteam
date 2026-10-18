// Exercises the actual reviewed metadata-poll source with isolated fake metadata.
// Never launches an app, connects to a browser, or reads a real session log.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawn } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { readCaptureFile } from './tocktutor-capture-artifact.mjs'

const { values } = parseArgs({ options: Object.fromEntries(['source', 'sha256', 'attempt-root', 'session-id', 'session-file'].map(name => [name, { type: 'string' }])) })
assert.ok(values.source && /^[a-f0-9]{64}$/u.test(values.sha256 ?? ''))
const originalRoot = values['attempt-root'], id = values['session-id'], originalSession = values['session-file']
assert.ok(typeof originalRoot === 'string' && resolve(originalRoot) === originalRoot)
assert.match(id ?? '', /^[a-f0-9-]{36}$/u)
assert.ok(typeof originalSession === 'string' && resolve(originalSession) === originalSession && originalSession.endsWith(`_${id}.jsonl`))
const sourceInput = readCaptureFile(resolve(values.source), { maxBytes: 16384 })
assert.equal(sourceInput.sha256, values.sha256)
const source = new TextDecoder('utf-8', { fatal: true }).decode(sourceInput.bytes)
const barrier = 'rootFence(); absentIntent()\n  for (;;) {'
assert.equal(source.split(originalRoot).length, 2)
assert.equal(source.split(originalSession).length, 2)
assert.equal(source.split(barrier).length, 2)
assert.equal(source.split('capMs = 20000').length, 2)
const keys6 = ['dev', 'ino', 'uid', 'gid', 'mode', 'nlink']
const tuple = (path, keys) => { const stat = fs.lstatSync(path, { bigint: true }); return Object.fromEntries(keys.map(key => [key, String(stat[key])])) }
const cases = ['Complete', 'Empty Then Complete', 'Empty Then Removed', 'Empty Then Replaced', 'Empty Then Permissions Changed', 'Empty Then Linked', 'Empty Then Aliased', 'Empty Hard Link', 'Ready Alias', 'Malformed Nonempty', 'Empty Deadline', 'Stale Witness']
let failures = 0
for (const name of cases) {
  const root = fs.realpathSync.native(fs.mkdtempSync(join(tmpdir(), 'graph-ready-fixture.noindex-')))
  fs.chmodSync(root, 0o700)
  const sessionFile = join(root, `fixture_${id}.jsonl`), readyPath = join(root, 'handoff-ready.json')
  fs.writeFileSync(sessionFile, '', { flag: 'wx', mode: 0o600 }); fs.truncateSync(sessionFile, 880395)
  const start = Date.now(), witness = { pid: process.pid, birth: 'unit-fixture', parent: 0, group: 1 }
  const grant = { attemptRootIdentity: tuple(root, keys6.slice(0, 5)), sessionId: id, sessionFile, sessionIdentity: tuple(sessionFile, keys6), minimumOffset: 880395, witness, brokerStartedAt: new Date(start - 10000).toISOString(), jobDeadline: new Date(start - 10000 + 300000).toISOString() }
  const ready = { ...witness, observedAt: new Date(start - (name === 'Stale Witness' ? 5001 : 0)).toISOString(), identity: grant.sessionIdentity, noSessionBytesRead: true, startOffset: 880395 }
  const json = JSON.stringify(ready) + '\n'
  if (['Complete', 'Stale Witness'].includes(name)) fs.writeFileSync(readyPath, json, { flag: 'wx', mode: 0o600 })
  else if (name === 'Ready Alias') fs.symlinkSync(sessionFile, readyPath)
  else fs.writeFileSync(readyPath, name === 'Malformed Nonempty' ? '{' : '', { flag: 'wx', mode: 0o600 })
  if (name === 'Empty Hard Link') fs.linkSync(readyPath, join(root, 'second-link'))
  const fixtureSource = source.replace(originalRoot, root).replace(originalSession, sessionFile)
    .replace('capMs = 20000', 'capMs = 500')
    .replace(barrier, 'rootFence(); absentIntent()\n  console.log("FIXTURE_POLL_START")\n  for (;;) {')
  let child, publisher, timeout, stdout = '', stderr = '', barrierSeen = false
  try {
    const outcome = await new Promise((accept, reject) => {
      child = spawn(process.execPath, ['--input-type=module', '-', JSON.stringify(grant)], { cwd: resolve(import.meta.dirname, '..'), detached: true, stdio: ['pipe', 'pipe', 'pipe'] })
      const stop = () => { try { process.kill(-child.pid, 'SIGKILL') } catch (error) { if (error.code !== 'ESRCH') throw error } }
      timeout = setTimeout(() => { stop(); reject(new Error('FIXTURE_CHILD_DEADLINE')) }, 2500)
      child.on('error', reject)
      child.stdout.on('data', bytes => {
        stdout += bytes.toString('utf8')
        if (stdout.length > 16384) { stop(); reject(new Error('FIXTURE_OUTPUT_CAP')); return }
        if (!barrierSeen && stdout.includes('FIXTURE_POLL_START')) {
          barrierSeen = true
          publisher = setTimeout(() => {
            try {
              if (name === 'Empty Then Complete') fs.writeFileSync(readyPath, json)
              if (name === 'Empty Then Removed') fs.unlinkSync(readyPath)
              if (name === 'Empty Then Replaced') { fs.renameSync(readyPath, join(root, 'old-zero')); fs.writeFileSync(readyPath, json, { flag: 'wx', mode: 0o600 }) }
              if (name === 'Empty Then Permissions Changed') fs.chmodSync(readyPath, 0o644)
              if (name === 'Empty Then Linked') fs.linkSync(readyPath, join(root, 'late-link'))
              if (name === 'Empty Then Aliased') { fs.renameSync(readyPath, join(root, 'old-zero')); fs.symlinkSync(sessionFile, readyPath) }
            } catch (error) { stop(); reject(error) }
          }, 80)
        }
      })
      child.stderr.on('data', bytes => { stderr += bytes.toString('utf8'); if (stderr.length > 16384) { stop(); reject(new Error('FIXTURE_ERROR_CAP')) } })
      child.on('close', (code, signal) => accept({ code, signal }))
      child.stdin.end(fixtureSource)
    })
    clearTimeout(timeout); clearTimeout(publisher)
    assert.equal(outcome.signal, null)
    const shouldPass = ['Complete', 'Empty Then Complete'].includes(name)
    assert.equal(outcome.code, shouldPass ? 0 : 1, `${name}: unexpected result; ${stderr.trim()}`)
    if (shouldPass) {
      const result = JSON.parse(stdout.trim().split('\n').at(-1))
      assert.equal(result.ready, true); assert.equal(result.noSessionBytesRead, true)
      assert.equal(result.worker.observedAt, ready.observedAt, 'Never refresh the original witness')
      assert.equal(Date.parse(result.workDeadline) - Date.parse(result.originalStart), 420000)
      assert.equal(Date.parse(result.cleanupDeadline) - Date.parse(result.originalStart), 540000)
      assert.ok(fs.existsSync(join(root, 'launch-intent.json')))
    } else assert.equal(fs.existsSync(join(root, 'launch-intent.json')), false, 'A failed publication gate must not start the app clock')
    console.log(`PASS ${name}`)
  } catch (error) { failures++; console.error(`FAIL ${name}: ${error.message}`) }
  finally {
    clearTimeout(timeout); clearTimeout(publisher)
    if (child?.pid) {
      try { process.kill(-child.pid, 'SIGKILL') } catch (error) { if (error.code !== 'ESRCH') throw error }
      const until = performance.now() + 500
      while (true) {
        let alive = true
        try { process.kill(-child.pid, 0) } catch (error) { if (error.code !== 'ESRCH') throw error; alive = false }
        if (!alive) break
        assert.ok(performance.now() < until, 'Fixture process group did not stop')
        await new Promise(accept => setTimeout(accept, 10))
      }
    }
    fs.rmSync(root, { recursive: true, force: true })
  }
}
console.log(JSON.stringify({ cases: cases.length, failures, scope: 'Controlled source-only metadata fixtures; no live-kernel, app, browser or screenshot proof', realSessionBytesRead: 0, originalSourceSha256: sourceInput.sha256, fixtureClockMs: 500, productionClockUnchangedMs: 20000 }))
if (failures) process.exitCode = 1
