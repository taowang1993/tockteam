// Exercise only the public Paste policy. All targets, writes and input are in memory.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { pathToFileURL } from 'node:url'

const { pastePreparedUserRaycastClipboard: paste } =
  await import(pathToFileURL(resolve('src/user-raycast-paste.ts')).href)
const target = { pid: 41, startedAt: 1700000000123456, bundleId: 'com.example.editor', path: '/Applications/Fixture.app' }
const request = { kind: 'copy', content: { text: 'Example' }, concealed: false }
const baseline = process.argv[2] === 'baseline'
const results = []
for (const mode of ['late', 'timely', 'cancel', 'expired', 'recovery']) {
  const events = []
  const abort = new AbortController()
  const original = {}, content = {}
  const read = async (isCurrent, signal) => ({ target, isCurrent, signal })
  let polls = 0
  const bridge = {
    preparePasteTarget(wire) { assert.deepEqual(JSON.parse(wire), target); return original },
    async prepare() { if (mode === 'expired') await sleep(5200); return content },
    activatePasteTarget(t) { assert.equal(t, original); return true },
    pasteTargetReady(t) { assert.equal(t, original); return ++polls === 2 },
    commitPaste(t, live, write) {
      assert.equal(t, original)
      if (!live() || !write()) return false
      events.push('dispatch')
      return true
    },
    write(data) { assert.equal(data, content); events.push('write'); return true },
    discard(data) { assert.equal(data, content); events.push('discard') },
    discardPasteTarget(t) { assert.equal(t, original); events.push('release') },
  }
  const deps = { signal: abort.signal, bridge, isCurrent: () => true, hide: () => events.push('hide') }
  if (mode === 'late') deps.wait = () => sleep(1100)
  if (mode === 'cancel') deps.wait = async () => { await sleep(25); abort.abort() }
  const start = performance.now()
  const action = paste(request, read, deps)
  const success = mode === 'timely' || mode === 'recovery' || (mode === 'late' && baseline)
  if (success) await action
  else await assert.rejects(action, mode === 'late' ? /did not become active/ : /no longer current/)
  const elapsed = Math.round(performance.now() - start)
  if (mode === 'late') assert.ok(elapsed >= 1000 && elapsed < 5000)
  if (mode === 'expired') assert.ok(elapsed >= 5000 && polls === 0)
  assert.deepEqual(events, [...(success ? ['write', 'dispatch', 'hide'] : []), 'discard', 'release'])
  results.push({ mode, elapsed, events })
}
console.log(JSON.stringify(results))
