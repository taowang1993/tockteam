import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, normalize } from 'node:path'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

const extensionId = 'owned-clipboard-proof'
const command = 'show'
const title = 'Show Clipboard Proof'
const seededSkin = Object.freeze({ activeId: null, fallbackTheme: 'dark' })
const finalText = 'TockLauncher Clipboard Check Complete'
const clipboardDocumentText = 'Owned Clipboard Proof Document.\nSynthetic first-party fixture.\n'
const clipboardDocumentSha256 = '66ef90586aebdbfdfdeafac55dfde694659ab6cbb7a99c70dfd0962cdb7afdda'
const clipboardImagePng = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
const clipboardImageSha256 = '431ced6916a2a21a156e38701afe55bbd7f88969fbbfc56d7fe099d47f265460'

export const OWNED_CLIPBOARD_DOCUMENT_BASENAME = 'clipboard-document.txt'
export const OWNED_CLIPBOARD_DOCUMENT_TEXT = clipboardDocumentText
export const OWNED_CLIPBOARD_DOCUMENT_SHA256 = clipboardDocumentSha256
export const OWNED_CLIPBOARD_IMAGE_BASENAME = 'clipboard-image.png'
export const OWNED_CLIPBOARD_IMAGE_PNG = Buffer.from(clipboardImagePng)
export const OWNED_CLIPBOARD_IMAGE_SHA256 = clipboardImageSha256
export const OWNED_CLIPBOARD_IMAGE_DIMENSIONS = Object.freeze([1, 1])
export const OWNED_CLIPBOARD_FINAL_TEXT = finalText
export const OWNED_CLIPBOARD_PROOF_STARTUP_ARGUMENT = '--tockteam-launcher-owned-clipboard-proof'

export const OWNED_CLIPBOARD_PROOF_CASES = Object.freeze([
  Object.freeze({ id: 'current-action-copy', rowTitle: 'Current Action Copy', actionTitle: 'Copy Current Text', readyStatus: 'Current Action Copy Ready', successStatus: 'Current Action Copy Succeeded', kind: 'current-action' }),
  Object.freeze({ id: 'legacy-action-copy', rowTitle: 'Legacy Action Copy', actionTitle: 'Copy Legacy Text', readyStatus: 'Legacy Action Copy Ready', successStatus: 'Legacy Action Copy Succeeded', kind: 'legacy-action' }),
  Object.freeze({ id: 'direct-number-copy', rowTitle: 'Direct Number Copy', actionTitle: 'Copy Number Directly', readyStatus: 'Direct Number Copy Ready', successStatus: 'Direct Number Copy Succeeded', kind: 'direct-number' }),
  Object.freeze({ id: 'rich-text-copy', rowTitle: 'Rich Text Copy', actionTitle: 'Copy Rich Text', readyStatus: 'Rich Text Copy Ready', successStatus: 'Rich Text Copy Succeeded', kind: 'rich-text' }),
  Object.freeze({ id: 'owned-text-file-copy', rowTitle: 'Owned Text File Copy', actionTitle: 'Copy Owned Text File', readyStatus: 'Owned Text File Copy Ready', successStatus: 'Owned Text File Copy Succeeded', kind: 'text-file' }),
  Object.freeze({ id: 'owned-image-file-copy', rowTitle: 'Owned Image File Copy', actionTitle: 'Copy Owned Image File', readyStatus: 'Owned Image File Copy Ready', successStatus: 'Owned Image File Copy Succeeded', kind: 'image-file' }),
  Object.freeze({ id: 'clipboard-clear', rowTitle: 'Clipboard Clear', actionTitle: 'Clear Clipboard', readyStatus: 'Clipboard Clear Ready', successStatus: 'Clipboard Clear Succeeded', kind: 'clear' }),
  Object.freeze({ id: 'final-text-copy', rowTitle: 'Final Text Copy', actionTitle: 'Copy Completion Text', readyStatus: 'Final Text Copy Ready', successStatus: 'Final Text Copy Succeeded', kind: 'final-text' }),
])

const currentText = 'Owned Current Action Clipboard Text'
const legacyText = 'Owned Legacy Action Clipboard Text'
const directNumber = 42
const richText = 'Owned Rich Clipboard Text'
const richHtml = '<p>Owned <strong>Rich Clipboard Text</strong></p>'

