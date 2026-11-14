import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import test, { type TestContext } from 'node:test'
import { runInNewContext } from 'node:vm'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

type Candidate = Readonly<{ command: string; digest: string }>
type InstallIdentity = Readonly<{ candidate: Candidate }>
type InstallStatus = Readonly<{ candidate?: Candidate; digest: string; enabled: boolean; installed: boolean }>
type RealInstall = UserRaycastInstall & {
  status(): InstallStatus
  installedIdentity(): InstallIdentity | undefined
}
type Fixture = { install: RealInstall; sourceRoot: string; candidate: Candidate }

const cliSource = readFileSync(resolve(import.meta.dirname, '../scripts/raycast-packaged-desktop-proof.mjs'), 'utf8')
const branchStart = cliSource.indexOf('    if(preparedOwnedFilePicker){', cliSource.indexOf('let install,candidate,ownedFilePickerInputs'))
const branchEnd = cliSource.indexOf("    setupOwnership.registerDirectory(join(userData,'launcher/user-raycast-install'),'approved-extension-install-root')", branchStart)

function makeFixture(t: TestContext): Fixture {
  const root = mkdtempSync(join(tmpdir(), 'raycast-current-identity.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const sourceRoot = join(root, 'tiny-source')
  mkdirSync(sourceRoot, { mode: 0o700 })
  writeFileSync(join(sourceRoot, 'package.json'), JSON.stringify({
    name: 'current-identity-fixture',
    title: 'Current Identity Fixture',
    commands: [
      { name: 'check-files', title: 'Check Files', mode: 'view' },
      { name: 'replacement', title: 'Replacement', mode: 'view' },
    ],
  }), { mode: 0o600, flag: 'wx' })
  writeFileSync(join(sourceRoot, 'check-files.js'), '// inert fixture text; never evaluated\n', { mode: 0o600, flag: 'wx' })
  writeFileSync(join(sourceRoot, 'replacement.js'), '// inert replacement text; never evaluated\n', { mode: 0o600, flag: 'wx' })
  const install = new UserRaycastInstall(join(root, 'user-raycast-install')) as RealInstall
  const candidate = install.prepare(sourceRoot, 'check-files')
  install.approve(candidate.digest)
  install.enable()
  return { install, sourceRoot, candidate }
}

function runPreparedBranch(install: RealInstall, expected: Candidate): Candidate {
  assert.ok(branchStart >= 0 && branchEnd > branchStart, 'CLI source contains the prepared FilePicker branch')
  const context: {
    preparedOwnedFilePicker: true
    install: RealInstall
    candidate: Candidate | undefined
    ownedFilePickerScene: { OWNED_FILE_PICKER_DIGEST: string; OWNED_FILE_PICKER_COMMAND: string }
    setupOwnership: { registerDirectory(path: string, role: string): void }
    userData: string
    join: typeof join
    assert: typeof assert
  } = {
    preparedOwnedFilePicker: true,
    install,
    candidate: undefined,
    ownedFilePickerScene: {
      OWNED_FILE_PICKER_DIGEST: expected.digest,
      OWNED_FILE_PICKER_COMMAND: expected.command,
    },
    setupOwnership: { registerDirectory() {} },
    userData: '/inert/profile/user-data',
    join,
    assert,
  }
  runInNewContext(cliSource.slice(branchStart, branchEnd), context)
  assert.ok(context.candidate)
  return context.candidate
}

test('prepared branch resolves the approved current install when no stage remains', t => {
  const fixture = makeFixture(t)
  const status = fixture.install.status()
  assert.equal(status.candidate, undefined, 'Approval moved the candidate out of the pending stage')
  const identity = fixture.install.installedIdentity()
  assert.ok(identity)
  assert.equal(identity.candidate.command, 'check-files')
  assert.equal(identity.candidate.digest, fixture.candidate.digest)

  const selected = runPreparedBranch(fixture.install, fixture.candidate)
  assert.equal(selected.command, identity.candidate.command)
  assert.equal(selected.digest, identity.candidate.digest)
})

test('prepared branch selects authenticated current identity while a replacement is pending', t => {
  const fixture = makeFixture(t)
  const replacement = fixture.install.prepare(fixture.sourceRoot, 'replacement')
  assert.equal(replacement.command, 'replacement')
  assert.equal(fixture.install.status().candidate?.command, 'replacement')
  const identity = fixture.install.installedIdentity()
  assert.ok(identity)
  assert.equal(identity.candidate.command, 'check-files')

  const selected = runPreparedBranch(fixture.install, fixture.candidate)
  assert.equal(selected.command, 'check-files')
  assert.equal(selected.digest, identity.candidate.digest)
})

test('prepared branch rejects an authenticated but disabled current install', t => {
  const fixture = makeFixture(t)
  fixture.install.disable()
  assert.equal(fixture.install.status().installed, true)
  assert.equal(fixture.install.status().enabled, false)
  assert.throws(() => runPreparedBranch(fixture.install, fixture.candidate))
})
