import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper reads production callbacks without importing Electron.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createUserRaycastBuildToolOwner } from '../src/user-raycast-build-tools.ts'
import { createUserRaycastBuildMainFixture as fixture, tick } from './fixtures/user-raycast-build-main.ts'

function shutdown(context: Record<string, any>) {
  const closed: string[] = [], noop = async () => {}
  const resource = (name: string) => ({ close: async () => { closed.push(name) } })
  Object.assign(context, {
    launcherResultImages: undefined, userRaycastIconAssets: undefined,
    retryUserRaycastGitSourceCleanup: noop,
    userRaycastLinks: { cancel() {} }, userRaycastFetchAbort: undefined, userRaycastFetchDone: undefined,
    userRaycastSelection: { busy: false, dismissPreferences() {}, closePreferences: noop },
    userRaycastApplications: resource('applications'), userRaycastSelections: resource('selections'),
    userRaycastApplicationHelper: resource('helper'), userRaycastClipboardPreparer: resource('clipboard-preparer'),
    userRaycastRefresh: undefined, userRaycast: resource('commands'), destroyUserRaycastMenu() {},
    trustedRaycast: resource('trusted'), launcherCustomBrowser: resource('browser'), discovery: resource('discovery'),
    fileSearch: resource('files'), network: resource('network'), os: resource('os'), terminal: resource('terminal'),
    workflow: resource('workflow'), local: resource('local'), coreSearch: resource('core'),
    commandShortcutIntents: undefined, commandShortcutRecording: undefined, commandShortcutRegistrations: undefined,
  })
  const code = ts.transpileModule(`(${rootSearchMainBindings('flush')})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText
  return { closed, flush: runInNewContext(code, context) as () => Promise<void> }
}

test('shutdown cancels a pending outer import and awaits it before releasing other owned resources', { timeout: 5_000 }, async t => {
  const f = fixture(t), resources = shutdown(f.context)
  const outcome = f.build(f.owner, f.digest, () => true).then(value => ({ value }), error => ({ error }))
  await Promise.race([f.entered.promise, outcome.then(value => { throw 'error' in value ? value.error : Error('Import was skipped') })])
  f.context.quitting = true
  const flushing = resources.flush()
  try {
    await tick()
    assert.equal(f.context.userRaycastBuildAbort.signal.aborted, true)
    assert.equal(resources.closed.length, 0)
  } finally { f.imported.resolve(); await outcome; await flushing }
  assert.equal(f.context.userRaycastSourceBusy, false)
  assert.equal(f.context.userRaycastBuildOwners.size, 0)
  assert.ok(resources.closed.includes('core'))
})

test('shutdown waits for source fetch completion before retrying its retained cleanup', async t => {
  const f = fixture(t), resources = shutdown(f.context)
  let finish!: () => void, retries = 0
  f.context.userRaycastFetchDone = new Promise<void>(resolve => { finish = resolve })
  f.context.retryUserRaycastGitSourceCleanup = async () => { retries++ }
  const flushing = resources.flush()
  await tick()
  assert.equal(retries, 0)
  finish()
  await flushing
  assert.equal(retries, 1)
  assert.ok(resources.closed.includes('core'))
})

test('failed source cleanup rejects shutdown while other owned resources still close', async t => {
  const f = fixture(t), resources = shutdown(f.context)
  let retries = 0
  f.context.retryUserRaycastGitSourceCleanup = async () => { retries++; throw Error('Private Git cleanup remains pending') }
  await assert.rejects(resources.flush(), /Private Git cleanup remains pending/u)
  assert.equal(retries, 1)
  assert.ok(resources.closed.includes('trusted'))
  assert.ok(resources.closed.includes('core'))
})

for (const failures of [1, 2]) test(`shutdown retries retained build cleanup after ${failures} failed close attempts`, { timeout: 5_000 }, async t => {
  const f = fixture(t), resources = shutdown(f.context)
  let attempts = 0, retained: ReturnType<typeof createUserRaycastBuildToolOwner> | undefined
  f.context.createUserRaycastBuildToolOwner = (options: Parameters<typeof createUserRaycastBuildToolOwner>[0]) => {
    const actual = createUserRaycastBuildToolOwner(options)
    return retained = { ...actual, close: async () => { if (++attempts <= failures) throw Error('Private owner close failed'); await actual.close() } }
  }
  f.imported.resolve()
  await assert.rejects(f.build(f.owner, f.digest, () => true), /Private owner close failed/u)
  assert.equal(f.context.userRaycastBuildOwners.size, 1)
  f.context.quitting = true
  try {
    if (failures === 1) await resources.flush()
    else await assert.rejects(resources.flush(), /build cleanup could not be confirmed/u)
    assert.equal(attempts, 2)
    assert.ok(resources.closed.includes('trusted'))
    assert.ok(resources.closed.includes('core'), 'Build cleanup failure must not skip other resource teardown')
    assert.equal(f.context.userRaycastBuildOwners.size, failures === 1 ? 0 : 1)
  } finally { if (retained) { await retained.close(); f.context.userRaycastBuildOwners.delete(retained) } }
  assert.equal(f.context.userRaycastBuildWorkspaces.readActivity(f.leases[0]!.id).state, 'released')
})
