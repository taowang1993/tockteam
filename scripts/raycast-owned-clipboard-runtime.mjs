import assert from 'node:assert/strict'
import { join } from 'node:path'
import {
  OWNED_CLIPBOARD_DOCUMENT_BASENAME,
  OWNED_CLIPBOARD_FINAL_TEXT,
  OWNED_CLIPBOARD_IMAGE_BASENAME,
  OWNED_CLIPBOARD_PROOF_CASES,
  OWNED_CLIPBOARD_PROOF_STARTUP_ARGUMENT,
} from './raycast-owned-clipboard-proof-scene.mjs'

const extensionId = 'owned-clipboard-proof'
const currentText = 'Owned Current Action Clipboard Text'
const legacyText = 'Owned Legacy Action Clipboard Text'
const richText = 'Owned Rich Clipboard Text'
const richHtml = '<p>Owned <strong>Rich Clipboard Text</strong></p>'
const expectedRequests = Object.freeze([
  Object.freeze({ id: 'current-action-copy', kind: 'copy', text: currentText }),
  Object.freeze({ id: 'legacy-action-copy', kind: 'copy', text: legacyText }),
  Object.freeze({ id: 'direct-number-copy', kind: 'clipboard', clipboard: Object.freeze({ kind: 'copy', content: Object.freeze({ text: '42' }), concealed: false }) }),
  Object.freeze({ id: 'rich-text-copy', kind: 'clipboard', clipboard: Object.freeze({ kind: 'copy', content: Object.freeze({ text: richText, html: richHtml }), concealed: true }) }),
  Object.freeze({ id: 'owned-text-file-copy', kind: 'clipboard', file: OWNED_CLIPBOARD_DOCUMENT_BASENAME }),
  Object.freeze({ id: 'owned-image-file-copy', kind: 'clipboard', file: OWNED_CLIPBOARD_IMAGE_BASENAME }),
  Object.freeze({ id: 'clipboard-clear', kind: 'clipboard', clipboard: Object.freeze({ kind: 'clear' }) }),
  Object.freeze({ id: 'final-text-copy', kind: 'copy', text: OWNED_CLIPBOARD_FINAL_TEXT }),
])
const maxIdentityLength = 128
const profileUserDataPattern = /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u

function boundedId(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= maxIdentityLength && !/[\u0000-\u001f\u007f]/u.test(value)
}

