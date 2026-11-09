import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { createServer, get } from 'node:http'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { UserRaycastInstall } from '/Users/taowang/projects/tockteam/src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '/Users/taowang/projects/tockteam/src/user-raycast-manager.ts'
import { isUserRaycastPkceAuthorizationUrl } from '/Users/taowang/projects/tockteam/src/user-raycast-oauth.ts'

const repo = '/Users/taowang/projects/tockteam'
const scratch = '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-signed-oauth-loopback.noindex-djid6Q'
const proofPath = process.env.TOCKTEAM_OAUTH_PROOF!
const proofSHA = process.env.TOCKTEAM_OAUTH_PROOF_SHA!
const expectedStatus = Number(process.env.TOCKTEAM_OAUTH_HTTP)
const hash = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
const read = (path: string) => {
  assert.equal(realpathSync(path), path)
  assert.ok(lstatSync(path).isFile())
  return readFileSync(path)
}
const sha = (path: string) => hash(read(path))
assert.equal(lstatSync(scratch).ino, 548729543)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.env.HOME, '/Users/taowang')
const expectedRoot = join(repo, '.cache', 'raycast-private-mac-package.noindex-' + (expectedStatus === 400 ? 'xF6Rj1' : 'nGGQpX'))
assert.ok(expectedStatus === 400 || expectedStatus === 200)
assert.equal(proofPath, join(expectedRoot, 'result.json'))
assert.match(proofSHA, /^[a-f0-9]{64}$/u)
const proofBytes = read(proofPath)
assert.equal(hash(proofBytes), proofSHA)
const proof = JSON.parse(proofBytes.toString())
assert.equal(proof.signatureVerified, true)
assert.equal(proof.installed, false)
assert.equal(proof.work, expectedRoot)
assert.equal(proof.privateApp, join(expectedRoot, 'output/mac-arm64/TockTeam Desktop.app'))
const resources = join(proof.privateApp, 'Contents/Resources')
const runtime = join(resources, 'app.asar.unpacked/dist/user-raycast')
const artifact = join(resources, 'app.asar.unpacked/dist/trusted-raycast/artifact.tar')
const nodePath = join(resources, 'node-runtime/bin/node')
const payload = [join(runtime, 'api.mjs'), join(runtime, 'child.mjs'), nodePath, artifact]
const expectedSDK = expectedStatus === 400
  ? 'f596bdd8696db005d01aebbe40992b17ea470b57f8bcf34fe3fd7a010e17b0d6'
  : JSON.parse(read(proof.sourceStaticInspection.path).toString()).sdk.sha256
assert.equal(sha(proof.sourceStaticInspection.path), proof.sourceStaticInspection.sha256)
const payloadShas = payload.map(sha)
assert.deepEqual(payloadShas.slice(0, 3), [expectedSDK,
  '0601836652044e6d5090fa568bb661b8a0cddf4e167121d8c96f40e3eec90792',
  '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'])

const owner = { webContentsId: 61 }
const extensionId = 'oauth-loopback-fixture'
const command = 'source'
const fakeCode = 'first-party-opaque-oauth-callback-fixture'
const endpoint = 'https://example.invalid/oauth/authorize'
const clientId = 'first-party-fake-pkce-client'
const fixtureCommand = [
  "const React=require('react'),{OAuth,List}=require('@raycast/api');",
  "global.fetch=()=>{throw Error('Fixture network access is prohibited')};",
  "const client=new OAuth.PKCEClient({providerId:'example',redirectMethod:OAuth.RedirectMethod.Web});",
  "exports.default=function RegisteredAuthorization(){",
  "const [result,setResult]=React.useState('Loading');React.useEffect(()=>{void(async()=>{try{",
  "const request=await client.authorizationRequest({endpoint:"+JSON.stringify(endpoint)+",clientId:"+JSON.stringify(clientId)+",scope:'read'});",
  "const response=await client.authorize(request);",
  "setResult(response.authorizationCode==="+JSON.stringify(fakeCode)+"?'Code Matched':'Wrong Code');",
  "}catch(e){setResult(e.message==='OAuth authorization is unavailable'?'Rejected':'Unexpected SDK Error')}})()},[]);",
  "return React.createElement(List,null,React.createElement(List.Item,{id:'result',title:'Registered Authorization',subtitle:result}))};",
].join('\n')
type Projection = { props?: { title?: string; subtitle?: string }; children?: Array<Projection | string> }
function subtitle(node: Projection | string | undefined): string | undefined {
  if (!node || typeof node === 'string') return undefined
  if (node.props?.title === 'Registered Authorization') return node.props.subtitle
  return node.children?.map(subtitle).find(value => value !== undefined)
}
async function bindThenRelease(port: number) {
  const probe = createServer()
  try {
    await new Promise<void>((resolve, reject) => { probe.once('error', reject); probe.listen(port, '127.0.0.1', resolve) })
    return (probe.address() as { port: number }).port
  } finally { if (probe.listening) await new Promise<void>(resolve => probe.close(() => resolve())) }
}
function callbackStatus(callback: URL, signal: AbortSignal): Promise<number> {
  assert.equal(callback.protocol, 'http:')
  assert.equal(callback.hostname, '127.0.0.1')
  return new Promise((resolve, reject) => {
    const request = get({ hostname: '127.0.0.1', port: callback.port, path: callback.pathname + callback.search,
      signal: AbortSignal.any([signal, AbortSignal.timeout(2000)]) }, response => {
      response.once('error', reject)
      response.once('end', () => resolve(response.statusCode!))
      response.resume()
    })
    request.once('error', reject)
  })
}

