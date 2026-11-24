import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'

export const KEYBOARD_SESSION_INPUT_ROOT = join(import.meta.dirname, 'fixtures', 'raycast-keyboard-session')
export const KEYBOARD_SESSION_COMMAND = 'session'
export const KEYBOARD_SESSION_EXTENSION = 'keyboard-voiceover-check'
export const KEYBOARD_SESSION_TITLE = 'Keyboard and VoiceOver Check'
export const KEYBOARD_SESSION_DIGEST = 'e46041f3b0dec5a26c0899776d5ab1e1cadfb0499b05b2e8c4f977feae21d042'
export const KEYBOARD_SESSION_PROGRESS_SCHEMA = 'tockteam-keyboard-voiceover-progress/v1'

const members = Object.freeze({
  'package.json': Object.freeze({ bytes: 218, sha256: '97b60e7934aa09fa6aa3165e0c2fe5bc82e45c851c384ad45f8d46850f9458cc' }),
  'session.js': Object.freeze({ bytes: 14146, sha256: '3a9280f0b99d23d3d96300d09ec72c498cc726bc2227d244264b25438c35183c' }),
})
const countsKeys = Object.freeze([
  'searchChoices', 'toastRequests', 'toastCallsReturned', 'toastPrimary', 'toastSecondary',
  'confirmationRequests', 'confirmationResponses', 'confirmationConfirmed', 'confirmationDismissed',
  'formDateChanges', 'formDateSubmissions', 'actionDateChanges', 'dropdownSearches', 'dropdownChanges', 'tagChanges',
])
const flagKeys = Object.freeze([
  'formDateKindKnown', 'formDateFullDay', 'actionDateKindKnown', 'actionDateFullDay', 'dropdownGreenSearchSeen',
  'dropdownSelectionKnown', 'dropdownGreenSelected', 'tagSelectionKnown', 'tagHasRed', 'tagHasBlue',
])

function statIdentity(stat) {
  return Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeMs', 'ctimeMs'].map(key => [key, stat[key]]))
}

function readPinned(path, pin, label, expectedMode) {
  assert.equal(resolve(path), path, `${label} path must be canonical`)
  assert.equal(realpathSync(path), path, `${label} path must not be redirected`)
  const before = lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink(), `${label} must be a regular nonlink file`)
  assert.equal(before.uid, process.getuid(), `${label} must remain owned`)
  assert.equal(before.nlink, 1, `${label} must have one link`)
  if (expectedMode !== undefined) assert.equal(before.mode & 0o777, expectedMode, `${label} mode changed`)
  assert.equal(before.size, pin.bytes, `${label} size changed`)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const opened = fstatSync(fd)
    assert.deepEqual(statIdentity(opened), statIdentity(before), `${label} changed while opening`)
    const bytes = Buffer.alloc(pin.bytes)
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, Math.min(64 * 1024, bytes.length - offset), offset)
      assert.ok(count > 0, `${label} shortened while reading`)
      offset += count
    }
    const extra = Buffer.alloc(1)
    assert.equal(readSync(fd, extra, 0, 1, offset), 0, `${label} grew while reading`)
    assert.deepEqual(statIdentity(fstatSync(fd)), statIdentity(opened), `${label} descriptor changed while reading`)
    assert.deepEqual(statIdentity(lstatSync(path)), statIdentity(opened), `${label} path changed while reading`)
    assert.equal(realpathSync(path), path, `${label} path changed while reading`)
    const sha256 = createHash('sha256').update(bytes).digest('hex')
    assert.equal(sha256, pin.sha256, `${label} content changed`)
    return { bytes, identity: statIdentity(opened), sha256 }
  } finally {
    closeSync(fd)
  }
}

