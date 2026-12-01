import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const root = join(import.meta.dirname, '..')
const configPath = join(root, 'scripts', 'electron-builder-mac-distribution.cjs')
const require = createRequire(import.meta.url)
const builder = createRequire(require.resolve('electron-builder/package.json'))
const { configureBuildCommand, normalizeOptions } = require('electron-builder/out/builder.js')
const { resolveProductVersion } = require('../src/version.ts')
const { getConfig, validateConfiguration } = builder('app-builder-lib/out/util/config/config.js')
const fixture = {
  CSC_LINK: 'test-certificate',
  CSC_KEY_PASSWORD: 'test-password',
  APPLE_TEAM_ID: 'TESTTEAM01',
  APPLE_API_KEY: '/release-only/AuthKey_TESTKEY001.p8',
  APPLE_API_KEY_ID: 'TESTKEY001',
  APPLE_API_ISSUER: '00000000-0000-0000-0000-000000000001',
}

test('Developer ID mode resolves the existing macOS package with mandatory signing', async t => {
  for (const [name, value] of Object.entries({ ...fixture, APPLE_ID: undefined, APPLE_APP_SPECIFIC_PASSWORD: undefined })) {
    const original = process.env[name]
    if (value === undefined) delete process.env[name]
    else process.env[name] = value
    t.after(() => {
      if (original === undefined) delete process.env[name]
      else process.env[name] = original
    })
  }
  const cli = configureBuildCommand(builder('yargs/yargs')([
    '--mac', '--arm64', '--publish', 'never',
    ...(existsSync(configPath) ? ['--config', configPath] : []),
  ]))
  const options = normalizeOptions(cli.parseSync())
  assert.equal(options.publish, 'never')
  if (existsSync(configPath)) assert.equal(options.config, configPath)
  const release = await getConfig(root, options.config ?? null)
  const repeatedRelease = await getConfig(root, options.config ?? null)
  const local = await getConfig(root, null)
  await validateConfiguration(release, { isEnabled: false })
  await validateConfiguration(repeatedRelease, { isEnabled: false })

  assert.equal(release.forceCodeSigning, true)
  assert.equal(release.afterPack, undefined)
  const { sign, entitlements, ...mac } = release.mac
  assert.equal(typeof sign, 'function')
  assert.equal(entitlements, join(root, 'assets', 'entitlements.mac-distribution.plist'))
  assert.deepEqual(mac, {
    ...local.mac,
    identity: '(TESTTEAM01)',
    type: 'distribution',
    hardenedRuntime: true,
    notarize: true,
  })
  assert.deepEqual(release.dmg, { ...local.dmg, sign: true, writeUpdateInfo: false })
  assert.equal(release.extraMetadata.version, resolveProductVersion(root))
  for (const key of ['appId', 'productName', 'files', 'asarUnpack', 'extraResources', 'artifactName']) {
    assert.deepEqual(release[key], local[key], key)
    assert.deepEqual(repeatedRelease[key], release[key], key)
  }
  assert.equal(local.afterPack, 'scripts/after-pack.cjs')
  assert.equal(local.mac.identity, null)
})

const app = join(root, 'release', 'mac-arm64', 'TockTeam Desktop.app')
const image = join(root, 'release', 'TockTeam-Desktop-1.2.3-arm64.dmg')
const zip = join(root, 'release', 'TockTeam-Desktop-1.2.3-arm64.zip')
const appContext = {
  appOutDir: join(root, 'release', 'mac-arm64'),
  packager: { appInfo: { productFilename: 'TockTeam Desktop' } },
}
const signedDisplay = [
  'CodeDirectory v=20500 size=1920 flags=0x10000(runtime) hashes=5+7 location=embedded',
  'Authority=Developer ID Application: Test (TESTTEAM01)',
  'TeamIdentifier=TESTTEAM01',
  'Timestamp=Jan 1, 2026 at 12:00:00 PM',
].join('\n')
const submissionId = '00000000-0000-0000-0000-000000000002'

