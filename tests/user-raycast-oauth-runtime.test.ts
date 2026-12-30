import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
// @ts-expect-error First-party Main binding extractor.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { isUserRaycastViewMessage } from '../src/user-raycast-contract.ts'
import { UserRaycastManager, userRaycastOAuthCleanupLogDetail } from '../src/user-raycast-manager.ts'

test('an approved local fixture signs in by PKCE without exposing a token to the launcher', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-fixture-'))
  const folder = join(root, 'fixture')
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'linear', title: 'Local OAuth Fixture', commands: [{ name: 'search-issues', title: 'Search Issues', mode: 'view' }] }))
  const revoked = join(root, 'revoked.txt')
  writeFileSync(join(folder, 'search-issues.js'), `
    const React = require('react'); const { OAuth, List } = require('@raycast/api');
    global.fetch = async (url, options) => { if (url !== 'https://api.linear.app/oauth/revoke') throw Error('Unexpected network request'); require('fs').writeFileSync(${JSON.stringify(revoked)}, String(options.body), { mode: 0o600 }); return { ok: true, status: 200 } };
    const client = new OAuth.PKCEClient({ redirectMethod: OAuth.RedirectMethod.Web, providerId: 'linear', providerName: 'Linear' });
    exports.default = function Browse() {
      const [title, setTitle] = React.useState('Sign In');
      React.useEffect(() => {
        client.authorizationRequest({ endpoint: 'https://linear.app/oauth/authorize', clientId: 'public-test-client', scope: 'read', extraParameters: { actor: 'user' } })
          .then(async request => {
            const address = new URL(request.toURL()), verifier = request.codeVerifier;
            if (!/^[A-Za-z0-9_-]{43}$/.test(verifier) || address.searchParams.get('state') !== request.state
              || address.searchParams.get('redirect_uri') !== request.redirectURI || address.searchParams.get('client_id') !== request.clientId
              || require('node:crypto').createHash('sha256').update(verifier).digest('base64url') !== request.codeChallenge
              || address.searchParams.get('code_challenge') !== request.codeChallenge) throw Error('Invalid Original Request');
            const result = await client.authorize({ url: request.toURL() });
            if (request.codeVerifier !== verifier || address.searchParams.get('state') !== request.state || address.searchParams.get('redirect_uri') !== request.redirectURI) throw Error('Request Changed');
            return result;
          }).then(async ({ authorizationCode }) => {
            await client.setTokens({ access_token: 'fixture-token', scope: 'read' });
            setTitle(authorizationCode === 'fixture-code' && (await client.getTokens()).accessToken === 'fixture-token' ? 'Signed In' : 'Invalid Sign-In');
          }).catch(error => setTitle('Sign-In Error: ' + error.message));
      }, []);
      return React.createElement(List, null, React.createElement(List.Item, { title }));
    }`)
  const runtime = join(root, 'host')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: any[] = []
  const errors: string[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message) })
  t.after(async () => { await manager.close(); rmSync(root, { recursive: true, force: true }) })
  await buildUserRaycast(runtime)
  const chosen = install.prepare(folder, 'search-issues')
  install.approve(chosen.digest); install.enable()
  await manager.start({ webContentsId: 17 })
  const deadline = Date.now() + 5000
  while (!messages.some(message => message.type === 'auth-url') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  const authMessage = messages.find(message => message.type === 'auth-url')
  assert.equal(isUserRaycastViewMessage(authMessage), true)
  assert.equal(isUserRaycastViewMessage({ ...authMessage, url: 'https://linear.oauth.raycast.com/authorize' }), false)
  const url = new URL(authMessage?.url ?? 'about:blank')
  assert.equal(url.hostname, 'linear.app')
  const callback = new URL(url.searchParams.get('redirect_uri')!)
  callback.searchParams.set('code', 'fixture-code')
  callback.searchParams.set('state', url.searchParams.get('state')!)
  assert.equal((await fetch(callback)).status, 200)
  while (!JSON.stringify(messages).includes('Signed In') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.match(JSON.stringify(messages), /Signed In/)
  assert.doesNotMatch(JSON.stringify(messages), /fixture-token/)
  await manager.close()
  assert.match(readFileSync(revoked, 'utf8'), /token=fixture-token/)
  assert.deepEqual(errors, [])
  assert.equal(await fetch(callback).then(response => response.status).catch(() => 'closed'), 'closed')
})

