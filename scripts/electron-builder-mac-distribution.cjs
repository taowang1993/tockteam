const { execFile } = require('node:child_process')
const { createRequire } = require('node:module')
const { extname, isAbsolute, join } = require('node:path')
const { promisify } = require('node:util')
const { build } = require('../package.json')
const { resolveProductVersion } = require('../src/version.ts')

const required = [
  'CSC_LINK',
  'CSC_KEY_PASSWORD',
  'APPLE_TEAM_ID',
  'APPLE_API_KEY',
  'APPLE_API_KEY_ID',
  'APPLE_API_ISSUER',
]

const exec = promisify(execFile)
const codesign = '/usr/bin/codesign'
const xcrun = '/usr/bin/xcrun'
const root = join(__dirname, '..')
const mainEntitlements = join(root, 'assets', 'entitlements.mac-distribution.plist')
const finderEntitlements = join(root, 'assets', 'entitlements.mac-finder-helper.plist')
const finderHelper = join('Contents', 'Resources', 'app.asar.unpacked', 'dist', 'user-raycast', 'applications-helper')
const automationEntitlement = 'com.apple.security.automation.apple-events'

function appBuilderRequire() {
  const builder = createRequire(require.resolve('electron-builder/package.json'))
  return createRequire(builder.resolve('app-builder-lib/package.json'))
}

function signWithFinderAutomation(options) {
  if (!options.identity || options.identity === '-') throw new Error('The macOS application requires a Developer ID signing identity')
  const { sign } = appBuilderRequire()('app-builder-lib/out/codeSign/macCodeSign.js')
  const helper = join(options.app, finderHelper)
  return sign({
    ...options,
    optionsForFile(file) {
      const current = options.optionsForFile(file)
      return file === helper ? { ...current, entitlements: finderEntitlements } : current
    },
  })
}

async function runCommand(file, args, label) {
  try {
    return await exec(file, args, { env: { ...process.env, LC_ALL: 'C' } })
  } catch (error) {
    throw new Error(`${label} failed (${error.code ?? error.signal ?? 'execution error'})`)
  }
}

async function verifyDeveloperId(command, path, team, app) {
  const { stderr } = await command(codesign, ['--display', '--verbose=4', path], 'Reading the code signature')
  const lines = stderr.split('\n')
  if (!lines.includes(`TeamIdentifier=${team}`)
    || !lines.some(line => line.startsWith('Authority=Developer ID Application: '))
    || !/^Timestamp=\S/m.test(stderr)
    || (app && !/^CodeDirectory.*\bflags=0x[\da-f]+\([^)]*\bruntime\b/m.test(stderr))) {
    throw new Error('The artifact is missing the expected Developer ID signature, secure timestamp or required Hardened Runtime flag')
  }
  const requirement = [
    'anchor apple generic',
    'certificate 1[field.1.2.840.113635.100.6.2.6] exists',
    'certificate leaf[field.1.2.840.113635.100.6.1.13] exists',
    `certificate leaf[subject.OU] = "${team}"`,
  ].join(' and ')
  await command(codesign, ['--verify', '--strict', ...(app ? ['--deep'] : []), path], 'Verifying the code signature')
  await command(codesign, ['--verify', `-R=${requirement}`, path], 'Verifying the Apple Developer ID chain')
}

async function verifyAppleEvents(command, target, label) {
  const signer = createRequire(appBuilderRequire().resolve('@electron/osx-sign/package.json'))
  const { parse } = signer('plist')
  const { stdout } = await command(codesign, ['--display', '--xml', '--entitlements', '-', target], `Reading the ${label} entitlements`)
  let entitlements
  try {
    entitlements = parse(stdout)
  } catch {
    throw new Error(`The ${label} signed entitlements could not be read`)
  }
  if (entitlements?.[automationEntitlement] !== true) {
    throw new Error(`The ${label} signature is missing the Apple Events entitlement`)
  }
}