const automationEntitlement = 'com.apple.security.automation.apple-events'
const finderHelper = join(app, 'Contents', 'Resources', 'app.asar.unpacked', 'dist', 'user-raycast', 'applications-helper')
const appBuilder = createRequire(builder.resolve('app-builder-lib/package.json'))
const { parse, build: buildPlist } = createRequire(appBuilder.resolve('@electron/osx-sign/package.json'))('plist')
const automationPlist = buildPlist({ [automationEntitlement]: true })

test('Developer ID gives Apple Events only to the launcher and the native Finder helper', async t => {
  const config = require(configPath)
  const release = config(undefined, fixture)
  assert.equal(typeof release.mac.entitlements, 'string')
  const { MacTargetHelper } = appBuilder('app-builder-lib/out/mac/MacTargetHelper.js')
  const target = new MacTargetHelper({
    resourceList: Promise.resolve([]),
    platformSpecificBuildOptions: release.mac,
  })
  const optionsForFile = await target.getOptionsForFile(app, false, release.mac)
  const sign = t.mock.method(appBuilder('app-builder-lib/out/codeSign/macCodeSign.js'), 'sign', async () => {})

  assert.throws(() => release.mac.sign({ app, identity: '-', optionsForFile }), /Developer ID signing identity/u)
  await release.mac.sign({ app, identity: 'fixture-identity', optionsForFile })
  const options = sign.mock.calls[0]?.arguments[0]
  assert.equal(options.identity, 'fixture-identity')
  const entitlementFile = (file: string) => parse(readFileSync(options.optionsForFile(file).entitlements, 'utf8'))
  const runtimeNode = join(app, 'Contents', 'Resources', 'node-runtime', 'bin', 'node')
  const otherNamedHelper = join(app, 'Contents', 'Resources', 'dsh-runtime', 'applications-helper')
  const inherited = entitlementFile(runtimeNode)
  assert.equal(inherited[automationEntitlement], undefined)
  assert.deepEqual(entitlementFile(app), { ...inherited, [automationEntitlement]: true })
  assert.deepEqual(entitlementFile(finderHelper), { [automationEntitlement]: true })
  assert.deepEqual(entitlementFile(otherNamedHelper), inherited)
  assert.equal(options.optionsForFile(finderHelper).hardenedRuntime, true)
})

test('a release refuses a signed Finder helper without the Apple Events entitlement', async () => {
  const config = require(configPath)
  const calls: string[][] = []
  const release = config(undefined, fixture, async (file: string, args: string[]) => {
    calls.push([file, ...args])
    const entitlements = args.at(-1) === app ? { [automationEntitlement]: true } : {}
    return { stderr: signedDisplay, stdout: buildPlist(entitlements) }
  })
  await assert.rejects(() => release.afterSign(appContext), /Finder helper.*Apple Events/u)
  assert.equal(calls.some(call => call[0] === '/usr/bin/xcrun'), false)
})

test('the signing configuration rejects missing credentials and the wrong auth mode', () => {
  const config = require(configPath)
  assert.throws(() => config(undefined, {}), /requires .*CSC_LINK.*APPLE_API_KEY/u)
  assert.throws(() => config(undefined, { ...fixture, APPLE_TEAM_ID: 'some other value' }), /Apple team ID/u)
  assert.throws(() => config(undefined, { ...fixture, APPLE_API_KEY: 'AuthKey.p8' }), /absolute path/u)
  assert.throws(() => config(undefined, { ...fixture, APPLE_ID: 'user@example.com' }), /Remove the Apple ID credentials/u)
})

test('an ad hoc app is rejected before notarization validation', async () => {
  const config = require(configPath)
  const calls: string[][] = []
  const release = config(undefined, fixture, async (file: string, args: string[]) => {
    calls.push([file, ...args])
    return { stderr: 'Signature=adhoc\nTeamIdentifier=not set' }
  })
  await assert.rejects(() => release.afterSign(appContext), /Developer ID/u)
  assert.deepEqual(calls, [['/usr/bin/codesign', '--display', '--verbose=4', app]])
})

