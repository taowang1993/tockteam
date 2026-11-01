import assert from 'node:assert/strict'
import fs from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { isAbsolute, join, relative, resolve } from 'node:path'
import test from 'node:test'

const witnessUrl = new URL('./saved-menu-fixture-mutation-witness.mjs', import.meta.url)
const normalizeImportLine = `import { normalizeReadonlyFilePath } from './saved-menu-readonly-file-url.mjs'`

function countExact(source, selected) {
  return source.split(selected).length - 1
}

function extractFunction(source, startAnchor, nextAnchor) {
  assert.equal(countExact(source, startAnchor), 1, `Expected one source anchor: ${startAnchor}`)
  assert.equal(countExact(source, nextAnchor), 1, `Expected one next-function anchor: ${nextAnchor}`)
  const start = source.indexOf(startAnchor)
  const end = source.indexOf(nextAnchor, start + startAnchor.length)
  assert.ok(end > start, `Function boundary order changed: ${startAnchor}`)
  return source.slice(start + 1, end)
}

function descriptorSnapshot(descriptors) {
  return [...descriptors.entries()]
    .map(([fd, record]) => [fd, { ...record, identity: record.identity ? { ...record.identity } : null }])
    .sort((left, right) => left[0] - right[0])
}

function captureOpen(open, state, label, receiver, path, flags, mode) {
  const nativeStart = state.nativeCalls.length
  const failureStart = state.failures.length
  const mutationStart = state.mutationCalls
  const normalizerStart = state.normalizerCalls
  let status = 'fulfilled', value, error
  try { value = open.call(receiver, path, flags, mode) }
  catch (reason) { status = 'rejected'; error = reason }
  return {
    label, status, value, error,
    nativeCalls: state.nativeCalls.slice(nativeStart),
    descriptors: descriptorSnapshot(state.descriptors),
    failureCalls: state.failures.length - failureStart,
    mutationCalls: state.mutationCalls - mutationStart,
    normalizerCalls: state.normalizerCalls - normalizerStart,
  }
}

function captureClose(close, state, label, receiver, fd) {
  const nativeStart = state.nativeCalls.length
  const failureStart = state.failures.length
  let status = 'fulfilled', value, error
  try { value = close.call(receiver, fd) }
  catch (reason) { status = 'rejected'; error = reason }
  return {
    label, status, value, error,
    nativeCalls: state.nativeCalls.slice(nativeStart),
    descriptors: descriptorSnapshot(state.descriptors),
    failureCalls: state.failures.length - failureStart,
  }
}

function captureRead(open, close, state, label, receiver, path, flags, mode) {
  const opened = captureOpen(open, state, label, receiver, path, flags, mode)
  const closed = opened.status === 'fulfilled'
    ? captureClose(close, state, label, receiver, opened.value)
    : null
  return { open: opened, close: closed }
}

function nativeFailureFor(state, path) {
  if (!state.missingErrors.has(path)) {
    const error = new Error('Synthetic ENOENT')
    error.code = 'ENOENT'
    state.missingErrors.set(path, error)
  }
  return state.missingErrors.get(path)
}

function makeNode(path, kind, dev, ino, mode, size) {
  return {
    path, kind,
    identity: { dev: String(dev), ino: String(ino), uid: '501', mode: String(mode),
      size: String(size), mtimeNs: String(1000 + ino), ctimeNs: String(2000 + ino) },
    children: new Set(),
  }
}

