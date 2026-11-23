import assert from 'node:assert/strict'
import { constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync, closeSync } from 'node:fs'
import { createServer } from 'node:http'
import { randomBytes, timingSafeEqual } from 'node:crypto'
import { dirname, basename, resolve } from 'node:path'

const ROUTES = Object.freeze(['detail-link', 'legacy-open'])
const RECEIPT_SCHEMA = 'owned-http-open-legacy-callback/v1'
const RECEIPT_MARKER = 'legacy-open-callback-accepted'
const MAX_DEADLINE_MS = 300_000
const MAX_REQUESTS = 8
const MAX_REJECTIONS = 4
const MAX_RECEIPT_PARENT_BINDINGS = 8
const RECEIVER_HTML = Buffer.from('<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; base-uri \'none\'; form-action \'none\'"><title>Owned Loopback Receipt</title><main>Owned Loopback Receipt</main>')
const receiptParentBindings = new Map()

export function createOwnedHttpOpenNonce() {
  return randomBytes(24).toString('hex')
}

function assertNonce(nonce) {
  assert.equal(typeof nonce, 'string')
  assert.match(nonce, /^[a-f0-9]{48}$/u)
}

function assertOwnedLoopbackOrigin(origin) {
  assert.equal(typeof origin, 'string')
  const parsed = new URL(origin)
  assert.equal(parsed.protocol, 'http:')
  assert.equal(parsed.hostname, '127.0.0.1')
  assert.ok(Number.isInteger(Number(parsed.port)) && Number(parsed.port) >= 1 && Number(parsed.port) <= 65535)
  assert.equal(parsed.username, '')
  assert.equal(parsed.password, '')
  assert.equal(parsed.pathname, '/')
  assert.equal(parsed.search, '')
  assert.equal(parsed.hash, '')
  assert.equal(parsed.origin, origin)
}

function assertCallbackReceiptPath(path) {
  assert.equal(typeof path, 'string')
  assert.match(path, /^\/private\/tmp\/tockteam-owned-http-open\.noindex-[A-Za-z0-9]{6}\/profile\/legacy-callback\.json$/u)
  assert.equal(resolve(path), path)
  assert.equal(basename(path), 'legacy-callback.json')
}

export function ownedHttpOpenFollowupTargets(origin, nonce) {
  assertOwnedLoopbackOrigin(origin)
  assertNonce(nonce)
  const legacy = `/${nonce}/legacy-open`
  const detail = `/${nonce}/detail-link`
  assert.notEqual(legacy, detail)
  return Object.freeze({
    legacy: new URL(legacy, origin).href,
    detail: new URL(detail, origin).href,
  })
}

