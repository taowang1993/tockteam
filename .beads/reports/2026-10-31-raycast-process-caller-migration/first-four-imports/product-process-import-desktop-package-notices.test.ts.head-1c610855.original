import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
// @ts-expect-error Existing bounded process-group cleanup helper is JavaScript-only.
import { stopOwnedChild } from '../scripts/trusted-raycast-process.mjs'

type Result = { code: number | null; signal: NodeJS.Signals | null; stdout: Buffer; stderr: Buffer }

async function runOwned(command: string, args: string[], cwd: string, env: NodeJS.ProcessEnv, timeoutMs = 30000): Promise<Result> {
  const child: ChildProcess = spawn(command, args, { cwd, env, shell: false, detached: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let timer: NodeJS.Timeout | undefined, byteCount = 0
  const stdout: Buffer[] = [], stderr: Buffer[] = []
  const done = new Promise<Result>((resolve, reject) => {
    const collect = (target: Buffer[]) => (chunk: Buffer) => {
      byteCount += chunk.byteLength
      if (byteCount > 256 * 1024) { reject(Error('pack verification exceeded its output limit')); return }
      target.push(chunk)
    }
    child.stdout?.on('data', collect(stdout)); child.stderr?.on('data', collect(stderr))
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal, stdout: Buffer.concat(stdout), stderr: Buffer.concat(stderr) }))
  })
  try {
    assert.ok(child.pid, 'pack verification process must have an owned process group')
    const timeout = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(Error(`pack verification timed out after ${timeoutMs}ms`)), timeoutMs) })
    const result = await Promise.race([done, timeout])
    assert.equal(result.code, 0, `pack verification failed: ${result.stderr.toString('utf8')}`)
    return result
  } finally { clearTimeout(timer); await stopOwnedChild(child, 250, true) }
}

test('Desktop package retains root and user Raycast third-party notices', { timeout: 90000 }, async () => {
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
  const temporary = mkdtempSync(join(tmpdir(), 'raycast-desktop-package-notices-')), root = `${temporary}.noindex`
  renameSync(temporary, root); chmodSync(root, 0o700)
  const identity = lstatSync(root)
  const packageRoot = join(root, 'fixture'), destination = join(root, 'packs')
  const content = new Map<string, Buffer>([
    ['LICENSE', Buffer.from('FIRST_PARTY_ROOT_LICENSE_FIXTURE\n')],
    ['THIRD_PARTY_NOTICES.md', Buffer.from('FIRST_PARTY_ROOT_THIRD_PARTY_NOTICES_FIXTURE\n')],
    ['dist/user-raycast/third-party-notices/inventory.json', Buffer.from('FIRST_PARTY_RAYCAST_INVENTORY_FIXTURE\n')],
    ['dist/user-raycast/third-party-notices/fake.txt', Buffer.from('FIRST_PARTY_RAYCAST_NOTICE_FIXTURE\n')],
    ['dist/user-raycast/child.mjs', Buffer.from('FIRST_PARTY_RAYCAST_RUNTIME_FIXTURE\n')],
    ['unrelated.txt', Buffer.from('FIRST_PARTY_UNRELATED_FIXTURE\n')],
  ])
  try {
    mkdirSync(packageRoot, { recursive: true, mode: 0o700 }); mkdirSync(destination, { mode: 0o700 })
    const sourcePackage = JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')) as { files: string[] }
    writeFileSync(join(packageRoot, 'package.json'), JSON.stringify({
      name: 'tockteam-desktop-notice-fixture', version: '1.0.0', license: 'UNLICENSED', files: sourcePackage.files,
      scripts: { prepack: `node -e "require('node:fs').writeFileSync('unexpected-prepack', 'ran')"` },
    }, null, 2) + '\n')
    for (const [path, bytes] of content) { const target = join(packageRoot, path); mkdirSync(dirname(target), { recursive: true }); writeFileSync(target, bytes) }
    const env = { ...process.env, PNPM_CONFIG_IGNORE_SCRIPTS: 'true', PNPM_CONFIG_IGNORE_PNPMFILE: 'true', PNPM_CONFIG_OFFLINE: 'true', PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false', pnpm_config_verify_deps_before_run: 'false', PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS: 'false' }
    const cli = join(repo, 'node_modules/pnpm/bin/pnpm.mjs')
    assert.ok(existsSync(cli), 'existing local pnpm CLI must be available')
    const packed = await runOwned(process.execPath, [cli, 'pack', '--json', '--pack-destination', destination], packageRoot, env)
    assert.equal(existsSync(join(packageRoot, 'unexpected-prepack')), false, 'packing must keep lifecycle scripts disabled')
    const result = JSON.parse(packed.stdout.toString('utf8')) as { filename: string }
    assert.equal(typeof result.filename, 'string', 'pnpm must report one fixture archive')
    const archive = join(destination, 'tockteam-desktop-notice-fixture-1.0.0.tgz')
    assert.ok(existsSync(archive), 'reported package archive must exist')
    const listing = (await runOwned('/usr/bin/tar', ['-tzf', archive], root, env)).stdout.toString('utf8').split(/\r?\n/u).filter(Boolean)
    const expected = ['package/LICENSE', 'package/THIRD_PARTY_NOTICES.md', 'package/dist/user-raycast/third-party-notices/inventory.json', 'package/dist/user-raycast/third-party-notices/fake.txt', 'package/dist/user-raycast/child.mjs']
    for (const path of expected) assert.ok(listing.includes(path), `archive must include ${path}`)
    assert.ok(!listing.includes('package/unrelated.txt'), 'archive must exclude files outside the allowlist')
    for (const path of expected) {
      const relative = path.slice('package/'.length)
      const extracted = (await runOwned('/usr/bin/tar', ['-xOzf', archive, path], root, env)).stdout
      assert.deepEqual(extracted, content.get(relative), `archive bytes must match the staged ${relative}`)
    }
  } finally {
    const after = lstatSync(root)
    assert.equal(after.dev, identity.dev); assert.equal(after.ino, identity.ino)
    assert.ok(after.isDirectory() && !after.isSymbolicLink())
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false, 'exclusive package fixture must be removed')
  }
})
