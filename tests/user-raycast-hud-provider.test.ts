import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party private SDK runtime builder.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'
import type { UserRaycastHudPresentation, UserRaycastHudPresenter } from '../src/user-raycast-hud-contract.ts'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'

const artifact = resolve('plugins/trusted-raycast/vendor/google-translate.tar')
const owner: UserRaycastOwner = Object.freeze({ webContentsId: 731 })
const extensionId = 'owned-hud-proof'
const command = 'show'
const expectedTitle = 'Owned HUD Fixture'
const expectedDigest = '5856676035a41b8d5e7b32cbe20527bf96e1f6ff392a84f0809419550e64dd7b'
const commandSource = `const { showHUD } = require('@raycast/api')\nexports.default = async function Command() {\n  await showHUD('Owned HUD Fixture')\n}\n`

async function waitFor<T>(sample: () => T, ready: (value: T) => boolean, label: string): Promise<T> {
  const deadline = performance.now() + 5_000
  while (performance.now() < deadline) {
    const value = sample()
    if (ready(value)) return value
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  throw new Error(`Timed out waiting for ${label}`)
}

async function runHudBindingCase(t: TestContext, factoryReturnsPresenter: boolean): Promise<void> {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-owned-hud-binding-'))
  const runtime = join(root, 'runtime'), source = join(root, 'source')
  const install = new UserRaycastInstall(join(root, 'installed'))
  const messages: UserRaycastMessage[] = [], errors: string[] = []
  const observed = observeSpawnedChildren(t)
  let manager: UserRaycastManager | undefined
  let child: ReturnType<typeof observed.capture> | undefined
  let rootSafeToRemove = true
  let closePresentation: (() => void) | undefined
  let factoryPresenterCalls = 0
  const makePresenter = (record: () => void): UserRaycastHudPresenter => async (_presenterOwner, request) => {
    assert.equal(request.title, expectedTitle)
    record()
    let resolveClosed!: () => void
    const closed = new Promise<void>(resolve => { resolveClosed = resolve })
    closePresentation = resolveClosed
    return { closed, close: resolveClosed } satisfies UserRaycastHudPresentation
  }
  let factoryCalls = 0, defaultPresenterCalls = 0
  let factoryObservation: unknown
  const factoryPresenter = makePresenter(() => { factoryPresenterCalls++ })
  const defaultPresenter = makePresenter(() => { defaultPresenterCalls++ })

  const options = {
    install, runtime, nodePath: process.execPath, artifact,
    onMessage: (_presenterOwner: UserRaycastOwner, message: UserRaycastMessage) => {
      messages.push(message)
      if (!child && manager?.childPid !== undefined) {
        child = observed.capture(manager.childPid)
        rootSafeToRemove = false
      }
    },
    onError: (_presenterOwner: UserRaycastOwner, error: Error) => errors.push(error.message),
    presentHud: defaultPresenter,
    presentHudForSession: (actualOwner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', candidate: { extensionId: string; command: string; digest: string; mode?: string }) => {
      factoryCalls++
      factoryObservation = { owner: actualOwner, mode, extensionId: candidate.extensionId, command: candidate.command, digest: candidate.digest }
      return factoryReturnsPresenter ? factoryPresenter : undefined
    },
  } as ConstructorParameters<typeof UserRaycastManager>[0]
  manager = new UserRaycastManager(options)

  t.after(async () => {
    let retired = rootSafeToRemove
    try {
      await manager?.close()
      closePresentation?.()
      if (child) {
        child.assertRetired()
        retired = true
      }
    } finally {
      if (retired) rmSync(root, { recursive: true, force: true })
      else t.diagnostic(`Preserved owned HUD fixture root because child retirement was not proven: ${root}`)
    }
  })

  await buildUserRaycast(runtime)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extensionId, title: 'Owned HUD Proof', author: 'Fixture Author',
    commands: [{ name: command, title: 'Show Owned HUD Fixture', mode: 'no-view' }] }), { mode: 0o600, flag: 'wx' })
  writeFileSync(join(source, 'show.js'), commandSource, { mode: 0o600, flag: 'wx' })
  const candidate = install.prepare(source, command)
  assert.equal(candidate.digest, expectedDigest, 'Owned HUD fixture candidate changed')
  install.approve(candidate.digest)
  install.enable()

  rootSafeToRemove = false
  await manager.start(owner)
  const outcome = await waitFor(() => messages.find(message => message.type === 'outcome'), Boolean, 'the actual SDK command outcome')
  assert.ok(outcome)
  assert.equal(factoryCalls, 1, 'The per-session factory must be resolved once for this admitted command')
  assert.deepEqual(factoryObservation, { owner, mode: 'no-view', extensionId, command, digest: candidate.digest })

  if (factoryReturnsPresenter) {
    await waitFor(() => factoryPresenterCalls, value => value > 0, 'the factory-selected HUD presenter')
    assert.equal(defaultPresenterCalls, 0, 'The session presenter takes precedence over the default')
    assert.equal(outcome.succeeded, true)
    assert.equal(messages.find(message => message.type === 'toast' && message.feedbackKind === 'hud')?.title, expectedTitle)
  } else {
    assert.equal(defaultPresenterCalls, 0, 'An explicit undefined factory result must not fall back to the default presenter')
    assert.equal(outcome.succeeded, false, 'HUD is unavailable when the session factory explicitly returns undefined')
  }
  assert.deepEqual(errors, [])
}

test('the per-session HUD presenter receives the exact admitted owner and candidate through SDK showHUD', { timeout: 30_000 }, async t => {
  await runHudBindingCase(t, true)
})

test('an undefined per-session HUD presenter suppresses the configured default through SDK showHUD', { timeout: 30_000 }, async t => {
  await runHudBindingCase(t, false)
})
