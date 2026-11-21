import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, mkdirSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, normalize } from 'node:path'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import { UserRaycastFiles } from '../src/user-raycast-file-modes.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { ownedOpenWithProofViewerPath } from '../src/launcher-proof-mode.ts'

const extensionId = 'owned-application-open-proof'
const command = 'show'
const title = 'Show Application Open Proof'
const viewerBundleName = 'TockLauncher File Check.app'

export const OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME = 'owned-document.txt'
export const OWNED_APPLICATION_OPEN_DOCUMENT_TEXT = 'Owned application open proof document #1.\nSynthetic first-party fixture.\n'
export const OWNED_APPLICATION_OPEN_DOCUMENT_SHA256 = 'd33e7fd4826334997a56fb59eed5a94308a4986692be42eec6fb91f7b00f2754'
export const OWNED_OPEN_WITH_DOCUMENT_BASENAME = 'owned-document.tockteam-open-proof'

const commandSource = `const React = require('react')
const { List, ActionPanel, Action, OpenAction, open, environment, getPreferenceValues } = require('@raycast/api')
const documentPath = environment.assetsPath + '/${OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME}'

function OwnedApplicationOpenProof() {
  const [status, setStatus] = React.useState('File Opening Ready')
  const { viewerPath } = getPreferenceValues()
  const complete = (label, originalTarget) => async target => {
    if (target !== originalTarget) throw Error('Application open callback target changed')
    setStatus(label)
  }
  const openDirect = async () => {
    await open(documentPath, viewerPath)
    setStatus('Direct Open API Succeeded')
  }
  return React.createElement(List, null,
    React.createElement(List.Item, {
      id: 'owned-application-open-status',
      title: 'File Opening Status',
      subtitle: status,
      actions: React.createElement(ActionPanel, null,
        React.createElement(Action.Open, {
          title: 'Open With Viewer',
          target: documentPath,
          application: viewerPath,
          onOpen: complete('Current Action.Open Succeeded', documentPath),
        }),
        React.createElement(OpenAction, {
          title: 'Legacy Open With Viewer',
          target: documentPath,
          application: viewerPath,
          onOpen: complete('Legacy OpenAction Succeeded', documentPath),
        }),
        React.createElement(Action, {
          title: 'Open With Viewer API',
          onAction: openDirect,
        }),
      ),
    }),
  )
}

exports.default = OwnedApplicationOpenProof
`

const openWithCommandSource = `const React = require('react')
const { List, ActionPanel, Action, OpenWithAction, environment } = require('@raycast/api')
const documentPath = environment.assetsPath + '/${OWNED_OPEN_WITH_DOCUMENT_BASENAME}'

function OwnedOpenWithProof() {
  const [status, setStatus] = React.useState('Application Chooser Ready')
  const complete = label => async target => {
    if (target !== documentPath) throw Error('Application chooser callback target changed')
    setStatus(label)
  }
  return React.createElement(List, null,
    React.createElement(List.Item, {
      id: 'owned-open-with-status',
      title: 'Application Chooser Status',
      subtitle: status,
      actions: React.createElement(ActionPanel, null,
        React.createElement(Action.OpenWith, {
          title: 'Choose an Application',
          path: documentPath,
          onOpen: complete('Current Action.OpenWith Succeeded'),
        }),
        React.createElement(OpenWithAction, {
          title: 'Choose an Application (Legacy)',
          path: documentPath,
          onOpen: complete('Legacy OpenWithAction Succeeded'),
        }),
      ),
    }),
  )
}

exports.default = OwnedOpenWithProof
`

const manifest = Object.freeze({
  name: extensionId,
  title: 'Owned Application Open Proof',
  author: 'Fixture Author',
  commands: Object.freeze([
    Object.freeze({
      name: command,
      title,
      mode: 'view',
      preferences: Object.freeze([
        Object.freeze({ name: 'viewerPath', type: 'textfield', title: 'Viewer Path', required: true }),
      ]),
    }),
  ]),
})

const openWithManifest = Object.freeze({
  ...manifest,
  name: 'owned-open-with-proof',
  title: 'Owned Open With Proof',
  commands: Object.freeze([Object.freeze({ ...manifest.commands[0], title: 'Show Open With Proof' })]),
})