test('a signed app must pass strict signature and stapled ticket verification', async () => {
  const config = require(configPath)
  const calls: string[][] = []
  const release = config(undefined, fixture, async (file: string, args: string[]) => {
    calls.push([file, ...args])
    return { stderr: signedDisplay, stdout: automationPlist }
  })
  await release.afterSign(appContext)
  assert.deepEqual(calls[1], ['/usr/bin/codesign', '--verify', '--strict', '--deep', app])
  assert.equal(calls[2]?.[1], '--verify')
  assert.match(calls[2]?.[2] ?? '', /anchor apple generic.*certificate leaf\[subject\.OU\] = "TESTTEAM01"/u)
  assert.deepEqual(calls[3], ['/usr/bin/codesign', '--display', '--xml', '--entitlements', '-', app])
  assert.deepEqual(calls[5], ['/usr/bin/codesign', '--verify', '--strict', '--deep', finderHelper])
  assert.deepEqual(calls[7], ['/usr/bin/codesign', '--display', '--xml', '--entitlements', '-', finderHelper])
  assert.deepEqual(calls[8], ['/usr/bin/xcrun', 'stapler', 'validate', app])
})

test('the distributed DMG is notarized, stapled and validated after signing', async t => {
  const log = t.mock.method(console, 'log', () => {})
  const config = require(configPath)
  const calls: string[][] = []
  const release = config(undefined, fixture, async (file: string, args: string[]) => {
    calls.push([file, ...args])
    const stdout = args.includes('--entitlements') ? automationPlist : JSON.stringify({ status: 'Accepted', id: submissionId })
    return { stderr: signedDisplay, stdout }
  })
  await release.afterSign(appContext)
  calls.length = 0
  assert.deepEqual(await release.afterAllArtifactBuild({ artifactPaths: [image, zip, zip + '.blockmap'] }), [])
  assert.equal(calls[0]?.at(-1), image)
  assert.deepEqual(calls[3], [
    '/usr/bin/xcrun', 'notarytool', 'submit', image,
    '--key', fixture.APPLE_API_KEY, '--key-id', fixture.APPLE_API_KEY_ID, '--issuer', fixture.APPLE_API_ISSUER,
    '--wait', '--output-format', 'json',
  ])
  assert.deepEqual(calls.slice(4), [
    ['/usr/bin/xcrun', 'stapler', 'staple', image],
    ['/usr/bin/xcrun', 'stapler', 'validate', image],
  ])
  assert.match(String(log.mock.calls[0]?.arguments[0]), new RegExp(submissionId, 'u'))
})

test('a missing artifact or an unsuccessful notarization fails the build', async () => {
  const config = require(configPath)
  const calls: string[][] = []
  const release = config(undefined, fixture, async (file: string, args: string[]) => {
    calls.push([file, ...args])
    const stdout = args.includes('--entitlements') ? automationPlist : JSON.stringify({ status: 'Invalid', id: submissionId })
    return { stderr: signedDisplay, stdout }
  })
  await assert.rejects(() => release.afterAllArtifactBuild({ artifactPaths: [image] }), /one DMG and one ZIP/u)
  await assert.rejects(() => release.afterAllArtifactBuild({ artifactPaths: [image, zip] }), /application must pass signature and entitlement/u)
  assert.equal(calls.length, 0)
  await release.afterSign(appContext)
  calls.length = 0
  await assert.rejects(() => release.afterAllArtifactBuild({ artifactPaths: [image, zip] }), /Apple did not accept the disk image/u)
  assert.equal(calls.length, 4)
  assert.equal(calls.at(-1)?.[1], 'notarytool')
})

test('signing finds real executable files without following dependency symlink cycles', async t => {
  const embeddedRuntime = mkdtempSync(join(tmpdir(), 'tockteam-signing-links-'))
  t.after(() => rmSync(embeddedRuntime, { recursive: true, force: true }))
  const store = join(embeddedRuntime, '.tockteam-store')
  mkdirSync(store)
  const binary = join(store, 'node')
  writeFileSync(binary, Buffer.from([0xcf, 0xfa, 0xed, 0xfe, 0, 0, 0, 0]))
  symlinkSync(embeddedRuntime, join(store, 'dependency'), 'junction')

  const { walkAsync } = appBuilder('@electron/osx-sign/dist/cjs/util.js')
  assert.deepEqual(await walkAsync(embeddedRuntime), [binary])
})
