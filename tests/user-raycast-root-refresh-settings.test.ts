import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
function setCommandRefresh(selection: UserRaycastInstallSelection, value: { id: string; digest: string }, command: string, enabled: boolean, isCurrent: () => boolean): Promise<void> {
  return selection.setCommandBackgroundRefresh(value, command, enabled, isCurrent)
}

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-root-refresh-settings-'))
  const rootIdentity = lstatSync(root)
  const legacyRoot = join(root, 'legacy')
  const catalogRoot = join(root, 'catalog')
  const selectedSource = join(root, 'selected-source')
  const targetSource = join(root, 'target-source')
  let closes = 0
  let close = async () => {}

  const writeSource = (directory: string, name: string) => {
    mkdirSync(directory)
    const commands = [
      { name: 'primary', mode: 'view' },
      { name: 'daily', mode: 'no-view', interval: '1m' },
      { name: 'required', mode: 'no-view', interval: '90s', arguments: [{ name: 'secret', type: 'password', required: true }] },
      { name: 'view-interval', mode: 'view', interval: '1m' },
      { name: 'no-interval', mode: 'no-view' },
      { name: 'unbuilt', mode: 'no-view', interval: '1m' },
    ]
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name, title: name, author: `${name} Author`, commands }))
    for (const command of ['primary', 'daily', 'required', 'view-interval', 'no-interval']) {
      writeFileSync(join(directory, `${command}.js`), 'throw new Error("Root refresh setting fixture commands must stay inert")')
    }
  }
  writeSource(selectedSource, 'selected-refresh-extension')
  writeSource(targetSource, 'target-refresh-extension')

  const legacy = new UserRaycastInstall(legacyRoot)
  const selected = legacy.prepare(selectedSource, 'primary')
  legacy.approve(selected.digest)
  legacy.enable()
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const pending = await catalog.prepare(targetSource, 'primary')
  const target = await catalog.approve(pending.digest)
  target.install.enable()
  await catalog.select('legacy', selected.digest)
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => { closes++; await close() }, blocked: () => false })

  t.diagnostic(`Owned root refresh settings fixture: ${JSON.stringify({ path: root, dev: rootIdentity.dev, ino: rootIdentity.ino })}`)
  t.after(() => {
    const currentIdentity = lstatSync(root)
    assert.equal(currentIdentity.dev, rootIdentity.dev, 'fixture root device must remain owned')
    assert.equal(currentIdentity.ino, rootIdentity.ino, 'fixture root inode must remain owned')
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed root refresh settings fixture: ${root}`)
  })
  return {
    root, selected, selectedSource, target, targetSource, legacy, catalog, selection,
    selectedRequest: { id: 'legacy', digest: selected.digest },
    targetRequest: { id: target.id, digest: pending.digest },
    closes: () => closes,
    setClose: (callback: () => Promise<void>) => { close = callback },
  }
}

test('a background refresh choice can update a nonselected installation without changing primary selection', async t => {
  const f = await fixture(t)
  const saved = f.target.install.setNoViewRefresh('daily', f.targetRequest.digest, false)

  await assert.rejects(
    f.selection.mutate('enable-background-refresh', f.targetRequest, () => true, 'daily'),
    /selection changed/i,
  )
  assert.equal(f.closes(), 0, 'the ordinary selected-install mutation remains selected-only')

  await setCommandRefresh(f.selection, f.targetRequest, 'daily', true, () => true)
  const enabledRecord = f.target.install.noViewRefresh('daily', f.targetRequest.digest).record
  assert.equal(enabledRecord?.enabled, true)
  assert.notEqual(enabledRecord?.revision, saved.revision)

  await setCommandRefresh(f.selection, f.targetRequest, 'daily', false, () => true)
  assert.equal(f.target.install.noViewRefresh('daily', f.targetRequest.digest).record?.enabled, false)
  assert.notEqual(f.target.install.noViewRefresh('daily', f.targetRequest.digest).record?.revision, enabledRecord?.revision)
  assert.equal(f.catalog.selected().id, 'legacy')
  assert.equal(f.selection.install.status().digest, f.selected.digest)
  assert.equal(f.closes(), 2)
})

test('invalid nonselected identities, commands and corrupt settings are rejected before retirement', async t => {
  const f = await fixture(t)
  const request = f.targetRequest
  const prior = f.target.install.setNoViewRefresh('daily', request.digest, false)

  await assert.rejects(setCommandRefresh(f.selection, { id: 'unknown-install', digest: request.digest }, 'daily', true, () => true), /unknown|selection|installation/i)
  await assert.rejects(setCommandRefresh(f.selection, { id: request.id, digest: '0'.repeat(64) }, 'daily', true, () => true), /changed|digest|identity|approved/i)
  for (const command of ['missing', 'view-interval', 'no-interval', 'unbuilt']) {
    await assert.rejects(setCommandRefresh(f.selection, request, command, false, () => true), /command|interval|background|unavailable/i, command)
  }
  await assert.rejects(setCommandRefresh(f.selection, request, 'required', true, () => true), /input|run|manual/i)
  assert.equal(f.closes(), 0)
  assert.deepEqual(f.target.install.noViewRefresh('daily', request.digest).record, prior)

  const statePath = f.target.install.statePath('target-refresh-extension') + '.command-refresh.v1.json'
  const corrupt = Buffer.from('{deliberately corrupt settings')
  writeFileSync(statePath, corrupt)
  await assert.rejects(setCommandRefresh(f.selection, request, 'daily', true, () => true), /invalid|changed|refresh|state|owner/i)
  assert.deepEqual(readFileSync(statePath), corrupt)
  assert.equal(f.closes(), 0)
  assert.equal(f.catalog.selected().id, 'legacy')
})

test('turning off a required-input command is allowed before its first run', async t => {
  const f = await fixture(t)
  await setCommandRefresh(f.selection, f.targetRequest, 'required', false, () => true)
  const record = f.target.install.noViewRefresh('required', f.targetRequest.digest).record
  assert.equal(record?.enabled, false)
  assert.equal(record?.launch, undefined)
  assert.equal(f.closes(), 1)
  await assert.rejects(setCommandRefresh(f.selection, f.targetRequest, 'required', true, () => true), /input|run|manual/i)
  assert.equal(f.closes(), 1)
})

test('a nonselected change waits for full retirement, excludes a concurrent change, and rechecks its caller', async t => {
  const f = await fixture(t)
  const prior = f.target.install.setNoViewRefresh('daily', f.targetRequest.digest, false)
  const closeGate = Promise.withResolvers<void>()
  const closeStarted = Promise.withResolvers<void>()
  f.setClose(async () => { closeStarted.resolve(); await closeGate.promise })
  let current = true
  let settled = false
  const changing = setCommandRefresh(f.selection, f.targetRequest, 'daily', true, () => current)
  void changing.then(() => { settled = true }, () => { settled = true })
  try {
    await closeStarted.promise
    assert.equal(settled, false, 'the update must wait for the owned command group to close')
    assert.deepEqual(f.target.install.noViewRefresh('daily', f.targetRequest.digest).record, prior)
    await assert.rejects(setCommandRefresh(f.selection, f.targetRequest, 'daily', false, () => true), /busy/i)
    current = false
    closeGate.resolve()
    await assert.rejects(changing, /current|cancel/i)
    assert.deepEqual(f.target.install.noViewRefresh('daily', f.targetRequest.digest).record, prior)
    assert.equal(f.catalog.selected().id, 'legacy')
  } finally {
    closeGate.resolve()
    await changing.catch(() => {})
  }
})

test('a digest or enabled-state change during retirement refuses the stale refresh update', async t => {
  for (const change of ['digest', 'disabled'] as const) {
    const f = await fixture(t)
    const prior = f.target.install.setNoViewRefresh('daily', f.targetRequest.digest, false)
    const closeGate = Promise.withResolvers<void>()
    const closeStarted = Promise.withResolvers<void>()
    f.setClose(async () => { closeStarted.resolve(); await closeGate.promise })
    const changing = setCommandRefresh(f.selection, f.targetRequest, 'daily', true, () => true)
    void changing.catch(() => {})
    try {
      await closeStarted.promise
      if (change === 'digest') {
        const packagePath = join(f.targetSource, 'package.json')
        const pkg = JSON.parse(readFileSync(packagePath, 'utf8')) as { version?: string }
        pkg.version = '2.0.0'
        writeFileSync(packagePath, JSON.stringify(pkg))
        const next = f.target.install.prepare(f.targetSource, 'primary')
        f.target.install.approve(next.digest)
        f.target.install.enable()
      } else f.target.install.disable()
      closeGate.resolve()
      await assert.rejects(changing, /changed|current|digest|enabled|disabled/i)
      assert.deepEqual(f.target.install.noViewRefresh('daily', change === 'digest' ? f.target.install.status().digest : f.targetRequest.digest).record, change === 'disabled' ? prior : undefined)
      assert.equal(f.catalog.selected().id, 'legacy')
    } finally {
      closeGate.resolve()
      await changing.catch(() => {})
    }
  }
})

test('the latest saved required inputs are preserved when enabling after retirement', async t => {
  const f = await fixture(t)
  f.target.install.recordNoViewManualRun('required', f.targetRequest.digest, { arguments: { secret: 'before close' } }, 10_000)
  f.target.install.setNoViewRefresh('required', f.targetRequest.digest, false)
  const closeGate = Promise.withResolvers<void>()
  const closeStarted = Promise.withResolvers<void>()
  f.setClose(async () => { closeStarted.resolve(); await closeGate.promise })
  const changing = setCommandRefresh(f.selection, f.targetRequest, 'required', true, () => true)
  void changing.catch(() => {})
  try {
    await closeStarted.promise
    assert.equal(f.target.install.noViewRefresh('required', f.targetRequest.digest).record?.launch?.arguments.secret, 'before close')
    f.target.install.recordNoViewManualRun('required', f.targetRequest.digest, { arguments: { secret: 'changed while closing' } }, 20_000)
    const changed = f.target.install.noViewRefresh('required', f.targetRequest.digest).record
    closeGate.resolve()
    await changing
    const after = f.target.install.noViewRefresh('required', f.targetRequest.digest).record
    assert.notEqual(changed?.revision, after?.revision)
    assert.equal(after?.enabled, true)
    assert.equal(after?.launch?.arguments.secret, 'changed while closing')
  } finally {
    closeGate.resolve()
    await changing.catch(() => {})
  }
})

test('required inputs that disappear during retirement are rejected without replacing the changed bytes', async t => {
  const f = await fixture(t)
  f.target.install.recordNoViewManualRun('required', f.targetRequest.digest, { arguments: { secret: 'before close' } }, 10_000)
  f.target.install.setNoViewRefresh('required', f.targetRequest.digest, false)
  const statePath = f.target.install.statePath('target-refresh-extension') + '.command-refresh.v1.json'
  const changed = Buffer.from(JSON.stringify([{
    command: 'required', digest: f.targetRequest.digest, enabled: false,
    revision: '00000000-0000-4000-8000-000000000001', failures: 0,
    launch: { launchType: 'userInitiated', arguments: {} },
  }]))
  f.setClose(async () => { writeFileSync(statePath, changed) })

  await assert.rejects(setCommandRefresh(f.selection, f.targetRequest, 'required', true, () => true), /input|saved refresh|changed/i)
  assert.deepEqual(readFileSync(statePath), changed)
  assert.equal(f.catalog.selected().id, 'legacy')
})

test('a post-retirement settings write failure preserves bytes written by a concurrent owner', async t => {
  const f = await fixture(t)
  f.target.install.setNoViewRefresh('daily', f.targetRequest.digest, false)
  const statePath = f.target.install.statePath('target-refresh-extension') + '.command-refresh.v1.json'
  const corrupt = Buffer.from('{changed after validation')
  f.setClose(async () => { writeFileSync(statePath, corrupt) })

  await assert.rejects(setCommandRefresh(f.selection, f.targetRequest, 'daily', true, () => true), /invalid|changed|refresh|state|owner/i)
  assert.deepEqual(readFileSync(statePath), corrupt)
  assert.equal(f.closes(), 1)
  assert.equal(f.catalog.selected().id, 'legacy')
})