// Exercise the Desktop error handler and both destinations without starting Electron.
function desktopLogs() {
  const main = ts.createSourceFile('main.ts', readFileSync('src/main.ts', 'utf8'), ts.ScriptTarget.ES2024, true)
  const append = main.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'appendLog')
  assert.ok(append)
  const { owner } = argumentMainBindings({ commandOwner: true })
  const source = `${append.getText(main)}\n(${owner}).onError`
  const file: string[] = [], tail: string[] = []
  const onError = runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, {
    UserRaycastCommandOwner: function (options: object) { return options },
    logStream: { write: (line: string) => file.push(line) }, logTail: tail, userRaycastOAuthCleanupLogDetail,
  }) as (owner: { webContentsId: number }, error: Error) => void
  return { file, tail, onError }
}

const checkAccess = 'If this app still appears under Authorized applications in Linear, revoke its access.'
const unconfirmed = 'TockTeam could not confirm Linear sign-out. ' + checkAccess
const refreshOnly = 'Linear revoked the refresh token but could not confirm that access ended. ' + checkAccess

test('Desktop ignores cleanup details on ordinary extension errors', () => {
  const desktop = desktopLogs()
  const error = new Error(refreshOnly, { cause: ['fake-runtime-token'] })
  desktop.onError({ webContentsId: 17 }, Object.assign(error, { cleanupCounts: { failed: 1 }, logDetail: 'fake-runtime-refresh' }))
  assert.equal(desktop.tail.length, 1)
  assert.ok(desktop.tail[0]?.endsWith('User extension failed: ' + error.message))
  assert.deepEqual(desktop.file, [desktop.tail[0] + '\n'])
})

