type FinderAccessMenuOptions = {
  locale: string
  isCurrent: () => boolean
  request: () => Promise<unknown>
  show: (options: { message: string; detail: string }) => Promise<unknown>
}

export function createFinderAccessMenuItem({ locale, isCurrent, request, show }: FinderAccessMenuOptions) {
  const zh = locale.toLowerCase().startsWith('zh')
  const messages = {
    granted: {
      message: zh ? '访达访问权限已授予' : 'Finder Access Granted',
      detail: zh ? '在访达中选择项目，然后重新运行命令。' : 'Select items in Finder, then run the command again.',
    },
    denied: {
      message: zh ? '访达访问权限已关闭' : 'Finder Access Is Off',
      detail: zh ? '要允许访问，请前往“系统设置”中的“隐私与安全性”→“自动化”，在 TockTeam Desktop 下打开“访达”。'
        : 'To allow access, open System Settings → Privacy & Security → Automation and turn on Finder under TockTeam Desktop if listed.',
    },
    unavailable: {
      message: zh ? '无法检查访达访问权限' : 'Finder Access Unavailable',
      detail: zh ? '请确认访达正在运行，然后再试一次。' : 'Make sure Finder is running and try again.',
    },
  }
  let busy = false
  return {
    label: zh ? '请求访达访问权限…' : 'Request Finder Access…',
    async click() {
      if (busy || !isCurrent()) return
      busy = true
      try {
        const result = await request().catch(() => 'unavailable')
        if (isCurrent()) await show(messages[result === 'granted' || result === 'denied' ? result : 'unavailable'])
      } catch {
        // The app or dialog may have closed while waiting for macOS.
      } finally {
        busy = false
      }
    },
  }
}