async function notarizeDiskImage(command, image, env) {
  const { stdout } = await command(xcrun, [
    'notarytool', 'submit', image,
    '--key', env.APPLE_API_KEY, '--key-id', env.APPLE_API_KEY_ID, '--issuer', env.APPLE_API_ISSUER,
    '--wait', '--output-format', 'json',
  ], 'Submitting the disk image for notarization')
  let result
  try {
    result = JSON.parse(stdout)
  } catch {
    throw new Error('Apple returned an unreadable disk image notarization receipt')
  }
  const id = typeof result?.id === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(result.id)
    ? result.id
    : undefined
  if (result?.status !== 'Accepted' || !id) {
    throw new Error(`Apple did not accept the disk image${id ? ` (submission ${id})` : ''}`)
  }
  console.log(`Apple accepted disk image submission ${id}`)
  await command(xcrun, ['stapler', 'staple', image], 'Stapling the disk image ticket')
  await command(xcrun, ['stapler', 'validate', image], 'Validating the disk image ticket')
}

module.exports = (_context, env = process.env, command = runCommand) => {
  const missing = required.filter(name => !env[name]?.trim())
  if (missing.length) {
    throw new Error(`Mac distribution signing requires ${missing.join(', ')}`)
  }
  if (!/^[A-Z0-9]{10}$/.test(env.APPLE_TEAM_ID)) {
    throw new Error('APPLE_TEAM_ID must be a 10-character Apple team ID')
  }
  if (!isAbsolute(env.APPLE_API_KEY)) {
    throw new Error('APPLE_API_KEY must be the absolute path to the signing runner’s API key file')
  }
  if (env.APPLE_ID || env.APPLE_APP_SPECIFIC_PASSWORD) {
    throw new Error('Mac distribution uses the Apple API key. Remove the Apple ID credentials from the signing runner environment.')
  }

  // Electron Builder normalizes file lists in place. Give each load its own settings.
  const config = structuredClone(build)
  // The local afterPack hook supplies an ad hoc signature. Electron Builder signs
  // the distribution bundle and its nested code in this mode.
  delete config.afterPack
  let verifiedApp = false
  return {
    ...config,
    forceCodeSigning: true,
    extraMetadata: { ...config.extraMetadata, version: resolveProductVersion(root) },
    mac: {
      ...config.mac,
      identity: `(${env.APPLE_TEAM_ID})`,
      type: 'distribution',
      hardenedRuntime: true,
      notarize: true,
      entitlements: mainEntitlements,
      sign: signWithFinderAutomation,
    },
    // The updater uses the ZIP. Stapling the disk image changes its bytes after
    // Electron Builder would have generated the DMG block map.
    dmg: { ...config.dmg, sign: true, writeUpdateInfo: false },
    async afterSign(context) {
      verifiedApp = false
      const app = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)
      const helper = join(app, finderHelper)
      await verifyDeveloperId(command, app, env.APPLE_TEAM_ID, true)
      await verifyAppleEvents(command, app, 'launcher')
      await verifyDeveloperId(command, helper, env.APPLE_TEAM_ID, true)
      await verifyAppleEvents(command, helper, 'Finder helper')
      await command(xcrun, ['stapler', 'validate', app], 'Validating the application ticket')
      verifiedApp = true
    },
    async afterAllArtifactBuild({ artifactPaths }) {
      const images = artifactPaths.filter(path => extname(path) === '.dmg')
      const archives = artifactPaths.filter(path => extname(path) === '.zip')
      if (images.length !== 1 || archives.length !== 1) {
        throw new Error('The Mac distribution build must produce one DMG and one ZIP')
      }
      if (!verifiedApp) throw new Error('The Mac distribution application must pass signature and entitlement verification')
      await verifyDeveloperId(command, images[0], env.APPLE_TEAM_ID, false)
      await notarizeDiskImage(command, images[0], env)
      return []
    },
  }
}
