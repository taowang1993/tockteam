import assert from 'node:assert/strict'
import { posix } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
// @ts-expect-error First-party installed verification helpers are JavaScript-only.
import * as access from '../scripts/raycast-owned-external-effects-proof.mjs'

const pid = 41, executable = '/owned/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop'
const resourcesPath = '/owned/TockTeam Desktop.app/Contents/Resources'

test('the installed probe asks the packaged helper and Paste bridge only for permission', async () => {
  const root = resourcesPath + '/app.asar.unpacked/dist/user-raycast'
  const operations: string[] = []
  let stdout = 'true\n', paste = false
  const main = {
    execPath: executable, pid, type: 'browser', platform: 'darwin', resourcesPath,
    env: { TOCKTEAM_PACKAGED_SMOKE: '1' }, argv: ['--use-mock-keychain', '--tockteam-launcher-packaged-smoke'],
    getBuiltinModule(name: string) {
      if (name === 'path') return posix
      if (name === 'module') return { createRequire: () => (path: string) => {
        assert.equal(path, root + '/clipboard-native.node')
        return { pasteAbiVersion: 1, hasPasteAccess() { operations.push('paste'); return paste } }
      } }
      if (name === 'child_process') return {
        execFile(path: string, args: string[], options: Record<string, unknown>, done: (error: null, value: string) => void) {
          assert.equal(path, root + '/applications-helper')
          assert.deepEqual([...args], ['--check-selection-access'])
          assert.equal(options.shell, false)
          assert.ok(Number(options.timeout) > 0 && Number(options.timeout) <= 10000)
          return { stdin: { end() { operations.push('selection'); done(null, stdout) } } }
        },
      }
      assert.fail('unrelated access to ' + name)
    },
  }
  const expression = access.installedExternalAccessExpression(pid, executable)
  const run = () => runInNewContext(expression, { process: main })
  assert.deepEqual({ ...await run() }, { pid, selection: true, paste: false })
  stdout = 'false\n'
  paste = true
  assert.deepEqual({ ...await run() }, { pid, selection: false, paste: true })
  assert.deepEqual(operations, ['selection', 'paste', 'selection', 'paste'])
  stdout = 'true\nfalse\n'
  await assert.rejects(run(), /selection/i)
  operations.length = 0
  for (const replacement of [{ pid: 99 }, { execPath: '/another' }, { platform: 'linux' }, { type: 'renderer' }, { env: {} }, { argv: [] }]) {
    await assert.rejects(runInNewContext(expression, { process: { ...main, ...replacement } }), /installed/i)
    assert.deepEqual(operations, [])
  }
})

test('the signed check withholds Run Check when either native permission is missing', async () => {
  for (const [selection, paste] of [[false, false], [false, true], [true, false]]) {
    const checks: unknown[] = []
    const answer = await access.confirmInstalledExternalEffects({
      pid, executable,
      evaluate: async () => ({ pid, selection, paste }),
      onCheck: (check: unknown) => checks.push(check),
      confirm: () => assert.fail('the consent dialog must stay closed'),
    })
    assert.equal(answer, 'Blocked')
    assert.deepEqual(checks, [{ pid, selection, paste }])
  }
})

test('access must still hold after Run Check and a cancellation never starts another probe', async () => {
  for (const [choice, stillAllowed, expected] of [
    ['Run Check', true, 'Run Check'], ['Run Check', false, 'Blocked'], ['Cancel', true, 'Cancel'], ['Expired', true, 'Expired'],
  ] as const) {
    const events: string[] = []
    const answer = await access.confirmInstalledExternalEffects({
      pid, executable,
      evaluate: async (expression: string) => {
        assert.equal(expression, access.installedExternalAccessExpression(pid, executable))
        return { pid, selection: !events.length || stillAllowed, paste: true }
      },
      onCheck: () => events.push('checked'),
      confirm: () => { events.push(choice); return choice },
    })
    assert.equal(answer, expected)
    assert.deepEqual(events, choice === 'Run Check' ? ['checked', choice, 'checked'] : ['checked', choice])
  }
})

test('a failed check, invalid response or different app cannot open the approval dialog', async () => {
  for (const result of [null, { pid: 77, selection: true, paste: true }, { pid, selection: 'allowed', paste: true }, { pid, selection: true }]) {
    let prompted = false
    await assert.rejects(access.confirmInstalledExternalEffects({
      pid, executable, evaluate: async () => result, onCheck: () => {}, confirm: () => { prompted = true },
    }))
    assert.equal(prompted, false)
  }
})
