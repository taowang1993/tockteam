import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'

export type UserRaycastPkceRequest = Readonly<{
  clientId: string; codeChallenge: string; codeVerifier: string; state: string; redirectURI: string
  toURL(): string
}>
export type UserRaycastPkceParameters = Readonly<{ endpoint: string; clientId: string; scope: string; extraParameters?: Readonly<Record<string, string>> | undefined }>
export type UserRaycastPkceRegistration = Readonly<{ endpoint: string; clientId: string; redirectURI: string }>
type RequestOptions = UserRaycastPkceParameters & Readonly<{ redirectURI: string }>
type RequestData = Readonly<{ endpoint: string; clientId: string; scope: string; extraParameters: Readonly<Record<string, string>>; redirectURI: string; codeVerifier: string; codeChallenge: string; state: string }>
const requests = new WeakMap<UserRaycastPkceRequest, { data: RequestData; used: boolean }>()
const reserved = new Set(['client_id', 'response_type', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'scope'])
const text = (value: unknown, bytes: number, empty = false): value is string => typeof value === 'string' && (empty || value.length > 0) && value.isWellFormed() && !/[\u0000-\u001f\u007f]/u.test(value) && Buffer.byteLength(value) <= bytes
const invalidRequest = (): never => { throw new Error('Invalid OAuth authorization request') }
function properties(raw: unknown, maximum: number): Record<string, PropertyDescriptor> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return invalidRequest()
  const values = Object.getOwnPropertyDescriptors(raw)
  if (Reflect.ownKeys(values).length > maximum || Reflect.ownKeys(values).some(key => typeof key !== 'string')
    || Object.values(values).some(value => !Object.hasOwn(value, 'value') || !value.enumerable)) return invalidRequest()
  return values
}
function endpointAddress(raw: unknown): string {
  if (!text(raw, 2048)) return invalidRequest()
  const endpoint = new URL(raw)
  if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && endpoint.hostname === '127.0.0.1') || endpoint.username || endpoint.password || endpoint.href.includes('#')) return invalidRequest()
  return endpoint.href
}
function callbackAddress(raw: unknown, allowDynamicPort = false): string {
  if (!text(raw, 512)) return invalidRequest()
  const redirect = new URL(raw), port = Number(redirect.port)
  if (redirect.protocol !== 'http:' || redirect.hostname !== '127.0.0.1' || redirect.username || redirect.password || /[?#]/u.test(redirect.href) || redirect.href !== raw
    || !Number.isSafeInteger(port) || port < (allowDynamicPort ? 0 : 1) || port > 65535 || !redirect.port || !/^\/[A-Za-z0-9/_-]{1,255}$/u.test(redirect.pathname)) return invalidRequest()
  return redirect.href
}
function parameters(fields: Record<string, PropertyDescriptor>) {
  const endpoint = endpointAddress(fields.endpoint?.value), clientId: unknown = fields.clientId?.value, scope: unknown = fields.scope?.value
  if (!text(clientId, 1024) || !text(scope, 2048, true)) return invalidRequest()
  const extraParameters: Record<string, string> = Object.create(null)
  if (fields.extraParameters?.value !== undefined) {
    const extra = properties(fields.extraParameters.value, 32)
    for (const [key, field] of Object.entries(extra)) {
      if (!/^[A-Za-z][A-Za-z0-9_.-]{0,63}$/u.test(key) || reserved.has(key) || !text(field.value, 2048, true)) return invalidRequest()
      extraParameters[key] = field.value
    }
  }
  return Object.freeze({ endpoint, clientId, scope, extraParameters: Object.freeze(extraParameters) })
}
/** Capture public options before waiting for Host registration. No listener or randomness is created. */
export function snapshotUserRaycastPkceParameters(raw: unknown): UserRaycastPkceParameters {
  try {
    const fields = properties(raw, 4)
    if (Object.keys(fields).some(key => !['endpoint', 'clientId', 'scope', 'extraParameters'].includes(key))) return invalidRequest()
    return parameters(fields)
  } catch { return invalidRequest() }
}
/** Explicit independent loopback registration supplied by the Host, never inferred from a provider ID. */
export function snapshotUserRaycastPkceRegistration(raw: unknown): UserRaycastPkceRegistration | undefined {
  try {
    const fields = properties(raw, 3), clientId: unknown = fields.clientId?.value
    if (Object.keys(fields).sort().join(',') !== 'clientId,endpoint,redirectURI' || !text(clientId, 1024)) return
    return Object.freeze({ endpoint: endpointAddress(fields.endpoint?.value), clientId, redirectURI: callbackAddress(fields.redirectURI?.value) })
  } catch { return undefined }
}
/** Host presentation admits only the current independent registration and complete S256 identity. */
export function isUserRaycastPkceAuthorizationUrl(raw: unknown, registration: UserRaycastPkceRegistration): raw is string {
  try {
    if (!text(raw, 4096)) return false
    const url = new URL(raw), endpoint = new URL(registration.endpoint)
    if (url.href !== raw || url.origin !== endpoint.origin || url.pathname !== endpoint.pathname || url.username || url.password || url.href.includes('#')) return false
    if ([...reserved].some(key => url.searchParams.getAll(key).length !== 1)
      || url.searchParams.get('client_id') !== registration.clientId || url.searchParams.get('redirect_uri') !== registration.redirectURI
      || url.searchParams.get('response_type') !== 'code' || url.searchParams.get('code_challenge_method') !== 'S256'
      || !/^[A-Za-z0-9_-]{43}$/u.test(url.searchParams.get('state')!) || !/^[A-Za-z0-9_-]{43}$/u.test(url.searchParams.get('code_challenge')!)
      || !text(url.searchParams.get('scope'), 2048, true)) return false
    const entries = [...url.searchParams]
    for (const key of new Set(endpoint.searchParams.keys())) {
      if (!reserved.has(key) && JSON.stringify(url.searchParams.getAll(key)) !== JSON.stringify(endpoint.searchParams.getAll(key))) return false
    }
    return entries.length <= 39 && entries.every(([key, value]) => /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/u.test(key) && text(value, 2048, true))
  } catch { return false }
}
function requestData(raw: RequestOptions, allowDynamicPort = false): RequestData {
  try {
    const fields = properties(raw, 5)
    if (Object.keys(fields).some(key => !['endpoint', 'clientId', 'scope', 'extraParameters', 'redirectURI'].includes(key))) return invalidRequest()
    const values = parameters(fields), redirectURI = callbackAddress(fields.redirectURI?.value, allowDynamicPort)
    const codeVerifier = randomBytes(32).toString('base64url')
    const data = Object.freeze({ ...values, redirectURI, codeVerifier, codeChallenge: createHash('sha256').update(codeVerifier).digest('base64url'), state: randomBytes(32).toString('base64url') })
    authorizationUrl(data)
    return data
  } catch { return invalidRequest() }
}
function authorizationUrl(data: RequestData, redirectURI = data.redirectURI): string {
  const endpoint = new URL(data.endpoint)
  for (const [key, value] of Object.entries({ ...data.extraParameters, client_id: data.clientId, scope: data.scope, redirect_uri: redirectURI, response_type: 'code', state: data.state, code_challenge: data.codeChallenge, code_challenge_method: 'S256' })) endpoint.searchParams.set(key, value)
  if (endpoint.href.length > 4096) return invalidRequest()
  return endpoint.href
}
/** A registered callback and independent PKCE values, without opening a listener or browser. */
export function createUserRaycastPkceRequest(options: RequestOptions): UserRaycastPkceRequest {
  const data = requestData(options), url = authorizationUrl(data)
  const request = Object.freeze({ clientId: data.clientId, codeChallenge: data.codeChallenge, codeVerifier: data.codeVerifier, state: data.state, redirectURI: data.redirectURI, toURL: () => url })
  requests.set(request, { data, used: false })
  return request
}
type AuthorizeOptions = Readonly<{ onAuthorizeUrl: (address: string) => void | Promise<void>; signal?: AbortSignal | undefined; timeoutMs?: number | undefined; url?: string | undefined }>
function authorizeOptions(raw: AuthorizeOptions): AuthorizeOptions {
  try {
    const fields = properties(raw, 4)
    if (Object.keys(fields).some(key => !['onAuthorizeUrl', 'signal', 'timeoutMs', 'url'].includes(key)) || typeof fields.onAuthorizeUrl?.value !== 'function'
      || fields.signal?.value !== undefined && !(fields.signal.value instanceof AbortSignal)
      || fields.timeoutMs?.value !== undefined && (!Number.isSafeInteger(fields.timeoutMs.value) || fields.timeoutMs.value < 1 || fields.timeoutMs.value > 300_000)
      || fields.url?.value !== undefined && !text(fields.url.value, 4096)) return invalidRequest()
    return Object.freeze({ onAuthorizeUrl: fields.onAuthorizeUrl.value, signal: fields.signal?.value, timeoutMs: fields.timeoutMs?.value, url: fields.url?.value })
  } catch { return invalidRequest() }
}
/** Only a request issued here can bind its exact independent callback, once. */
export async function authorizeUserRaycastPkceRequest(request: UserRaycastPkceRequest, options: AuthorizeOptions): Promise<Readonly<{ code: string; codeVerifier: string; redirectURI: string }>> {
  const owned = requests.get(request)
  if (!owned || owned.used) throw new Error('OAuth authorization request is no longer current')
  const current = authorizeOptions(options)
  let url = current.url
  if (current.url !== undefined) {
    try {
      const custom = new URL(current.url), original = new URL(authorizationUrl(owned.data))
      if (custom.origin !== original.origin || custom.pathname !== original.pathname || custom.username || custom.password || custom.href.includes('#')) return invalidRequest()
      for (const key of reserved) if (custom.searchParams.getAll(key).length !== 1 || custom.searchParams.get(key) !== original.searchParams.get(key)) return invalidRequest()
      url = custom.href
    } catch { return invalidRequest() }
  }
  owned.used = true
  return listenForCode(owned.data, { ...current, url })
}

type PkceOptions = Readonly<{
  clientId: string
  endpoint: string
  onAuthorizeUrl: (address: string) => void | Promise<void>
  port?: number
  signal?: AbortSignal
  timeoutMs?: number
}>

/** Listen before offering the URL; neither the authorization code nor verifier reaches the renderer. */
export async function authorizeUserRaycastPkce(options: PkceOptions): Promise<Readonly<{ code: string; codeVerifier: string; redirectURI: string }>> {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(options.clientId)) throw new Error('Invalid OAuth client ID')
  const port = options.port ?? 38437
  if (!Number.isSafeInteger(port) || port < 0 || port > 65535) throw new Error('Invalid OAuth callback port')
  return listenForCode(requestData({ endpoint: options.endpoint, clientId: options.clientId, scope: 'read', extraParameters: { actor: 'user' }, redirectURI: `http://127.0.0.1:${port}/linear/callback` }, true), { onAuthorizeUrl: options.onAuthorizeUrl, signal: options.signal, timeoutMs: options.timeoutMs })
}
async function listenForCode(data: RequestData, options: AuthorizeOptions): Promise<Readonly<{ code: string; codeVerifier: string; redirectURI: string }>> {
  const timeoutMs = options.timeoutMs ?? 120_000
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 300_000 || typeof options.onAuthorizeUrl !== 'function') throw new Error('Invalid OAuth sign-in options')
  if (options.signal?.aborted) throw new Error('OAuth sign-in was canceled')
  const callbackURI = new URL(data.redirectURI)
  let resolveCode!: (code: string) => void
  let rejectCode!: (error: Error) => void
  const received = new Promise<string>((resolve, reject) => { resolveCode = resolve; rejectCode = reject })
  void received.catch(() => {}) // Binding/cancellation may settle before the listener is ready.
  const interrupted = Promise.withResolvers<never>()
  void interrupted.promise.catch(() => {})
  const fail = (error: Error): void => { rejectCode(error); interrupted.reject(error) }
  let admitted = false
  const server = createServer({ maxHeaderSize: 8192, requestTimeout: 5000, headersTimeout: 5000 }, (request, response) => {
    response.setHeader('cache-control', 'no-store'); response.setHeader('content-type', 'text/plain; charset=utf-8'); response.setHeader('referrer-policy', 'no-referrer')
    if (request.method !== 'GET' || !request.url || request.url.length > 4096 || request.headers.host !== `127.0.0.1:${String((server.address() as { port: number }).port)}`) { response.writeHead(404).end(); return }
    const matchesPath = request.url.split('?', 1)[0] === callbackURI.pathname
    let callback: URL
    try {
      // Anchor the registered request target to the listener, including paths that start with two slashes.
      callback = new URL(matchesPath ? callbackURI.origin + request.url : request.url, callbackURI.origin)
    } catch { response.writeHead(400).end('Invalid sign-in response'); return }
    if (!matchesPath || request.url.includes('#') || callback.searchParams.getAll('state').length !== 1) { response.writeHead(404).end(); return }
    const supplied = Buffer.from(callback.searchParams.get('state')!)
    const expected = Buffer.from(data.state)
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) { response.writeHead(400).end('Invalid sign-in state'); return }
    const code = callback.searchParams.getAll('code')
    const error = callback.searchParams.getAll('error')
    if (admitted) { response.writeHead(409).end(); return }
    if (error.length === 1 && text(error[0], 256) && code.length === 0) { admitted = true; response.writeHead(200).end('Sign-in was canceled. You can return to TockTeam.', () => rejectCode(new Error('OAuth sign-in was canceled'))); return }
    if (code.length !== 1 || !text(code[0], 2048) || error.length) { response.writeHead(400).end('Invalid sign-in response'); return }
    admitted = true
    response.writeHead(200).end('Sign-in complete. You can return to TockTeam.', () => resolveCode(code[0]!))
  })
  server.on('error', () => fail(new Error('OAuth callback listener failed')))
  const cancel = () => fail(new Error('OAuth sign-in was canceled'))
  options.signal?.addEventListener('abort', cancel, { once: true })
  let timeout: ReturnType<typeof setTimeout> | undefined
  try {
    await new Promise<void>((resolve, reject) => { server.once('error', reject); server.listen(Number(callbackURI.port), '127.0.0.1', () => { server.off('error', reject); resolve() }) })
    callbackURI.port = String((server.address() as { port: number }).port)
    const redirectURI = callbackURI.href, url = options.url ?? authorizationUrl(data, redirectURI)
    timeout = setTimeout(() => fail(new Error('OAuth sign-in timed out')), timeoutMs)
    const [code] = await Promise.race([Promise.all([received, Promise.resolve().then(() => {
      if (options.signal?.aborted) throw new Error('OAuth sign-in was canceled')
      return options.onAuthorizeUrl(url)
    })]), interrupted.promise])
    return { code, codeVerifier: data.codeVerifier, redirectURI }
  } finally {
    clearTimeout(timeout)
    options.signal?.removeEventListener('abort', cancel)
    server.closeAllConnections()
    if (server.listening) await new Promise<void>(resolve => server.close(() => resolve()))
  }
}
