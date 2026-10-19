import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { syncBuiltinESMExports } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastSelectedTextReader } from '../src/user-raycast-selected-text.ts'

test('a read helper that refuses cleanup remains owned until a later close confirms retirement', { timeout: 10000 }, async t => {
  const originalSpawn = childProcess.spawn, originalKill = process.kill
  const app = { pid: 101, startedAt: 1700000000123456, bundleId: 'example.Editor', path: '/fixture/Editor.app' }
  let queries = 0, refuseStop = true, stops = 0
  const helpers: Array<EventEmitter & { pid: number; exitCode: number | null; signalCode: NodeJS.Signals | null }> = []
  childProcess.spawn = ((_path: string, _args: string[], options: { detached: boolean }) => {
    assert.equal(options.detached, true)
    queries++
    const child = Object.assign(new EventEmitter(), { pid: 424242 + queries, exitCode: null as number | null, signalCode: null as NodeJS.Signals | null,
      stdout: new PassThrough(), stderr: new PassThrough(),
      stdin: Object.assign(new EventEmitter(), { end(value: string) {
        const request = JSON.parse(value)
        queueMicrotask(() => {
          if (request.kind === 'selection-target') { child.stdout.end(JSON.stringify(app)); child.exitCode = 0; child.emit('close', 0) }
          else child.emit('error', Error('Controlled helper failure before confirmed retirement'))
        })
      } }),
    })
    helpers.push(child); return child
  }) as unknown as typeof childProcess.spawn
  process.kill = ((pid: number, name: NodeJS.Signals | number) => {
    const child = helpers.find(value => -value.pid === pid)
    assert.ok(child, 'Only the fake owned process group may be signaled')
    if (child.exitCode !== null) throw Object.assign(Error('Already stopped'), { code: 'ESRCH' })
    if (child === helpers[1]) stops++
    if (refuseStop) throw Error('Controlled helper stop failure')
    child.exitCode = 0; child.signalCode = name as NodeJS.Signals; queueMicrotask(() => child.emit('close', 0)); return true
  }) as typeof process.kill
  syncBuiltinESMExports()
  const r = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 99 })
  t.after(async () => {
    try { refuseStop = false; await r.close() }
    finally { for (const child of helpers) { child.exitCode = 0; child.emit('close') }; childProcess.spawn = originalSpawn; process.kill = originalKill; syncBuiltinESMExports() }
  })
  await r.capture()
  const read = r.forSession('view'), signal = new AbortController().signal
  await assert.rejects(read({ kind: 'text' }, () => true, signal), /could not be read/)
  assert.equal(queries, 2); assert.equal(stops, 1)
  await assert.rejects(read({ kind: 'text' }, () => true, signal), /could not be read/)
  assert.equal(queries, 2, 'Failed cleanup must block replacement helpers before close')
  await assert.rejects(r.close(), /cleanup|retire|stop/i, 'close must not report success while the owned helper remains alive')
  assert.equal(helpers[1]!.exitCode, null)
  refuseStop = false
  await r.close()
  assert.equal(helpers[1]!.exitCode, 0)
  assert.ok(stops >= 3)
  await assert.rejects(read({ kind: 'text' }, () => true, signal), /closed/)
  assert.equal(queries, 2)
})
