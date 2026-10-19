import { lstatSync, opendirSync } from 'node:fs'
import { basename, join } from 'node:path'

export const USER_RAYCAST_OAUTH_PROVIDER_LIMIT = 32
export const USER_RAYCAST_OAUTH_STORAGE_BYTES = 2 * 1024 * 1024
const entryLimit = 1024
const credentialName = /^[a-z0-9][a-z0-9_-]{0,63}\.oauth\.[a-f0-9]{64}\.v1\.json(?:\.([a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})\.tmp)?$/u
const unavailable = (): never => { throw Error('OAuth credential capacity is unavailable') }

/** Read-only admission of the prospective durable bytes, including preserved old staging files. */
export function admitUserRaycastOAuthCredentialBytes(root: string, target: string, bytes: number, ownedStaging?: string): void {
  const name = basename(target), staging = ownedStaging === undefined ? undefined : basename(ownedStaging)
  if (!credentialName.test(name) || name.endsWith('.tmp') || !Number.isSafeInteger(bytes) || bytes < 1 || bytes > 256 * 1024
    || staging !== undefined && (!staging.startsWith(name+'.') || !credentialName.test(staging) || !staging.endsWith('.tmp'))) return unavailable()
  let entries = 0, providers = 0, total = 0, previous = 0, exists = false
  const directory = opendirSync(root)
  try {
    for (let entry = directory.readSync(); entry; entry = directory.readSync()) {
      if (++entries > entryLimit) return unavailable()
      const match = credentialName.exec(entry.name)
      if (!match || entry.name === staging) continue
      const stat = lstatSync(join(root, entry.name))
      if (!stat.isFile() || stat.nlink !== 1 || (stat.mode & 0o7777) !== 0o600 || !Number.isSafeInteger(stat.size) || stat.size < 0
        || typeof process.getuid === 'function' && stat.uid !== process.getuid()) return unavailable()
      total += stat.size
      if (!Number.isSafeInteger(total)) return unavailable()
      if (!match[1]) providers++
      if (entry.name === name) { exists = true; previous = stat.size }
    }
  } finally { directory.closeSync() }
  if (providers + Number(!exists) > USER_RAYCAST_OAUTH_PROVIDER_LIMIT || total - previous + bytes > USER_RAYCAST_OAUTH_STORAGE_BYTES) return unavailable()
}
