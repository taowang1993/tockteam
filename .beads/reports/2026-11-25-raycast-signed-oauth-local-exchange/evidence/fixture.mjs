import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createServer, get } from 'node:http'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'
import { setTimeout as delay } from 'node:timers/promises'

const PACKAGE_RESULT = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-packaging-plan/package/runs/run-bK0p90/package-result.json'
const PACKAGE_RESULT_SHA256 = '2c623f3e9929d8cd24e071b5597f1da4a3e5541a0361fcd5356087d184a489a4'
const SOURCE_RECEIPT = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/receipts-cow/prepared.json'
const SOURCE_RECEIPT_SHA256 = '86ae72b46cfe77c6acb09cf6717bcf321defa5e040cb62ec3795b9071535ea41'
const PRODUCT = '0a3fbf121eb3af7aad7cc82e6cde9d4a11dd7815'
const SOURCE_ROOT = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-release-prep/build-canonical-0a3fbf12/source-export-cow'
const PACKAGE_APP = '/Users/taowang/Documents/Codex/2026-10-31/read/work/raycast-picker-compatibility.noindex-zJ1HXx/kaomoji-packaging-plan/package/runs/run-bK0p90/output/mac-arm64/TockTeam Desktop.app'
const PRIVATE_DIR = dirname(fileURLToPath(import.meta.url))
const RESULT_PATH = join(PRIVATE_DIR, 'local-exchange-result-nov25.json')
const EXTENSION_ID = 'oauth-private-runtime-proof'
const INSTALLATION_ID = 'legacy'
const PROVIDER_ID = 'synthetic-provider'
const ENDPOINT = 'https://example.invalid/oauth/authorize'
const CLIENT_ID = 'private-runtime-client'
const REDIRECT_PATH = '/oauth/callback'
const OAUTH_VALUES = Object.freeze({ accessToken: 'synthetic-access-token-only', refreshToken: 'synthetic-refresh-token-only', expiresIn: 3600, scope: 'read write' })
const MARKERS = Object.freeze({ seed: 'Synthetic Credentials Stored', restore: 'Cold Credential Read Matched', refused: 'OAuth credentials are unavailable', removed: 'Local Credential Removal Succeeded' })
const WAIT_MS = 15_000
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const sha1 = bytes => createHash('sha1').update(bytes).digest('hex')

const CRITICAL_SOURCE = Object.freeze({
  'src/user-raycast-manager.ts': { blob: 'fe217a3063367b951d0b2dd3ced3539209672831', sha256: 'dfb290645637de599c75ecfbbeb8fa4673f208e8bc4e823f8cbb3b9dc3cd6c4c' },
  'src/user-raycast-install.ts': { blob: '216f7632ded0dc51562fe7a55570be53906b160a', sha256: '31fef77bdfe6dd1dcf6a65fd0824007dd4db5cfbd43990531919ac258f5e2654' },
  'src/user-raycast-oauth-host.ts': { blob: '0bec883eaed9d9525fbc2b8a9c58c7e05e7f409f', sha256: '18dd2e08619c2b28b773f948d73f7dd485452a6136b90b795384a5855ab6878d' },
  'src/user-raycast-oauth.ts': { blob: '390e15f948995582f4bddf4a8c89e849f83cca77', sha256: 'dd9d329eaf8a03e35101d6c24ceba915f8d0b330643b3e7e4d46ba6972471c06' },
  'src/user-raycast-oauth-credential-session.ts': { blob: '5dee1a816a3f28843a120489015b4a1557b8df7b', sha256: 'd91b7e117d36ce92d677706918e5e8db2c4b6ae629b2db5f033dece709a67cb6' },
  'src/user-raycast-oauth-authorization-session.ts': { blob: 'a1f2be991d010bd2e2a4e4f3af841efd317fbdc2', sha256: '666549907f41ac52f9c34d9144b49188afacc69ed3914a7fef86cb5f9b0a53a3' },
  'src/user-raycast-oauth-credentials.ts': { blob: 'a94efdb6b04da6b0d03f4777dc12d4baff64ded7', sha256: '16aa6b4d00d88ae9f2bba27c8320f699a74d97c7ff2034fb61c16d0f4054c9fd' },
  'src/user-raycast-oauth-client.ts': { blob: '8dbcf01f89ebcc5066c9c5f4b3505a01e6d1b2a7', sha256: 'bf420980a2e232d698c5f24801a98c9676215d198ebe33bb9d869cad155484d3' },
  'src/user-raycast-contract.ts': { blob: 'd6f1ad46dfb24c9da3d39c7e627aa19adb52abae', sha256: '5bc1823552a4c1093383297a403564d3740231d1c0fdba60bab99d5e7c2ba58b' },
  'src/trusted-raycast-compat-api.ts': { blob: '6febcb7881871aad861854c237b65a6143ea85cf', sha256: '1c2a961d183f720f951f9fb53ed3b5be3cabfecf02854b9048a967b4facc2cc9' },
  'src/trusted-raycast-child.ts': { blob: 'c43513a98d90df0b4512eefbb2ac2dc8559a474c', sha256: '97b207419d10cd4e2a85e2118e42c69c9a6d673661d9014b44dd2d268b4db303' },
})

