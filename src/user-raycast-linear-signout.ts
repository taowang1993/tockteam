// A 401 from /oauth/revoke is ambiguous. Compare two identical, minimal reads
// without retaining a viewer ID, response body or exception in the result.
import { USER_RAYCAST_LINEAR_REVOKE_MS } from './user-raycast-contract.ts'

type Access = 'active' | 'denied' | 'unknown'
const maxBytes = 8192

async function viewer(token: string, signal: AbortSignal): Promise<Access> {
  try {
    const response = await fetch('https://api.linear.app/graphql', {
      method: 'POST', redirect: 'error', cache: 'no-store', signal,
      headers: { accept: 'application/json', 'content-type': 'application/json', authorization: 'Bearer ' + token },
      body: JSON.stringify({ query: 'query { viewer { id } }' }),
    })
    if (response.redirected || ![200, 401].includes(response.status) || !response.body
      || Number(response.headers.get('content-length')) > maxBytes) {
      await response.body?.cancel()
      return 'unknown'
    }
    const reader = response.body.getReader()
    const bytes = new Uint8Array(maxBytes)
    let size = 0
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        if (signal.aborted || value.length > maxBytes - size) return 'unknown'
        bytes.set(value, size)
        size += value.length
      }
    } finally { await reader.cancel() }
    if (signal.aborted) return 'unknown'
    const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes.subarray(0, size)))
    if (response.status === 200 && data?.errors == null && typeof data?.data?.viewer?.id === 'string'
      && data.data.viewer.id.trim()) return 'active'
    if (response.status === 401 && data?.data == null && Array.isArray(data?.errors) && data.errors.length
      && data.errors.every((error: { extensions?: { type?: unknown } }) => error?.extensions?.type === 'authentication error')) return 'denied'
  } catch { /* Never expose provider data. Ordinary revocation diagnostics still apply. */ }
  return 'unknown'
}

// Never delay token invalidation to get a baseline. Stop an unfinished read
// on replacement or sign-out. A pending or expired baseline cannot prove loss.
export function observeLinearAccess(token: string, expiresIn: number) {
  const expires = performance.now() + expiresIn * 1000
  const controller = new AbortController()
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(USER_RAYCAST_LINEAR_REVOKE_MS)])
  let active = false
  void viewer(token, signal).then(result => { active = !signal.aborted && result === 'active' })
  return {
    stop() {
      controller.abort()
      return active && performance.now() < expires ? expires : undefined
    },
  }
}

export async function linearAccessEnded(token: string, expires: number, deadline: number): Promise<boolean> {
  // Stay within the existing two-revocation budget, leaving the exit margin intact.
  const remaining = Math.floor(Math.min(USER_RAYCAST_LINEAR_REVOKE_MS, deadline - performance.now()))
  if (remaining <= 0 || performance.now() + remaining >= expires) return false
  const result = await viewer(token, AbortSignal.timeout(remaining))
  return result === 'denied' && performance.now() < Math.min(deadline, expires)
}
