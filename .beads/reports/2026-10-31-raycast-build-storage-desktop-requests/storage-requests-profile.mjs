import { readFileSync, writeFileSync, openSync, closeSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawn } from 'node:child_process'
import { join } from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const output = '/Users/taowang/Documents/Codex/2026-10-31/read/work/storage-requests-final-parent-r2'
const selectors = [
  'tests/user-raycast-build-storage-contract.test.ts',
  'tests/user-raycast-build-storage-ipc.test.ts',
  'tests/user-raycast-build-storage-preload.test.ts',
  'tests/user-raycast-build-storage-main.test.ts',
  'tests/user-raycast-build-main.test.ts',
  'tests/user-raycast-build-main-boundaries.test.ts',
  'tests/user-raycast-build-main-source.test.ts',
  'tests/user-raycast-build-shutdown.test.ts',
  'tests/user-raycast-build-storage-controller.test.ts',
  'tests/user-raycast-build-storage-controller-boundaries.test.ts',
  'tests/user-raycast-build-storage-controller-lifecycle.test.ts',
  'tests/user-raycast-build-storage-packaging.test.ts',
  'tests/user-raycast-build-tool-owner.test.ts',
  'tests/user-raycast-build-tool-owner-regressions.test.ts',
  'tests/user-raycast-ipc.test.ts',
  'tests/launcher-preload-bridge.test.ts',
  'tests/launcher-security.test.ts',
  'tests/user-raycast-symbol-picker-contract.test.ts',
  'tests/user-raycast-symbol-picker-ipc.test.ts',
  'tests/user-raycast-symbol-picker-main.test.ts',
  'tests/user-raycast-extension-appearance-preload.test.ts',
  'tests/user-raycast-command-shortcut-recording-ipc.test.ts',
  'tests/user-raycast-command-shortcut-recording-preload.test.ts',
  'tests/user-raycast-extension-icons-main.test.ts',
]
if (selectors.some(path => /menu-build|trusted-raycast-native-effects|[*?]/u.test(path))) throw Error('Prohibited selector')
const paths = [...new Set([
  'src/main.ts', 'src/user-raycast-ipc.ts', 'src/launcher-preload-bridge.ts', 'src/user-raycast-build-storage-contract.ts',
  'src/user-raycast-build-storage-controller.ts', 'src/user-raycast-build-workspaces.ts', 'src/user-raycast-build-removal.ts',
  'scripts/user-raycast-root-search-proof.mjs', 'tests/fixtures/user-raycast-build-main.ts',
  '.stage/node-runtime/bin/node', '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/compatibility-ledger.json', ...selectors,
])]
const pin = path => {
  const bytes = readFileSync(join(repo, path))
  return { path, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
}
const before = paths.map(pin), executable = join(repo, '.stage/node-runtime/bin/node')
const args = ['--test', '--test-concurrency=4', '--test-timeout=15000', '--test-reporter=tap', ...selectors]
const startedAt = new Date().toISOString()
writeFileSync(`${output}-command.json`, JSON.stringify({ executable, args, startedAt, before }, null, 2) + '\n', { flag: 'wx' })
const fd = openSync(`${output}.tap`, 'wx')
const child = spawn(executable, args, { cwd: repo, stdio: ['ignore', fd, fd], shell: false })
let result
try {
  result = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', (exitCode, signal) => resolve({ exitCode, signal })) })
} finally { closeSync(fd) }
const after = paths.map(pin), unchanged = JSON.stringify(before) === JSON.stringify(after)
const raw = readFileSync(`${output}.tap`), text = raw.toString('utf8')
const count = name => Number([...text.matchAll(new RegExp(`^# ${name} (\\d+)$`, 'gmu'))].at(-1)?.[1] ?? NaN)
const receipt = { ...result, startedAt, finishedAt: new Date().toISOString(), selectors: selectors.length, unchanged,
  counts: Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped'].map(name => [name, count(name)])),
  raw: { bytes: raw.length, sha256: createHash('sha256').update(raw).digest('hex') }, before, after }
writeFileSync(`${output}-result.json`, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx' })
console.log(JSON.stringify({ ...result, selectors: selectors.length, unchanged, counts: receipt.counts, raw: receipt.raw }))
if (result.exitCode !== 0 || !unchanged || receipt.counts.fail !== 0 || receipt.counts.cancelled !== 0 || receipt.counts.skipped !== 0) process.exitCode = 1
