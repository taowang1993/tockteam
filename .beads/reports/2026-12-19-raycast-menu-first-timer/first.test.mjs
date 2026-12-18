import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { trialSchedule, firstIntervals } from './first.mjs'

// Run from the pinned product source root. Only this test process sees the trial.
const entry = pathToFileURL(resolve('src/user-raycast-desktop-menus.ts')).href
const hook = registerHooks({ load(url, context, next) {
  const result = next(url, context)
  return url === entry ? { ...result, source: trialSchedule(String(result.source), 1) } : result
} })
const { createUserRaycastDesktopMenus } = await import(entry)
hook.deregister()

function fixture(t, count, change = () => {}) {
  const icon = Buffer.from('89504e470d0a1a0a0000000d494844520000000100000001', 'hex')
  const ids = Array.from({ length: count }, (_, i) => String(i))
  const records = ids.map(id => ({ command: 'run', digest: id, launch: {}, button: { title: 'Menu ' + id, icon: 'Circle', tooltip: '' } }))
  const checked = [], titles = [], errors = [], closed = new Set()
  let reservations = 0, interrupted = false, current = true
  function snapshot(id) {
    return { enabled: true, icon, candidate: { digest: id }, records: [records[id]],
      readCurrentRecords() { checked.push(id); return records[id] ? [records[id]] : [] } }
  }
  const menus = createUserRaycastDesktopMenus({
    catalog: {
      *iterateSavedMenuSnapshots() { for (const id of ids) yield { id, snapshot: snapshot(id) } },
      installation: id => ({ id, sameInstallation: other => id === other.id }),
      visitFinalSavedMenuSnapshots: (keys, visit) => keys.every(id => visit(id, snapshot(id)))
    },
    icon: bytes => bytes, onError: error => errors.push(error.message),
    createNative() {
      const index = reservations++
      if (reservations === count) queueMicrotask(() => {
        interrupted = true
        change({ menus, records, cancel: () => { current = false } })
      })
      return {
        update(wire) { titles.push([JSON.parse(wire).title, interrupted, checked.length]) },
        close() { assert.ok(!closed.has(index)); closed.add(index) }
      }
    }
  })
  t.after(() => { menus.close(); assert.deepEqual(errors, []); assert.equal(closed.size, count) })
  return { titles, checked, closed, restore: () => menus.restore(() => current) }
}

test('Eight menus still draw before the next microtask without another read', async t => {
  const f = fixture(t, 8)
  assert.equal(await f.restore(), true)
  assert.equal(f.titles.length, 8)
  assert.ok(f.titles.every(([, later, reads]) => !later && !reads))
})
test('A delayed first group checks all eight records before drawing the latest surviving buttons', async t => {
  const f = fixture(t, 9, ({ records }) => {
    records[0] = { ...records[0], button: { ...records[0].button, title: 'Changed' } }
    records[6] = undefined
  })
  assert.equal(await f.restore(), true)
  assert.deepEqual(f.titles[0], ['Changed', true, 8])
  assert.deepEqual(f.titles.map(([title]) => title), ['Changed', 'Menu 1', 'Menu 2', 'Menu 3', 'Menu 4', 'Menu 5', 'Menu 7', 'Menu 8'])
  assert.equal(f.checked.length, 9)
})
for (const action of ['close', 'cancel', 'change launch']) test(action + ' before the first update leaves no buttons', async t => {
  const f = fixture(t, 9, ({ menus, cancel, records }) => {
    if (action === 'close') menus.close()
    if (action === 'cancel') cancel()
    if (action === 'change launch') records[7] = { ...records[7], launch: { changed: true } }
  })
  assert.equal(await f.restore(), false)
  assert.deepEqual(f.titles, [])
  assert.equal(f.closed.size, 9)
})
test('Time the containing timer intervals, including a new break and excluding later stalls', () => {
  const row = { samples: [0,8,95,200], finishProfile: { start: 10, end: 60 }, groups: [{ start: 70, end: 90 }],
    restoreStart: 10, firstButton: 75, publication: { end: 180 }, wallMs: 170 }
  const before = firstIntervals(row)
  assert.deepEqual([before.validationGap, before.drawGap, before.breaksBeforeFirst, before.firstButtonMs, before.firstEightMs], [87,87,0,65,80])
  const after = firstIntervals({ ...row, samples: [0,8,62,68,95,200] })
  assert.deepEqual([after.validationGap, after.drawGap, after.breaksBeforeFirst], [54,27,2])
  assert.throws(() => firstIntervals({ ...row, samples: [8,20,95] }))
  assert.throws(() => firstIntervals({ ...row, samples: [8,55] }))
})

test('The short timer only runs once, and later groups keep the eight millisecond interval', async t => {
  const f = fixture(t, 17)
  const calls = []
  const schedule = globalThis.setTimeout
  t.mock.method(globalThis, 'setTimeout', (fn, delay, ...args) => {
    calls.push([delay, f.titles.length])
    return schedule(fn, delay, ...args)
  })
  assert.equal(await f.restore(), true)
  assert.deepEqual(calls, [[1, 0], [8, 8], [8, 16]])
  assert.equal(f.checked.length, 17)
  assert.equal(f.titles.length, 17)
})

test('Closing the launcher during the first timer clears the timer and drains the restore', async t => {
  const f = fixture(t, 17, ({ menus }) => menus.close())
  const timers = new Set()
  const schedule = globalThis.setTimeout, clear = globalThis.clearTimeout
  t.mock.method(globalThis, 'setTimeout', (fn, delay) => {
    const timer = schedule(fn, delay)
    timers.add(timer)
    return timer
  })
  t.mock.method(globalThis, 'clearTimeout', timer => { timers.delete(timer); clear(timer) })
  assert.equal(await f.restore(), false)
  assert.equal(timers.size, 0)
  assert.equal(f.checked.length, 0)
  assert.equal(f.closed.size, 17)
  assert.deepEqual(f.titles, [])
})
