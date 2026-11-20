const extensionId = 'owned-preference-picker-proof'
const commandName = 'check-preference-pickers'
const commandTitle = 'Check Preference Pickers'
const applicationName = 'TockLauncher Preference Check'
const applicationBundleId = 'dev.tockteam.preference-picker-fixture'

function freezeDeep(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freezeDeep(child)
    Object.freeze(value)
  }
  return value
}

const packageManifest = freezeDeep({
  name: extensionId,
  title: 'Preference Picker Fixture',
  preferences: [
    { name: 'fixtureFile', type: 'file', title: 'Fixture File', required: true },
    { name: 'fixtureFolder', type: 'directory', title: 'Fixture Folder', required: true },
    { name: 'fixtureApplication', type: 'appPicker', title: 'Fixture Application', required: true },
    { name: 'retainedDraft', type: 'textfield', title: 'Retained Draft', required: false, default: 'Retained Draft' },
  ],
  commands: [{ name: commandName, title: commandTitle, mode: 'view' }],
})

export const PREFERENCE_PICKER_FIXTURE_MANIFEST = freezeDeep({
  extensionId,
  commandName,
  commandTitle,
  mode: 'view',
  preferenceNames: ['fixtureFile', 'fixtureFolder', 'fixtureApplication', 'retainedDraft'],
  requiredPreferenceNames: ['fixtureFile', 'fixtureFolder', 'fixtureApplication'],
  application: {
    name: applicationName,
    bundleId: applicationBundleId,
    pathSuffix: `/launcher/preference-picker-samples/${applicationName}.app`,
  },
  sampleRelativePaths: {
    file: 'Visible.txt',
    directory: 'Sample Folder',
    application: `${applicationName}.app`,
    extension: 'extension',
  },
})

export const PREFERENCE_PICKER_PACKAGE_JSON = `${JSON.stringify(packageManifest, null, 2)}\n`

export const PREFERENCE_PICKER_COMMAND_SOURCE = String.raw`const React = require('react')
const { Detail, getPreferenceValues } = require('@raycast/api')

function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
}

function snapshotApplication(value) {
  if (!isRecord(value)) throw new Error('Fixture Application must be an Application object')
  const allowed = new Set(['name', 'path', 'localizedName', 'bundleId', 'windowsAppId'])
  const result = {}
  for (const key of Reflect.ownKeys(value)) {
    if (typeof key !== 'string' || !allowed.has(key)) throw new Error('Fixture Application has an unsupported field')
    const property = Object.getOwnPropertyDescriptor(value, key)
    if (!property || !property.enumerable || !Object.hasOwn(property, 'value') || typeof property.value !== 'string') {
      throw new Error('Fixture Application has invalid metadata')
    }
    result[key] = property.value
  }
  if (typeof result.name !== 'string' || !result.name || typeof result.path !== 'string' || !result.path.startsWith('/')) {
    throw new Error('Fixture Application is missing its name or path')
  }
  return result
}

exports.default = function PreferencePickerFixture() {
  const values = getPreferenceValues()
  if (typeof values.fixtureFile !== 'string' || !values.fixtureFile
    || typeof values.fixtureFolder !== 'string' || !values.fixtureFolder
    || typeof values.retainedDraft !== 'string') {
    throw new Error('Preference picker values are incomplete')
  }
  const application = snapshotApplication(values.fixtureApplication)
  const readback = {
    file: values.fixtureFile,
    directory: values.fixtureFolder,
    application,
    draft: values.retainedDraft,
  }
  const fence = String.fromCharCode(96).repeat(3)
  const markdown = fence + 'json\n' + JSON.stringify(readback, null, 2) + '\n' + fence
  return React.createElement(Detail, { markdown })
}
`

const infoPlist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>en</string>
  <key>CFBundleExecutable</key>
  <string>${applicationName}</string>
  <key>CFBundleIdentifier</key>
  <string>${applicationBundleId}</string>
  <key>CFBundleName</key>
  <string>${applicationName}</string>
  <key>CFBundleDisplayName</key>
  <string>${applicationName}</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0</string>
  <key>CFBundleVersion</key>
  <string>1</string>
