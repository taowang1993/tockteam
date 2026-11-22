import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'

const prefix = 'APPROVE KEYBOARD SESSION '
const maximumBytes = 128

/** Wait on this runner's stdin until the immutable proof lease ends. */
export function waitForKeyboardSessionConsent({ input = process.stdin, output = process.stdout, signal, deadlineAt,
  now = Date.now, nonce = randomBytes(16).toString('hex'), schedule = setTimeout, unschedule = clearTimeout } = {}) {
  assert.ok(input && typeof input.on === 'function' && typeof input.once === 'function' && typeof input.removeListener === 'function'
    && typeof input.pause === 'function' && typeof input.resume === 'function', 'Keyboard-session stdin is unavailable')
  assert.ok(output && typeof output.write === 'function', 'Keyboard-session approval output is unavailable')
  assert.match(nonce, /^[a-f0-9]{32}$/u)
  assert.ok(Number.isSafeInteger(deadlineAt) && deadlineAt > now(), 'Keyboard-session proof deadline has expired')
  if (input.readableEnded === true || input.destroyed === true) throw Error('Keyboard-session approval input is already closed')
  signal?.throwIfAborted()
  const expected = prefix + nonce
  const challengeSha256 = createHash('sha256').update(nonce).digest('hex')
  return new Promise((resolve, reject) => {
    let timer, buffer = '', settled = false
    const cleanup = () => {
      if (timer !== undefined) unschedule(timer)
      input.removeListener('data', onData)
      input.removeListener('end', onEnd)
      input.removeListener('close', onEnd)
      input.removeListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
      input.pause()
    }
    const finish = error => {
      if (settled) return
      settled = true
      cleanup()
      error ? reject(error) : resolve(Object.freeze({ approved: true, challengeSha256, acceptedAt: now() }))
    }
    const onData = chunk => {
      if (now() >= deadlineAt) { finish(Error('Keyboard-session approval deadline expired')); return }
      let text
      try { text = typeof chunk === 'string' ? chunk : Buffer.from(chunk).toString('utf8') }
      catch { finish(Error('Keyboard-session approval input was invalid')); return }
      buffer += text
      if (Buffer.byteLength(buffer) > maximumBytes) { finish(Error('Keyboard-session approval input exceeded its bound')); return }
      const newline = buffer.indexOf('\n')
      if (newline < 0) return
      const line = buffer.slice(0, newline).replace(/\r$/u, '')
      if (buffer.slice(newline + 1).length !== 0 || line !== expected) {
        finish(Error('Keyboard-session approval did not match this run'))
        return
      }
      finish()
    }
    const onEnd = () => finish(Error('Keyboard-session approval input closed'))
    const onError = () => finish(Error('Keyboard-session approval input failed'))
    const onAbort = () => finish(signal?.reason instanceof Error ? signal.reason : Error('Keyboard-session approval canceled'))
    const remainingMs = deadlineAt - now()
    input.pause()
    input.on('data', onData)
    input.once('end', onEnd)
    input.once('close', onEnd)
    input.once('error', onError)
    signal?.addEventListener('abort', onAbort, { once: true })
    timer = schedule(() => finish(Error('Keyboard-session approval deadline expired')), remainingMs)
    try {
      output.write(JSON.stringify({ phase: 'keyboard-session-ready-for-operator-approval', nonce,
        expiresAt: deadlineAt, remainingMs, appSpawned: false }) + '\n')
    } catch {
      finish(Error('Keyboard-session readiness could not be reported'))
      return
    }
    try { input.resume() }
    catch { finish(Error('Keyboard-session approval input could not be resumed')) }
  })
}

/** Keep both approval paths on one first start call; the fixture is already prepared. */
export async function startKeyboardSessionWithApproval({ mode, fixtures, verify, waitForApproval, start, signal } = {}) {
  assert.ok(fixtures && typeof fixtures === 'object', 'Prepared Keyboard session fixture is unavailable')
  assert.equal(typeof start, 'function')
  assert.ok(mode === 'upfront-approved' || mode === 'stage-and-wait', 'Invalid Keyboard session approval path')
  let approval
  if (mode === 'stage-and-wait') {
    assert.equal(typeof verify, 'function')
    assert.equal(typeof waitForApproval, 'function')
    approval = await waitForApproval(signal)
    signal?.throwIfAborted()
    assert.equal(approval?.approved, true, 'The keyboard session needs affirmative approval')
    verify(fixtures)
  } else signal?.throwIfAborted()
  const session = await start(fixtures, approval)
  return Object.freeze({ fixtures, approval, session })
}