export function ownedHttpOpenFixtureFiles({ origin, nonce, callbackReceiptPath }) {
  const targets = ownedHttpOpenFollowupTargets(origin, nonce)
  assertCallbackReceiptPath(callbackReceiptPath)
  const callbackParent = dirname(callbackReceiptPath)
  const callbackRunRoot = dirname(callbackParent)
  const rootStat = lstatSync(callbackRunRoot)
  const parentStat = lstatSync(callbackParent)
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink())
  assert.ok(parentStat.isDirectory() && !parentStat.isSymbolicLink())
  if (typeof process.getuid === 'function') assert.equal(rootStat.uid, process.getuid())
  if (typeof process.getuid === 'function') assert.equal(parentStat.uid, process.getuid())
  assert.equal(rootStat.mode & 0o777, 0o700)
  assert.equal(parentStat.mode & 0o777, 0o700)
  assert.equal(realpathSync(callbackRunRoot), callbackRunRoot)
  assert.equal(realpathSync(callbackParent), callbackParent)
  const callbackParentIdentity = { dev: parentStat.dev, ino: parentStat.ino, rootDev: rootStat.dev, rootIno: rootStat.ino }
  assert.ok(receiptParentBindings.has(callbackReceiptPath) || receiptParentBindings.size < MAX_RECEIPT_PARENT_BINDINGS)
  const priorParent = receiptParentBindings.get(callbackReceiptPath)
  if (priorParent) assert.deepEqual(priorParent, callbackParentIdentity, 'receipt path cannot be rebound to another private profile')
  else receiptParentBindings.set(callbackReceiptPath, callbackParentIdentity)
  const manifest = {
    name: 'owned-http-open-proof',
    title: 'Owned HTTP Open Proof',
    commands: [{ name: 'show', title: 'Owned HTTP Open Proof', mode: 'view' }],
  }
  const source = `const React=require('react')
const {Detail,ActionPanel,OpenAction}=require('@raycast/api')
const fs=require('node:fs')
const pathApi=require('node:path')
const targets=${JSON.stringify(targets)}
const receiptPath=${JSON.stringify(callbackReceiptPath)}
const expectedParent=${JSON.stringify(callbackParentIdentity)}
const callbackRunRoot=pathApi.dirname(pathApi.dirname(receiptPath))
const callbackProfile=pathApi.dirname(receiptPath)
const receiptSchema=${JSON.stringify(RECEIPT_SCHEMA)}
const receiptMarker=${JSON.stringify(RECEIPT_MARKER)}
global.fetch=()=>{throw Error('Direct command networking is disabled')}
function recordLegacyCallback(original) {
  if(original!==targets.legacy) throw Error('Original legacy callback target changed')
  const pathPattern=new RegExp('^/private/tmp/tockteam-owned-http-open[.]noindex-[A-Za-z0-9]{6}/profile/legacy-callback[.]json$','u')
  if(!pathPattern.test(receiptPath)) throw Error('Legacy callback receipt path rejected')
  const currentRoot=fs.lstatSync(callbackRunRoot)
  const currentParent=fs.lstatSync(callbackProfile)
  if(!currentRoot.isDirectory()||currentRoot.isSymbolicLink()||currentRoot.dev!==expectedParent.rootDev||currentRoot.ino!==expectedParent.rootIno||currentRoot.uid!==process.getuid()||(currentRoot.mode&0o777)!==0o700||fs.realpathSync(callbackRunRoot)!==callbackRunRoot) throw Error('Legacy callback receipt root changed')
  if(!currentParent.isDirectory()||currentParent.isSymbolicLink()||currentParent.dev!==expectedParent.dev||currentParent.ino!==expectedParent.ino||currentParent.uid!==process.getuid()||(currentParent.mode&0o777)!==0o700||fs.realpathSync(callbackProfile)!==callbackProfile) throw Error('Legacy callback receipt parent changed')
  const bytes=Buffer.from(JSON.stringify({schema:receiptSchema,marker:receiptMarker,target:targets.legacy}))
  if(bytes.length>512) throw Error('Legacy callback receipt exceeds limit')
  const noFollow=fs.constants.O_NOFOLLOW
  if(!Number.isInteger(noFollow)) throw Error('No-follow file creation is unavailable')
  const fd=fs.openSync(receiptPath,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|noFollow,0o600)
  try {
    let offset=0
    while(offset<bytes.length) offset+=fs.writeSync(fd,bytes,offset,bytes.length-offset)
    fs.fsyncSync(fd)
  } finally { fs.closeSync(fd) }
}
exports.default=function OwnedHttpOpenProof() {
  const [state,setState]=React.useState({calls:[]})
  const legacyCallback=async original=> {
    if(original!==targets.legacy) throw Error('Original legacy callback target changed')
    recordLegacyCallback(original)
    setState(previous=>({calls:[...previous.calls,{kind:'legacy',target:original}]}))
  }
  const callbackOrder=state.calls.map(call=>call.kind).join(',')||'none'
  const legacyTarget=state.calls.find(call=>call.kind==='legacy')?.target||'Not Acknowledged'
  return React.createElement(Detail,{
    markdown:'# Owned HTTP Open Proof\\n\\nThe legacy callback marker is written only after the exact public callback target is acknowledged. The Detail link has no callback.',
    metadata:React.createElement(Detail.Metadata,null,
      React.createElement(Detail.Metadata.Label,{title:'Callback Order',text:callbackOrder}),
      React.createElement(Detail.Metadata.Label,{title:'Legacy Callback Target',text:legacyTarget}),
      React.createElement(Detail.Metadata.Label,{title:'Detail Link Target',text:targets.detail}),
      React.createElement(Detail.Metadata.Link,{title:'Owned Detail Receiver',text:'Open Owned Detail Receiver',target:targets.detail})),
    actions:React.createElement(ActionPanel,null,
      React.createElement(OpenAction,{title:'Open Legacy Route',target:targets.legacy,onOpen:legacyCallback}))
  })
}
`
  return Object.freeze({
    targets,
    files: new Map([
      ['package.json', Buffer.from(JSON.stringify(manifest))],
      ['show.js', Buffer.from(source)],
    ]),
  })
}