/** Passively observes the one owned extension child. No payload or error text leaves this function. */
export function observeOwnedClipboard(childPid, expectedUserData) {
  const extensionId = 'owned-clipboard-proof'
  const startupArgument = '--tockteam-launcher-owned-clipboard-proof'
  const maxRecords = 8
  const maxIdentityLength = 128
  const maxChunkBytes = 262144
  const maxPendingBytes = 262144
  const maxTotalBytes = 2 * 1024 * 1024
  const userDataPattern = /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u
  const documentBasename = 'clipboard-document.txt'
  const imageBasename = 'clipboard-image.png'
  const currentText = 'Owned Current Action Clipboard Text'
  const legacyText = 'Owned Legacy Action Clipboard Text'
  const richText = 'Owned Rich Clipboard Text'
  const richHtml = '<p>Owned <strong>Rich Clipboard Text</strong></p>'
  const finalText = 'TockLauncher Clipboard Check Complete'
  const expected = [
    { id: 'current-action-copy', kind: 'copy', text: currentText },
    { id: 'legacy-action-copy', kind: 'copy', text: legacyText },
    { id: 'direct-number-copy', kind: 'clipboard', clipboard: { kind: 'copy', content: { text: '42' }, concealed: false } },
    { id: 'rich-text-copy', kind: 'clipboard', clipboard: { kind: 'copy', content: { text: richText, html: richHtml }, concealed: true } },
    { id: 'owned-text-file-copy', kind: 'clipboard', file: documentBasename },
    { id: 'owned-image-file-copy', kind: 'clipboard', file: imageBasename },
    { id: 'clipboard-clear', kind: 'clipboard', clipboard: { kind: 'clear' } },
    { id: 'final-text-copy', kind: 'copy', text: finalText },
  ]
  const boundedId = value => typeof value === 'string' && value.length > 0 && value.length <= maxIdentityLength && !/[\u0000-\u001f\u007f]/u.test(value)
  const sameKeys = (value, keys) => value && typeof value === 'object' && !Array.isArray(value) && Object.keys(value).sort().join(',') === keys
  const safeAssetPath = (value, basename) => {
    if (typeof value !== 'string' || value.length > 4096 || !expectedUserData || !userDataPattern.test(expectedUserData)) return false
    const prefix = `${expectedUserData}/tmp/tockteam-user-raycast-`
    if (!value.startsWith(prefix)) return false
    const suffix = value.slice(prefix.length)
    const session = /^[A-Za-z0-9]+\/source\/assets\//u.exec(suffix)
    return Boolean(session && suffix.slice(session[0].length) === basename)
  }
  const requestPayloadMatches = (frame, expectedRequest) => {
    if (frame.kind !== expectedRequest.kind) return { matched: false }
    if (expectedRequest.kind === 'copy') {
      if (!sameKeys(frame, 'eventId,extensionId,kind,requestId,revision,sessionId,text,type')) return { matched: false }
      return { matched: frame.text === expectedRequest.text }
    }
    if (!sameKeys(frame, 'clipboard,eventId,extensionId,kind,requestId,revision,sessionId,type')) return { matched: false }
    const clipboard = frame.clipboard
    if (expectedRequest.file) {
      if (!sameKeys(clipboard, 'concealed,content,kind') || clipboard.kind !== 'copy' || clipboard.concealed !== false
        || !sameKeys(clipboard.content, 'file') || !safeAssetPath(clipboard.content.file, expectedRequest.file)) return { matched: false }
      return { matched: true, targetPath: clipboard.content.file }
    }
    if (expectedRequest.clipboard?.kind === 'clear') return { matched: sameKeys(clipboard, 'kind') && clipboard.kind === 'clear' }
    if (!sameKeys(clipboard, 'concealed,content,kind') || clipboard.kind !== 'copy' || clipboard.concealed !== expectedRequest.clipboard?.concealed) return { matched: false }
    const content = expectedRequest.clipboard?.content
    if (!content || !sameKeys(clipboard.content, Object.keys(content).sort().join(','))) return { matched: false }
    return { matched: Object.keys(content).every(key => clipboard.content[key] === content[key]) }
  }
  const processValue = process
  if (processValue.argv.filter(argument => argument === startupArgument).length !== 1) throw Error('Clipboard observer requires the owned proof startup argument')
  if (expectedUserData !== undefined && !userDataPattern.test(expectedUserData)) throw Error('Clipboard observer requires the prepared private user-data root')
  const stateKey = Symbol.for('tockteam.private-owned-clipboard-observations')
  let state = processValue[stateKey]
  if (childPid === undefined) {
    if (!state) return { succeeded: true, pid: processValue.pid, executable: processValue.execPath, childPid: null,
      requests: [], replies: [], outcomes: [], invalidRequestCount: 0, invalidReplyCount: 0,
      invalidOutcomeCount: 0, invalidFrameCount: 0, overflow: false }
    if (expectedUserData !== undefined && state.expectedUserData !== expectedUserData) throw Error('Clipboard observer root changed')
    return {
      succeeded: true,
      pid: processValue.pid,
      executable: processValue.execPath,
      childPid: state.childPid,
      requests: state.requests.map(record => ({ ...record })),
      replies: state.replies.map(record => ({ ...record })),
      outcomes: state.outcomes.map(record => ({ ...record })),
      invalidRequestCount: state.invalidRequestCount,
      invalidReplyCount: state.invalidReplyCount,
      invalidOutcomeCount: state.invalidOutcomeCount,
      invalidFrameCount: state.invalidFrameCount,
      overflow: state.overflow,
    }
  }
  if (!Number.isSafeInteger(childPid) || childPid <= 0 || state) throw Error('Clipboard observer owner is invalid or already armed')
  if (!expectedUserData || !userDataPattern.test(expectedUserData)) throw Error('Clipboard observer requires the prepared private user-data root')
  const { ChildProcess } = processValue.getBuiltinModule('child_process')
  const childPrefix = `${expectedUserData}/tmp/tockteam-user-raycast-`
  const children = processValue._getActiveHandles().filter(handle => handle instanceof ChildProcess && handle.pid === childPid
    && handle.spawnargs.some(path => {
      if (typeof path !== 'string' || !path.startsWith(childPrefix)) return false
      return /^[A-Za-z0-9]+\/child\.mjs$/u.test(path.slice(childPrefix.length))
    }))
  if (children.length !== 1 || !children[0].stdin?.writable || !children[0].stdout) throw Error('Original clipboard proof child is unavailable')
  const child = children[0]
  state = processValue[stateKey] = {
    childPid,
    expectedUserData,
    requests: [],
    replies: [],
    outcomes: [],
    invalidRequestCount: 0,
    invalidReplyCount: 0,
    invalidOutcomeCount: 0,
    invalidFrameCount: 0,
    overflow: false,
    totalBytes: 0,
  }
  const input = child.stdin
  const write = input.write
  input.write = function (chunk, ...args) {
    const result = Reflect.apply(write, this, [chunk, ...args])
    try {
      if (typeof chunk !== 'string' || chunk.length > 4096 || !chunk.startsWith('{"type":"native-result",') || state.replies.length >= maxRecords) return result
      const frame = JSON.parse(chunk)
      const successKeys = 'eventId,requestId,revision,succeeded,type'
      const failureKeys = 'eventId,message,requestId,revision,succeeded,type'
      const keysValid = frame.succeeded === true ? sameKeys(frame, successKeys)
        : frame.succeeded === false && sameKeys(frame, failureKeys) && typeof frame.message === 'string' && frame.message.length <= 512
      const request = state.requests.find(record => record.requestId === frame.requestId)
      if (!keysValid || !request || frame.eventId !== request.eventId || frame.revision !== request.revision
        || !Number.isSafeInteger(frame.revision) || frame.revision < 0 || !boundedId(frame.requestId) || !boundedId(frame.eventId)) {
        state.invalidReplyCount = Math.min(maxRecords, state.invalidReplyCount + 1)
        return result
      }
      if (state.replies.some(record => record.requestId === frame.requestId)) {
        state.invalidReplyCount = Math.min(maxRecords, state.invalidReplyCount + 1)
        return result
      }
      state.replies.push({ requestId: frame.requestId, eventId: frame.eventId, revision: frame.revision,
        succeeded: frame.succeeded, messageEmpty: frame.succeeded ? true : frame.message.length === 0 })
    } catch {
      state.invalidReplyCount = Math.min(maxRecords, state.invalidReplyCount + 1)
    }
    return result
  }
  let pending = ''
  child.stdout.on('data', chunk => {
    try {
      if (state.overflow) return
      const byteLength = typeof chunk === 'string' ? Buffer.byteLength(chunk) : Buffer.isBuffer(chunk) ? chunk.length : 0
      state.totalBytes += byteLength
      if (!byteLength || byteLength > maxChunkBytes || state.totalBytes > maxTotalBytes || Buffer.byteLength(pending) + byteLength > maxPendingBytes) {
        state.overflow = true; pending = ''; return
      }
      const text = typeof chunk === 'string' ? chunk : Buffer.isBuffer(chunk) ? chunk.toString('utf8') : ''
      pending += text
      const lines = pending.split('\n')
      pending = lines.pop()
      for (const line of lines) {
        if (Buffer.byteLength(line) > 200000) { state.overflow = true; pending = ''; return }
        if (!line.startsWith('{"type":')) continue
        let frame
        try { frame = JSON.parse(line) } catch { state.invalidFrameCount = Math.min(32, state.invalidFrameCount + 1); continue }
        if (frame.extensionId !== extensionId) continue
        if (frame.type === 'native') {
          if (state.requests.length >= maxRecords) { state.invalidRequestCount = Math.min(maxRecords, state.invalidRequestCount + 1); continue }
          const expectedRequest = expected[state.requests.length]
          const identifiersValid = boundedId(frame.sessionId) && boundedId(frame.eventId) && boundedId(frame.requestId)
            && Number.isSafeInteger(frame.revision) && frame.revision >= 0
          if (!expectedRequest || !identifiersValid || !['copy', 'clipboard'].includes(frame.kind)) {
            state.invalidRequestCount = Math.min(maxRecords, state.invalidRequestCount + 1); continue
          }
          const payload = requestPayloadMatches(frame, expectedRequest)
          state.requests.push({ stepId: expectedRequest.id, kind: frame.kind, sessionId: frame.sessionId, revision: frame.revision,
            eventId: frame.eventId, requestId: frame.requestId, matchesExpected: payload.matched,
            ...(payload.targetPath ? { targetPath: payload.targetPath } : {}) })
          if (!payload.matched) state.invalidRequestCount = Math.min(maxRecords, state.invalidRequestCount + 1)
        } else if (frame.type === 'outcome') {
          if (state.outcomes.length >= maxRecords) { state.invalidOutcomeCount = Math.min(maxRecords, state.invalidOutcomeCount + 1); continue }
          const keys = Object.keys(frame).sort().join(',')
          const validKeys = keys === 'eventId,extensionId,message,revision,sessionId,succeeded,type'
            || keys === 'eventId,extensionId,feedbackPending,message,revision,sessionId,succeeded,type' && frame.feedbackPending === true
          if (!validKeys || !boundedId(frame.sessionId) || !boundedId(frame.eventId) || !Number.isSafeInteger(frame.revision) || frame.revision < 0
            || typeof frame.succeeded !== 'boolean' || typeof frame.message !== 'string' || frame.message.length > 512) {
            state.invalidOutcomeCount = Math.min(maxRecords, state.invalidOutcomeCount + 1); continue
          }
          state.outcomes.push({ sessionId: frame.sessionId, revision: frame.revision, eventId: frame.eventId,
            succeeded: frame.succeeded, messageEmpty: frame.message.length === 0 })
        }
      }
    } catch {
      state.invalidFrameCount = Math.min(32, state.invalidFrameCount + 1)
    }
  })
  return {
    succeeded: true,
    pid: processValue.pid,
    executable: processValue.execPath,
    childPid: state.childPid,
    requests: [],
    replies: [],
    outcomes: [],
    invalidRequestCount: 0,
    invalidReplyCount: 0,
    invalidOutcomeCount: 0,
    invalidFrameCount: 0,
    overflow: false,
  }
}

