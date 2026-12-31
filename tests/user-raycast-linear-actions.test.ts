import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { Script } from 'node:vm'
import { readSavedMenuBundle } from '../src/user-raycast-bundle-files.ts'
import { digestFiles, readFiles, UserRaycastInstall } from '../src/user-raycast-install.ts'
import { LINEAR_BUILD, LINEAR_SEARCH, LINEAR_VIEWS, LINEAR_COMMANDS, isReadOnlyLinearView, linearActionScope } from '../src/user-raycast-linear-package.ts'
import { bindLinearAction, bindLinearSearch, allowLinearPresentation } from '../src/user-raycast-oauth-host.ts'
import { createUserRaycastPkceRequest } from '../src/user-raycast-oauth.ts'
import { isUserRaycastAuthUrl } from '../src/user-raycast-contract.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'
// @ts-expect-error Package preparation tools are JavaScript.
import { prepareLinearCommands, prepareLinearViews } from '../scripts/prepare-linear-search.mjs'

const actions = [
  ['create-issue', 'view', 'read,issues:create'],
  ['create-project', 'view', 'read,write'],
  ['create-issue-for-myself', 'no-view', 'read,issues:create'],
  ['quick-add-comment-to-issue', 'no-view', 'read,comments:create'],
  ['unread-notifications', 'menu-bar', 'read,write'],
] as const
const record = { endpoint: 'https://linear.app/oauth/authorize', clientId: 'a'.repeat(32), redirectURI: 'http://127.0.0.1:38437/linear/callback' }
const address = (scope: string, clientId = record.clientId) => createUserRaycastPkceRequest({ ...record, clientId, scope, extraParameters: { actor: 'user' } }).toURL()
const current = () => true

for (const [command, mode, scope] of actions) test(command + ' requires an exact package, mode, approval, scope and current registration', () => {
  const origin = { extensionId: 'linear', mode, launchType: 'userInitiated' as const, digest: LINEAR_COMMANDS.digest, command, sessionId: 'test' }
  const action = bindLinearAction(origin, (_, query) => {
    assert.deepEqual(query, { providerId: 'linear-actions', redirectMethod: 'web' })
    return record
  }, current)!
  assert.equal(action.scope, scope)
  assert.equal(isReadOnlyLinearView('linear', origin.digest, command), false)
  assert.equal(bindLinearSearch(origin, () => record, current), undefined)
  assert.throws(() => bindLinearAction(origin, undefined, current), /registration/i)
  assert.throws(() => bindLinearAction(origin, () => record, () => false))
  for (const digest of [LINEAR_BUILD.digest, LINEAR_SEARCH.digest, LINEAR_VIEWS.digest, 'a'.repeat(64)]) {
    assert.equal(bindLinearAction({ ...origin, digest }, () => assert.fail(), current), undefined)
  }
  const url = address(scope)
  assert.equal(isUserRaycastAuthUrl(url), false)
  const query = { providerId: 'linear-actions', url }
  assert.equal(allowLinearPresentation(query, action, undefined, current), true)
  assert.equal(allowLinearPresentation(query, undefined, undefined, current), false)
  assert.equal(allowLinearPresentation(query, action, undefined, () => false), false)
  assert.equal(allowLinearPresentation({ ...query, providerId: 'linear' }, action, undefined, current), false)
  assert.equal(allowLinearPresentation({ ...query, url: address(scope, 'b'.repeat(32)) }, action, undefined, current), false)
  for (const denied of ['read', 'read,write', 'read,issues:create', 'read,comments:create', 'read,admin'].filter(s => s !== scope)) {
    assert.equal(allowLinearPresentation({ ...query, url: address(denied) }, action, undefined, current), false)
  }
  assert.equal(linearActionScope('linear', origin.digest, command, mode === 'view' ? 'menu-bar' : 'view'), undefined)
  assert.equal(linearActionScope('other', origin.digest, command, mode), undefined)
  if (mode !== 'menu-bar') assert.equal(bindLinearAction({ ...origin, launchType: 'background' }, () => assert.fail(), current), undefined)
})

