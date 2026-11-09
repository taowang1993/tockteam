import assert from 'node:assert/strict'
import test from 'node:test'
import * as contract from '../src/user-raycast-contract.ts'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { createSourceFile, ScriptTarget, isNewExpression, isIdentifier, isObjectLiteralExpression, isPropertyAssignment, forEachChild, type Node, type Expression } from 'typescript'
const admit = (value: unknown) => (contract as unknown as { isUserRaycastWebUrl?: (value: unknown) => boolean }).isUserRaycastWebUrl?.(value)
test('selected Web links admit only bounded absolute HTTP URLs without credentials, controls or ambiguous separators', () => {
  assert.equal(typeof (contract as unknown as Record<string, unknown>).isUserRaycastWebUrl, 'function', 'A finite shared Web URL boundary must exist')
  for (const url of ['https://example.invalid', 'HTTP://EXAMPLE.INVALID:8080/path?q=x#fragment', 'https://例子.测试/你好', 'http://127.0.0.1:1234/page']) assert.equal(admit(url), true, url)
  for (const url of [null, undefined, 1, {}, '', '//example.invalid', 'https:example.invalid', 'ftp://example.invalid', 'file:///tmp/file', 'javascript:alert(1)', 'data:text/html,x', 'raycast://extension', 'com.raycast://auth', 'mailto:a@example.invalid', 'https://user:secret@example.invalid', 'https://example.invalid\\path', ' https://example.invalid', 'https://example.invalid/\npath', 'https://example.invalid/\tpath', 'https://example.invalid/\0path', 'https://']) assert.equal(admit(url), false, String(url))
  const prefix = 'https://example.invalid/'; assert.equal(admit(prefix + 'x'.repeat(4096 - prefix.length)), true); assert.equal(admit(prefix + 'x'.repeat(4097 - prefix.length)), false)
  assert.equal(admit(prefix + '界'.repeat(1400)), false, 'The bound is UTF-8 bytes, not only string length')
  assert.equal(admit(prefix + '界'.repeat(1000)), false, 'The normalized browser target must also fit')
})

test('the actual Desktop Web adapter denies proof effects, retired windows and unsafe targets and returns the browser promise', async () => {
  const source = createSourceFile('main.ts', readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8'), ScriptTarget.Latest, true)
  let handler: Expression | undefined
  const visit = (node: Node): void => {
    if (isNewExpression(node) && isIdentifier(node.expression) && node.expression.text === 'UserRaycastManager') {
      const options = node.arguments?.[0]; assert.ok(options && isObjectLiteralExpression(options))
      const property = options.properties.find(property => isPropertyAssignment(property) && property.name.getText(source) === 'openWebURL')
      assert.ok(property && isPropertyAssignment(property), 'The Desktop manager must bind the finite Web adapter'); handler = property.initializer
    }
    forEachChild(node, visit)
  }
  visit(source); assert.ok(handler)
  const owner = { webContentsId: 17 }, calls: string[] = []
  const context = { trustedRaycastDenyEffectsProofEnabled: true, userRaycast: { menuActive: true }, BrowserWindow: { getAllWindows: () => windows }, isUserRaycastWebUrl: (contract as unknown as { isUserRaycastWebUrl: (value: unknown) => boolean }).isUserRaycastWebUrl,
    openDesktopExternal: (url: string) => { calls.push(url); return pending } }
  let destroyed = false, windows = [{ isDestroyed: () => destroyed, webContents: { id: owner.webContentsId } }], release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  const factory = runInNewContext('(command => (' + handler.getText(source) + '))', context)
  const open = factory(Object.freeze({ mode: 'view' })) as (owner: { webContentsId: number }, url: string) => Promise<void>
  assert.throws(() => open(owner, 'https://example.invalid'), /unavailable/); assert.deepEqual(calls, [])
  context.trustedRaycastDenyEffectsProofEnabled = false
  assert.throws(() => open({ webContentsId: 18 }, 'https://example.invalid'), /unavailable/)
  destroyed = true; assert.throws(() => open(owner, 'https://example.invalid'), /unavailable/); destroyed = false
  for (const target of ['file:///tmp/file', 'javascript:alert(1)', 'https://user:secret@example.invalid']) assert.throws(() => open(owner, target), /Unsupported browser target/)
  assert.equal(open(owner, 'https://example.invalid'), pending); assert.deepEqual(calls, ['https://example.invalid']); release(); await pending
  windows = []; const menu = factory(Object.freeze({ mode: 'menu-bar' })) as typeof open; assert.throws(() => open(owner, 'https://example.invalid'), /unavailable/); assert.equal(menu(owner, 'http://example.invalid/menu'), pending)
  context.trustedRaycastDenyEffectsProofEnabled = true; assert.throws(() => menu(owner, 'https://example.invalid'), /unavailable/)
  assert.deepEqual(calls, ['https://example.invalid', 'http://example.invalid/menu'])
})