const commandSource = `const React = require('react')
const { List, ActionPanel, Action, CopyToClipboardAction: copyToClipboardAction, Clipboard, environment } = require('@raycast/api')
const cases = ${JSON.stringify(OWNED_CLIPBOARD_PROOF_CASES)}
const documentPath = environment.assetsPath + '/${OWNED_CLIPBOARD_DOCUMENT_BASENAME}'
const imagePath = environment.assetsPath + '/${OWNED_CLIPBOARD_IMAGE_BASENAME}'
const currentText = ${JSON.stringify(currentText)}
const legacyText = ${JSON.stringify(legacyText)}
const directNumber = ${directNumber}
const richText = ${JSON.stringify(richText)}
const richHtml = ${JSON.stringify(richHtml)}
const finalText = ${JSON.stringify(finalText)}
const statuses = Object.fromEntries(cases.map(item => [item.id, item.readyStatus]))
const successStatuses = Object.fromEntries(cases.map(item => [item.id, item.successStatus]))

function OwnedClipboardProof() {
  const [rowStatuses, setRowStatuses] = React.useState(statuses)
  const [overallStatus, setOverallStatus] = React.useState('Clipboard Proof Ready')
  const complete = id => {
    setRowStatuses(previous => ({ ...previous, [id]: successStatuses[id] }))
    if (id === 'final-text-copy') setOverallStatus('TockLauncher Clipboard Check Complete')
  }
  const completeTextCopy = (id, expected) => async original => {
    if (original !== expected) throw Error('Clipboard callback did not receive the original copied argument')
    const actual = await Clipboard.readText()
    if (actual !== expected) throw Error('Clipboard text did not match the expected fixture value')
    complete(id)
  }
  const copyNumber = async () => {
    await Clipboard.copy(directNumber)
    const actual = await Clipboard.readText()
    if (actual !== String(directNumber)) throw Error('Clipboard number did not match the expected fixture value')
    complete('direct-number-copy')
  }
  const copyRichText = async () => {
    await Clipboard.copy({ text: richText, html: richHtml }, { concealed: true, transient: true })
    const actual = await Clipboard.read()
    if (!actual || actual.text !== richText || actual.html !== richHtml) throw Error('Clipboard rich text did not match the expected fixture values')
    complete('rich-text-copy')
  }
  const copyTextFile = async () => {
    await Clipboard.copy({ file: documentPath })
    const actual = await Clipboard.read()
    if (!actual || actual.file !== documentPath) throw Error('Clipboard text file did not match the owned fixture path')
    complete('owned-text-file-copy')
  }
  const copyImageFile = async () => {
    await Clipboard.copy({ file: imagePath })
    const actual = await Clipboard.read()
    if (!actual || actual.file !== imagePath) throw Error('Clipboard image file did not match the owned fixture path')
    complete('owned-image-file-copy')
  }
  const clearClipboard = async () => {
    await Clipboard.clear()
    const actual = await Clipboard.readText()
    if (actual !== undefined) throw Error('Clipboard was not empty after clear')
    complete('clipboard-clear')
  }
  const copyFinalText = async () => {
    await Clipboard.copy(finalText)
    const actual = await Clipboard.readText()
    if (actual !== finalText) throw Error('Final clipboard text did not match the expected completion value')
    complete('final-text-copy')
  }
  const actionFor = item => {
    switch (item.kind) {
      case 'current-action': return React.createElement(Action.CopyToClipboard, {
        title: item.actionTitle, content: currentText, onCopy: completeTextCopy(item.id, currentText),
      })
      case 'legacy-action': return React.createElement(copyToClipboardAction, {
        title: item.actionTitle, content: legacyText, onCopy: completeTextCopy(item.id, legacyText),
      })
      case 'direct-number': return React.createElement(Action, { title: item.actionTitle, onAction: copyNumber })
      case 'rich-text': return React.createElement(Action, { title: item.actionTitle, onAction: copyRichText })
      case 'text-file': return React.createElement(Action, { title: item.actionTitle, onAction: copyTextFile })
      case 'image-file': return React.createElement(Action, { title: item.actionTitle, onAction: copyImageFile })
      case 'clear': return React.createElement(Action, { title: item.actionTitle, onAction: clearClipboard })
      case 'final-text': return React.createElement(Action, { title: item.actionTitle, onAction: copyFinalText })
      default: throw Error('Unknown owned clipboard proof case')
    }
  }
  return React.createElement(List, null,
    React.createElement(List.Item, { id: 'owned-clipboard-proof-status', title: 'Clipboard Proof Status', subtitle: overallStatus }),
    ...cases.map(item => React.createElement(List.Item, {
      id: item.id,
      title: item.rowTitle,
      subtitle: rowStatuses[item.id],
      actions: React.createElement(ActionPanel, null, actionFor(item)),
    })),
  )
}

exports.default = OwnedClipboardProof
`

