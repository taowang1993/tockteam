// This page belongs to the one-use verification helper. Importing it never starts a command.
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { isUserRaycastAuthUrl } from '../../../src/user-raycast-contract.ts'

const views = new Map([
  ['search-issues', ['Search Issues', 'This check reads recent issues and runs one search.']],
  ['assigned-issues', ['My Issues', 'This check reads issues assigned to you.']],
  ['created-issues', ['Created Issues', 'This check reads issues you created.']],
  ['active-cycle', ['Active Cycle', 'This check reads your teams and the issues in one active cycle, if available.']],
  ['search-projects', ['Search Projects', 'This check reads projects and initiatives.']],
  ['search-custom-views', ['Search Custom Views', 'This check reads your custom views.']],
  ['search-documents', ['Search Documents', 'This check reads projects, initiatives and the list of documents.']],
  ['notifications', ['Notifications', 'This check reads notifications without marking them as read.']],
  ['favorites', ['Favorites', 'This check reads your favorites.']],
])

function startDocument(command) {
  const view = views.get(command)
  if (!view) throw new Error('Unknown Linear view')
  const [title, description] = view
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>TockTeam Linear Test · ${title}</title>
<style>
  :root { color-scheme: dark; font: 16px/1.5 -apple-system, BlinkMacSystemFont, system-ui, sans-serif }
  body { margin: 0; background: #141417; color: #f2f2f6; display: grid; place-items: center; min-height: 100svh }
  main { width: min(26rem, 100% - 3rem); padding: 2rem 0 }
  header { display: flex; align-items: center; gap: .5rem; color: #c0bcff; font-weight: 550; margin-bottom: 1rem }
  h1 { font-size: 1.75rem; line-height: 1.2; font-weight: 650; letter-spacing: -.035em; margin: 0 }
  p { color: #c1c1ca; margin: .85rem 0 }
  form { margin-top: 1.55rem }
  button { width: 100%; color: #171628; background: #c0bcff; font: inherit; font-weight: 600;
    border: none; border-radius: .65rem; min-height: 3rem; cursor: pointer }
  button:hover { background: #d0ceff }
  button:focus-visible { outline: 3px solid white; outline-offset: 4px }
  small { display: block; text-align: center; margin-top: .8rem; color: #aaaab8; font-size: .875rem }
</style>
</head><body><main>
  <header><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m15 15 6 6M7 9h6m-6 3h3"/></svg>TockTeam Linear Test</header>
  <h1>${title}</h1>
  <p>${description} After signing out, it may repeat one request to check that access has ended.</p>
  <p>Allow read-only access for TockTeam Linear Test. If Linear asks to make changes, cancel.</p>
  <form method="post"><button type="submit">Continue to Linear</button></form>
  <small>You’ll have two minutes to sign in after you click.</small>
</main></body></html>`
}

export async function openStartPage({ start, current, clientId, command = 'search-issues', waitMs = 600_000 }) {
  const document = startDocument(command)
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