function assertExpectedTarget(expectedTarget) {
  assert.equal(typeof expectedTarget, 'string')
  const url = new URL(expectedTarget)
  assert.equal(url.protocol, 'http:')
  assert.equal(url.hostname, '127.0.0.1')
  assert.ok(Number.isInteger(Number(url.port)) && Number(url.port) >= 1 && Number(url.port) <= 65535)
  assert.equal(url.username, '')
  assert.equal(url.password, '')
  assert.equal(url.search, '')
  assert.equal(url.hash, '')
  assert.match(url.pathname, /^\/[a-f0-9]{48}\/legacy-open$/u)
  assert.equal(url.href, expectedTarget)
}

/** False only when absent; any present but untrusted or mismatched marker fails closed. */
export function readLegacyCallbackReceipt(path, expectedTarget) {
  assertCallbackReceiptPath(path)
  assertExpectedTarget(expectedTarget)

  const parent = dirname(path)
  const runRoot = dirname(parent)
  const rootStat = lstatSync(runRoot)
  const parentStat = lstatSync(parent)
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink(), 'callback receipt root must be a real directory')
  assert.ok(parentStat.isDirectory() && !parentStat.isSymbolicLink(), 'callback receipt parent must be a real directory')
  const expectedParent = receiptParentBindings.get(path)
  assert.ok(expectedParent, 'callback receipt path was not issued by this fixture instance')
  assert.equal(parentStat.dev, expectedParent.dev, 'callback receipt parent device changed')
  assert.equal(parentStat.ino, expectedParent.ino, 'callback receipt parent inode changed')
  assert.equal(rootStat.dev, expectedParent.rootDev, 'callback receipt root device changed')
  assert.equal(rootStat.ino, expectedParent.rootIno, 'callback receipt root inode changed')
  assert.equal(rootStat.mode & 0o777, 0o700, 'callback receipt root must be private')
  if (typeof process.getuid === 'function') assert.equal(parentStat.uid, process.getuid())
  if (typeof process.getuid === 'function') assert.equal(rootStat.uid, process.getuid())
  assert.equal(parentStat.mode & 0o777, 0o700, 'callback receipt parent must be private')
  assert.equal(realpathSync(runRoot), runRoot, 'callback receipt root must be canonical')
  assert.equal(realpathSync(parent), parent, 'callback receipt parent must be canonical')

  const expected = Buffer.from(JSON.stringify({ schema: RECEIPT_SCHEMA, marker: RECEIPT_MARKER, target: expectedTarget }))
  assert.ok(expected.length <= 512)

  let before
  try {
    before = lstatSync(path)
  } catch (error) {
    if (error?.code === 'ENOENT') return false
    throw error
  }
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'callback receipt must be a regular file')
  assert.equal(before.uid, typeof process.getuid === 'function' ? process.getuid() : before.uid)
  assert.equal(before.mode & 0o777, 0o600, 'callback receipt must be owner-only')
  assert.equal(before.nlink, 1, 'callback receipt must not be hard-linked')
  if (before.size < expected.length) throw Object.assign(new Error('Legacy callback receipt is still being written'), { code: 'ERR_CALLBACK_RECEIPT_INCOMPLETE' })
  assert.equal(before.size, expected.length, 'callback receipt size is out of bounds')

  const noFollow = constants.O_NOFOLLOW
  assert.ok(Number.isInteger(noFollow), 'no-follow file reads are unavailable')
  const fd = openSync(path, constants.O_RDONLY | noFollow)
  let bytes
  try {
    const after = fstatSync(fd)
    assert.ok(after.isFile())
    for (const key of ['dev', 'ino', 'uid', 'nlink']) assert.equal(after[key], before[key], `callback receipt ${key} changed`)
    assert.equal(after.mode & 0o777, 0o600)
    if (after.size !== before.size) {
      if (after.size <= expected.length) throw Object.assign(new Error('Legacy callback receipt is still being written'), { code: 'ERR_CALLBACK_RECEIPT_INCOMPLETE' })
      assert.equal(after.size, before.size, 'callback receipt changed while being read')
    }
    assert.equal(after.size, expected.length, 'callback receipt size changed')
    bytes = readFileSync(fd)
  } finally {
    closeSync(fd)
  }
  assert.ok(bytes.length <= 512)
  assert.equal(bytes.length, expected.length)
  assert.ok(timingSafeEqual(bytes, expected), 'callback receipt content does not match the fixed acknowledgement')
  return true
}

