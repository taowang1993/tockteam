const React = require('react')
const { Action, ActionPanel, Form, List, OAuth } = require('@raycast/api')

const authorizationEndpoint = 'https://linear.app/oauth/authorize'
const tokenEndpoint = 'https://api.linear.app/oauth/token'
const graphQLEndpoint = 'https://api.linear.app/graphql'
const revokeEndpoint = 'https://api.linear.app/oauth/revoke'
const providerId = 'linear-manager-sample'
const viewerQuery = 'query { viewer { id } }'
const maxResponseBytes = 16 * 1024
const client = new OAuth.PKCEClient({
  providerId,
  providerName: 'Linear',
  redirectMethod: OAuth.RedirectMethod.Web,
})

const statusCode = response => Number.isInteger(response.status) && response.status >= 100 && response.status <= 599
  ? response.status : null

async function readSmallJSON(response) {
  const contentType = response.headers.get('content-type') ?? ''
  const declaredBytes = Number(response.headers.get('content-length'))
  if (!contentType.toLowerCase().startsWith('application/json')
    || Number.isFinite(declaredBytes) && declaredBytes > maxResponseBytes || !response.body) throw Error('invalid-response')

  const reader = response.body.getReader()
  const chunks = []
  let size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxResponseBytes) throw Error('oversized-response')
      chunks.push(value)
    }
  } catch (error) {
    await reader.cancel().catch(() => {})
    throw error
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
}

async function revokeToken(token) {
  try {
    const response = await fetch(revokeEndpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(1500),
      redirect: 'error',
      cache: 'no-store',
    })
    const status = statusCode(response)
    return { status, reason: status === 200 ? undefined : status === null ? 'unknown' : `http-${status}` }
  } catch (error) {
    return { status: null, reason: error && error.name === 'TimeoutError' ? 'timeout' : 'transport' }
  }
}

async function runOnce(clientId) {
  const result = {
    authorizationCompleted: false,
    tokenExchangeStatus: null,
    queryStatus: null,
    querySucceeded: false,
    localTokensCleared: false,
    cleanupStatus: 'not-attempted',
    cleanupReasons: [],
    failure: null,
  }
  let phase = 'authorization'
  let tokenRequestSent = false
  let tokenResponseMayExist = false
  let tokensStored = false
  let authorizationCode
  let request
  let tokenPayload
  let accessToken
  let refreshToken

  try {
    request = await client.authorizationRequest({
      endpoint: authorizationEndpoint,
      clientId,
      scope: 'read',
      extraParameters: { actor: 'user' },
    })
    authorizationCode = (await client.authorize(request)).authorizationCode
    result.authorizationCompleted = true

    phase = 'token-exchange'
    tokenRequestSent = true
    const tokenResponse = await fetch(tokenEndpoint, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: authorizationCode,
        redirect_uri: request.redirectURI,
        client_id: request.clientId,
        code_verifier: request.codeVerifier,
      }),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
      cache: 'no-store',
    })
    result.tokenExchangeStatus = statusCode(tokenResponse)
    if (result.tokenExchangeStatus !== 200) throw Error('token-exchange-status')
    tokenResponseMayExist = true

    tokenPayload = await readSmallJSON(tokenResponse)
    accessToken = tokenPayload && typeof tokenPayload.access_token === 'string' ? tokenPayload.access_token : undefined
    refreshToken = tokenPayload && typeof tokenPayload.refresh_token === 'string' ? tokenPayload.refresh_token : undefined
    if (!accessToken) throw Error('token-response-invalid')
    await client.setTokens({ access_token: accessToken, ...(refreshToken ? { refresh_token: refreshToken } : {}) })
    tokensStored = true
    tokenPayload = undefined

    phase = 'read-only-query'
    const queryResponse = await fetch(graphQLEndpoint, {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ query: viewerQuery }),
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
      cache: 'no-store',
    })
    result.queryStatus = statusCode(queryResponse)
    if (result.queryStatus !== 200) throw Error('query-status')
    const queryResult = await readSmallJSON(queryResponse)
    const hasNoGraphQLErrors = queryResult !== null && typeof queryResult === 'object' && !Array.isArray(queryResult)
      && (!Object.hasOwn(queryResult, 'errors') || Array.isArray(queryResult.errors) && queryResult.errors.length === 0)
    result.querySucceeded = hasNoGraphQLErrors
      && typeof queryResult.data?.viewer?.id === 'string' && queryResult.data.viewer.id.length > 0
    if (!result.querySucceeded) throw Error('query-result-invalid')
  } catch (error) {
    const timedOut = error && error.name === 'TimeoutError'
    result.failure = timedOut ? `${phase}-timeout` : `${phase}-failed`
  } finally {
    if (tokensStored || tokenResponseMayExist && (accessToken || refreshToken)) {
      try {
        await client.removeTokens()
        result.localTokensCleared = true
      } catch {
        result.cleanupReasons.push('local-store-remove-failed')
      }
    }
    if (tokenResponseMayExist && (accessToken || refreshToken)) {
      const tokens = [...new Set([accessToken, refreshToken].filter(token => typeof token === 'string' && token.length > 0))]
      const revocations = await Promise.all(tokens.map(revokeToken))
      result.cleanupHttpStatuses = revocations.map(row => row.status)
      result.cleanupReasons.push(...revocations.flatMap(row => row.reason ? [row.reason] : []))
      result.cleanupStatus = result.localTokensCleared && result.cleanupReasons.length === 0 && revocations.length === tokens.length ? 'confirmed' : 'unconfirmed'
    } else if (tokenRequestSent && tokenResponseMayExist) {
      result.cleanupStatus = 'unconfirmed'
      result.cleanupReasons = ['token-response-not-accepted']
    } else if (tokenRequestSent) {
      result.cleanupStatus = 'unconfirmed'
      result.cleanupReasons = ['token-exchange-not-confirmed']
    }
    authorizationCode = undefined
    request = undefined
    accessToken = undefined
    refreshToken = undefined
    tokenPayload = undefined
    result.cleanupReasons = [...new Set(result.cleanupReasons)].sort()
  }
  return result
}

function Command() {
  const [status, setStatus] = React.useState('Ready. Submit once to begin the read-only sign-in.')
  const attempted = React.useRef(false)

  const submit = async values => {
    if (attempted.current) return false
    const clientId = values && values.clientId || process.env.TOCKTEAM_LINEAR_TEST_CLIENT_ID
    if (typeof clientId !== 'string' || !/^[a-f0-9]{32}$/iu.test(clientId)) {
      setStatus('No request sent. Enter the existing 32-character public client ID.')
      return false
    }

    attempted.current = true
    setStatus('Starting one read-only sign-in. Use only the existing TockTeam Linear Test registration.')
    setStatus(JSON.stringify(await runOnce(clientId)))
    return true
  }

  return React.createElement(React.Fragment, null,
    React.createElement(Form, {
      actions: React.createElement(ActionPanel, null,
        React.createElement(Action.SubmitForm, { title: 'Start One Read-Only Sign-In', onSubmit: submit })),
    },
    React.createElement(Form.TextField, {
      id: 'clientId',
      title: 'Existing Public Client ID',
      placeholder: 'Enter the existing TockTeam Linear Test ID',
      defaultValue: process.env.TOCKTEAM_LINEAR_TEST_CLIENT_ID,
      storeValue: false,
    })),
    React.createElement(List, null, React.createElement(List.Item, { title: 'Attempt Status', subtitle: status })))
}

exports.default = Command
