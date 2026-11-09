import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import { PassThrough } from 'node:stream'
import { syncBuiltinESMExports } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastSelectedTextReader } from '../src/user-raycast-selected-text.ts'

test('a read helper that refuses cleanup remains owned until a later close confirms retirement', { timeout: 10000 }, async t => {
  const { spawn: originalSpawn, execFile: originalExecFile } = childProcess
  const originalKill = process.kill
  const app = { pid: 101, startedAt: 1700000000123456, bundleId: 'example.Editor', path: '/fixture/Editor.app' }
  let queries = 0, refuseStop = true
  const signals: NodeJS.Signals[] = []
  const helpers: Array<EventEmitter & { pid: number; exitCode: number | null; signalCode: NodeJS.Signals | null }> = []
  childProcess.spawn = ((path: string, args: string[], options: { detached: boolean }) => {
    assert.equal(path, '/fixture/applications-helper')
    assert.deepEqual(args, [])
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
      kill(signal: NodeJS.Signals) {
        assert.equal(child, helpers[1], 'Only the failed read helper is eligible for a signal')
        signals.push(signal)
        if (refuseStop) throw Error('Controlled helper stop failure')
        child.signalCode = signal
        queueMicrotask(() => child.emit('close', null, signal))
        return true
      },
    })
    helpers.push(child); return child
  }) as unknown as typeof childProcess.spawn
  childProcess.execFile = ((path: string, args: string[], _options: unknown, done: (error: null, stdout: string, stderr: string) => void) => {
    assert.equal(path, '/bin/ps')
    assert.deepEqual(args, ['-A', '-o', `pid=,ppid=,pgid=,uid=,lstart=,${process.platform === 'darwin' ? 'sess' : 'sid'}=`])
    const query = new EventEmitter()
    const rows = helpers.filter(child => child.exitCode === null && child.signalCode === null)
      .map(child => `${child.pid} ${process.pid} ${child.pid} ${process.getuid?.() ?? 0} Sun Nov 8 10:00:00 2026 0000001`)
    queueMicrotask(() => { done(null, rows.join('\n'), ''); query.emit('close', 0, null) })
    return query
  }) as unknown as typeof childProcess.execFile
  process.kill = () => assert.fail('Signals to host processes are prohibited in this test')
  syncBuiltinESMExports()
  const r = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 99 })
  t.after(async () => {
    try { refuseStop = false; await r.close() }
    finally {
      childProcess.spawn = originalSpawn
      childProcess.execFile = originalExecFile
      process.kill = originalKill
      syncBuiltinESMExports()
    }
  })
  await r.capture()
  const read = r.forSession('view'), signal = new AbortController().signal
  await assert.rejects(read({ kind: 'text' }, () => true, signal), /could not be read/)
  assert.equal(queries, 2)
  assert.deepEqual(signals, ['SIGTERM', 'SIGKILL'])
  await assert.rejects(read({ kind: 'text' }, () => true, signal), /could not be read/)
  assert.equal(queries, 2, 'Failed cleanup must block replacement helpers before close')
  await assert.rejects(r.close(), /cleanup|retire|stop/i, 'close must not report success while the owned helper remains alive')
  assert.equal(helpers[1]!.exitCode, null)
  assert.equal(helpers[1]!.signalCode, null)
  assert.deepEqual(signals, ['SIGTERM', 'SIGKILL', 'SIGTERM', 'SIGKILL'])
  refuseStop = false
  await r.close()
  assert.equal(helpers[1]!.signalCode, 'SIGTERM')
  assert.deepEqual(signals, ['SIGTERM', 'SIGKILL', 'SIGTERM', 'SIGKILL', 'SIGTERM'])
  await assert.rejects(read({ kind: 'text' }, () => true, signal), /closed/)
  assert.equal(queries, 2)
})
