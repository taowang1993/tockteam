import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { nodeFixtureHeader } from './fixtures/user-raycast-node-script.ts'

test('a helper launches the exact packaged Node from a spaced path without changing PID or arguments', { skip: process.platform === 'win32' }, t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-node-script-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const executable = join(root, "TockTeam Desktop's $node")
  symlinkSync(process.execPath, executable)
  const script = join(root, 'sample helper.cjs')
  writeFileSync(script, `${nodeFixtureHeader(executable)}
console.log(JSON.stringify({ pid: process.pid, executable: process.execPath, args: process.argv.slice(1) }))
`, { flag: 'wx', mode: 0o700 })
  const args = ['--flag', 'a b', "雪 ' $ *", '']
  const child = spawnSync(script, args, { encoding: 'utf8', timeout: 10_000, env: { PATH: root } })
  if (child.error) throw child.error
  assert.equal(child.status, 0, child.stderr)
  assert.deepEqual(JSON.parse(child.stdout), { pid: child.pid, executable: realpathSync(process.execPath), args: [script, ...args] })
})