const BUNDLED = Object.freeze({
  'dist/user-raycast/api.mjs': 'cfdc1240caeab345c344314924c0860d680b4f39941c00040764102fd45419d8',
  'dist/user-raycast/child.mjs': '1e51cf76f81778c464864ebbfb40ac20dec87c1e1a36273458a22a13aeb68718',
  'node-runtime/bin/node': '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a',
  'dist/trusted-raycast/artifact.tar': '7a27b1a75d4ee978fab04281dd93e187a6c32fd1de5de1f01eb66ce7682ea3ac',
})

function readPinned(path, expected, label) {
  assert.equal(realpathSync(path), path, `${label} is not canonical`)
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `${label} is not a regular file`)
  const bytes = readFileSync(path)
  assert.equal(sha256(bytes), expected, `${label} hash changed`)
  return bytes
}

function resolveSourceImport(owner, specifier) {
  const base = resolve(dirname(owner), specifier)
  const candidates = /\.(?:[cm]?js|tsx?)$/u.test(base) ? [base] : ['.ts', '.tsx', '.mjs', '.js', '/index.ts'].map(suffix => base + suffix)
  for (const candidate of candidates) {
    try { if (lstatSync(candidate).isFile()) return candidate }
    catch (error) { if (error.code !== 'ENOENT') throw error }
  }
  throw new Error(`Cannot resolve pinned relative import ${specifier} from ${owner}`)
}

function sourceClosure(sourceRoot, sourceReceipt) {
  assert.equal(realpathSync(sourceRoot), sourceRoot)
  const rootStat = lstatSync(sourceRoot)
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink())
  assert.equal(sourceReceipt.productCommit, PRODUCT)
  assert.equal(sourceReceipt.sourceRoot, sourceRoot)
  const pins = new Map(sourceReceipt.sourcePins.map(row => [row.path, row]))
  const pending = ['src/user-raycast-manager.ts', 'src/user-raycast-install.ts', 'src/user-raycast-oauth-host.ts', 'src/trusted-raycast-compat-api.ts', 'src/trusted-raycast-child.ts'].map(path => join(sourceRoot, path))
  const verified = new Map()
  while (pending.length) {
    const path = pending.pop()
    if (verified.has(path)) continue
    assert.ok(path.startsWith(sourceRoot + sep), 'Source dependency escaped the accepted export')
    assert.equal(realpathSync(path), path, 'Source dependency must be canonical')
    const stat = lstatSync(path)
    assert.ok(stat.isFile() && !stat.isSymbolicLink())
    const bytes = readFileSync(path)
    const relativePath = relative(sourceRoot, path).split(sep).join('/')
    const pin = pins.get(relativePath)
    assert.ok(pin, `Missing prepared Git pin for ${relativePath}`)
    const blob = sha1(Buffer.concat([Buffer.from(`blob ${bytes.length}\0`), bytes]))
    assert.deepEqual([blob, stat.mode & 0o111 ? '100755' : '100644'], [pin.gitBlob, pin.mode], `Git source mismatch for ${relativePath}`)
    const sha = sha256(bytes)
    const critical = CRITICAL_SOURCE[relativePath]
    if (critical) assert.deepEqual([blob, sha], [critical.blob, critical.sha256], `Critical source differs from git show ${PRODUCT}:${relativePath}`)
    verified.set(path, { path: relativePath, bytes: bytes.length, sha256: sha, gitBlob: blob })
    for (const match of bytes.toString('utf8').matchAll(/(?:from\s*|import\s*(?:\(\s*)?)['"](\.[^'"]+)['"]/gu)) pending.push(resolveSourceImport(path, match[1]))
    assert.ok(verified.size <= 400, 'UserRaycastManager source import closure exceeded the bound')
  }
  for (const path of Object.keys(CRITICAL_SOURCE)) assert.ok(verified.has(join(sourceRoot, path)), `Critical source not in runtime import closure: ${path}`)
  return [...verified.values()].sort((a, b) => a.path.localeCompare(b.path))
}