async function waitForValue(read, predicate, signal, message, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs
  while (true) {
    signal.throwIfAborted()
    const value = await read()
    if (predicate(value)) return value
    if (Date.now() >= deadline) throw Error(message)
    await new Promise(resolve => setTimeout(resolve, 25))
  }
}

function assertSafeRequestSet(observation, fixtures, index) {
  assert.equal(observation.succeeded, true)
  assert.ok(Number.isSafeInteger(observation.childPid) && observation.childPid > 0)
  assert.equal(observation.overflow, false)
  assert.equal(observation.invalidFrameCount, 0)
  assert.equal(observation.invalidRequestCount, 0)
  assert.equal(observation.invalidReplyCount, 0)
  assert.equal(observation.invalidOutcomeCount, 0)
  assert.equal(observation.requests.length, index)
  assert.equal(observation.replies.length, index)
  assert.equal(observation.outcomes.length, index)
  const userDataPrefix = join(fixtures.userData, 'tmp') + '/tockteam-user-raycast-'
  for (const request of observation.requests) {
    assert.equal(request.matchesExpected, true)
    if (request.targetPath) {
      assert.ok(request.targetPath.startsWith(userDataPrefix))
      assert.match(request.targetPath.slice(userDataPrefix.length), /^[A-Za-z0-9]+\/source\/assets\/(?:clipboard-document\.txt|clipboard-image\.png)$/u)
    }
  }
  return observation
}

