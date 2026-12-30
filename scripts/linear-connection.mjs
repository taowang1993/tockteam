// Only a foreground command or an explicit menu action calls connect(). The
// host owns the in-memory token pair, shutdown revocation and browser lease.
export function linearConnection(api, clientId, scope, request = fetch) {
  const client = new api.OAuth.PKCEClient({
    providerId: 'linear', providerName: 'Linear', redirectMethod: api.OAuth.RedirectMethod.Web,
  })
  let ready = false, connecting
  async function post(path, headers, body, limit) {
    const response = await request('https://api.linear.app' + path, {
      method: 'POST', headers, body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
    })
    if (response.status !== 200 || response.redirected || !response.body) {
      await response.body?.cancel()
      throw Error()
    }
    const reader = response.body.getReader()
    const chunks = []
    let size = 0
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        size += value.length
        if (size > limit) throw Error()
        chunks.push(value)
      }
      return JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } finally { await reader.cancel() }
  }
  async function disconnect() {
    ready = false
    try { await client.removeTokens() }
    catch { throw Error('Check your authorized applications in Linear to confirm sign-out.') }
  }
  async function begin() {
    if (ready) {
      const tokens = await client.getTokens()
      if (tokens && !tokens.isExpired()) return
      await disconnect()
    }
    let result
    try {
      const auth = await client.authorizationRequest({ endpoint: 'https://linear.app/oauth/authorize',
        clientId, scope, extraParameters: { actor: 'user' } })
      const { authorizationCode } = await client.authorize(auth)
      result = await post('/oauth/token', { 'content-type': 'application/x-www-form-urlencoded' }, new URLSearchParams({
        client_id: clientId, grant_type: 'authorization_code', code: authorizationCode,
        redirect_uri: auth.redirectURI, code_verifier: auth.codeVerifier,
      }), 32768)
      // Take responsibility for cleanup even if we subsequently reject the grant.
      await client.setTokens({ accessToken: result.access_token, refreshToken: result.refresh_token, expiresIn: result.expires_in })
    } catch { throw Error('Could not sign in to Linear. Try again from the launcher.') }
    const grants = Array.isArray(result.scope) ? result.scope : String(result.scope).split(/[ ,]+/)
    if (grants.slice().sort().join(',') !== scope.split(',').sort().join(',')
      || !result.refresh_token || !Number.isFinite(result.expires_in) || result.expires_in <= 30) {
      await disconnect()
      throw Error('Linear did not grant exactly the requested permissions.')
    }
    ready = true
  }
  async function connect() {
    connecting ??= begin().finally(() => { connecting = undefined })
    return connecting
  }
  async function graph(query, variables = {}) {
    const tokens = ready && await client.getTokens()
    if (!tokens || tokens.isExpired()) throw Error('Sign in to Linear again.')
    try {
      const result = await post('/graphql', { 'content-type': 'application/json', authorization: 'Bearer ' + tokens.accessToken },
        JSON.stringify({ query, variables }), 2 * 1024 * 1024)
      if (!result.data || result.errors?.length) throw Error()
      return result.data
    } catch { throw Error('Could not load Linear data. Check your connection and try again.') }
  }
  return { connect, disconnect, graph }
}