/** Validates the exact two-route outcome; no current-Open route is admitted. */
export function assertOwnedHttpOpenFollowupCompletion({ targets, legacyCallbackReceipt, receiver }) {
  assert.deepEqual(Object.keys(targets).sort(), ['detail', 'legacy'])
  assertExpectedTarget(targets.legacy)
  assert.equal(typeof targets.detail, 'string')
  const detail = new URL(targets.detail)
  assert.equal(detail.origin, new URL(targets.legacy).origin)
  assert.equal(detail.pathname, '/' + new URL(targets.legacy).pathname.split('/')[1] + '/detail-link')
  assert.equal(detail.search, '')
  assert.equal(detail.hash, '')
  assert.equal(detail.username, '')
  assert.equal(detail.password, '')
  assert.equal(detail.href, targets.detail)
  assert.equal(legacyCallbackReceipt, true, 'the exact legacy onOpen callback receipt is required')
  const expected = [
    { route: 'detail-link', target: targets.detail },
    { route: 'legacy-open', target: targets.legacy },
  ]
  assert.deepEqual(receiver.accepted.map(({ sequence, route, path, status }) => ({ sequence, route, path, status })), expected.map(({ route, target }, index) => ({
    sequence: index + 1, route, path: new URL(target).pathname, status: 200,
  })))
  assert.deepEqual(receiver.rejected, [])
  assert.equal(receiver.rejectedCount, 0)
  assert.equal(receiver.overflow, false)
  assert.equal(receiver.timedOut, false)
  assert.equal(receiver.closed, true)
  assert.equal(receiver.closeReason, 'all-routes-received')
  return Object.freeze({ routes: expected.map(({ route }) => route), callbackReceipt: true, acceptedCount: 2, closed: true })
}

/** Pure request ledger shared by the observer and inert tests. */
export function createOwnedHttpOpenFollowupLedger({ nonce, expectedHost }) {
  assertNonce(nonce)
  assert.equal(typeof expectedHost, 'string')
  assert.match(expectedHost, /^127\.0\.0\.1:[1-9][0-9]{0,4}$/u)
  assert.ok(Number(expectedHost.slice(expectedHost.indexOf(':') + 1)) <= 65535)
  const accepted = [], rejected = []
  let requestCount = 0, rejectedCount = 0, overflow = false, timedOut = false, closed = false, closeReason, closedAt
  const routeByPath = new Map([[`/${nonce}/detail-link`, 'detail-link'], [`/${nonce}/legacy-open`, 'legacy-open']])
  const receive = ({ method, host, path, at = new Date().toISOString() }) => {
    requestCount += 1
    if (requestCount > MAX_REQUESTS) {
      overflow = true
      return Object.freeze({ accepted: false, overflow: true })
    }
    const route = typeof path === 'string' ? routeByPath.get(path) : undefined
    const expectedRoute = ROUTES[accepted.length]
    const reason = host !== expectedHost ? 'host-mismatch'
      : method !== 'GET' ? 'method-not-get'
        : route === undefined ? 'unexpected-path'
          : accepted.some(record => record.route === route) ? 'duplicate-route'
            : route !== expectedRoute ? 'out-of-order-route' : undefined
    if (reason !== undefined) {
      rejectedCount += 1
      if (rejected.length < MAX_REJECTIONS) rejected.push({ sequence: requestCount, at, reason, route: route ?? 'unmatched' })
      return Object.freeze({ accepted: false, status: reason === 'method-not-get' ? 405 : reason === 'duplicate-route' ? 409 : 404, reason })
    }
    accepted.push({ sequence: requestCount, route, path, status: 200, at })
    return Object.freeze({ accepted: true, status: 200, route })
  }
  const close = (reason = 'owner-close') => {
    if (!closed) {
      closed = true
      closedAt = new Date().toISOString()
      closeReason = accepted.length === ROUTES.length && rejectedCount === 0 && !overflow && !timedOut
        ? 'all-routes-received' : reason
    }
    return snapshot()
  }
  const markTimedOut = () => { timedOut = true; return close('deadline') }
  const snapshot = () => Object.freeze({ schema: 'owned-http-open-followup-receiver/v1',
    accepted: accepted.map(record => ({ ...record })), rejected: rejected.map(record => ({ ...record })),
    rejectedCount, overflow, timedOut, closed, closeReason, closedAt })
  return Object.freeze({ receive, close, markTimedOut, snapshot, get complete() { return accepted.length === ROUTES.length && rejectedCount === 0 && !overflow && !timedOut } })
}