export function snapshotKeyboardSessionInput(inputRoot = KEYBOARD_SESSION_INPUT_ROOT) {
  assert.equal(inputRoot, KEYBOARD_SESSION_INPUT_ROOT, 'Only the pinned Keyboard and VoiceOver fixture is admitted')
  const root = lstatSync(inputRoot)
  assert.ok(root.isDirectory() && !root.isSymbolicLink(), 'Keyboard session fixture root must be a real directory')
  assert.equal(root.uid, process.getuid())
  assert.equal(realpathSync(inputRoot), inputRoot)
  assert.deepEqual(readdirSync(inputRoot).sort(), Object.keys(members).sort())
  const files = Object.fromEntries(Object.entries(members).map(([name, pin]) => {
    const read = readPinned(join(inputRoot, name), pin, `Keyboard session ${name}`)
    return [name, { identity: read.identity, bytes: read.bytes.length, sha256: read.sha256 }]
  }))
  return Object.freeze({ root: statIdentity(root), files: Object.freeze(files) })
}

export function prepareKeyboardSessionProof(fixtureRoot, userData, sourceSnapshot = snapshotKeyboardSessionInput()) {
  assert.equal(resolve(fixtureRoot), fixtureRoot)
  assert.match(userData, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u)
  const before = snapshotKeyboardSessionInput()
  assert.deepEqual(sourceSnapshot, before, 'Pinned Keyboard and VoiceOver fixture changed after input admission')
  const fixture = lstatSync(fixtureRoot)
  assert.ok(fixture.isDirectory() && !fixture.isSymbolicLink(), 'Staged extension fixture must be a real directory')
  assert.equal(fixture.uid, process.getuid())
  assert.equal(fixture.mode & 0o777, 0o700)
  assert.deepEqual(readdirSync(fixtureRoot), [], 'Staged extension fixture must start empty')
  const stagedFiles = {}
  for (const [name, pin] of Object.entries(members)) {
    const { bytes } = readPinned(join(KEYBOARD_SESSION_INPUT_ROOT, name), pin, `Keyboard session ${name}`)
    writeFileSync(join(fixtureRoot, name), bytes, { mode: 0o600, flag: 'wx' })
    const staged = readPinned(join(fixtureRoot, name), pin, `Staged Keyboard session ${name}`, 0o600)
    stagedFiles[name] = Object.freeze({ identity: staged.identity, bytes: staged.bytes.length, sha256: staged.sha256 })
  }
  const stagedRoot = lstatSync(fixtureRoot)
  assert.deepEqual(['dev', 'ino', 'uid', 'mode'].map(key => stagedRoot[key]),
    ['dev', 'ino', 'uid', 'mode'].map(key => fixture[key]), 'Staged fixture root identity changed')
  assert.deepEqual(readdirSync(fixtureRoot).sort(), Object.keys(members).sort(), 'Only the pinned manifest and entrypoint may be staged')
  assert.deepEqual(snapshotKeyboardSessionInput(), before, 'Pinned source files changed while staging')

  const catalog = new UserRaycastInstallCatalog({
    root: join(userData, 'launcher/user-raycast-catalog'),
    legacyRoot: join(userData, 'launcher/user-raycast-install'),
  })
  assert.equal(catalog.entries().length, 0, 'Keyboard verification requires a fresh extension catalog')
  assert.equal(catalog.pending(), undefined)
  const { id: installationId, install } = catalog.selected()
  const candidate = install.prepare(fixtureRoot, KEYBOARD_SESSION_COMMAND)
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.digest, candidate.title, candidate.mode],
    [KEYBOARD_SESSION_EXTENSION, KEYBOARD_SESSION_COMMAND, KEYBOARD_SESSION_DIGEST, KEYBOARD_SESSION_TITLE, undefined])
  install.approve(candidate.digest)
  install.enable()
  const status = install.status()
  assert.deepEqual([status.installed, status.enabled, status.digest], [true, true, KEYBOARD_SESSION_DIGEST])
  const support = install.prepareSupportDirectory(KEYBOARD_SESSION_EXTENSION, KEYBOARD_SESSION_DIGEST)
  assert.equal(realpathSync(support.path), support.path)
  return Object.freeze({
    identity: Object.freeze({ installationId, extensionId: candidate.extensionId, command: candidate.command, title: candidate.title, digest: candidate.digest }),
    install,
    supportPath: support.path,
    support,
    fixtureRoot,
    fixtureRootIdentity: statIdentity(stagedRoot),
    stagedFiles: Object.freeze(stagedFiles),
    startupArgs: Object.freeze(['--tockteam-launcher-owned-keyboard-session-proof']),
    inputSnapshot: before,
    stagedMembers: Object.keys(members),
  })
}

