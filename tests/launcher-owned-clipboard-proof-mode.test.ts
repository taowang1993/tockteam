import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { linkSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import type { UserRaycastCandidate } from '../src/user-raycast-install.ts'
import * as proofModes from '../src/launcher-proof-mode.ts'

const flag = '--tockteam-launcher-owned-clipboard-proof'
const approvalEnv = 'TOCKTEAM_LAUNCHER_OWNED_CLIPBOARD_APPROVED'
const fixture = Object.freeze({
  extensionId: 'owned-clipboard-proof',
  command: 'show',
  digest: '607018cca62a997cee05eb8c79dfa3716ed1cc6b956574882b34a696b3f4d8d0',
})
const documentText = 'Owned Clipboard Proof Document.\nSynthetic first-party fixture.\n'
const documentHash = '66ef90586aebdbfdfdeafac55dfde694659ab6cbb7a99c70dfd0962cdb7afdda'
const imageBytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
const imageHash = '431ced6916a2a21a156e38701afe55bbd7f88969fbbfc56d7fe099d47f265460'
const currentText = 'Owned Current Action Clipboard Text'
const legacyText = 'Owned Legacy Action Clipboard Text'
const finalText = 'TockLauncher Clipboard Check Complete'
const richText = 'Owned Rich Clipboard Text'
const richHtml = '<p>Owned <strong>Rich Clipboard Text</strong></p>'
const userDataDir = '/private/tmp/raycast-packaged-desktop.noindex-Clip1/user-data'
const base = {
  isPackaged: true,
  packagedSmokeEnabled: true,
  inactiveRequested: true,
  clipboardApprovalRequested: true,
  denyEffectsRequested: true,
  ipcConnected: true,
  nonce: 'a'.repeat(64),
  explicitUserDataDir: true,
  userDataDir,
  argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir, flag],
}
type Candidate = Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest' | 'mode'>
type ClipboardRequest = UserRaycastClipboardWrite | string
type RequestGate = (candidate: Candidate, assetsPath: string, request: ClipboardRequest) => boolean

function makePrivateRoot(t: TestContext): string {
  const root = realpathSync(mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-owned-clipboard-mode-')))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  return root
}

function copyRequest(content: unknown, concealed = false): UserRaycastClipboardWrite {
  return { kind: 'copy', content: content as { text?: string; html?: string; file?: string }, concealed }
}

function assetFixture(t: TestContext) {
  const root = makePrivateRoot(t)
  const assetsPath = join(root, 'assets')
  mkdirSync(assetsPath, { mode: 0o700 })
  const documentPath = join(assetsPath, 'clipboard-document.txt')
  const imagePath = join(assetsPath, 'clipboard-image.png')
  writeFileSync(documentPath, documentText, { flag: 'wx', mode: 0o600 })
  writeFileSync(imagePath, imageBytes, { flag: 'wx', mode: 0o600 })
  assert.equal(createHash('sha256').update(documentText).digest('hex'), documentHash)
  assert.equal(createHash('sha256').update(imageBytes).digest('hex'), imageHash)
  assert.deepEqual([imageBytes.readUInt32BE(16), imageBytes.readUInt32BE(20)], [1, 1])
  return { root, assetsPath, documentPath, imagePath }
}

function requestGate(): RequestGate {
  const gate = (proofModes as unknown as { isOwnedClipboardProofRequest?: RequestGate }).isOwnedClipboardProofRequest
  assert.equal(typeof gate, 'function', 'The owned clipboard request gate must be exported')
  assert.ok(gate)
  return gate
}

test('owned clipboard mode requires one authenticated, inactive packaged first-use profile and approval marker', () => {
  const resolved = proofModes.resolveLauncherProofMode(base)
  assert.deepEqual(resolved.ownedClipboard, fixture)
  assert.equal(proofModes.LAUNCHER_OWNED_CLIPBOARD_APPROVED_ENV, approvalEnv)
  assert.equal(resolved.installedFirstUse && resolved.inactive && !resolved.hidden, true)
  assert.ok(Object.isFrozen(resolved) && Object.isFrozen(resolved.ownedClipboard))

  for (const patch of [
    { clipboardApprovalRequested: false },
    { inactiveRequested: false },
    { packagedSmokeEnabled: false },
    { isPackaged: false },
    { explicitUserDataDir: false },
    { userDataDir: '/private/tmp/ordinary-profile' },
    { userDataDir: userDataDir + '/..' },
    { userDataDir: '/private/tmp/raycast-packaged-desktop.noindex-Clip2/user-data' },
    { ipcConnected: false },
    { nonce: undefined },
    { nonce: 'invalid' },
    { denyEffectsRequested: false },
    { hiddenRequested: true },
    { foregroundApprovalRequested: true },
    { argv: base.argv.filter(value => value !== flag) },
    { argv: base.argv.filter(value => value !== proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG) },
  ]) assert.throws(() => proofModes.resolveLauncherProofMode({ ...base, ...patch }), /proof|Hidden|approval/u)

  for (const argv of [
    [...base.argv, flag],
    [...base.argv, proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG],
    [...base.argv, '--user-data-dir=' + userDataDir],
    [...base.argv, '--toggle'],
    [...base.argv, '/foreign-document'],
    [...base.argv, '--tockteam-launcher-unknown-proof'],
    [...base.argv, proofModes.LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG],
    base.argv.map(value => value.startsWith('--user-data-dir=') ? '--user-data-dir' : value),
  ]) assert.throws(() => proofModes.resolveLauncherProofMode({ ...base, argv }), /proof|select one/u)

  assert.throws(() => proofModes.resolveLauncherProofMode({
    ...base, clipboardApprovalRequested: true, argv: base.argv.filter(value => value !== flag),
  }), /approval|proof/u, 'The wrapper marker cannot authorize an ordinary mode')

  const ordinary = proofModes.resolveLauncherProofMode({
    ...base,
    clipboardApprovalRequested: false,
    argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir],
  })
  assert.equal(ordinary.ownedClipboard, undefined)
})

