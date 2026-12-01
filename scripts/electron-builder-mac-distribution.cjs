const { execFile } = require('node:child_process')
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

  const config = { ...build }
  // The local afterPack hook supplies an ad hoc signature. Electron Builder signs
  // the distribution bundle and its nested code in this mode.
  delete config.afterPack
  return {
    ...config,
    forceCodeSigning: true,
    extraMetadata: { ...build.extraMetadata, version: resolveProductVersion(join(__dirname, '..')) },
    mac: {
      ...build.mac,
      identity: `(${env.APPLE_TEAM_ID})`,
      type: 'distribution',
      hardenedRuntime: true,
      notarize: true,
    },
    // The updater uses the ZIP. Stapling the disk image changes its bytes after
    // Electron Builder would have generated the DMG block map.
    dmg: { ...build.dmg, sign: true, writeUpdateInfo: false },
    async afterSign(context) {
      const app = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)
      await verifyDeveloperId(command, app, env.APPLE_TEAM_ID, true)
      await command(xcrun, ['stapler', 'validate', app], 'Validating the application ticket')
    },
    async afterAllArtifactBuild({ artifactPaths }) {
      const images = artifactPaths.filter(path => extname(path) === '.dmg')
      const archives = artifactPaths.filter(path => extname(path) === '.zip')
      if (images.length !== 1 || archives.length !== 1) {
        throw new Error('The Mac distribution build must produce one DMG and one ZIP')
      }
      await verifyDeveloperId(command, images[0], env.APPLE_TEAM_ID, false)
      await notarizeDiskImage(command, images[0], env)
      return []
    },
  }
}
