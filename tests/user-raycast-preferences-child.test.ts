import assert from 'node:assert/strict'
import fs, { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { test, type TestContext } from 'node:test'
import { stop } from 'esbuild'
// @ts-expect-error First-party build helper is JavaScript.
import { buildUserRaycast } from '../scripts/user-raycast-build.mjs'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'

const preferenceDefinitions = [
  { name: 'flag', type: 'checkbox', default: false },
  { name: 'prefix', type: 'textfield', default: 'extension' },
  { name: 'platformChoice', type: 'textfield', default: { macOS: 'Mac Choice', Windows: 'Other' } },
  { name: 'numericDefault', type: 'textfield', default: 7 },
  { name: 'missingText', type: 'textfield' },
  { name: 'missingCheckbox', type: 'checkbox' },
  { name: 'unsetPicker', type: 'appPicker' },
]

async function fixture(t: TestContext, preferences: unknown[], code: (root: string) => string) {
  let root: string | undefined
  const children = observeSpawnedChildren(t), retirements = new Set<CapturedChildRetirement>()
  const managers: UserRaycastManager[] = []
  t.after(async () => {
    try {
      for (const manager of managers) await manager.close()
      for (const receipt of retirements) {
        receipt.assertRetired()
        t.diagnostic(`Retired preference fixture child: ${receipt.pid}`)
      }
      if (root) {
        rmSync(root, { recursive: true })
        assert.equal(existsSync(root), false)
        t.diagnostic(`Removed preference fixture root: ${basename(root)}`)
      }
    } finally {
      await stop()
    }
  })

  root = mkdtempSync(join(tmpdir(), 'tockteam-raycast-preferences-child-'))
  const source = join(root, 'source'), runtime = join(root, 'runtime'), installRoot = join(root, 'installed')
  const install = new UserRaycastInstall(installRoot), messages: UserRaycastMessage[] = [], errors: string[] = []
  await buildUserRaycast(runtime)
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'preferences-child-fixture', title: 'Preferences Child Fixture',
    preferences, commands: [{ name: 'run', mode: 'no-view', preferences: [{ name: 'prefix', type: 'textfield', default: 'command' }] }],
  }))
  writeFileSync(join(source, 'run.js'), code(root))
  const candidate = install.prepare(source, 'run')
  install.approve(candidate.digest)
  install.enable()
  const makeManager = (activeInstall = install, ownerId = 901) => {
    const manager = new UserRaycastManager({ install: activeInstall, runtime, nodePath: process.execPath,
      artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
      onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error.message),
      presentHud: async (owner, _request, current, signal) => {
        assert.equal(owner.webContentsId, ownerId)
        assert.ok(current(), 'The owned HUD belongs to the live command')
        assert.equal(signal.aborted, false)
        return { closed: Promise.resolve(), close: () => {} }
      },
    })
    managers.push(manager)
    return manager
  }
  return { root, installRoot, install, candidate, messages, errors, children, retirements, makeManager }
}

