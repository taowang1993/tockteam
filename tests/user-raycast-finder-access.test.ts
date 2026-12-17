import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { createFinderAccessMenuItem } from '../src/user-raycast-finder-access.ts'
import { createUserRaycastApplicationHelper } from '../src/user-raycast-application-helper.ts'

test('only the separate Finder menu request can use the consent mode, with no selection payload', {
  skip: process.platform !== 'darwin',
}, async () => {
  const folder = mkdtempSync(join(tmpdir(), 'finder-access-'))
  const binary = join(folder, 'applications-helper')
  writeFileSync(binary, `#!/bin/sh
if [ "$#" = 0 ]; then
  /bin/cat
elif [ "$#" = 1 ] && [ "$1" = --request-finder-access ] && [ -z "$(/bin/cat)" ]; then
  printf '"granted"\\n'
else
  exit 2
fi
`, { mode: 0o700 })
  const helper = createUserRaycastApplicationHelper(binary)
  try {
    const pretend = { kind: 'request-finder-access', prompt: true }
    assert.deepEqual(await helper.query(pretend as never, new AbortController().signal), pretend)
    assert.equal(await helper.requestFinderAccess(), 'granted')
    await helper.close()
    await assert.rejects(helper.requestFinderAccess(), /closed/)
  } finally {
    await helper.close()
    rmSync(folder, { recursive: true, force: true })
  }
})

test('the Desktop menu alone initiates an access request and coalesces clicks through its result', async () => {
  let calls = 0
  const shown: string[] = []
  const pending = Promise.withResolvers<string>(), dismissed = Promise.withResolvers<void>()
  const item = createFinderAccessMenuItem({
    locale: 'en-CA', isCurrent: () => true,
    request: () => { calls++; return pending.promise },
    show: async ({ message }) => { shown.push(message); await dismissed.promise },
  })
  assert.equal(item.label, 'Request Finder Access…')
  assert.equal(calls, 0)
  const work = item.click()
  await item.click()
  pending.resolve('granted')
  await new Promise<void>(resolve => setImmediate(resolve))
  await item.click()
  assert.equal(calls, 1)
  assert.deepEqual(shown, ['Finder Access Granted'])
  dismissed.resolve()
  await work
  await item.click()
  assert.equal(calls, 2)
})

test('the access result is localized, handles failed checks and drops stale responses on quit', async () => {
  const results: string[] = []
  let current = true, calls = 0
  const item = createFinderAccessMenuItem({
    locale: 'zh-CN', isCurrent: () => current,
    request: async () => {
      calls++
      if (calls === 1) return 'denied'
      if (calls === 2) throw Error('private error')
      if (calls === 3) return { granted: true }
      current = false
      return 'granted'
    },
    show: async ({ message, detail }) => {
      assert.doesNotMatch(detail, /private error/)
      results.push(message)
      if (results.length === 1) throw Error('window closed')
    },
  })
  assert.equal(item.label, '请求访达访问权限…')
  for (let i = 0; i < 5; i++) await item.click()
  assert.equal(calls, 4)
  assert.deepEqual(results, ['访达访问权限已关闭', '无法检查访达访问权限', '无法检查访达访问权限'])
})
