import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { TestContext } from 'node:test'
import { nodeFixtureHeader } from './user-raycast-node-script.ts'

// These tests interpose a real Node process to delay or alter selected protocol frames.
// The owner signals the relay and then its group. Let the command exit through its
// normal stdin handler so a second signal cannot interrupt its coverage write.
export function writeCommandRelay(file: string, routing: string) {
  const root = dirname(file)
  const waitForEOF = join(root, 'wait-for-input-end.cjs')
  writeFileSync(waitForEOF, "process.on('SIGTERM', () => {})\n", { flag: 'wx' })
  writeFileSync(file, `${nodeFixtureHeader()}
const fs = require('node:fs'), path = require('node:path'), readline = require('node:readline')
const child = require('node:child_process').spawn(process.execPath, [
  '--require', ${JSON.stringify(waitForEOF)}, ...process.argv.slice(2)
], { stdio: ['pipe', 'pipe', 'pipe'] })
const closeInput = () => { if (child.stdin.writable) child.stdin.end() }
process.once('SIGTERM', closeInput)
process.stdin.once('end', closeInput)
child.stderr.pipe(process.stderr)
child.once('exit', code => {
  if (code === 0) fs.writeFileSync(${JSON.stringify(join(root, 'command-exited'))}, String(child.pid), { flag: 'wx' })
  process.exit(code ?? 1)
})
${routing}
`, { flag: 'wx', mode: 0o700 })
}

export function commandExited(t: TestContext, root: string) {
  const marker = join(root, 'command-exited')
  if (!existsSync(marker)) return false
  t.diagnostic(`Relay command exited normally: ${readFileSync(marker, 'utf8')}`)
  return true
}
