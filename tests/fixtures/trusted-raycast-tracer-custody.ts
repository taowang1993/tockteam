import assert from 'node:assert/strict'
import { lstatSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname } from 'node:path'

/** Recorded metadata is evidence to check, never a process or filesystem cleanup capability. */
export function assertTrustedRaycastTracerWorkspaceRetired(metadata: string, temporaryRoot = tmpdir()): void {
  const record: unknown = JSON.parse(readFileSync(metadata, 'utf8'))
  assert.ok(record !== null && typeof record === 'object' && !Array.isArray(record))
  const workspace = (record as Record<string, unknown>).workspace
  assert.ok(typeof workspace === 'string')
  assert.equal(dirname(workspace), temporaryRoot)
  assert.match(basename(workspace), /^tockteam-trusted-raycast-[a-zA-Z0-9]+$/u)
  assert.throws(() => lstatSync(workspace), error => (error as NodeJS.ErrnoException).code === 'ENOENT')
}
