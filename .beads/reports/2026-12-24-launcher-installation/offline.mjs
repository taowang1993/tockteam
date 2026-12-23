// Run through verify.py so this test resolves the admitted copy of undici.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { gzipSync } from 'node:zlib'
import { request } from './network.ts'

const { MockAgent, setGlobalDispatcher } = createRequire(import.meta.url)('undici')
const root = 'https://translate.google.com'
const agent = new MockAgent()
agent.disableNetConnect()
setGlobalDispatcher(agent)
const page = agent.get(root)
const lookup = () => page.intercept({ method: 'GET', path: '/', headers: { 'accept-encoding': 'gzip' } })
const gzip = { headers: { 'content-encoding': 'gzip' } }
const text = 'Page contents 文本 with spaces. '.repeat(70000)
try {
  lookup().reply(200, gzipSync(text), gzip)
  assert.equal(await (await request(root)).body.text(), text)
  lookup().reply(200, 'Identity')
  assert.equal(await (await request(root)).body.text(), 'Identity')

  lookup().reply(302, 'Stay here', { headers: { location: 'https://other.invalid/' } })
  const { body } = await request(root)
  assert.equal(body.status, 302)
  assert.equal(await body.text(), 'Stay here')

  lookup().reply(200, Buffer.from('invalid'), gzip)
  await assert.rejects(async () => (await request(root)).body.text())

  lookup().reply(200, gzipSync(text), gzip).delay(1500)
  const stop = new AbortController()
  const pending = request(root, { signal: stop.signal })
  const timer = setTimeout(() => stop.abort(), 50)
  try {
    await assert.rejects(pending, { name: 'AbortError' })
  } finally {
    clearTimeout(timer)
  }

  const path = '/translate_a/single?q=fixture'
  page.intercept({ method: 'GET', path }).reply(200, JSON.stringify({ test: true }))
  assert.deepEqual(await (await request(root + path)).body.json(), { test: true })
  agent.assertNoPendingInterceptors()
  console.log('Six offline Translate checks passed.')
} finally {
  await agent.close()
}