</dict>
</plist>
`

const inertExecutable = '#!/bin/sh\n# Harmless fixture target; the proof never launches this file.\nexit 0\n'
const visibleFileText = 'TockTeam preference picker fixture file.\n'

export const PREFERENCE_PICKER_SAMPLE_LAYOUT = freezeDeep({
  visibleFile: { relativePath: 'Visible.txt', text: visibleFileText },
  directory: { relativePath: 'Sample Folder', empty: true },
  application: {
    relativePath: `${applicationName}.app`,
    bundleId: applicationBundleId,
    infoPlist: infoPlist,
    executableRelativePath: `Contents/MacOS/${applicationName}`,
    executableText: inertExecutable,
    executableIsNeverRun: true,
  },
  extension: {
    relativePath: 'extension',
    files: [
      { relativePath: 'package.json', text: PREFERENCE_PICKER_PACKAGE_JSON },
      { relativePath: `${commandName}.js`, text: PREFERENCE_PICKER_COMMAND_SOURCE },
    ],
  },
})

export const PREFERENCE_PICKER_EXPECTED_APPLICATION = freezeDeep({
  name: applicationName,
  bundleId: applicationBundleId,
  pathSuffix: PREFERENCE_PICKER_FIXTURE_MANIFEST.application.pathSuffix,
})

function assertPrivateDirectory(fs, path, uid, { privateMode = false } = {}) {
  const info = fs.lstatSync(path)
  if (!info.isDirectory() || info.isSymbolicLink() || info.uid !== uid) throw new Error('Preference fixture root is not an owned directory')
  if (privateMode ? (info.mode & 0o077) !== 0 : (info.mode & 0o022) !== 0) {
    throw new Error('Preference fixture root permissions are not private')
  }
  if (fs.realpathSync(path) !== path) throw new Error('Preference fixture path is not canonical')
  return info
}

function assertMissing(fs, path) {
  try {
    fs.lstatSync(path)
    throw new Error('Preference fixture destination already exists')
  } catch (error) {
    if (error && typeof error === 'object' && error.code === 'ENOENT') return
    throw error
  }
}

function writeExclusive(fs, path, content, mode) {
  fs.writeFileSync(path, content, { flag: 'wx', mode })
  fs.chmodSync(path, mode)
  const info = fs.lstatSync(path)
  if (!info.isFile() || info.isSymbolicLink() || info.uid !== process.getuid() || (info.mode & 0o777) !== mode) {
    throw new Error('Preference fixture file did not retain its private identity')
  }
}

/** Create the inert source and samples only when explicitly called by a private proof runner. */
export async function createPreferencePickerSamples(userData) {
  const fs = await import('node:fs')
  const path = await import('node:path')
  const crypto = await import('node:crypto')

  if (typeof process.getuid !== 'function' || typeof userData !== 'string' || path.resolve(userData) !== userData
    || !/^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(userData)) {
    throw new Error('Preference fixtures require the canonical private proof userData root')
  }
  const uid = process.getuid()
  assertPrivateDirectory(fs, userData, uid, { privateMode: true })

  const launcherRoot = path.join(userData, 'launcher')
  try { fs.mkdirSync(launcherRoot, { mode: 0o700 }) }
  catch (error) { if (!error || typeof error !== 'object' || error.code !== 'EEXIST') throw error }
  assertPrivateDirectory(fs, launcherRoot, uid)

  const finalRoot = path.join(launcherRoot, 'preference-picker-samples')
  assertMissing(fs, finalRoot)
  const stagingRoot = fs.mkdtempSync(path.join(launcherRoot, '.preference-picker-samples-'))
  fs.chmodSync(stagingRoot, 0o700)
  assertPrivateDirectory(fs, stagingRoot, uid, { privateMode: true })
  let published = false
  try {
    const extensionRoot = path.join(stagingRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.extension.relativePath)
    const folderPath = path.join(stagingRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.directory.relativePath)
    const applicationPath = path.join(stagingRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.application.relativePath)
    const contentsPath = path.join(applicationPath, 'Contents')
    const executableDirectory = path.join(contentsPath, 'MacOS')
    fs.mkdirSync(extensionRoot, { mode: 0o700 })
    fs.mkdirSync(folderPath, { mode: 0o700 })
    fs.mkdirSync(applicationPath, { mode: 0o700 })
    fs.mkdirSync(contentsPath, { mode: 0o700 })
    fs.mkdirSync(executableDirectory, { mode: 0o700 })
    for (const directory of [extensionRoot, folderPath, applicationPath, contentsPath, executableDirectory]) {
      fs.chmodSync(directory, 0o700)
      assertPrivateDirectory(fs, directory, uid, { privateMode: true })
    }

    const filePath = path.join(stagingRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.visibleFile.relativePath)
    writeExclusive(fs, filePath, PREFERENCE_PICKER_SAMPLE_LAYOUT.visibleFile.text, 0o600)
    const appInfoPath = path.join(contentsPath, 'Info.plist')
    const appExecutablePath = path.join(executableDirectory, applicationName)
    writeExclusive(fs, appInfoPath, PREFERENCE_PICKER_SAMPLE_LAYOUT.application.infoPlist, 0o600)
    writeExclusive(fs, appExecutablePath, PREFERENCE_PICKER_SAMPLE_LAYOUT.application.executableText, 0o700)

    const sourceFiles = PREFERENCE_PICKER_SAMPLE_LAYOUT.extension.files
    for (const file of sourceFiles) writeExclusive(fs, path.join(extensionRoot, file.relativePath), file.text, 0o600)

    const sha256 = value => crypto.createHash('sha256').update(value).digest('hex')
    const contentHashes = {
      visibleFile: sha256(PREFERENCE_PICKER_SAMPLE_LAYOUT.visibleFile.text),
      infoPlist: sha256(PREFERENCE_PICKER_SAMPLE_LAYOUT.application.infoPlist),
      executable: sha256(PREFERENCE_PICKER_SAMPLE_LAYOUT.application.executableText),
      packageJson: sha256(PREFERENCE_PICKER_PACKAGE_JSON),
      commandSource: sha256(PREFERENCE_PICKER_COMMAND_SOURCE),
    }
    const sourceDigest = crypto.createHash('sha256')
    for (const file of sourceFiles) {
      const name = Buffer.from(file.relativePath, 'utf8')
      const content = Buffer.from(file.text, 'utf8')
      sourceDigest.update(`${name.length}:`).update(name).update(`${content.length}:`).update(content)
    }

    assertMissing(fs, finalRoot)
    fs.renameSync(stagingRoot, finalRoot)
    published = true
    assertPrivateDirectory(fs, finalRoot, uid, { privateMode: true })

    const publishedExtension = path.join(finalRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.extension.relativePath)
    const publishedAppPath = path.join(finalRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.application.relativePath)
    return Object.freeze({
      manifest: PREFERENCE_PICKER_FIXTURE_MANIFEST,
      extensionSourceSha256: sourceDigest.digest('hex'),
      sampleSha256: Object.freeze(contentHashes),
      extensionRoot: publishedExtension,
      sampleRoot: finalRoot,
      filePath: path.join(finalRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.visibleFile.relativePath),
      folderPath: path.join(finalRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.directory.relativePath),
      applicationPath: publishedAppPath,
    })
  } finally {
    if (!published) fs.rmSync(stagingRoot, { recursive: true, force: true })
  }
}
