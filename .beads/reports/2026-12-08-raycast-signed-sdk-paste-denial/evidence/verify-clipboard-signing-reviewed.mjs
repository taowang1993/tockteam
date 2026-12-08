import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { constants, copyFileSync, cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, sep } from 'node:path'

const root = import.meta.dirname
const repo = '/Users/taowang/projects/tockteam'
const installedSigner = join(repo, 'node_modules/.pnpm/@electron+osx-sign@1.3.3_supports-color@7.2.0/node_modules/@electron/osx-sign')
const stagedApp = '/private/var/tmp/tockteam-mac-replacement-proof.noindex-lppLh6/candidate/TockTeam Desktop.app'
const addonPath = 'Contents/Resources/app.asar.unpacked/dist/user-raycast/clipboard-native.node'
const sourceAddon = join(stagedApp, addonPath)
const currentCommit = '0c51f1c48164a5fabcadc0c58eea27fef9f71775'
const digest = bytes => hash('sha256', bytes)
const sourceAddonHash = '9af0eea4a71847e0c03a9883e999971ccc6ff45d841f760af7d5ac7e82b104c8'
assert.equal(process.env.HOME, '/Users/taowang')
assert.equal(process.platform, 'darwin')
assert.equal(realpathSync(root), root)
assert.equal(digest(readFileSync(sourceAddon)), sourceAddonHash)
const version = JSON.parse(readFileSync(join(installedSigner, 'package.json'), 'utf8'))
assert.equal(version.version, '1.3.3')
const lock = execFileSync('/usr/bin/git', ['--no-optional-locks','-C',repo,'cat-file','blob',currentCommit + ':pnpm-lock.yaml'], {encoding: 'utf8', timeout: 10000, maxBuffer: 3 * 1024 * 1024})
assert.ok(lock.includes("'@electron/osx-sign@1.3.3'"))
const work = mkdtempSync(join(root, 'isolated-signer-'))
const temporaryIdentity = lstatSync(work)
assert.ok(temporaryIdentity.isDirectory() && temporaryIdentity.uid === process.getuid())
const copy = join(work, 'signer')
const dependencies = join(work, 'node_modules')
let result
try {
  cpSync(installedSigner, copy, {recursive: true, dereference: false})
  mkdirSync(dependencies, {mode: 0o700})
  for (const dependency of Object.keys(version.dependencies)) {
    const dependencyPath = realpathSync(join(dirname(dirname(installedSigner)), dependency))
    assert.ok(dependencyPath.startsWith(join(repo, 'node_modules/.pnpm') + sep))
    symlinkSync(dependencyPath, join(dependencies, dependency))
  }
  const signerPins = [
    ['dist/cjs/util.js', '9c7fad52d41d72b4c5c2ccd85a9bbdf3bc88d72b98c2de4eae2a029a4a3e1595', 'd6a8d1f6e5cb5079f753d34e240186468ca5bc898144de350d9d62f3827cdefc'],
    ['dist/esm/util.js', 'bf55590eb9562c8b9bbdcfabb5fcc885c721cf9732b87dff8377a5fb93697428', '965510393e24146eef3612f7b5c92538aa924da513961568efad74202c698ee9'],
  ]
  for (const [name, original, patched] of signerPins) {
    const file = join(copy, name)
    const content = readFileSync(file, 'utf8')
    assert.equal(digest(content), original)
    const context = 'const stat = await fs.stat(filePath);\n            if (stat.isFile()) {'
    assert.equal(content.split(context).length, 2)
    const updated = content.replace(context, context.replace('fs.stat', 'fs.lstat'))
    assert.equal(digest(updated), patched)
    writeFileSync(file, updated)
  }
  const app = join(work, 'Clipboard Signature Fixture.app')
  const addon = join(app, addonPath)
  const executable = join(app, 'Contents/MacOS/SigningFixture')
  mkdirSync(dirname(addon), {recursive: true, mode: 0o700})
  mkdirSync(dirname(executable), {recursive: true, mode: 0o700})
  copyFileSync(sourceAddon, addon, constants.COPYFILE_EXCL)
  copyFileSync(join(stagedApp, 'Contents/MacOS/TockTeam Desktop'), executable, constants.COPYFILE_EXCL)
  writeFileSync(join(app, 'Contents/Info.plist'), '<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>local.tockteam.clipboard-signature-fixture</string><key>CFBundleExecutable</key><string>SigningFixture</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleVersion</key><string>1</string></dict></plist>\n', {flag: 'wx', mode: 0o600})
  function verifySlice(arch) {
    return spawnSync('/usr/bin/codesign', ['--verify','--strict','--arch',arch,addon], {encoding:'utf8', timeout: 10000})
  }
  const armBefore = verifySlice('arm64')
  const intelBefore = verifySlice('x86_64')
  assert.equal(armBefore.status, 0, armBefore.stderr)
  assert.equal(intelBefore.status, 1, intelBefore.stderr)
  assert.match(intelBefore.stderr, /code object is not signed at all/)
  assert.equal(digest(readFileSync(addon)), sourceAddonHash)

  const requireSigner = createRequire(join(copy, 'package.json'))
  const util = requireSigner('./dist/cjs/util.js')
  assert.equal(digest(readFileSync(join(copy, 'dist/cjs/sign.js'))), '46772fa7206ce169f2983ad0fc2ab4666a0db2098dc3a6466135f0b41377cb39')
  const discovered = await util.walkAsync(join(app, 'Contents'))
  assert.ok(discovered.includes(addon))
  assert.ok(discovered.includes(executable))
  const targets = new Set([addon, executable, app])
  const signTargets = []
  const run = util.execFileAsync
  util.execFileAsync = async (file, args, options) => {
    assert.equal(file, 'codesign')
    assert.ok(targets.has(args.at(-1)))
    assert.equal(args.includes('--keychain'), false)
    const sign = args.indexOf('--sign')
    if (sign >= 0) {
      assert.equal(args[sign + 1], '-')
      assert.ok(args.includes('--timestamp=none'))
      assert.equal(args.includes('--timestamp'), false)
      signTargets.push(args.at(-1) === app ? '.' : relative(app, args.at(-1)))
    } else {
      assert.ok(args.includes('--verify') || args.includes('--display'))
    }
    return run('/usr/bin/codesign', args, options)
  }
  const {signApp} = requireSigner('./dist/cjs/sign.js')
  try {
    await signApp({
      app, platform: 'darwin', type: 'distribution', identity: '-', identityValidation: false,
      preAutoEntitlements: false, preEmbedProvisioningProfile: false, strictVerify: true,
      optionsForFile: () => ({timestamp: 'none', hardenedRuntime: true}),
    })
  } finally {
    util.execFileAsync = run
  }
  assert.ok(signTargets.includes(addonPath))
  assert.equal(signTargets.at(-1), '.')
  for (const architecture of ['arm64','x86_64']) {
    const verified = verifySlice(architecture)
    assert.equal(verified.status, 0, verified.stderr)
  }
  assert.notEqual(digest(readFileSync(addon)), sourceAddonHash)
  assert.equal(digest(readFileSync(sourceAddon)), sourceAddonHash)
  result = {
    schema: 1,
    releaseSource: currentCommit,
    signer: 'electron-osx-sign 1.3.3',
    patchedSignerPaths: Object.fromEntries(signerPins.map(([name,, signed]) => [name,signed])),
    originalAddOnSha256: sourceAddonHash,
    originalArm64SignatureVerified: true,
    originalIntelSliceUnsigned: true,
    signTargets,
    bothAdHocSignedFixtureArchitecturesVerified: true,
    originalAddOnDigestMatchedAfterwards: true,
    codesignOnly: true,
    AppleDeveloperIdUsed: false,
  }
} finally {
  const current = lstatSync(work)
  assert.equal(current.ino, temporaryIdentity.ino)
  assert.equal(current.dev, temporaryIdentity.dev)
  assert.equal(realpathSync(work), work)
  rmSync(work, {recursive: true, force: false})
}
assert.ok(result)
assert.equal(existsSync(work), false)
result.privateSigningFixtureRemoved = true
writeFileSync(join(root, 'clipboard-signing-reviewed.json'), JSON.stringify(result, null, 2) + '\n', {flag: 'wx', mode: 0o600})
console.log(JSON.stringify({bothSlicesVerified: true, targets: result.signTargets, cleanup: result.privateSigningFixtureRemoved}))
