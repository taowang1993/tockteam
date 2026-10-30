import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { userRaycastMacToolchain } from '/Users/taowang/projects/tockteam/scripts/user-raycast-applications-build.mjs'

const repo = '/Users/taowang/projects/tockteam'
const root = mkdtempSync('/Users/taowang/Documents/Codex/2026-10-30/read/work/launcher-symbol-syntax.noindex-')
const identity = lstatSync(root), [compiler, sdk] = userRaycastMacToolchain()
const source = join(repo, 'src/user-raycast-menu-native.mm')
const inputs = [source, ...readdirSync(join(repo, 'src')).filter(name => name.endsWith('.h')).map(name => join(repo, 'src', name))]
const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex')
const before = inputs.map(path => ({ path, sha256: hash(path) }))
const result = { kind: 'CPU Syntax Check Only', inputs: before, runs: [], inputsUnchanged: false, cleanup: false }
try {
  mkdirSync(join(root, 'modules'))
  for (const arch of ['arm64', 'x86_64']) {
    const args = ['-fsyntax-only', '-arch', arch, '-mmacosx-version-min=12.0', '-isysroot', sdk, '-std=c++17', '-fobjc-arc', '-Wall', '-Wextra', '-Werror', '-I', join(repo, '.stage/node-runtime/include/node'), source]
    try {
      const { stdout, stderr } = await promisify(execFile)(compiler + '++', args, {
        cwd: repo, shell: false, timeout: 50_000, maxBuffer: 1024 * 1024,
        env: { ...process.env, TMPDIR: root, CLANG_MODULE_CACHE_PATH: join(root, 'modules') },
      })
      result.runs.push({ arch, args, exitCode: 0, stdout, stderr })
    } catch (error) {
      result.runs.push({ arch, args, exitCode: error.code, stdout: error.stdout ?? '', stderr: error.stderr ?? '', error: error.message })
      throw error
    }
  }
  result.inputsUnchanged = before.every(row => row.sha256 === hash(row.path))
  assert.equal(result.inputsUnchanged, true)
} finally {
  const current = lstatSync(root)
  assert.ok(current.isDirectory() && !current.isSymbolicLink() && current.dev === identity.dev && current.ino === identity.ino)
  rmSync(root, { recursive: true })
  result.cleanup = true
  process.stdout.write(JSON.stringify(result, null, 2) + '\n')
}
