const workTimeout = 60000

/** One menu session's bounded loading and action work; native tracking grants no action authority. */
export class UserRaycastMenuLifetime {
  private open = false
  private actionStarted: number | undefined
  private actionTimer: ReturnType<typeof setTimeout> | undefined
  private loadingTimer: ReturnType<typeof setTimeout> | undefined
  private readonly expired: () => void
  constructor(expired: () => void) { this.expired = expired }

  setLoading(loading: boolean): void {
    if (loading && !this.loadingTimer) this.loadingTimer = setTimeout(this.expired, workTimeout)
    else if (!loading) { clearTimeout(this.loadingTimer); this.loadingTimer = undefined }
  }
  beginAction(): void { this.endAction(); this.actionStarted = performance.now(); this.armAction() }
  endAction(): void { clearTimeout(this.actionTimer); this.actionTimer = undefined; this.actionStarted = undefined }
  setOpen(open: boolean): void {
    if (this.open === open) return
    this.open = open
    clearTimeout(this.actionTimer); this.actionTimer = undefined
    this.armAction()
  }
  private armAction(): void {
    if (!this.open && this.actionStarted !== undefined) this.actionTimer = setTimeout(this.expired, Math.max(0, workTimeout - (performance.now() - this.actionStarted)))
  }
  close(): void { this.endAction(); clearTimeout(this.loadingTimer); this.loadingTimer = undefined }
}
