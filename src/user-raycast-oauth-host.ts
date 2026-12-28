import type { UserRaycastCommandLaunchOrigin } from './user-raycast-manager.ts'
import { isUserRaycastAuthUrl } from './user-raycast-contract.ts'
import { LINEAR_SEARCH, LINEAR_VIEWS } from './user-raycast-linear-package.ts'
import type { UserRaycastOAuthRegistrationQuery } from './user-raycast-oauth-credential-contract.ts'
import { snapshotUserRaycastOAuthCredentialIdentity } from './user-raycast-oauth-credentials.ts'
import { snapshotUserRaycastPkceRegistration, type UserRaycastPkceRegistration } from './user-raycast-oauth.ts'

export type UserRaycastOAuthHostIdentity = Readonly<{ installationId: string; extensionId: string; digest: string }>

type Lookup = (origin: UserRaycastCommandLaunchOrigin, query: UserRaycastOAuthRegistrationQuery, current: () => boolean) => unknown

/** A public ID for a separately prepared read-only Linear view, never a substitute for a provider registration. */
export function bindLinearSearch(origin: UserRaycastCommandLaunchOrigin, lookup: Lookup | undefined, current: () => boolean) {
  if (origin.extensionId !== 'linear' || origin.mode !== 'view' || origin.launchType !== 'userInitiated') return
  const reviewed = (origin.digest === LINEAR_SEARCH.digest && origin.command === 'search-issues')
    || (origin.digest === LINEAR_VIEWS.digest && LINEAR_VIEWS.commands.includes(origin.command))
  if (!reviewed) return
  const query = Object.freeze({ providerId: 'linear', redirectMethod: 'web' })
  const read = (active: () => boolean) => {
    try {
      const record = snapshotUserRaycastPkceRegistration(lookup?.(origin, query, active))
      if (record?.endpoint === 'https://linear.app/oauth/authorize' && record.redirectURI === 'http://127.0.0.1:38437/linear/callback'
        && /^[\da-f]{32}$/iu.test(record.clientId) && active()) return record.clientId
    } catch { /* No public registration can be confirmed. */ }
  }
  const clientId = read(current)
  if (!clientId) throw new Error('This Linear view needs a matching read-only registration.')
  return Object.freeze({
    clientId,
    accepts: (url: unknown, active: () => boolean) => isUserRaycastAuthUrl(url)
      && new URL(url).searchParams.get('client_id') === clientId && read(active) === clientId,
  })
}

/** Public provider registrations belong to Desktop Host configuration, never an extension or renderer. */
export function createUserRaycastOAuthRegistrations(raw: string | undefined) {
  const entries = new Map<string, UserRaycastPkceRegistration>()
  const key = (identity: UserRaycastOAuthHostIdentity, providerId: string): string => {
    const captured = snapshotUserRaycastOAuthCredentialIdentity({ installationId: identity.installationId, extensionId: identity.extensionId, providerId })
    if (typeof identity.digest !== 'string' || !/^[a-f0-9]{64}$/u.test(identity.digest)) throw Error()
    return JSON.stringify([captured.installationId, captured.extensionId, identity.digest, captured.providerId])
  }
  try {
    if (typeof raw !== 'string' || Buffer.byteLength(raw) > 64 * 1024) throw Error()
    const rows: unknown = JSON.parse(raw)
    if (!Array.isArray(rows) || rows.length > 32) throw Error()
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)
        || Object.keys(row).sort().join(',') !== 'clientId,digest,endpoint,extensionId,installationId,providerId,redirectURI') throw Error()
      const entryKey = key(row, row.providerId)
      const registration = snapshotUserRaycastPkceRegistration({ endpoint: row.endpoint, clientId: row.clientId, redirectURI: row.redirectURI })
      if (!registration || entries.has(entryKey)) throw Error()
      entries.set(entryKey, registration)
    }
  } catch { entries.clear() } // A partial or ambiguous configuration grants no presentation authority.
  return Object.freeze({
    get(identity: UserRaycastOAuthHostIdentity, query: UserRaycastOAuthRegistrationQuery, current: () => boolean): UserRaycastPkceRegistration | undefined {
      try {
        if (!current() || query.redirectMethod !== 'web') return undefined
        const registration = entries.get(key(identity, query.providerId))
        return current() ? registration : undefined
      } catch { return undefined }
    },
  })
}