async function loadProductSource(sourceRoot) {
  const path = name => pathToFileURL(join(sourceRoot, 'src', name)).href
  const [installModule, managerModule, oauthHostModule] = await Promise.all([
    import(path('user-raycast-install.ts')),
    import(path('user-raycast-manager.ts')),
    import(path('user-raycast-oauth-host.ts')),
  ])
  return {
    UserRaycastInstall: installModule.UserRaycastInstall,
    UserRaycastManager: managerModule.UserRaycastManager,
    createUserRaycastOAuthRegistrations: oauthHostModule.createUserRaycastOAuthRegistrations,
  }
}

function signedRuntime(packageResult) {
  assert.equal(packageResult.schema, 'private-archived-source-mac-package/v1')
  assert.equal(packageResult.target, PRODUCT)
  assert.equal(packageResult.source.root, SOURCE_ROOT)
  assert.equal(packageResult.package.signatureVerified, true)
  assert.equal(packageResult.package.adHoc, true)
  assert.equal(packageResult.installed, false)
  assert.equal(packageResult.launched, false)
  assert.equal(packageResult.package.privateApp, PACKAGE_APP)
  assert.equal(packageResult.package.bundle.sha256, 'ba8967d701f716c627b061ec146e73aaec22569ce1565ca3f650c304b2ead063')
  const app = packageResult.package.privateApp
  assert.equal(realpathSync(app), app)
  const resources = join(app, 'Contents/Resources')
  const paths = {
    api: join(resources, 'app.asar.unpacked', 'dist/user-raycast/api.mjs'),
    child: join(resources, 'app.asar.unpacked', 'dist/user-raycast/child.mjs'),
    node: join(resources, 'node-runtime/bin/node'),
    artifact: join(resources, 'app.asar.unpacked', 'dist/trusted-raycast/artifact.tar'),
  }
  const observed = []
  for (const [relativePath, expected] of Object.entries(BUNDLED)) {
    const path = relativePath === 'node-runtime/bin/node' ? paths.node
      : relativePath === 'dist/user-raycast/api.mjs' ? paths.api
        : relativePath === 'dist/user-raycast/child.mjs' ? paths.child : paths.artifact
    const bytes = readPinned(path, expected, `Signed ${relativePath}`)
    if (relativePath.endsWith('/node')) assert.ok(lstatSync(path).mode & 0o111, 'Bundled Node must be executable')
    observed.push({ path, bytes: bytes.length, sha256: expected })
  }
  return { app, paths, observed }
}

function writeOwned(path, text) {
  writeFileSync(path, text, { flag: 'wx', mode: 0o600 })
  assert.equal(lstatSync(path).mode & 0o777, 0o600)
}

