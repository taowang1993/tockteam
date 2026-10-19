import { snapshotUserRaycastOAuthRequest, snapshotUserRaycastOAuthResult, type UserRaycastOAuthRegistrationQuery } from './user-raycast-oauth-credential-contract.ts'
import type { UserRaycastStoredOAuthTokens } from './user-raycast-oauth-credentials.ts'
import type { UserRaycastOAuthTokenValues } from './user-raycast-oauth-tokens.ts'
import { createUserRaycastOAuthAuthorizations, type UserRaycastOAuthPresenter } from './user-raycast-oauth-authorization-session.ts'

export type UserRaycastOAuthCredentialStore = Readonly<{ get: () => UserRaycastStoredOAuthTokens | undefined; set: (tokens: UserRaycastOAuthTokenValues) => void; remove: () => void }>
/** Synchronous Host commits use the existing read channel; timeout cancellation cannot undo a committed save. */
export function createUserRaycastOAuthCredentialSession(options: Readonly<{
  extensionId: string; sessionId: string; revision: () => number; current: () => boolean
  store?: (providerId: string, current: () => boolean) => UserRaycastOAuthCredentialStore
  registration?: (query: UserRaycastOAuthRegistrationQuery, current: () => boolean) => unknown
  present?: UserRaycastOAuthPresenter; canPresent?: () => boolean; begin?: () => void; end?: () => void; onError?: (error: Error) => void
  send: (frame: object) => void
}>) {
  let sequence = 0, applying = false, closed = false
  const authorizations = createUserRaycastOAuthAuthorizations(options)
  return {
    get busy(): boolean { return authorizations.busy },
    close(): Promise<void> { closed = true; return authorizations.close() },
    receive(raw: unknown): boolean {
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false
      const frame = raw as Record<string, unknown>
      if (frame.type !== 'oauth-credentials' && frame.type !== 'oauth-cancel' && frame.type !== 'oauth-finished') return false
      const completion = frame.type !== 'oauth-credentials', next = typeof frame.requestId === 'string' && /^oauth-[1-9]\d{0,15}$/u.test(frame.requestId) ? Number(frame.requestId.slice(6)) : NaN
      if (closed || Object.keys(frame).sort().join(',') !== (completion ? 'extensionId,requestId,revision,sessionId,type' : 'extensionId,request,requestId,revision,sessionId,type')
        || frame.extensionId !== options.extensionId || frame.sessionId !== options.sessionId || !Number.isSafeInteger(next)
        || !Number.isSafeInteger(frame.revision) || (frame.revision as number) < 0
        || (completion ? next > sequence || (frame.revision as number) > Math.max(0, options.revision()) : next !== sequence + 1 || frame.revision !== Math.max(0, options.revision()))) throw Error('Unowned OAuth credential request')
      if (completion) { authorizations.release(frame.requestId as string, frame.revision as number); return true }
      const request = snapshotUserRaycastOAuthRequest(frame.request)
      if (!request || applying) throw Error('Invalid OAuth credential request')
      sequence = next
      if (request.kind === 'authorize') {
        authorizations.start(frame.requestId as string, frame.revision as number, Object.freeze({ providerId: request.providerId, redirectMethod: request.redirectMethod, url: request.url }))
        return true
      }
      let result: unknown, succeeded = false
      applying = true
      try {
        if (!options.current()) throw Error()
        if (request.kind === 'registration') {
          if (!options.registration) throw Error()
          result = options.registration(Object.freeze({ providerId: request.providerId, redirectMethod: request.redirectMethod }), options.current)
        } else {
          if (!options.store) throw Error()
          const store = options.store(request.providerId, options.current)
          if (!options.current()) throw Error()
          if (request.kind === 'get') result = store.get() ?? null
          else { if (request.kind === 'set') store.set(request.tokens); else store.remove(); result = null }
        }
        result = snapshotUserRaycastOAuthResult(request, result)
        if (!options.current() || result === undefined) throw Error()
        succeeded = true
      } catch { /* Private provider errors must never reach projection, diagnostics or the child. */ }
      finally { applying = false }
      options.send({ type: 'oauth-result', extensionId: options.extensionId, sessionId: options.sessionId, revision: frame.revision, requestId: frame.requestId, succeeded,
        ...(succeeded ? { result } : { message: request.kind === 'registration' ? 'OAuth provider registration is unavailable' : 'OAuth credentials are unavailable' }) })
      return true
    },
  }
}