function makeFakePorts(root, fsConstants) {
  const modulePath = '/controlled-module/source.ts'
  const fixturePath = join(root, 'source.ts')
  const nodes = new Map([
    [root, makeNode(root, 'directory', 1, 70, 0o40700, 0)],
    [fixturePath, makeNode(fixturePath, 'file', 1, 71, 0o100600, 17)],
    [modulePath, makeNode(modulePath, 'file', 2, 72, 0o100600, 23)],
  ])
  const descriptors = new Map(), fdNodes = new Map(), missingErrors = new Map()
  const nativeCalls = [], failures = []
  let mutationCalls = 0, liveCalls = 0, nextFd = 71, failed = false, normalizerCallCount = 0
  const recordNative = (name, receiver, args, action) => {
    try {
      const result = action()
      nativeCalls.push({ name, receiver, args: [...args], result })
      return result
    } catch (error) {
      nativeCalls.push({ name, receiver, args: [...args], error })
      throw error
    }
  }
  const statFor = node => ({
    dev: node.identity.dev, ino: node.identity.ino, uid: node.identity.uid,
    mode: node.identity.mode, size: node.identity.size, mtimeNs: node.identity.mtimeNs, ctimeNs: node.identity.ctimeNs,
    isDirectory: () => node.kind === 'directory', isFile: () => node.kind === 'file', isSymbolicLink: () => false,
  })
  const native = {
    openSync(path, flags, mode) {
      return recordNative('openSync', this, [path, flags, mode], () => {
        const node = nodes.get(path)
        if (!node) throw nativeFailureFor(state, path)
        if (fdNodes.has(nextFd)) throw new Error('Synthetic descriptor number is already open')
        fdNodes.set(nextFd, node)
        return nextFd
      })
    },
    lstatSync(path) {
      return recordNative('lstatSync', this, [path], () => {
        const node = nodes.get(path)
        if (!node) throw nativeFailureFor(state, path)
        return statFor(node)
      })
    },
    fstatSync(fd, options) {
      return recordNative('fstatSync', this, [fd, options], () => {
        const node = fdNodes.get(fd)
        if (!node) throw new Error('Synthetic descriptor is not open')
        return statFor(node)
      })
    },
    closeSync(fd) {
      return recordNative('closeSync', this, [fd], () => {
        if (!fdNodes.has(fd)) throw new Error('Synthetic descriptor is not open')
        fdNodes.delete(fd)
        return undefined
      })
    },
  }
  const state = {
    nodes, descriptors, fdNodes, missingErrors, nativeCalls, failures,
    get mutationCalls() { return mutationCalls }, get liveCalls() { return liveCalls },
    get normalizerCalls() { return normalizerCallCount },
    countNormalizerCall() { normalizerCallCount++ },
    get failed() { return failed },
    get nextFd() { return nextFd },
  }
  const injected = {
    assert,
    fs: { constants: fsConstants },
    native: Object.freeze(native),
    root, nodes,
    writeFrames: [],
    mutation(callback) { mutationCalls++; return callback() },
    isAbsolute, resolve, relative,
    noEntry(path) {
      try { native.lstatSync(path); return false }
      catch (error) { if (error?.code === 'ENOENT') return true; throw error }
    },
    checkNode(node) { return nodes.get(node.path) === node ? node : undefined },
    resourceCount: () => descriptors.size,
    maxDescriptors: 128,
    descriptors,
    identity(stat) {
      return Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
        .map(key => [key, String(stat[key])]))
    },
    fail(error) { failed = true; failures.push(error); return error },
    live() { liveCalls++; return true },
  }
  return { state, injected, modulePath, fixturePath, root }
}