test('mocked shutdown rejection or timeout stays visible and stops every owned process', async t => {
  const desktop = desktopLogs()
  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-cleanup-runtime-'))
  const runtime = join(root, 'host'), children = observeSpawnedChildren(t), receipts: CapturedChildRetirement[] = []
  let pending = false
  t.after(() => {
    assert.equal(pending, false, 'The original cleanup command needs a retirement receipt before fixture removal')
    for (const receipt of receipts) {
      receipt.assertRetired()
      t.diagnostic(`Retired owned runtime fixture child: ${receipt.pid}`)
    }
    rmSync(root, { recursive: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed owned runtime fixture root: ${basename(root)}`)
  })
  await buildUserRaycast(runtime)
  const pairs = new Map([
    ['mixed-unauthorized', { refresh: 401, access: 200, detail: ' refresh=http-401 access=confirmed' }],
    ['access-unauthorized', { refresh: 200, access: 401, detail: ' refresh=confirmed access=http-401' }],
    ['slow-access-unauthorized', { refresh: 200, access: 401, detail: ' refresh=confirmed access=http-401' }],
    ['counts-only', { refresh: 200, access: 401, detail: '' }],
    ['conflicting-pairs', { refresh: 200, access: 401, detail: '' }],
    ['interrupted-pair', { refresh: 200, access: 401, detail: '' }],
    ['access-unavailable', { refresh: 200, access: 503, detail: ' refresh=confirmed access=http-503' }],
    ['stalled-pair', { refresh: null, access: null, detail: ' refresh=timeout access=timeout' }],
    ['all-unauthorized', { refresh: 401, access: 401, detail: ' refresh=http-401 access=http-401' }],
  ])
  for (const scenario of ['http', 'unauthorized', ...pairs.keys(), 'unconfirmed-success', 'transport', 'timeout', 'fragmented', 'extra-field', 'invalid-pair', 'inconsistent-counts', 'legacy-frame', 'stale-session', 'no-frame', 'early-frame', 'interrupted']) {
    const pair = pairs.get(scenario)
    const folder = join(root, scenario)
    mkdirSync(folder)
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'linear', title: 'Offline Cleanup Fixture', commands: [{ name: 'search-issues', title: 'Search Issues', mode: 'view' }] }))
    writeFileSync(join(folder, 'search-issues.js'), `
      const React = require('react'); const { OAuth, List } = require('@raycast/api');
      global.fetch = async (url, options) => {
        if (url !== 'https://api.linear.app/oauth/revoke') throw Error('Network prohibited');
        const scenario = ${JSON.stringify(scenario)};
        if (scenario === 'timeout' || scenario === 'stalled-pair') return new Promise((_resolve, reject) => options.signal.addEventListener('abort', () => reject(options.signal.reason), { once: true }));
        // Exercise the real parent's termination deadline as well as the child's two request timers.
        if (scenario === 'slow-access-unauthorized') await require('node:timers/promises').setTimeout(1150, undefined, { signal: options.signal });
        if (${!!pair}) return { status: new URLSearchParams(String(options.body)).get('token') === 'fake-runtime-refresh' ? ${pair?.refresh} : ${pair?.access} };
        if (scenario === 'unauthorized') return { ok: false, status: 401 };
        if (scenario === 'unconfirmed-success') return { ok: true, status: 202 };
        if (scenario === 'transport') throw Error('provider error includes fake-runtime-token');
        return { ok: false, status: 503 };
      };
      // A synthetic SDK consumer corrupts/splits the private wire, not the Host parser.
      if (${JSON.stringify(scenario)} === 'interrupted') process.on('SIGTERM', () => { for (;;) {} });
      const write = process.stderr.write.bind(process.stderr);
      if (${JSON.stringify(scenario)} === 'early-frame') write(JSON.stringify({ type: 'oauth-cleanup', extensionId: process.env.TOCKTEAM_USER_RAYCAST_ID, sessionId: process.env.TOCKTEAM_USER_RAYCAST_SESSION, reasons: ['http-401'], counts: { attempted: 1, confirmed: 0, failed: 1 } }) + '\\n');
      process.stderr.write = (chunk, callback) => {
        if (!String(chunk).startsWith('{"type":"oauth-cleanup"')) return write(chunk, callback);
        const diagnostic = JSON.parse(String(chunk));
        if (${JSON.stringify(scenario)} === 'counts-only') delete diagnostic.pair;
        if (${JSON.stringify(scenario)} === 'conflicting-pairs') {
          write(JSON.stringify({ ...diagnostic, pair: { refresh: 'http-401', access: 'confirmed' } }) + '\\n');
        }
        if (${JSON.stringify(scenario)} === 'interrupted-pair') return write(chunk, () => process.exit(2));
        if (${JSON.stringify(scenario)} === 'extra-field') diagnostic.token = 'fake-runtime-token';
        if (${JSON.stringify(scenario)} === 'invalid-pair') {
          diagnostic.counts = { attempted: 2, confirmed: 1, failed: 1 };
          diagnostic.pair = { refresh: 'fake-runtime-refresh', access: 'http-503' };
        }
        if (${JSON.stringify(scenario)} === 'inconsistent-counts') diagnostic.counts = { attempted: 2, confirmed: 2, failed: 1 };
        if (${JSON.stringify(scenario)} === 'legacy-frame') { write(JSON.stringify(diagnostic) + '\\n'); delete diagnostic.counts; }
        if (${JSON.stringify(scenario)} === 'stale-session') diagnostic.sessionId = 'another-session';
        if (${JSON.stringify(scenario)} === 'no-frame' || ${JSON.stringify(scenario)} === 'early-frame') { process.nextTick(callback); return true; }
        const line = JSON.stringify(diagnostic) + '\\n';
        if (${JSON.stringify(scenario)} === 'fragmented') {
          write('ordinary diagnostics include fake-runtime-token\\n');
          write(line.slice(0, 17));
          setTimeout(() => write(line.slice(17), callback), 5);
          return true;
        }
        return write(line, callback);
      };
      const client = new OAuth.PKCEClient({ redirectMethod: OAuth.RedirectMethod.Web, providerId: 'linear' });
      exports.default = function Browse() {
        const [ready, setReady] = React.useState(false);
        React.useEffect(() => { client.setTokens({ access_token: 'fake-runtime-token'${pair ? ", refresh_token: 'fake-runtime-refresh'" : ''} }).then(() => setReady(true)); }, []);
        return React.createElement(List, null, React.createElement(List.Item, { title: ready ? 'Cleanup Fixture Ready' : 'Starting' }));
      };`)
    const install = new UserRaycastInstall(join(root, `installed-${scenario}`))
    const messages: any[] = [], errors: string[] = [], causes: unknown[] = [], counts: unknown[] = []
    const serialized: string[] = []
    const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), onMessage: (_owner, message) => messages.push(message), onError: (owner, error) => {
      errors.push(error.message); causes.push(error.cause); counts.push('cleanupCounts' in error ? error.cleanupCounts : undefined)
      serialized.push(JSON.stringify(error))
      desktop.onError(owner, error)
    } })
    let receipt: CapturedChildRetirement | undefined
    try {
      const candidate = install.prepare(folder, 'search-issues')
      install.approve(candidate.digest); install.enable()
      pending = true
      const started = manager.start({ webContentsId: 17 })
      receipt = children.capture(manager.childPid)
      receipts.push(receipt)
      await started
      const deadline = Date.now() + 5000
      while (!JSON.stringify(messages).includes('Cleanup Fixture Ready') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
      assert.match(JSON.stringify(messages), /Cleanup Fixture Ready/)
      if (scenario === 'early-frame') await new Promise(resolve => setTimeout(resolve, 15))
      assert.deepEqual(errors, [])
      await manager.close(); await manager.close()
      const expectedWarning = scenario === 'access-unauthorized' || scenario === 'slow-access-unauthorized' ? refreshOnly : unconfirmed
      assert.deepEqual(errors, [expectedWarning], scenario)
      let expected = 'unknown'
      if (['http', 'fragmented', 'legacy-frame', 'access-unavailable'].includes(scenario)) expected = 'http-503'
      else if (scenario === 'timeout' || scenario === 'stalled-pair') expected = 'timeout'
      else if (scenario === 'unauthorized' || (pair && scenario !== 'interrupted-pair')) expected = 'http-401'
      else if (scenario === 'unconfirmed-success') expected = 'http-202'
      else if (scenario === 'transport') expected = 'transport'
      assert.deepEqual(causes, [[expected]], 'safe reason codes reach the parent observer')
      const attempted = pair ? 2 : 1
      const confirmed = Number(pair?.refresh === 200) + Number(pair?.access === 200)
      const omitCounts = expected === 'unknown' || scenario === 'legacy-frame' || scenario === 'conflicting-pairs'
      const expectedCounts = omitCounts ? undefined : { attempted, confirmed, failed: attempted - confirmed }
      assert.deepEqual(counts, [expectedCounts], 'only complete, valid owned-shutdown counts reach the Host observer')
      assert.deepEqual(serialized, [JSON.stringify({ cleanupCounts: expectedCounts })], 'log-only details must not travel with serialized errors')
      assert.equal(desktop.tail.length, receipts.length)
      assert.equal(desktop.file.length, receipts.length)
      const warning = desktop.tail.at(-1)
      assert.ok(warning?.endsWith('[desktop] ' + expectedWarning), scenario)
      const totals = expectedCounts ? ` attempted=${expectedCounts.attempted} confirmed=${expectedCounts.confirmed} failed=${expectedCounts.failed}` : ''
      assert.equal(desktop.file.at(-1), `${warning} [reasons=${expected}${totals}${pair?.detail ?? ''}]\n`, scenario)
      assert.doesNotMatch(JSON.stringify({ messages, errors, causes, counts }), /fake-runtime-token|fake-runtime-refresh|oauth-cleanup/)
      assert.equal(messages.some(message => ['reasons', 'cause', 'counts', 'cleanupCounts', 'pair', 'cleanupPair'].some(key => Object.hasOwn(message, key))), false)
      assert.equal(messages.some(message => message.type === 'auth-url'), false)
      assert.equal(manager.childPid, undefined)
    } finally {
      await manager.close()
      if (receipt) {
        receipt.assertRetired()
        pending = false
      }
    }
  }
})

test('a suspended login started while rendering resumes after the owned callback', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-linear-suspense-'))
  const folder = join(root, 'fixture')
  mkdirSync(folder)
  writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: 'linear', title: 'Suspended OAuth Fixture', commands: [{ name: 'search-issues', title: 'Search Issues', mode: 'view' }] }))
  writeFileSync(join(folder, 'search-issues.js'), `
    const React = require('react'); const { OAuth, List } = require('@raycast/api');
    const client = new OAuth.PKCEClient({ redirectMethod: OAuth.RedirectMethod.Web, providerId: 'linear' });
    const signedIn = client.authorizationRequest({ endpoint: 'https://linear.app/oauth/authorize', clientId: 'public-test-client', scope: 'read', extraParameters: { actor: 'user' } })
      .then(request => client.authorize(request)).then(result => result.authorizationCode === 'fixture-code' ? 'Signed In' : 'Invalid Sign-In');
    exports.default = function Browse() { return React.createElement(List, null, React.createElement(List.Item, { title: React.use(signedIn) })) }`)
  const runtime = join(root, 'host')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: any[] = []
  const manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), onMessage: (_owner, message) => messages.push(message) })
  t.after(async () => { await manager.close(); rmSync(root, { recursive: true, force: true }) })
  await buildUserRaycast(runtime)
  const candidate = install.prepare(folder, 'search-issues')
  install.approve(candidate.digest); install.enable()
  await manager.start({ webContentsId: 17 })
  const deadline = Date.now() + 5000
  while (!messages.some(message => message.type === 'auth-url') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  const url = new URL(messages.find(message => message.type === 'auth-url')?.url ?? 'about:blank')
  const callback = new URL(url.searchParams.get('redirect_uri')!)
  callback.searchParams.set('code', 'fixture-code')
  callback.searchParams.set('state', url.searchParams.get('state')!)
  assert.equal((await fetch(callback)).status, 200)
  while (!JSON.stringify(messages).includes('Signed In') && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 10))
  assert.match(JSON.stringify(messages), /Signed In/)
})