function safeError(error) {
  let message = error instanceof Error ? error.message : String(error)
  for (const secret of [OAUTH_VALUES.accessToken, OAUTH_VALUES.refreshToken]) message = message.split(secret).join('[redacted]')
  message = message.replace(/\b(access_token|refresh_token|id_token|authorization_code|client_secret|state)=([^&\s]+)/giu, '$1=[redacted]')
  return message.slice(0, 500)
}

function withDeadline(promise, label, signal, timeout = WAIT_MS) {
  let timer
  let abortHandler
  const interrupted = new Promise((_, reject) => {
    if (signal?.aborted) { reject(signal.reason ?? new Error('Current OAuth runtime run interrupted')); return }
    if (signal) {
      abortHandler = () => reject(signal.reason ?? new Error('Current OAuth runtime run interrupted'))
      signal.addEventListener('abort', abortHandler, { once: true })
    }
    timer = setTimeout(() => reject(new Error(`Timed out waiting for ${label}`)), timeout)
  })
  return Promise.race([Promise.resolve(promise), interrupted]).finally(() => {
    if (timer) clearTimeout(timer)
    if (signal && abortHandler) signal.removeEventListener('abort', abortHandler)
  })
}

async function freePort() {
  const server = createServer()
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', () => { server.off('error', reject); resolve() }) })
  const port = server.address().port
  await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  return port
}

function localGet(url) {
  return new Promise((resolve, reject) => {
    const request = get(url, response => { response.resume(); response.once('end', () => resolve(response.statusCode)) })
    request.setTimeout(1200, () => request.destroy(Object.assign(new Error('Local callback probe timed out'), { code: 'ETIMEDOUT' })))
    request.once('error', reject)
  })
}

async function waitFor(label, sample, accept, signal, timeout = WAIT_MS) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    if (signal.aborted) throw signal.reason ?? new Error('Current OAuth runtime run interrupted')
    const value = await sample()
    if (accept(value)) return value
    await delay(50, undefined, { signal })
  }
  throw new Error(`Timed out waiting for ${label}`)
}

const hasMarker = (messages, marker) => messages.some(message => message.root && JSON.stringify(message.root).includes(marker))

function fakeCodec() {
  return Object.freeze({ isAvailable: () => true, encrypt: value => Buffer.from(value).toString('base64url'), decrypt: value => Buffer.from(value, 'base64url').toString() })
}
const CODEC = fakeCodec()

function createManager({ install, signed, digest, registration, messages, errors, refuseCredentials, presentOAuth }) {
  const registrations = Product.createUserRaycastOAuthRegistrations(JSON.stringify([{
    installationId: INSTALLATION_ID, extensionId: EXTENSION_ID, digest, providerId: PROVIDER_ID,
    endpoint: ENDPOINT, clientId: CLIENT_ID, redirectURI: registration.redirectURI,
  }]))
  const manager = new Product.UserRaycastManager({
    install, runtime: dirname(signed.paths.api), nodePath: signed.paths.node, artifact: signed.paths.artifact,
    oauthRegistration: (origin, query, current) => registrations.get({ installationId: INSTALLATION_ID, extensionId: origin.extensionId, digest: origin.digest }, query, current),
    oauthCredentials: (origin, providerId, current) => install.oauthTokens(INSTALLATION_ID, providerId, origin.digest, CODEC, () => !refuseCredentials && current()),
    ...(presentOAuth ? { presentOAuth } : {}),
    copyText: () => { throw Error('Fixture prohibits clipboard effects') },
    openWebURL: () => { throw Error('Fixture prohibits external browser effects') },
    onMessage: (_owner, message) => messages.push(message),
    onError: (_owner, error) => errors.push(error.message),
  })
  managers.add(manager)
  return manager
}

const FAKE_CODE='private-fixture-authorization-code'
const ISSUED_TOKEN='private-fixture-local-token'
const SUCCESS='Local OAuth Exchange Passed'
const CALLBACK_PATH='//'
const managers=new Set()
let Product

function findPublicResult(messages){
  const roots=messages.filter(message=>message.root).map(message=>JSON.stringify(message.root))
  return roots.find(text=>text.includes(SUCCESS)||text.includes('Local OAuth Exchange Refused'))
}