/** Recheck the exact staged bytes, file identities, source pins, and enabled command before launch. */
export function verifyPreparedKeyboardSessionProof(fixtures) {
  assert.ok(fixtures && fixtures.identity && fixtures.install, 'Prepared Keyboard session proof is unavailable')
  assert.deepEqual(snapshotKeyboardSessionInput(), fixtures.inputSnapshot, 'Pinned Keyboard and VoiceOver source changed after staging')
  assert.equal(resolve(fixtures.fixtureRoot), fixtures.fixtureRoot)
  assert.equal(realpathSync(fixtures.fixtureRoot), fixtures.fixtureRoot)
  const root = lstatSync(fixtures.fixtureRoot)
  assert.ok(root.isDirectory() && !root.isSymbolicLink() && root.uid === process.getuid(), 'Staged Keyboard session root changed')
  assert.deepEqual(['dev', 'ino', 'uid', 'mode'].map(key => root[key]),
    ['dev', 'ino', 'uid', 'mode'].map(key => fixtures.fixtureRootIdentity[key]), 'Staged Keyboard session root identity changed')
  assert.deepEqual(readdirSync(fixtures.fixtureRoot).sort(), Object.keys(members).sort(), 'Staged Keyboard session members changed')
  for (const [name, pin] of Object.entries(members)) {
    const staged = readPinned(join(fixtures.fixtureRoot, name), pin, `Staged Keyboard session ${name}`, 0o600)
    assert.deepEqual(staged.identity, fixtures.stagedFiles[name].identity, `Staged Keyboard session ${name} identity changed`)
  }
  const status = fixtures.install.status(), identity = fixtures.install.installedIdentity()
  assert.deepEqual([status.installed, status.enabled, status.digest], [true, true, KEYBOARD_SESSION_DIGEST],
    'Keyboard session extension approval changed before launch')
  assert.deepEqual([identity?.candidate.extensionId, identity?.candidate.command, identity?.candidate.digest],
    [KEYBOARD_SESSION_EXTENSION, KEYBOARD_SESSION_COMMAND, KEYBOARD_SESSION_DIGEST], 'Installed Keyboard session identity changed before launch')
  assert.equal(realpathSync(fixtures.supportPath), fixtures.supportPath, 'Keyboard session support path changed')
  return Object.freeze({ extensionId: KEYBOARD_SESSION_EXTENSION, command: KEYBOARD_SESSION_COMMAND,
    digest: KEYBOARD_SESSION_DIGEST, fixtureRoot: fixtures.fixtureRoot, stagedMemberCount: Object.keys(members).length })
}

export async function openKeyboardSessionCommand({ page, fixtures, phase, activeChildren, signal, waitMs = 15000 }) {
  assert.ok(page && typeof page.locator === 'function')
  assert.equal(typeof phase, 'function')
  assert.equal(typeof activeChildren, 'function')
  assert.ok(Number.isSafeInteger(waitMs) && waitMs > 0 && waitMs <= 15000)
  signal.throwIfAborted()
  assert.deepEqual(activeChildren(), [], 'Keyboard session setup requires no running extension command')
  phase('keyboard-session-command-opening')
  const search = page.locator('#launcher-search')
  await search.waitFor({ state: 'visible', timeout: waitMs })
  await search.fill(KEYBOARD_SESSION_TITLE, { timeout: waitMs })
  const selected = page.locator(`[data-result-id="user-raycast:${fixtures.identity.installationId}:${KEYBOARD_SESSION_COMMAND}"][aria-selected="true"]`)
  await selected.waitFor({ state: 'visible', timeout: waitMs })
  assert.equal(await selected.count(), 1, 'Expected exactly the fixed Keyboard and VoiceOver command')
  signal.throwIfAborted()
  assert.deepEqual(activeChildren(), [], 'Keyboard command owner changed before opening')
  await search.press('Enter', { timeout: waitMs })
  await page.getByText('Form Date', { exact: true }).waitFor({ state: 'visible', timeout: waitMs })
  const children = activeChildren()
  assert.equal(children.length, 1, 'Expected one owned Keyboard and VoiceOver child')
  phase('keyboard-session-command-ready-observed')
  return Object.freeze({ commandOpenRequestedByRunner: true, commandOpenByAppScopedAutomation: true,
    runnerSentGlobalKeyboardInput: false, childWitnesses: children })
}

