import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { stop } from 'esbuild'

test('the approved first-party packaging entry emits separate build storage and recovery workers', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-storage-package-')), output = join(root, 'output')
  t.after(async () => { await stop(); rmSync(root, { recursive: true, force: true }) })
  const { buildUserRaycast } = await import(new URL('../scripts/user-raycast-build.mjs', import.meta.url).href)
  await buildUserRaycast(output)
  assert.equal(existsSync(join(output, 'build-storage-worker.mjs')), true, 'The packaged Host needs its isolated first-party build storage worker')
  assert.doesNotMatch(readFileSync(join(output, 'build-storage-worker.mjs'), 'utf8'), /child_process/u, 'The fixed metadata reader must never launch descendants')
  assert.equal(existsSync(join(output, 'build-recovery-worker.mjs')), true, 'The packaged Host needs its fixed recovery admission worker')
  assert.doesNotMatch(readFileSync(join(output, 'build-recovery-worker.mjs'), 'utf8'), /child_process/u, 'The fixed recovery worker must never launch descendants')
})
