// For the one-command Linear verification child only. Observe the real SDK calls
// during removal without persisting token roles, bodies or individual statuses.
export async function checkLinearRemoval({ accessToken, refreshToken, validUntil, result, remove, readSmallJSON }) {
  const send = globalThis.fetch
  let requests = 0, refreshConfirmed = false, accessRefused = false
  globalThis.fetch = async (url, init) => {
    const index = ++requests
    const response = await send(url, init)
    const body = init?.body
    if (index === requests && url === 'https://api.linear.app/oauth/revoke'
      && init?.method === 'POST' && init.redirect === 'manual' && !response.redirected
      && body instanceof URLSearchParams && body.size === 2) {
      if (index === 1) refreshConfirmed = response.status === 200
        && body.get('token_type_hint') === 'refresh_token' && body.get('token') === refreshToken
      if (index === 2) accessRefused = response.status === 401
        && body.get('token_type_hint') === 'access_token' && body.get('token') === accessToken
    }
    return response
  }
  try {
    await remove()
  } finally {
    globalThis.fetch = send
  }

  const counts = result.cleanupCounts
  if (requests !== 2 || !refreshConfirmed || !accessRefused || !accessToken || !refreshToken || accessToken === refreshToken
    || !result.authorizationCompleted || result.tokenExchangeStatus !== 200 || result.queryStatus !== 200 || !result.querySucceeded
    || !result.localTokensCleared || result.cleanupStatus !== 'unconfirmed' || result.failure !== 'cleanup-failed'
    || result.cleanupReasons?.length !== 1 || result.cleanupReasons[0] !== 'http-401'
    || counts?.attempted !== 2 || counts.confirmed !== 1 || counts.failed !== 1
    || !Number.isFinite(validUntil) || validUntil <= performance.now() + 5000) return 'not-run'

  // Repeat only the previously successful read. Never refresh, retry a revoke,
  // or present a credential whose own revocation succeeded.
  try {
    const response = await send('https://api.linear.app/graphql', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', authorization: 'Bearer ' + accessToken },
      body: JSON.stringify({ query: 'query { viewer { id } }' }),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
      cache: 'no-store',
    })
    if (response.redirected || ![200, 401].includes(response.status)) return 'inconclusive'
    const body = await readSmallJSON(response)
    if (response.status === 200 && typeof body?.data?.viewer?.id === 'string' && body.data.viewer.id) return 'still-active'
    if (response.status === 401 && performance.now() < validUntil && body?.data == null
      && Array.isArray(body?.errors) && body.errors.length > 0
      && body.errors.every(error => error?.extensions?.type === 'authentication error')) return 'denied'
  } catch {
    // Discard transport errors and response text, including malformed or oversized bodies.
  }
  return 'inconclusive'
}