function fixtureSource(tokenAddress) {
  return [
    "const React=require('react');",
    "const {List,OAuth}=require('@raycast/api');",
    'const tokenAddress='+JSON.stringify(tokenAddress)+';',
    'const providerId='+JSON.stringify(PROVIDER_ID)+';',
    'const endpoint='+JSON.stringify(ENDPOINT)+';',
    'const clientId='+JSON.stringify(CLIENT_ID)+';',
    'const authorizationCode='+JSON.stringify(FAKE_CODE)+';',
    'const expectedToken='+JSON.stringify(ISSUED_TOKEN)+';',
    "const allowedFetch=global.fetch; global.fetch=(url,options)=>{if(url!==tokenAddress||options?.method!=='POST')throw Error('Outside local token fixture');return allowedFetch(url,options)};",
    "const client=new OAuth.PKCEClient({providerId,redirectMethod:OAuth.RedirectMethod.Web});",
    "exports.default=function LocalExchange(){const [text,setText]=React.useState('Checking Local OAuth');React.useEffect(()=>{void(async()=>{",
    "try {",
    "const request=await client.authorizationRequest({endpoint,clientId,scope:'read'});",
    "const result=await client.authorize(request);",
    "if(result.authorizationCode!==authorizationCode)throw Error('Unexpected Authorization Code');",
    "const exchange=verifier=>fetch(tokenAddress,{method:'POST',body:new URLSearchParams({grant_type:'authorization_code',client_id:clientId,code:result.authorizationCode,redirect_uri:request.redirectURI,code_verifier:verifier}),signal:AbortSignal.timeout(2500)});",
    "const rejected=await exchange(request.codeVerifier+'x');if(rejected.status!==400)throw Error('Invalid Verifier Was Not Refused');await rejected.text();",
    "const approved=await exchange(request.codeVerifier);const token=await approved.json();",
    "if(approved.status!==200||token.access_token!==expectedToken)throw Error('Local Token Mismatch');",
    'setText('+JSON.stringify(SUCCESS)+');',
    "} catch {setText('Local OAuth Exchange Refused')} })()},[]);",
    "return React.createElement(List,null,React.createElement(List.Item,{id:'local-exchange',title:'Signed OAuth Check',subtitle:text}));};",
  ].join('\n')
}

async function startTokenServer({readChallenge,redirectURI,statuses}) {
  let issued=false
  const server=createServer(async (request,response)=>{
    try{
      assert.equal(request.method,'POST')
      assert.equal(request.url,'/token')
      assert.equal(request.headers.host,'127.0.0.1:'+server.address().port)
      assert.match(request.headers['content-type'],/^application\/x-www-form-urlencoded\b/u)
      let bytes=0
      const parts=[]
      for await(const chunk of request){
        bytes+=chunk.length
        assert.ok(bytes<=4096)
        parts.push(chunk)
      }
      const payload=new URLSearchParams(Buffer.concat(parts).toString('utf8'))
      assert.deepEqual([...payload.keys()].sort(),['client_id','code','code_verifier','grant_type','redirect_uri'])
      assert.equal(payload.get('grant_type'),'authorization_code')
      assert.equal(payload.get('client_id'),CLIENT_ID)
      assert.equal(payload.get('code'),FAKE_CODE)
      assert.equal(payload.get('redirect_uri'),redirectURI)
      const verifier=payload.get('code_verifier')
      assert.match(verifier,/^[a-z\d_-]{43,128}$/iu)
      const challenge=readChallenge()
      assert.match(challenge,/^[a-z\d_-]{43}$/iu)
      const actual=createHash('sha256').update(verifier).digest('base64url')
      if(actual!==challenge){
        statuses.push({status:400,reason:'verifier-mismatch'})
        response.writeHead(400,{'Content-Type':'application/json'}).end(JSON.stringify({error:'invalid_grant'}))
        return
      }
      assert.equal(issued,false,'One authorization code must yield one token')
      issued=true
      statuses.push({status:200,reason:'verified-code-and-verifier'})
      response.writeHead(200,{'Content-Type':'application/json'}).end(JSON.stringify({access_token:ISSUED_TOKEN,token_type:'Bearer'}))
    }catch{
      statuses.push({status:400,reason:'invalid-fixture-request'})
      response.writeHead(400).end()
    }
  })
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)})
  return server
}