test('Each reviewed action package keeps its own menu and view permissions', () => {
  const packages = [LINEAR_COMMANDS.digest,
    '5028b2bdb31a61c0ffbc0f7db36874a3c6ab64631947b1d574eb920a2483d415',
    '64f9524e6fac46e0ec393b961a6c6a8e48e572be32ac8919c89128972c1625b5',
  ]
  assert.equal(new Set(packages).size, packages.length)
  for (const digest of packages) {
    for (const [command, mode, scope] of actions) assert.equal(linearActionScope('linear', digest, command, mode), scope)
    for (const view of LINEAR_VIEWS.commands) assert.ok(isReadOnlyLinearView('linear', digest, view))
  }
})

test('The nine views have a read-only browser boundary even in the full package', () => {
  for (const command of LINEAR_VIEWS.commands) {
    const origin = { command, mode: 'view' as const, launchType: 'userInitiated' as const, digest: LINEAR_COMMANDS.digest,
      sessionId: 'test', extensionId: 'linear' }
    const view = bindLinearSearch(origin, (_, query) => query.providerId === 'linear' ? record : undefined, current)!
    assert.equal(view.accepts(address('read'), current), true)
    assert.equal(allowLinearPresentation({ providerId: 'linear', url: address('read,write') }, undefined, view, current), false)
    assert.equal(bindLinearAction(origin, () => assert.fail(), current), undefined)
  }
})

const input = process.env.TOCKTEAM_LINEAR_OUTPUT
test('The full package has independent approval and keeps each reviewed view unchanged', { skip: !input }, async t => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'linear-actions-')))
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.ok(!existsSync(root)) })
  const all = join(root, 'commands'), views = join(root, 'views')
  assert.equal(prepareLinearViews(input, views), LINEAR_VIEWS.digest)
  assert.equal(prepareLinearCommands(input, all), LINEAR_COMMANDS.digest)
  assert.throws(() => prepareLinearCommands(input, all))
  const files = readFiles(all), original = readFiles(views)
  assert.equal(files.size, LINEAR_COMMANDS.files)
  assert.equal([...files.values()].reduce((n, file) => n + file.length, 0), LINEAR_COMMANDS.bytes)
  assert.equal(digestFiles(files), LINEAR_COMMANDS.digest)
  assert.equal(readSavedMenuBundle(all).digest, LINEAR_COMMANDS.digest)
  for (const name of LINEAR_VIEWS.commands) assert.ok(files.get(name + '.js')!.equals(original.get(name + '.js')!))
  for (const [name] of actions) new Script(files.get(name + '.js')!.toString())
  const install = new UserRaycastInstall(join(root, 'install'))
  assert.equal(install.prepare(all, 'unread-notifications').digest, LINEAR_COMMANDS.digest)
  assert.throws(() => install.approve(LINEAR_VIEWS.digest))
  install.approve(LINEAR_COMMANDS.digest)
  assert.equal(install.status().enabled, false)
  assert.equal(install.inventory()?.commands.length, 14)
  // Even a read-only registration for this digest must fail before a worker starts.
  install.enable()
  const manager = new UserRaycastManager({ install, runtime: join(root, 'unavailable'), artifact: join(root, 'unavailable'),
    nodePath: process.execPath, onMessage: () => assert.fail('Unexpected worker'),
    oauthRegistration: (_, query) => query.providerId === 'linear' ? record : undefined })
  try {
    for (const name of ['create-issue', 'create-project', 'unread-notifications']) {
      await assert.rejects(manager.start({ webContentsId: 1 }, {}, LINEAR_COMMANDS.digest, name), /action registration/)
      assert.ok(!manager.childPid)
    }
  } finally { await manager.close() }
  writeFileSync(join(all, 'create-issue.js'), 'throw Error()')
  assert.throws(() => readFiles(all), /bound|digest/)
  assert.throws(() => readSavedMenuBundle(all), /bound|digest/)
})
