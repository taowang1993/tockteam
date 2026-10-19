import { isUserRaycastPkceAuthorizationUrl, snapshotUserRaycastPkceRegistration, type UserRaycastPkceRegistration } from './user-raycast-oauth.ts'
import type { UserRaycastOAuthAuthorizationQuery, UserRaycastOAuthRegistrationQuery } from './user-raycast-oauth-credential-contract.ts'

type Entry = { requestId: string; revision: number; query: UserRaycastOAuthAuthorizationQuery; controller: AbortController; timer: ReturnType<typeof setTimeout>; work: Promise<void>; replied: boolean; released: boolean; done: boolean }
export type UserRaycastOAuthPresenter = (query: UserRaycastOAuthAuthorizationQuery, current: () => boolean, signal: AbortSignal) => void | Promise<void>
type Options = Readonly<{
  extensionId: string; sessionId: string; current: () => boolean; canPresent?: () => boolean
  registration?: (query: UserRaycastOAuthRegistrationQuery, current: () => boolean) => unknown
  present?: UserRaycastOAuthPresenter; send: (frame: object) => void
  begin?: () => void; end?: () => void; onError?: (error: Error) => void
}>

/** Keep the existing command alive until the child closes its callback listener and releases this lease. */
export function createUserRaycastOAuthAuthorizations(options: Options) {
  const entries = new Map<string, Entry>()
  let closed = false, closing: Promise<void> | undefined
  const ownerCurrent = (): boolean => { try { return options.current() } catch { return false } }
  const canPresent = (): boolean => { try { return options.canPresent?.() === true } catch { return false } }
  const current = (entry: Entry): boolean => !closed && !entry.released && entries.get(entry.requestId) === entry && !entry.controller.signal.aborted && ownerCurrent()
  const registrationFor = (entry: Entry) => snapshotUserRaycastPkceRegistration(options.registration?.(Object.freeze({ providerId: entry.query.providerId, redirectMethod: entry.query.redirectMethod }), () => current(entry)))
  const registered = (entry: Entry, approved: UserRaycastPkceRegistration): boolean => {
    if (!current(entry) || !canPresent()) return false
    try {
      const latest = registrationFor(entry)
      return latest !== undefined && latest.endpoint === approved.endpoint && latest.clientId === approved.clientId && latest.redirectURI === approved.redirectURI && current(entry) && canPresent()
    } catch { return false }
  }
  const report = (message: string): void => options.onError?.(Error(message))
  const reply = (entry: Entry, succeeded: boolean): boolean => {
    if (entry.replied || closed || succeeded && !ownerCurrent()) return false
    entry.replied = true
    try {
      options.send({ type: 'oauth-result', extensionId: options.extensionId, sessionId: options.sessionId, revision: entry.revision, requestId: entry.requestId, succeeded,
        ...(succeeded ? { result: { leaseId: entry.requestId } } : { message: 'OAuth authorization is unavailable' }) })
      return true
    } catch { report('OAuth authorization transport failed'); return false }
  }
  const finish = (entry: Entry): void => {
    if (!entry.done || !entry.released || entries.get(entry.requestId) !== entry) return
    clearTimeout(entry.timer); entries.delete(entry.requestId); entry.controller.abort()
    options.end?.()
  }
  const release = (entry: Entry): void => { entry.released = true; entry.controller.abort(); finish(entry) }
  const run = async (entry: Entry): Promise<void> => {
    try {
      if (!current(entry) || !canPresent() || !options.registration || !options.present) throw Error()
      const registration = registrationFor(entry)
      if (!registration || !current(entry) || !canPresent() || !isUserRaycastPkceAuthorizationUrl(entry.query.url, registration)) throw Error()
      await options.present(entry.query, () => registered(entry, registration), entry.controller.signal)
      if (!registered(entry, registration) || !reply(entry, true)) throw Error()
    } catch { entry.released = true; reply(entry, false) }
    finally { entry.done = true; finish(entry) }
  }
  return {
    get busy(): boolean { return entries.size > 0 },
    start(requestId: string, revision: number, query: UserRaycastOAuthAuthorizationQuery): void {
      if (entries.has(requestId)) throw Error('Unowned OAuth authorization request')
      if (closed || entries.size >= 8) {
        options.send({ type: 'oauth-result', extensionId: options.extensionId, sessionId: options.sessionId, requestId, revision, succeeded: false, message: 'OAuth authorization is unavailable' })
        return
      }
      const entry = { requestId, revision, query, controller: new AbortController(), replied: false, released: false, done: false } as Entry
      entry.timer = setTimeout(() => { if (entries.get(requestId) !== entry) return; release(entry); reply(entry, false); report('OAuth sign-in timed out') }, 120000)
      entry.work = Promise.resolve().then(() => run(entry))
      void entry.work.catch(() => {}) // close() retains and reports a failed cleanup.
      entries.set(requestId, entry); options.begin?.()
    },
    release(requestId: string, revision: number): void {
      const entry = entries.get(requestId)
      if (!entry) return
      if (entry.revision !== revision) throw Error('Unowned OAuth authorization completion')
      release(entry)
    },
    close(): Promise<void> {
      if (closing) return closing
      closed = true
      const pending = [...entries.values()]
      for (const entry of pending) { clearTimeout(entry.timer); release(entry) }
      if (!pending.length) return Promise.resolve()
      // An uncooperative Host presenter retains custody; a later close() can retry after it settles.
      closing = new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(Error('OAuth authorization cleanup could not be confirmed')), 1500)
        void Promise.all(pending.map(entry => entry.work)).then(() => { clearTimeout(timer); resolve() }, () => { clearTimeout(timer); reject(Error('OAuth authorization cleanup could not be confirmed')) })
      }).finally(() => { closing = undefined })
      return closing
    },
  }
}