export async function waitForKeyboardSessionSelections({ page, phase, activeChildren, signal, childWitnesses,
  waitMs = 20 * 60_000, sessionId, normalQuit, onObservation }) {
  assert.ok(Number.isSafeInteger(waitMs) && waitMs > 0 && waitMs <= 30 * 60_000)
  const choices = [
    { key: 'dropdown', text: 'Green Search Yes · Green Selected Yes', stage: 'keyboard-session-dropdown-selection-observed', message: 'The Green choice is recorded.' },
    { key: 'tags', text: 'Red Removed · Blue Present', stage: 'keyboard-session-tag-selection-observed', message: 'The tag choices are recorded.' },
  ]
  signal.throwIfAborted()
  assert.deepEqual(activeChildren(), childWitnesses, 'Keyboard command child changed before operator input')
  const watch = async choice => {
    try {
      await page.waitForFunction(expected => {
        const text = typeof expected === 'string' ? expected : expected.text
        return [...document.querySelectorAll('form')].some(form => {
          const leaves = [...form.querySelectorAll('*')].filter(element => !element.childElementCount)
            .map(element => (element.textContent ?? '').trim())
          return (typeof expected === 'string' || leaves.includes(expected.sessionId))
            && leaves.some(value => value.includes(text))
        })
      }, sessionId ? { text: choice.text, sessionId } : choice.text, { timeout: waitMs })
    } catch (error) {
      signal.throwIfAborted()
      if (page.isClosed?.()) return false
      throw error
    }
    signal.throwIfAborted()
    const children = activeChildren()
    if (children.length === 0 && sessionId && normalQuit) {
      // The frame reported this exact session before its child retired. The retained Main exit confirms the quit.
      assert.deepEqual(await normalQuit, { code: 0, signal: null })
    } else {
      assert.deepEqual(children, childWitnesses, 'Keyboard command child changed during operator input')
    }
    phase(choice.stage, choice.message)
    return true
  }
  const results = await Promise.allSettled(choices.map(watch))
  const checks = {}, errors = {}, statuses = []
  for (const [index, choice] of choices.entries()) {
    const result = results[index]
    checks[choice.key] = result.status === 'fulfilled' && result.value
    if (checks[choice.key]) statuses.push(choice.text)
    if (result.status === 'rejected') errors[choice.key] = String(result.reason).slice(0, 512)
  }
  const observation = Object.freeze({ statuses, pickerChecks: Object.freeze(checks), errors: Object.freeze(errors),
    allPickerChecksPassed: statuses.length === choices.length, runnerSentGlobalKeyboardInput: false,
    voiceOverSpeechObservedByRunner: false, physicalKeypressObservedByRunner: false })
  onObservation?.(observation)
  const failure = results.find(result => result.status === 'rejected')
  if (failure) throw failure.reason
  return observation
}

export async function observeKeyboardSessionUntilQuit({ fixtures, waitForQuit, report, ...selectionOptions }) {
  const { sessionId } = readKeyboardSessionProgress(fixtures)
  const normalQuit = waitForQuit()
  report.flow = { children: [...selectionOptions.childWitnesses], statuses: [] }
  const observing = waitForKeyboardSessionSelections({
    ...selectionOptions, sessionId, normalQuit,
    onObservation: observation => {
      report.operatorObservation = observation
      report.flow.statuses = observation.statuses
    },
  }).catch(error => { report.selectionObservationError = String(error).slice(0, 512) })
  let exit
  try {
    exit = await normalQuit
  } finally {
    // The runner removes the private profile after shutdown, including on a partial run.
    try {
      const progress = readKeyboardSessionProgress(fixtures)
      assert.equal(progress.sessionId, sessionId, 'Keyboard session changed before its final readback')
      report.progress = progress
    } catch (error) { report.progressReadError = String(error).slice(0, 512) }
  }
  await observing
  return exit
}

