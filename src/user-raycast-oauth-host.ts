import type { UserRaycastOAuthRegistrationQuery } from './user-raycast-oauth-credential-contract.ts'
import { snapshotUserRaycastOAuthCredentialIdentity } from './user-raycast-oauth-credentials.ts'
import { snapshotUserRaycastPkceRegistration, type UserRaycastPkceRegistration } from './user-raycast-oauth.ts'

export type UserRaycastOAuthHostIdentity = Readonly<{ installationId: string; extensionId: string; digest: string }>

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
