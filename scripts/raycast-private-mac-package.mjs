// Current local payload -> a disposable, uninstalled ad-hoc Mac directory app.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { constants, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { cp, mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { dirname, isAbsolute, join, relative, resolve } from 'node:path'
import { currentTarget, createPackageInput, packagedBuilderConfig, inspectPackage, findPackagedExecutable } from './launcher-packaged-smoke.mjs'
import { fingerprintMacBundle } from './raycast-private-bundle.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = path => { const bytes = readFileSync(path); return { path, bytes: bytes.length, sha256: hash(bytes) } }
const save = (path, value) => writeFile(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })

export function privateMacPackageConfig(work) {
  assert.ok(isAbsolute(work) && dirname(work) === join(repo, '.cache') && /^raycast-private-mac-package\.noindex-[A-Za-z0-9]+$/u.test(work.split('/').at(-1)), 'Require an owned private package directory')
  const config = packagedBuilderConfig(join(work, 'output'), currentTarget(), join(work, 'app-input'))
  config.extraResources = config.extraResources.map(item => item.from === join(repo, '.stage') ? { ...item, from: join(work, 'stage') } : item)
  config.electronDist = join(repo, 'node_modules/electron/dist')
  config.electronVersion = JSON.parse(readFileSync(join(repo, 'node_modules/electron/package.json'))).version
  config.forceCodeSigning = false
  config.mac.identity = null
  config.mac.notarize = false
  return config
}

export function assertPrivateRuntimeLinks(root) {
  const base = realpathSync(root)
  let symlinks = 0
  const visit = path => {
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) {
      const actual = realpathSync(path), rel = relative(base, actual)
      assert.ok(rel !== '..' && !rel.startsWith('../') && !isAbsolute(rel), 'Private runtime link escapes the copied runtime')
      symlinks++
    } else if (stat.isDirectory()) for (const name of readdirSync(path)) visit(join(path, name))
    else assert.ok(stat.isFile(), 'Private runtime contains a special file')
  }
  visit(base)
  return { allTargetsStayInsidePrivateRuntime: true, symlinks }
}

async function main() {
  assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64')
  assert.equal(execFileSync('git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }), '', 'Commit the owned source checkpoint before packaging')
  const home = process.env.HOME
  assert.ok(home && isAbsolute(home), 'Preserve the existing HOME')
  Object.assign(process.env, { DSH_DESKTOP_SIGN_IDENTITY: '-', CSC_IDENTITY_AUTO_DISCOVERY: 'false', PNPM_CONFIG_IGNORE_SCRIPTS: 'true', PNPM_CONFIG_MANAGE_PACKAGE_MANAGER_VERSIONS: 'false', PNPM_CONFIG_VERIFY_DEPS_BEFORE_RUN: 'false', pnpm_config_verify_deps_before_run: 'false', PNPM_CONFIG_IGNORE_PNPMFILE: 'true', PNPM_CONFIG_UPDATE_NOTIFIER: 'false', COPYFILE_DISABLE: '1' })
  const work = realpathSync(await mkdtemp(join(repo, '.cache/raycast-private-mac-package.noindex-')))
  await mkdir(join(work, 'tmp'), { mode: 0o700 })
  const config = privateMacPackageConfig(work), inputs = ['package.json', 'pnpm-lock.yaml', 'dsh-source.json', 'scripts/after-pack.cjs', 'scripts/launcher-packaged-smoke.mjs', 'scripts/raycast-private-bundle.mjs', import.meta.filename].map(path => pin(resolve(repo, path)))
  await save(join(work, 'inputs.json'), { revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), inputs, node: pin(process.execPath), homePreserved: true, config })
  console.log(JSON.stringify({ phase: 'copying-private-runtime', work }))
  await cp(join(repo, '.stage'), join(work, 'stage'), { recursive: true, verbatimSymlinks: true, mode: constants.COPYFILE_FICLONE })
  const links = assertPrivateRuntimeLinks(join(work, 'stage'))
  for (const path of ['node-runtime/bin/node', 'dsh-runtime/package.json']) {
    const original = lstatSync(join(repo, '.stage', path)), copy = lstatSync(join(work, 'stage', path))
    assert.notEqual(`${original.dev}:${original.ino}`, `${copy.dev}:${copy.ino}`, 'Private copy must not hard-link shared runtime inputs')
  }
  await save(join(work, 'runtime-links.json'), links)
  process.env.ELECTRON_BUILDER_CACHE = join(work, 'cache/electron-builder')
  process.env.ELECTRON_CACHE = join(work, 'cache/electron')
  console.log(JSON.stringify({ phase: 'preparing-private-package-input', work }))
  // Public registry metadata may be read; locked archives and scripts remain pinned.
  const offline = process.env.PNPM_CONFIG_OFFLINE
  process.env.PNPM_CONFIG_OFFLINE = 'false'
  try { await createPackageInput(join(work, 'app-input')) }
  finally { if (offline === undefined) delete process.env.PNPM_CONFIG_OFFLINE; else process.env.PNPM_CONFIG_OFFLINE = offline }
  await writeFile(join(work, 'app-input/pnpm-workspace.yaml'), 'packages:\n  - .\n', { mode: 0o600, flag: 'wx' })
  await mkdir(join(work, 'output'), { mode: 0o700 })
  assert.equal(process.env.HOME, home)
  for (const file of inputs) assert.equal(pin(file.path).sha256, file.sha256)
  const { build } = createRequire(join(repo, 'package.json'))('electron-builder')
  console.log(JSON.stringify({ phase: 'packaging-and-ad-hoc-signing', work }))
  await build({ projectDir: join(work, 'app-input'), targets: currentTarget().builder.createTarget(['dir'], currentTarget().architecture), config, publish: 'never' })
  const inspection = await inspectPackage(join(work, 'output'), currentTarget(), { staticOnly: true })
  const executable = await findPackagedExecutable(join(work, 'output'), currentTarget())
  const privateApp = dirname(dirname(dirname(executable)))
  assert.ok(privateApp.endsWith('.app') && privateApp.startsWith(work + '/'))
  execFileSync('/usr/bin/codesign', ['--verify', '--deep', '--strict', privateApp], { timeout: 60000 })
  for (const file of inputs) assert.equal(pin(file.path).sha256, file.sha256)
  const bundle = fingerprintMacBundle(privateApp)
  await save(join(work, 'result.json'), { built: true, launched: false, installed: false, work, executable, privateApp, inspection, bundle, homePreserved: process.env.HOME === home, adHoc: true, signatureVerified: true, notarized: false })
  console.log(JSON.stringify({ phase: 'package-ready', work, result: join(work, 'result.json'), executable }))
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) main().catch(error => { console.error(error); process.exitCode = 1 })