export function readKeyboardSessionProgress(fixtures) {
  const directory = join(fixtures.supportPath, 'keyboard-voiceover-sessions')
  const stat = lstatSync(directory)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, process.getuid())
  assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(realpathSync(directory), directory)
  const entries = readdirSync(directory).sort()
  assert.equal(entries.length, 1, 'Exactly one command session must be recorded')
  assert.match(entries[0], /^session-[a-f0-9-]{36}\.json$/u)
  const path = join(directory, entries[0])
  const before = lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1 && before.uid === process.getuid())
  assert.equal(before.mode & 0o777, 0o600)
  assert.ok(before.size > 0 && before.size <= 1024, 'Keyboard session progress exceeds its fixed bound')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  let value
  try {
    const opened = fstatSync(fd)
    assert.deepEqual(statIdentity(opened), statIdentity(before))
    const bytes = Buffer.alloc(before.size)
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0)
      offset += count
    }
    const extra = Buffer.alloc(1)
    assert.equal(readSync(fd, extra, 0, 1, offset), 0)
    assert.deepEqual(statIdentity(fstatSync(fd)), statIdentity(opened))
    assert.deepEqual(statIdentity(lstatSync(path)), statIdentity(opened))
    assert.equal(realpathSync(path), path)
    value = JSON.parse(bytes.toString('utf8'))
  } finally {
    closeSync(fd)
  }
  assert.deepEqual(Object.keys(value).sort(), ['counts', 'flags', 'schema', 'sessionId'])
  assert.equal(value.schema, KEYBOARD_SESSION_PROGRESS_SCHEMA)
  assert.equal(entries[0], `session-${value.sessionId}.json`)
  assert.deepEqual(Object.keys(value.counts).sort(), [...countsKeys].sort())
  assert.deepEqual(Object.keys(value.flags).sort(), [...flagKeys].sort())
  for (const count of Object.values(value.counts)) assert.ok(Number.isSafeInteger(count) && count >= 0 && count <= 999999)
  for (const flag of Object.values(value.flags)) assert.equal(typeof flag, 'boolean')
  const { counts, flags } = value
  const pickerChecks = Object.freeze({
    dropdown: counts.dropdownSearches >= 1 && counts.dropdownChanges >= 1 && flags.dropdownGreenSearchSeen
      && flags.dropdownSelectionKnown && flags.dropdownGreenSelected,
    tags: counts.tagChanges >= 2 && flags.tagSelectionKnown && !flags.tagHasRed && flags.tagHasBlue,
  })
  const callbackChecks = Object.freeze({
    dropdownAndTags: pickerChecks.dropdown && pickerChecks.tags,
    search: counts.searchChoices >= 1,
    bothToastActions: counts.toastPrimary >= 1 && counts.toastSecondary >= 1 && counts.toastCallsReturned >= 2,
    twoDismissalResponses: counts.confirmationRequests >= 2 && counts.confirmationResponses >= 2 && counts.confirmationDismissed >= 2,
    formDate: counts.formDateChanges >= 1 && counts.formDateSubmissions >= 1 && flags.formDateKindKnown && flags.formDateFullDay,
    actionDate: counts.actionDateChanges >= 1 && flags.actionDateKindKnown && !flags.actionDateFullDay,
  })
  return Object.freeze({ sessionId: value.sessionId, counts: Object.freeze(value.counts), flags: Object.freeze(value.flags),
    pickerChecks, callbackChecks, allCallbackChecksPassed: Object.values(callbackChecks).every(Boolean),
    runnerSentGlobalKeyboardInput: false, voiceOverSpeechObservedByRunner: false, physicalKeypressObservedByRunner: false })
}