test('existing application-open mode keeps its separate approval and identity', () => {
  const appOpenFlag = proofModes.LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FLAG
  const opened = proofModes.resolveLauncherProofMode({
    ...base,
    clipboardApprovalRequested: false,
    applicationOpenApprovalRequested: true,
    argv: ['electron', proofModes.LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userDataDir, appOpenFlag],
  })
  assert.deepEqual(opened.ownedApplicationOpen, proofModes.LAUNCHER_OWNED_APPLICATION_OPEN_FIXTURE)
  assert.equal(opened.ownedClipboard, undefined)
})

test('clipboard request gate accepts only the fixed text, rich text, clear, and owned file writes', t => {
  const { root, assetsPath, documentPath, imagePath } = assetFixture(t)
  const candidate: Candidate = { ...fixture }
  const gate = requestGate()
  const accepts = (chosen: Candidate, request: ClipboardRequest, assets = assetsPath): boolean => gate(chosen, assets, request)

  for (const value of [currentText, legacyText, finalText]) assert.equal(accepts(candidate, value), true)
  assert.equal(accepts(candidate, { kind: 'clear' }), true)
  assert.equal(accepts(candidate, copyRequest({ text: '42' })), true)
  assert.equal(accepts(candidate, copyRequest({ text: richText, html: richHtml }, true)), true)
  assert.equal(accepts(candidate, copyRequest({ file: documentPath })), true)
  assert.equal(accepts(candidate, copyRequest({ file: imagePath })), true)

  for (const value of [
    'foreign clipboard text', currentText + ' ', '42', '',
    copyRequest({ text: currentText }),
    copyRequest({ text: '42' }, true),
    copyRequest({ text: '43' }),
    copyRequest({ text: richText, html: richHtml }),
    copyRequest({ text: richText, html: '<p>Changed Rich Text</p>' }, true),
    copyRequest({ text: richText, html: richHtml, extra: true } as unknown),
    copyRequest({ file: join(root, 'foreign.txt') }),
    copyRequest({ text: '42', extra: true } as unknown),
  ]) assert.equal(accepts(candidate, value as ClipboardRequest), false)

  for (const patch of [
    { extensionId: 'foreign' }, { command: 'foreign' }, { digest: 'f'.repeat(64) },
    { mode: 'view' as const }, { mode: 'no-view' as const }, { mode: 'menu-bar' as const },
  ]) assert.equal(accepts({ ...candidate, ...patch } as unknown as Candidate, finalText), false)

  const linked = join(root, 'clipboard-document-hardlink.txt')
  linkSync(documentPath, linked)
  assert.equal(accepts(candidate, copyRequest({ file: documentPath })), false, 'A multiply linked owned file must be refused')
  rmSync(linked)
  assert.equal(accepts(candidate, copyRequest({ file: documentPath })), true)

  const foreignText = join(root, 'foreign-document.txt')
  writeFileSync(foreignText, documentText, { flag: 'wx', mode: 0o600 })
  rmSync(documentPath)
  symlinkSync(foreignText, documentPath)
  assert.equal(accepts(candidate, copyRequest({ file: documentPath })), false, 'A symlinked owned document must be refused')
  rmSync(documentPath)
  writeFileSync(documentPath, 'Changed owned clipboard document', { flag: 'wx', mode: 0o600 })
  assert.equal(accepts(candidate, copyRequest({ file: documentPath })), false, 'Changed owned document bytes must be refused')
  writeFileSync(documentPath, documentText)
  assert.equal(accepts(candidate, copyRequest({ file: documentPath })), true)

  const linkedAssets = join(root, 'assets-alias')
  symlinkSync(assetsPath, linkedAssets)
  assert.equal(accepts(candidate, copyRequest({ file: join(linkedAssets, 'clipboard-document.txt') }), linkedAssets), false,
    'A symlinked assets root must be refused')

  const linkedImage = join(root, 'clipboard-image-hardlink.png')
  linkSync(imagePath, linkedImage)
  assert.equal(accepts(candidate, copyRequest({ file: imagePath })), false, 'A multiply linked image must be refused')
  rmSync(linkedImage)
  rmSync(imagePath)
  writeFileSync(imagePath, Buffer.from(imageBytes).fill(0), { flag: 'wx', mode: 0o600 })
  assert.equal(accepts(candidate, copyRequest({ file: imagePath })), false, 'Changed owned image bytes must be refused')
})
