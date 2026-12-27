// Exercise only the route helpers and three call sites from the two reviewed Git revisions.
// No browser, Electron process, command, or real delay is involved.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const cwd = fileURLToPath(new URL('../../../', import.meta.url))
const before = '5346fae3aa3e990ec9ca215cbf844f24a6a3c0c3'
const after = 'e4970034d01586a574f5476e95fd3d4192260fdc'

function scenario(commit, digest) {
  const path = 'scripts/launcher-electron-smoke.mjs'
  const source = execFileSync('git', ['--no-replace-objects', '--no-lazy-fetch', 'show', commit + ':' + path], {
    cwd, encoding: 'utf8', timeout: 10000,
  })
  assert.equal(createHash('sha256').update(source).digest('hex'), digest)
  function routine(name) {
    const start = source.indexOf('async function ' + name + '(')
    const end = source.indexOf('\n}', start)
    assert(start >= 0 && end > start)
    return source.slice(start, end + 2)
  }
  const calls = source.split('\n').map(line => line.trim()).filter(line =>
    line.startsWith('await openWorkbenchRoute(launcherConnection, ') ||
    (line.startsWith("assert.equal(await launcherConnection.clickSelector('#launcher-details ") &&
      /Open Tock(Tutor|Coder)/.test(line)),
  )
  assert.equal(calls.length, 3)
  const helpers = [routine('waitFor')]
  if (commit === after) helpers.push(routine('openWorkbenchRoute'))
  return '(async () => {\n' + [...helpers, ...calls].join('\n') + '\n})()'
}

const original = scenario(before, '09c5826e014f90a48ca5f8d3d3b8e6651fa6108e635bd4e4ae7263d5ef9d12be')
const fixed = scenario(after, '340ca24c514e725005853eb00e44943d62ccb1d696c8124dc7400a4a7207fd28')

async function check(script, state, complete = true) {
  let revision = 7
  let time = 0
  let pending = false
  const launcherConnection = {
    async clickSelector(selector) {
      assert.equal(pending, false, 'Previous search still pending')
      const next = ['TockTutor', 'TockCoder', 'TockTutor'][state.clicks++]
      assert.equal(selector, '#launcher-details button[aria-label^="Open ' + next + '"]')
      pending = true
      return true
    },
    async evaluate(expression) {
      assert.equal(expression, 'Number(document.documentElement.dataset.launcherResultRevision)')
      return revision
    },
  }
  async function sleep(ms) {
    assert.equal(ms, 250)
    time += ms
    if (complete && time % 500 === 0) {
      revision++
      pending = false
    }
  }
  await runInNewContext(script, { assert, launcherConnection, sleep, Date: { now: () => time } })
  assert.equal(state.clicks, 3)
  assert.equal(revision, 10)
  assert.equal(pending, false)
}

test('the previous smoke sent the next request before the first search finished', async () => {
  const state = { clicks: 0 }
  await assert.rejects(check(original, state), /Previous search still pending/)
  assert.equal(state.clicks, 1)
})

test('a delayed search completes before each new route and every control is clicked once', async () => {
  await check(fixed, { clicks: 0 })
})

test('a missing result fails the existing timeout without clicking a second time', async () => {
  const state = { clicks: 0 }
  await assert.rejects(check(fixed, state, false), /Timed out waiting for Electron state/)
  assert.equal(state.clicks, 1)
})
