import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { snapshotUserRaycastAlertOptions, type UserRaycastAlertRequest } from '../src/user-raycast-alert-contract.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { createUserRaycastStorage } from '../src/user-raycast-storage.ts'

type Choices = Readonly<{ get(request: UserRaycastAlertRequest): boolean | undefined; set(request: UserRaycastAlertRequest, value: boolean): void }>
type AlertChoicesInstall = UserRaycastInstall & {
  confirmationChoices(extensionId: string, command: string, expectedDigest: string): Choices
  resetConfirmationDialogs(command: string, expectedDigest: string): void
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-alert-choices-')), source = join(root, 'source')
  const install = new UserRaycastInstall(join(root, 'install'))
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'alert-choices-fixture', title: 'Alert Choices Fixture', commands: [
    { name: 'first', mode: 'no-view' }, { name: 'second', mode: 'view' },
  ] }))
  for (const name of ['first', 'second']) writeFileSync(join(source, `${name}.js`), 'exports.default=function FirstParty(){}')
  const selected = install.prepare(source, 'first')
  install.approve(selected.digest); install.enable()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return { root, source, install, selected, choices: install as AlertChoicesInstall }
}

const question = (title: string, remember = true): UserRaycastAlertRequest => snapshotUserRaycastAlertOptions({
  title, message: 'Continue with the reviewed action?', rememberUserChoice: remember,
  primaryAction: { title: 'Continue', style: 'default' }, dismissAction: { title: 'Cancel', style: 'cancel' },
}).request

test('remembered decisions persist cold per command and preserve both accepted answers', async t => {
  const f = fixture(t), storage = createUserRaycastStorage(f.install.statePath(f.selected.extensionId))
  await storage.setItem('Keep', 'Local Storage Value')
  const localStoragePath = f.install.statePath(f.selected.extensionId) + '.local-storage.v1.json', localStorageBefore = readFileSync(localStoragePath)
  const choices = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest)
  const proceed = question('Delete This Item?'), skip = question('Run This Again?')
  assert.equal(choices.get(proceed), undefined)
  choices.set(proceed, true); choices.set(skip, false)
  assert.equal(choices.get(proceed), true)
  assert.equal(choices.get(skip), false)
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'second', f.selected.digest).get(proceed), undefined)
  const cold = new UserRaycastInstall(join(f.root, 'install')) as AlertChoicesInstall
  assert.equal(cold.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).get(proceed), true)
  assert.equal(cold.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).get(skip), false)
  assert.deepEqual(readFileSync(localStoragePath), localStorageBefore)
  assert.equal(await storage.getItem('Keep'), 'Local Storage Value')
  assert.equal(existsSync(f.install.statePath(f.selected.extensionId)), false)
})

test('the normalized complete question defines an independent remembered choice', t => {
  const f = fixture(t), choiceStore = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest)
  const base = question('Review This?')
  choiceStore.set(base, true)
  const variants = [
    question('Review This?', false),
    { ...base, message: 'Changed message' },
    { ...base, primaryAction: { title: 'Proceed Anyway', style: 'default' as const } },
    { ...base, dismissAction: { title: 'Go Back', style: 'cancel' as const } },
    { ...base, primaryAction: { title: 'Review This?', style: 'destructive' as const } },
    { ...base, icon: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=' },
  ]
  for (const variant of variants) assert.equal(choiceStore.get(variant), undefined)
  choiceStore.set(base, false)
  assert.equal(choiceStore.get(base), false, 'updating one normalized question replaces its old answer')
})

test('reset invalidates every handle captured before reset and leaves other commands intact', t => {
  const f = fixture(t), stale = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest)
  const other = f.choices.confirmationChoices(f.selected.extensionId, 'second', f.selected.digest)
  const questionA = question('Reset This?'), questionB = question('Keep This?')
  stale.set(questionA, true); other.set(questionB, false)
  f.choices.resetConfirmationDialogs('first', f.selected.digest)
  const fresh = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest)
  assert.equal(fresh.get(questionA), undefined)
  try { stale.set(questionA, true) } catch { /* A stale bound handle may explicitly refuse the write. */ }
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).get(questionA), undefined)
  fresh.set(questionA, false)
  assert.equal(fresh.get(questionA), false, 'a new binding may persist after reset')
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'second', f.selected.digest).get(questionB), false)
})

test('remembered choices require enabled exact identity, while selected-command reset is allowed when disabled', t => {
  const f = fixture(t), q = question('Exact Identity?')
  for (const [extension, command, digest] of [
    ['foreign-extension', 'first', f.selected.digest], [f.selected.extensionId, 'missing', f.selected.digest],
    [f.selected.extensionId, 'first', '0'.repeat(64)],
  ]) assert.throws(() => f.choices.confirmationChoices(extension!, command!, digest!), /identity|approved|enabled|command|available/iu)
  assert.throws(() => f.choices.resetConfirmationDialogs('first', '0'.repeat(64)), /identity|digest|installed|changed/iu)
  f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).set(q, true)
  f.install.disable()
  assert.throws(() => f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest), /enabled|approved|available/iu)
  f.choices.resetConfirmationDialogs('first', f.selected.digest)
  f.install.enable()
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).get(q), undefined)
})

