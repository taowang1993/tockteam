// This page belongs to the one-use verification helper. Importing it never starts a command.
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { isUserRaycastAuthUrl } from '../../../src/user-raycast-contract.ts'

const document = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TockTeam Linear Test</title>
<style>
  :root { color-scheme: dark; font: 16px/1.5 -apple-system, BlinkMacSystemFont, system-ui, sans-serif }
  body { margin: 0; background: #141417; color: #f2f2f6; display: grid; place-items: center; min-height: 100svh }
  main { width: min(26rem, 100% - 3rem); padding: 2rem 0 }
  svg { display: block; color: #b6b2ff; margin-bottom: 1.25rem }
  h1 { font-size: 1.75rem; line-height: 1.2; font-weight: 650; letter-spacing: -.035em; margin: 0 }
  p { color: #c1c1ca; margin: .9rem 0 1.6rem }
  button { width: 100%; color: #171628; background: #c0bcff; font: inherit; font-weight: 600;
    border: none; border-radius: .65rem; min-height: 3rem; cursor: pointer }
  button:hover { background: #d0ceff }
  button:focus-visible { outline: 3px solid white; outline-offset: 4px }
  small { display: block; text-align: center; margin-top: .8rem; color: #aaaab8; font-size: .875rem }
</style>
</head><body><main>
  <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 9h6m-6 3h3"/></svg>
  <h1>TockTeam Linear Test</h1>
  <p>This test reads recent issues and runs one search. It won’t change your issues. If Linear asks to make changes, cancel.</p>
  <form method="post"><button type="submit">Continue to Linear</button></form>
  <small>You’ll have two minutes to sign in after you click.</small>
</main></body></html>`

export async function openStartPage({ start, current, clientId, waitMs = 600_000 }) {
  const path = '/start/' + randomBytes(24).toString('base64url')
  const { promise: redirected, resolve } = Promise.withResolvers()
  let state = 'waiting'
  let shown = false
  let deadline
  function invalidate() {
    state = 'closed'
    clearTimeout(deadline)
    resolve(false)
  }
  const server = createServer(async (req, res) => {
    res.setHeader('cache-control', 'no-store')
    res.setHeader('referrer-policy', 'same-origin')
    res.setHeader('x-content-type-options', 'nosniff')
    res.setHeader('content-security-policy', "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self' https://linear.app/oauth/authorize http://127.0.0.1:38437/linear/callback; style-src 'unsafe-inline'")
    if (req.headers.host !== host || req.url !== path) return res.writeHead(404).end()
    if (state !== 'waiting') return res.writeHead(410).end('This check has ended. You can close this tab.')
    if (req.method === 'GET') {
      shown = true
      return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(document)
    }
    if (!shown || req.method !== 'POST' || req.headers.origin !== origin) return res.writeHead(403).end()
    state = 'starting'
    clearTimeout(deadline)
    try {
      const target = await start()
      if (state === 'starting' && !res.destroyed && current() && isUserRaycastAuthUrl(target)
        && new URL(target).searchParams.get('client_id') === clientId) {
        state = 'closed'
        res.writeHead(303, { location: target }).end()
        resolve(true)
        return
      }
    } catch { /* A sign-in error must never reach the browser. */ }
    invalidate()
    res.writeHead(410).end('Sign-in could not start. You can close this tab.')
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const host = '127.0.0.1:' + server.address().port
  const origin = 'http://' + host
  deadline = setTimeout(invalidate, waitMs)
  return {
    address: origin + path, redirected, invalidate,
    get shown() { return shown },
    async close() {
      invalidate()
      if (!server.listening) return
      const closed = once(server, 'close')
      server.close()
      server.closeAllConnections()
      await closed
    }
  }
}