function fixtureFiles(variant) {
  if (variant !== undefined && variant !== 'open-with') throw new Error('Unknown owned application proof variant')
  const chooser = variant === 'open-with'
  const document = Buffer.from(OWNED_APPLICATION_OPEN_DOCUMENT_TEXT)
  assert.equal(createHash('sha256').update(document).digest('hex'), OWNED_APPLICATION_OPEN_DOCUMENT_SHA256)
  return new UserRaycastFiles()
    .set('package.json', Buffer.from(JSON.stringify(chooser ? openWithManifest : manifest)))
    .set(`${command}.js`, Buffer.from(chooser ? openWithCommandSource : commandSource))
    .set(`assets/${chooser ? OWNED_OPEN_WITH_DOCUMENT_BASENAME : OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME}`, document)
}

export const LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FIXTURE = Object.freeze({
  extensionId,
  command,
  mode: 'view',
  digest: digestFiles(fixtureFiles()),
})

export const LAUNCHER_OWNED_OPEN_WITH_PROOF_FIXTURE = Object.freeze({
  extensionId: openWithManifest.name,
  command,
  mode: 'view',
  digest: digestFiles(fixtureFiles('open-with')),
})

export function ownedApplicationOpenCommandSource(variant) {
  fixtureFiles(variant)
  return variant === 'open-with' ? openWithCommandSource : commandSource
}

export function ownedApplicationOpenFixtureDigest(variant) {
  return digestFiles(fixtureFiles(variant))
}

function assertCanonicalAbsolutePath(value, label) {
  if (typeof value !== 'string' || !isAbsolute(value) || !value.isWellFormed()
    || value.includes('\0') || /[\u0001-\u001f\u007f]/u.test(value)
    || value.length > 4096 || Buffer.byteLength(value) > 4096 || normalize(value) !== value) {
    throw new Error(`${label} must be a bounded canonical absolute path`)
  }
}

function validateViewerPath(userData, viewerPath, variant, home) {
  assertCanonicalAbsolutePath(userData, 'User data path')
  assertCanonicalAbsolutePath(viewerPath, 'Viewer application path')
  if (!viewerPath.endsWith('.app')) throw new Error('Viewer application path must end in .app')
  if (variant === 'open-with') assertCanonicalAbsolutePath(home, 'Home directory')
  const expected = variant === 'open-with' ? ownedOpenWithProofViewerPath(home) : join(dirname(userData), 'owned-viewer', viewerBundleName)
  if (viewerPath !== expected) throw new Error('Viewer path must be the owned viewer application path')
}

function assertPrivateDirectory(path) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700)
  assert.equal(realpathSync(path), path)
}

/** Prepare only inert, deterministic first-party bytes and their typed install metadata. */
export function prepareOwnedApplicationOpenProof(fixture, userData, { viewerPath, variant, home = process.env.HOME } = {}) {
  const files = fixtureFiles(variant)
  const selected = variant === 'open-with' ? LAUNCHER_OWNED_OPEN_WITH_PROOF_FIXTURE : LAUNCHER_OWNED_APPLICATION_OPEN_PROOF_FIXTURE
  validateViewerPath(userData, viewerPath, variant, home)
  assertCanonicalAbsolutePath(fixture, 'Fixture path')
  for (const path of [fixture, userData]) assertPrivateDirectory(path)
  assert.deepEqual(readdirSync(fixture), [], 'Owned application fixture directory must be empty')
  assert.deepEqual(readdirSync(userData), ['skins.json'], 'Owned application user data must contain only the seeded theme file')

  mkdirSync(join(fixture, 'assets'), { mode: 0o700 })
  for (const [name, bytes] of files) {
    writeFileSync(join(fixture, name), bytes, { flag: 'wx', mode: 0o600 })
  }

  const { extensionId, digest } = selected
  assert.equal(digest, digestFiles(files))
  const launcher = join(userData, 'launcher')
  mkdirSync(launcher, { mode: 0o700 })
  const install = new UserRaycastInstall(join(launcher, 'user-raycast-install'))
  const candidate = install.prepare(fixture, command)
  assert.deepEqual([candidate.extensionId, candidate.command, candidate.digest], [extensionId, command, digest])
  install.approve(digest)
  install.enable()
  const before = install.preferences(command, digest)
  const preferences = install.updatePreferences(command, digest, before.revision, { viewerPath })
  assert.equal(preferences.values.viewerPath, viewerPath)
  assert.deepEqual(preferences.missingRequired, [])
  assert.equal(install.inventory()?.commands.find(item => item.command === command)?.mode, 'view')

  const installed = install.runtimeDir()
  assert.ok(installed)
  const installedDocumentPath = join(installed, 'assets', variant === 'open-with' ? OWNED_OPEN_WITH_DOCUMENT_BASENAME : OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME)
  return {
    fixture,
    userData,
    install,
    installedDocumentPath,
    viewerPath,
    identity: Object.freeze({ extensionId, command, digest, mode: 'view', viewerPath }),
  }
}
