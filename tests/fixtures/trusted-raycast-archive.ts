import { execFileSync } from 'node:child_process'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
// @ts-expect-error First-party JavaScript build helper.
import { trustedRaycastTarPath } from '../../scripts/trusted-raycast-build.mjs'

export function extractTestArchive(
  bytes: Buffer,
  work: string,
  options: { timeout: number; env?: NodeJS.ProcessEnv },
  members: readonly string[] = [],
): void {
  // tar can stop at the end marker while Node is still piping zero padding.
  // Use the verified bytes in this test's private directory without reopening the vendor path.
  const input = join(work, 'input.tar')
  writeFileSync(input, bytes, { flag: 'wx', mode: 0o600 })
  try {
    execFileSync(trustedRaycastTarPath(), ['xf', 'input.tar', ...members], { ...options, cwd: work })
  } finally { rmSync(input) }
}