async function runCommand(f: Awaited<ReturnType<typeof fixture>>, manager: UserRaycastManager, ownerId = 901) {
  f.messages.length = 0
  f.errors.length = 0
  const opening = manager.start({ webContentsId: ownerId }), pid = manager.childPid
  assert.ok(pid, 'The approved command starts in its own child process group')
  f.retirements.add(f.children.capture(pid))
  await opening
  const deadline = Date.now() + 5000
  while (!f.messages.some(message => message.type === 'outcome') && !f.errors.length && Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  assert.deepEqual(f.errors, [])
  const toast = f.messages.findLast(message => message.type === 'toast')
  assert.ok(toast, `The child did not return its preferences: ${JSON.stringify(f.messages)}`)
  assert.equal(typeof toast.title, 'string', 'The child returns its preference values in a HUD payload')
  const outcome = f.messages.find(message => message.type === 'outcome')
  assert.ok(outcome?.type === 'outcome' && outcome.succeeded, 'The command completes successfully')
  return JSON.parse(String(toast.title)) as Record<string, unknown>
}

const defaultCode = `
  const {getPreferenceValues,showHUD}=require('@raycast/api');
  global.fetch=()=>{throw Error('Network prohibited')};
  exports.default=async()=>showHUD(JSON.stringify(getPreferenceValues()));
`

test('approved command preferences preserve supported defaults in the child API', async t => {
  const f = await fixture(t, preferenceDefinitions, () => defaultCode)
  const values = await runCommand(f, f.makeManager())
  assert.deepEqual(values, {
    flag: false,
    prefix: 'command',
    platformChoice: 'Mac Choice',
    numericDefault: 7,
    missingText: '',
    missingCheckbox: false,
  })
})

test('saved command preferences reach the child after a cold reopen', async t => {
  const f = await fixture(t, preferenceDefinitions, () => defaultCode)
  const snapshot = f.install.preferences('run', f.candidate.digest)
  f.install.updatePreferences('run', f.candidate.digest, snapshot.revision, {
    flag: true, prefix: 'Saved', platformChoice: 'Saved Mac', numericDefault: 0, missingText: '',
  })
  const coldInstall = new UserRaycastInstall(f.installRoot)
  const values = await runCommand(f, f.makeManager(coldInstall))
  assert.deepEqual(values, {
    flag: true,
    prefix: 'Saved',
    platformChoice: 'Saved Mac',
    numericDefault: 0,
    missingText: '',
    missingCheckbox: false,
  })
})

test('required preferences block import until saved and then allow a child launch', async t => {
  const required = [{ name: 'requiredText', type: 'textfield', required: true }]
  const f = await fixture(t, required, root => `
    require('node:fs').writeFileSync(${JSON.stringify(join(root, 'imported'))}, 'imported');
    const {getPreferenceValues,showHUD}=require('@raycast/api');
    global.fetch=()=>{throw Error('Network prohibited')};
    exports.default=async()=>showHUD(JSON.stringify(getPreferenceValues()));
  `)
  const manager = f.makeManager(), created: string[] = [], original = fs.mkdtempSync
  const mocked = t.mock.method(fs, 'mkdtempSync', (prefix: string) => {
    const path = original(prefix)
    if (prefix === join(tmpdir(), 'tockteam-user-raycast-')) created.push(path)
    return path
  })
  syncBuiltinESMExports()
  try {
    const opening = manager.start({ webContentsId: 901 })
    if (manager.childPid) f.retirements.add(f.children.capture(manager.childPid))
    await assert.rejects(opening, /required extension preferences/i)
  }
  finally { mocked.mock.restore(); syncBuiltinESMExports() }
  assert.equal(manager.childPid, undefined, 'Missing required settings reject before a child starts')
  assert.equal(existsSync(join(f.root, 'imported')), false, 'The command module is not imported while settings are missing')
  assert.equal(created.length, 1)
  for (const path of created) assert.equal(existsSync(path), false, 'A rejected launch removes its own temporary command workspace')

  const snapshot = f.install.preferences('run', f.candidate.digest)
  f.install.updatePreferences('run', f.candidate.digest, snapshot.revision, { requiredText: 'Ready' })
  const values = await runCommand(f, manager)
  assert.deepEqual(values, { requiredText: 'Ready', prefix: 'command' })
  assert.equal(existsSync(join(f.root, 'imported')), true, 'Saving the required value permits command import')
})

test('saved values made invalid by an update block import until their settings are reset', async t => {
  const f = await fixture(t, [{ name: 'language', type: 'dropdown', default: 'en', data: [{ value: 'en' }] }], root => `
    require('node:fs').writeFileSync(${JSON.stringify(join(root, 'imported'))}, 'imported');
    ${defaultCode}
  `)
  f.install.updatePreferences('run', f.candidate.digest, null, { language: 'en' })
  const path = join(f.root, 'source', 'package.json'), manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.preferences[0].default = 'fr'; manifest.preferences[0].data = [{ value: 'fr' }]
  writeFileSync(path, JSON.stringify(manifest))
  const newer = f.install.prepare(join(f.root, 'source'), 'run')
  f.install.approve(newer.digest); f.install.enable()
  const manager = f.makeManager(), opening = manager.start({ webContentsId: 901 })
  if (manager.childPid) f.retirements.add(f.children.capture(manager.childPid))
  await assert.rejects(opening, /saved extension preferences/u)
  assert.equal(manager.childPid, undefined)
  assert.equal(existsSync(join(f.root, 'imported')), false)
  const snapshot = f.install.preferences('run', newer.digest)
  assert.deepEqual(snapshot.invalidSaved, ['language'])
  f.install.updatePreferences('run', newer.digest, snapshot.revision, { language: null })
  assert.deepEqual(await runCommand(f, manager), { language: 'fr', prefix: 'command' })
})
