import type { UserRaycastCommandLaunch } from './user-raycast-launch.ts'
import { isUserRaycastDeepLinkProtocol, parseUserRaycastDeepLink } from './user-raycast-deep-link.ts'

export const USER_RAYCAST_DEEP_LINK_PENDING_LIMIT = 16

/** The Desktop ingress buffer owns no command runtime or execution authority. */
export class UserRaycastDeepLinkQueue {
  private readonly pending: UserRaycastCommandLaunch[] = []
  private failurePending = false
  private active: AbortController | undefined
  private running: Promise<void> | undefined
  private readonly options: Readonly<{
    ready: () => boolean
    open: (intent: UserRaycastCommandLaunch, signal: AbortSignal) => Promise<void>
    fail: (signal: AbortSignal, background?: boolean) => Promise<void>
  }>
  constructor(options: UserRaycastDeepLinkQueue['options']) { this.options = options }
  offer(value: unknown): boolean {
    if (!isUserRaycastDeepLinkProtocol(value)) return false
    if (this.pending.length + (this.active ? 1 : 0) >= USER_RAYCAST_DEEP_LINK_PENDING_LIMIT) this.failurePending = true
    else {
      const intent = parseUserRaycastDeepLink(value)
      if (intent) this.pending.push(intent)
      else this.failurePending = true
    }
    void this.flush().catch(() => {})
    return true
  }
  async flush(): Promise<void> {
    if (this.running) return this.running
    if (!this.options.ready()) return
    this.running = Promise.resolve().then(() => this.drain())
    return this.running
  }
  private async drain(): Promise<void> {
    try {
      while (this.options.ready() && (this.pending.length > 0 || this.failurePending)) {
        const intent = this.pending.shift(), controller = new AbortController()
        this.active = controller
        if (!intent) this.failurePending = false
        try {
          if (intent) await this.options.open(intent, controller.signal)
          else await this.options.fail(controller.signal)
        } catch {
          if (!controller.signal.aborted && intent) await (intent.type === 'background'
            ? this.options.fail(controller.signal, true) : this.options.fail(controller.signal)).catch(() => {})
        } finally { if (this.active === controller) this.active = undefined }
      }
    } finally {
      // Retire the drain in the same turn as its last check. A later promise
      // callback could leave an arriving link waiting for a loop that already exited.
      this.running = undefined
    }
  }
  cancel(): void {
    this.pending.length = 0
    this.failurePending = false
    this.active?.abort()
  }
}