test('corrupt and linked choice stores fail without replacing the referenced data', t => {
  const f = fixture(t), q = question('Persist Safely?'), choices = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest)
  choices.set(q, true)
  const path = `${f.install.statePath(f.selected.extensionId)}.confirmation-dialogs.v1.json`
  const victim = join(f.root, 'victim.json')
  writeFileSync(victim, 'Keep Exact Victim Bytes')
  unlinkSync(path); symlinkSync(victim, path)
  assert.throws(() => choices.set(question('Linked Write?'), false), /store|storage|changed|ancestry|invalid/iu)
  assert.equal(readFileSync(victim, 'utf8'), 'Keep Exact Victim Bytes')
  unlinkSync(path); writeFileSync(path, '{ malformed')
  const corrupt = readFileSync(path)
  assert.throws(() => choices.set(question('Corrupt Write?'), false), /choices are invalid or unavailable/iu)
  assert.deepEqual(readFileSync(path), corrupt)
})

test('answers stay in the installation-private state across update and recovery, and uninstall clears them', t => {
  const f = fixture(t), oldChoice = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest), q = question('Save Through Recovery?')
  oldChoice.set(q, true)
  const manifestPath = join(f.source, 'package.json'), manifest = JSON.parse(readFileSync(manifestPath, 'utf8')) as { version?: string }
  manifest.version = '2.0.0'; writeFileSync(manifestPath, JSON.stringify(manifest))
  const newer = f.install.prepare(f.source, 'first'); f.install.approve(newer.digest); f.install.enable()
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', newer.digest).get(q), undefined)
  f.choices.confirmationChoices(f.selected.extensionId, 'first', newer.digest).set(q, false)
  assert.throws(() => oldChoice.set(q, false), /enabled|identity|approved/iu)
  f.choices.resetConfirmationDialogs('first', newer.digest)
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', newer.digest).get(q), undefined)
  f.install.recoverPrevious(); f.install.enable()
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).get(q), true)
  f.install.remove()
  const fresh = f.install.prepare(f.source, 'first'); f.install.approve(fresh.digest); f.install.enable()
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', fresh.digest).get(q), undefined)
})

test('the 256-answer limit preserves earlier choices and large displayed text is hashed before storage', t => {
  const f = fixture(t), choices = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest)
  let accepted = 0, rejected = false
  for (let index = 0; index < 257; index++) {
    try { choices.set(question(`Bounded Question ${index}`), true); accepted++ }
    catch { rejected = true; break }
  }
  assert.equal(accepted, 256)
  assert.equal(rejected, true)
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).get(question('Bounded Question 0')), true)

  const largeFixture = fixture(t)
  const large = largeFixture.choices.confirmationChoices(largeFixture.selected.extensionId, 'first', largeFixture.selected.digest)
  let wrote = 0
  for (let index = 0; index < 20; index++) {
    large.set({ ...question(`Large ${index}`), message: 'm'.repeat(4000) }, false)
    wrote++
  }
  assert.equal(wrote, 20, 'large display text is reduced to a question identity before persistence')
  assert.equal(large.get({ ...question('Large 19'), message: 'm'.repeat(4000) }), false)
  assert.equal(f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest).get(question('Bounded Question 0')), true)
})

test('oversized snapshots and replaced storage directories are preserved and cannot receive late answers', t => {
  const f = fixture(t), choices = f.choices.confirmationChoices(f.selected.extensionId, 'first', f.selected.digest), q = question('Original Question?')
  choices.set(q, true)
  const path = `${f.install.statePath(f.selected.extensionId)}.confirmation-dialogs.v1.json`, valid = readFileSync(path)
  writeFileSync(path, Buffer.concat([valid, Buffer.alloc(65537, ' ')]))
  const oversized = readFileSync(path)
  assert.throws(() => choices.get(q), /invalid|unavailable/iu)
  assert.throws(() => choices.set(q, false), /invalid|unavailable/iu)
  assert.deepEqual(readFileSync(path), oversized)
  const state = join(f.root, 'install', 'state')
  renameSync(state, `${state}.retained`); mkdirSync(state)
  writeFileSync(path, valid)
  assert.throws(() => choices.set(q, false), /invalid|unavailable/iu)
  assert.deepEqual(readFileSync(path), valid)
  assert.deepEqual(readFileSync(join(`${state}.retained`, `${f.selected.extensionId}.json.confirmation-dialogs.v1.json`)), oversized)
})
