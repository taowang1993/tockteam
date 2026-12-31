import { linearAccessEnded, observeLinearAccess } from './user-raycast-linear-signout.ts'
import { createUserRaycastPkceRequest, authorizeUserRaycastPkceRequest, snapshotUserRaycastPkceParameters, snapshotUserRaycastPkceRegistration, type UserRaycastPkceParameters, type UserRaycastPkceRequest } from './user-raycast-oauth.ts'
import { USER_RAYCAST_LINEAR_REVOKE_MS, isLinearAuthorizationUrl, isUserRaycastAuthUrl, isUserRaycastOAuthCleanupCounts, isUserRaycastOAuthCleanupReasons, type UserRaycastOAuthCleanupPair, type UserRaycastOAuthCleanupReason } from './user-raycast-contract.ts'
import { isUserRaycastOAuthProviderId, snapshotUserRaycastOAuthCredentialResult, type UserRaycastOAuthCredentialProvider, type UserRaycastOAuthCredentialRequest, type UserRaycastOAuthRegistrationProvider, type UserRaycastOAuthAuthorizationProvider } from './user-raycast-oauth-credential-contract.ts'
import { snapshotUserRaycastOAuthTokens, userRaycastOAuthTokenSet, type UserRaycastOAuthTokenValues, type UserRaycastOAuthTokenOptions, type UserRaycastOAuthTokenResponse } from './user-raycast-oauth-tokens.ts'

export type UserRaycastOAuthClientOptions = Readonly<{ redirectMethod: string; providerName?: string; providerId?: string; providerIcon?: unknown; description?: string }>
export function snapshotUserRaycastOAuthClientOptions(raw: UserRaycastOAuthClientOptions) {
  try {
    const fields = Object.getOwnPropertyDescriptors(raw)
    if (Reflect.ownKeys(fields).some(key => typeof key !== 'string' || !['redirectMethod', 'providerName', 'providerId', 'providerIcon', 'description'].includes(key))
      || Object.values(fields).some(field => !field.enumerable || !Object.hasOwn(field, 'value'))) throw Error()
    const redirectMethod: unknown = fields.redirectMethod?.value, providerId: unknown = fields.providerId?.value === undefined ? 'default' : fields.providerId.value
    const providerName: unknown = fields.providerName?.value === undefined ? 'OAuth Provider' : fields.providerName.value, description: unknown = fields.description?.value === undefined ? '' : fields.description.value
    if (typeof redirectMethod !== 'string' || !['web', 'app', 'appURI', 'clientIdMetadataDocument'].includes(redirectMethod)
      || !isUserRaycastOAuthProviderId(providerId) || !isUserRaycastOAuthProviderId(providerName)
      || typeof description !== 'string' || !description.isWellFormed() || /[\u0000-\u001f\u007f]/u.test(description) || Buffer.byteLength(description) > 1024) throw Error()
    return Object.freeze({ redirectMethod, providerId, providerName, description, providerIcon: fields.providerIcon?.value as unknown })
  } catch { throw Error('Invalid OAuth client options') }
}