const manifest = Object.freeze({
  name: extensionId,
  title: 'Owned Clipboard Proof',
  author: 'Fixture Author',
  commands: Object.freeze([
    Object.freeze({ name: command, title, mode: 'view' }),
  ]),
})

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function fixtureFiles() {
  assert.equal(sha256(Buffer.from(clipboardDocumentText)), clipboardDocumentSha256)
  assert.equal(sha256(clipboardImagePng), clipboardImageSha256)
  assert.deepEqual([clipboardImagePng.readUInt32BE(16), clipboardImagePng.readUInt32BE(20)], OWNED_CLIPBOARD_IMAGE_DIMENSIONS)
  return new UserRaycastFiles()
    .set('package.json', Buffer.from(JSON.stringify(manifest)))
    .set(`${command}.js`, Buffer.from(commandSource))
    .set(`assets/${OWNED_CLIPBOARD_DOCUMENT_BASENAME}`, Buffer.from(clipboardDocumentText))
    .set(`assets/${OWNED_CLIPBOARD_IMAGE_BASENAME}`, Buffer.from(clipboardImagePng))
}

export const LAUNCHER_OWNED_CLIPBOARD_PROOF_FIXTURE = Object.freeze({
  extensionId,
  command,
  mode: 'view',
  digest: digestFiles(fixtureFiles()),
})

export function ownedClipboardProofCommandSource() {
  return commandSource
}

export function ownedClipboardProofFixtureFiles() {
  return fixtureFiles()
}

export function ownedClipboardProofFixtureDigest() {
  return digestFiles(fixtureFiles())
}

function assertCanonicalAbsolutePath(value, label) {
  if (typeof value !== 'string' || !isAbsolute(value) || !value.isWellFormed()
    || value.includes('\0') || /[\u0001-\u001f\u007f]/u.test(value)
    || value.length > 4096 || Buffer.byteLength(value) > 4096 || normalize(value) !== value) {
    throw new Error(`${label} must be a bounded canonical absolute path`)
  }
}

function assertPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
  assert.equal(realpathSync(path), path)
}

function validateRoots(fixture, userData) {
  assertCanonicalAbsolutePath(fixture, 'Fixture path')
  assertCanonicalAbsolutePath(userData, 'User data path')
  for (const path of [fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [], 'Owned clipboard fixture directory must be empty')
  assert.deepEqual(readdirSync(userData), ['skins.json'], 'Owned clipboard user data must contain only the seeded theme file')
  const skinPath = join(userData, 'skins.json')
  const skin = lstatSync(skinPath)
  assert.ok(skin.isFile() && skin.uid === process.getuid() && (skin.mode & 0o777) === 0o600)
  let skinValue
  try { skinValue = JSON.parse(readFileSync(skinPath, 'utf8')) }
  catch { throw new Error('Owned clipboard proof must start with the dark theme seed') }
  assert.deepEqual(skinValue, seededSkin, 'Owned clipboard proof must start with the dark theme seed')
}

/** Prepare inert first-party source bytes and a typed install; clipboard calls exist only in view actions. */
export function prepareOwnedClipboardProof(fixture, userData) {
  validateRoots(fixture, userData)
  const files = fixtureFiles()
  mkdirSync(join(fixture, 'assets'), { mode: 0o700 })
  for (const [name, bytes] of files) writeFileSync(join(fixture, name), bytes, { flag: 'wx', mode: 0o600 })

  const { digest } = LAUNCHER_OWNED_CLIPBOARD_PROOF_FIXTURE
  assert.equal(digest, digestFiles(files))
  const launcher = join(userData, 'launcher')
  mkdirSync(launcher, { mode: 0o700 })
  const install = new UserRaycastInstall(join(launcher, 'user-raycast-install'))
  const candidate = install.prepare(fixture, command)
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.digest], [extensionId, command, digest])
  install.approve(digest)
  install.enable()
  assert.equal(install.status().enabled, true)
  assert.equal(install.launchInfo(command)?.digest, digest)
  assert.equal(install.inventory()?.commands.find(item => item.command === command)?.mode, 'view')

  const installed = install.runtimeDir()
  assert.ok(installed)
  return {
    fixture,
    userData,
    install,
    installedDocumentPath: join(installed, 'assets', OWNED_CLIPBOARD_DOCUMENT_BASENAME),
    installedImagePath: join(installed, 'assets', OWNED_CLIPBOARD_IMAGE_BASENAME),
    identity: Object.freeze({ extensionId, command, title, digest, mode: 'view' }),
    startupArgs: [OWNED_CLIPBOARD_PROOF_STARTUP_ARGUMENT],
  }
}
