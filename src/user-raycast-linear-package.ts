import { createHash } from 'node:crypto'
import { lstatSync } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { readTrustedRaycastFileSnapshot } from './trusted-raycast-artifact-admission.ts'

// SDK 1.104.19, recorded in 2026-10-29-raycast-reviewed-builds.json. The manifest
// only permits a bounded read. Only the complete normalized digest admits the result.
// This grants neither execution approval nor access to a Linear account.
export const LINEAR_BUILD = Object.freeze({
  source: 'https://github.com/raycast/extensions/tree/1063bfaa34be81528c4e397c91b57c42ec370d79/extensions/linear',
  rawCommandBytes: 222_172_154,
  files: 302,
  bytes: 43_850_613,
  digest: 'c6dd5924c9c9ba22cf3d2ed9035c4919607e933038c5a3f5b2f3040209b9b38b',
})

const emitted = { bytes: 9669, hash: 'be683c4133ada3a83db09a89ac7e817a7462e5a4abe57899aabe3ac2bb5e489d' }
const normalized = { bytes: 7115, hash: 'd5d53e9df33c6ecc81e9706352198d59a9cc14c9ba8057b0ea91c7591a5037c3' }

export function matchesLinearManifest(bytes: Buffer, kind: 'emitted' | 'normalized'): boolean {
  const pin = kind === 'emitted' ? emitted : normalized
  return bytes.length === pin.bytes && createHash('sha256').update(bytes).digest('hex') === pin.hash
}

export function readLinearManifest(directory: string, kind: 'emitted' | 'normalized'): Buffer | undefined {
  if (!isAbsolute(directory) || !lstatSync(directory).isDirectory()) return
  const file = join(directory, 'package.json')
  const stat = lstatSync(file, { bigint: true, throwIfNoEntry: false })
  const size = kind === 'emitted' ? emitted.bytes : normalized.bytes
  if (!stat?.isFile() || stat.size !== BigInt(size)) return
  const raw = readTrustedRaycastFileSnapshot(file, size, stat)
  if (!(raw.mode & 0o7000) && matchesLinearManifest(raw.bytes, kind)) return raw.bytes
}

export function checkLinearDigest(digest: string): void {
  if (digest !== LINEAR_BUILD.digest) throw new Error('Extension exceeds the ordinary bundle bound and does not match the reviewed Linear digest')
}
