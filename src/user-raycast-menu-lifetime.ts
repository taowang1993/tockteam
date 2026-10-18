const workTimeout = 60000
const idleDelay = 100

/** One menu session's bounded loading and action work; native tracking grants no action authority. */
export class UserRaycastMenuLifetime {
  private open = false
  private actionStarted: number | undefined
  private actionTimer: ReturnType<typeof setTimeout> | undefined
  private loadingTimer: ReturnType<typeof setTimeout> | undefined
  private idleTimer: ReturnType<typeof setTimeout> | undefined
  private rendered = false
  private loading = false
  private closed = false
  private readonly expired: () => void
  private readonly onIdle: (() => void) | undefined
  private readonly pending: () => boolean
  constructor(expired: () => void, onIdle?: () => void, pending = () => false) { this.expired = expired; this.onIdle = onIdle; this.pending = pending }

  setLoading(loading: boolean): void {
    if (this.closed) return
    this.rendered = true; this.loading = loading
    if (loading && !this.loadingTimer) this.loadingTimer = setTimeout(this.expired, workTimeout)
    else if (!loading) { clearTimeout(this.loadingTimer); this.loadingTimer = undefined }
    this.activity()
  }
  beginAction(): void { if (this.closed) return; this.endAction(); this.actionStarted = performance.now(); this.armAction(); this.activity() }
  endAction(): void { clearTimeout(this.actionTimer); this.actionTimer = undefined; this.actionStarted = undefined; this.activity() }
  setOpen(open: boolean): void {
    if (this.closed || this.open === open) return
    this.open = open
    clearTimeout(this.actionTimer); this.actionTimer = undefined
    this.armAction()
    this.activity()
  }
  private idle(): boolean { return !this.closed && this.rendered && !this.loading && !this.open && this.actionStarted === undefined && !this.pending() }
  activity(): void {
    clearTimeout(this.idleTimer); this.idleTimer = undefined
    if (this.onIdle && this.idle()) this.idleTimer = setTimeout(() => { this.idleTimer = undefined; if (this.idle()) this.onIdle!() }, idleDelay)
  }
  private armAction(): void {
    if (!this.open && this.actionStarted !== undefined) this.actionTimer = setTimeout(this.expired, Math.max(0, workTimeout - (performance.now() - this.actionStarted)))
  }
  close(): void { this.closed = true; this.endAction(); clearTimeout(this.idleTimer); this.idleTimer = undefined; clearTimeout(this.loadingTimer); this.loadingTimer = undefined }
}
