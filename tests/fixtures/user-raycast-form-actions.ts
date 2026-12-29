import assert from 'node:assert/strict'
import type { UserRaycastManager, UserRaycastMessage, UserRaycastOwner } from '../../src/user-raycast-manager.ts'

// A form submit can wait on real SQLite writes under coverage. Observe just the
// submitted action, with the same 10-second bound as the manager's field edits.
export function observeFormActions(signal: AbortSignal) {
  const messages: UserRaycastMessage[] = [], errors: string[] = []
  let waiting: {
    sessionId: string
    eventId: string
    resolve: (message: UserRaycastMessage) => void
    reject: (error: Error) => void
  } | undefined
  const handlers = {
    onMessage(_owner: UserRaycastOwner, message: UserRaycastMessage) {
      messages.push(message)
      if (message.type === 'outcome' && waiting && message.sessionId === waiting.sessionId && message.eventId === waiting.eventId) {
        waiting.resolve(message)
      }
    },
    onError(_owner: UserRaycastOwner, error: Error) {
      errors.push(error.message)
      waiting?.reject(error)
    },
  }

  async function act(manager: Pick<UserRaycastManager, 'send'>, owner: UserRaycastOwner, frame: UserRaycastMessage, eventId: string) {
    signal.throwIfAborted()
    assert.ok(!waiting, 'A form action is already pending')
    assert.deepEqual(errors, [])
    const { sessionId, revision } = frame
    const { promise, resolve, reject } = Promise.withResolvers<UserRaycastMessage>()
    const cancel = () => reject(signal.reason)
    const timer = setTimeout(() => reject(new Error('Timed out waiting for the form action outcome')), 10_000)
    signal.addEventListener('abort', cancel, { once: true })
    waiting = { sessionId, eventId, resolve, reject }
    try {
      manager.send(owner, { sessionId, revision, eventId, kind: 'action' })?.catch(reject)
      return await promise
    } finally {
      waiting = undefined
      signal.removeEventListener('abort', cancel)
      clearTimeout(timer)
    }
  }
  return { messages, errors, handlers, act }
}
