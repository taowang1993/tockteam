import assert from 'node:assert/strict'
import { test } from 'node:test'
import { openStartPage } from './sign-in-page.mjs'

const clientId = 'a'.repeat(32)
const sample = new URL('https://linear.app/oauth/authorize')
sample.search = new URLSearchParams({
  actor: 'user', client_id: clientId, code_challenge: 'b'.repeat(43), code_challenge_method: 'S256',
  redirect_uri: 'http://127.0.0.1:38437/linear/callback', response_type: 'code', scope: 'read', state: 'c'.repeat(43)
})
async function fixture(t, options = {}) {
  const page = await openStartPage({ start: async () => sample.href, current: () => true, clientId, ...options })
  t.after(() => page.close())
  const origin = new URL(page.address).origin
  const submit = (from = origin) => fetch(page.address, { method: 'POST', headers: { Origin: from }, redirect: 'manual' })
  return { page, submit }
}

test('finding and reloading the tab cost none of the two minutes for sign-in', async t => {
  let started = false
  const { page, submit } = await fixture(t, { start: async () => { started = true; return sample.href } })
  assert.equal(page.shown, false)
  const response = await fetch(page.address)
  assert.equal(page.shown, true)
  assert.ok(response.headers.get('content-security-policy').includes('http://127.0.0.1:38437/linear/callback'))
  assert.equal(started, false, 'sign-in started before the user clicked Continue to Linear')
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('cache-control'), 'no-store')
  const html = await response.text()
  assert.match(html, /TockTeam Linear Test/)
  assert.match(html, /<form method="post">/)
  assert.doesNotMatch(html, /client_id|code_challenge|oauth\/authorize/)
  assert.equal((await fetch(page.address)).status, 200)
  assert.equal(started, false)
  const redirect = await submit()
  assert.equal(redirect.status, 303)
  assert.equal(redirect.headers.get('location'), sample.href)
  assert.equal(await page.redirected, true)
  assert.equal(started, true)
  assert.equal((await submit()).status, 410)
})

test('a request before the page is shown, a different origin and an unknown path cannot start the test', async t => {
  let starts = 0
  const { page, submit } = await fixture(t, { start: async () => { starts++; return sample.href } })
  assert.equal((await submit()).status, 403)
  assert.equal((await fetch(page.address + 'x')).status, 404)
  await fetch(page.address)
  assert.equal((await submit('https://example.invalid')).status, 403)
  assert.equal((await fetch(page.address, { method: 'POST', redirect: 'manual' })).status, 403)
  assert.equal(starts, 0)
  assert.equal((await submit()).status, 303)
  assert.equal(starts, 1)
})

test('a double click while starting launches once and cancellation removes the pending redirect', async t => {
  const click = Promise.withResolvers(), allow = Promise.withResolvers()
  let starts = 0
  const { page, submit } = await fixture(t, { start: async () => {
    starts++
    click.resolve()
    await allow.promise
    return sample.href
  } })
  await fetch(page.address)
  const first = submit()
  await click.promise
  const second = await submit()
  page.invalidate()
  allow.resolve()
  const response = await first
  assert.equal(starts, 1)
  assert.equal(second.status, 410)
  assert.equal(response.status, 410)
  assert.equal(response.headers.has('location'), false)
  assert.equal(await page.redirected, false)
})

test('an abandoned page expires without launching and its listener is closed', async t => {
  let starts = 0
  const { page, submit } = await fixture(t, { waitMs: 20, start: () => { starts++ } })
  assert.equal(await page.redirected, false)
  assert.equal((await submit()).status, 410)
  assert.equal(starts, 0)
  await page.close()
  await assert.rejects(fetch(page.address))
})

for (const [reason, options] of [
  ['the command is no longer active', { current: () => false }],
  ['the owner check fails', { current: () => { throw Error('private') } }],
  ['the worker fails', { start: () => { throw Error('private') } }],
  ['the client differs', { clientId: 'd'.repeat(32) }],
  ['the request includes write access', { start: () => sample.href.replace('scope=read', 'scope=read+write') }],
  ['the destination differs', { start: () => sample.href.replace('linear.app', 'example.invalid') }],
]) {
  test('no sign-in URL or details escape when ' + reason, async t => {
    const { page, submit } = await fixture(t, options)
    await fetch(page.address)
    const response = await submit()
    assert.equal(response.status, 410)
    assert.equal(response.headers.has('location'), false)
    assert.doesNotMatch(await response.text(), /private|oauth|code_challenge/)
    assert.equal(await page.redirected, false)
    assert.equal((await submit()).status, 410)
  })
}