export async function runOwnedClipboardProof(page, { fixtures, phase, shot, activeChildren, evaluateMain, signal }) {
  assert.match(fixtures.userData, profileUserDataPattern)
  assert.equal(OWNED_CLIPBOARD_PROOF_CASES.length, expectedRequests.length)
  assert.deepEqual(OWNED_CLIPBOARD_PROOF_CASES.map(item => item.id), expectedRequests.map(item => item.id))
  assert.deepEqual(activeChildren(), [])
  const installBefore = fixtures.install.status()
  assert.equal(installBefore.digest, fixtures.identity.digest)
  assert.equal(installBefore.enabled, true)
  const search = page.locator('#launcher-search')
  await search.fill('Show Clipboard Proof')
  await page.locator('[data-result-id="user-raycast:legacy:show"][aria-selected="true"]').waitFor({ state: 'visible' })
  await search.press('Enter')
  await page.getByText('Clipboard Proof Ready', { exact: true }).waitFor({ state: 'visible' })
  assert.equal(activeChildren().length, 1)
  const originalChild = activeChildren()[0]
  const childPid = Number(originalChild.split(':')[0])
  assert.ok(Number.isSafeInteger(childPid) && childPid > 0)
  const armed = await evaluateMain(observeOwnedClipboard, [childPid, fixtures.userData], 'owned-clipboard-arm')
  assert.equal(armed.succeeded, true)
  assert.equal(armed.childPid, childPid)
  phase('owned-clipboard-ready')
  await shot('owned-clipboard-ready-dark.png')
  const steps = []
  const assetRoots = new Set()
  const requestIds = new Set()
  const eventIds = new Set()
  let sessionId
  for (const [index, item] of OWNED_CLIPBOARD_PROOF_CASES.entries()) {
    signal.throwIfAborted()
    assert.deepEqual(activeChildren(), [originalChild])
    phase('owned-clipboard-' + item.id)
    const row = page.locator(`[data-item-id="${item.id}"]`)
    await row.click()
    await page.locator(`[data-item-id="${item.id}"][aria-selected="true"]`).waitFor({ state: 'visible' })
    await page.getByText(item.readyStatus, { exact: true }).waitFor({ state: 'visible' })
    await page.getByRole('button', { name: 'Actions', exact: true }).click()
    await page.getByRole('dialog', { name: 'Extension Actions', exact: true })
      .getByRole('option', { name: item.actionTitle, exact: true }).click()
    await page.getByText(item.successStatus, { exact: true }).waitFor({ state: 'visible' })
    const observation = await waitForValue(
      () => evaluateMain(observeOwnedClipboard, [], 'owned-clipboard-read-' + (index + 1)),
      value => value.requests.length >= index + 1 && value.replies.length >= index + 1 && value.outcomes.length >= index + 1
        || value.invalidRequestCount > 0 || value.invalidOutcomeCount > 0 || value.invalidReplyCount > 0,
      signal,
      'Owned clipboard pipe observation did not advance',
    )
    assertSafeRequestSet(observation, fixtures, index + 1)
    assert.equal(observation.childPid, childPid)
    const expected = expectedRequests[index]
    const request = observation.requests[index]
    const reply = observation.replies[index]
    const outcome = observation.outcomes[index]
    assert.equal(request.stepId, item.id)
    assert.equal(request.kind, expected.kind)
    assert.ok(boundedId(request.sessionId) && boundedId(request.eventId) && boundedId(request.requestId))
    assert.ok(Number.isSafeInteger(request.revision) && request.revision >= 0)
    assert.equal(reply.requestId, request.requestId)
    assert.equal(reply.eventId, request.eventId)
    assert.equal(reply.revision, request.revision)
    assert.equal(reply.succeeded, true)
    assert.equal(reply.messageEmpty, true)
    assert.equal(outcome.sessionId, request.sessionId)
    assert.equal(outcome.eventId, request.eventId)
    assert.equal(outcome.revision, request.revision)
    assert.equal(outcome.succeeded, true)
    assert.equal(outcome.messageEmpty, true)
    if (sessionId === undefined) sessionId = request.sessionId
    assert.equal(request.sessionId, sessionId)
    assert.equal(requestIds.has(request.requestId), false)
    assert.equal(eventIds.has(request.eventId), false)
    requestIds.add(request.requestId)
    eventIds.add(request.eventId)
    if (expected.file) {
      assert.ok(request.targetPath)
      assert.ok(request.targetPath.startsWith(join(fixtures.userData, 'tmp') + '/tockteam-user-raycast-'))
      assert.ok(request.targetPath.endsWith('/source/assets/' + expected.file))
      assetRoots.add(request.targetPath.slice(0, request.targetPath.lastIndexOf('/')))
    } else assert.equal(request.targetPath, undefined)
    steps.push({
      caseId: item.id,
      actionTitle: item.actionTitle,
      successStatus: item.successStatus,
      request: { stepId: request.stepId, kind: request.kind, sessionId: request.sessionId, revision: request.revision,
        eventId: request.eventId, requestId: request.requestId, matchesExpected: request.matchesExpected,
        ...(request.targetPath ? { targetPath: request.targetPath } : {}) },
      reply: { requestId: reply.requestId, eventId: reply.eventId, revision: reply.revision, succeeded: reply.succeeded, messageEmpty: reply.messageEmpty },
      outcome: { sessionId: outcome.sessionId, eventId: outcome.eventId, revision: outcome.revision,
        succeeded: outcome.succeeded, messageEmpty: outcome.messageEmpty },
    })
  }
  assert.equal(requestIds.size, expectedRequests.length)
  assert.equal(eventIds.size, expectedRequests.length)
  assert.equal(assetRoots.size, 1)
  assert.equal(steps.filter(step => step.request.targetPath?.endsWith('/' + OWNED_CLIPBOARD_DOCUMENT_BASENAME)).length, 1)
  assert.equal(steps.filter(step => step.request.targetPath?.endsWith('/' + OWNED_CLIPBOARD_IMAGE_BASENAME)).length, 1)
  await page.getByText('TockLauncher Clipboard Check Complete', { exact: true }).waitFor({ state: 'visible' })
  phase('owned-clipboard-completed')
  await shot('owned-clipboard-completed-dark.png')
  await page.getByRole('button', { name: 'Back to Search', exact: true }).click()
  await waitForValue(() => activeChildren(), value => value.length === 0, signal, 'Clipboard proof child did not retire')
  const installAfter = fixtures.install.status()
  assert.equal(installAfter.digest, installBefore.digest)
  assert.equal(installAfter.enabled, installBefore.enabled)
  assert.equal(installAfter.digest, fixtures.identity.digest)
  assert.equal(installAfter.enabled, true)
  return {
    steps,
    children: [originalChild],
    oneOriginalSession: true,
    nativeRequestsAndAcksObserved: true,
    sdkReadbackStatusesPassed: true,
    clipboardValuesRecorded: false,
    clipboardReadValuesRecorded: false,
    imagePixelProof: false,
    independentOsClipboardObservation: false,
    wholeGoalComplete: false,
  }
}