async function bindAgain(port){
  const server=createServer()
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)})
  await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))
}

async function run(){
  const sourceReceipt=JSON.parse(readPinned(SOURCE_RECEIPT,SOURCE_RECEIPT_SHA256,'source receipt'))
  const packageReceipt=JSON.parse(readPinned(PACKAGE_RESULT,PACKAGE_RESULT_SHA256,'signed package receipt'))
  const sourceFiles=sourceClosure(SOURCE_ROOT,sourceReceipt)
  Product=await loadProductSource(SOURCE_ROOT)
  const signed=signedRuntime(packageReceipt)
  const {isUserRaycastPkceAuthorizationUrl}=await import(pathToFileURL(join(SOURCE_ROOT,'src/user-raycast-oauth.ts')).href)
  const abort=new AbortController()
  const signal=abort.signal
  const onSignal=()=>abort.abort(new Error('The owned run was interrupted'))
  process.once('SIGTERM',onSignal);process.once('SIGINT',onSignal)
  const result={
    schema:'signed-local-oauth-exchange/v1',product:PRODUCT,
    package:{path:PACKAGE_RESULT,sha256:PACKAGE_RESULT_SHA256,bundle:packageReceipt.package.bundle.sha256},
    source:{path:SOURCE_RECEIPT,sha256:SOURCE_RECEIPT_SHA256,criticalFiles:sourceFiles.length},
    signedPayloads:signed.observed,callbacks:[],tokenExchanges:[],
    scope:{syntheticCredentials:true,localhostOnly:true,ordinaryProviderConsent:false,realProviderRevocation:false,keychain:false,appSpawned:false},
    passed:false,errors:[],cleanup:{}
  }
  let root,identity,server,manager,initialPid,port,tokenPort,challenge,presented=false
  try{
    root=mkdtempSync(join(PRIVATE_DIR,'owned-exchange-'))
    identity=lstatSync(root)
    assert.equal(identity.mode&0o777,0o700)
    port=await freePort()
    const redirectURI='http://127.0.0.1:'+port+CALLBACK_PATH
    server=await startTokenServer({readChallenge:()=>challenge,redirectURI,statuses:result.tokenExchanges})
    tokenPort=server.address().port
    assert.notEqual(tokenPort,port)
    const dir=join(root,'extension')
    mkdirSync(dir,{mode:0o700})
    writeOwned(join(dir,'package.json'),JSON.stringify({name:EXTENSION_ID,title:'Local OAuth Fixture',commands:[{name:'exchange',mode:'view'}]}))
    writeOwned(join(dir,'exchange.js'),fixtureSource('http://127.0.0.1:'+tokenPort+'/token'))
    const install=new Product.UserRaycastInstall(join(root,'installed'))
    const candidate=install.prepare(dir,'exchange')
    install.approve(candidate.digest)
    install.enable()
    const owner={webContentsId:9924}
    const messages=[],errors=[]
    manager=createManager({install,signed,digest:candidate.digest,registration:{redirectURI},messages,errors,
      presentOAuth:async (actualOwner,query,current,presentationSignal)=>{
        assert.equal(presented,false)
        presented=true
        assert.deepEqual(actualOwner,owner)
        assert.equal(current(),true)
        assert.equal(presentationSignal.aborted,false)
        assert.equal(query.origin.extensionId,EXTENSION_ID)
        assert.equal(query.origin.command,'exchange')
        assert.equal(query.origin.digest,candidate.digest)
        assert.equal(query.providerId,PROVIDER_ID)
        assert.equal(query.redirectMethod,'web')
        assert.equal(isUserRaycastPkceAuthorizationUrl(query.url,{endpoint:ENDPOINT,clientId:CLIENT_ID,redirectURI}),true)
        const authorize=new URL(query.url)
        assert.equal(authorize.origin+authorize.pathname,ENDPOINT)
        assert.equal(authorize.searchParams.get('code_challenge_method'),'S256')
        challenge=authorize.searchParams.get('code_challenge')
        assert.match(challenge,/^[a-z\d_-]{43}$/iu)
        const state=authorize.searchParams.get('state')
        assert.match(state,/^[a-z\d_-]{43}$/iu)
        const callback=new URL(authorize.searchParams.get('redirect_uri'))
        assert.equal(callback.href,redirectURI)
        assert.equal(callback.pathname,CALLBACK_PATH)
        callback.searchParams.set('state',state)
        callback.searchParams.set('code',FAKE_CODE)
        const wrongPath=new URL(callback);wrongPath.pathname='/'
        const wrongState=new URL(callback);wrongState.searchParams.set('state',(state[0]==='a'?'b':'a')+state.slice(1))
        const duplicateCode=new URL(callback);duplicateCode.searchParams.append('code',FAKE_CODE)
        for(const [probe,url,expected] of [['single-slash',wrongPath,404],['wrong-state',wrongState,400],['duplicate-code',duplicateCode,400],['registered-callback',callback,200]]){
          assert.equal(url.host,'127.0.0.1:'+port)
          const status=await localGet(url)
          result.callbacks.push({probe,status})
          assert.equal(status,expected,probe)
        }
        result.challengeMethod='S256'
      }})
    const started=manager.start(owner,undefined,candidate.digest,'exchange')
    initialPid=manager.childPid
    assert.ok(initialPid,'The signed Node child did not start')
    await withDeadline(started,'signed command readiness',signal,20_000)
    const status=await waitFor('public result',()=>findPublicResult(messages),Boolean,signal)
    assert.ok(status.includes(SUCCESS),'The signed command reported refusal')
    assert.deepEqual(errors,[])
    assert.deepEqual(result.tokenExchanges,[{status:400,reason:'verifier-mismatch'},{status:200,reason:'verified-code-and-verifier'}])
    assert.ok(presented&&result.challengeMethod==='S256')
    const publicBytes=JSON.stringify(messages)
    assert.ok(![ISSUED_TOKEN,FAKE_CODE,challenge].some(value=>publicBytes.includes(value)),'A public frame exposed synthetic authorization material')
    result.publicResult=SUCCESS
    result.publicFrameSecretsAbsent=true
    await bindAgain(port)
    result.cleanup.callbackListenerReleased=true
    result.passed=true
  }catch(error){
    result.errors.push(safeError(error))
  }finally{
    try{
      if(manager) await withDeadline(manager.close(),'owned command cleanup',undefined,25_000)
      assert.equal(manager?.childPid,undefined)
      if(initialPid) assert.throws(()=>process.kill(-initialPid,0),{code:'ESRCH'})
      result.cleanup.signedNodeGroupRetired=Boolean(initialPid)
      if(server){
        const closed=new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()))
        server.closeAllConnections()
        await closed
        await bindAgain(tokenPort)
        result.cleanup.tokenListenerReleased=true
      }
      if(root&&identity){
        assert.equal(realpathSync(root),root)
        assert.equal(lstatSync(root).ino,identity.ino)
        rmSync(root,{recursive:true})
        assert.ok(!existsSync(root))
        result.cleanup.privateProfileRemoved=true
      }
      signedRuntime(packageReceipt)
      result.cleanup.signedPayloadUnchanged=true
    } catch(error) {result.errors.push(safeError(error))}
    process.removeListener('SIGTERM',onSignal);process.removeListener('SIGINT',onSignal)
  }
  result.passed=result.passed&&result.errors.length===0
  writeOwned(RESULT_PATH,JSON.stringify(result,null,2)+'\n')
  process.stdout.write(JSON.stringify({result:RESULT_PATH,passed:result.passed,cleanup:result.cleanup,errors:result.errors})+'\n')
  if(!result.passed) process.exitCode=1
}
try {await run()} catch(error) {process.stderr.write(safeError(error)+'\n');process.exitCode=1}