test('readonly file URL normalization preserves witnessed descriptor custody', { timeout: 10000 }, async t => {
  t.diagnostic('Evaluates only extracted witness functions with fake native ports; paths and FD 71 are data, with no filesystem mutation or hook installation.')
  const witnessPath = fileURLToPath(witnessUrl)
  const source = fs.readFileSync(witnessPath, 'utf8')
  const pathWithinSource = extractFunction(source, '\n  function pathWithin(path) {', '\n  function checkNode(node) {')
  const cookieSource = extractFunction(source, '\n  function cookie(fd, selected) {', '\n  function closeKnown(fd, receiver, args) {')
  const closeKnownSource = extractFunction(source, '\n  function closeKnown(fd, receiver, args) {', '\n  function contents(path, expectedBytes, expectedHash) {')
  const openSource = extractFunction(source, '\n  function open(path, flags, mode) {', '\n  function close(fd) {')
  const closeSource = extractFunction(source, '\n  function close(fd) {', '\n  function unlink(path) {')

  const helperImportCount = source.split(/\r?\n/).filter(line => line === normalizeImportLine).length
  assert.ok(helperImportCount === 0 || helperImportCount === 1, 'Optional normalizer import must be unique')
  let importedNormalizer
  if (helperImportCount === 1) {
    const helperUrl = new URL('./saved-menu-readonly-file-url.mjs', import.meta.url)
    const helper = await import(helperUrl.href)
    assert.equal(typeof helper.normalizeReadonlyFilePath, 'function')
    importedNormalizer = helper.normalizeReadonlyFilePath
  }

  const root = '/controlled-fixture'
  const controlled = makeFakePorts(root, fs.constants)
  const normalizerPort = importedNormalizer
    ? value => { controlled.state.countNormalizerCall(); return importedNormalizer(value) }
    : undefined
  const parts = controlled.injected
  const fixtureFunctions = new Function(
    'assert', 'fs', 'native', 'root', 'nodes', 'writeFrames', 'mutation', 'isAbsolute', 'resolve', 'relative',
    'noEntry', 'checkNode', 'resourceCount', 'maxDescriptors', 'descriptors', 'identity', 'fail', 'live',
    'normalizeReadonlyFilePath',
    `${pathWithinSource}\n${cookieSource}\n${closeKnownSource}\n${openSource}\n${closeSource}\nreturn { open, pathWithin, cookie, closeKnown, close };`,
  )(
    parts.assert, parts.fs, parts.native, parts.root, parts.nodes, parts.writeFrames, parts.mutation,
    parts.isAbsolute, parts.resolve, parts.relative, parts.noEntry, parts.checkNode,
    parts.resourceCount, parts.maxDescriptors, parts.descriptors, parts.identity, parts.fail, parts.live,
    normalizerPort,
  )
  const { open, close, pathWithin } = fixtureFunctions
  const state = controlled.state
  const receiver = Object.freeze({ marker: 'controlled-open-receiver' })
  const numericReadonlyFlags = fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK
  const moduleUrl = pathToFileURL(controlled.modulePath)
  const fixtureUrl = pathToFileURL(controlled.fixturePath)
  const positive = [
    captureRead(open, close, state, 'file-url-read', receiver, moduleUrl, 'r', 0o640),
    captureRead(open, close, state, 'file-url-readonly-numeric-flags', receiver,
      pathToFileURL(controlled.modulePath), numericReadonlyFlags, 0o650),
    captureRead(open, close, state, 'canonical-string-read', receiver, controlled.modulePath, 'r', 0o600),
    captureRead(open, close, state, 'fixture-file-url-read', receiver, fixtureUrl, 'r', 0o600),
  ]

  let ownHrefCalls = 0, coercionCalls = 0
  const poisonedUrl = pathToFileURL(controlled.modulePath)
  Object.defineProperties(poisonedUrl, {
    href: { configurable: true, get() { ownHrefCalls++; throw new Error('Own href getter must not run') } },
    toString: { configurable: true, value() { coercionCalls++; throw new Error('URL coercion must not run') } },
    [Symbol.toPrimitive]: { configurable: true, value() { coercionCalls++; throw new Error('URL primitive coercion must not run') } },
  })
  positive.push(captureRead(open, close, state, 'file-url-own-accessors', receiver, poisonedUrl, 'r', 0o600))

  const missingPath = join(root, 'missing.ts')
  const missingError = nativeFailureFor(state, missingPath)
  const failureCountBeforeMissing = state.failures.length
  const missing = captureOpen(open, state, 'missing-readonly-url', receiver, pathToFileURL(missingPath), 'r', 0o600)
  const failureCountAfterMissing = state.failures.length
  const failedAfterMissing = state.failed

  const normalizerBeforeWx = state.normalizerCalls
  const wxInside = captureOpen(open, state, 'wx-url-inside-fixture', receiver, pathToFileURL(controlled.fixturePath), 'wx', 0o600)
  const wxOutside = captureOpen(open, state, 'wx-url-outside-fixture', receiver,
    pathToFileURL('/controlled-outside/write.tmp'), 'wx', 0o600)
  const normalizerAfterWx = state.normalizerCalls

  let proxyTraps = 0
  const proxyUrl = new Proxy(pathToFileURL(controlled.modulePath), {
    get(target, key, receiverValue) {
      proxyTraps++
      if (key === 'href') throw new Error('Proxy href trap must not run')
      return Reflect.get(target, key, receiverValue)
    },
    getPrototypeOf() { proxyTraps++; throw new Error('Proxy prototype trap must not run') },
  })
  const plainUrlLike = { href: 'file:///controlled-module/source.ts' }
  const forgedUrl = Object.create(URL.prototype)
  class UrlSubclass extends URL {}
  const subclassUrl = new UrlSubclass('file:///controlled-module/source.ts')
  const bufferPath = Buffer.from('file:///controlled-module/source.ts')
  const nonFileUrl = new URL('https://example.invalid/source.ts')
  const queryUrl = pathToFileURL(controlled.modulePath); queryUrl.search = '?mode=1'
  const fragmentUrl = pathToFileURL(controlled.modulePath); fragmentUrl.hash = '#part'
  const encodedSlashUrl = new URL('file:///controlled-module/part%2Fleaf.ts')
  const invalidInputs = [
    ['proxy-with-traps', proxyUrl], ['plain-url-like', plainUrlLike], ['forged-url-prototype', forgedUrl],
    ['url-subclass', subclassUrl], ['buffer-path', bufferPath], ['non-file-url', nonFileUrl],
    ['url-query', queryUrl], ['url-fragment', fragmentUrl], ['encoded-slash', encodedSlashUrl],
  ].map(([label, path]) => captureOpen(open, state, label, receiver, path, 'r', 0o600))

  const invalidFlags = ['w', 'a', 'r+', 'w+', 'a+', fs.constants.O_WRONLY, fs.constants.O_RDWR,
    fs.constants.O_CREAT, fs.constants.O_TRUNC, fs.constants.O_APPEND,
    fs.constants.O_WRONLY | fs.constants.O_CREAT, fs.constants.O_RDWR | fs.constants.O_APPEND]
  const invalidFlagResults = invalidFlags.map((flags, index) => captureOpen(open, state,
    `readonly-mutating-flags-${index}`, receiver, pathToFileURL(controlled.modulePath), flags, 0o600))

  const finalFailureCount = state.failures.length
  const finalMutationCalls = state.mutationCalls
  const finalLiveCalls = state.liveCalls
  const finalDescriptorState = descriptorSnapshot(state.descriptors)
  const finalFdState = [...state.fdNodes.entries()].map(([fd, node]) => [fd, node.path]).sort((a, b) => a[0] - b[0])
  const finalNodePaths = [...state.nodes.keys()].sort()
  state.nodes.clear(); state.descriptors.clear(); state.fdNodes.clear(); state.missingErrors.clear()

  const firstReadonly = positive[0].open, firstError = firstReadonly.error
  t.diagnostic(JSON.stringify({
    event: 'controlled-readonly-url-outcome', helperImported: helperImportCount === 1,
    firstReadonlyUrlStatus: firstReadonly.status,
    firstReadonlyUrlError: firstError ? {
      name: typeof firstError.name === 'string' ? firstError.name : null,
      code: typeof firstError.code === 'string' ? firstError.code : null,
      message: typeof firstError.message === 'string' ? firstError.message.slice(0, 1024) : null,
      assertion: firstError instanceof assert.AssertionError,
      actualBoolean: typeof firstError.actual === 'boolean' ? firstError.actual : null,
      expectedBoolean: typeof firstError.expected === 'boolean' ? firstError.expected : null,
    } : null,
    firstNativeMethods: firstReadonly.nativeCalls.map(call => call.name),
    acceptedReadCases: positive.filter(selected => selected.open.status === 'fulfilled').length,
    expectedReadCases: positive.length, missingSameError: missing.error === missingError,
    wxNativeCalls: wxInside.nativeCalls.length + wxOutside.nativeCalls.length,
    invalidNativeCalls: [...invalidInputs, ...invalidFlagResults].reduce((sum, selected) => sum + selected.nativeCalls.length, 0),
    fakeNativeCloses: state.nativeCalls.filter(call => call.name === 'closeSync').length,
    proxyTraps, ownHrefCalls, coercionCalls,
    fakeDescriptorMapAfterClear: state.descriptors.size, fakeNativeDescriptorMapAfterClear: state.fdNodes.size,
    fakeNodeMapAfterClear: state.nodes.size, pathsAndDescriptorsAreDataOnly: true, fullGoalComplete: false,
  }))

  const nativeOpens = facts => facts.nativeCalls.filter(call => call.name === 'openSync')
  const nativeCloses = facts => facts.nativeCalls.filter(call => call.name === 'closeSync')
  const nativeCall = (facts, name) => facts.nativeCalls.find(call => call.name === name)
  for (const selected of positive) {
    assert.equal(selected.open.status, 'fulfilled', `${selected.open.label} should open`)
    assert.equal(selected.open.value, 71)
    const openCall = nativeCall(selected.open, 'openSync')
    assert.ok(openCall)
    assert.strictEqual(openCall.receiver, receiver)
    assert.deepEqual(openCall.args.slice(1), selected.open.label === 'file-url-readonly-numeric-flags'
      ? [numericReadonlyFlags, 0o650]
      : [selected.open.label === 'file-url-read' ? 'r' : 'r', selected.open.label === 'file-url-read' ? 0o640 : 0o600])
    const expectedPath = selected.open.label === 'fixture-file-url-read' ? controlled.fixturePath : controlled.modulePath
    assert.equal(openCall.args[0], expectedPath, 'Native open must receive the canonical string path')
    assert.deepEqual(selected.open.descriptors, [[71, {
      path: expectedPath,
      identity: selected.open.label === 'fixture-file-url-read'
        ? { ...controlled.injected.identity({ dev: '1', ino: '71', uid: '501', mode: '33152', size: '17', mtimeNs: '1071', ctimeNs: '2071' }) }
        : { ...controlled.injected.identity({ dev: '2', ino: '72', uid: '501', mode: '33152', size: '23', mtimeNs: '1072', ctimeNs: '2072' }) },
      writable: false,
    }]])
    assert.equal(selected.open.failureCalls, 0)
    assert.equal(selected.open.mutationCalls, 0)
    assert.equal(selected.close.status, 'fulfilled')
    assert.equal(selected.close.value, undefined)
    assert.deepEqual(selected.close.descriptors, [])
    assert.deepEqual(selected.close.nativeCalls.map(call => call.name), ['fstatSync', 'closeSync'])
    const fstatCall = nativeCall(selected.close, 'fstatSync')
    const closeCall = nativeCall(selected.close, 'closeSync')
    assert.deepEqual(fstatCall.args, [71, { bigint: true }])
    assert.strictEqual(closeCall.receiver, receiver)
    assert.deepEqual(closeCall.args, [71])
    assert.equal(nativeCloses(selected.close).length, 1)
  }
  assert.equal(ownHrefCalls, 0)
  assert.equal(coercionCalls, 0)
  assert.equal(missing.status, 'rejected')
  assert.strictEqual(missing.error, missingError)
  assert.equal(missing.failureCalls, 0)
  assert.equal(failureCountAfterMissing, failureCountBeforeMissing)
  assert.equal(failedAfterMissing, false, 'Missing readonly URL must not mark the witness failed')
  assert.deepEqual(missing.nativeCalls.filter(call => call.name === 'openSync').map(call => call.args), [[missingPath, 'r', 0o600]])
  assert.deepEqual(missing.nativeCalls.filter(call => call.name === 'lstatSync').map(call => call.args), [[missingPath]])
  assert.equal(wxInside.status, 'rejected'); assert.ok(wxInside.error instanceof assert.AssertionError)
  assert.equal(wxOutside.status, 'rejected'); assert.ok(wxOutside.error instanceof assert.AssertionError)
  assert.equal(wxInside.mutationCalls, 1); assert.equal(wxOutside.mutationCalls, 1)
  assert.equal(wxInside.normalizerCalls, 0); assert.equal(wxOutside.normalizerCalls, 0)
  assert.equal(normalizerAfterWx, normalizerBeforeWx)
  assert.equal(wxInside.nativeCalls.length, 0); assert.equal(wxOutside.nativeCalls.length, 0)
  assert.equal(nativeOpens(wxInside).length + nativeOpens(wxOutside).length, 0)
  assert.equal(nativeCloses(wxInside).length + nativeCloses(wxOutside).length, 0)
  for (const rejected of [...invalidInputs, ...invalidFlagResults]) {
    assert.equal(rejected.status, 'rejected', `${rejected.label} must be rejected`)
    assert.equal(rejected.nativeCalls.length, 0, `${rejected.label} must not reach a fake native method`)
    assert.equal(nativeOpens(rejected).length, 0, `${rejected.label} must not reach native open`)
    assert.equal(nativeCloses(rejected).length, 0, `${rejected.label} must not reach native close`)
    assert.deepEqual(rejected.descriptors, [], `${rejected.label} must not register a descriptor`)
  }
  assert.equal(proxyTraps, 0, 'Proxy getters and prototype traps must not run')
  assert.equal(finalFailureCount > 0, true)
  assert.equal(finalMutationCalls, 2)
  assert.ok(finalLiveCalls >= positive.length)
  assert.deepEqual(finalDescriptorState, [])
  assert.deepEqual(finalFdState, [])
  assert.deepEqual(finalNodePaths, [controlled.modulePath, controlled.fixturePath, controlled.root].sort())
  assert.deepEqual(descriptorSnapshot(state.descriptors), [])
  assert.deepEqual([...state.nodes.keys()], [])
  assert.deepEqual([...state.fdNodes.keys()], [])
})
