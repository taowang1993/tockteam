import { createRequire } from 'node:module'

// Use the admitted child's existing undici, not a new dependency or renderer network API.
const { request: upstreamRequest, fetch: fetchPage, ProxyAgent } = createRequire(import.meta.url)('undici')
export { ProxyAgent }
const proxy = process.env.TRUSTED_RAYCAST_TRANSLATE_PROXY
const dispatcher = proxy ? new ProxyAgent(proxy) : undefined

/** Both pinned calls (token lookup and translation) need the same routing and full-body deadline. */
export async function request(url: string, options: { dispatcher?: unknown; signal?: AbortSignal } = {}) {
  const deadline = AbortSignal.timeout(10000)
  const routed = {
    ...options,
    dispatcher: options.dispatcher ?? dispatcher,
    signal: options.signal ? AbortSignal.any([options.signal, deadline]) : deadline,
  }
  // The lookup page can be several MB. The child's fetch decodes gzip and keeps
  // the original request's no-redirect behavior when explicitly set to manual.
  if (url === 'https://translate.google.com') {
    const body = await fetchPage(url, { ...routed, headers: { 'accept-encoding': 'gzip' }, redirect: 'manual' })
    return { body }
  }
  return upstreamRequest(url, routed)
}