/** Starts no listener until called by the later approved host; accepts exactly legacy and Detail. */
export async function startOwnedHttpOpenFollowupObserver({ nonce = createOwnedHttpOpenNonce(), deadlineMs = 90_000, port } = {}) {
  assertNonce(nonce)
  assert.ok(Number.isInteger(deadlineMs) && deadlineMs >= 1_000 && deadlineMs <= MAX_DEADLINE_MS)
  if (port !== undefined) assert.ok(Number.isInteger(port) && port >= 1 && port <= 65535)

  let completionResolve, completionResult, expectedHost, closeObserver, closePromise, serverClosedAt
  const completion = new Promise(resolve => { completionResolve = resolve })
  let origin, ledger
  const server = createServer((request, response) => {
    const result = ledger.receive({ method: request.method, host: request.headers.host, path: request.url })
    if (result.overflow) {
      response.destroy()
      if (closeObserver) void closeObserver('request-limit').catch(() => {})
      return
    }
    if (!result.accepted) {
      response.writeHead(result.status, { 'content-type': 'text/plain; charset=utf-8', 'content-length': '0', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', connection: 'close' })
      response.end()
      return
    }
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': String(RECEIVER_HTML.length), 'cache-control': 'no-store, max-age=0', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; base-uri 'none'; form-action 'none'", connection: 'close' })
    response.end(RECEIVER_HTML)
    if (ledger.complete && !completionResult) {
      completionResult = Object.freeze({ complete: true, reason: 'all-routes-received' })
      completionResolve(completionResult)
    }
  })
  server.requestTimeout = 5_000
  server.headersTimeout = 5_000
  server.keepAliveTimeout = 1_000
  server.maxConnections = 3
  await new Promise((resolveListen, reject) => {
    server.once('error', reject)
    server.listen(port ?? 0, '127.0.0.1', () => { server.off('error', reject); resolveListen() })
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object' && address.address === '127.0.0.1')
  origin = `http://127.0.0.1:${address.port}`
  expectedHost = `127.0.0.1:${address.port}`
  const targets = ownedHttpOpenFollowupTargets(origin, nonce)
  ledger = createOwnedHttpOpenFollowupLedger({ nonce, expectedHost })
  const snapshot = () => {
    const receiver = ledger.snapshot()
    return Object.freeze({
      ...receiver,
      ledgerClosed: receiver.closed,
      ledgerClosedAt: receiver.closedAt,
      closed: serverClosedAt !== undefined,
      serverState: serverClosedAt !== undefined ? 'closed' : closePromise !== undefined ? 'closing' : 'active',
      serverClosedAt,
      origin,
      targets,
    })
  }
  const close = async (reason = 'owner-close') => {
    if (!closePromise) {
      const final = ledger.close(reason)
      if (!completionResult) {
        completionResult = Object.freeze({ complete: ledger.complete, reason: final.closeReason })
        completionResolve(completionResult)
      }
      closePromise = new Promise((resolveClose, reject) => {
        clearTimeout(timer)
        server.close(error => {
          if (error) { reject(error); return }
          serverClosedAt = new Date().toISOString()
          resolveClose()
        })
        server.closeAllConnections()
      })
    }
    await closePromise
    return snapshot()
  }
  closeObserver = close
  const timer = setTimeout(() => { ledger.markTimedOut(); void close('deadline').catch(() => {}) }, deadlineMs)
  return Object.freeze({ origin, nonce, targets, completion, snapshot, close })
}