/** Separate legacy pilot cleanup from persistent clients without giving storage sign-in authority. */
export function createUserRaycastOAuthClients(host: Readonly<{
  verifyLinearAccess?: boolean
  linearActionScope?: string | undefined
  extensionId: () => string | undefined; owner: () => symbol; credentials: () => UserRaycastOAuthCredentialProvider | undefined
  registration?: () => UserRaycastOAuthRegistrationProvider | undefined
  authorizeUrl?: () => UserRaycastOAuthAuthorizationProvider | undefined
  authUrl: () => ((url: string) => void | Promise<void>) | undefined
}>) {
  const authorizations = new Map<AbortController, Promise<unknown>>()
  async function cancelUserRaycastOAuthAuthorizations(): Promise<void> {
    const pending = [...authorizations]
    for (const [controller] of pending) controller.abort()
    await Promise.allSettled(pending.map(([, work]) => work))
  }
  /** Host storage and explicit registrations; request creation grants no browser presentation authority. */
  class UserRaycastOAuthClient {
    private readonly owner = host.owner()
    readonly providerId: string
    readonly providerName: string
    description: string
    private readonly redirectMethod: string
    private readonly requests = new WeakSet<UserRaycastPkceRequest>()
    private latestRequest: UserRaycastPkceRequest | undefined
    private pending: AbortController | undefined
    private authorization: Promise<{ authorizationCode: string }> | undefined
    private readonly credentials: UserRaycastOAuthCredentialProvider
    private readonly registration: UserRaycastOAuthRegistrationProvider | undefined
    private readonly authorizeUrl: UserRaycastOAuthAuthorizationProvider | undefined
    constructor(options: ReturnType<typeof snapshotUserRaycastOAuthClientOptions>, credentials: UserRaycastOAuthCredentialProvider, registration?: UserRaycastOAuthRegistrationProvider, authorizeUrl?: UserRaycastOAuthAuthorizationProvider) {
      this.credentials = credentials; this.registration = registration; this.authorizeUrl = authorizeUrl
      this.providerId = options.providerId; this.providerName = options.providerName; this.description = options.description
      this.redirectMethod = options.redirectMethod
    }
    async authorizationRequest(options: unknown): Promise<UserRaycastPkceRequest> {
      if (this.pending) throw Error('OAuth sign-in is already pending')
      if (!this.registration || this.redirectMethod !== 'web') throw Error('OAuth provider registration is unavailable')
      const captured = snapshotUserRaycastPkceParameters(options)
      let approved
      try { approved = snapshotUserRaycastPkceRegistration(await this.registration(Object.freeze({ providerId: this.providerId, redirectMethod: this.redirectMethod }))) }
      catch { throw Error('OAuth provider registration is unavailable') }
      if (!approved || approved.endpoint !== captured.endpoint || approved.clientId !== captured.clientId) throw Error('OAuth provider registration is unavailable')
      const request = createUserRaycastPkceRequest({ ...captured, redirectURI: approved.redirectURI })
      this.requests.add(request); this.latestRequest = request
      return request
    }
    async authorize(options: unknown): Promise<{ authorizationCode: string }> {
      if (this.owner !== host.owner()) throw Error('OAuth authorization is unavailable')
      if (!this.authorizeUrl) throw Error('OAuth provider registration is unavailable')
      if (this.pending) throw Error('OAuth sign-in is already pending')
      const direct = this.requests.has(options as UserRaycastPkceRequest)
      const request = direct ? options as UserRaycastPkceRequest : this.latestRequest
      let custom: unknown
      if (!direct) {
        try {
          const fields = Object.getOwnPropertyDescriptors(options)
          if (Reflect.ownKeys(fields).length !== 1 || !Object.hasOwn(fields, 'url') || !Object.hasOwn(fields.url!, 'value') || !fields.url!.enumerable || typeof fields.url!.value !== 'string') throw Error()
          custom = fields.url!.value
        } catch { throw Error('Invalid OAuth authorization request') }
      }
      if (!request) throw Error('Invalid OAuth authorization request')
      if (authorizations.size >= 8) throw Error('OAuth sign-in is busy')
      const controller = new AbortController(); this.pending = controller
      const work = authorizeUserRaycastPkceRequest(request, { signal: controller.signal, ...(typeof custom === 'string' ? { url: custom } : {}), onAuthorizeUrl: async url => {
        try {
          const result = await this.authorizeUrl!(Object.freeze({ providerId: this.providerId, redirectMethod: this.redirectMethod, url }), controller.signal)
          if (result !== null) throw Error()
        } catch { throw Error('OAuth authorization is unavailable') }
      } }).then(result => {
        if (controller.signal.aborted || this.owner !== host.owner()) throw Error('OAuth authorization is unavailable')
        return { authorizationCode: result.code }
      }).finally(() => {
        controller.abort(); authorizations.delete(controller); this.pending = undefined; this.authorization = undefined
      })
      this.authorization = work; authorizations.set(controller, work)
      return work
    }
    private async apply(request: UserRaycastOAuthCredentialRequest) {
      try {
        const result = snapshotUserRaycastOAuthCredentialResult(request, await this.credentials(request))
        if (result === undefined) throw Error()
        return result
      } catch { throw Error('OAuth credentials are unavailable') }
    }
    async getTokens() {
      const result = await this.apply(Object.freeze({ kind: 'get', providerId: this.providerId }))
      return result === null ? undefined : userRaycastOAuthTokenSet(result.values, result.updatedAt, () => Date.now())
    }
    async setTokens(raw: UserRaycastOAuthTokenOptions | UserRaycastOAuthTokenResponse): Promise<void> {
      const tokens = Object.freeze(snapshotUserRaycastOAuthTokens(raw))
      await this.apply(Object.freeze({ kind: 'set', providerId: this.providerId, tokens }))
    }
    async removeTokens(): Promise<void> {
      const pending = this.authorization; this.pending?.abort()
      if (pending) await pending.catch(() => {})
      await this.apply(Object.freeze({ kind: 'remove', providerId: this.providerId }))
    }
  }

  type LinearAuthRequest = UserRaycastPkceRequest
  const linearPkceClients = new Set<Pick<LinearPkceClient, 'removeTokens'>>()
  // Count settled first-party requests across this child's lifetime, never repeated cleanup callers.
  const oauthCleanupCounts = { attempted: 0, confirmed: 0, failed: 0 }
  let oauthCleanupPair: UserRaycastOAuthCleanupPair | undefined
  async function revokeUserRaycastOAuthTokens(): Promise<void> {
    await cancelUserRaycastOAuthAuthorizations()
    const results = await Promise.allSettled([...linearPkceClients].map(async client => client.removeTokens()))
    const reasons = results.flatMap<UserRaycastOAuthCleanupReason>(result => result.status === 'fulfilled' ? []
      : result.reason instanceof Error && isUserRaycastOAuthCleanupReasons(result.reason.cause) ? result.reason.cause : ['unknown'])
    if (reasons.length) {
      const complete = results.every(result => result.status === 'fulfilled' || result.reason instanceof Error && isUserRaycastOAuthCleanupReasons(result.reason.cause)
        && 'cleanupCounts' in result.reason && isUserRaycastOAuthCleanupCounts(result.reason.cleanupCounts) && result.reason.cleanupCounts.failed >= result.reason.cause.length)
      // Omit incomplete or over-bound totals rather than clamp them or imply zero failures.
      const counts = complete && isUserRaycastOAuthCleanupCounts(oauthCleanupCounts) && oauthCleanupCounts.failed > 0 ? { ...oauthCleanupCounts } : undefined
      throw Object.assign(new Error('Linear OAuth token revocation could not be confirmed', { cause: [...new Set(reasons)].sort() }), {
        ...(counts ? { cleanupCounts: counts } : {}),
        ...(counts && oauthCleanupPair ? { cleanupPair: oauthCleanupPair } : {}),
      })
    }
  }
  class LinearPkceClient {
    readonly providerName = 'Linear'
    description = 'Connect your Linear account'
    private tokens: { values: UserRaycastOAuthTokenValues; updatedAt: number } | null = null
    private pending: AbortController | undefined
    private cleanup: Promise<void> | undefined
    private accessCheck: ReturnType<typeof observeLinearAccess> | undefined
    private requests = new WeakSet<LinearAuthRequest>()
    private latestRequest: LinearAuthRequest | undefined
    constructor(options: { providerId?: string; redirectMethod?: string }) {
      if (host.extensionId() !== 'linear' || options.providerId !== 'linear' || options.redirectMethod !== 'web') throw new Error('Raycast API OAuth.PKCEClient is not admitted by this capability')
    }
    private checkSignIn() {
      if (this.pending) throw new Error('Linear sign-in is already pending')
      // A failed cleanup blocks setTokens. Do not open a browser for a grant
      // this client could neither accept nor revoke.
      if (this.cleanup) throw new Error('Confirm Linear sign-out before signing in again.')
    }
    async authorizationRequest(options: UserRaycastPkceParameters): Promise<LinearAuthRequest> {
      this.checkSignIn()
      let request: LinearAuthRequest
      try {
        const fields = Object.getOwnPropertyDescriptors(options)
        if (Reflect.ownKeys(fields).some(key => !['endpoint', 'clientId', 'scope', 'extraParameters'].includes(String(key)))) throw new Error()
        request = createUserRaycastPkceRequest(Object.defineProperties({ redirectURI: 'http://127.0.0.1:38437/linear/callback' }, fields) as Parameters<typeof createUserRaycastPkceRequest>[0])
        if (!isLinearAuthorizationUrl(request.toURL(), host.linearActionScope ?? 'read')) throw new Error()
      } catch { throw new Error(host.linearActionScope ? 'Unexpected Linear command permissions' : 'Only direct read-only Linear OAuth is supported') }
      this.requests.add(request); this.latestRequest = request
      return request
    }
    async authorize(options: LinearAuthRequest | { url: string }): Promise<{ authorizationCode: string }> {
      this.checkSignIn()
      const presenter = host.linearActionScope ? host.authorizeUrl?.() : undefined
      const readOnly = host.linearActionScope ? undefined : host.authUrl()
      if (!presenter && !readOnly) throw new Error('Raycast API OAuth.PKCEClient.authorize is unavailable')
      const direct = this.requests.has(options as LinearAuthRequest)
      const request = direct ? options as LinearAuthRequest : this.latestRequest
      let custom: unknown
      if (!direct) {
        try {
          const fields = Object.getOwnPropertyDescriptors(options)
          if (Reflect.ownKeys(fields).length !== 1 || !Object.hasOwn(fields, 'url') || !Object.hasOwn(fields.url!, 'value') || !fields.url!.enumerable) throw new Error()
          custom = fields.url!.value
        } catch { throw new Error('Invalid Linear OAuth authorization request') }
      }
      if (!request || !direct && (presenter || typeof custom !== 'string' || !isUserRaycastAuthUrl(custom))) throw new Error('Invalid Linear OAuth authorization request')
      const controller = new AbortController()
      this.pending = controller
      const onAuthorizeUrl = readOnly ?? (async (url: string) => {
        const lease = await presenter!(Object.freeze({ providerId: 'linear-actions', redirectMethod: 'web', url }), controller.signal)
        if (lease !== null || controller.signal.aborted) throw Error('Linear sign-in is unavailable')
      })
      try {
        const result = await authorizeUserRaycastPkceRequest(request, { signal: this.pending.signal, onAuthorizeUrl, ...(typeof custom === 'string' ? { url: custom } : {}) })
        return { authorizationCode: result.code }
      } finally { controller.abort(); this.pending = undefined }
    }
    async getTokens() { return this.tokens ? userRaycastOAuthTokenSet(this.tokens.values, this.tokens.updatedAt, () => Date.now()) : null }
    async setTokens(raw: UserRaycastOAuthTokenOptions | UserRaycastOAuthTokenResponse): Promise<void> {
      const values = snapshotUserRaycastOAuthTokens(raw)
      if (this.cleanup) await this.cleanup
      this.cleanup = undefined
      this.accessCheck?.stop()
      this.accessCheck = host.verifyLinearAccess && values.refreshToken && values.refreshToken !== values.accessToken
        && values.expiresIn !== undefined && values.expiresIn > 5
        ? observeLinearAccess(values.accessToken, values.expiresIn) : undefined
      this.tokens = { values, updatedAt: Date.now() }
    }
    async removeTokens(): Promise<void> {
      this.pending?.abort()
      // Keep only the cleanup outcome: repeated/concurrent callers must not turn a failed revoke into success.
      if (this.cleanup) return this.cleanup
      const tokens = this.tokens?.values
      this.tokens = null
      const expires = this.accessCheck?.stop()
      this.accessCheck = undefined
      if (!tokens) return
      const deadline = performance.now() + 2 * USER_RAYCAST_LINEAR_REVOKE_MS
      const values = [...new Set([tokens.refreshToken, tokens.accessToken].filter((value): value is string => !!value))]
      const revoke = async (token: string): Promise<UserRaycastOAuthCleanupReason | undefined> => {
        const signal = AbortSignal.timeout(USER_RAYCAST_LINEAR_REVOKE_MS)
        try {
          const body = new URLSearchParams({ token })
          // A shared value is revoked once, without guessing which credential it represents.
          if (tokens.accessToken !== tokens.refreshToken) {
            body.set('token_type_hint', token === tokens.refreshToken ? 'refresh_token' : 'access_token')
          }
          const { status } = await fetch('https://api.linear.app/oauth/revoke', {
            method: 'POST', redirect: 'manual',
            headers: { 'content-type': 'application/x-www-form-urlencoded' },
            body, signal,
          })
          // Count only a direct HTTP 200 from the revocation endpoint. Leave failure bodies unread.
          if (status === 200) return
          return Number.isInteger(status) && status >= 100 && status <= 599 ? `http-${status}` : 'unknown'
        } catch { return signal.aborted ? 'timeout' : 'transport' }
      }
      this.cleanup = Promise.resolve().then(async () => {
        // Revoke refresh first in case it invalidates the grant. A slow first reply
        // must not consume the second request's time to reach the provider.
        const results: (UserRaycastOAuthCleanupReason | undefined)[] = []
        for (const token of values) results.push(await revoke(token))
        const reasons = results.filter((reason): reason is UserRaycastOAuthCleanupReason => reason !== undefined)
        const cleanupCounts = { attempted: results.length, confirmed: results.length - reasons.length, failed: reasons.length }
        for (const key of ['attempted', 'confirmed', 'failed'] as const) oauthCleanupCounts[key] += cleanupCounts[key]
        // Only a single distinct refresh/access pair can explain the entire lifetime total.
        // Two separate single-token cleanups must never be labelled as a pair.
        oauthCleanupPair = results.length === 2 && oauthCleanupCounts.attempted === 2 && reasons.length > 0
          ? Object.freeze<UserRaycastOAuthCleanupPair>({ refresh: results[0] ?? 'confirmed', access: results[1] ?? 'confirmed' }) : undefined
        // Direct HTTP totals stay intact. Suppress the warning only on independent
        // evidence for this exact pair, never on the revocation 401 alone.
        if (expires !== undefined && results.length === 2 && results[0] === undefined && results[1] === 'http-401'
          && await linearAccessEnded(tokens.accessToken, expires, deadline)) return
        if (reasons.length) throw Object.assign(new Error('Linear OAuth token revocation could not be confirmed', { cause: [...new Set(reasons)].sort() }), { cleanupCounts })
      }).then(() => { this.cleanup = undefined })
      return this.cleanup
    }
  }
  class PkceClient {
    private readonly client: LinearPkceClient | UserRaycastOAuthClient
    readonly providerId: string
    readonly redirectMethod: string
    readonly providerIcon: unknown
    constructor(raw: UserRaycastOAuthClientOptions) {
      const options = snapshotUserRaycastOAuthClientOptions(raw), provider = host.credentials(), registration = host.registration?.(), authorizeUrl = host.authorizeUrl?.(), owner = host.owner()
      this.providerId = options.providerId; this.redirectMethod = options.redirectMethod; this.providerIcon = options.providerIcon
      this.client = host.extensionId() === 'linear' && options.providerId === 'linear' && options.redirectMethod === 'web'
        ? new LinearPkceClient(options) : new UserRaycastOAuthClient(options, async request => {
          if (!provider || owner !== host.owner()) throw Error('OAuth credentials are unavailable')
          const result = await provider(request)
          if (owner !== host.owner()) throw Error('OAuth credentials are unavailable')
          return result
        }, registration ? async request => {
          if (owner !== host.owner()) throw Error('OAuth provider registration is unavailable')
          const result = await registration(request)
          if (owner !== host.owner()) throw Error('OAuth provider registration is unavailable')
          return result
        } : undefined, authorizeUrl ? async (query, signal) => {
          if (owner !== host.owner()) throw Error('OAuth authorization is unavailable')
          const result = await authorizeUrl(query, signal)
          if (owner !== host.owner()) throw Error('OAuth authorization is unavailable')
          return result
        } : undefined)
      // Cleanup must observe the original public client, including consumer overrides.
      if (this.client instanceof LinearPkceClient) linearPkceClients.add(this)
    }
    get providerName() { return this.client.providerName }
    get description() { return this.client.description }
    set description(value: string) { this.client.description = value }
    authorizationRequest(options: Parameters<LinearPkceClient['authorizationRequest']>[0]) { return this.client.authorizationRequest(options) }
    authorize(options: Parameters<LinearPkceClient['authorize']>[0]) { return this.client.authorize(options) }
    getTokens() { return this.client.getTokens() }
    setTokens(raw: UserRaycastOAuthTokenOptions | UserRaycastOAuthTokenResponse) { return this.client.setTokens(raw) }
    removeTokens() { return this.client.removeTokens() }
  }
  const OAuth = { RedirectMethod: { Web: 'web', App: 'app', AppURI: 'appURI', ClientIdMetadataDocument: 'clientIdMetadataDocument' }, PKCEClient: PkceClient }
  return { OAuth, revokeUserRaycastOAuthTokens, cancelUserRaycastOAuthAuthorizations }
}