test('signed packaged SDK honors the exact independent OAuth callback path', { timeout: 20000 }, async t => {
  const temp = process.env.TMPDIR!
  assert.equal(dirname(temp), '/private/tmp')
  assert.match(temp, /^\/private\/tmp\/tockteam-oauth-packaged-[A-Za-z0-9]+$/u)
  assert.equal(realpathSync(temp), temp)
  assert.deepEqual(readdirSync(temp), [])
  const root = mkdtempSync(join(temp, 'proof-'))
  const rootId = lstatSync(root)
  const folder = join(root, 'source')
  const port = await bindThenRelease(0)
  const registration = { endpoint, clientId, redirectURI: 'http://127.0.0.1:' + port + '//' }
  const install = new UserRaycastInstall(join(root, 'installed'))
  const publicFrames: UserRaycastMessage[] = []
  const errors: Error[] = []
  const observations: number[] = []
  const registrationSessions: string[] = []
  let fixtureError: unknown
  let pid: number | undefined
  let presenterCount = 0
  let remoteCalls = 0
  const deny = () => { remoteCalls++; throw Error('Fixture effects are prohibited') }
  const manager = new UserRaycastManager({
    install, runtime, artifact, nodePath, copyText: deny, openWebURL: deny,
    oauthRegistration: (origin, query, current) => {
      assert.equal(current(), true)
      assert.equal(origin.extensionId, extensionId)
      assert.equal(origin.command, command)
      assert.deepEqual(query, { providerId: 'example', redirectMethod: 'web' })
      registrationSessions.push(origin.sessionId)
      return registration
    },
    presentOAuth: async (currentOwner, query, current, signal) => {
      try {
        presenterCount++
        assert.deepEqual(currentOwner, owner)
        assert.equal(current(), true)
        assert.equal(signal.aborted, false)
        assert.equal(query.origin.extensionId, extensionId)
        assert.equal(query.origin.command, command)
        assert.equal(query.origin.digest, install.status().digest)
        assert.equal(query.origin.sessionId, registrationSessions[0])
        assert.equal(query.providerId, 'example')
        assert.equal(query.redirectMethod, 'web')
        assert.equal(isUserRaycastPkceAuthorizationUrl(query.url, registration), true)
        const url = new URL(query.url)
        assert.equal(url.origin + url.pathname, endpoint)
        const callback = new URL(url.searchParams.get('redirect_uri')!)
        assert.equal(callback.href, registration.redirectURI)
        assert.equal(callback.pathname, '//')
        const state = url.searchParams.get('state')
        assert.ok(state)
        callback.searchParams.set('state', state)
        callback.searchParams.set('code', fakeCode)
        const wrong = new URL(callback.href)
        wrong.pathname = '/'
        observations.push(await callbackStatus(wrong, signal))
        observations.push(await callbackStatus(callback, signal))
        assert.deepEqual(observations, [404, expectedStatus])
      } catch (error) { fixtureError = error; throw error }
      if (expectedStatus === 400) throw Error('Controlled presenter abort after recorded callback rejection')
    },
    onMessage: (_actual, message) => publicFrames.push(message),
    onError: (_actual, error) => errors.push(error),
  })
  try {
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: extensionId, title: 'Registered OAuth Fixture', commands: [{ name: command, mode: 'view' }] }))
    writeFileSync(join(folder, command + '.js'), fixtureCommand)
    const selected = install.prepare(folder, command)
    install.approve(selected.digest)
    install.enable()
    const started = manager.start(owner, undefined, selected.digest)
    pid = manager.childPid
    assert.ok(pid)
    await started
    let result: string | undefined
    for (let attempts = 0; attempts < 250 && !result; attempts++) {
      result = publicFrames.map(frame => subtitle(frame.root as Projection)).find(value => value !== undefined && value !== 'Loading')
      if (!result) await delay(20)
    }
    if (fixtureError) throw fixtureError
    assert.equal(result, expectedStatus === 200 ? 'Code Matched' : 'Rejected')
    assert.deepEqual(observations, [404, expectedStatus])
    assert.equal(presenterCount, 1)
    assert.equal(new Set(registrationSessions).size, 1)
    assert.ok(publicFrames.some(frame => frame.type === 'ready'))
    assert.deepEqual(errors, [])
    assert.equal(remoteCalls, 0)
    assert.doesNotMatch(JSON.stringify(publicFrames), /first-party-opaque-oauth-callback-fixture|codeVerifier|oauth-(?:credentials|result|finished)/u)
    await bindThenRelease(port)
    t.diagnostic(JSON.stringify({ proofSHA, payloadShas, wrongPathStatus: 404, exactPathStatus: expectedStatus, sdkProjection: result, presenterCount, listenerClosed: true }))
  } finally {
    await manager.close()
    assert.equal(manager.childPid, undefined)
    if (pid) assert.throws(() => process.kill(-pid!, 0), { code: 'ESRCH' })
    assert.equal(lstatSync(root).ino, rootId.ino)
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    assert.deepEqual(readdirSync(temp), [])
    assert.deepEqual(payload.map(sha), payloadShas)
    assert.equal(sha(proofPath), proofSHA)
    t.diagnostic(JSON.stringify({ processGroup: pid, processGroupRetired: Boolean(pid), fixtureRootRemoved: true, packagedPayloadUnchanged: true }))
  }
})
