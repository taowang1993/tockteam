// Host IPC is asynchronous; Playwright's browser predicate poller does not await it.
import assert from 'node:assert/strict'

export async function waitForHostFunction(page, predicate, argument, deadline = Date.now() + 8000) {
  assert.ok(Number.isSafeInteger(deadline) && deadline > Date.now(), 'Host proof deadline has expired')
  const end = Math.min(deadline, Date.now() + 8000)
  let retired = false, timeout, interval, wake
  const expired = () => new Error('Host proof condition timed out')
  try {
    await Promise.race([
      new Promise((_, reject) => { timeout = setTimeout(() => reject(expired()), end - Date.now()) }),
      (async () => {
        while (!retired) {
          const ready = await page.evaluate(predicate, argument)
          if (retired) return
          assert.equal(typeof ready, 'boolean', 'Host proof predicate must return a boolean')
          if (Date.now() >= end) throw expired()
          if (ready) return
          await new Promise(resolve => { wake = resolve; interval = setTimeout(resolve, Math.min(40, end - Date.now())) })
        }
      })(),
    ])
  } finally {
    retired = true
    clearTimeout(timeout)
    clearTimeout(interval)
    wake?.()
  }
}
